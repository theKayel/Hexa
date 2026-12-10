/* Admin API: orders, audit log, settings, screenshots. Every route requires a session. */
import { json, verifySession, nowIso } from './lib.js';
import { deliverNotification } from './index.js';
import { audit } from './index.js';

async function requireAdmin(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const session = await verifySession(env.ADMIN_SECRET, token);
  return session;
}

const STATUSES = ['pending_payment', 'pending', 'confirmed', 'in_production', 'shipped', 'delivered', 'rejected', 'cancelled'];
const NEXT_STATUS = {
  pending_payment: ['pending', 'cancelled'],
  pending: ['confirmed', 'rejected'],
  confirmed: ['in_production', 'cancelled'],
  in_production: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  rejected: [],
  cancelled: []
};

function mapOrder(o) {
  return {
    ref: o.ref, product_id: o.product_id, product_name: o.product_name, qty: o.qty,
    unit_price: o.unit_price, total: o.total, customer_name: o.customer_name, email: o.email,
    phone: o.phone, address: o.address, city: o.city, notes: o.notes, method: o.method,
    status: o.status, status_note: o.status_note, sender_number: o.sender_number, created_at: o.created_at, updated_at: o.updated_at,
    ip: o.ip, screenshot_name: o.screenshot_name
  };
}

export async function handleAdmin(request, env, url, path) {
  let session = await requireAdmin(request, env);
  if (!session && request.method === 'GET') {
    // Same fallback the invoice PDF uses, so links opened in a new tab (screenshot) work.
    const qt = url.searchParams.get('ptoken');
    if (qt) session = await verifySession(env.ADMIN_SECRET, qt);
  }
  if (!session) return json({ error: 'Unauthorized' }, 401);
  const rest = path.slice('/api/panel/'.length);
  const method = request.method;

  if (rest === 'me' && method === 'GET') return json({ user: session.sub, exp: session.exp });

  if (rest === 'orders' && method === 'GET') return listOrders(env, url);
  if (rest.startsWith('orders/') && rest.split('/').length === 2) {
    const ref = decodeURIComponent(rest.slice('orders/'.length));
    if (method === 'GET') return orderDetail(request, env, ref, session);
    if (method === 'POST') return setOrderStatus(request, env, ref, session);
  }
  if (rest === 'logs' && method === 'GET') return listLogs(env, url);
  if (rest.startsWith('screenshot/') && method === 'GET') {
    return screenshot(request, env, decodeURIComponent(rest.slice('screenshot/'.length)), session);
  }
  if (rest === 'notifications' && method === 'GET') return listNotifications(env, url);
  if (rest === 'notifications/seen' && method === 'POST') return markNotificationsSeen(env);
  if (rest.startsWith('notifications/') && rest.endsWith('/retry') && method === 'POST') {
    return retryNotification(request, env, Number(rest.split('/')[1]));
  }
  if (rest === 'bans' && method === 'GET') return listBans(env);
  if (rest === 'bans' && method === 'POST') return addBan(request, env, session);
  if (rest.startsWith('bans/') && method === 'DELETE') return removeBan(request, env, session, decodeURIComponent(rest.slice('bans/'.length)));
  if (rest === 'settings') {
    if (method === 'GET') return getSettingsAdmin(env);
    if (method === 'POST') return saveSettings(request, env);
  }
  return json({ error: 'Not found' }, 404);
}



async function listNotifications(env, url) {
  const only = url.searchParams.get('filter') || 'all';
  const where = only === 'failed' ? " WHERE status = 'failed'" : '';
  const r = await env.DB.prepare('SELECT id, ts, kind, ref, channel, status, attempts, error, seen FROM notifications' + where + ' ORDER BY id DESC LIMIT 100').all();
  const unseen = await env.DB.prepare('SELECT COUNT(*) AS n FROM notifications WHERE seen = 0').first();
  return json({ notifications: r.results || [], unseen: (unseen && unseen.n) || 0 });
}

async function markNotificationsSeen(env) {
  await env.DB.prepare('UPDATE notifications SET seen = 1 WHERE seen = 0').run();
  return json({ ok: true });
}

async function retryNotification(request, env, id) {
  const n = await env.DB.prepare('SELECT * FROM notifications WHERE id = ?').bind(id).first();
  if (!n) return json({ error: 'Notification not found' }, 404);
  const o = await env.DB.prepare('SELECT * FROM orders WHERE ref = ?').bind(n.ref).first();
  if (!o) return json({ error: 'Order for this notification no longer exists' }, 404);
  let ok = false, error = '';
  try { await deliverNotification(env, n.kind, n.ref, n.channel, n.body); ok = true; }
  catch (e) { error = String((e && e.message) || e).slice(0, 300); }
  await env.DB.prepare('UPDATE notifications SET status = ?, attempts = attempts + 1, error = ? WHERE id = ?')
    .bind(ok ? 'sent' : 'failed', error, id).run();
  await audit(env, request, { actor_type: 'admin', actor: 'panel', action: 'notify.retried', target: n.ref, details: { id, channel: n.channel, ok, error } });
  return json({ ok, error });
}

async function listBans(env) {
  const r = await env.DB.prepare('SELECT ip, reason, created_at, created_by FROM banned_ips ORDER BY created_at DESC LIMIT 500').all();
  return json({ bans: r.results || [] });
}

function validIp(ip) {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || (ip.includes(':') && /^[0-9a-fA-F:]+$/.test(ip));
}

async function addBan(request, env, session) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const ip = String(body.ip || '').trim();
  const reason = String(body.reason || '').trim().slice(0, 300);
  if (!validIp(ip)) return json({ error: 'Enter a valid IP address', code: 'BAD_IP' }, 400);
  try {
    await env.DB.prepare('INSERT INTO banned_ips (ip, reason, created_at, created_by) VALUES (?,?,?,?) ON CONFLICT(ip) DO UPDATE SET reason=excluded.reason, created_at=excluded.created_at, created_by=excluded.created_by')
      .bind(ip, reason, nowIso(), session.sub).run();
  } catch (e) {
    return json({ error: 'Could not save the ban' }, 500);
  }
  await audit(env, request, { actor_type: 'admin', actor: session.sub, action: 'ip.banned', target: ip, details: { reason } });
  return json({ ok: true, ip, reason });
}

async function removeBan(request, env, session, ip) {
  await env.DB.prepare('DELETE FROM banned_ips WHERE ip = ?').bind(ip).run();
  await audit(env, request, { actor_type: 'admin', actor: session.sub, action: 'ip.unbanned', target: ip });
  return json({ ok: true, ip });
}

async function listOrders(env, url) {
  const q = url.searchParams;
  const where = [], args = [];
  const status = q.get('status');
  if (status && STATUSES.includes(status)) { where.push('status = ?'); args.push(status); }
  const text = (q.get('q') || '').trim();
  if (text) {
    where.push('(ref LIKE ? OR customer_name LIKE ? OR email LIKE ? OR phone LIKE ? OR city LIKE ?)');
    const like = '%' + text + '%';
    args.push(like, like, like, like, like);
  }
  const from = q.get('from'), to = q.get('to');
  if (from) { where.push('created_at >= ?'); args.push(from + 'T00:00:00'); }
  if (to) { where.push('created_at <= ?'); args.push(to + 'T23:59:59'); }
  const clause = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const limit = Math.min(Math.max(parseInt(q.get('limit') || '25', 10) || 25, 1), 100);
  const offset = Math.max(parseInt(q.get('offset') || '0', 10) || 0, 0);

  const [list, count] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM orders' + clause + ' ORDER BY created_at DESC LIMIT ? OFFSET ?').bind(...args, limit, offset),
    env.DB.prepare('SELECT COUNT(*) AS n FROM orders' + clause).bind(...args)
  ]);
  return json({
    orders: (list.results || []).map(mapOrder),
    total: (count.results && count.results[0] ? count.results[0].n : 0),
    limit, offset
  });
}

async function orderDetail(request, env, ref, session) {
  const o = await env.DB.prepare('SELECT * FROM orders WHERE ref = ?').bind(ref).first();
  if (!o) return json({ error: 'Order not found' }, 404);
  await audit(env, request, { actor_type: 'admin', actor: (session && session.sub) || 'admin', action: 'order.viewed', target: ref });
  return json(mapOrder(o));
}

async function setOrderStatus(request, env, ref, session) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const status = String(body.status || '');
  if (!STATUSES.includes(status)) return json({ error: 'Unknown status' }, 400);
  const note = String(body.note || '').slice(0, 500);
  const o = await env.DB.prepare('SELECT ref, status FROM orders WHERE ref = ?').bind(ref).first();
  if (!o) return json({ error: 'Order not found' }, 404);
  const previous = o.status;
  const allowed = NEXT_STATUS[previous] || [];
  if (!allowed.includes(status)) {
    return json({ error: 'Cannot move an order from ' + previous + ' to ' + status, code: 'BAD_TRANSITION', allowed }, 400);
  }
  await env.DB.prepare('UPDATE orders SET status = ?, status_note = ?, updated_at = ? WHERE ref = ?')
    .bind(status, note, nowIso(), ref).run();
  await audit(env, request, {
    actor_type: 'admin', actor: (session && session.sub) || 'admin', action: 'order.status_changed', target: ref,
    details: { from: previous, to: status, note }
  });
  return json({ ok: true, ref, status, previous });
}

async function listLogs(env, url) {
  const q = url.searchParams;
  const where = [], args = [];
  const actor = (q.get('actor') || '').trim();
  if (actor) { where.push('actor LIKE ?'); args.push('%' + actor + '%'); }
  const action = (q.get('action') || '').trim();
  if (action) { where.push('action = ?'); args.push(action); }
  const text = (q.get('q') || '').trim();
  if (text) {
    where.push('(target LIKE ? OR details LIKE ? OR actor LIKE ?)');
    const like = '%' + text + '%';
    args.push(like, like, like);
  }
  const from = q.get('from'), to = q.get('to');
  if (from) { where.push('ts >= ?'); args.push(from + 'T00:00:00'); }
  if (to) { where.push('ts <= ?'); args.push(to + 'T23:59:59'); }
  const clause = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const limit = Math.min(Math.max(parseInt(q.get('limit') || '25', 10) || 25, 1), 200);
  const offset = Math.max(parseInt(q.get('offset') || '0', 10) || 0, 0);

  const [list, count] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM audit_log' + clause + ' ORDER BY ts DESC LIMIT ? OFFSET ?').bind(...args, limit, offset),
    env.DB.prepare('SELECT COUNT(*) AS n FROM audit_log' + clause).bind(...args)
  ]);
  return json({
    logs: (list.results || []).map(l => ({
      ts: l.ts, actor_type: l.actor_type, actor: l.actor, action: l.action,
      target: l.target, details: l.details, ip: l.ip
    })),
    total: (count.results && count.results[0] ? count.results[0].n : 0),
    limit, offset
  });
}

async function screenshot(request, env, ref, session) {
  const o = await env.DB.prepare('SELECT screenshot_key, screenshot_name FROM orders WHERE ref = ?').bind(ref).first();
  if (!o || !o.screenshot_key) return json({ error: 'Not found' }, 404);
  const row = await env.DB.prepare('SELECT mime, filename, data FROM screenshots WHERE ref = ?').bind(ref).first();
  if (!row || !row.data) return json({ error: 'Screenshot missing' }, 404);
  await audit(env, request, { actor_type: 'admin', actor: (session && session.sub) || 'admin', action: 'screenshot.viewed', target: ref });
  const bytes = row.data instanceof ArrayBuffer ? row.data : new Uint8Array(row.data);
  return new Response(bytes, {
    headers: {
      'content-type': row.mime || 'application/octet-stream',
      'content-disposition': 'inline; filename="' + String(row.filename || 'transfer').replace(/[^\w.\-]/g, '_') + '"',
      'cache-control': 'no-store'
    }
  });
}

async function getSettingsAdmin(env) {
  const rows = await env.DB.prepare('SELECT key, value FROM settings').all();
  const out = { vodafone: '', instapay: '', whatsapp: '', email: '' };
  for (const r of (rows.results || [])) if (r.key in out) out[r.key] = r.value;
  return json(out);
}

async function saveSettings(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const allowed = ['vodafone', 'instapay', 'whatsapp', 'email'];
  const ts = nowIso();
  const changed = {};
  for (const k of allowed) {
    if (!(k in body)) continue;
    const v = String(body[k] == null ? '' : body[k]).trim().slice(0, 160);
    changed[k] = v;
    await env.DB.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
      .bind(k, v, ts).run();
  }
  await audit(env, request, { actor_type: 'admin', actor: (session && session.sub) || 'admin', action: 'settings.updated', details: changed });
  return json({ ok: true });
}
