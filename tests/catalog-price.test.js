/* Price tests for assets/js/catalog.js. No dependencies: `node tests/catalog-price.test.js`.
   The shop charges from window.HEXA_priceFor, so that is what these check. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'catalog.js'), 'utf8');

/* Load catalog.js in a browser-shaped sandbox whose /api/products returns `products`. */
function boot(products){
  const ctx = vm.createContext({
    window: {
      HEXA_CONFIG: { apiBase: 'https://api.test' },
      I18N: { en: {}, ar: {}, current: 'en' }
    },
    document: { addEventListener: function(){}, dispatchEvent: function(){} },
    fetch: function(){
      return Promise.resolve({ ok: true, json: function(){ return Promise.resolve({ products: products }); } });
    },
    CustomEvent: function(){},
    AbortController: function(){ this.signal = undefined; },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    console: console
  });
  /* In a browser these live on window too; the script checks window.fetch. */
  ctx.window.fetch = ctx.fetch;
  ctx.window.AbortController = ctx.AbortController;
  vm.runInContext(SRC, ctx);
  return ctx.window;
}

const settle = () => new Promise(r => setTimeout(r, 10));

const results = [];
function check(name, actual, expected){
  const ok = actual === expected;
  results.push({ name, ok, actual, expected });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + '  got ' + JSON.stringify(actual) + ', expected ' + JSON.stringify(expected));
}

(async function(){
  /* 1. A price edited in the panel moves the band: six cards at 200 is 1200. */
  let w = boot([{ id: 'hexa-pack', name: 'HEXA Pack', price: 200, type: 'tier' }]);
  await settle();
  const pack = w.HEXA_CATALOG.filter(p => p.id === 'hexa-pack')[0];
  check('tier band takes the API price', pack.tiers[0][2], 200);
  check('tier min stays local', pack.min, 5);
  check('tier max stays local', pack.max, 9);
  check('six cards at 200 charge 1200', w.HEXA_priceFor('hexa-pack', 6).total, 1200);
  /* The pack band tops out at nine, so ten clamps to nine rather than leaving the band. */
  check('nine cards at 200 charge 1800', w.HEXA_priceFor('hexa-pack', 9).total, 1800);
  check('ten cards clamp to the top of the band', w.HEXA_priceFor('hexa-pack', 10).total, 1800);

  /* 2. A missing price leaves the local 180 alone: six cards is still 1080. */
  w = boot([{ id: 'hexa-pack', name: 'HEXA Pack', price: null, type: 'tier' }]);
  await settle();
  const pack2 = w.HEXA_CATALOG.filter(p => p.id === 'hexa-pack')[0];
  check('a missing price leaves the local band untouched', pack2.tiers[0][2], 180);
  check('a missing price is not orderable', w.HEXA_priceFor('hexa-pack', 6).unavailable, true);

  /* 3. A zero is not a price: the product is not orderable. */
  w = boot([{ id: 'hexa-pack', price: 0, type: 'tier' }]);
  await settle();
  check('zero price is not a price', w.HEXA_priceFor('hexa-pack', 6).unavailable, true);

  /* 3b. A product the API does not return has no price either. */
  w = boot([{ id: 'hexa-card', price: 219, type: 'fixed' }]);
  await settle();
  check('a product missing from the API has no price', w.HEXA_priceFor('hexa-duo', 1).unavailable, true);

  /* 4. A fixed product still takes its price, and its type stays local. */
  w = boot([{ id: 'hexa-card', price: 219, type: 'fixed' }]);
  await settle();
  check('fixed price applied', w.HEXA_priceFor('hexa-card', 1).total, 219);

  /* 5. A failed request changes nothing at all. */
  const ctx = vm.createContext({
    window: { HEXA_CONFIG: { apiBase: 'https://api.test' }, I18N: { en: {}, ar: {}, current: 'en' } },
    document: { addEventListener: function(){}, dispatchEvent: function(){} },
    fetch: function(){ return Promise.resolve({ ok: false, status: 500, json: function(){ return Promise.resolve({}); } }); },
    CustomEvent: function(){},
    AbortController: function(){ this.signal = undefined; },
    setTimeout: setTimeout, clearTimeout: clearTimeout, console: console
  });
  ctx.window.fetch = ctx.fetch;
  vm.runInContext(SRC, ctx);
  await settle();
  check('a failed catalog has no price', ctx.window.HEXA_priceFor('hexa-card', 1).unavailable, true);
  check('a failed catalog has no pack price', ctx.window.HEXA_priceFor('hexa-pack', 6).unavailable, true);
  check('a failed catalog still has the local image', ctx.window.HEXA_CATALOG.filter(p => p.id === 'hexa-card')[0].img, 'assets/img/hexa-card.jpg');

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(failed.length ? 1 : 0);
})();
