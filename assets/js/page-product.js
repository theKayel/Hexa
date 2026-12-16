const qs = new URLSearchParams(location.search);
/* A product page can name its product in the page itself (/product/<id>/), so the
   address stays clean and still opens the right card. The ?id= form keeps working
   for every link that already carries it. */
const baseId = qs.get('id') || document.body.getAttribute('data-product') || null;
/* The variant is named in the URL so a refresh keeps it. It cannot be "v": that
   is the cache-busting version parameter used on every link on this site, and
   ?v=2026-... would be read as a product id. */
let selId = qs.get('var') || qs.get('variant') || baseId;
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
/* The total before the discount, beside the total being charged. The struck
   number is the base the percentage is computed from, so they cannot disagree.
   At module scope because the quantity handler repaints the total as well. */
const wasTotal = c => (c && c.off > 0 && c.before)
  ? ' <s class="was-total" id="wasOut">' + window.money(c.before) + '</s>' : '';
const offBadge = c => {
  const txt = offText(c);
  return ' <em class="off-badge" id="offOut"' + (txt ? '' : ' hidden') + '>' + txt + '</em>';
};

/* The page's product, the variants it can be sold as, and the one in hand. */
function entry(id){ return (window.HEXA_entry ? window.HEXA_entry(id) : null); }
function baseEntry(){
  const b = entry(baseId);
  if (b && b.variant_of) return entry(b.variant_of) || b;
  return b;
}
function variantList(){
  const b = baseEntry();
  if (!b) return [];
  return [b].concat((window.HEXA_variantsOf ? window.HEXA_variantsOf(b.id) : []));
}
function current(){ return entry(selId) || baseEntry(); }
/* In a pair of variants the names are always the same two words, whatever the
   products are called: the plain one is Original, the one that takes a logo is
   Custom. A product with no twin keeps its own name. */
function label(v, pair){
  if (pair) return v.variant_of ? t('product.custom') : t('product.orig');
  const key = 'v.' + v.id;
  const s = t(key);
  return (s && s !== key) ? s : t('p.' + v.id + '.name');
}

/* ---------- the logo a custom card is printed from ----------
   Shrunk here, in the browser, so a phone photo of a logo becomes a small JPEG
   before it leaves the page. The worker checks the bytes again. */
const LOGO_MAX = 380 * 1024;
const logoFor = id => (window.HEXA_logoFor ? window.HEXA_logoFor(id) : null);
const storeLogo = (id, data, name) => { if (window.HEXA_setLogo) window.HEXA_setLogo(id, data, name); };
const bytesOfDataUrl = u => {
  const m = /^data:[^;]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(u || '');
  if (!m) return 0;
  const b64 = m[1];
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor(b64.length * 3 / 4) - pad;
};
function loadImage(file){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}
async function shrink(file){
  const img = await loadImage(file);
  const steps = [[1400, 0.85], [1100, 0.8], [900, 0.74], [800, 0.68], [700, 0.6], [600, 0.55]];
  let last = '';
  for (const [max, q] of steps){
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    /* Logos are printed on a card, so transparency is flattened onto white
       rather than turned black by the JPEG encoder. */
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    last = canvas.toDataURL('image/jpeg', q);
    if (bytesOfDataUrl(last) <= LOGO_MAX) return last;
  }
  return bytesOfDataUrl(last) <= LOGO_MAX ? last : '';
}

function uploadBlock(p){
  if (!p || !p.requires_image) return '';
  const saved = logoFor(p.id);
  return `<div class="field" id="logoField" style="margin:0 0 14px">
      <label>${t('product.logo')}</label>
      <input id="logoIn" type="file" accept="image/png,image/jpeg,image/webp" hidden>
      <div id="logoBox" style="display:flex;gap:12px;align-items:center;margin-top:6px">
        ${saved ? `<img id="logoThumb" src="${saved.data}" alt="" style="width:64px;height:64px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:10px">` : ''}
        <button class="btn btn-ghost" type="button" id="logoPick" style="height:40px">${saved ? t('product.logoChange') : t('product.logoPick')}</button>
      </div>
      <p class="hint" style="margin:6px 0 0">${t('product.logoHint')}</p>
      <div class="err" id="logoErr"></div>
    </div>`;
}

/* One address per product: the static page at /product/<id>/ is what search
   engines index, so the ?id= form and a chosen variant point their canonical
   there instead of at the product shell. */
function setCanonical(b){
  const link = document.querySelector('link[rel="canonical"]');
  if (!link || !b) return;
  const base = b.variant_of || b.id;
  if (!(window.HEXA_CATALOG || []).find(x => x.id === base)) return;
  link.setAttribute('href', 'https://hexagosolutions.tech/product/' + base + '/');
}

/* The offer in the structured data carries the price the API just sent, so the
   number in the markup is always the number the page shows. A product with no
   price from the API gets no offer, never a guessed one. */
function setOffers(p, calc){
  const el = document.getElementById('hexaLd');
  if (!el || !calc || calc.contact || calc.unavailable) return;
  const unit = calc.unit != null ? calc.unit : (p.price != null ? p.price : null);
  if (unit == null) return;
  let data;
  try { data = JSON.parse(el.textContent); } catch (e) { return; }
  const prod = (data['@graph'] || []).find(x => x && x['@type'] === 'Product');
  if (!prod) return;
  const lo = p.min != null ? Number(p.min) : 1;
  prod.offers = {
    '@type': 'Offer',
    price: String(unit),
    priceCurrency: 'EGP',
    availability: 'https://schema.org/InStock',
    url: 'https://hexagosolutions.tech/product/' + (p.variant_of || p.id) + '/',
    seller: { '@id': 'https://hexagosolutions.tech/#org' },
    eligibleQuantity: { '@type': 'QuantitativeValue', minValue: lo, unitText: 'piece' }
  };
  el.textContent = JSON.stringify(data);
}

/* The Specifications table is static text, so a minimum changed in the panel is
   the one number on this page that would otherwise keep its old value. It is
   kept true to the catalogue here: the number changes, the unit word the page
   chose ("stickers", "cards", "piece") stays. */
function syncSpecMin(lo){
  const rows = document.querySelectorAll('.seo-more table tr');
  for (let i = 0; i < rows.length; i++){
    const th = rows[i].querySelector('th');
    const td = rows[i].querySelector('td');
    if (!th || !td || !/^\s*Minimum order\b/i.test(th.textContent)) continue;
    const m = /^(\d+)([\s\S]*)$/.exec(td.textContent.trim());
    if (!m) return;
    const next = String(lo) + m[2];
    if (td.textContent.trim() !== next) td.textContent = next;
    return;
  }
}

function render(){
  const box = document.getElementById('pdp');
  /* catalog.js may still have been fetching when this file ran, so look the product
     up again: a product added in the panel is only in the list after that lands. */
  const b = baseEntry();
  /* Switched off in the panel: the product is not in the shop, so its page must
     not sell it either. The same answer as an id that does not exist. */
  if (!b || b.hidden){
    /* /product with no id is not a dead end: it lists the shop, in the page
       language, with one link per product page. */
    if (!baseId){
      const list = (window.HEXA_CATALOG || []).filter(x => !x.variant_of && !x.hidden);
      box.innerHTML = '<div class="seo-more" style="padding-block:0"><h1>' + t('home.shop.title') + '</h1>'
        + '<p class="lead">' + t('home.shop.sub') + '</p><div class="seo-rel">'
        + list.map(x => '<a href="/product/' + x.id + '/">' + t('p.' + x.id + '.name') + '</a>').join('')
        + '</div></div>';
      return;
    }
    box.innerHTML = '<p style="padding-block:60px">' + t('common.noresults') + ' <a href="/">' + t('common.home') + '</a></p>'; return;
  }
  /* One address per product: the static page is what search engines index, so
     the ?id= form and a chosen variant both point their canonical at it. */
  setCanonical(b);
  const p = current() || b;
  /* The tab title and the description follow the card, in both languages. The
     catalogue merges the live name and description into the dictionaries under
     p.<id>.name and p.<id>.desc, so both languages are available at once and a
     language switch does not need to wait for a fetch. */
  const dict = k => (window.I18N[k] || {});
  const cut = (x, n) => {
    x = String(x || '').trim();
    return x.length > n ? x.slice(0, n - 1).replace(/[\s\u060C,.;:-]+$/, '') + '...' : x;
  };
  const nmEn = dict('en')['p.' + b.id + '.name'] || t('p.' + b.id + '.name');
  const nmAr = dict('ar')['p.' + b.id + '.name'] || nmEn;
  const dEn = dict('en')['p.' + b.id + '.desc'] || '';
  const dAr = dict('ar')['p.' + b.id + '.desc'] || dEn;
  window.HEXA_META = {
    en: { title: nmEn + ' | HexaGO', desc: cut(dEn, 155) || t('meta.product.desc') },
    ar: { title: nmAr + ' | \u0647\u064a\u0643\u0633\u0627 \u062c\u0648', desc: cut(dAr, 155) || t('meta.product.desc') }
  };
  if (window.applyMeta) window.applyMeta(); else document.title = nmEn + ' | HexaGO';
  const isTier = p.type === 'tier';
  const isLadder = p.type === 'ladder';
  const isGrad = p.type === 'graduated';
  const isContact = p.type === 'contact';
  /* No number from the API means no number on screen, and nothing to order. */
  priceOk = window.HEXA_PRICES_KNOWN && (isContact || p.priceKnown === true);
  const lo = p.min != null ? Number(p.min) : 1;
  const hi = p.max != null ? Number(p.max) : 99;
  syncSpecMin(lo);
  qty = Math.min(Math.max(lo, 1), hi);
  const calc = window.HEXA_priceFor(p.id, qty);
  /* The offer in the structured data carries the price the API just sent, so the
     number in the markup is always the number on the page. */
  setOffers(p, calc);
  let priceHtml, buyHtml, totalHtml = '';
  const totalLine = (amount, c) => `<div class="total-line"><span>${t('common.total')}${offBadge(c)}</span>
      <strong id="totalOut">${priceOk ? window.money(amount) : '&#8212;'}${wasTotal(c)}</strong></div>`;

  const qtyBox = `<div class="qty">
        <button type="button" id="minus" aria-label="minus">&minus;</button>
        <input id="qty" type="text" inputmode="numeric" value="${qty}" aria-label="${t('common.qty')}">
        <button type="button" id="plus" aria-label="plus">+</button>
      </div>`;

  if (!priceOk){
    priceHtml = '<span class="price">' + (window.HEXA_PRICES_KNOWN ? t('price.unavailable') : '&#8212;') + '</span>';
    buyHtml = window.HEXA_PRICES_KNOWN
      ? '<button class="btn btn-primary" type="button" id="retryPrice">' + t('common.retry') + '</button>'
      : '<span class="btn btn-primary" aria-disabled="true" style="opacity:.5;cursor:not-allowed">' + t('product.order') + '</span>';
    totalHtml = totalLine(0);
  } else if (isContact){
    priceHtml = '<span class="badge confirmed">' + t('b.bulk') + '</span>';
    buyHtml = `<a class="btn btn-primary" href="/contact">${t('product.contactCta')}</a>`;
  } else if (isLadder || isTier){
    priceHtml = `<span id="unitOut">${window.money(calc.unit)}</span>`;
    buyHtml = `<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-ghost" id="addBtn">${t('cart.add')}</button><button class="btn btn-primary" id="orderBtn">${t('product.order')}</button></div>`;
    totalHtml = totalLine(calc.total, calc);
  } else if (isGrad){
    /* The per-piece price on screen is the average for the quantity chosen, and
       the two numbers it comes from are printed underneath, so the customer can
       see why 50 costs 1,300 and not 1,500. */
    priceHtml = `<span id="unitOut">${window.money(calc.unit)}</span>`;
    buyHtml = `<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-ghost" id="addBtn">${t('cart.add')}</button><button class="btn btn-primary" id="orderBtn">${t('product.order')}</button></div>`;
    totalHtml = totalLine(calc.total, calc);
  } else {
    priceHtml = window.money(p.price);
    buyHtml = `<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-ghost" id="addBtn">${t('cart.add')}</button><button class="btn btn-primary" id="orderBtn">${t('product.order')}</button></div>`;
    totalHtml = totalLine(calc && calc.total != null ? calc.total : p.price, calc);
  }

  const variants = variantList();
  const pair = variants.length > 1;
  const variantHtml = pair
    ? `<div class="field varpick-field">
        <span class="varpick-label" id="varPickLabel">${t('product.variant')}</span>
        <div class="varpick" role="radiogroup" aria-labelledby="varPickLabel">
          ${variants.map(v => `<label class="varopt">
            <input type="radio" name="varpick" value="${v.id}"${v.id === p.id ? ' checked' : ''}>
            <span class="varopt-body"><span class="varopt-tick" aria-hidden="true"></span><span class="varopt-txt">${label(v, true)}</span></span>
          </label>`).join('')}
        </div>
      </div>`
    : '';

  /* Only a product with one band is sold at a single range. A ladder's bands are
     the price itself, and "available at this price" would read wrong there. */
  const tierNote = (isTier && p.min != null && p.max != null && Array.isArray(p.tiers) && p.tiers.length === 1)
    ? `<div class="notice" style="margin-bottom:16px">${t('product.tierRange')}:
        <strong style="color:var(--text)"><span class="bidi-ltr">${num(p.min)}&ndash;${num(p.max)}</span></strong></div>` : '';
  /* A product sold in blocks of thirty must say so before anyone tries to buy
     one: the quantity box starts at the minimum, and this line names it. */
  const minNote = lo > 1
    ? `<div style="margin-bottom:10px"><span class="pill">${t('product.minQty').replace('{n}', num(lo))}</span></div>` : '';
  const contactNote = isContact
    ? `<div class="alert warn" style="margin-bottom:16px">${t('product.contact20')}</div>` : '';

  box.innerHTML = `
    <div class="shot"><img src="${p.img}" alt="${t('p.' + b.id + '.name')}">
      <p class="tiny" style="padding:0 12px 10px">${t('product.imageNote')}</p>
    </div>
    <div>
      <h1>${t('p.' + b.id + '.name')}</h1>
      <p class="lead">${t('p.' + p.id + '.desc')}</p>
      ${variantHtml}
      <div class="price" style="font-size:26px;margin-bottom:14px">${priceHtml}</div>
      ${contactNote}${tierNote}
      <ul class="ticks">
        <li>${t('product.ship')}</li>
        <li>${t('product.warranty')}</li>
        <li>${t('product.prepaid')}</li>
        <li>${t('product.secure')}</li>
      </ul>
      ${uploadBlock(p)}
      ${minNote}
      ${qtyBox}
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
  wire(p);
}

function wire(p){
  document.querySelectorAll('.varpick input[name=varpick]').forEach(btn => {
    btn.onchange = function(){
      if (!btn.checked) return;
      const next = btn.value;
      if (next === selId) return;
      selId = next;
      /* The chosen variant belongs in the URL: a refresh must keep the custom
         card, not fall back to the Hexa one. */
      try {
        const u = new URL(location.href);
        if (selId === baseId) u.searchParams.delete('var'); else u.searchParams.set('var', selId);
        history.replaceState(null, '', u.toString());
      } catch (e) {}
      render();
    };
  });

  const pick = document.getElementById('logoPick');
  const input = document.getElementById('logoIn');
  if (pick && input){
    pick.onclick = () => input.click();
    input.onchange = async function(){
      const file = input.files && input.files[0];
      if (!file) return;
      const err = document.getElementById('logoErr');
      if (err) err.textContent = '';
      if (!/^image\//.test(file.type)){ if (err) err.textContent = t('product.logoBad'); input.value = ''; return; }
      pick.disabled = true; pick.textContent = t('common.loading');
      try {
        const data = await shrink(file);
        if (!data){ if (err) err.textContent = t('product.logoBig'); return; }
        storeLogo(p.id, data, file.name);
        render();
      } catch (e) {
        if (err) err.textContent = t('product.logoBad');
      } finally {
        pick.disabled = false;
        input.value = '';
      }
    };
  }

  const q = document.getElementById('qty');
  if (!q){
    if (pick) return;
    return;
  }
  /* Arabic keyboards type ٥ where the page expects 5: accept both. */
  const digits = v => String(v == null ? '' : v)
    .replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x0660)
    .replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x06F0);
  const lo = p.min != null ? Number(p.min) : 1;
  const hi = p.max != null ? Number(p.max) : 99;
  const clamp = v => {
    let n = parseInt(digits(v), 10);
    if (isNaN(n)) n = lo;
    return Math.min(Math.max(n, lo), hi);
  };
  function upd(){
    if (!priceOk) return;
    qty = clamp(q.value); q.value = window.num(qty);
    const c = window.HEXA_priceFor(p.id, qty);
    const out = document.getElementById('totalOut');
    if (out) out.innerHTML = (c && !c.contact ? window.money(c.total) : '-') + wasTotal(c);
    const unitOut = document.getElementById('unitOut');
    if (unitOut && c && !c.contact) unitOut.textContent = window.money(c.unit);
    const offOut = document.getElementById('offOut');
    if (offOut){
      const txt = offText(c);
      offOut.textContent = txt;
      offOut.hidden = !txt;
    }
  }
  const minus = document.getElementById('minus');
  const plus = document.getElementById('plus');
  if (minus) minus.onclick = () => { q.value = clamp(qty - 1); upd(); };
  if (plus) plus.onclick = () => { q.value = clamp(qty + 1); upd(); };
  q.oninput = upd; q.onblur = upd;
  const addBtn = document.getElementById('addBtn');
  if (addBtn) addBtn.onclick = () => {
    if (p.requires_image && !logoFor(p.id)){
      const err = document.getElementById('logoErr');
      if (err) err.textContent = t('product.logoRequired');
      const box = document.getElementById('logoField');
      if (box && box.scrollIntoView) box.scrollIntoView({ behavior:'smooth', block:'center' });
      return;
    }
    if (window.HEXA_CART && window.HEXA_CART.add(p.id, qty)) window.toast(t('cart.added'));
  };
  const order = document.getElementById('orderBtn');
  if (order) order.onclick = () => {
    /* A custom card is printed from the customer's own logo, so the page will not
       send them to checkout without one. */
    if (p.requires_image && !logoFor(p.id)){
      const err = document.getElementById('logoErr');
      if (err) err.textContent = t('product.logoRequired');
      const box = document.getElementById('logoField');
      if (box && box.scrollIntoView) box.scrollIntoView({ behavior:'smooth', block:'center' });
      return;
    }
    location.href = '/checkout?id=' + encodeURIComponent(p.id) + '&qty=' + encodeURIComponent(qty);
  };
  upd();
}
document.addEventListener('hexa:ready', render);
document.addEventListener('hexa:lang', render);
document.addEventListener('hexa:catalog', render);
