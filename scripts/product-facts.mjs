/* Keeps the numbers a product page prints without JavaScript in step with the
   catalogue, so a price or a minimum changed in the panel cannot leave the page
   contradicting itself.

   The product page is static HTML: the browser fills it from the API, but a
   crawler that does not run scripts, or anyone with scripts off, reads what is
   in the file. Those numbers are what this script rewrites, taking them from the
   same /api/products the page uses:

     - the Product offer's price and eligibleQuantity.minValue in the JSON-LD
     - the "Minimum order" row of the Specifications table
     - any "Sold from N pieces" line in the description, the og/twitter tags and
       the JSON-LD description

   Nothing else in the page is touched.

   Run it after changing a price or a minimum in the panel:
       node scripts/product-facts.mjs           (writes)
       node scripts/product-facts.mjs --dry-run (prints what would change)
*/
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const DRY = process.argv.includes('--dry-run');

async function apiBase(){
  const config = await readFile(path.join(ROOT, 'assets/js/config.js'), 'utf8');
  const m = /apiBase:\s*'([^']+)'/.exec(config);
  if (!m) throw new Error('no apiBase in assets/js/config.js');
  return m[1].replace(/\/$/, '');
}

/* The price the page prints as its "from" price, and the minimum it sells from:
   a fixed product carries both on its own; a tier or ladder product starts at
   its first band; a graduated one at its first block. */
function facts(p){
  const tiers = Array.isArray(p.tiers) ? p.tiers : [];
  if (p.type === 'contact') return null;
  if (p.type === 'tier' || p.type === 'ladder'){
    if (!tiers.length) return null;
    return { price: tiers[0][2], min: p.min_qty != null ? Number(p.min_qty) : tiers[0][0] };
  }
  if (p.type === 'graduated'){
    if (!(p.first_price > 0) || !(p.first_qty > 0)) return null;
    return { price: p.first_price, min: p.min_qty != null ? Number(p.min_qty) : p.first_qty };
  }
  if (p.price == null) return null;
  return { price: Number(p.price), min: p.min_qty != null ? Number(p.min_qty) : 1 };
}

function rewrite(html, f){
  const changes = [];
  let out = html;

  /* The structured data is JSON, so it is parsed rather than pattern-matched. */
  out = out.replace(/(<script type="application\/ld\+json" id="hexaLd">)([\s\S]*?)(<\/script>)/,
    (whole, open, body, close) => {
      let data;
      try { data = JSON.parse(body); } catch (e) { return whole; }
      const prod = (data['@graph'] || []).find(x => x && x['@type'] === 'Product');
      if (!prod || !prod.offers) return whole;
      const next = String(f.price);
      if (prod.offers.price !== next){
        changes.push('offer price ' + prod.offers.price + ' -> ' + next);
        prod.offers.price = next;
      }
      const q = prod.offers.eligibleQuantity || (prod.offers.eligibleQuantity = {
        '@type': 'QuantitativeValue', unitText: 'piece'
      });
      if (Number(q.minValue) !== f.min){
        changes.push('offer minValue ' + q.minValue + ' -> ' + f.min);
        q.minValue = f.min;
      }
      return open + JSON.stringify(data) + close;
    });

  /* The specs table: the number changes, the unit word the page chose stays. */
  out = out.replace(/(Minimum order<\/th><td>)(\d+)/, (whole, head, n) => {
    if (Number(n) === f.min) return whole;
    changes.push('Minimum order ' + n + ' -> ' + f.min);
    return head + f.min;
  });

  /* "Sold from 30 pieces" wherever the page says it. */
  out = out.replace(/Sold from (\d+) pieces/g, (whole, n) => {
    if (Number(n) === f.min) return whole;
    if (!changes.includes('Sold from ' + n + ' -> ' + f.min)) changes.push('Sold from ' + n + ' -> ' + f.min);
    return 'Sold from ' + f.min + ' pieces';
  });

  return { html: out, changes };
}

const base = await apiBase();
const res = await fetch(base + '/api/products');
if (!res.ok) throw new Error('catalogue ' + res.status);
const { products } = await res.json();
const byId = new Map(products.map(p => [p.id, p]));

const dirs = (await readdir(path.join(ROOT, 'product'), { withFileTypes: true }))
  .filter(d => d.isDirectory()).map(d => d.name).sort();

let touched = 0;
for (const id of dirs){
  const p = byId.get(id);
  const file = path.join(ROOT, 'product', id, 'index.html');
  if (!p){ console.log(id + ': no product in the catalogue, left alone'); continue; }
  const f = facts(p);
  if (!f){ console.log(id + ': no single price to print, left alone'); continue; }
  const html = await readFile(file, 'utf8');
  const { html: next, changes } = rewrite(html, f);
  if (!changes.length){ console.log(id + ': already right (price ' + f.price + ', minimum ' + f.min + ')'); continue; }
  console.log(id + ': ' + changes.join('; '));
  if (!DRY) await writeFile(file, next);
  touched++;
}
console.log((DRY ? 'would update ' : 'updated ') + touched + ' page(s)');
