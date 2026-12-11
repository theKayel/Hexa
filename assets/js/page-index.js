/* The API is the only place a price lives. Until it answers, the price area is a
   placeholder; if it never answers, the product cannot be ordered. */
function priceOk(p){
  return window.HEXA_PRICES_KNOWN && (p.type === 'contact' || p.priceKnown === true);
}
function priceLine(p){
  if (!priceOk(p)){
    if (p.type === 'contact') return '<span class="price">' + t('product.quote') + '</span>';
    return '<span class="price"' + (window.HEXA_PRICES_KNOWN ? ' title="' + t('price.unavailable') + '"' : '') + '>' +
      (window.HEXA_PRICES_KNOWN ? t('price.unavailable') : '&#8212;') + '</span>';
  }
  /* A price is the number and the currency, nothing beside it. */
  if ((p.type === 'tier' || p.type === 'ladder') && p.tiers && p.tiers[0])
    return '<span class="price">' + window.money(p.tiers[0][2]) + '</span>';
  /* A graduated product's first block price is the number it starts at. */
  if (p.type === 'graduated' && p.first_price > 0)
    return '<span class="price">' + window.money(p.first_price) + '</span>';
  if (p.type === 'contact') return '<span class="price">' + t('product.quote') + '</span>';
  if (p.type === 'pack') return '<span class="price">' + window.money(p.price) + '</span>';
  return '<span class="price">' + window.money(p.price) + '</span>';
}
/* A product with a floor says so on its card, before the customer opens it. It
   is a quantity, never a price qualifier, and it sits away from the price. */
function minQtyLine(p){
  const n = p && p.min != null ? Number(p.min) : 1;
  if (!(n > 1)) return '';
  return '<span class="min-qty">' + t('product.minQty').replace('{n}', window.num(n)) + '</span>';
}

function renderShop(){
  const grid = document.getElementById('shopGrid');
  /* A variant is a second price for a product page, never a card of its own. */
  grid.innerHTML = window.HEXA_CATALOG.filter(p => !p.variant_of && !p.hidden).map(p => {
    const badge = p.badge ? '<span class="badge confirmed" style="align-self:flex-start">' + t('b.' + p.badge) + '</span>' : '';
    return `<article class="card">
      <a class="thumb" href="product.html?id=${p.id}"><img src="${p.img}" alt="${t('p.' + p.id + '.name')}" loading="lazy"></a>
      <div class="body">
        ${badge}
        <h3><a href="product.html?id=${p.id}" style="color:inherit;text-decoration:none">${t('p.' + p.id + '.name')}</a></h3>
        <p class="desc">${t('p.' + p.id + '.desc')}</p>
        ${minQtyLine(p)}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:4px">
          ${priceLine(p)}
          ${priceOk(p)
            ? `<a class="btn btn-ghost" style="height:44px;padding:0 16px;font-size:14px" href="product.html?id=${p.id}">${t('product.order')}</a>`
            : (window.HEXA_PRICES_KNOWN && p.type !== 'contact'
                ? `<button class="btn btn-ghost" type="button" data-retry-price="1" style="height:44px;padding:0 16px;font-size:14px">${t('common.retry')}</button>`
                : `<span class="btn btn-ghost is-disabled" role="link" aria-disabled="true" title="${t('price.unavailable')}" style="height:44px;padding:0 16px;font-size:14px;opacity:.5;cursor:not-allowed">${t('product.order')}</span>`)}
        </div>
      </div>
    </article>`;
  }).join('');
  /* A photo that fails to load falls back to the neutral placeholder instead of a
     broken image icon. */
  grid.querySelectorAll('img').forEach(img => {
    img.addEventListener('error', function onErr(){
      img.removeEventListener('error', onErr);
      if (window.HEXA_CATALOG_PLACEHOLDER) img.src = window.HEXA_CATALOG_PLACEHOLDER;
    });
  });
  grid.querySelectorAll('[data-retry-price]').forEach(b => b.addEventListener('click', function(){
    /* Acknowledge the tap: the grid repaints whether the retry lands or fails. */
    b.disabled = true;
    b.textContent = t('common.loading');
    if (window.HEXA_catalogRetry) window.HEXA_catalogRetry();
  }));
}
document.addEventListener('hexa:ready', renderShop);
document.addEventListener('hexa:lang', renderShop);
/* catalog.js fetches the live product list after the page has painted: paint the
   grid again once it lands, so a name or price edited in the panel shows here. */
document.addEventListener('hexa:catalog', renderShop);

/* The step numbers follow the page language too: Arabic-Indic in Arabic, Latin in English. */
function paintSteps(){
  document.querySelectorAll('#how .pill').forEach((el, i) => {
    el.textContent = window.num(String(i + 1));
  });
}
document.addEventListener('hexa:ready', paintSteps);
document.addEventListener('hexa:lang', paintSteps);
