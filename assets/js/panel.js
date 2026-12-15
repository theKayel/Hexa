/* Panel dashboard logic */
(function(){
  const TOKEN_KEY = 'hexa_panel_token';
  let token = sessionStorage.getItem(TOKEN_KEY) || '';
  let ordersOffset = 0, logsOffset = 0, ordersTotal = 0, logsTotal = 0, openRef = null;
  let totpChallenge = '';
  const PAGE = 25;
  const NEXT_STATUS = {
    pending_payment: ['pending', 'cancelled'],
    pending: ['confirmed', 'rejected'],
    confirmed: ['in_production', 'cancelled'],
    in_production: ['shipped', 'cancelled'],
    shipped: ['delivered'],
    delivered: [], rejected: ['confirmed'], cancelled: []
  };
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  /* ---------- time: stored in UTC, shown in Cairo ---------- */
  const TZ = 'Africa/Cairo';
  const tzFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function tzParts(d){
    const o = {};
    tzFmt.formatToParts(d).forEach(p => { o[p.type] = p.value; });
    return o;
  }
  /* a UTC instant as Cairo wall-clock time, e.g. 2026-12-10 22:43 */
  function stamp(iso, withSeconds){
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).replace('T', ' ').slice(0, withSeconds ? 19 : 16);
    const p = tzParts(d);
    return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute + (withSeconds ? ':' + p.second : '');
  }
  function utcTitle(iso){
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
  /* how far Cairo is from UTC at that instant, so DST is respected */
  function cairoOffsetMs(d){
    const p = tzParts(d);
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(d.getTime() / 1000) * 1000;
  }
  function cairoMidnight(y, m, d){
    const guess = Date.UTC(y, m - 1, d, 0, 0, 0);
    let t = guess - cairoOffsetMs(new Date(guess));
    t = guess - cairoOffsetMs(new Date(t));
    return t;
  }
  /* The date inputs are Cairo dates. The API takes from/to as plain dates and
     appends T00:00:00 (from) and T23:59:59 (to) before comparing them with the
     stored UTC created_at / ts strings, so send the Cairo day edges already
     shifted to UTC, in the same "YYYY-MM-DDTHH:MM:SS" shape. */
  function utcEdge(ms){ return new Date(ms).toISOString().slice(0, 19); }
  function boundParams(p, fromEl, toEl){
    const from = fromEl.value, to = toEl.value;
    if (from){ const a = from.split('-').map(Number); p.set('from', utcEdge(cairoMidnight(a[0], a[1], a[2]) - 1000)); }
    if (to){ const b = to.split('-').map(Number); p.set('to', utcEdge(cairoMidnight(b[0], b[1], b[2] + 1) - 1000)); }
  }
  function pageRange(offset, count, total){
    if (!total) return '0 / 0';
    return (offset + 1) + '–' + Math.min(offset + count, total) + ' / ' + total;
  }

  function auth(){ return token ? { Authorization: 'Bearer ' + token } : {}; }

  /* Credentials travel in headers, never in a URL: a token in a query string
     ends up in history, in the Referer header and in any link that gets
     forwarded. Fetch the bytes with the Authorization header, then hand the
     browser a blob URL that carries no credential. */
  async function fetchBlob(path){
    const r = await fetch(window.API.base + path, { headers: auth(), mode: 'cors', cache: 'no-store' });
    if (r.status === 401){ logout(); throw new Error('Session expired'); }
    if (!r.ok){
      let msg = 'HTTP ' + r.status;
      if (r.status === 404) msg = t('panel.fileMissing');
      else if (r.status === 415) msg = t('panel.fileUnsupported');
      else { try { const d = await r.json(); if (d && d.error) msg = d.error; } catch (e) {} }
      const err = new Error(msg);
      err.status = r.status;
      throw err;
    }
    return r.blob();
  }

  function saveBlob(blob, filename){
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function imageExt(type){
    return type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg';
  }

  /* A custom order carries the logo it is printed from. Same path as a transfer
     screenshot, different route. */
  async function openLogo(ref){
    const w = window.open('', '_blank');
    try {
      const blob = await fetchBlob('/api/panel/orders/' + encodeURIComponent(ref) + '/asset');
      const url = URL.createObjectURL(blob);
      if (w) w.location.href = url;
      else saveBlob(blob, 'logo-' + ref + imageExt(blob.type));
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (err){
      if (w) w.close();
      window.toast(err.message);
    }
  }

  async function openScreenshot(ref){
    const w = window.open('', '_blank');   // opened synchronously so the popup blocker allows it
    try {
      const blob = await fetchBlob('/api/panel/screenshot/' + encodeURIComponent(ref));
      const url = URL.createObjectURL(blob);
      if (w) w.location.href = url;
      else saveBlob(blob, 'screenshot-' + ref + imageExt(blob.type));
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (err){
      if (w) w.close();
      window.toast(err.message);
    }
  }

  async function downloadInvoice(ref, btn){
    if (btn) btn.disabled = true;
    try { saveBlob(await fetchBlob('/api/invoice/' + encodeURIComponent(ref) + '.pdf'), 'invoice-' + ref + '.pdf'); }
    catch (err){ window.toast(err.message); }
    finally { if (btn) btn.disabled = false; }
  }

  async function api(path, opts){
    opts = opts || {};
    const r = await fetch(window.API.base + path, {
      method: opts.method || 'GET',
      headers: Object.assign({ 'Content-Type': 'application/json' }, auth(), opts.headers || {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    if (r.status === 401 && !opts.noLogout){ logout(); throw new Error('Session expired'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok){ const e = new Error(data.error || ('HTTP ' + r.status)); e.status = r.status; e.code = data.code || ''; throw e; }
    return data;
  }

  function show(which){
    $('loginView').hidden = which !== 'login';
    $('appView').hidden = which !== 'app';
  }

  function clearSession(){
    token = ''; sessionStorage.removeItem(TOKEN_KEY); show('login');
    /* Drop any half-finished code step, so the code form is never left in
       front of the next person at this browser. */
    totpChallenge = '';
    if ($('totpForm')) showLoginStep('pw');
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    // Do not leave customer rows sitting behind the login form.
    ['ordersOut', 'logsOut', 'notifsOut', 'bansOut'].forEach(id => { const el = $(id); if (el) el.innerHTML = ''; });
    ['whoami', 'pageInfo', 'logsInfo'].forEach(id => { const el = $(id); if (el) el.textContent = ''; });
  }

  function logout(){ clearSession(); }

  /* Sign out has to end the session on the server: clearing sessionStorage
     alone left the token valid for hours. */
  async function signOut(btn){
    if (btn) btn.disabled = true;
    try {
      if (token) {
        await fetch(window.API.base + '/api/panel/logout', { method: 'POST', headers: auth(), mode: 'cors', cache: 'no-store' });
      }
    } catch (e) { /* the local session still goes */ }
    clearSession();
    if (btn) btn.disabled = false;
  }

  /* ---------- login ---------- */
  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const user = ($('user').value || '').trim();
    const pw = $('pw').value;
    const box = $('loginAlert'); box.innerHTML = '';
    if (!user || !pw){
      box.innerHTML = '<div class="alert err">' + t('panel.loginFailed') + '</div>';
      (!user ? $('user') : $('pw')).focus();
      return;
    }
    try {
      const res = await window.API.post('/api/panel/login', { username: user, password: pw });
      if (res.totp_required){
        totpChallenge = res.challenge || '';
        $('pw').value = '';
        showLoginStep('code');
        return;
      }
      token = res.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      $('pw').value = '';
      showLoginStep('pw');
      start();
    } catch (err){
      let msg;
      if (err.status === 401 || err.status === 429) msg = t('srv.' + (err.data && err.data.code || 'BAD_CREDENTIALS'));
      else if (err.status) msg = esc(err.message);
      else msg = t('panel.netErr');
      box.innerHTML = '<div class="alert err">' + msg + '</div>';
    }
  });

  function showLoginStep(step){
    $('loginForm').hidden = step !== 'pw';
    $('totpForm').hidden = step !== 'code';
    if (step === 'code'){ const f = $('totpCode'); f.value = ''; f.focus(); }
    else { const u = $('user'); if (u) u.focus(); }
  }

  $('totpForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.submitter || $('totpForm').querySelector('button[type=submit]');
    if (btn && btn.disabled) return;
    const code = ($('totpCode').value || '').trim();
    const box = $('loginAlert'); box.innerHTML = '';
    if (btn){ btn.disabled = true; btn.classList.add('is-busy'); }
    try {
      const res = await window.API.post('/api/panel/login/totp', { challenge: totpChallenge, code });
      token = res.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      totpChallenge = '';
      /* The spinner becomes a check before the panel opens, so it is clear the
         code was accepted rather than the screen just changing. */
      if (btn){ btn.classList.remove('is-busy'); btn.classList.add('is-done'); }
      await new Promise(r => setTimeout(r, 650));
      if (btn){ btn.classList.remove('is-done'); btn.disabled = false; }
      showLoginStep('pw');
      start();
    } catch (err){
      /* A wrong or expired code is not a wrong password: say what failed. */
      if (btn){ btn.classList.remove('is-busy'); btn.classList.remove('is-done'); btn.disabled = false; }
      const msg = err.status === 429 ? t('srv.LOGIN_RATE') : t('panel.totpBadCode');
      box.innerHTML = '<div class="alert err">' + msg + '</div>';
      const f = $('totpCode'); if (f) f.select();
    }
  });
  $('totpBack').onclick = () => { totpChallenge = ''; showLoginStep('pw'); };

  $('logoutBtn').onclick = () => signOut($('logoutBtn'));

  /* ---------- tabs ---------- */
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    document.querySelectorAll('section[id^=tab-]').forEach(s => s.hidden = true);
    $('tab-' + b.dataset.tab).hidden = false;
    if (b.dataset.tab === 'orders') loadOrders();
    if (b.dataset.tab === 'logs') loadLogs();
    if (b.dataset.tab === 'bans') loadBans();
    if (b.dataset.tab === 'notifs') { loadAnalytics(); loadNotifs(notifFilter); markSeen(); }
    if (b.dataset.tab === 'orders') { markOrdersSeen(); }
    autoRefresh();
    if (b.dataset.tab === 'settings') loadSettings();
    if (b.dataset.tab === 'security') loadSecurity();
  });

  /* ---------- orders ---------- */
  /* What is in the order, line by line. The stored summary name ("Hexa Card
     (Custom) +1") is not a packing list: it says nothing about the second
     product, so both the table and the detail read the real lines. An order
     placed before lines were recorded has none, and falls back to the one name
     and quantity it carries. */
  function orderLines(o){
    return Array.isArray(o.lines) ? o.lines.filter(l => l && l.product_name) : [];
  }
  function itemCell(o){
    const lines = orderLines(o);
    if (!lines.length) return esc(o.product_name) + ' &times; ' + esc(o.qty);
    return lines.map(l =>
      '<span style="display:block;white-space:nowrap">' + esc(l.product_name) + ' &times; ' + esc(l.qty) + '</span>'
    ).join('');
  }
  function linesTable(o){
    const lines = orderLines(o);
    const ship = Number(o.shipping || 0);
    const head = lines.length
      ? '<table style="width:100%;font-size:13px;margin:0"><thead><tr>' +
        '<th style="text-align:start">' + t('panel.item') + '</th>' +
        '<th style="text-align:start">' + t('ck.qty') + '</th>' +
        '<th style="text-align:start">' + t('panel.total') + '</th></tr></thead><tbody>' +
        lines.map(l => '<tr><td>' + esc(l.product_name) + (Number(l.has_logo) ? ' <span class="hint">' + t('panel.viewLogo') + '</span>' : '') + '</td>' +
          '<td>' + esc(l.qty) + '</td><td class="mono">' + window.money(Number(l.total) || 0) + '</td></tr>').join('') +
        '</tbody></table>'
      : '<div class="hint">' + esc(o.product_name) + ' &times; ' + esc(o.qty) + '</div>';
    return '<div style="margin-top:10px">' + head +
      '<div class="hint" style="margin-top:6px">' + t('ck.ship') + ': ' + window.money(ship) +
        (o.governorate_name ? ' · ' + esc(o.governorate_name) : '') + '</div>' +
      '<div style="margin-top:4px">' + t('panel.total') + ': <strong>' + window.money(o.total) + '</strong></div></div>';
  }
  async function loadOrders(){
    const p = new URLSearchParams();
    if ($('fStatus').value) p.set('status', $('fStatus').value);
    if ($('fQ').value.trim()) p.set('q', $('fQ').value.trim());
    boundParams(p, $('fFrom'), $('fTo'));
    if ($('fDeleted').value) p.set('deleted', $('fDeleted').value);
    p.set('limit', PAGE); p.set('offset', ordersOffset);
    const out = $('ordersOut');
    openRef = null;
    out.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const d = await api('/api/panel/orders?' + p.toString());
      ordersTotal = Number(d.total) || 0;
      if (!d.orders.length && ordersOffset > 0){
        ordersOffset = Math.max(0, Math.floor(Math.max(0, ordersTotal - 1) / PAGE) * PAGE);
        return loadOrders();
      }
      if (!d.orders.length){ out.innerHTML = '<div class="alert warn">' + t('panel.noOrders') + '</div>'; $('pageInfo').textContent = pageRange(ordersOffset, 0, ordersTotal); }
      else out.innerHTML = `<div style="overflow:auto"><table>
        <thead><tr><th>${t('panel.ref')}</th><th>${t('panel.date')}</th><th>${t('panel.customer')}</th><th>${t('panel.item')}</th><th>${t('panel.total')}</th>
        <th>${t('panel.status')}</th><th></th></tr></thead><tbody>
        ${d.orders.map(o => `<tr data-ref="${esc(o.ref)}">
          <td class="mono">${esc(o.ref)}</td>
          <td class="mono" title="${esc(utcTitle(o.created_at))}">${esc(stamp(o.created_at))}</td>
          <td><strong>${esc(o.customer_name)}</strong><br><span class="hint">${o.email ? esc(o.email) + '<br>' : ''}${esc(o.phone)}</span></td>
          <td>${itemCell(o)}</td>
          <td class="mono">${window.money(o.total)}</td>
          <td><span class="badge ${esc(o.status)}">${esc(t('st.' + o.status) === 'st.' + o.status ? o.status : t('st.' + o.status))}</span>${o.deleted_at ? ` <span class="badge rejected">${t('panel.deleted')}</span>` : ''}</td>
          <td style="white-space:nowrap"><button class="icon-btn" data-open="${esc(o.ref)}">${t('panel.open')}</button>
            ${o.ip ? `<button class="icon-btn" data-ban="${esc(o.ip)}" title="${t('panel.ban')}">${t('panel.banShort')}</button>` : ''}</td>
        </tr>
        <tr id="detail-${esc(o.ref)}" hidden><td colspan="7" style="background:var(--surface-2)"></td></tr>`).join('')}
        </tbody></table></div>`;
      $('pageInfo').textContent = pageRange(ordersOffset, d.orders.length, ordersTotal);
      $('prevPage').disabled = ordersOffset === 0;
      $('nextPage').disabled = ordersOffset + PAGE >= ordersTotal;
      out.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openOrder(b.dataset.open));
      out.querySelectorAll('[data-ban]').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); askBan(b.dataset.ban, ''); });
    } catch (err){
      out.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
    }
  }

  async function openOrder(ref){
    const row = $('detail-' + ref);
    if (!row) return;
    if (!row.hidden){ row.hidden = true; openRef = null; return; }
    row.hidden = false;
    openRef = ref;
    const cell = row.firstElementChild;
    cell.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const o = await api('/api/panel/orders/' + encodeURIComponent(ref));
      cell.innerHTML = `
        <div class="odetail">
          <div>
            <div class="line" style="font-size:13px"><strong>${esc(o.customer_name)}</strong></div>
            <div class="hint">${o.email ? esc(o.email) + '<br>' : ''}${esc(o.phone)}<br>${esc(o.address)}<br>${esc(o.city)}</div>
            <div class="hint" style="margin-top:8px">${esc(o.notes || '')}</div>
            ${o.method ? `<div class="hint" style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">${t('panel.method')}:<img src="../assets/img/pm-${o.method === 'instapay' ? 'instapay' : 'vodafone'}.png" alt="" width="20" height="20" style="border-radius:5px;flex:none"><strong>${o.method === 'instapay' ? 'InstaPay' : 'Vodafone Cash'}</strong>${o.sender_number ? `<span dir="ltr">· ${t('panel.fromNumber')} <span class="mono">${esc(o.sender_number)}</span></span>` : ''}</div>` : ''}
            <div class="hint" style="margin-top:8px">
              ${esc(stamp(o.created_at, true))}<br>${t('panel.ipShort')}: ${esc(o.ip || '')}
              ${o.ip ? `<button class="icon-btn" type="button" data-ban="${esc(o.ip)}" style="margin-inline-start:8px">${t('panel.banShort')}</button>` : ''}</div>
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-ghost" style="height:36px" type="button" data-shot="${esc(o.ref)}">${t('panel.viewShot')}</button>
              ${o.has_logo ? `<button class="btn btn-ghost" style="height:36px" type="button" data-logo="${esc(o.ref)}">${t('panel.viewLogo')}</button>` : ''}
              <button class="btn btn-ghost" style="height:36px" type="button" data-invoice="${esc(o.ref)}">${t('panel.invoice')}</button>
            </div>
          </div>
          <div>
            <div class="field"><label>${t('panel.note')}</label><textarea id="note-${esc(o.ref)}" rows="2" dir="auto" style="width:100%;box-sizing:border-box;resize:vertical;min-height:64px;padding:10px 12px;line-height:1.6;font:inherit">${esc(o.status_note || '')}</textarea></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${o.deleted_at ? `<span class="hint">${t('panel.deleted')}</span>` : ((NEXT_STATUS[o.status] || []).map(st => {
                const bad = st === 'cancelled' || st === 'rejected';
                return `<button class="btn ${bad ? 'btn-ghost' : 'btn-primary'}" style="height:38px${bad ? ';border-color:var(--danger);color:var(--danger)' : ''}" data-act="${st}">${bad ? '' : t('panel.next') + ': '}${esc(t('st.' + st))}</button>`;
              }).join('') || `<span class="hint">${t('panel.finalState')}</span>`)}
            </div>
            <div class="hint" style="margin-top:8px">${t('panel.refundNote')}</div>
            <div class="hint" style="margin-top:6px">${t('panel.statusNow')}: <span class="badge ${esc(o.status)}">${esc(t('st.' + o.status))}</span></div>
            ${linesTable(o)}
            <div style="margin-top:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              ${o.deleted_at
                ? `<div class="hint">${t('panel.deletedOn')}: ${esc((o.deleted_at || '').replace('T', ' ').slice(0, 16))} · ${esc(o.deleted_by || '')}</div>
                   <button class="btn btn-ghost" type="button" style="height:34px" data-restore="${esc(o.ref)}">${t('panel.restore')}</button>`
                : `<button class="btn btn-ghost" type="button" style="height:34px;border-color:var(--danger);color:var(--danger)" data-del="${esc(o.ref)}">${t('panel.delete')}</button>`}
            </div>
          </div>
        </div>`;
      /* The note box grows to fit what it holds, so a long Arabic note is read in
         full instead of scrolling inside two rows. */
      cell.querySelectorAll('textarea[id^="note-"]').forEach(ta => {
        const fit = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; };
        fit();
        /* Measured again after the fonts and the phone layout settle, and after a
           rotation, so a long note is never left with its last line cut off. */
        requestAnimationFrame(fit);
        setTimeout(fit, 250);
        setTimeout(fit, 900);
        window.addEventListener('resize', fit);
        ta.addEventListener('input', fit);
      });
      cell.querySelectorAll('[data-ban]').forEach(b => b.onclick = () => askBan(b.dataset.ban, ''));
      cell.querySelectorAll('[data-shot]').forEach(b => b.onclick = () => openScreenshot(b.dataset.shot));
      cell.querySelectorAll('[data-logo]').forEach(b => b.onclick = () => openLogo(b.dataset.logo));
      cell.querySelectorAll('[data-invoice]').forEach(b => b.onclick = () => downloadInvoice(b.dataset.invoice, b));
      cell.querySelectorAll('[data-del]').forEach(b => b.onclick = () => askDelete(b.dataset.del));
      cell.querySelectorAll('[data-restore]').forEach(b => b.onclick = () => restoreOrder(b.dataset.restore, b));
      cell.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
        b.disabled = true;
        try {
          await api('/api/panel/orders/' + encodeURIComponent(o.ref), {
            method: 'POST',
            body: { status: b.dataset.act, note: $('note-' + o.ref).value.trim() }
          });
          window.toast(t('panel.saved'));
          loadOrders();
        } catch (err){ window.toast(err.message); b.disabled = false; }
      });
    } catch (err){ cell.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  }

  $('applyOrders').onclick = () => { ordersOffset = 0; loadOrders(); };
  $('resetOrders').onclick = () => { $('fStatus').value=''; $('fQ').value=''; $('fFrom').value=''; $('fTo').value=''; if ($('fDeleted')) $('fDeleted').value=''; ordersOffset = 0; loadOrders(); };
  $('prevPage').onclick = () => { ordersOffset = Math.max(0, ordersOffset - PAGE); loadOrders(); };
  $('nextPage').onclick = () => { if (ordersOffset + PAGE < ordersTotal){ ordersOffset += PAGE; loadOrders(); } };

  /* ---------- logs ---------- */
  const ACTIONS = ['order.created','order.payment_submitted','order.status_changed','order.deleted','order.restored','order.viewed','invoice.downloaded','screenshot.viewed',
                   'invoice.legacy_credential','screenshot.legacy_credential',
                   'panel.login.success','panel.login.failed','panel.logout','settings.updated',
                   'notify.failed','notify.retried','notify.image_sent','turnstile.rejected','rate.limited',
                   'ip.blocked','ip.banned','ip.unbanned',
                   'product.created','product.updated','product.deleted'];
  async function loadLogs(){
    const p = new URLSearchParams();
    if ($('lActor').value.trim()) p.set('actor', $('lActor').value.trim());
    if ($('lAction').value) p.set('action', $('lAction').value);
    if ($('lQ').value.trim()) p.set('q', $('lQ').value.trim());
    boundParams(p, $('lFrom'), $('lTo'));
    p.set('limit', PAGE); p.set('offset', logsOffset);
    const out = $('logsOut');
    out.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const d = await api('/api/panel/logs?' + p.toString());
      logsTotal = Number(d.total) || 0;
      if (!d.logs.length && logsOffset > 0){
        logsOffset = Math.max(0, Math.floor(Math.max(0, logsTotal - 1) / PAGE) * PAGE);
        return loadLogs();
      }
      if (!d.logs.length){ out.innerHTML = '<div class="alert warn">' + t('panel.noLogs') + '</div>'; $('logsInfo').textContent = pageRange(logsOffset, 0, logsTotal); }
      else out.innerHTML = `<div style="overflow:auto"><table>
        <thead><tr><th>${t('panel.when')}</th><th>${t('panel.actor')}</th><th>${t('panel.action')}</th>
        <th>${t('panel.target')}</th><th>${t('panel.details')}</th></tr></thead><tbody>
        ${d.logs.map(l => `<tr>
          <td class="mono" title="${esc(utcTitle(l.ts))}">${esc(stamp(l.ts, true))}</td>
          <td>${esc(l.actor)}<br><span class="hint">${esc(l.actor_type)}${l.ip ? ' · ' + esc(l.ip) : ''}</span>${l.ip ? ` <button class="icon-btn" data-ban="${esc(l.ip)}" style="height:24px;padding:0 8px;font-size:11px">${t('panel.banShort')}</button>` : ''}</td>
          <td class="mono">${esc(l.action)}</td>
          <td class="mono">${esc(l.target || '')}</td>
          <td class="hint" style="max-width:420px">${esc(l.details || '')}</td>
        </tr>`).join('')}</tbody></table></div>`;
      out.querySelectorAll('[data-ban]').forEach(b => b.onclick = () => askBan(b.dataset.ban, ''));
      $('logsInfo').textContent = pageRange(logsOffset, d.logs.length, logsTotal);
      $('prevLogs').disabled = logsOffset === 0;
      $('nextLogs').disabled = logsOffset + PAGE >= logsTotal;
    } catch (err){
      out.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
    }
  }


  /* ---------- notifications ---------- */
  let notifFilter = 'all';
  let refreshTimer = null;

  function setBadge(el, n, title){
    if (!el) return;
    if (n > 0){ el.textContent = n > 9 ? '9+' : String(n); el.style.display = 'inline-block'; el.title = title; }
    else { el.style.display = 'none'; }
  }

  async function refreshBadge(){
    try {
      const [orders, notifs] = await Promise.all([
        api('/api/panel/orders?status=pending&limit=1'),
        api('/api/panel/notifications?filter=failed')
      ]);
      /* Orders nobody has opened the list to see yet; falls back to the waiting
         count if the worker in front of the panel predates the unseen count. */
      setBadge($('ordersBadge'), Number(orders.unseen != null ? orders.unseen : orders.total) || 0, t('panel.newOrders'));
      /* The dot counts notifications nobody has looked at yet, not undelivered
         ones: it is the unread marker, so opening the list clears it. */
      setBadge($('notifBadge'), Number(notifs.unseen) || 0, t('panel.notifs'));
    } catch (e) {}
  }

  async function markOrdersSeen(){
    /* Opening the list clears the Orders dot at once, then tells the server the
       list has been read so it stays clear on the next load. */
    setBadge($('ordersBadge'), 0);
    try { await api('/api/panel/orders/seen', { method: 'POST' }); } catch (e) {}
    refreshBadge();
  }

  async function markSeen(){
    /* Clear the dot first, so opening a section visibly clears it even before the
       server answers, then read the real count back. */
    setBadge($('notifBadge'), 0);
    try { await api('/api/panel/notifications/seen', { method: 'POST' }); } catch (e) {}
    refreshBadge();
  }

  /* ---------- analytics ----------
     Read from the server's daily totals. Nothing is computed here beyond the
     shape of the ring, so the panel and the database can never disagree. */
  let anaFrom = '', anaTo = '', anaPeriod = 7;

  function ringFill(part, whole) {
    const el = $('anaRing');
    if (!el) return;
    const C = 2 * Math.PI * 34;
    const pct = whole > 0 ? Math.max(0, Math.min(1, part / whole)) : 0;
    el.setAttribute('stroke-dasharray', String(C));
    el.setAttribute('stroke-dashoffset', String(C * (1 - pct)));
  }

  function num(n) { return window.num ? window.num(String(n)) : String(n); }

  function setPressed(bar, attr, val) {
    if (!bar) return;
    bar.querySelectorAll('[' + attr + ']').forEach(btn => {
      btn.setAttribute('aria-pressed', btn.getAttribute(attr) === String(val) ? 'true' : 'false');
    });
  }

  /* One row of a list card: name, value, share bar. */
  function anaRow(name, val, max, mono) {
    const pct = max > 0 ? Math.max(0, Math.min(100, (val / max) * 100)) : 0;
    return `<div class="ana-row">
      <div class="ana-name${mono ? ' mono' : ''}">${name}</div>
      <div class="ana-val${val ? '' : ' zero'}">${num(val)}</div>
      <div class="ana-bar"><i style="width:${pct}%"></i></div>
    </div>`;
  }

  async function loadAnalytics(from, to) {
    const body = $('anaProducts');
    if (!body) return;
    if (from) anaFrom = from;
    if (to) anaTo = to;
    const qs = [];
    if (anaFrom) qs.push('from=' + encodeURIComponent(anaFrom));
    if (anaTo) qs.push('to=' + encodeURIComponent(anaTo));
    body.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    if ($('anaPages')) $('anaPages').innerHTML = '';
    let d;
    try { d = await api('/api/panel/analytics' + (qs.length ? '?' + qs.join('&') : '')); }
    catch (e) { body.innerHTML = '<div class="alert err">' + esc(e.message) + '</div>'; return; }

    const ar = document.documentElement.lang === 'ar';
    anaFrom = d.range.from; anaTo = d.range.to;
    if ($('anaFrom')) $('anaFrom').value = d.range.from;
    if ($('anaTo')) $('anaTo').value = d.range.to;

    /* Today card: one unit, visits. The ring is today's visits against the
       busiest day in the selected period, and the note says which day that is. */
    const today = d.today || { visits: 0, opens: 0, clicks: 0 };
    const days = d.days || [];
    const busiest = days.reduce((m, x) => Math.max(m, x.visits || 0), 0);
    const ringMax = Math.max(busiest, today.visits || 0);
    $('anaToday').textContent = num(today.visits || 0);
    ringFill(today.visits || 0, Math.max(ringMax, 1));
    $('anaOpensToday').textContent = num(today.opens || 0);
    $('anaClicksToday').textContent = num(today.clicks || 0);
    const note = $('anaRingNote');
    if (note) note.textContent = t('ana.ringNote').replace('{n}', num(ringMax));

    /* Period card: the four figures for the selected range. */
    const products = (d.products || []).slice().sort((x, y) =>
      (y.clicks - x.clicks) || String(x.name || '').localeCompare(String(y.name || '')));
    const clicksSum = products.reduce((sum, x) => sum + (x.clicks || 0), 0);
    $('anaUnique').textContent = num((d.range && d.range.visitors) || 0);
    $('anaVisits').textContent = num((d.range && d.range.visits) || 0);
    $('anaOpens').textContent = num((d.range && d.range.opens) || 0);
    $('anaClicks').textContent = num((d.range && d.range.clicks != null) ? d.range.clicks : clicksSum);

    /* Order button clicks per product. A product with no clicks keeps its row
       at zero: that is information, not something to hide. */
    const maxC = products.reduce((m, x) => Math.max(m, x.clicks || 0), 0);
    body.innerHTML = products.length
      ? `<div class="ana-list">${products.map(x => anaRow(
          esc(ar ? (x.name_ar || x.name) : x.name) +
          (x.gone ? ' <span class="badge rejected">' + t('ana.removed') + '</span>' : ''),
          x.clicks || 0, maxC)).join('')}</div>`
      : `<div class="ana-empty">${t('ana.noClicks')}</div>`;

    /* Pages opened. The path is a Latin run inside an Arabic page, so it is
       isolated: without it the leading slash jumps to the other end. */
    const pages = d.pages || [];
    const maxP = pages.reduce((m, x) => Math.max(m, x.opens || 0), 0);
    if ($('anaPages')) $('anaPages').innerHTML = pages.length
      ? `<div class="ana-list">${pages.map(x => anaRow(
          '<bdi dir="ltr">' + esc(x.path) + '</bdi>', x.opens || 0, maxP, true)).join('')}</div>`
      : `<div class="ana-empty">${t('ana.noPages')}</div>`;
  }

  if ($('anaPeriodBar')) {
    $('anaPeriodBar').querySelectorAll('[data-ana]').forEach(btn => {
      btn.onclick = () => {
        anaPeriod = Number(btn.dataset.ana) || 7;
        setPressed($('anaPeriodBar'), 'data-ana', anaPeriod);
        const to = new Date();
        const from = new Date(Date.now() - (anaPeriod - 1) * 86400000);
        const iso = x => x.toISOString().slice(0, 10);
        loadAnalytics(iso(from), iso(to));
      };
    });
    ['anaFrom', 'anaTo'].forEach(id => {
      const el = $(id);
      if (el) el.onchange = () => {
        $('anaPeriodBar').querySelectorAll('[data-ana]').forEach(b => b.setAttribute('aria-pressed', 'false'));
        loadAnalytics($('anaFrom').value, $('anaTo').value);
      };
    });
  }

  async function loadNotifs(filter){
    notifFilter = filter || 'all';
    setPressed($('notifFilterBar'), 'data-notif', notifFilter);
    const out = $('notifsOut');
    out.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const d = await api('/api/panel/notifications?filter=' + encodeURIComponent(notifFilter));
      const rows = d.notifications || [];
      if (!rows.length){ out.innerHTML = '<div class="ana-empty">' + t('panel.noNotifs') + '</div>'; return; }
      const retry = n => n.status === 'failed' ? `<button class="icon-btn" data-retry="${n.id}">${t('panel.retry')}</button>` : '';

      /* A phone gets two short lines per notification; a wide screen keeps the
         full table. Both are in the DOM and CSS picks one. */
      const cards = `<div class="notif-list">${rows.map(n => `<div class="notif">
          <div class="notif-top">
            <strong class="mono">${esc(n.kind)}</strong>
            <span class="mono" title="${esc(utcTitle(n.ts))}">${esc(stamp(n.ts, true))}</span>
          </div>
          <div class="notif-sub">
            ${n.ref ? `<span class="pill mono">${esc(n.ref)}</span>` : ''}
            <span class="badge ${n.status === 'sent' ? 'confirmed' : 'rejected'}">${esc(n.status)}</span>
            <span class="pill">${esc(n.channel)}</span>
            ${n.attempts > 1 ? `<span class="hint">x${num(n.attempts)}</span>` : ''}
            ${retry(n)}
          </div>
        </div>`).join('')}</div>`;

      const table = `<div class="notif-table"><div style="overflow:auto"><table>
        <thead><tr><th>${t('panel.when')}</th><th>${t('panel.event')}</th><th>${t('panel.ref')}</th><th>${t('panel.channel')}</th><th>${t('panel.status')}</th><th>${t('panel.details')}</th><th></th></tr></thead><tbody>
        ${rows.map(n => `<tr>
          <td class="mono" title="${esc(utcTitle(n.ts))}">${esc(stamp(n.ts, true))}</td>
          <td class="mono">${esc(n.kind)}</td>
          <td class="mono">${esc(n.ref || '')}</td>
          <td>${esc(n.channel)}</td>
          <td><span class="badge ${n.status === 'sent' ? 'confirmed' : 'rejected'}">${esc(n.status)}</span>${n.attempts > 1 ? ' <span class="hint">x' + num(n.attempts) + '</span>' : ''}</td>
          <td class="hint" style="max-width:320px">${esc(n.error || '')}</td>
          <td>${retry(n)}</td>
        </tr>`).join('')}</tbody></table></div></div>`;

      out.innerHTML = cards + table;
      out.querySelectorAll('[data-retry]').forEach(btn => btn.onclick = async () => {
        btn.disabled = true;
        try { await api('/api/panel/notifications/' + btn.dataset.retry + '/retry', { method: 'POST' }); await loadNotifs(notifFilter); await refreshBadge(); }
        catch (err){ btn.disabled = false; alert(err.message); }
      });
    } catch (err){ out.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  }

  function autoRefresh(){
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
      if ($('appView').hidden) return;
      // never rebuild the table under someone typing a note: an open order stays open
      if (!$('tab-orders').hidden && !openRef) loadOrders();
      refreshBadge();
    }, 20000);
  }

  /* ---------- banned IPs ---------- */
  let banList = [];

  async function loadBans(){
    const out = $('bansOut');
    out.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const d = await api('/api/panel/bans');
      banList = d.bans || [];
      renderBans();
    } catch (err){ out.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  }

  function renderBans(){
    const out = $('bansOut');
    const q = ($('banSearch').value || '').trim().toLowerCase();
    const rows = q ? banList.filter(b => (b.ip || '').toLowerCase().includes(q) || (b.reason || '').toLowerCase().includes(q)) : banList;
    if (!rows.length){
      out.innerHTML = '<div class="alert warn">' + (q ? t('panel.noBanMatch') : t('panel.noBans')) + '</div>';
      return;
    }
    out.innerHTML = `<div style="overflow:auto"><table>
      <thead><tr><th>${t('panel.ip')}</th><th>${t('panel.when')}</th><th>${t('panel.banReason')}</th><th></th></tr></thead><tbody>
      ${rows.map(b => `<tr>
        <td class="mono">${esc(b.ip)}</td>
        <td class="mono" title="${esc(utcTitle(b.created_at))}">${esc(stamp(b.created_at, true))}</td>
        <td class="hint">${esc(b.reason || '')}</td>
        <td><button class="icon-btn" data-unban="${esc(b.ip)}">${t('panel.unban')}</button></td>
      </tr>`).join('')}</tbody></table></div>`;
    out.querySelectorAll('[data-unban]').forEach(btn => btn.onclick = async () => {
      btn.disabled = true;
      try { await api('/api/panel/bans/' + encodeURIComponent(btn.dataset.unban), { method: 'DELETE' }); await loadBans(); }
      catch (err){ btn.disabled = false; alert(err.message); }
    });
  }

  let pendingBan = null;
  function askBan(ip, reason){
    pendingBan = { ip, reason: reason || '' };
    $('banDialogIp').textContent = ip;
    $('banDialog').style.display = 'flex';
    $('banConfirm').focus();
  }

  function wireBans(){
    $('banSearch').addEventListener('input', renderBans);
    $('banAdd').addEventListener('click', () => {
      const ip = ($('banIp').value || '').trim();
      const reason = ($('banReason').value || '').trim();
      if (!ip) { $('banIp').focus(); return; }
      askBan(ip, reason);
    });
    $('banCancel').addEventListener('click', () => { $('banDialog').style.display = 'none'; pendingBan = null; });
    $('banConfirm').addEventListener('click', async () => {
      if (!pendingBan) return;
      const btn = $('banConfirm');
      btn.disabled = true;
      try {
        await api('/api/panel/bans', { method: 'POST', body: { ip: pendingBan.ip, reason: pendingBan.reason } });
        $('banDialog').style.display = 'none'; pendingBan = null;
        $('banIp').value = ''; $('banReason').value = '';
        if (!$('tab-bans').hidden) await loadBans();
      } catch (err){ alert(err.message); }
      btn.disabled = false;
    });
  }

  /* ---------- delete an order (soft delete, audited) ---------- */
  let pendingDelete = null;
  function askDelete(ref){
    pendingDelete = ref;
    $('deleteDialogRef').textContent = ref;
    $('deleteReason').value = '';
    $('deleteDialog').style.display = 'flex';
    $('deleteCancel').focus();
  }

  /* Undo a soft delete. Without this, one wrong click hides a paid order until
     someone edits SQL by hand. */
  async function restoreOrder(ref, btn){
    if (btn) btn.disabled = true;
    try {
      await api('/api/panel/orders/' + encodeURIComponent(ref) + '/restore', { method: 'POST' });
      window.toast(t('panel.restoreDone'));
      await loadOrders();
    } catch (err){
      window.toast(err.message);
      if (btn) btn.disabled = false;
    }
  }

  function wireDelete(){
    $('deleteCancel').addEventListener('click', () => { $('deleteDialog').style.display = 'none'; pendingDelete = null; });
    $('deleteConfirm').addEventListener('click', async () => {
      if (!pendingDelete) return;
      const btn = $('deleteConfirm');
      const ref = pendingDelete;
      btn.disabled = true;
      try {
        await api('/api/panel/orders/' + encodeURIComponent(ref), { method: 'DELETE', body: { reason: ($('deleteReason').value || '').trim() } });
        $('deleteDialog').style.display = 'none';
        pendingDelete = null;
        window.toast(t('panel.deleteDone'));
        const row = $('detail-' + ref);
        if (row) row.hidden = true;
        await loadOrders();
      } catch (err){ window.toast(err.message); }
      btn.disabled = false;
    });
  }

  ACTIONS.forEach(a => { const o = document.createElement('option'); o.value = a; o.textContent = a; $('lAction').appendChild(o); });
  wireBans();
  wireDelete();
  if ($('notifFilterBar')) $('notifFilterBar').querySelectorAll('[data-notif]').forEach(b => {
    b.onclick = () => loadNotifs(b.dataset.notif);
  });
  refreshBadge();
  $('applyLogs').onclick = () => { logsOffset = 0; loadLogs(); };
  $('resetLogs').onclick = () => { $('lActor').value=''; $('lAction').value=''; $('lQ').value=''; $('lFrom').value=''; $('lTo').value=''; logsOffset = 0; loadLogs(); };
  $('prevLogs').onclick = () => { logsOffset = Math.max(0, logsOffset - PAGE); loadLogs(); };
  $('nextLogs').onclick = () => { if (logsOffset + PAGE < logsTotal){ logsOffset += PAGE; loadLogs(); } };

  /* ---------- settings ---------- */
  async function loadSettings(){
    try {
      const s = await api('/api/panel/settings');
      $('sVf').value = s.vodafone || ''; $('sIp').value = s.instapay || '';
      $('sWa').value = s.whatsapp || ''; $('sMail').value = s.email || '';
    } catch (err){ $('settingsAlert').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  }
  $('settingsForm').onsubmit = async e => {
    e.preventDefault();
    $('settingsAlert').innerHTML = '';
    try {
      await api('/api/panel/settings', { method: 'POST', body: {
        vodafone: $('sVf').value.trim(), instapay: $('sIp').value.trim(),
        whatsapp: $('sWa').value.trim(), email: $('sMail').value.trim()
      }});
      sessionStorage.removeItem('hexa_settings');
      $('settingsAlert').innerHTML = '<div class="alert ok">' + t('panel.saved') + '</div>';
    } catch (err){ $('settingsAlert').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  };

  /* A wrong password on this screen is a typo, not a dead session: the worker
     answers 403 BAD_PASSWORD for it and 401 only when the session is gone, so
     the admin keeps their place and gets a line they can read. */
  function secErrText(err){
    const key = err && err.code ? 'srv.' + err.code : '';
    if (key && t(key) !== key) return t(key);
    return (err && err.message) || '';
  }

  /* ---------- two-factor ---------- */
  async function loadSecurity(){
    const box = $('secState'), alertBox = $('secAlert');
    alertBox.innerHTML = '';
    try {
      const s = await api('/api/panel/security');
      const rows = [];
      const stateLine = s.enrolled
        ? (s.enforce === false ? t('panel.totpOnUnenforced') : t('panel.totpOn'))
        : t('panel.totpOffEnroll');
      rows.push('<p>' + esc(stateLine) + '</p>');
      if (s.enrolled) rows.push('<p><span class="pill">' + esc(String(s.recovery_codes_left)) + ' ' + esc(t('panel.totpLeft')) + '</span></p>');
      if (s.key_problem) rows.push('<div class="alert err">' + esc(t('panel.totpKeyProblem')) + '</div>');
      box.innerHTML = rows.join('');
      $('secCurrentWrap').hidden = !s.enrolled;
      $('secRegen').hidden = !s.enrolled;
      $('secStep').hidden = true;
      $('secCodes').hidden = true;
      /* Shown once means gone from the page, not merely hidden: the codes,
         the fields and the password this screen collected are all wiped. */
      $('secCodeList').textContent = '';
      $('secPw').value = '';
      $('secCode').value = '';
      $('secCurrent').value = '';
      $('secRegenCode').value = '';
      const key = $('secKey');
      key.textContent = '';
      delete key.dataset.secret;
    } catch (err){
      alertBox.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
    }
  }

  function wireSecurity(){
    $('secStart').onclick = async () => {
      const alertBox = $('secAlert'); alertBox.innerHTML = '';
      try {
        const r = await api('/api/panel/security/totp/begin', { method: 'POST', body: { password: $('secPw').value }, noLogout: true });
        const key = $('secKey');
        key.textContent = r.secret_grouped || r.secret;
        key.dataset.secret = r.secret;
        $('secStep').hidden = false;
        $('secCurrentWrap').hidden = !r.replace_existing;
        $('secCode').value = '';
        $('secCurrent').value = '';
        $('secCodes').hidden = true;
      } catch (err){
        if (err.status === 401){ logout(); return; }
        alertBox.innerHTML = '<div class="alert err">' + esc(secErrText(err)) + '</div>';
      }
    };

    $('secCopyKey').onclick = async () => {
      try { await navigator.clipboard.writeText($('secKey').textContent); $('secCopyKey').textContent = t('panel.totpCopied'); } catch (e) {}
    };

    $('secConfirm').onclick = async () => {
      const alertBox = $('secAlert'); alertBox.innerHTML = '';
      const body = { password: $('secPw').value, secret: $('secKey').dataset.secret || '', code: $('secCode').value.trim() };
      if (!$('secCurrentWrap').hidden) body.current_code = $('secCurrent').value.trim();
      try {
        const r = await api('/api/panel/security/totp/confirm', { method: 'POST', body, noLogout: true });
        const codes = (r.recovery_codes || []).join('\n');
        const key = $('secKey'); key.textContent = ''; delete key.dataset.secret;
        $('secStep').hidden = true;
        /* Refresh first, then write the codes: loadSecurity clears the list and
           the fields, so showing the codes before it would blank them a moment
           later and the admin would never get to read or copy them. */
        await loadSecurity();
        $('secCodeList').textContent = codes;
        $('secCodes').hidden = false;
        $('secAlert').innerHTML = '<div class="alert ok">' + esc(t('panel.saved')) + '</div>';
      } catch (err){
        if (err.status === 401){ logout(); return; }
        alertBox.innerHTML = '<div class="alert err">' + esc(secErrText(err)) + '</div>';
      }
    };

    $('secCopyCodes').onclick = async () => {
      try {
        await navigator.clipboard.writeText($('secCodeList').textContent);
        $('secCopyCodes').textContent = t('panel.totpCopied');
      } catch (e) {}
    };

    $('secRegenBtn').onclick = async () => {
      const alertBox = $('secAlert'); alertBox.innerHTML = '';
      try {
        /* The setup step's code box belongs to enrollment and only exists after
           "Get setup key", which rotates the secret. Regenerate needs its own
           field, or it asks for something that is not on screen. */
        const r = await api('/api/panel/security/recovery/regenerate', { method: 'POST', body: { password: $('secPw').value, code: $('secRegenCode').value.trim() }, noLogout: true });
        const codes = (r.recovery_codes || []).join('\n');
        await loadSecurity();
        $('secCodeList').textContent = codes;
        $('secCodes').hidden = false;
        $('secAlert').innerHTML = '<div class="alert ok">' + esc(t('panel.saved')) + '</div>';
      } catch (err){
        if (err.status === 401){ logout(); return; }
        alertBox.innerHTML = '<div class="alert err">' + esc(secErrText(err)) + '</div>';
      }
    };
  }

  /* ---------- boot ---------- */
  async function start(){
    try {
      const me = await api('/api/panel/me');
      show('app');
      $('whoami').textContent = me.user;
      const banner = $('totpBanner');
      if (banner && me.totp){
        /* .alert.err carries display:block, which beats the hidden attribute, so
           an empty red bar showed for every admin. Toggle display instead. */
        if (me.totp.enforce === false && me.totp.enrolled){ banner.textContent = t('panel.totpOffBanner'); banner.style.display = 'block'; }
        else if (me.totp.key_problem){ banner.textContent = t('panel.totpKeyProblem'); banner.style.display = 'block'; }
        else { banner.textContent = ''; banner.style.display = 'none'; }
      }
      loadOrders();
      refreshBadge();
      autoRefresh();
    } catch (e){ show('login'); }
  }
  document.addEventListener('hexa:ready', () => {
    window.applyI18n();
    wireSecurity();
    if (token) start(); else show('login');
  });
  document.addEventListener('hexa:lang', () => window.applyI18n());
})();
