const qs = new URLSearchParams(location.search);
const ref = qs.get('ref'), token = qs.get('token');
let code = token || '';
let currentOrder = null;   // last order loaded, so a language switch can redraw it
let lookupMsgKey = '';     // translation key for the message above the lookup form
let viewState = 'init';    // 'init' | 'loading' | 'order' | 'lookup'
/* The operator's note is free text from the panel, so it is escaped before it is
   put in the page: it is data, never markup. */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function statusBlock(o){
  const status = String(o.status || '');
  const cls = /^[a-z_]+$/.test(status) ? status : 'pending';
  const labelKey = 'st.' + status;
  const label = t(labelKey);
  /* The note the operator wrote on the status change is what the customer reads.
     The generic line is only the fallback for a status changed without one. */
  const own = String(o.status_note || '').trim();
  const noteKey = labelKey + 'Note';
  const generic = t(noteKey);
  const note = own || ((generic && generic !== noteKey) ? generic : '');
  /* The note is a sentence, not a label: it wraps inside the row instead of
     stretching the line, and it reads from the start of its own line. */
  return `<span class="st-wrap" style="display:block;min-width:0;max-width:100%;white-space:normal">` +
    `<span class="badge ${cls}">${label === labelKey ? status : label}</span>` +
    (note ? `<p class="st-note" style="color:var(--muted);margin:10px 0 0;text-align:start;overflow-wrap:anywhere;word-break:break-word">${esc(note)}</p>` : '') +
    `</span>`;
}

/* The access code goes in a header, not in the invoice URL: a code in a query
   string leaks through history, Referer and any link the customer shares. */
async function downloadInvoice(btn){
  if (btn) btn.disabled = true;
  showInvoiceNote('');
  try {
    const r = await fetch(window.API.base + '/api/invoice/' + encodeURIComponent(ref) + '.pdf', {
      headers: { 'X-Order-Token': code || token }, mode: 'cors', cache: 'no-store'
    });
    if (!r.ok) throw new Error(r.status === 404 ? t('order.invoiceMissing') : r.status === 415 ? t('order.invoiceUnsupported') : ('HTTP ' + r.status));
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'invoice-' + ref + '.pdf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e){
    showInvoiceNote(e.message || t('order.netErr'));
  } finally { if (btn) btn.disabled = false; }
}

/* Errors go into the same styled alert box the rest of the site uses, not a
   native alert dialog. */
function showInvoiceNote(msg){
  const box = document.getElementById('invoiceNote');
  if (!box) return;
  box.textContent = '';
  if (!msg) return;
  const d = document.createElement('div');
  d.className = 'alert err';
  d.textContent = msg;
  box.appendChild(d);
}

/* What the customer bought, named by product rather than by the summary string
   the checkout wrote: a cart of two products reads as two lines. */
function lineName(l){
  const key = 'p.' + l.product_id + '.name';
  const s = t(key);
  return (s && s !== key) ? s : (l.name || l.product_id || '');
}
function productRows(o){
  const lines = Array.isArray(o.lines) ? o.lines.filter(Boolean) : [];
  if (lines.length === 1){
    const l = lines[0];
    const c = (window.HEXA_CATALOG || []).find(x => x.id === l.product_id);
    return `<div class="line"><span>${t('ck.product')}</span><span style="color:var(--text);display:inline-flex;align-items:center;gap:9px">
      ${c && c.img ? `<img src="${c.img}" alt="" width="34" height="34" style="border-radius:8px;object-fit:cover;background:var(--surface-2)">` : ''}
      <span>${lineName(l)} <span class="bidi-ltr">&times; ${window.num(l.qty)}</span></span></span></div>`;
  }
  if (lines.length > 1){
    const rows = lines.map(l => `<div class="line order-line"><span>${lineName(l)} <span class="bidi-ltr">&times; ${window.num(l.qty)}</span></span><span style="color:var(--text);white-space:nowrap">${window.money(l.total)}</span></div>`).join('');
    return `<div class="line order-linehead"><span>${t('order.products')}</span><span></span></div>${rows}`;
  }
  /* An order from before the lines table: its own stored summary is all there is. */
  const name = o.product_id === 'multi' ? (o.product_name || '') : lineName({ product_id:o.product_id, name:o.product_name });
  return `<div class="line"><span>${t('ck.product')}</span><span style="color:var(--text)">${name} <span class="bidi-ltr">&times; ${window.num(o.qty)}</span></span></div>`;
}

function renderOrder(o){
  const view = document.getElementById('orderView');
  viewState = 'order';
  currentOrder = o;
  view.innerHTML = `
      <h1 style="font-size:clamp(24px,3vw,32px);margin:0 0 6px">${t('order.title')}</h1>
      <p style="color:var(--muted);margin:0 0 22px">${t('order.sub')}</p>
      <div class="summary" style="position:static;max-width:none">
        <div class="line kv"><span class="kv-label">${t('order.ref')}</span><strong class="mono kv-text" id="orderRef" style="color:var(--text)">${String(o.ref).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')}</strong></div>
        <div class="line kv"><span class="kv-label">${t('order.code')}</span><span class="kv-value">
          <strong class="mono" id="accessCode">${String(code).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')}</strong>
          <button class="btn btn-ghost" type="button" id="copyCode" style="height:30px;padding:0 11px;font-size:12.5px;flex:none">${t('pay.copy')}</button></span></div>
        ${productRows(o)}
        ${o.shipping > 0 ? `<div class="line"><span>${t('ck.ship')}</span><span style="color:var(--text)">${window.money(o.shipping)}</span></div>` : ''}
        <div class="line"><span>${t('common.total')}</span><span style="color:var(--text)">${window.money(o.total)}</span></div>
        ${o.method ? `<div class="line"><span>${t('order.method')}</span><span style="color:var(--text);display:inline-flex;align-items:center;gap:7px"><img src="assets/img/pm-${o.method}.png?v=2026-12-10-2541" alt="" width="20" height="20" style="border-radius:5px;flex:none">${o.method === 'instapay' ? t('pay.instapay') : t('pay.vodafone')}</span></div>` : ''}
        <div class="line"><span>${t('order.status')}</span><span style="text-align:end;min-width:0;flex:1">${statusBlock(o)}</span></div>
        <div class="line"><span>${t('ck.deliveryNote')}</span><span></span></div>
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:20px">
        ${o.status === 'pending_payment' ? `<a class="btn btn-primary" href="/pay?ref=${encodeURIComponent(o.ref)}&token=${encodeURIComponent(token)}">${t('order.payNow')}</a>` : ''}
        <button class="btn btn-primary" type="button" id="invoiceBtn">${t('order.invoice')}</button>
        <a class="btn btn-ghost" href="/#shop">${t('nav.shop')}</a>
        <a class="btn btn-ghost" href="/contact">${t('ft.contact')}</a>
      </div>
      <div id="invoiceNote" style="margin-top:12px"></div>`;
    if (qs.get('new') === '1') view.insertAdjacentHTML('afterbegin', '<div class="alert ok">' + t('order.thanks') + '</div>');
    const cb = document.getElementById('copyCode');
    const ib = document.getElementById('invoiceBtn');
    if (ib) ib.addEventListener('click', () => downloadInvoice(ib));
    if (cb) cb.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(code); }
      catch (e) {
        const ta = document.createElement('textarea'); ta.value = code; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e2) {}
        document.body.removeChild(ta);
      }
      cb.textContent = t('pay.copied');
      setTimeout(() => { cb.textContent = t('pay.copy'); }, 1600);
    });
}

async function show(){
  const view = document.getElementById('orderView');
  viewState = 'loading';
  view.innerHTML = '<p>' + t('common.loading') + '...</p>';
  try {
    const o = await window.API.get('/api/orders/' + encodeURIComponent(ref) + '?token=' + encodeURIComponent(token));
    if (!code) { const el = document.getElementById('codeInput'); if (el) code = el.value.trim(); }
    lookupMsgKey = '';
    renderOrder(o);
  } catch (e){
    currentOrder = null;
    lookupMsgKey = (e && e.status === 404) ? 'order.notFound' : 'order.netErr';
    renderLookup();
  }
}

function renderLookup(){
  const view = document.getElementById('orderView');
  const prevRef = (document.getElementById('lkRef') || {}).value || '';
  const prevTok = (document.getElementById('lkTok') || {}).value || '';
  viewState = 'lookup';
  view.innerHTML = lookupForm(lookupMsgKey ? t(lookupMsgKey) : '');
  wireLookup();
  const r = document.getElementById('lkRef'), tk = document.getElementById('lkTok');
  if (r && prevRef) r.value = prevRef;
  if (tk && prevTok) tk.value = prevTok;
}

function lookupForm(msg){
  return `
    <h1 style="font-size:clamp(24px,3vw,32px);margin:0 0 6px">${t('order.lookupTitle')}</h1>
    <p style="color:var(--muted);margin:0 0 22px">${t('order.lookupSub')}</p>
    ${msg ? '<div class="alert err">' + msg + '</div>' : ''}
    <div id="lkAlert"></div>
    <form id="lk" style="max-width:460px" novalidate>
      <div class="field"><label>${t('order.ref')}</label><input id="lkRef" type="text" placeholder="HX-XXXXXX" required></div>
      <div class="field"><label>${t('order.code')}</label><input id="lkTok" type="text" required></div>
      <button class="btn btn-primary" type="submit">${t('order.check')}</button>
    </form>`;
}
function wireLookup(){
  const f = document.getElementById('lk');
  if (!f) return;
  f.onsubmit = e => { e.preventDefault();
    const r = document.getElementById('lkRef').value.trim().toUpperCase();
    const tk = document.getElementById('lkTok').value.trim();
    const box = document.getElementById('lkAlert');
    if (!r || !tk){
      if (box) box.innerHTML = '<div class="alert err">' + t('order.errMissing') + '</div>';
      const empty = !r ? document.getElementById('lkRef') : document.getElementById('lkTok');
      if (empty) empty.focus();
      return;
    }
    if (box) box.innerHTML = '';
    location.href = '/order?ref=' + encodeURIComponent(r) + '&token=' + encodeURIComponent(tk);
  };
}
document.addEventListener('hexa:ready', () => {
  if (ref && token) show();
  else { currentOrder = null; lookupMsgKey = ''; renderLookup(); }
});

/* The order card and the lookup form are drawn by script, so a language switch has to
   redraw them: applyI18n only reaches the markup that is in the page. */
document.addEventListener('hexa:lang', () => {
  if (viewState === 'order' && currentOrder) renderOrder(currentOrder);
  else if (viewState === 'lookup') renderLookup();
});
