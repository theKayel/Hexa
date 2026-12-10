/* Page build version, read from this file's own ?v= build query.
   The build bumps ?v= on every script tag, so there is no second copy of the
   version string to keep in sync. */
(function () {
  var s = document.currentScript;
  var m = s && s.src ? /[?&]v=([^&#]+)/.exec(s.src) : null;
  window.HEXA_PAGE_VERSION = m ? decodeURIComponent(m[1]) : '';
})();
