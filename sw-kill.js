/* Kill switch: unregisters the HexaGO service worker and clears its caches.
   Load this from any page (or set swEnabled:false in config.js) to roll back. */
(function () {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.getRegistrations().then(function (list) {
    list.forEach(function (r) {
      r.active && r.active.postMessage('kill');
      r.unregister();
    });
  }).catch(function () {});
  if (window.caches && caches.keys) {
    caches.keys().then(function (keys) { keys.forEach(function (k) { caches.delete(k); }); }).catch(function () {});
  }
})();
