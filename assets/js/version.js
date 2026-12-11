/* Page build version, read from this file's own ?v= build query.
   The build bumps ?v= on every script tag, so there is no second copy of the
   version string to keep in sync. */
(function () {
  var s = document.currentScript;
  var m = s && s.src ? /[?&]v=([^&#]+)/.exec(s.src) : null;
  window.HEXA_PAGE_VERSION = m ? decodeURIComponent(m[1]) : '';
})();

/* Clean addresses. Every page is served from a .html file, but the address the
   visitor sees and shares carries no extension: /returns, /product?id=..., and
   the bare domain for the home page. A .html address that is typed, bookmarked or
   reached from an old link is rewritten in place, so it never stays in the bar and
   the page is the same one. The host serves both spellings, so nothing 404s while
   the rewrite runs. Runs from the head, before anything paints. */
(function () {
  var p = location.pathname;
  if (!/\.html?$/i.test(p)) return;
  var clean = p.replace(/\/index\.html$/i, '/').replace(/\.html$/i, '');
  if (clean === p) return;
  try { history.replaceState(history.state, '', clean + location.search + location.hash); } catch (e) {}
})();
