/* The Arabic shop cards carry the same price the English cards carry, drawn the
   same way: the number comes from the API through catalog.js, and it is written
   with window.money, so the Arabic page, the English page and the checkout can
   never disagree. Nothing is typed into the markup, so a price changed in the
   panel shows here on the next load. */
(function () {
  /* The same rule page-index.js uses for the English card, kept in step with it:
     a banded product shows its first band, a graduated one its first block, a
     fixed one its price. No price from the API means no price to show. */
  function priceOf(p) {
    if (!p) return '';
    if (p.type === 'contact') return window.t('product.quote');
    if (p.priceKnown !== true) return window.HEXA_PRICES_KNOWN ? window.t('price.unavailable') : '';
    if ((p.type === 'tier' || p.type === 'ladder') && p.tiers && p.tiers[0])
      return window.money(p.tiers[0][2]);
    if (p.type === 'graduated' && p.first_price > 0) return window.money(p.first_price);
    if (typeof p.price === 'number' && p.price > 0) return window.money(p.price);
    return window.HEXA_PRICES_KNOWN ? window.t('price.unavailable') : '';
  }

  function paint() {
    document.querySelectorAll('[data-ar-price]').forEach(function (el) {
      var id = el.getAttribute('data-ar-price');
      var p = window.HEXA_entry ? window.HEXA_entry(id) : null;
      var text = priceOf(p);
      el.textContent = text;
      /* An empty price would leave a gap in the row before the API answers. */
      el.hidden = !text;
    });
  }

  document.addEventListener('hexa:ready', paint);
  document.addEventListener('hexa:lang', paint);
  /* catalog.js paints the live list after the page has painted; repaint then. */
  document.addEventListener('hexa:catalog', paint);
})();
