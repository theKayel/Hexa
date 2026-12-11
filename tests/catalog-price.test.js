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
  w = boot([{ id: 'hexa-custom', price: 219, type: 'fixed' }]);
  await settle();
  check('fixed price applied', w.HEXA_priceFor('hexa-custom', 1).total, 219);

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

  /* 6. The card's ladder: every band is a price the API sent, and the page uses it. */
  const LADDER = [[1,2,199],[3,4,169],[5,9,149],[10,19,135],[20,0,129]];
  w = boot([{ id: 'hexa-card', name: 'Hexa Card', price: 199, type: 'tier', tiers: LADDER }]);
  await settle();
  const card = w.HEXA_CATALOG.filter(p => p.id === 'hexa-card')[0];
  check('ladder bands come from the API', JSON.stringify(card.tiers), JSON.stringify(LADDER));
  const ladder = [[1,199,199],[2,199,398],[3,169,507],[4,169,676],[5,149,745],[9,149,1341],
                  [10,135,1350],[19,135,2565],[20,129,2580],[50,129,6450],[99,129,12771]];
  ladder.forEach(function(row){
    const c = w.HEXA_priceFor('hexa-card', row[0]);
    check(row[0] + ' cards cost ' + row[1] + ' each', c.unit, row[1]);
    check(row[0] + ' cards total ' + row[2], c.total, row[2]);
  });
  check('1 card shows no discount', w.HEXA_priceFor('hexa-card', 1).off, 0);
  check('5 cards show a 25% discount', Math.round(w.HEXA_priceFor('hexa-card', 5).off * 100), 25);
  check('20 cards show a 35% discount', Math.round(w.HEXA_priceFor('hexa-card', 20).off * 100), 35);
  /* The one he cares about: no quantity may cost the same as, or less than, one below it. */
  let prevTotal = 0; const dips = [];
  for (let q = 1; q <= 100; q++){
    const t = w.HEXA_priceFor('hexa-card', q).total;
    if (t <= prevTotal) dips.push(q);
    prevTotal = t;
  }
  check('no quantity 1-100 dips below the one before it', dips.length, 0);

  /* 7. A ladder the API does not describe is not orderable. */
  w = boot([{ id: 'hexa-card', name: 'Hexa Card', price: 199, type: 'tier' }]);
  await settle();
  check('no bands means no price', w.HEXA_priceFor('hexa-card', 3).unavailable, true);

  /* 8. One zero band voids the ladder: it must not read as a free card. */
  w = boot([{ id: 'hexa-card', price: 199, type: 'tier', tiers: [[1,2,199],[3,4,0],[5,9,149],[10,19,135],[20,0,129]] }]);
  await settle();
  check('a zero band voids the ladder', w.HEXA_priceFor('hexa-card', 3).unavailable, true);

  /* 9. A tier product with more than one band: the shop takes the whole ladder
     from the API, so a bands edit in the panel is what customers see. */
  const PACKBANDS = [[1,4,250],[5,9,220],[10,49,200]];
  w = boot([{ id: 'hexa-pack', name: 'HEXA Pack', price: 250, type: 'tier', tiers: PACKBANDS }]);
  await settle();
  const pack3 = w.HEXA_CATALOG.filter(p => p.id === 'hexa-pack')[0];
  check('a tier product takes the API bands', JSON.stringify(pack3.tiers), JSON.stringify(PACKBANDS));
  check('its min is the first band', pack3.min, 1);
  check('its max is the last band', pack3.max, 49);
  check('six cards cost 220 each', w.HEXA_priceFor('hexa-pack', 6).total, 1320);
  check('twelve cards cost 200 each', w.HEXA_priceFor('hexa-pack', 12).total, 2400);

  /* 10. A product that exists only in the API and prices by bands is sellable. */
  w = boot([{ id: 'hexa-stand', name: 'Hexa Stand', price: 250, type: 'tier',
              tiers: [[1,4,250],[5,9,220]], photo_version: 0 }]);
  await settle();
  const stand = w.HEXA_CATALOG.filter(p => p.id === 'hexa-stand')[0];
  check('an API-only tier product is a tier', stand && stand.type, 'tier');
  check('an API-only tier product keeps its bands', JSON.stringify(stand && stand.tiers), JSON.stringify([[1,4,250],[5,9,220]]));
  check('an API-only tier product prices by band', w.HEXA_priceFor('hexa-stand', 6).total, 1320);

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(failed.length ? 1 : 0);
})();
