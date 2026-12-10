/* Admin dashboard logic */
(function(){
  const TOKEN_KEY = 'hexa_admin_token';
  let token = sessionStorage.getItem(TOKEN_KEY) || '';
  let ordersOffset = 0, logsOffset = 0;
  const PAGE = 25;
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
  }

  /* ---------- login ---------- */
  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('pw').value;
    const box = $('loginAlert'); box.innerHTML = '';
    try {
      const res = await window.API.post('/api/admin/login', { password: pw });
      token = res.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      $('pw').value = '';
      start();
    } catch (err){
      box.innerHTML = '<div class="alert err">' + (err.status === 401 ? t('admin.loginFailed') : esc(err.message)) + '</div>';
    }
  });
  $('logoutBtn').onclick = logout;

  /* ---------- tabs ---------- */
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    document.querySelectorAll('section[id^=tab-]').forEach(s => s.hidden = true);
    $('tab-' + b.dataset.tab).hidden = false;
    if (b.dataset.tab === 'orders') loadOrders();
    if (b.dataset.tab === 'logs') loadLogs();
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
      const d = await api('/api/admin/orders?' + p.toString());
      if (!d.orders.length){ out.innerHTML = '<div class="alert warn">' + t('admin.noOrders') + '</div>'; }
      else out.innerHTML = `<div style="overflow:auto"><table>
        <thead><tr><th>Ref</th><th>Date</th><th>${t('admin.customer')}</th><th>Item</th><th>${t('admin.total')}</th>
        <th>${t('admin.status')}</th><th></th></tr></thead><tbody>
        ${d.orders.map(o => `<tr data-ref="${esc(o.ref)}">
          <td class="mono">${esc(o.ref)}</td>
          <td class="mono">${esc((o.created_at || '').replace('T',' ').slice(0,16))}</td>
          <td><strong>${esc(o.customer_name)}</strong><br><span class="hint">${esc(o.email)}<br>${esc(o.phone)}</span></td>
          <td>${esc(o.product_name)} &times; ${o.qty}</td>
          <td class="mono">${window.money(o.total)}</td>
          <td><span class="badge ${esc(o.status)}">${esc(o.status)}</span></td>
          <td><button class="icon-btn" data-open="${esc(o.ref)}">${t('admin.open')}</button></td>
        </tr>
        <tr id="detail-${esc(o.ref)}" hidden><td colspan="7" style="background:var(--surface-2)"></td></tr>`).join('')}
        </tbody></table></div>`;
      $('pageInfo').textContent = (ordersOffset + 1) + '–' + (ordersOffset + d.orders.length) + ' / ' + d.total;
      out.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openOrder(b.dataset.open));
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
      const o = await api('/api/admin/orders/' + encodeURIComponent(ref));
      cell.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:6px">
          <div>
            <div class="line" style="font-size:13px"><strong>${esc(o.customer_name)}</strong></div>
            <div class="hint">${esc(o.email)}<br>${esc(o.phone)}<br>${esc(o.address)}<br>${esc(o.city)}</div>
            <div class="hint" style="margin-top:8px">${esc(o.notes || '')}</div>
            <div class="hint" style="margin-top:8px">Method: <strong>${o.method === 'instapay' ? 'InstaPay' : 'Vodafone Cash'}</strong><br>
              ${esc((o.created_at || '').replace('T',' ').slice(0,19))}<br>IP: ${esc(o.ip || '')}</div>
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-ghost" style="height:36px" target="_blank" rel="noopener"
                 href="${window.API.base}/api/admin/screenshot/${encodeURIComponent(o.ref)}?token=${encodeURIComponent(token)}">${t('admin.viewShot')}</a>
              <a class="btn btn-ghost" style="height:36px" target="_blank" rel="noopener"
                 href="${window.API.base}/api/invoice/${encodeURIComponent(o.ref)}.pdf?admintoken=${encodeURIComponent(token)}">Invoice PDF</a>
            </div>
          </div>
          <div>
            <div class="field"><label>${t('admin.note')}</label><input id="note-${esc(o.ref)}" type="text" value="${esc(o.status_note || '')}"></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-primary" style="height:38px" data-act="confirmed">${t('admin.confirm')}</button>
              <button class="btn btn-ghost" style="height:38px;border-color:var(--danger);color:var(--danger)" data-act="rejected">${t('admin.reject')}</button>
            </div>
            <div class="hint" style="margin-top:10px">Total: <strong>${window.money(o.total)}</strong> · ${esc(o.product_name)} &times; ${o.qty}</div>
          </div>
        </div>`;
      cell.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
        b.disabled = true;
        try {
          await api('/api/admin/orders/' + encodeURIComponent(o.ref), {
            method: 'POST',
            body: { status: b.dataset.act, note: $('note-' + o.ref).value.trim() }
          });
          window.toast(t('admin.saved'));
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
  const ACTIONS = ['order.created','order.status_changed','order.viewed','invoice.downloaded','screenshot.viewed',
                   'admin.login.success','admin.login.failed','admin.logout','settings.updated'];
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
      const d = await api('/api/admin/logs?' + p.toString());
      if (!d.logs.length){ out.innerHTML = '<div class="alert warn">' + t('admin.noLogs') + '</div>'; }
      else out.innerHTML = `<div style="overflow:auto"><table>
        <thead><tr><th>${t('admin.when')}</th><th>${t('admin.actor')}</th><th>${t('admin.action')}</th>
        <th>${t('admin.target')}</th><th>${t('admin.details')}</th></tr></thead><tbody>
        ${d.logs.map(l => `<tr>
          <td class="mono">${esc((l.ts || '').replace('T',' ').slice(0,19))}</td>
          <td>${esc(l.actor)}<br><span class="hint">${esc(l.actor_type)}${l.ip ? ' · ' + esc(l.ip) : ''}</span></td>
          <td class="mono">${esc(l.action)}</td>
          <td class="mono">${esc(l.target || '')}</td>
          <td class="hint" style="max-width:420px">${esc(l.details || '')}</td>
        </tr>`).join('')}</tbody></table></div>`;
      $('logsInfo').textContent = (logsOffset + 1) + '–' + (logsOffset + d.logs.length) + ' / ' + d.total;
    } catch (err){ out.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  }
  ACTIONS.forEach(a => { const o = document.createElement('option'); o.value = a; o.textContent = a; $('lAction').appendChild(o); });
  $('applyLogs').onclick = () => { logsOffset = 0; loadLogs(); };
  $('resetLogs').onclick = () => { $('lActor').value=''; $('lAction').value=''; $('lQ').value=''; $('lFrom').value=''; $('lTo').value=''; logsOffset = 0; loadLogs(); };
  $('prevLogs').onclick = () => { logsOffset = Math.max(0, logsOffset - PAGE); loadLogs(); };
  $('nextLogs').onclick = () => { logsOffset += PAGE; loadLogs(); };

  /* ---------- settings ---------- */
  async function loadSettings(){
    try {
      const s = await api('/api/admin/settings');
      $('sVf').value = s.vodafone || ''; $('sIp').value = s.instapay || '';
      $('sWa').value = s.whatsapp || ''; $('sMail').value = s.email || '';
    } catch (err){ $('settingsAlert').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  }
  $('settingsForm').onsubmit = async e => {
    e.preventDefault();
    $('settingsAlert').innerHTML = '';
    try {
      await api('/api/admin/settings', { method: 'POST', body: {
        vodafone: $('sVf').value.trim(), instapay: $('sIp').value.trim(),
        whatsapp: $('sWa').value.trim(), email: $('sMail').value.trim()
      }});
      sessionStorage.removeItem('hexa_settings');
      $('settingsAlert').innerHTML = '<div class="alert ok">' + t('admin.saved') + '</div>';
    } catch (err){ $('settingsAlert').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  };

  /* ---------- boot ---------- */
  async function start(){
    show('app');
    try {
      const me = await api('/api/admin/me');
      $('whoami').textContent = me.user;
      loadOrders();
    } catch (e){ show('login'); }
  }
  document.addEventListener('hexa:ready', () => {
    window.applyI18n();
    if (token) start(); else show('login');
  });
  document.addEventListener('hexa:lang', () => window.applyI18n());
})();
