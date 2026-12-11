const id = new URLSearchParams(location.search).get('id');
let p = (window.HEXA_CATALOG || []).find(x => x.id === id);
let qty = 1;
/* Read by the quantity handler as well as by the first paint, so it lives here
   rather than inside render(): a block-scoped copy made the handler throw and the
   total stayed at the price of one card however many were typed. */
let priceOk = false;
const num = n => (window.I18N.current === 'ar') ? Number(n).toLocaleString('ar-EG') : String(n);
/* The discount is read off the price the API sent, never from a table here. */
const offText = c => (c && c.off > 0)
  ? t('product.off').replace('{p}', num(Math.round(c.off * 100))) : '';
/* Always in the markup, hidden while there is no discount, so the handler can
   bring it back when the quantity crosses into a cheaper band. */
const offBadge = c => {
  const txt = offText(c);
  return ' <em class="off-badge" id="offOut"' + (txt ? '' : ' hidden') + '>' + txt + '</em>';
};

function render(){
  const box = document.getElementById('pdp');
  /* catalog.js may still have been fetching when this file ran, so look the product
     up again: a product added in the panel is only in the list after that lands. */
  p = (window.HEXA_CATALOG || []).find(x => x.id === id) || p;
  if (!p){ box.innerHTML = '<p style="padding-block:60px">' + t('common.noresults') + ' <a href="index.html">' + t('common.home') + '</a></p>'; return; }
  document.title = t('p.' + p.id + '.name') + ' | HexaGO';
  const isTier = p.type === 'tier';
  const isLadder = p.type === 'ladder';
  const isContact = p.type === 'contact';
  /* No number from the API means no number on screen, and nothing to order. */
  priceOk = window.HEXA_PRICES_KNOWN && (isContact || p.priceKnown === true);
  qty = isTier ? p.min : 1;
  const calc = window.HEXA_priceFor(p.id, qty);
  let priceHtml, buyHtml, totalHtml = '';
  const totalLine = (amount, c) => `<div class="total-line"><span>${t('common.total')}${offBadge(c)}</span>
      <strong id="totalOut">${priceOk ? window.money(amount) : '&#8212;'}</strong></div>`;

  if (!priceOk){
    priceHtml = '<span class="price">' + (window.HEXA_PRICES_KNOWN ? t('price.unavailable') : '&#8212;') + '</span>';
    buyHtml = window.HEXA_PRICES_KNOWN
      ? '<button class="btn btn-primary" type="button" id="retryPrice">' + t('common.retry') + '</button>'
      : '<span class="btn btn-primary" aria-disabled="true" style="opacity:.5;cursor:not-allowed">' + t('product.order') + '</span>';
    totalHtml = totalLine(0);
  } else if (isContact){
    priceHtml = '<span class="badge confirmed">' + t('b.bulk') + '</span>';
    buyHtml = `<a class="btn btn-primary" href="contact.html">${t('product.contactCta')}</a>`;
  } else if (isTier){
    priceHtml = window.money(calc.unit) + ' <small>' + t('product.each') + '</small>';
    buyHtml = `<div class="qty">
        <button type="button" id="minus" aria-label="minus">&minus;</button>
        <input id="qty" type="text" inputmode="numeric" value="${qty}" aria-label="${t('common.qty')}">
        <button type="button" id="plus" aria-label="plus">+</button>
      </div>
      <button class="btn btn-primary" id="orderBtn">${t('product.order')}</button>`;
    totalHtml = totalLine(calc.total, calc);
  } else if (isLadder){
    /* The per-card price and the total both move with the quantity: the number on
       screen is the band the API puts that quantity in. */
    priceHtml = `<span id="unitOut">${window.money(calc.unit)}</span> <small>${t('product.each')}</small>`;
    buyHtml = `<div class="qty">
        <button type="button" id="minus" aria-label="minus">&minus;</button>
        <input id="qty" type="text" inputmode="numeric" value="${qty}" aria-label="${t('common.qty')}">
        <button type="button" id="plus" aria-label="plus">+</button>
      </div>
      <button class="btn btn-primary" id="orderBtn">${t('product.order')}</button>`;
    totalHtml = totalLine(calc.total, calc);
  } else {
    priceHtml = window.money(p.price);
    buyHtml = `<div class="qty">
        <button type="button" id="minus" aria-label="minus">&minus;</button>
        <input id="qty" type="text" inputmode="numeric" value="1" aria-label="${t('common.qty')}">
        <button type="button" id="plus" aria-label="plus">+</button>
      </div>
      <button class="btn btn-primary" id="orderBtn">${t('product.order')}</button>`;
    totalHtml = totalLine(p.price);
  }

  const tierNote = isTier
    ? `<div class="notice" style="margin-bottom:16px">${t('product.tierRange')}:
        <strong style="color:var(--text)"><span class="bidi-ltr">${num(p.min)}&ndash;${num(p.max)}</span></strong></div>` : '';
  const contactNote = isContact
    ? `<div class="alert warn" style="margin-bottom:16px">${t('product.contact20')}</div>` : '';

  box.innerHTML = `
    <div class="shot"><img src="${p.img}" alt="${t('p.' + p.id + '.name')}">
      <p class="tiny" style="padding:0 12px 10px">${t('product.imageNote')}</p>
    </div>
    <div>
      <h1>${t('p.' + p.id + '.name')}</h1>
      <p class="lead">${t('p.' + p.id + '.desc')}</p>
      <div class="price" style="font-size:26px;margin-bottom:14px">${priceHtml}</div>
      ${contactNote}${tierNote}
      <ul class="ticks">
        <li>${t('product.ship')}</li>
        <li>${t('product.warranty')}</li>
        <li>${t('product.prepaid')}</li>
        <li>${t('product.secure')}</li>
      </ul>
      ${totalHtml}
      <div class="buyrow">${buyHtml}</div>
    </div>`;
  const shot = box.querySelector('.shot img');
  if (shot) shot.addEventListener('error', function onErr(){
    shot.removeEventListener('error', onErr);
    if (window.HEXA_CATALOG_PLACEHOLDER) shot.src = window.HEXA_CATALOG_PLACEHOLDER;
  });
  const retry = document.getElementById('retryPrice');
  if (retry) retry.onclick = function(){
    retry.disabled = true;
    retry.textContent = t('common.loading');
    if (window.HEXA_catalogRetry) window.HEXA_catalogRetry();
  };
  wire();
}

function wire(){
  const q = document.getElementById('qty');
  if (!q) return;
  /* Arabic keyboards type ٥ where the page expects 5: accept both. */
  const digits = v => String(v == null ? '' : v)
    .replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x0660)
    .replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x06F0);
  const clamp = v => {
    let n = parseInt(digits(v), 10); if (isNaN(n)) n = p.type === 'tier' ? p.min : 1;
    if (p.type === 'tier') n = Math.min(Math.max(n, p.min), p.max);
    else n = Math.min(Math.max(n, 1), 99);
    return n;
  };
  function upd(){
    if (!priceOk) return;
    qty = clamp(q.value); q.value = window.num(qty);
    const c = window.HEXA_priceFor(p.id, qty);
    const out = document.getElementById('totalOut');
    if (out) out.textContent = c && !c.contact ? window.money(c.total) : '-';
    const unitOut = document.getElementById('unitOut');
    if (unitOut && c && !c.contact) unitOut.textContent = window.money(c.unit);
    const offOut = document.getElementById('offOut');
    if (offOut){
      const txt = offText(c);
      offOut.textContent = txt;
      offOut.hidden = !txt;
    }
  }
  document.getElementById('minus').onclick = () => { q.value = clamp(qty - 1); upd(); };
  document.getElementById('plus').onclick = () => { q.value = clamp(qty + 1); upd(); };
  q.oninput = upd; q.onblur = upd;
  document.getElementById('orderBtn').onclick = () => {
    location.href = 'checkout.html?id=' + encodeURIComponent(p.id) + '&qty=' + encodeURIComponent(qty);
  };
  upd();
}
document.addEventListener('hexa:ready', render);
document.addEventListener('hexa:lang', render);
document.addEventListener('hexa:catalog', render);
