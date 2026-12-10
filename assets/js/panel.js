/* Panel dashboard logic */
(function(){
  const TOKEN_KEY = 'hexa_panel_token';
  let token = sessionStorage.getItem(TOKEN_KEY) || '';
  let ordersOffset = 0, logsOffset = 0;
  const PAGE = 25;
  const NEXT_STATUS = {
    pending_payment: ['pending', 'cancelled'],
    pending: ['confirmed', 'rejected'],
    confirmed: ['in_production', 'cancelled'],
    in_production: ['shipped', 'cancelled'],
    shipped: ['delivered'],
    delivered: [], rejected: [], cancelled: []
  };
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function auth(){ return token ? { Authorization: 'Bearer ' + token } : {}; }

  async function api(path, opts){
    opts = opts || {};
    const r = await fetch(window.API.base + path, {
      method: opts.method || 'GET',
      headers: Object.assign({ 'Content-Type': 'application/json' }, auth(), opts.headers || {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    if (r.status === 401){ logout(); throw new Error('Session expired'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
    return data;
  }

  function show(which){
    $('loginView').hidden = which !== 'login';
    $('appView').hidden = which !== 'app';
  }

  function logout(){
    token = ''; sessionStorage.removeItem(TOKEN_KEY); show('login');
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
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
      token = res.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      $('pw').value = '';
      start();
    } catch (err){
      let msg;
      if (err.status === 401 || err.status === 429) msg = t('srv.' + (err.data && err.data.code || 'BAD_CREDENTIALS'));
      else if (err.status) msg = esc(err.message);
      else msg = t('panel.netErr');
      box.innerHTML = '<div class="alert err">' + msg + '</div>';
    }
  });
  $('logoutBtn').onclick = logout;

  /* ---------- tabs ---------- */
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    document.querySelectorAll('section[id^=tab-]').forEach(s => s.hidden = true);
    $('tab-' + b.dataset.tab).hidden = false;
    if (b.dataset.tab === 'orders') loadOrders();
    if (b.dataset.tab === 'logs') loadLogs();
    if (b.dataset.tab === 'bans') loadBans();
    if (b.dataset.tab === 'notifs') { loadNotifs(notifFilter); markSeen(); }
    if (b.dataset.tab === 'orders') { markSeen(); }
    autoRefresh();
    if (b.dataset.tab === 'settings') loadSettings();
  });

  /* ---------- orders ---------- */
  async function loadOrders(){
    const p = new URLSearchParams();
    if ($('fStatus').value) p.set('status', $('fStatus').value);
    if ($('fQ').value.trim()) p.set('q', $('fQ').value.trim());
    if ($('fFrom').value) p.set('from', $('fFrom').value);
    if ($('fTo').value) p.set('to', $('fTo').value);
    p.set('limit', PAGE); p.set('offset', ordersOffset);
    const out = $('ordersOut');
    out.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const d = await api('/api/panel/orders?' + p.toString());
      if (!d.orders.length){ out.innerHTML = '<div class="alert warn">' + t('panel.noOrders') + '</div>'; }
      else out.innerHTML = `<div style="overflow:auto"><table>
        <thead><tr><th>${t('panel.ref')}</th><th>${t('panel.date')}</th><th>${t('panel.customer')}</th><th>${t('panel.item')}</th><th>${t('panel.total')}</th>
        <th>${t('panel.status')}</th><th></th></tr></thead><tbody>
        ${d.orders.map(o => `<tr data-ref="${esc(o.ref)}">
          <td class="mono">${esc(o.ref)}</td>
          <td class="mono">${esc((o.created_at || '').replace('T',' ').slice(0,16))}</td>
          <td><strong>${esc(o.customer_name)}</strong><br><span class="hint">${esc(o.email)}<br>${esc(o.phone)}</span></td>
          <td>${esc(o.product_name)} &times; ${o.qty}</td>
          <td class="mono">${window.money(o.total)}</td>
          <td><span class="badge ${esc(o.status)}">${esc(t('st.' + o.status) === 'st.' + o.status ? o.status : t('st.' + o.status))}</span></td>
          <td style="white-space:nowrap"><button class="icon-btn" data-open="${esc(o.ref)}">${t('panel.open')}</button>
            ${o.ip ? `<button class="icon-btn" data-ban="${esc(o.ip)}" title="${t('panel.ban')}">${t('panel.banShort')}</button>` : ''}</td>
        </tr>
        <tr id="detail-${esc(o.ref)}" hidden><td colspan="7" style="background:var(--surface-2)"></td></tr>`).join('')}
        </tbody></table></div>`;
      $('pageInfo').textContent = (ordersOffset + 1) + '–' + (ordersOffset + d.orders.length) + ' / ' + d.total;
      out.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openOrder(b.dataset.open));
      out.querySelectorAll('[data-ban]').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); askBan(b.dataset.ban, ''); });
    } catch (err){
      out.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
    }
  }

  async function openOrder(ref){
    const row = $('detail-' + ref);
    if (!row) return;
    if (!row.hidden){ row.hidden = true; return; }
    row.hidden = false;
    const cell = row.firstElementChild;
    cell.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const o = await api('/api/panel/orders/' + encodeURIComponent(ref));
      cell.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:6px">
          <div>
            <div class="line" style="font-size:13px"><strong>${esc(o.customer_name)}</strong></div>
            <div class="hint">${esc(o.email)}<br>${esc(o.phone)}<br>${esc(o.address)}<br>${esc(o.city)}</div>
            <div class="hint" style="margin-top:8px">${esc(o.notes || '')}</div>
            <div class="hint" style="margin-top:8px">Method: <img src="../assets/img/pm-${o.method === 'instapay' ? 'instapay' : 'vodafone'}.png?v=2026-12-10-2140" alt="" width="20" height="20" style="border-radius:5px;vertical-align:-5px;margin-inline-end:5px"><strong>${o.method === 'instapay' ? 'InstaPay' : 'Vodafone Cash'}</strong>${o.sender_number ? ' · from <span class="mono">' + esc(o.sender_number) + '</span>' : ''}<br>
              ${esc((o.created_at || '').replace('T',' ').slice(0,19))}<br>IP: ${esc(o.ip || '')}
              ${o.ip ? `<button class="icon-btn" type="button" data-ban="${esc(o.ip)}" style="margin-inline-start:8px">${t('panel.banShort')}</button>` : ''}</div>
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-ghost" style="height:36px" target="_blank" rel="noopener"
                 href="${window.API.base}/api/panel/screenshot/${encodeURIComponent(o.ref)}?ptoken=${encodeURIComponent(sessionStorage.getItem(TOKEN_KEY) || token || '')}">${t('panel.viewShot')}</a>
              <a class="btn btn-ghost" style="height:36px" target="_blank" rel="noopener"
                 href="${window.API.base}/api/invoice/${encodeURIComponent(o.ref)}.pdf?ptoken=${encodeURIComponent(token)}">Invoice PDF</a>
            </div>
          </div>
          <div>
            <div class="field"><label>${t('panel.note')}</label><input id="note-${esc(o.ref)}" type="text" value="${esc(o.status_note || '')}"></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${(NEXT_STATUS[o.status] || []).map(st => {
                const bad = st === 'cancelled' || st === 'rejected';
                return `<button class="btn ${bad ? 'btn-ghost' : 'btn-primary'}" style="height:38px${bad ? ';border-color:var(--danger);color:var(--danger)' : ''}" data-act="${st}">${bad ? '' : t('panel.next') + ': '}${esc(t('st.' + st))}</button>`;
              }).join('') || `<span class="hint">${t('panel.finalState')}</span>`}
            </div>
            <div class="hint" style="margin-top:8px">${t('panel.refundNote')}</div>
            <div class="hint" style="margin-top:6px">${t('panel.statusNow')}: <span class="badge ${esc(o.status)}">${esc(t('st.' + o.status))}</span></div>
            <div class="hint" style="margin-top:10px">Total: <strong>${window.money(o.total)}</strong> · ${esc(o.product_name)} &times; ${o.qty}</div>
          </div>
        </div>`;
      cell.querySelectorAll('[data-ban]').forEach(b => b.onclick = () => askBan(b.dataset.ban, ''));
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
  $('resetOrders').onclick = () => { $('fStatus').value=''; $('fQ').value=''; $('fFrom').value=''; $('fTo').value=''; ordersOffset = 0; loadOrders(); };
  $('prevPage').onclick = () => { ordersOffset = Math.max(0, ordersOffset - PAGE); loadOrders(); };
  $('nextPage').onclick = () => { ordersOffset += PAGE; loadOrders(); };

  /* ---------- logs ---------- */
  const ACTIONS = ['order.created','order.payment_submitted','order.status_changed','order.viewed','invoice.downloaded','screenshot.viewed',
                   'panel.login.success','panel.login.failed','panel.logout','settings.updated'];
  async function loadLogs(){
    const p = new URLSearchParams();
    if ($('lActor').value.trim()) p.set('actor', $('lActor').value.trim());
    if ($('lAction').value) p.set('action', $('lAction').value);
    if ($('lQ').value.trim()) p.set('q', $('lQ').value.trim());
    if ($('lFrom').value) p.set('from', $('lFrom').value);
    if ($('lTo').value) p.set('to', $('lTo').value);
    p.set('limit', PAGE); p.set('offset', logsOffset);
    const out = $('logsOut');
    out.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const d = await api('/api/panel/logs?' + p.toString());
      if (!d.logs.length){ out.innerHTML = '<div class="alert warn">' + t('panel.noLogs') + '</div>'; }
      else out.innerHTML = `<div style="overflow:auto"><table>
        <thead><tr><th>${t('panel.when')}</th><th>${t('panel.actor')}</th><th>${t('panel.action')}</th>
        <th>${t('panel.target')}</th><th>${t('panel.details')}</th></tr></thead><tbody>
        ${d.logs.map(l => `<tr>
          <td class="mono">${esc((l.ts || '').replace('T',' ').slice(0,19))}</td>
          <td>${esc(l.actor)}<br><span class="hint">${esc(l.actor_type)}${l.ip ? ' · ' + esc(l.ip) : ''}</span>${l.ip ? ` <button class="icon-btn" data-ban="${esc(l.ip)}" style="height:24px;padding:0 8px;font-size:11px">${t('panel.banShort')}</button>` : ''}</td>
          <td class="mono">${esc(l.action)}</td>
          <td class="mono">${esc(l.target || '')}</td>
          <td class="hint" style="max-width:420px">${esc(l.details || '')}</td>
        </tr>`).join('')}</tbody></table></div>`;
      out.querySelectorAll('[data-ban]').forEach(b => b.onclick = () => askBan(b.dataset.ban, ''));
      $('logsInfo').textContent = (logsOffset + 1) + '–' + (logsOffset + d.logs.length) + ' / ' + d.total;
    } catch (err){ out.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  }


  /* ---------- notifications ---------- */
  let notifFilter = 'all';
  let refreshTimer = null;

  function setBadge(el, n, title){
    if (!el) return;
    if (n > 0){ el.textContent = n; el.style.display = 'inline-block'; el.title = title; }
    else { el.style.display = 'none'; }
  }

  async function refreshBadge(){
    try {
      const [orders, notifs] = await Promise.all([
        api('/api/panel/orders?status=pending&limit=1'),
        api('/api/panel/notifications?filter=failed')
      ]);
      setBadge($('ordersBadge'), orders.total || 0, t('panel.newOrders'));
      setBadge($('notifBadge'), (notifs.notifications || []).length, t('panel.notifFailed'));
    } catch (e) {}
  }

  async function markSeen(){
    try { await api('/api/panel/notifications/seen', { method: 'POST' }); } catch (e) {}
    refreshBadge();
  }

  async function loadNotifs(filter){
    notifFilter = filter || 'all';
    const out = $('notifsOut');
    out.innerHTML = '<p class="hint">' + t('common.loading') + '...</p>';
    try {
      const d = await api('/api/panel/notifications?filter=' + encodeURIComponent(notifFilter));
      const rows = d.notifications || [];
      if (!rows.length){ out.innerHTML = '<div class="alert warn">' + t('panel.noNotifs') + '</div>'; return; }
      out.innerHTML = `<div style="overflow:auto"><table>
        <thead><tr><th>${t('panel.when')}</th><th>${t('panel.event')}</th><th>${t('panel.ref')}</th><th>${t('panel.channel')}</th><th>${t('panel.status')}</th><th>${t('panel.details')}</th><th></th></tr></thead><tbody>
        ${rows.map(n => `<tr>
          <td class="mono">${esc((n.ts || '').replace('T',' ').slice(0,19))}</td>
          <td class="mono">${esc(n.kind)}</td>
          <td class="mono">${esc(n.ref || '')}</td>
          <td>${esc(n.channel)}</td>
          <td><span class="badge ${n.status === 'sent' ? 'confirmed' : 'rejected'}">${esc(n.status)}</span>${n.attempts > 1 ? ' <span class="hint">x' + n.attempts + '</span>' : ''}</td>
          <td class="hint" style="max-width:320px">${esc(n.error || '')}</td>
          <td>${n.status === 'failed' ? `<button class="icon-btn" data-retry="${n.id}">${t('panel.retry')}</button>` : ''}</td>
        </tr>`).join('')}</tbody></table></div>`;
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
      if (!$('tab-orders').hidden) loadOrders();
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
        <td class="mono">${esc((b.created_at || '').replace('T',' ').slice(0,19))}</td>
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

  ACTIONS.forEach(a => { const o = document.createElement('option'); o.value = a; o.textContent = a; $('lAction').appendChild(o); });
  wireBans();
  $('notifAll').onclick = () => loadNotifs('all');
  $('notifFailed').onclick = () => loadNotifs('failed');
  refreshBadge();
  $('applyLogs').onclick = () => { logsOffset = 0; loadLogs(); };
  $('resetLogs').onclick = () => { $('lActor').value=''; $('lAction').value=''; $('lQ').value=''; $('lFrom').value=''; $('lTo').value=''; logsOffset = 0; loadLogs(); };
  $('prevLogs').onclick = () => { logsOffset = Math.max(0, logsOffset - PAGE); loadLogs(); };
  $('nextLogs').onclick = () => { logsOffset += PAGE; loadLogs(); };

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

  /* ---------- boot ---------- */
  async function start(){
    show('app');
    try {
      const me = await api('/api/panel/me');
      $('whoami').textContent = me.user;
      loadOrders();
      refreshBadge();
      autoRefresh();
    } catch (e){ show('login'); }
  }
  document.addEventListener('hexa:ready', () => {
    window.applyI18n();
    if (token) start(); else show('login');
  });
  document.addEventListener('hexa:lang', () => window.applyI18n());
})();
