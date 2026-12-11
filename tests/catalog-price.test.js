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

const CARD_BANDS = [[1,2,199],[3,4,169],[5,9,149],[10,19,135],[20,99,129]];
const CUSTOM_BANDS = [[1,2,299],[3,4,254],[5,9,224],[10,19,203],[20,99,194]];
const MEDAL_BANDS = [[1,2,250],[3,4,213],[5,9,188],[10,19,170],[20,9999,163]];

/* The shop as the worker now sends it. */
function shelf(over){
  const rows = [
    { id:'hexa-card', name:'Hexa Card', type:'tier', price:199, min_qty:1, max_qty:99, tiers:CARD_BANDS, photo_version:1 },
    { id:'hexa-card-custom', name:'Hexa Card (Custom)', type:'tier', price:299, min_qty:1, max_qty:99, tiers:CUSTOM_BANDS,
      variant_of:'hexa-card', requires_image:true, photo_version:1 },
    { id:'nfc-medal', name:'Hexa Medal', type:'tier', price:250, min_qty:1, max_qty:9999, tiers:MEDAL_BANDS, photo_version:1 },
    { id:'hexa-duo', name:'Hexa Package', type:'fixed', price:400, photo_version:1 },
    { id:'hexa-duo-custom', name:'Hexa Package (Custom)', type:'fixed', price:480, variant_of:'hexa-duo', requires_image:true, photo_version:1 },
    { id:'white-nfc', name:'White NFC', type:'graduated', price:30, min_qty:30, max_qty:9999,
      first_qty:30, first_price:30, extra_price:20 },
    { id:'nfc-sticker-clear', name:'NFC Sticker (Clear)', type:'fixed', price:40, min_qty:30, max_qty:9999 },
    { id:'nfc-sticker-metal', name:'NFC Sticker (Anti-metal)', type:'fixed', price:60, min_qty:30, max_qty:9999 }
  ];
  if (over) over(rows);
  return rows;
}

(async function(){
  let w = boot(shelf());
  await settle();

  /* 1. The card's ladder comes from the API, band for band. */
  const card = w.HEXA_CATALOG.filter(p => p.id === 'hexa-card')[0];
  check('ladder bands come from the API', JSON.stringify(card.tiers), JSON.stringify(CARD_BANDS));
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
  check('the card stops at 99 a single order', w.HEXA_priceFor('hexa-card', 100).qty, 99);

  /* 2. The custom variant is the same ladder on 299, and it needs an image. */
  const custom = w.HEXA_CATALOG.filter(p => p.id === 'hexa-card-custom')[0];
  check('the custom variant belongs to the card', custom.variant_of, 'hexa-card');
  check('the custom variant needs an image', custom.requires_image, true);
  check('3 custom cards cost 254 each', w.HEXA_priceFor('hexa-card-custom', 3).total, 762);
  check('20 custom cards total 3880', w.HEXA_priceFor('hexa-card-custom', 20).total, 3880);
  check('the card page lists its variant', w.HEXA_variantsOf('hexa-card').map(v => v.id).join(','), 'hexa-card-custom');
  check('a variant is not a card of its own in the grid', w.HEXA_CATALOG.filter(p => !p.variant_of).length, 6);

  /* 3. The medal ladder. */
  check('2 medals total 500', w.HEXA_priceFor('nfc-medal', 2).total, 500);
  check('10 medals cost 170 each', w.HEXA_priceFor('nfc-medal', 10).unit, 170);
  check('20 medals total 3260', w.HEXA_priceFor('nfc-medal', 20).total, 3260);
  check('100 medals total 16300', w.HEXA_priceFor('nfc-medal', 100).total, 16300);

  /* 4. The package: 400 with the Hexa card, 480 with the custom one. */
  check('the package is 400', w.HEXA_priceFor('hexa-duo', 1).total, 400);
  check('the custom package is 480', w.HEXA_priceFor('hexa-duo-custom', 1).total, 480);
  check('the custom package needs an image', w.HEXA_CATALOG.filter(p => p.id === 'hexa-duo-custom')[0].requires_image, true);

  /* 5. White NFC: 30 at 30, then 20 each. */
  check('30 white cards total 900', w.HEXA_priceFor('white-nfc', 30).total, 900);
  check('31 white cards total 920', w.HEXA_priceFor('white-nfc', 31).total, 920);
  check('50 white cards total 1300', w.HEXA_priceFor('white-nfc', 50).total, 1300);
  check('80 white cards total 1900', w.HEXA_priceFor('white-nfc', 80).total, 1900);
  check('100 white cards total 2300', w.HEXA_priceFor('white-nfc', 100).total, 2300);
  check('29 white cards clamp up to 30', w.HEXA_priceFor('white-nfc', 29).qty, 30);
  check('the block is on the entry', JSON.stringify(w.HEXA_CATALOG.filter(p => p.id === 'white-nfc')[0].graduated),
    JSON.stringify({ first_qty:30, first_price:30, extra_price:20 }));

  /* 6. The stickers start at 30. */
  check('30 clear stickers total 1200', w.HEXA_priceFor('nfc-sticker-clear', 30).total, 1200);
  check('30 anti-metal stickers total 1800', w.HEXA_priceFor('nfc-sticker-metal', 30).total, 1800);
  check('29 stickers clamp up to 30', w.HEXA_priceFor('nfc-sticker-metal', 29).total, 1800);

  /* 7. The one he cares about: nothing may cost the same as, or less than, the
     quantity below it, on every product on the shelf. */
  const walk = [
    ['hexa-card', 1, 99],
    ['hexa-card-custom', 1, 99],
    ['nfc-medal', 1, 100],
    ['hexa-duo', 1, 99],
    ['hexa-duo-custom', 1, 99],
    ['white-nfc', 30, 200],
    ['nfc-sticker-clear', 30, 200],
    ['nfc-sticker-metal', 30, 200]
  ];
  walk.forEach(function(row){
    let prev = 0; const dips = [];
    for (let q = row[1]; q <= row[2]; q++){
      const t = w.HEXA_priceFor(row[0], q).total;
      if (!(t > prev)) dips.push(q);
      prev = t;
    }
    check('no quantity on ' + row[0] + ' (' + row[1] + '-' + row[2] + ') costs the same or less', dips.length, 0);
  });

  /* 8. A product the API does not describe has no price. */
  w = boot(shelf(rows => { rows[0].tiers = []; }));
  await settle();
  check('no bands means no price', w.HEXA_priceFor('hexa-card', 3).unavailable, true);

  /* 9. One zero band voids the ladder: it must not read as a free card. */
  w = boot(shelf(rows => { rows[0].tiers = [[1,2,199],[3,4,0],[5,9,149],[10,19,135],[20,99,129]]; }));
  await settle();
  check('a zero band voids the ladder', w.HEXA_priceFor('hexa-card', 3).unavailable, true);

  /* 10. A graduated product with no block is not orderable. */
  w = boot(shelf(rows => { rows[5].first_price = 0; }));
  await settle();
  check('no block means no price', w.HEXA_priceFor('white-nfc', 30).unavailable, true);

  /* 11. A product the API does not return at all has no price either. */
  w = boot(shelf(rows => { rows.splice(3, 2); }));
  await settle();
  check('a product missing from the API has no price', w.HEXA_priceFor('hexa-duo', 1).unavailable, true);

  /* 12. A failed request changes nothing: every price is unavailable and the
     bundled picture stays. */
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
  check('a failed catalog has no bulk price', ctx.window.HEXA_priceFor('white-nfc', 30).unavailable, true);
  check('a failed catalog still has the local image', ctx.window.HEXA_CATALOG.filter(p => p.id === 'hexa-card')[0].img, 'assets/img/hexa-card.jpg');

  /* 13. A product that exists only in the API and prices by bands is sellable. */
  w = boot([{ id: 'hexa-stand', name: 'Hexa Stand', price: 250, type: 'tier',
              tiers: [[1,4,250],[5,9,220]], photo_version: 0 }]);
  await settle();
  const stand = w.HEXA_CATALOG.filter(p => p.id === 'hexa-stand')[0];
  check('an API-only tier product is a tier', stand && stand.type, 'tier');
  check('an API-only tier product keeps its bands', JSON.stringify(stand && stand.tiers), JSON.stringify([[1,4,250],[5,9,220]]));
  check('an API-only tier product prices by band', w.HEXA_priceFor('hexa-stand', 6).total, 1320);

  /* 14. An API-only graduated product prices by its block. */
  w = boot([{ id: 'hexa-bulk', name: 'Hexa Bulk', type: 'graduated', price: 50, min_qty: 10, max_qty: 9999,
              first_qty: 10, first_price: 50, extra_price: 40, photo_version: 0 }]);
  await settle();
  check('an API-only graduated product prices by block', w.HEXA_priceFor('hexa-bulk', 15).total, 700);

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(failed.length ? 1 : 0);
})();
