/* Live facts for the home hero: the price the card starts at, and the card's
   current photo. Both come from the API, which is the only place a price or a
   photo lives. The markup carries the same values so the hero is right before
   the request answers, and stays right if it never does. */
(function () {
  var C = window.HEXA_CONFIG || {};
  var API = String(C.apiBase || '').replace(/\/+$/, '');
  var FALLBACK = 199;          /* the number in the markup, replaced when the API speaks */
  var price = null;
  var photoVersion = 0;

  function paintPrice() {
    var el = document.querySelector('[data-hero-price]');
    if (!el) return;
    var n = price == null ? FALLBACK : price;
    var money = window.money ? window.money(n) : String(n);
    var tpl = window.t ? window.t('home.hero.priceFrom') : '';
    el.textContent = tpl ? tpl.replace('{n}', money) : money;
  }

  function paintPhoto() {
    var img = document.querySelector('[data-hero-img]');
    if (!img || !(photoVersion > 0) || !API) return;
    /* A photo the panel replaced is served by the API. If that request fails,
       ui.js swaps in the copy that ships with the site. */
    img.src = API + '/api/products/hexa-card/photo?v=' + photoVersion;
  }

  function paint() { paintPrice(); paintPhoto(); }

  function load() {
    if (!API || !window.fetch) return;
    fetch(API + '/api/products', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var list = (d && d.products) || [];
        var p = null;
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === 'hexa-card') p = list[i];
        if (!p) return;
        var first = (p.tiers && p.tiers.length && p.tiers[0]) ? Number(p.tiers[0][2]) : Number(p.price);
        if (isFinite(first) && first > 0) price = first;
        var v = Number(p.photo_version) || 0;
        if (v > 0) photoVersion = v;
        paint();
      })
      .catch(function () {});
  }

  document.addEventListener('hexa:ready', paint);
  document.addEventListener('hexa:lang', paint);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
  else paint();
  load();
})();
