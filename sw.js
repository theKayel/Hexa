/* HexaGO service worker: network-first for HTML and version.json, cache only when offline.
   Assets carry their own ?v= build query, so they are never rewritten here.

   Order URLs carry the access code that opens the order. Those URLs are never written
   to the cache and never served from it. Only a bare navigation URL (no query string)
   is stored, and only that exact URL is looked up again, so a cached shell for one
   order can never answer a request for a different order. */
const CACHE = 'hexa-html-v3';
const PRECACHE = ['/offline.html'];

/* A client page code is eight characters of the Crockford alphabet. */
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{8}$/i;

function segments(url){
  return String(url.pathname || '').split('/').filter(Boolean);
}

/* Any navigation under a client page code, with or without a slug or a token. */
function isClientPage(url){
  const segs = segments(url);
  return segs.length > 0 && CODE_RE.test(segs[0]);
}

/* The order pages and the panel put the code that opens them in the query string,
   and a client page's access link puts a token in the third path segment. */
function carriesAccessCode(url){
  const p = url.searchParams;
  if (url.search && (p.has('token') || p.has('ptoken') || p.has('ref'))) return true;
  const segs = segments(url);
  return segs.length >= 3 && CODE_RE.test(segs[0]);
}

/* A response that says no-store is never written to the cache. */
function saysNoStore(res){
  const cc = (res && res.headers && res.headers.get('cache-control')) || '';
  return /no-store/i.test(cc);
}

async function offlineShell(){
  const off = await caches.match('/offline.html');
  return off || Response.error();
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE).catch(() => {})));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Drops the previous cache name, including any order URL cached before this rule.
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isNavigation = req.mode === 'navigate';
  const isVersion = url.pathname === '/version.json';

  if (!isNavigation && !isVersion) return;

  // A client page, or a URL with an access code, never touches the cache.
  if (isClientPage(url) || carriesAccessCode(url)) {
    if (!isNavigation) return;
    event.respondWith(fetch(req, { cache: 'no-store' }).catch(offlineShell));
    return;
  }

  // Only a navigation with no query string is stored, and matched exactly.
  const cacheable = isNavigation && !url.search;

  event.respondWith((async () => {
    try {
      const fresh = await fetch(req, { cache: 'no-store' });
      if (fresh && fresh.ok && cacheable && !saysNoStore(fresh)) {
        const copy = fresh.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return fresh;
    } catch (err) {
      if (cacheable) {
        const hit = await caches.match(req);
        if (hit) return hit;
      }
      if (isNavigation) return offlineShell();
      throw err;
    }
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'kill') {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
    })());
  }
});
