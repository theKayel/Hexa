const qs = new URLSearchParams(location.search);
/* Two ways in: one product from its page, or the whole cart. Both end as one
   order with one line per product. */
/* The cart is the order when no single product is named in the address, so a
   refresh that drops the query string still lands on the cart checkout instead of
   an empty page. An explicit ?id= still wins. */
const cartMode = qs.get('cart') === '1' || (!qs.get('id') && !!(window.HEXA_CART && window.HEXA_CART.lines().length));
const pid = qs.get('id');
const p = window.HEXA_entry ? window.HEXA_entry(pid) : null;
function cartNow(){
  return (window.HEXA_CART && window.HEXA_CART.priced) ? window.HEXA_CART.priced() : { lines: [], total: 0, ok: false };
}
/* The logo a custom line is printed from, attached on the product page. */
function logoNow(){
  return (pid && window.HEXA_logoFor) ? window.HEXA_logoFor(pid) : null;
}
const QTY_MAX_FIXED = 99;
const rawQty = Math.max(1, parseInt(qs.get('qty'), 10) || 1);
const qty = (p && p.min != null && p.max != null)
  ? Math.min(Math.max(rawQty, Number(p.min)), Number(p.max))
  : (p && (p.type === 'fixed' || p.type === 'ladder')) ? Math.min(rawQty, QTY_MAX_FIXED) : rawQty;
/* A function, not a constant: at parse time catalog.js has not answered yet, so a
   const would freeze the "price unavailable" answer for the life of the page. */
function calcNow(){ return (cartMode || !p) ? null : window.HEXA_priceFor(p.id, qty); }
let submitting = false;

/* The page shows and sends the quantity the price was computed for, after the
   product's own range is applied. The Worker rejects anything else. */
function orderQty(){
  if (cartMode) return cartNow().lines.reduce((n, l) => n + l.qty, 0);
  const c = calcNow(); return (c && c.qty) ? c.qty : qty;
}
function qtyClamped(){
  if (cartMode) return false;
  const c = calcNow(); return !!(c && !c.contact && c.qty && c.qty !== rawQty);
}


function idemKey(){
  let k = sessionStorage.getItem('hexa_idem');
  if (!k){ k = window.uuid(); sessionStorage.setItem('hexa_idem', k); }
  return k;
}

function renderCartSummary(){
  const box = document.getElementById('summary');
  const cart = cartNow();
  /* What the whole cart would cost at each line's first price, struck through
     beside the real total. Same base as every percentage on the page. */
  let beforeSum = 0, hasOff = false;
  cart.lines.forEach(l => { if (l.known && l.calc && l.calc.off > 0 && l.calc.before){ beforeSum += l.calc.before; hasOff = true; } else if (l.known) { beforeSum += l.calc.total; } });
  const wasTotal = (hasOff && cart.ok) ? ' <s class="was-total">' + window.money(beforeSum) + '</s>' : '';
  const rows = cart.lines.map(l => {
    const name = t('p.' + l.id + '.name');
    const logo = window.HEXA_logoFor ? window.HEXA_logoFor(l.id) : null;
    return `<div style="display:flex;gap:12px;margin-bottom:14px">
        <img src="${l.entry ? l.entry.img : ''}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px;background:var(--surface-2)">
        <div style="flex:1 1 auto;min-width:0">
          <strong style="font-size:14.5px">${name}</strong>
          <div style="font-size:13px;color:var(--muted)">${l.known ? window.money(l.calc.unit) + ' &times; ' + window.num(l.qty) : t('ck.qty') + ': ' + window.num(l.qty)}</div>
          ${logo ? `<img src="${logo.data}" alt="" style="width:34px;height:34px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:6px;margin-top:6px">` : ''}
        </div>
        <div style="font-weight:700">${l.known ? window.money(l.calc.total) : '&#8212;'}</div>
      </div>`;
  }).join('');
  box.innerHTML = `
    <h3 style="margin:0 0 14px;font-size:16px">${t('ck.summary')}</h3>
    ${rows}
    ${shipLine()}
    <div class="line total"><span>${t('common.total')}</span><span>${cart.ok ? window.money(cart.total + shipCost()) : '&#8212;'}${wasTotal}</span></div>
    <div class="notice" style="margin-top:16px;display:flex;gap:8px;align-items:flex-start">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><path d="M1 3h13v13H1z"/><path d="M14 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="17.5" cy="18.5" r="2"/></svg><span>${t('ck.deliveryNote')}</span>
    </div>`;
}

function renderSummary(){
  if (cartMode){ renderCartSummary(); return; }
  const box = document.getElementById('summary');
  if (!p){ box.innerHTML = '<p>' + t('common.noresults') + '</p>'; return; }
  const c = calcNow();
  const priceOk = window.HEXA_PRICES_KNOWN && (p.type === 'contact' || p.priceKnown === true) && !(c && c.unavailable);
  const unit = priceOk ? (c && !c.contact ? c.unit : (p.tiers ? p.tiers[0][2] : p.price)) : 0;
  const total = priceOk && c && !c.contact ? c.total : 0;
  box.innerHTML = `
    <h3 style="margin:0 0 14px;font-size:16px">${t('ck.summary')}</h3>
    <div style="display:flex;gap:12px;margin-bottom:16px">
      <img src="${p.img}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px;background:var(--surface-2)">
      <div><strong style="font-size:14.5px">${t('p.' + p.id + '.name')}</strong>
      <div style="font-size:13px;color:var(--muted)">${t('ck.qty')}: ${window.num(orderQty())}</div></div>
    </div>
    ${qtyClamped() ? `<p class="hint" style="margin:-4px 0 14px">${t((p.type === 'fixed' || p.type === 'ladder') ? 'ck.qtyMax' : 'ck.qtyMin').replace(/\{n\}/g, window.num(orderQty()))}</p>` : ''}
    ${(c && c.graduated)
      ? `<div class="line"><span>${t('product.gradFirst').replace('{n}', window.num(c.graduated.first_qty))}</span><span>${priceOk ? window.money(c.graduated.first_price * c.graduated.first_qty) : '&#8212;'}</span></div>
         <div class="line"><span>${t('product.gradExtra')}</span><span>${priceOk ? window.money(c.graduated.extra_price * Math.max(0, orderQty() - c.graduated.first_qty)) : '&#8212;'}</span></div>`
      : `<div class="line"><span>${t('ck.unit')}</span><span>${priceOk ? window.money(unit) : '&#8212;'}</span></div>`}
    ${priceOk && c && c.off > 0 ? `<div class="line"><span>${t('ck.discount')}</span><span>${t('product.off').replace('{p}', window.num(String(Math.round(c.off * 100))))}</span></div>` : ''}
    ${shipLine()}
    <div class="line total"><span>${t('common.total')}</span><span>${priceOk ? window.money(total + shipCost()) : '&#8212;'}${(priceOk && c && c.off > 0 && c.before) ? ' <s class="was-total">' + window.money(c.before) + '</s>' : ''}</span></div>
    ${logoNow() ? `<div class="line" style="align-items:center"><span>${t('ck.logo')}</span><span style="display:flex;align-items:center;gap:8px"><img src="${logoNow().data}" alt="" style="width:40px;height:40px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px"><a href="/product?id=${encodeURIComponent(p.id)}&var=${encodeURIComponent(p.id)}" style="font-size:12.5px">${t('product.logoChange')}</a></span></div>` : ''}
    <div class="notice" style="margin-top:16px;display:flex;gap:8px;align-items:flex-start">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><path d="M1 3h13v13H1z"/><path d="M14 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="17.5" cy="18.5" r="2"/></svg><span>${t('ck.deliveryNote')}</span>
    </div>`;
}

/* ---------- shipping ----------
   The governorate selector IS the shipping selector. The zones and their prices
   come from the API, and the order is priced from the same row, so the number on
   the page is the number charged. A zone he does not serve is listed, disabled,
   with a line telling the customer to message him: nothing is silently missing. */
let ZONES = null;
function zoneName(z){ return (window.I18N && window.I18N.current === 'ar') ? z.name_ar : z.name_en; }
function chosenZone(){
  const sel = document.getElementById('city');
  if (!sel || !ZONES) return null;
  return ZONES.filter(z => z.code === sel.value && z.available)[0] || null;
}
function shipCost(){ const z = chosenZone(); return z ? Number(z.price) : 0; }
function shipLine(){
  const z = chosenZone();
  return `<div class="line"><span>${t('ck.ship')}</span><span>${z ? window.money(z.price) : t('ck.shipPick')}</span></div>`;
}
function loadZones(){
  const API = ((window.HEXA_CONFIG && window.HEXA_CONFIG.apiBase) || '').replace(/\/+$/, '');
  if (!API || !window.fetch) return Promise.resolve(null);
  return fetch(API + '/api/shipping', { mode: 'cors', cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(d => { if (d && Array.isArray(d.zones)) { ZONES = d.zones; fillCities(); renderSummary(); syncSubmit(); } })
    .catch(() => {});
}

function fillCities(){
  const sel = document.getElementById('city');
  if (!sel || !ZONES) return;
  const cur = sel.value;
  const open = ZONES.filter(z => z.available);
  const closed = ZONES.filter(z => !z.available);
  sel.innerHTML = '<option value="" data-i18n="ck.cityPick">' + t('ck.cityPick') + '</option>' +
    open.map(z => '<option value="' + z.code + '">' + zoneName(z) + ' · ' + window.money(z.price) + '</option>').join('') +
    (closed.length
      ? '<optgroup label="' + t('ck.notServed') + '">' +
        closed.map(z => '<option value="' + z.code + '" disabled>' + zoneName(z) + ' · ' + t('ck.notServedItem') + '</option>').join('') +
        '</optgroup>'
      : '');
  if (cur) sel.value = cur;
}

function renderAll(){ renderSummary(); fillCities(); window.applyI18n(); syncSubmit(); }
/* The price must be on screen before an order can be placed. /checkout?id=... is
   a public URL, so a bookmark must not lead to a form that orders at a price the
   customer never saw. */
function priceOkNow(){
  if (cartMode) return !!cartNow().ok;
  const c = calcNow();
  return !!(window.HEXA_PRICES_KNOWN && p && (p.type === 'contact' || p.priceKnown === true) && !(c && c.unavailable));
}

function syncSubmit(){
  const btn = document.getElementById('submitBtn');
  const agree = document.getElementById('agree');
  if (!btn || !agree) return;
  btn.disabled = !agree.checked || submitting || !priceOkNow();
  const hint = document.getElementById('submitHint');
  if (hint) hint.hidden = submitting || (agree.checked && priceOkNow());
  const box = document.getElementById('formAlert');
  if (box && !priceOkNow() && !submitting){
    box.innerHTML = '<div class="alert warn">' + t('ck.priceMissing') + '</div>';
  } else if (box && priceOkNow() && box.querySelector('.alert.warn')){
    box.innerHTML = '';
  }
}

function invalid(id, on){ const el = document.getElementById(id); if (el) el.classList.toggle('invalid', !!on); }

function showProblems(list){
  const box = document.getElementById('formAlert');
  if (!list.length){ box.innerHTML = ''; return; }
  box.innerHTML = '<div class="alert err"><strong>' + t('ck.errTitle') + '</strong>' +
    '<ul style="margin:8px 0 0;padding-inline-start:18px">' + list.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
    '<p style="margin:8px 0 0">' + t('ck.errGoTo') + '</p></div>';
  box.scrollIntoView({ behavior:'smooth', block:'center' });
}

function validate(){
  const problems = [];
  const v = k => (document.getElementById(k).value || '').trim();
  const nameOk = v('name').length >= 2; invalid('f-name', !nameOk); if (!nameOk) problems.push(t('ck.errName'));
  const phone = v('phone').replace(/[\s\-()]/g, '');
  const phoneOk = /^(\+?20|0)?1[0125]\d{8}$/.test(phone); invalid('f-phone', !phoneOk); if (!phoneOk) problems.push(t('ck.errPhone'));
  const emailVal = v('email');
  const emailOk = !emailVal || /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(emailVal); invalid('f-email', !emailOk); if (!emailOk) problems.push(t('ck.errEmail'));
  const addrOk = v('address').length >= 10; invalid('f-address', !addrOk); if (!addrOk) problems.push(t('ck.errAddress'));
  const cityOk = v('city').length >= 2; invalid('f-city', !cityOk); if (!cityOk) problems.push(t('ck.errCity'));
  const notesOk = v('notes').length >= 3; invalid('f-notes', !notesOk); if (!notesOk) problems.push(t('ck.errNotes'));
  const agreeOk = document.getElementById('agree').checked; invalid('f-agree', !agreeOk); if (!agreeOk) problems.push(t('ck.errAgree'));
  const zoneOk = !!chosenZone(); invalid('f-city', !zoneOk); if (!zoneOk) problems.push(t('ck.errShip'));
  if (cartMode){
    const missing = cartNow().lines.filter(l => l.entry && l.entry.requires_image && !(window.HEXA_logoFor && window.HEXA_logoFor(l.id)));
    if (missing.length) problems.push(t('cart.logoMissing') + ' ' + missing.map(l => t('p.' + l.id + '.name')).join(', '));
  } else {
    const logoOk = !p || !p.requires_image || !!logoNow(); if (!logoOk) problems.push(t('product.logoRequired'));
  }
  showProblems(problems);
  return problems.length === 0;
}

function alertNode(msg){
  const d = document.createElement('div');
  d.className = 'alert err';
  d.textContent = msg;
  return d;
}

function serverMessage(err){
  const code = err && err.data && err.data.code;
  if (code){
    const key = 'srv.' + code;
    const msg = t(key);
    if (msg && msg !== key) return msg;
  }
  if (err && err.status) return err.message || t('srv.SERVER');
  return t('ck.netErr');
}

/* Turnstile tokens are single-use server-side, so a failed submit has to clear the
   widget or every retry is refused until the widget refreshes itself. */
function resetTurnstile(){
  try {
    if (window.turnstile && typeof window.turnstile.reset === 'function'){
      if (window.HEXA_TS_ID) window.turnstile.reset(window.HEXA_TS_ID);
      else window.turnstile.reset();
    }
  } catch (e) {}
  if (typeof window.hexaMountTurnstile === 'function'){ try { window.hexaMountTurnstile(); } catch (e) {} }
}

/* No token yet: keep the button usable and say what to do, instead of leaving it dead. */
function showTurnstileProblem(){
  const box = document.getElementById('formAlert');
  if (box){
    box.innerHTML = '<div class="alert err">' + t('ck.tsRetry') + '</div>';
    box.scrollIntoView({ behavior:'smooth', block:'center' });
  }
  submitting = false;
  const btn = document.getElementById('submitBtn');
  if (btn){ btn.textContent = t('ck.submit'); syncSubmit(); }
  resetTurnstile();
}

async function submit(e){
  e.preventDefault();
  if (submitting) return;
  if (!validate()) return;
  const btn = document.getElementById('submitBtn');
  if (btn.disabled) return;
  if (!priceOkNow()){ syncSubmit(); return; }
  const tsToken = (window.turnstile && window.turnstile.getResponse) ? window.turnstile.getResponse() : '';
  if (!tsToken){ showTurnstileProblem(); return; }
  submitting = true; btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span> ' + t('ck.submitting');
  const body = {
    name: document.getElementById('name').value.trim(),
    email: document.getElementById('email').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    address: document.getElementById('address').value.trim(),
    city: (chosenZone() ? (window.I18N.current === 'ar' ? chosenZone().name_ar : chosenZone().name_en) : document.getElementById('city').value.trim()),
    governorate: document.getElementById('city').value.trim(),
    notes: document.getElementById('notes').value.trim(),
    lang: window.I18N.current,
    turnstileToken: tsToken
  };
  if (cartMode){
    /* One line per product, each with the logo attached to that line. */
    const cart = cartNow();
    if (!cart.ok){ submitting = false; syncSubmit(); return; }
    body.items = cart.lines.map(l => {
      const logo = window.HEXA_logoFor ? window.HEXA_logoFor(l.id) : null;
      const it = { productId: l.id, qty: l.qty };
      if (logo) it.logo = { data: logo.data, name: logo.name || 'logo.jpg' };
      return it;
    });
  } else {
    body.productId = p.id;
    body.qty = orderQty();
    const logo = logoNow();
    if (p && p.requires_image){
      if (!logo){ showProblems([t('product.logoRequired')]); submitting = false; syncSubmit(); return; }
      body.logo = { data: logo.data, name: logo.name || 'logo.jpg' };
    }
  }
  try {
    const res = await window.API.post('/api/orders', body, {
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey() }, timeout: 45000
    });
    sessionStorage.removeItem('hexa_idem');
    if (cartMode){
      if (window.HEXA_CART) window.HEXA_CART.clear();
      if (window.HEXA_saveOrder) window.HEXA_saveOrder(res.ref, res.token, 'cart');
    } else if (window.HEXA_saveOrder) window.HEXA_saveOrder(res.ref, res.token, p.id);
    /* The spinner becomes a check for a moment before the next step, so the
       customer sees the order landed before the page changes. */
    btn.textContent = t('ck.placed');
    btn.classList.add('is-done');
    await new Promise(r => setTimeout(r, 850));
    location.href = '/pay?ref=' + encodeURIComponent(res.ref) + '&token=' + encodeURIComponent(res.token);
  } catch (err) {
    const box = document.getElementById('formAlert');
    if (err && err.status === 409 && err.data && err.data.code === 'IDEM_CONFLICT'){
      // Same key, different cart: drop the spent key so the next submit is a
      // clean new order, and link the customer to the order that already exists.
      sessionStorage.removeItem('hexa_idem');
      if (err.data.ref && err.data.token && window.HEXA_saveOrder) window.HEXA_saveOrder(err.data.ref, err.data.token, p.id);
      const d = document.createElement('div');
      d.className = 'alert err';
      d.appendChild(document.createTextNode(t('srv.IDEM_CONFLICT') + ' '));
      const a = document.createElement('a');
      a.href = '/order?ref=' + encodeURIComponent(err.data.ref || '') + '&token=' + encodeURIComponent(err.data.token || '');
      a.textContent = t('srv.IDEM_CONFLICT_LINK') + ' ' + (err.data.ref || '');
      d.appendChild(a);
      box.replaceChildren(d);
    } else {
      box.replaceChildren(alertNode(serverMessage(err)));
    }
    box.scrollIntoView({ behavior:'smooth', block:'center' });
    submitting = false; btn.textContent = t('ck.submit'); syncSubmit();
    resetTurnstile();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const citySel = document.getElementById('city');
  if (citySel) citySel.addEventListener('change', () => { renderSummary(); syncSubmit(); });
  const agree = document.getElementById('agree');
  if (agree) agree.addEventListener('change', syncSubmit);
  syncSubmit();
  ['name','phone','email','address','city','notes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => { document.getElementById('formAlert').innerHTML = ''; });
  });
});

document.addEventListener('hexa:ready', function(){
  if (cartMode){
    if (!cartNow().lines.length){ location.replace('/cart'); return; }
    renderAll();
    loadZones();
    document.getElementById('ckForm').addEventListener('submit', submit);
    return;
  }
  if (!p || !calcNow() || calcNow().contact){
    document.querySelector('main').innerHTML = '<div class="wrap" style="padding-block:60px"><p>' + t('common.noresults') +
      ' <a href="/">' + t('common.home') + '</a></p></div>';
    return;
  }
  renderAll();
  loadZones();
  document.getElementById('ckForm').addEventListener('submit', submit);
});
document.addEventListener('hexa:lang', renderAll);
/* Only the summary repaints when the catalog lands: the form below it is never
   rebuilt under someone who is typing in it. */
document.addEventListener('hexa:catalog', function(){
  try { renderSummary(); syncSubmit(); } catch (e) {}
});
  function hexaTurnstileLang(){
    return (window.I18N && window.I18N.current === 'ar') ? 'ar' : 'auto';
  }
  function hexaMountTurnstile(){
    var el = document.getElementById('tsBox');
    if (!el || !window.turnstile || el.getAttribute('data-mounted') === '1') return;
    try {
      window.HEXA_TS_ID = window.turnstile.render(el, { sitekey: '0x4AAAAAAGpxQz1f7F6LQI87', theme: 'auto', language: hexaTurnstileLang() });
      el.setAttribute('data-mounted','1');
    } catch (e) {}
  }
  /* The widget text follows the page language: re-render it when the language changes. */
  document.addEventListener('hexa:lang', function(){
    var el = document.getElementById('tsBox');
    if (!el || !window.turnstile) return;
    try {
      if (window.HEXA_TS_ID) { window.turnstile.remove(window.HEXA_TS_ID); window.HEXA_TS_ID = null; }
      else window.turnstile.remove(el);
    } catch (e) {}
    el.removeAttribute('data-mounted');
    el.innerHTML = '';
    hexaMountTurnstile();
  });
  window.addEventListener('load', hexaMountTurnstile);
  document.addEventListener('DOMContentLoaded', hexaMountTurnstile);
  [400, 1200, 2500, 4000].forEach(function(ms){ setTimeout(hexaMountTurnstile, ms); });
