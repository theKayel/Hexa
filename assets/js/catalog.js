/* Shop grid + pricing used for display. The Worker re-prices every order server-side,
   so editing prices here alone will NOT change what a customer is charged. */
window.HEXA_CATALOG = [
  /* The seven products he sells. Every price, every band and every graduated block
     comes from the API: this file only says which page each one lives on, and in
     which order the grid shows them. */
  { id:'hexa-card',         type:'ladder',    img:'assets/img/hexa-card.jpg',  badge:'' },
  { id:'nfc-medal',         type:'ladder',    img:'assets/img/nfc-medal.jpg',  badge:'' },
  { id:'nfc-wristband',     type:'fixed',     img:'assets/img/products/nfc-wristband.jpg', badge:'' },
  { id:'hexa-duo',          type:'fixed',     img:'assets/img/hexa-duo.jpg',   badge:'best' },
  { id:'white-nfc',         type:'graduated', img:'', badge:'bulk' },
  { id:'nfc-sticker-clear', type:'fixed',     img:'', badge:'' },
  { id:'nfc-sticker-metal', type:'fixed',     img:'', badge:'' }
];

/* The entry a product page should open: its own row, or the variant the query
   string names. */
window.HEXA_entry = function(id){
  return (window.HEXA_CATALOG || []).find(x => x.id === id) || null;
};

/* The other prices of the same product page: a custom card is the card with its
   own logo, not a product of its own. */
window.HEXA_variantsOf = function(id){
  return (window.HEXA_CATALOG || []).filter(x => x.variant_of === id);
};

window.HEXA_priceFor = function(id, qty){
  const p = window.HEXA_entry(id);
  if (!p) return null;
  qty = Math.max(1, parseInt(qty, 10) || 1);
  /* No price from the API means no price to charge: never guess from this file. */
  if (p.priceKnown !== true) return { unavailable:true, qty:qty };
  const lo = p.min != null ? Number(p.min) : 1;
  const hi = p.max != null ? Number(p.max) : 99;
  if (p.type === 'contact') return { contact:true, qty:qty };
  qty = Math.min(Math.max(qty, lo), hi);

  /* A ladder: one per-card price per band. The bands are the API's, so the page
     can never show a price the Worker will not charge. */
  if (p.type === 'ladder'){
    const bands = p.tiers;
    if (!Array.isArray(bands) || !bands.length) return { unavailable:true, qty:qty };
    const band = bands.find(t => qty >= t[0] && (!t[1] || qty <= t[1]));
    if (!band) return { unavailable:true, qty:qty };
    const base = bands[0][2];
    /* The same base decides the percentage and the struck-through total: what
       this quantity would cost at the first band's per-card price. */
    const full = base * qty;
    return { unit:band[2], total:band[2] * qty, qty:qty, base:base, before:full,
             off: full > 0 ? (full - band[2] * qty) / full : 0 };
  }

  /* A graduated block: the first block at one price, every piece past it at
     another. The two numbers are the API's; the total is the same sum the Worker
     makes, so the page and the charge cannot disagree. */
  if (p.type === 'graduated'){
    const g = p.graduated;
    if (!g || !(g.first_qty > 0) || !(g.first_price > 0) || !(g.extra_price > 0)) return { unavailable:true, qty:qty };
    const total = g.first_price * g.first_qty + g.extra_price * Math.max(0, qty - g.first_qty);
    /* The discount is what the whole order saves against the first-block price,
       not the gap between two rounded per-card numbers: at 88 pieces the rounded
       unit says 23% while the order really saves 22%. */
    const full = g.first_price * qty;
    return { unit:Math.round(total / qty), total:total, qty:qty, base:g.first_price, before:full,
             graduated:{ first_qty:g.first_qty, first_price:g.first_price, extra_price:g.extra_price },
             off: full > 0 ? (full - total) / full : 0 };
  }

  /* The same ladder, named "tier" by the panel and by products it creates. The
     saving is worked out exactly as in the branch above: the first band's
     per-card price against what this quantity actually costs, so a custom card
     shows the same struck-through price and percentage as the plain one. */
  if (p.type === 'tier'){
    if (!Array.isArray(p.tiers) || !p.tiers.length) return { unavailable:true, qty:qty };
    const row = p.tiers.find(t => qty >= t[0] && qty <= t[1]);
    if (!row) return { unavailable:true, qty:qty };
    const base = p.tiers[0][2];
    const full = base * qty;
    return { unit:row[2], total:row[2] * qty, qty:qty, base:base, before:full,
             off: full > 0 ? (full - row[2] * qty) / full : 0 };
  }

  if (p.price == null || !(Number(p.price) > 0)) return { unavailable:true, qty:qty };
  return { unit:Number(p.price), total:Number(p.price) * qty, qty:qty };
};

/* ---------- live product data ----------
   The shop grid, the product page, checkout and the panel's search all read this
   list, and they take a product's name and description from the i18n dictionaries
   (t('p.<id>.name')). So an edit made in the panel is applied by rewriting those
   two strings per product, which keeps every surface and both languages in step
   without touching the page scripts.

   The API is the only place a price, a band, a graduated block or a photo lives.
   This file keeps the page a product belongs to and its picture, nothing else.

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

  /* Every product also ships a copy of its photo inside the site itself, under
     /assets/img/products/<id>.jpg. The API copy is the fresher one and is tried
     first, but a visitor whose network cannot reach the API host still sees a
     real photo instead of a placeholder. */
  const LOCAL_PHOTOS = {
    'hexa-card': 1, 'hexa-card-custom': 1, 'nfc-medal': 1, 'hexa-duo': 1,
    'hexa-duo-custom': 1, 'white-nfc': 1, 'nfc-sticker-clear': 1, 'nfc-sticker-metal': 1,
    'nfc-wristband': 1
  };
  function localPhoto(id){
    if (!LOCAL_PHOTOS[id]) return '';
    /* The bundled photo carries the page build, the same way every script tag does.
       GitHub Pages keeps an image for four hours, so without this a new picture
       would reach only the visitors who had never loaded the old one. */
    const v = window.HEXA_PAGE_VERSION;
    return '/assets/img/products/' + encodeURIComponent(id) + '.jpg' + (v ? '?v=' + encodeURIComponent(v) : '');
  }
  window.HEXA_localPhoto = localPhoto;
  window.HEXA_placeholder = PLACEHOLDER;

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

  const bandsOf = api => (Array.isArray(api.tiers) ? api.tiers.filter(r => Array.isArray(r) && r.length >= 3) : [])
    .map(r => [Number(r[0]), Number(r[1]) || 0, Number(r[2])]);
  const bandsOk = bands => !!bands.length && bands.every(b => isFinite(b[2]) && b[2] > 0 && b[1] >= b[0]);

  /* Everything the API says about how a product is sold, applied to one entry. */
  function applySelling(entry, api){
    entry.variant_of = api.variant_of || null;
    entry.requires_image = api.requires_image === true;
    entry.min = api.min_qty == null ? null : Number(api.min_qty);
    entry.max = api.max_qty == null ? null : Number(api.max_qty);
    entry.first_qty = api.first_qty == null ? null : Number(api.first_qty);
    entry.first_price = api.first_price == null ? null : Number(api.first_price);
    entry.extra_price = api.extra_price == null ? null : Number(api.extra_price);
    const g = entry.first_qty > 0 && entry.first_price > 0 && entry.extra_price > 0
      ? { first_qty:entry.first_qty, first_price:entry.first_price, extra_price:entry.extra_price }
      : null;
    entry.graduated = g;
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
      /* The API returns only the products that are on sale, so one it does not
         return is switched off in the panel: no price, and no card in the shop.
         The entry stays in the list because a product page can still be opened
         for it, and that page says it is not available rather than selling it. */
      if (!api){ entry.priceKnown = false; entry.hidden = true; return; }
      entry.hidden = false;
      if (api.name) entry.name = String(api.name);
      if (api.description != null) entry.description = String(api.description);
      const version = Number(api.photo_version) || 0;
      entry.photo_version = version;
      entry.img = version > 0 ? photoSrc(entry.id, version) : (localPhoto(entry.id) || PLACEHOLDER);
      applySelling(entry, api);
      const apiPrice = Number(api.price);
      const hasPrice = api.price != null && api.price !== '' && isFinite(apiPrice) && apiPrice > 0;

      if (entry.type === 'contact'){
        entry.priceKnown = true;
      } else if (entry.type === 'ladder'){
        const bands = bandsOf(api);
        if (bandsOk(bands)){
          entry.tiers = bands;
          entry.price = bands[0][2];
          entry.min = entry.min == null ? bands[0][0] : entry.min;
          entry.max = entry.max == null ? bands[bands.length - 1][1] : entry.max;
          entry.priceKnown = true;
        } else {
          entry.tiers = [];
          entry.priceKnown = false;
        }
      } else if (entry.type === 'graduated'){
        /* A graduated product with no block is not orderable, and nothing here
           fills the block in. */
        if (entry.graduated){
          entry.price = entry.first_price;
          entry.min = entry.min == null ? entry.first_qty : entry.min;
          entry.priceKnown = true;
        } else {
          entry.priceKnown = false;
        }
      } else if (entry.type === 'tier'){
        const bands = bandsOf(api);
        if (bandsOk(bands)){
          entry.tiers = bands;
          entry.min = entry.min == null ? bands[0][0] : entry.min;
          entry.max = entry.max == null ? bands[bands.length - 1][1] : entry.max;
          entry.price = bands[0][2];
          entry.priceKnown = true;
        } else if (hasPrice){
          entry.price = apiPrice;
          entry.priceKnown = true;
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

    /* A product added in the panel, or a variant of one, has no entry in this
       file, so its type comes from the API. A variant is kept in the list because
       its product page needs it, and the grid filters it out by variant_of. */
    Object.keys(byId).forEach(id => {
      const api = byId[id];
      if (!api || api.active === false) return;
      const bands = bandsOf(api);
      const okBands = bandsOk(bands);
      const entry = {
        id: id,
        type: api.type === 'graduated' ? 'graduated' : (okBands ? 'tier' : (api.type === 'contact' ? 'contact' : 'fixed')),
        img: photoSrc(id, api.photo_version) || localPhoto(id) || PLACEHOLDER,
        priceKnown: false,
        badge: '',
        photo_version: Number(api.photo_version) || 0,
        name: String(api.name || id),
        description: String(api.description || '')
      };
      applySelling(entry, api);
      if (entry.type === 'contact'){ entry.priceKnown = true; }
      else if (entry.type === 'graduated'){ entry.price = entry.first_price; entry.min = entry.min == null ? entry.first_qty : entry.min; entry.priceKnown = !!entry.graduated; }
      else if (okBands){ entry.tiers = bands; entry.price = bands[0][2]; entry.min = entry.min == null ? bands[0][0] : entry.min; entry.max = entry.max == null ? bands[bands.length - 1][1] : entry.max; entry.priceKnown = true; }
      else if (api.price != null && Number(api.price) > 0){ entry.price = Number(api.price); entry.priceKnown = true; }
      local.push(entry);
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
      .catch(() => { fillLocalPhotos(); known(); retrySoon(); announce(); })
      .then(() => { if (timer) clearTimeout(timer); });
  }

  /* The pages put this on an img that fails to load. */
  window.HEXA_CATALOG_PLACEHOLDER = PLACEHOLDER;

  /* A product that was added from the panel has no bundled photo in the static
     list, and when the API cannot be reached there is no upload to point at
     either. Give every such card the copy that ships with the site, so a shop
     with no route to the API still shows the products, not empty frames. */
  function fillLocalPhotos(){
    (window.HEXA_CATALOG || []).forEach(function(e){
      if (!e || !e.id) return;
      if (!e.img || /^data:/.test(String(e.img))) e.img = localPhoto(e.id) || PLACEHOLDER;
    });
  }
  fillLocalPhotos();

  document.addEventListener('hexa:ready', applyText);
  load();
})();
