/* The "Other HexaGO products" rail on a product page.
   Every card comes from the live catalogue, so a name, a price or a picture
   edited in the panel shows here without this file changing. Only products are
   listed: a variant is a second price on its own page, and pages such as the
   FAQ, the delivery page or the contact form are not products at all. */
(function () {
  'use strict';

  var rail = document.getElementById('prodRail');
  if (!rail) return;

  var prevBtn = document.getElementById('railPrev');
  var nextBtn = document.getElementById('railNext');

  /* The page is served at /product/<id>/, and the ?id= form points at the same
     product, so both spellings are read here. */
  function currentId() {
    var m = /^\/product\/([^\/?#]+)/.exec(location.pathname);
    if (m) return decodeURIComponent(m[1]);
    try { return new URLSearchParams(location.search).get('id') || ''; } catch (e) { return ''; }
  }

  /* A price is the number the API gives, and nothing invented beside it. */
  function priceOk(p) {
    return window.HEXA_PRICES_KNOWN && (p.type === 'contact' || p.priceKnown === true);
  }
  function priceLine(p) {
    if (!priceOk(p)) {
      return '<span class="rail-price">' +
        (window.HEXA_PRICES_KNOWN ? t('price.unavailable') : '\u2014') + '</span>';
    }
    if ((p.type === 'tier' || p.type === 'ladder') && p.tiers && p.tiers[0]) {
      return '<span class="rail-price">' + window.money(p.tiers[0][2]) + '</span>';
    }
    if (p.type === 'graduated' && p.first_price > 0) {
      return '<span class="rail-price">' + window.money(p.first_price) + '</span>';
    }
    if (p.type === 'contact') return '<span class="rail-price">' + t('product.quote') + '</span>';
    return '<span class="rail-price">' + window.money(p.price) + '</span>';
  }
  function minLine(p) {
    var n = p && p.min != null ? Number(p.min) : 1;
    if (!(n > 1)) return '';
    return '<span class="rail-min">' + t('product.minQty').replace('{n}', window.num(n)) + '</span>';
  }

  function card(p) {
    var name = t('p.' + p.id + '.name');
    return '<a class="rail-card" href="/product/' + p.id + '/">' +
      '<span class="rail-thumb"><img src="' + p.img + '" alt="' + name + '" loading="lazy"></span>' +
      '<span class="rail-body">' +
        '<span class="rail-name">' + name + '</span>' +
        '<span class="rail-desc">' + t('p.' + p.id + '.desc') + '</span>' +
        '<span class="rail-foot">' + priceLine(p) + minLine(p) + '</span>' +
      '</span></a>';
  }

  function render() {
    var self = currentId();
    var list = (window.HEXA_CATALOG || []).filter(function (p) {
      return p && p.id && !p.variant_of && !p.hidden && p.id !== self;
    });
    rail.innerHTML = list.map(card).join('');
    /* A photo that fails to load falls back to the neutral placeholder instead of
       a broken image icon, the same as the shop grid. */
    rail.querySelectorAll('img').forEach(function (img) {
      img.addEventListener('error', function onErr() {
        img.removeEventListener('error', onErr);
        if (window.HEXA_CATALOG_PLACEHOLDER) img.src = window.HEXA_CATALOG_PLACEHOLDER;
      });
    });
    paintArrows();
  }

  /* Arrows are for a mouse. A phone swipes, so they are hidden at phone width. */
  function step() {
    var first = rail.querySelector('.rail-card');
    return first ? first.getBoundingClientRect().width + 14 : 240;
  }
  function atStart() { return Math.abs(rail.scrollLeft) <= 2; }
  function atEnd() { return Math.abs(rail.scrollLeft) >= rail.scrollWidth - rail.clientWidth - 2; }
  function paintArrows() {
    if (!prevBtn || !nextBtn) return;
    var fits = rail.scrollWidth <= rail.clientWidth + 2;
    prevBtn.disabled = fits || atStart();
    nextBtn.disabled = fits || atEnd();
  }
  function scrollByCard(dir) {
    var rtl = document.documentElement.getAttribute('dir') === 'rtl';
    rail.scrollBy({ left: dir * step() * (rtl ? -1 : 1), behavior: 'smooth' });
  }
  if (prevBtn) prevBtn.addEventListener('click', function () { scrollByCard(-1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { scrollByCard(1); });
  rail.addEventListener('scroll', paintArrows, { passive: true });
  window.addEventListener('resize', paintArrows);

  /* The catalogue lands after the page has painted, and the language switch
     repaints the names, so both events rebuild the rail. */
  document.addEventListener('hexa:ready', render);
  document.addEventListener('hexa:catalog', render);
  document.addEventListener('hexa:lang', render);
  render();
})();
