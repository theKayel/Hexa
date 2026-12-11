/* Shop grid + pricing used for display. The Worker re-prices every order server-side,
   so editing prices here alone will NOT change what a customer is charged. */
window.HEXA_CATALOG = [
  { id:'hexa-card',       type:'fixed',   price:199, img:'assets/img/hexa-card.jpg', badge:'' },
  { id:'hexa-custom',     type:'fixed',   price:299, img:'assets/img/hexa-custom.jpg', badge:'popular' },
  { id:'hexa-trio',       type:'fixed',   price:750, img:'assets/img/hexa-trio.jpg', badge:'best' },
  { id:'hexa-pack',       type:'tier',    min:5,  max:9,  tiers:[[5,9,180]],   img:'assets/img/hexa-pack.jpg', badge:'' },
  { id:'hexa-business',   type:'tier',    min:10, max:19, tiers:[[10,19,150]], img:'assets/img/hexa-business.jpg', badge:'' },
  { id:'hexa-enterprise', type:'contact', contactAt:20, img:'assets/img/hexa-enterprise.jpg', badge:'' },
  { id:'nfc-medal',   type:'fixed',   price:250, img:'assets/img/nfc-medal.jpg', badge:'' },
  { id:'hexa-duo',        type:'fixed',   price:400, img:'assets/img/hexa-duo.jpg', badge:'' }
];
window.HEXA_priceFor = function(id, qty){
  const p = window.HEXA_CATALOG.find(x => x.id === id);
  if (!p) return null;
  qty = Math.max(1, parseInt(qty, 10) || 1);
  if (p.type === 'fixed') return { unit:p.price, total:p.price * qty, qty:qty };
  if (p.type === 'contact') return { contact:true, qty:qty };
  if (p.type === 'tier') {
    if (qty >= p.contactAt) return { contact:true, qty:qty };
    if (qty < p.min) qty = p.min;
    if (qty > p.max) qty = p.max;
    const row = p.tiers.find(t => qty >= t[0] && qty <= t[1]);
    if (!row) return null;
    return { unit:row[2], total:row[2] * qty, qty:qty };
  }
  return null;
};

/* ---------- live product data ----------
   The shop grid, the product page, checkout and the panel's search all read this
   list, and they take a product's name and description from the i18n dictionaries
   (t('p.<id>.name')). So an edit made in the panel is applied by rewriting those
   two strings per product, which keeps every surface and both languages in step
   without touching the page scripts.

   Only the fields the panel can edit are taken from the API. type, min, max, tiers,
   img and badge always stay local: the API object has none of them, and replacing
   an entry wholesale would break bulk pricing for the pack products.

   If the request fails, nothing below changes a thing and every page renders
   exactly as it does today. */
(function(){
  const API = ((window.HEXA_CONFIG && window.HEXA_CONFIG.apiBase) || '').replace(/\/+$/, '');
  if (!API || !window.fetch) return;

  /* A product that only exists in the API still needs a picture. Drawn inline so
     the shop never shows a broken image. */
  const PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">' +
    '<rect width="400" height="300" fill="#eef3fd"/>' +
    '<path d="M200 92l62 36v72l-62 36-62-36v-72z" fill="none" stroke="#9fb4d8" stroke-width="7" stroke-linejoin="round"/>' +
    '<path d="M200 128v72M170 146v36M230 146v36" stroke="#9fb4d8" stroke-width="7" stroke-linecap="round"/></svg>');

  let apiList = null;

  /* A product with a photo uploaded from the panel carries photo_version. Its photo
     is served by the API, so the bundled jpg only stays while there is no upload. */
  function photoSrc(id, version){
    return Number(version) > 0
      ? API + '/api/products/' + encodeURIComponent(id) + '/photo?v=' + Number(version)
      : '';
  }

  function setText(id, field, en, ar){
    if (!window.I18N || !window.I18N.en || !window.I18N.ar) return;
    const key = 'p.' + id + '.' + field;
    if (en) window.I18N.en[key] = String(en);
    if (ar || en) window.I18N.ar[key] = String(ar || en);
  }

  function merge(list){
    const byId = {};
    list.forEach(p => { if (p && p.id) byId[String(p.id)] = p; });
    let changed = false;
    const local = window.HEXA_CATALOG || [];

    local.forEach(entry => {
      const api = byId[entry.id];
      if (!api) return;
      if (api.name) entry.name = String(api.name);
      if (api.description != null) entry.description = String(api.description);
      if (api.photo_version != null) entry.photo_version = Number(api.photo_version);
      const src = photoSrc(entry.id, entry.photo_version);
      if (src) entry.img = src;
      const apiPrice = Number(api.price);
      /* Only a real, positive price counts. A missing price or a zero leaves the
         local entry alone, so a half-filled record can never zero a card. */
      const hasPrice = api.price != null && api.price !== '' && isFinite(apiPrice) && apiPrice > 0;
      if (hasPrice) entry.price = apiPrice;
      /* A tier product's band (min/max) stays local, but its per-card price is the
         number he edits as "Price per card", so the shop has to charge it. */
      if (hasPrice && entry.type === 'tier' && Array.isArray(entry.tiers) && entry.tiers.length){
        entry.tiers = entry.tiers.map(row => [row[0], row[1], apiPrice]);
      }
      delete byId[entry.id];
      changed = true;
    });

    Object.keys(byId).forEach(id => {
      const api = byId[id];
      if (!api || api.active === false) return;
      const quoted = api.type === 'contact' || api.price == null;
      local.push({
        id: id,
        type: quoted ? 'contact' : 'fixed',
        price: quoted ? null : Number(api.price),
        img: photoSrc(id, api.photo_version) || PLACEHOLDER,
        badge: '',
        photo_version: Number(api.photo_version) || 0,
        name: String(api.name || id),
        description: String(api.description || '')
      });
      changed = true;
    });

    return changed;
  }

  /* The dictionaries are written separately from the merge: this file runs before
     i18n.js, so at merge time they may not exist yet, and i18n-products.js writes
     the default strings after that. Re-applying at hexa:ready (registered here,
     so before any page's own handler) puts the live names in place before the
     first paint, and the fetch callback covers the late case. */
  function applyText(){
    if (!apiList) return;
    apiList.forEach(api => {
      if (!api || !api.id) return;
      setText(api.id, 'name', api.name, api.name_ar);
      setText(api.id, 'desc', api.description, api.description_ar);
    });
  }

  function load(){
    const ctrl = window.AbortController ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
    fetch(API + '/api/products', { mode: 'cors', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        const list = Array.isArray(d) ? d : (d && Array.isArray(d.products) ? d.products : null);
        if (!list || !list.length) return;
        apiList = list;
        const changed = merge(list);
        applyText();
        if (!changed) return;
        /* The pages have already painted by now; let them paint again from the
           merged list. checkout does not listen: its form must not be rebuilt
           under someone who is typing. */
        document.dispatchEvent(new CustomEvent('hexa:catalog'));
      })
      .catch(() => {})
      .then(() => { if (timer) clearTimeout(timer); });
  }

  document.addEventListener('hexa:ready', applyText);
  load();
})();
