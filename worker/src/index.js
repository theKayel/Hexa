/* Hexa store API - Cloudflare Worker (D1 + R2, free tier). */
import {
  priceOrder, isEmail, isPhone, normalizePhone, json, sha256Hex, signSession,
  verifySession, randomId, orderRef, nowIso, buildInvoicePdf
} from './lib.js';
import { handleAdmin } from './admin.js';

const MAX_UPLOAD = 900 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', ];

function cors(env, request) {
  const origin = request.headers.get('Origin') || '';
  const list = (env.ALLOWED_ORIGINS || 'https://hexagosolutions.tech').split(',').map(s => s.trim());
  const ok = list.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : list[0],
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Idempotency-Key,Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

export async function audit(env, request, entry) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const ua = (request.headers.get('User-Agent') || '').slice(0, 200);
  try {
    await env.DB.prepare(
      'INSERT INTO audit_log (ts, actor_type, actor, action, target, details, ip, user_agent) VALUES (?,?,?,?,?,?,?,?)'
    ).bind(nowIso(), entry.actor_type || 'system', entry.actor || 'system', entry.action,
           entry.target || null, entry.details ? JSON.stringify(entry.details).slice(0, 2000) : null, ip, ua).run();
  } catch (e) { /* logging must never break the request */ }
}

async function getSettings(env) {
  const rows = await env.DB.prepare('SELECT key, value FROM settings').all();
  const out = { vodafone: '', instapay: '', whatsapp: '', email: '' };
  for (const r of (rows.results || [])) if (r.key in out) out[r.key] = r.value;
  out.ready = !!(out.vodafone || out.instapay);
  return out;
}

/* ---------------- public ---------------- */

/* ---------- Cloudflare Turnstile ---------- */
async function verifyTurnstile(env, request, token) {
  if (!env.TURNSTILE_SECRET) return { ok: true, skipped: true };
  if (!token) return { ok: false, reason: 'missing-token' };
  const fd = new FormData();
  fd.append('secret', env.TURNSTILE_SECRET);
  fd.append('response', String(token));
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) fd.append('remoteip', ip);
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd });
    const d = await r.json().catch(() => ({}));
    if (d.success) return { ok: true };
    await audit(env, request, {
      actor_type: 'system', actor: 'turnstile', action: 'turnstile.rejected', target: 'siteverify',
      details: { codes: (d['error-codes'] || []).join(',') || 'unknown', ip: ip || '' }
    });
    return { ok: false, reason: (d['error-codes'] || []).join(',') || 'failed' };
  } catch (e) {
    return { ok: false, reason: 'verify-unreachable' };
  }
}

/* ---------- per-IP rate limiting ---------- */
async function rateLimit(env, request, bucket, limit, windowSec) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (!ip) return { ok: true };
  const since = new Date(Date.now() - windowSec * 1000).toISOString();
  try {
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate_limits WHERE ip = ? AND bucket = ? AND ts > ?')
      .bind(ip, bucket, since).first();
    const n = (row && row.n) || 0;
    if (n >= limit) {
      await audit(env, request, {
        actor_type: 'system', actor: 'ratelimit', action: 'rate.limited', target: bucket,
        details: { ip, bucket, limit, window_seconds: windowSec, count: n }
      });
      return { ok: false, limit, windowSec };
    }
    await env.DB.prepare('INSERT INTO rate_limits (ip, bucket, ts) VALUES (?,?,?)')
      .bind(ip, bucket, nowIso()).run();
  } catch (e) {
    return { ok: true };
  }
  return { ok: true };
}

async function createOrder(request, env, ctx) {
  const idem = (request.headers.get('Idempotency-Key') || '').trim();
  if (idem.length < 8 || idem.length > 120) return json({ error: 'Missing or invalid idempotency key', code: 'IDEM' }, 400);

  const prior = await env.DB.prepare('SELECT ref, token FROM orders WHERE idempotency_key = ?').bind(idem).first();
  if (prior) return json({ ref: prior.ref, token: prior.token, duplicate: true });

  const rlCreate = await rateLimit(env, request, 'order.create', 10, 3600);
  if (!rlCreate.ok) {
    return json({ error: 'Too many orders from this connection. Please try again later.', code: 'RATE' }, 429);
  }

  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (ip) {
    const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM orders WHERE ip = ? AND created_at > ?').bind(ip, hourAgo).first();
    if (c && c.n >= 15) return json({ error: 'Too many orders from this connection. Please try again later.', code: 'RATE' }, 429);
  }

  let p;
  try {
    if ((request.headers.get('content-type') || '').includes('application/json')) {
      p = await request.json();
    } else {
      const form = await request.formData();
      p = JSON.parse(form.get('payload') || '{}');
    }
  } catch { return json({ error: 'Invalid payload', code: 'PAYLOAD' }, 400); }
  if (!p || typeof p !== 'object') return json({ error: 'Invalid payload', code: 'PAYLOAD' }, 400);

  if (String(env.TURNSTILE_ENFORCE || '1') !== '0') {
    const ts = await verifyTurnstile(env, request, p.turnstileToken || p['cf-turnstile-response']);
    if (!ts.ok) return json({ error: 'Human verification failed. Reload the page and try again.', code: 'TURNSTILE' }, 403);
  }

  const name = String(p.name || '').trim().slice(0, 120);
  const email = String(p.email || '').trim().slice(0, 160);
  const phone = normalizePhone(p.phone);
  const address = String(p.address || '').trim().slice(0, 400);
  const city = String(p.city || '').trim().slice(0, 80);
  const notes = String(p.notes || '').trim().slice(0, 600);

  if (name.length < 2) return json({ error: 'Please enter your full name', code: 'NAME' }, 400);
  if (!isEmail(email)) return json({ error: 'Please enter a valid email address', code: 'EMAIL' }, 400);
  if (!isPhone(phone)) return json({ error: 'Please enter a valid Egyptian mobile number', code: 'PHONE' }, 400);
  if (address.length < 10) return json({ error: 'Please enter the full delivery address', code: 'ADDRESS' }, 400);
  if (city.length < 2) return json({ error: 'Please enter your city', code: 'CITY' }, 400);

  const settings = await getSettings(env);
  if (!settings.ready) return json({ error: 'Payment details are not set up yet. Please contact us.', code: 'PAY_NOT_READY' }, 503);

  const priced = priceOrder(p.productId, p.qty);
  if (priced.error === 'CONTACT') return json({ error: 'For 20 cards or more, please contact us for a quote.', code: 'CONTACT_QUOTE' }, 400);
  if (priced.error) return json({ error: priced.error, code: 'PRODUCT' }, 400);

  const ref = orderRef();
  const token = randomId(32);
  const ts = nowIso();
  try {
    await env.DB.prepare(`INSERT INTO orders
      (ref, token, idempotency_key, product_id, product_name, qty, unit_price, total,
       customer_name, email, phone, address, city, notes, method, status, ip, user_agent, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'vodafone','pending_payment',?,?,?,?)`)
      .bind(ref, token, idem, p.productId, priced.name, priced.qty, priced.unit, priced.total,
            name, email, phone, address, city, notes,
            ip, (request.headers.get('User-Agent') || '').slice(0, 200), ts, ts).run();
  } catch (e) {
    const again = await env.DB.prepare('SELECT ref, token FROM orders WHERE idempotency_key = ?').bind(idem).first();
    if (again) return json({ ref: again.ref, token: again.token, duplicate: true });
    return json({ error: 'Could not save the order. Please try again.', code: 'SAVE_FAILED' }, 500);
  }

  await audit(env, request, {
    actor_type: 'customer', actor: email, action: 'order.created', target: ref,
    details: { product: p.productId, qty: priced.qty, total: priced.total, lang: p.lang || 'en' }
  });
  return json({ ref, token, total: priced.total, status: 'pending_payment' }, 201);
}

/* Customer sends the transfer proof from the payment page. */
async function submitPayment(request, env, ctx, ref) {
  let form;
  try { form = await request.formData(); } catch { return json({ error: 'Invalid form data', code: 'FORMDATA' }, 400); }
  const token = String(form.get('token') || '');
  if (String(env.TURNSTILE_ENFORCE || '1') !== '0') {
    const ts = await verifyTurnstile(env, request, form.get('turnstile') || form.get('cf-turnstile-response'));
    if (!ts.ok) return json({ error: 'Human verification failed. Reload the page and try again.', code: 'TURNSTILE' }, 403);
  }
  const rlPay = await rateLimit(env, request, 'order.payment', 10, 3600);
  if (!rlPay.ok) {
    return json({ error: 'Too many uploads from this connection. Please try again later.', code: 'RATE' }, 429);
  }
  const o = await env.DB.prepare('SELECT * FROM orders WHERE ref = ?').bind(ref).first();
  if (!o || !token || o.token !== token) return json({ error: 'Order not found', code: 'NOT_FOUND' }, 404);
  if (o.status !== 'pending_payment') {
    return json({ error: 'Payment was already submitted for this order', code: 'ALREADY_PAID' }, 409);
  }

  const settings = await getSettings(env);
  const method = form.get('method') === 'instapay' ? 'instapay' : 'vodafone';
  if (method === 'vodafone' && !settings.vodafone) return json({ error: 'Vodafone Cash is not available right now', code: 'VF_UNAVAILABLE' }, 400);
  if (method === 'instapay' && !settings.instapay) return json({ error: 'InstaPay is not available right now', code: 'IP_UNAVAILABLE' }, 400);

  const sender = normalizePhone(String(form.get('sender') || ''));
  if (!isPhone(sender)) return json({ error: 'Enter the Egyptian wallet number you paid from', code: 'SENDER' }, 400);

  const file = form.get('screenshot');
  if (!file || typeof file === 'string') return json({ error: 'Transfer screenshot is required', code: 'SCREENSHOT_REQUIRED' }, 400);
  if (file.size > MAX_UPLOAD) return json({ error: 'Screenshot is too large, please use a smaller image', code: 'SCREENSHOT_LARGE' }, 400);
  if (!ALLOWED_TYPES.includes(file.type)) return json({ error: 'Screenshot must be a PNG, JPG or WEBP image', code: 'SCREENSHOT_TYPE' }, 400);

  const ext = file.type === 'image/png' ? '.png' : file.type === 'image/webp' ? '.webp' : '.jpg';
  const shotKey = `orders/${ref}/${randomId(12)}${ext}`;
  const bytes = await file.arrayBuffer();
  const ts = nowIso();
  try {
    await env.DB.prepare('INSERT INTO screenshots (ref, mime, filename, data, created_at) VALUES (?,?,?,?,?) ON CONFLICT(ref) DO UPDATE SET mime=excluded.mime, filename=excluded.filename, data=excluded.data, created_at=excluded.created_at')
      .bind(ref, file.type, String(file.name || 'transfer').slice(0, 120), bytes, ts).run();
    const payIp = request.headers.get('CF-Connecting-IP') || '';
    await env.DB.prepare("UPDATE orders SET method = ?, sender_number = ?, screenshot_key = ?, screenshot_name = ?, status = 'pending', updated_at = ?, ip = CASE WHEN ip IS NULL OR ip = '' THEN ? ELSE ip END WHERE ref = ? AND status = 'pending_payment'")
      .bind(method, sender, shotKey, String(file.name || '').slice(0, 120), ts, payIp, ref).run();
  } catch (e) {
    return json({ error: 'Could not save the payment. Please try again.', code: 'SAVE_FAILED' }, 500);
  }

  await audit(env, request, {
    actor_type: 'customer', actor: o.email, action: 'order.payment_submitted', target: ref,
    details: { method, sender, total: o.total, ip: request.headers.get('CF-Connecting-IP') || '' }
  });
  if (ctx && ctx.waitUntil) ctx.waitUntil(notifyOrder(env, 'order.payment_submitted', ref));
  return json({ ok: true, ref, status: 'pending', total: o.total });
}

async function getOrder(env, request, ref, token) {
  const rlLook = await rateLimit(env, request, 'order.lookup', 60, 3600);
  if (!rlLook.ok) return json({ error: 'Too many lookups from this connection. Please try again later.', code: 'RATE' }, 429);
  const o = await env.DB.prepare('SELECT * FROM orders WHERE ref = ?').bind(ref).first();
  if (!o || !token || o.token !== token) return json({ error: 'Order not found', code: 'NOT_FOUND' }, 404);
  return json({
    ref: o.ref, product_id: o.product_id, product_name: o.product_name, qty: o.qty,
    unit_price: o.unit_price, total: o.total, status: o.status, status_note: o.status_note,
    created_at: o.created_at, method: o.method, sender_number: o.sender_number || '', has_proof: !!o.screenshot_key
  });
}

async function invoice(env, request, url, ref) {
  const o = await env.DB.prepare('SELECT * FROM orders WHERE ref = ?').bind(ref).first();
  if (!o) return json({ error: 'Order not found', code: 'NOT_FOUND' }, 404);
  const token = url.searchParams.get('token');
  const adminToken = url.searchParams.get('ptoken');
  let ok = token && token === o.token;
  let actor = { actor_type: 'customer', actor: o.email };
  if (!ok && adminToken) {
    const s = await verifySession(env.ADMIN_SECRET, adminToken);
    if (s) { ok = true; actor = { actor_type: 'admin', actor: s.sub }; }
  }
  if (!ok) return json({ error: 'Order not found', code: 'NOT_FOUND' }, 404);
  await audit(env, request, Object.assign({ action: 'invoice.downloaded', target: o.ref }, actor));
  const pdf = buildInvoicePdf(o);
  return new Response(pdf, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="invoice-${o.ref}.pdf"`,
      'cache-control': 'no-store'
    }
  });
}

/* ---------------- dispatch ---------------- */


/* ---------- notifications ---------- */
function notifyText(kind, o, env) {
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Cairo', hour12: false });
  const head = kind === 'order.created' ? 'NEW ORDER' : kind === 'order.payment_submitted' ? 'PAYMENT SUBMITTED' : 'EVENT';
  const lines = [
    head + ' - HexaGO',
    'Ref: ' + o.ref,
    'Product: ' + (o.product_name || '') + ' x' + (o.qty || ''),
    'Total: ' + (o.total || '') + ' EGP',
    'Method: ' + (o.method === 'instapay' ? 'InstaPay' : 'Vodafone Cash')
  ];
  if (o.sender_number) lines.push('Sender wallet: ' + o.sender_number);
  lines.push('--- Customer ---');
  lines.push('Name: ' + (o.customer_name || ''));
  lines.push('Phone: ' + (o.phone || ''));
  if (o.email) lines.push('Email: ' + o.email);
  lines.push('Address: ' + (o.address || ''));
  if (o.city) lines.push('Governorate: ' + o.city);
  if (o.notes) lines.push('Notes: ' + o.notes);
  lines.push('Time: ' + when);
  lines.push('Panel: ' + (env.PANEL_URL || 'https://hexagosolutions.tech/panel/'));
  return lines.join('\n');
}

export async function sendTelegram(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) throw new Error('telegram not configured');
  const r = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendMessage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.ok === false) throw new Error('telegram: ' + (d.description || r.status));
  return true;
}

function toBytes(d) {
  if (d == null) return null;
  if (d instanceof ArrayBuffer) return new Uint8Array(d);
  if (ArrayBuffer.isView(d)) return new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
  if (Array.isArray(d)) return Uint8Array.from(d);
  if (typeof d === 'string') {
    try {
      const bin = atob(d);
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return u;
    } catch (e) { return null; }
  }
  try { return new Uint8Array(d); } catch (e) { return null; }
}

function imageKind(bytes) {
  if (!bytes || bytes.length < 12) return '';
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return '';
}

export async function sendTelegramFile(env, shot, caption, field) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) throw new Error('telegram not configured');
  const bytes = toBytes(shot.data);
  if (!bytes || !bytes.length) throw new Error('screenshot data unreadable');
  const kind = imageKind(bytes);
  if (!kind) throw new Error('screenshot is not a readable image');
  const ext = kind === 'image/png' ? '.png' : kind === 'image/webp' ? '.webp' : '.jpg';
  const base = String(shot.filename || 'transfer').replace(/\.[A-Za-z0-9]+$/, '');
  const name = base + ext;
  const method = field === 'document' ? 'sendDocument' : 'sendPhoto';
  const fd = new FormData();
  fd.append('chat_id', String(env.TELEGRAM_CHAT_ID));
  fd.append('caption', String(caption || '').slice(0, 1024));
  fd.append(field, new Blob([bytes], { type: kind }), name);
  const r = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/' + method, { method: 'POST', body: fd });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.ok === false) throw new Error('telegram ' + field + ': ' + (d.description || r.status));
  return { ok: true, mode: field, mime: kind, bytes: bytes.length };
}

export async function sendTelegramPhoto(env, shot, caption) {
  return sendTelegramFile(env, shot, caption, 'photo');
}

export async function deliverNotification(env, kind, ref, channel, text) {
  if (channel !== 'telegram') throw new Error('unknown channel: ' + channel);
  if (kind === 'order.payment_submitted') {
    const shot = await env.DB.prepare('SELECT mime, filename, data FROM screenshots WHERE ref = ?').bind(ref).first();
    if (shot && shot.data) {
      let sent = null;
      try {
        sent = await sendTelegramFile(env, shot, text, 'photo');
      } catch (photoErr) {
        try {
          sent = await sendTelegramFile(env, shot, text, 'document');
        } catch (docErr) {
          // The alert matters more than the attachment: send the text on its own.
          await sendTelegram(env, text + '\n\n(Screenshot attached in the panel.)');
          sent = { ok: true, mode: 'text-only', mime: '', bytes: 0 };
        }
      }
      try {
        await env.DB.prepare('INSERT INTO audit_log (ts, actor_type, actor, action, target, details, ip, user_agent) VALUES (?,?,?,?,?,?,?,?)')
          .bind(nowIso(), 'system', 'notify', 'notify.image_sent', ref, JSON.stringify(sent).slice(0, 500), '', '').run();
      } catch (e) {}
      return sent;
    }
  }
  return sendTelegram(env, text);
}

export async function sendEmail(env, subject, text) {
  if (!env.EMAIL || !env.NOTIFY_EMAIL) throw new Error('email binding not configured');
  const { EmailMessage } = await import('cloudflare:email');
  const from = env.NOTIFY_FROM || 'orders@hexagosolutions.tech';
  const headers = 'From: HexaGO <' + from + '>\r\nTo: ' + env.NOTIFY_EMAIL +
    '\r\nSubject: ' + subject + '\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n';
  const msg = new EmailMessage(from, env.NOTIFY_EMAIL, headers + text);
  await env.EMAIL.send(msg);
  return true;
}

async function notify(env, kind, o) {
  const text = notifyText(kind, o, env);
  const dryRun = String(env.NOTIFY_DRY_RUN || '') === '1';
  const channels = ['telegram'];
  for (const channel of channels) {
    if (dryRun) {
      try {
        await env.DB.prepare('INSERT INTO notifications (ts, kind, ref, channel, status, attempts, error, body, seen) VALUES (?,?,?,?,?,?,?,?,0)')
          .bind(nowIso(), kind, o.ref || '', channel, 'dry_run', 0, '', text).run();
      } catch (e) {}
      continue;
    }
    let status = 'failed', error = '', attempts = 0;
    for (let i = 0; i < 3; i++) {
      attempts++;
      try {
        await deliverNotification(env, kind, o.ref || '', channel, text);
        status = 'sent'; error = '';
        break;
      } catch (e) {
        error = String((e && e.message) || e).slice(0, 300);
        await new Promise(r => setTimeout(r, 400 * (i + 1)));
      }
    }
    try {
      await env.DB.prepare('INSERT INTO notifications (ts, kind, ref, channel, status, attempts, error, body, seen) VALUES (?,?,?,?,?,?,?,?,0)')
        .bind(nowIso(), kind, o.ref || '', channel, status, attempts, error, text).run();
    } catch (e) { /* never break the order */ }
    if (status === 'failed') {
      try {
        await env.DB.prepare('INSERT INTO audit_log (ts, actor_type, actor, action, target, details, ip, user_agent) VALUES (?,?,?,?,?,?,?,?)')
          .bind(nowIso(), 'system', 'notify', 'notify.failed', o.ref || '', JSON.stringify({ channel, error }).slice(0, 1000), '', '').run();
      } catch (e) {}
    }
  }
}

async function notifyOrder(env, kind, ref) {
  try {
    const o = await env.DB.prepare('SELECT * FROM orders WHERE ref = ?').bind(ref).first();
    if (o) await notify(env, kind, o);
  } catch (e) { /* ignore */ }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsHeaders = cors(env, request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });

    let res;
    try {
      const path = url.pathname.replace(/\/+$/, '') || '/';

      // IP ban: enforced for everything except the admin panel, which must always be reachable.
      if (!path.startsWith('/api/panel')) {
        const clientIp = request.headers.get('CF-Connecting-IP') || '';
        if (clientIp) {
          const ban = await env.DB.prepare('SELECT ip, reason FROM banned_ips WHERE ip = ?').bind(clientIp).first().catch(() => null);
          if (ban) {
            await audit(env, request, { actor_type: 'system', actor: 'ip-ban', action: 'ip.blocked', target: clientIp, details: { path, reason: ban.reason || '' } });
            return new Response(JSON.stringify({
              error: 'Access from this network is blocked. Message us on WhatsApp if you believe this is a mistake.',
              code: 'IP_BANNED'
            }), { status: 403, headers: Object.assign({ 'content-type': 'application/json' }, corsHeaders) });
          }
        }
      }

      if (path === '/api/health') {
        res = json({ ok: true, ts: nowIso() });
      } else if (path === '/api/config' && request.method === 'GET') {
        const s = await getSettings(env);
        res = json({ vodafone: s.vodafone, instapay: s.instapay, whatsapp: s.whatsapp, email: s.email, ready: s.ready });
      } else if (path === '/api/orders' && request.method === 'POST') {
        res = await createOrder(request, env, ctx);
      } else if (path.startsWith('/api/orders/') && path.endsWith('/payment') && request.method === 'POST') {
        const pref = decodeURIComponent(path.slice('/api/orders/'.length, -'/payment'.length));
        res = await submitPayment(request, env, ctx, pref);
      } else if (path.startsWith('/api/orders/') && request.method === 'GET') {
        res = await getOrder(env, request, decodeURIComponent(path.slice('/api/orders/'.length)), url.searchParams.get('token'));
      } else if (path.startsWith('/api/invoice/') && path.endsWith('.pdf')) {
        const ref = decodeURIComponent(path.slice('/api/invoice/'.length, -4));
        res = await invoice(env, request, url, ref);
      } else if (path === '/api/panel/login' && request.method === 'POST') {
        res = await adminLogin(request, env);
      } else if (path.startsWith('/api/panel/')) {
        res = await handleAdmin(request, env, url, path);
      } else {
        res = json({ error: 'Not found' }, 404);
      }
    } catch (err) {
      res = json({ error: 'Server error: ' + (err && err.message ? err.message : 'unknown') }, 500);
    }

    const h = new Headers(res.headers);
    for (const k in corsHeaders) h.set(k, corsHeaders[k]);
    return new Response(res.body, { status: res.status, headers: h });
  }
};

async function adminLogin(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const fifteenAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const fails = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM audit_log WHERE action = 'panel.login.failed' AND ip = ? AND ts > ?"
  ).bind(ip, fifteenAgo).first();
  if (fails && fails.n >= 8) return json({ error: 'Too many attempts. Try again in 15 minutes.', code: 'LOGIN_RATE' }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request', code: 'BAD_REQUEST' }, 400); }
  const user = String(body.username || '').trim().toLowerCase();
  const expectedUser = String(env.ADMIN_USERNAME || 'kayel').toLowerCase();
  const pw = String(body.password || '');
  const hash = await sha256Hex(pw);
  const expected = (env.ADMIN_PASSWORD_HASH || '').toLowerCase();
  let same = hash.length === expected.length && expected.length > 0;
  if (same) { let d = 0; for (let i = 0; i < hash.length; i++) d |= hash.charCodeAt(i) ^ expected.charCodeAt(i); same = d === 0; }

  if (!user || user !== expectedUser || !same) {
    await audit(env, request, { actor_type: 'admin', actor: user || 'unknown', action: 'panel.login.failed',
      details: { reason: user === expectedUser ? 'bad_password' : 'bad_username' } });
    return json({ error: 'Wrong username or password', code: 'BAD_CREDENTIALS' }, 401);
  }
  const token = await signSession(env.ADMIN_SECRET, { sub: expectedUser, exp: Date.now() + 12 * 3600 * 1000, iat: Date.now() });
  await audit(env, request, { actor_type: 'admin', actor: expectedUser, action: 'panel.login.success' });
  return json({ token, expires_in: 43200, user: expectedUser });
}
