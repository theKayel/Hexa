/* Shared helpers: catalog, validation, crypto, PDF, audit. */

export const CATALOG = {
  'hexa-card':       { name: 'Hexa Card',             type: 'fixed', price: 199 },
  'hexa-custom':     { name: 'Hexa Custom',           type: 'fixed', price: 299 },
  'hexa-trio':       { name: 'Hexa Trio',             type: 'fixed', price: 750 },
  'hexa-pack':       { name: 'Hexa Pack',             type: 'tier',  min: 5,  max: 9,  tiers: [[5, 9, 180]] },
  'hexa-business':   { name: 'Hexa Business',         type: 'tier',  min: 10, max: 19, tiers: [[10, 19, 150]] },
  'hexa-enterprise': { name: 'Hexa Enterprise',       type: 'contact' },
  'nfc-medal':   { name: 'NFC Medal',             type: 'fixed', price: 250 },
  'hexa-duo':        { name: 'Hexa Duo',              type: 'fixed', price: 400 }
};

export function priceOrder(productId, qty) {
  const p = CATALOG[productId];
  if (!p) return { error: 'Unknown product' };
  const q = parseInt(qty, 10);
  if (!Number.isFinite(q) || q < 1) return { error: 'Invalid quantity' };
  if (p.type === 'contact') return { error: 'CONTACT', contact: true };
  if (p.type === 'fixed') {
    if (q > 99) return { error: 'Maximum 99 per order' };
    return { unit: p.price, total: p.price * q, qty: q, name: p.name };
  }
  // tier
  if (q < p.min) return { error: 'Minimum quantity for ' + p.name + ' is ' + p.min };
  if (q > p.max) return { error: 'Maximum quantity for ' + p.name + ' is ' + p.max };
  const row = p.tiers.find(t => q >= t[0] && q <= t[1]);
  if (!row) return { error: 'Invalid quantity' };
  return { unit: row[2], total: row[2] * q, qty: q, name: p.name };
}

export const isEmail = s => /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(String(s || '').trim());
export const isPhone = s => /^(\+?20|0)?1[0125]\d{8}$/.test(String(s || '').replace(/[\s\-()]/g, ''));

export function normalizePhone(s) {
  let p = String(s || '').replace(/[\s\-()]/g, '');
  if (p.startsWith('+20')) p = '0' + p.slice(3);
  else if (p.startsWith('20')) p = '0' + p.slice(2);
  return p;
}

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }, extra)
  });
}

/* ---------- crypto ---------- */
const enc = new TextEncoder();
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

export async function signSession(secret, payload) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await hmac(secret, body);
  return body + '.' + sig;
}

export async function verifySession(secret, token) {
  if (!token || token.indexOf('.') < 0) return null;
  const [body, sig] = token.split('.');
  const expect = await hmac(secret, body);
  if (sig.length !== expect.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expect.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body)));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

export function randomId(len = 32) {
  const bytes = new Uint8Array(len / 2);
  crypto.getRandomValues(bytes);
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function orderRef() {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return 'HX-' + [...bytes].map(b => REF_ALPHABET[b % REF_ALPHABET.length]).join('');
}

export const nowIso = () => new Date().toISOString();

/* ---------- minimal PDF invoice ---------- */
function pdfEsc(s) {
  return String(s == null ? '' : s)
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function buildInvoicePdf(o) {
  const rows = [];
  const push = (t, s = 11, b = false, gap) => rows.push({ t, s, b, gap });
  push('HexaGO Solutions', 20, true, 28);
  push('NFC Cards - Order Invoice', 11, false, 26);
  push('Invoice ' + o.ref, 13, true, 15);
  push('Access code: ' + o.token, 11, true, 15);
  push('Keep the order reference and this access code to track the order.', 9, false, 22);
  push('Issued ' + String(o.created_at).slice(0, 10), 10, false, 22);
  push('Customer', 11, true, 16);
  push(o.customer_name, 11, false, 15);
  push(o.email + '  |  ' + o.phone, 10, false, 15);
  push(o.address + ', ' + o.city, 10, false, 26);
  push('Items', 11, true, 16);
  push(o.product_name + '  x' + o.qty, 11, false, 15);
  push('Unit price: ' + o.unit_price + ' EGP', 10, false, 15);
  push('Total: ' + o.total + ' EGP', 12, true, 15);
  push('Delivery: included, 7 to 14 working days', 10, false, 24);
  push('Payment', 11, true, 16);
  push('Method: ' + (o.method === 'instapay' ? 'InstaPay' : 'Vodafone Cash'), 10, false, 15);
  push('Status: ' + o.status, 10, false, 24);
  push('Warranty: 30 days against manufacturing defects.', 9, false, 13);
  push('Returns: 14 days, return shipping paid by the customer.', 9, false, 13);
  push('Custom-printed cards are non-returnable except for defects.', 9, false, 13);
  push('Questions: contact us from the store contact page.', 9, false, 13);

  let y = 800;
  const parts = [];
  for (const r of rows) {
    parts.push(`BT ${r.b ? '/F2' : '/F1'} ${r.s} Tf 56 ${y} Td (${pdfEsc(r.t)}) Tj ET`);
    y -= r.gap || (r.s + 8);
  }
  const content = parts.join('\n');
  const objs = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objs[3] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>';
  objs[4] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  objs[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[6] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

  let out = '%PDF-1.4\n';
  const offsets = [];
  for (let i = 1; i <= 6; i++) {
    offsets[i] = out.length;
    out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = out.length;
  out += 'xref\n0 7\n0000000000 65535 f \n';
  for (let i = 1; i <= 6; i++) out += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  out += `trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return out;
}
