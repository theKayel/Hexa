/* Shop grid + pricing used for display. The Worker re-prices every order server-side,
   so editing prices here alone will NOT change what a customer is charged. */
window.HEXA_CATALOG = [
  /* The card is sold on a quantity ladder. Its bands are the price, so they come
     from the API like every other price and none of them is written here. */
  { id:'hexa-card',       type:'ladder',  img:'assets/img/hexa-card.jpg', badge:'' },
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
  /* No price from the API means no price to charge: never guess from this file. */
  if (p.priceKnown !== true) return { unavailable:true, qty:qty };
  if (p.type === 'fixed') return { unit:p.price, total:p.price * qty, qty:qty };
  if (p.type === 'contact') return { contact:true, qty:qty };
  /* A ladder: one per-card price per band, the top band open-ended. The bands are
     the API's, so the page can never charge a price the Worker will not. */
  if (p.type === 'ladder'){
    const bands = p.tiers;
    if (!Array.isArray(bands) || !bands.length) return { unavailable:true, qty:qty };
    if (qty < bands[0][0]) qty = bands[0][0];
    const band = bands.find(t => qty >= t[0] && (!t[1] || qty <= t[1]));
    if (!band) return { unavailable:true, qty:qty };
    const base = bands[0][2];
    return { unit:band[2], total:band[2] * qty, qty:qty, base:base,
             off: base > 0 ? (base - band[2]) / base : 0 };
  }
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
      /* The API is the only place a price or a photo lives. A product it does not
         return has neither, and the shop says so rather than falling back to the
         numbers in this file. */
      if (!api){ entry.priceKnown = false; return; }
      if (api.name) entry.name = String(api.name);
      if (api.description != null) entry.description = String(api.description);
      const version = Number(api.photo_version) || 0;
      entry.photo_version = version;
      entry.img = version > 0 ? photoSrc(entry.id, version) : PLACEHOLDER;
      const apiPrice = Number(api.price);
      const hasPrice = api.price != null && api.price !== '' && isFinite(apiPrice) && apiPrice > 0;
      if (entry.type === 'contact'){
        /* Nothing to charge: the card asks for a quote. */
        entry.priceKnown = true;
      } else if (entry.type === 'ladder'){
        /* Every band is a price, so the API has to send all of them. A ladder the
           API does not describe is not orderable: nothing is filled in here. */
        const rows = Array.isArray(api.tiers) ? api.tiers.filter(r => Array.isArray(r) && r.length >= 3) : [];
        const bands = rows.map(r => [Number(r[0]), Number(r[1]) || 0, Number(r[2])]);
        const ok = bands.length && bands.every(b => isFinite(b[2]) && b[2] > 0);
        if (ok){
          entry.tiers = bands;
          entry.price = bands[0][2];
          entry.priceKnown = true;
        } else {
          entry.tiers = [];
          entry.priceKnown = false;
        }
      } else if (entry.type === 'tier'){
        /* A tier product's bands ARE its price, so the shop reads them from the
           API the same way it reads the card's ladder. A valid ladder replaces the
           local band; an API that sends none keeps the old single-band behaviour,
           so an older worker still prices the pack and business cards. */
        const rows = Array.isArray(api.tiers) ? api.tiers.filter(r => Array.isArray(r) && r.length >= 3) : [];
        const bands = rows.map(r => [Number(r[0]), Number(r[1]), Number(r[2])]);
        const bandsOk = bands.length && bands.every(b =>
          isFinite(b[0]) && isFinite(b[1]) && isFinite(b[2]) && b[2] > 0 && b[1] >= b[0]);
        if (bandsOk){
          entry.tiers = bands;
          entry.min = bands[0][0];
          entry.max = bands[bands.length - 1][1];
          entry.price = bands[0][2];
          entry.priceKnown = true;
        } else if (hasPrice){
          entry.price = apiPrice;
          entry.priceKnown = true;
          if (Array.isArray(entry.tiers) && entry.tiers.length){
            entry.tiers = entry.tiers.map(row => [row[0], row[1], apiPrice]);
          }
        } else {
          entry.priceKnown = false;
        }
      } else if (hasPrice){
        entry.price = apiPrice;
        entry.priceKnown = true;
      } else {
        entry.priceKnown = false;
      }
      delete byId[entry.id];
      changed = true;
    });

    Object.keys(byId).forEach(id => {
      const api = byId[id];
      if (!api || api.active === false) return;
      /* A product added in the panel has no entry in this file, so its type comes
         from the API: a ladder sells by its bands, a quoted product asks for a
         quote, everything else has one price. */
      const rows = Array.isArray(api.tiers) ? api.tiers.filter(r => Array.isArray(r) && r.length >= 3) : [];
      const bands = rows.map(r => [Number(r[0]), Number(r[1]), Number(r[2])]);
      const bandsOk = bands.length && bands.every(b =>
        isFinite(b[0]) && isFinite(b[1]) && isFinite(b[2]) && b[2] > 0 && b[1] >= b[0]);
      const isTier = api.type === 'tier' && bandsOk;
      const quoted = api.type === 'contact' || (!isTier && api.price == null);
      local.push({
        id: id,
        type: isTier ? 'tier' : (quoted ? 'contact' : 'fixed'),
        price: isTier ? bands[0][2] : (quoted ? null : Number(api.price)),
        tiers: isTier ? bands : undefined,
        min: isTier ? bands[0][0] : undefined,
        max: isTier ? bands[bands.length - 1][1] : undefined,
        img: photoSrc(id, api.photo_version) || PLACEHOLDER,
        priceKnown: isTier || api.type === 'contact' || (api.price != null && Number(api.price) > 0),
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

  /* A price may not be shown before it is known. The pages check this flag and
     print a dash until it is true: the cache sets it before the first paint, and
     the fetch (or its 6s timeout, or a failure) sets it for the rest. */
  function announce(){
    document.dispatchEvent(new CustomEvent('hexa:catalog'));
  }

  function known(){
    if (window.HEXA_PRICES_KNOWN) return;
    window.HEXA_PRICES_KNOWN = true;
    announce();
  }

  /* One automatic retry after a failure, plus a control the page can point at, so a
     blip does not leave the shop without prices until a reload. */
  let retryTimer = null;
  let autoRetried = false;
  function retrySoon(){
    /* One automatic retry per page load; after that the Try again control is his. */
    if (retryTimer || autoRetried) return;
    autoRetried = true;
    retryTimer = setTimeout(function(){ retryTimer = null; load(); }, 3000);
  }
  window.HEXA_catalogRetry = function(){
    if (retryTimer){ clearTimeout(retryTimer); retryTimer = null; }
    load();
  };

  function load(){
    const ctrl = window.AbortController ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
    /* 'default' lets the browser reuse the server's own answer, which is still the
       server's data, not a second copy of it. */
    fetch(API + '/api/products', { mode: 'cors', cache: 'default', signal: ctrl ? ctrl.signal : undefined })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        const list = Array.isArray(d) ? d : (d && Array.isArray(d.products) ? d.products : null);
        if (list && list.length){
          apiList = list;
          merge(list);
          applyText();
        }
        if (!list || !list.length){ known(); retrySoon(); announce(); return; }
        if (retryTimer){ clearTimeout(retryTimer); retryTimer = null; }
        known();
        /* Repaint even when the flag was already set: this is a retry landing. */
        announce();
      })
      .catch(() => { known(); retrySoon(); announce(); })
      .then(() => { if (timer) clearTimeout(timer); });
  }

  /* The pages put this on an img that fails to load. */
  window.HEXA_CATALOG_PLACEHOLDER = PLACEHOLDER;

  document.addEventListener('hexa:ready', applyText);
  load();
})();
