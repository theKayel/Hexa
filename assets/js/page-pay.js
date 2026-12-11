const qs = new URLSearchParams(location.search);
const ref = qs.get('ref') || '';
const token = qs.get('token') || '';
let order = null, settings = null, file = null, timer = null, left = 60, sending = false;

function idemKey(){
  let k = sessionStorage.getItem('hexa_idem_pay');
  if (!k){ k = window.uuid(); sessionStorage.setItem('hexa_idem_pay', k); }
  return k;
}

function alertBox(html){ document.getElementById('payAlert').innerHTML = html; }

/* Server text is never parsed as HTML: build the alert node and set it as text. */
function alertError(msg, withHome){
  const d = document.createElement('div');
  d.className = 'alert err';
  d.textContent = msg;
  if (withHome){
    d.appendChild(document.createTextNode(' '));
    const a = document.createElement('a');
    a.href = 'index.html';
    a.textContent = t('common.home');
    d.appendChild(a);
  }
  document.getElementById('payAlert').replaceChildren(d);
}

function renderAmount(){
  const box = document.getElementById('amountCard');
  if (!order){ box.innerHTML = ''; return; }
  const p = (window.HEXA_CATALOG || []).find(x => x.id === order.product_id);
  const pname = p ? t('p.' + p.id + '.name') : (order.product_name || '');
  /* Each product on its own line with its own quantity. The summary string the
     checkout stores ("name +1") is not shown to the customer: it says nothing
     about what the second product is. */
  const lines = Array.isArray(order.lines) ? order.lines.filter(Boolean) : [];
  const one = lines.length === 1 ? lines[0] : null;
  const items = lines.length
    ? lines.map(l => {
        const key = 'p.' + l.product_id + '.name';
        const nm = (t(key) && t(key) !== key) ? t(key) : (l.name || l.product_id);
        return `<div class="pay-item"><strong>${nm}</strong><span>${t('ck.qty')}: ${window.num(l.qty)}</span></div>`;
      }).join('')
    : `<div class="pay-item"><strong>${pname}</strong><span>${t('ck.qty')}: ${window.num(order.qty)}</span></div>`;
  box.innerHTML = `
    <h3 style="margin:0 0 12px;font-size:16px">${t('pay.orderRef')}: <span class="mono">${order.ref}</span></h3>
    <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:14px">
      ${one && p ? `<img src="${p.img}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px;background:var(--surface-2);flex:none">` : ''}
      <div style="min-width:0;flex:1">${items}</div>
    </div>
    <div class="pay-amount-wrap">
      <span class="pay-amount-label">${t('pay.exact')}</span>
      <span class="pay-amount">${window.money(order.total)}</span>
    </div>
    <p class="hint" style="margin:12px 0 0">${t('pay.exactNote')}</p>`;
}

function pmIcon(id){
  return `<img src="assets/img/pm-${id}.png?v=2026-12-10-2541" alt="" width="22" height="22" style="border-radius:6px;vertical-align:-6px;margin-inline-end:8px;display:inline-block">`;
}

function renderPay(){
  const box = document.getElementById('payArea');
  if (!settings){ box.innerHTML = '<p class="hint">' + t('pay.loading') + '</p>'; return; }
  const methods = [
    { id:'vodafone', label: t('pay.vodafone'), num: settings.vodafone },
    { id:'instapay', label: t('pay.instapay'), num: settings.instapay }
  ].filter(m => m.num);
  if (!methods.length){ box.innerHTML = '<div class="alert err">' + t('pay.noMethods') + '</div>'; return; }
  const cur = methods.some(m => m.id === order.method) ? order.method : methods[0].id;
  order.method = cur;
  const active = methods.find(m => m.id === cur);
  const localNum = n => String(n).replace(/^\+?20/, '0');
  box.innerHTML = `
    <div class="field"><label>${t('pay.method')}</label>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${methods.map(m => `<label class="chip" style="cursor:pointer;padding:10px 16px;border-radius:999px;border:1.5px solid ${m.id===cur?'var(--accent)':'var(--line)'};font-weight:700;font-size:13.5px">
          <input type="radio" name="pm" value="${m.id}" ${m.id===cur?'checked':''} style="margin-inline-end:8px;width:auto">${pmIcon(m.id)}${m.label}</label>`).join('')}
      </div>
    </div>
    <div class="field"><label>${pmIcon(active.id)}${t('pay.toNumber')}</label>
      <div style="display:flex;gap:8px;align-items:center">
        <input id="walletNum" type="text" readonly value="${localNum(active.num)}" class="mono" style="font-size:16px;font-weight:700;letter-spacing:.5px">
        <button type="button" class="btn btn-ghost" id="copyBtn" style="height:44px;flex:none;padding:0 16px">${t('pay.copy')}</button>
      </div>
      <div id="copyMsg" class="hint" style="min-height:18px"></div>
    </div>`;
  box.querySelectorAll('input[name=pm]').forEach(r => r.addEventListener('change', () => { order.method = r.value; renderPay(); }));
  document.getElementById('copyBtn').addEventListener('click', async () => {
    const num = localNum(active.num);
    try { await navigator.clipboard.writeText(num); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = num; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e2) {}
      document.body.removeChild(ta);
    }
    document.getElementById('copyMsg').textContent = t('pay.copied');
  });
}

function renderShortfall(){
  document.getElementById('shortfall').innerHTML = '<strong>' + t('pay.shortTitle') + '</strong><p style="margin:8px 0 0">' + t('pay.shortBody') + '</p>';
}

/* The countdown is the only thing that may hold the button on its own. Once it is
   over, the note and the button say the same thing: a field that cannot pass is
   marked and explains itself, and the ready line only appears when it is true. */
function setNote(msg){
  const note = document.getElementById('countdownNote');
  if (!note) return;
  note.textContent = msg;
  note.style.display = msg ? '' : 'none';
}

function renderCountdown(){
  const btn = document.getElementById('confirmBtn');
  if (!btn) return;
  if (left > 0){
    const s = window.num(left);
    setNote(t('pay.wait').replace('{s}', s));
    btn.disabled = true;
    btn.textContent = t('pay.waitBtn').replace('{s}', s);
    markFields();
    return;
  }
  refreshBtn();
}

function senderValue(){
  return (document.getElementById('sender').value || '').replace(/[\s\-()]/g, '');
}

/* Egyptian wallets are mobile numbers: 010, 011, 012 or 015 and eight more digits,
   optionally written with the +20 country code. */
function senderOk(){ return /^(\+?20|0)?1[0125]\d{8}$/.test(senderValue()); }

function fieldsOk(){ return senderOk() && !!file; }

/* A greyed-out button is not an explanation. The number says what is wrong with it
   as soon as it holds something that cannot pass, and the screenshot says it needs
   one as soon as the countdown has made the button live. */
function markFields(){
  const senderField = document.getElementById('f-sender');
  const senderErr = document.getElementById('senderErr');
  if (senderField && senderErr){
    const v = senderValue();
    const bad = v === '' ? left <= 0 : !senderOk();
    senderField.classList.toggle('invalid', bad);
    senderErr.textContent = bad ? t(v === '' ? 'pay.errSender' : 'pay.errSenderFmt') : '';
  }
  const fileField = document.getElementById('f-file');
  const fileErr = document.getElementById('fileErr');
  const fileBad = left <= 0 && !file;
  if (fileField) fileField.classList.toggle('invalid', fileBad);
  if (fileErr) fileErr.textContent = fileBad ? t('ck.errFile') : '';
}

function refreshBtn(){
  const btn = document.getElementById('confirmBtn');
  if (!btn) return;
  if (left > 0 || sending) return;
  const ok = fieldsOk();
  btn.disabled = !ok;
  btn.textContent = t('pay.confirm');
  setNote(ok ? t('pay.ready') : '');
  markFields();
}

function renderAll(){ renderAmount(); renderPay(); renderShortfall(); renderCountdown(); window.applyI18n(); }

function compress(f){
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? resolve(b) : reject(new Error('encode failed')), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('read failed')); };
    img.src = url;
  });
}

function wireFile(){
  const drop = document.getElementById('drop'), input = document.getElementById('file'), txt = document.getElementById('dropText');
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') input.click(); });
  ['dragover','dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); });
  input.addEventListener('change', () => { if (input.files[0]) setFile(input.files[0]); });
  function setFile(f){
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { alertBox('<div class="alert err">' + t('ck.errFile') + '</div>'); return; }
    if (f.size > 12 * 1024 * 1024) { alertBox('<div class="alert err">' + t('ck.errFileBig') + '</div>'); return; }
    file = f;
    txt.innerHTML = '<strong>' + t('pay.fileOk') + '</strong><div style="font-size:12.5px;color:var(--muted);margin-top:4px">' + f.name + '</div>';
    document.getElementById('f-file').classList.remove('invalid');
    alertBox(''); markFields(); refreshBtn();
  }
}

function serverMessage(err){
  const code = err && err.data && err.data.code;
  if (code){ const key = 'srv.' + code; const msg = t(key); if (msg && msg !== key) return msg; }
  if (err && err.status) return err.message || t('srv.SERVER');
  return t('ck.netErr');
}

function resetConfirmBtn(){
  const btn = document.getElementById('confirmBtn');
  if (!btn) return;
  btn.textContent = t('pay.confirm');
  renderCountdown();
}

/* Turnstile tokens are single-use server-side, so a failed submit has to clear the
   widget or every retry is refused until the widget refreshes itself. */
function resetTurnstile(){
  try {
    if (window.turnstile && typeof window.turnstile.reset === 'function'){
      if (window.HEXA_TS_ID) window.turnstile.reset(window.HEXA_TS_ID);
      else window.turnstile.reset();
    }
  } catch (e) {}
  if (typeof window.hexaMountTurnstile === 'function'){ try { window.hexaMountTurnstile(); } catch (e) {} }
}

/* No token yet. The customer may have sent the money already, so say it in the visible
   alert and give the button back instead of leaving it spinning. */
function showTurnstileProblem(){
  alertBox('<div class="alert err">' + t('pay.tsRetry') + '</div>');
  const box = document.getElementById('payAlert');
  if (box) box.scrollIntoView({ behavior:'smooth', block:'center' });
  sending = false;
  resetConfirmBtn();
  resetTurnstile();
}

async function confirm(){
  if (sending) return;
  const problems = [];
  const sender = senderValue();
  const senderValid = senderOk();
  document.getElementById('f-sender').classList.toggle('invalid', !senderValid);
  if (!senderValid) problems.push(t(sender === '' ? 'pay.errSender' : 'pay.errSenderFmt'));
  document.getElementById('f-file').classList.toggle('invalid', !file);
  if (!file) problems.push(t('ck.errFile'));
  if (problems.length){
    alertBox('<div class="alert err"><strong>' + t('ck.errTitle') + '</strong><ul style="margin:8px 0 0;padding-inline-start:18px">' + problems.map(x => '<li>' + x + '</li>').join('') + '</ul></div>');
    return;
  }
  const tsTok = (window.turnstile && window.turnstile.getResponse()) ? window.turnstile.getResponse() : '';
  if (!tsTok){ showTurnstileProblem(); return; }
  const btn = document.getElementById('confirmBtn');
  sending = true; btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span> ' + t('pay.sending');
  try {
    const blob = await compress(file);
    const fd = new FormData();

    fd.append('turnstile', tsTok);
    fd.append('token', token);
    fd.append('method', order.method);
    fd.append('sender', sender);
    fd.append('screenshot', blob, 'transfer.jpg');
    await window.API.postForm('/api/orders/' + encodeURIComponent(ref) + '/payment', fd, {
      headers: { 'Idempotency-Key': idemKey() }, timeout: 60000
    });
    sessionStorage.removeItem('hexa_idem_pay');
    location.href = 'order.html?ref=' + encodeURIComponent(ref) + '&token=' + encodeURIComponent(token) + '&new=1';
  } catch (err) {
    alertError(serverMessage(err));
    document.getElementById('payAlert').scrollIntoView({ behavior:'smooth', block:'center' });
    sending = false; resetConfirmBtn(); resetTurnstile();
  }
}

document.addEventListener('hexa:ready', async function(){
  if (!ref || !token){
    document.querySelector('main').innerHTML = '<div class="wrap" style="padding-block:60px"><p>' + t('order.notFound') +
      ' <a href="index.html">' + t('common.home') + '</a></p></div>';
    return;
  }
  renderShortfall();
  try {
    const res = await window.API.get('/api/orders/' + encodeURIComponent(ref) + '?token=' + encodeURIComponent(token));
    order = res.order || res;
  } catch (err) {
    alertError(serverMessage(err), true);
    return;
  }
  if (order.status && order.status !== 'pending_payment' && order.status !== 'pending'){
    location.replace('order.html?ref=' + encodeURIComponent(ref) + '&token=' + encodeURIComponent(token));
    return;
  }
  try { settings = await window.API.settings(true); } catch (e) { settings = null; }
  renderAll();
  wireFile();
  document.getElementById('sender').addEventListener('input', () => { alertBox(''); markFields(); refreshBtn(); });
  document.getElementById('confirmBtn').addEventListener('click', confirm);
  timer = setInterval(() => {
    left--;
    if (left <= 0){ left = 0; clearInterval(timer); }
    renderCountdown();
  }, 1000);
});
document.addEventListener('hexa:lang', renderAll);
  function hexaMountTurnstile(){
    var el = document.getElementById('tsBox');
    if (!el || !window.turnstile || el.getAttribute('data-mounted') === '1') return;
    try {
      window.HEXA_TS_ID = window.turnstile.render(el, { sitekey: '0x4AAAAAAGpxQz1f7F6LQI87', theme: 'auto' });
      el.setAttribute('data-mounted','1');
    } catch (e) {}
  }
  window.addEventListener('load', hexaMountTurnstile);
  document.addEventListener('DOMContentLoaded', hexaMountTurnstile);
  [400, 1200, 2500, 4000].forEach(function(ms){ setTimeout(hexaMountTurnstile, ms); });
