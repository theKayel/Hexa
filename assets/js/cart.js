/* The cart.
   A cart is a list of {id, qty} in localStorage; every number on screen is read
   back from the API through HEXA_priceFor, so the cart can never show a total the
   order will not charge. The order the cart becomes carries one line per product,
   priced from the same rows. */
(function(){
  const KEY = 'hexa_cart';

  function read(){
    try {
      const a = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(a)) return [];
      return a.filter(x => x && typeof x.id === 'string' && Number(x.qty) > 0)
        .map(x => ({ id: x.id, qty: parseInt(x.qty, 10) }));
    } catch (e) { return []; }
  }

  function write(lines){
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) {}
    paint();
    document.dispatchEvent(new CustomEvent('hexa:cart'));
  }

  function entry(id){
    return (window.HEXA_CATALOG || []).find(x => x.id === id) || null;
  }

  /* A variant is sold on its product's page, so it goes in as its own line: the
     card at 199 and the custom card at 299 are different products to print. */
  function add(id, qty){
    const p = entry(id);
    if (!p || p.hidden) return false;
    let n = parseInt(qty, 10) || 1;
    const lo = p.min != null ? Number(p.min) : 1;
    const hi = p.max != null ? Number(p.max) : 99;
    n = Math.min(Math.max(n, lo), hi);
    const lines = read();
    const i = lines.findIndex(l => l.id === id);
    if (i >= 0) lines[i].qty = Math.min(lines[i].qty + n, hi);
    else lines.push({ id: id, qty: n });
    write(lines);
    return true;
  }

  function set(id, qty){
    const p = entry(id);
    const lines = read();
    const i = lines.findIndex(l => l.id === id);
    if (i < 0) return;
    const lo = p && p.min != null ? Number(p.min) : 1;
    const hi = p && p.max != null ? Number(p.max) : 99;
    const n = Math.min(Math.max(parseInt(qty, 10) || lo, lo), hi);
    lines[i].qty = n;
    write(lines);
  }

  function remove(id){
    write(read().filter(l => l.id !== id));
  }

  function clear(){ write([]); }

  function count(){
    /* A product switched off in the panel is not in the cart, so it is not in
       the badge either. */
    return read().reduce((n, l) => {
      const p = entry(l.id);
      return (p && p.hidden) ? n : n + l.qty;
    }, 0);
  }

  /* Every line priced, and the total is the sum. A line whose product has no
     price yet makes the whole cart unpriceable rather than half-quoting it. */
  function priced(){
    const lines = read();
    const out = [];
    let total = 0;
    let ok = true;
    lines.forEach(l => {
      const p = entry(l.id);
      /* Switched off in the panel while it sat in the cart: it is no longer
         something that can be bought, so it is not priced and not counted. */
      if (p && p.hidden) return;
      const c = p ? window.HEXA_priceFor(l.id, l.qty) : null;
      const known = !!(p && window.HEXA_PRICES_KNOWN && p.priceKnown === true && c && !c.unavailable && !c.contact);
      if (!known) ok = false;
      const line = { id: l.id, qty: l.qty, entry: p, calc: c, known: known, name: p ? (p.name || l.id) : l.id };
      if (known) total += c.total;
      out.push(line);
    });
    return { lines: out, total: total, ok: ok && out.length > 0 };
  }

  /* The badge in the header. Hidden at zero, so an empty cart says nothing. */
  function paint(){
    const n = count();
    const el = document.getElementById('cartCount');
    if (el){
      el.textContent = String(n);
      el.hidden = n === 0;
    }
    const btn = document.getElementById('cartBtn');
    if (btn) btn.setAttribute('aria-label', (window.t ? window.t('cart.title') : 'Cart') + ' (' + n + ')');
  }

  /* ---------- the logo a custom line is printed from ----------
     Kept per product id, so a cart holding two custom products keeps both, and
     the checkout can attach the right image to the right line. */
  const LOGO_KEY = id => 'hexa_logo_' + id;
  window.HEXA_logoFor = function(id){
    try {
      const raw = sessionStorage.getItem(LOGO_KEY(id));
      if (!raw) return null;
      const o = JSON.parse(raw);
      return (o && o.data) ? o : null;
    } catch (e) { return null; }
  };
  window.HEXA_setLogo = function(id, data, name){
    try { sessionStorage.setItem(LOGO_KEY(id), JSON.stringify({ data: data, name: name || 'logo.jpg' })); } catch (e) {}
  };
  window.HEXA_clearLogo = function(id){
    try { sessionStorage.removeItem(LOGO_KEY(id)); } catch (e) {}
  };

  window.HEXA_CART = {
    lines: read, add: add, set: set, remove: remove, clear: clear,
    count: count, priced: priced, paint: paint
  };

  document.addEventListener('DOMContentLoaded', paint);
  window.addEventListener('load', paint);
  document.addEventListener('hexa:ready', paint);
  document.addEventListener('hexa:catalog', paint);
})();
