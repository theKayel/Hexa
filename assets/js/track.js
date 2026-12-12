/* Two numbers, counted on the server: that a page was opened, and that somebody
   tapped the order button on a product.

   The visitor id is a random string this browser keeps for itself. No cookie
   from another site, no IP, no device details, nothing that says who the person
   is; the server only ever learns "this same browser came back".

   Nothing here blocks the page: the beacon is fire-and-forget and its failure is
   silent, so a blocked request or an offline phone changes nothing for the
   customer. */
(function () {
  var KEY = 'hexa_vid';

  function apiBase() {
    var b = (window.HEXA_CONFIG && window.HEXA_CONFIG.apiBase) || '';
    return String(b).replace(/\/+$/, '');
  }

  function visitorId() {
    try {
      var v = localStorage.getItem(KEY);
      if (!v) {
        v = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(KEY, v);
      }
      return v;
    } catch (e) {
      /* Private mode with storage off: the visit still counts, it just cannot be
         recognised as the same person twice. */
      return 'anon' + Math.random().toString(36).slice(2, 10);
    }
  }

  function send(body) {
    try {
      var url = apiBase() + '/api/track';
      var data = JSON.stringify(body);
      if (navigator.sendBeacon) {
        /* text/plain keeps the beacon a simple request: a JSON type makes the
           browser preflight it, and a preflighted beacon is dropped. */
        var blob = new Blob([data], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon(url, blob)) return;
      }
      fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: data,
        keepalive: true,
        mode: 'cors',
        cache: 'no-store'
      }).catch(function () {});
    } catch (e) { /* counting never breaks the page */ }
  }

  function pageOpen() {
    var path = location.pathname.replace(/\/+$/, '') || '/';
    send({ vid: visitorId(), event: 'open', path: path });
  }

  /* The order button is drawn by the product page, so the click is caught here
     at the document, after the page has rendered it. */
  function watchOrderButton() {
    document.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('#orderBtn') : null;
      if (!el) return;
      var pid = new URLSearchParams(location.search).get('id') || '';
      if (!pid) return;
      send({ vid: visitorId(), event: 'click', product_id: pid });
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { pageOpen(); watchOrderButton(); });
  } else {
    pageOpen(); watchOrderButton();
  }
})();
