function priceLine(p){
  if (p.type === 'tier') return '<span class="price">' + window.money(p.tiers[0][2]) + ' <small>' + t('product.each') + '</small></span>';
  if (p.type === 'contact') return '<span class="price">' + t('product.quote') + '</span>';
  if (p.type === 'pack') return '<span class="price">' + window.money(p.price) + ' <small>' + t('product.perPack') + '</small></span>';
  return '<span class="price">' + window.money(p.price) + '</span>';
}
function renderShop(){
  const grid = document.getElementById('shopGrid');
  grid.innerHTML = window.HEXA_CATALOG.map(p => {
    const badge = p.badge ? '<span class="badge confirmed" style="align-self:flex-start">' + t('b.' + p.badge) + '</span>' : '';
    return `<article class="card">
      <a class="thumb" href="product.html?id=${p.id}"><img src="${p.img}" alt="${t('p.' + p.id + '.name')}" loading="lazy"></a>
      <div class="body">
        ${badge}
        <h3><a href="product.html?id=${p.id}" style="color:inherit;text-decoration:none">${t('p.' + p.id + '.name')}</a></h3>
        <p class="desc">${t('p.' + p.id + '.desc')}</p>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:4px">
          ${priceLine(p)}
          <a class="btn btn-ghost" style="height:44px;padding:0 16px;font-size:14px" href="product.html?id=${p.id}">${t('product.order')}</a>
        </div>
      </div>
    </article>`;
  }).join('');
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
