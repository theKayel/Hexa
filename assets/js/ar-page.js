/* The Arabic pages are written in Arabic, so the site chrome has to be Arabic
   too. This runs after i18n.js and before ui.js builds the header and the
   footer, so the same header, footer and theme every other page has come up in
   Arabic on these pages. */
(function () {
  try {
    localStorage.setItem('hexa_lang', 'ar');
    if (window.I18N) window.I18N.current = 'ar';
  } catch (e) {}
})();
