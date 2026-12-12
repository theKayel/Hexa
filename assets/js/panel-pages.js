/* Panel: Client pages.
   Owns one block inside the existing Manage tab: the list of client pages, the
   countdown, and the actions on them. Like panel-manage.js it brings its own
   strings, its own styles and its own markup, and touches nothing else.
   The API is the pages Worker; the panel's own session token is sent with every
   call and re-checked by the Worker against the store API. */
(function(){
  'use strict';

  const TOKEN_KEY = 'hexa_panel_token';
  const NAME_MAX = 60;
  const TICK = 30000;                  // the countdown is recomputed every 30 seconds

  const EN = {
    'cp.title': 'Client pages',
    'cp.sub': 'A page has a short code you can print on a card. The link keeps working even after you rename the page.',
    'cp.new': 'New page',
    'cp.count': 'pages',
    'cp.empty': 'No client pages yet.',
    'cp.loadErr': 'Could not load the client pages.',
    'cp.retry': 'Try again',
    'cp.permanent': 'Permanent',
    'cp.remaining': 'left',
    'cp.ended': 'Ended',
    'cp.expired': 'Expired',
    'cp.status.active': 'Active',
    'cp.status.ended': 'Ended',
    'cp.code': 'Code',
    'cp.copy': 'Copy',
    'cp.copied': 'Copied.',
    'cp.open': 'Open',
    'cp.rename': 'Rename',
    'cp.extend': 'Extend',
    'cp.end': 'End subscription',
    'cp.delete': 'Delete',
    'cp.access': 'Access link',
    'cp.newTitle': 'New client page',
    'cp.template': 'Template',
    'cp.tpl.redirect': 'Redirect to a link',
    'cp.tpl.vcard': 'Digital card (coming next)',
    'cp.tpl.menu': 'Menu (coming next)',
    'cp.tpl.vcard.short': 'Digital card',
    'cp.tpl.menu.short': 'Menu',
    'cp.name': 'Page name',
    'cp.nameHint': 'The name becomes the address. Renaming keeps every old link working.',
    'cp.dest': 'Destination link',
    'cp.destHint': 'Where the page sends the visitor. Must start with http:// or https://.',
    'cp.perm': 'Permanent subscription',
    'cp.permHint': 'On: the page never expires. Off: it starts with 30 days.',
    'cp.create': 'Create page',
    'cp.creating': 'Creating...',
    'cp.created': 'Page created.',
    'cp.renameTitle': 'Rename page',
    'cp.renameGo': 'Save name',
    'cp.renamed': 'Page renamed. The old link still works.',
    'cp.extendTitle': 'Extend subscription',
    'cp.extendHint': 'The time is added on the server, from the current expiry.',
    'cp.day': 'One day',
    'cp.week': 'One week',
    'cp.month': 'One month',
    'cp.year': 'One year',
    'cp.extended': 'Subscription extended.',
    'cp.endTitle': 'End this subscription?',
    'cp.endWarn': 'The page shows the ended message to anyone who opens it, and the destination stops working. Extending it again brings it back.',
    'cp.endGo': 'End subscription',
    'cp.endedMsg': 'Subscription ended.',
    'cp.deleteTitle': 'Delete this page?',
    'cp.deleteWarn': 'The page stops working for good and leaves this list. It stays in the database, marked deleted, and the audit log gets a page.deleted row.',
    'cp.deleteType': 'Type the page code to confirm',
    'cp.deleteGo': 'Delete page',
    'cp.deleted': 'Page deleted.',
    'cp.accessTitle': 'Access link',
    'cp.accessNone': 'This page has no access link yet.',
    'cp.accessMake': 'Create access link',
    'cp.accessRenew': 'Replace access link',
    'cp.accessWarn': 'A new link cancels the old one immediately.',
    'cp.accessMade': 'New access link created.',
    'cp.accessRedirect': 'A redirect page has no access link: there is nothing to edit.',
    'cp.cancel': 'Cancel',
    'cp.close': 'Close',
    'cp.session': 'Your session ended. Sign in again.',
    'cp.svcDown': 'The client pages service refused this request. The rest of the panel is not affected.',
    'cp.errGeneric': 'Something went wrong. Try again.',
    'cp.auditTitle': 'Recent page activity',
    'cp.a.page.created': 'created',
    'cp.a.page.renamed': 'renamed',
    'cp.a.page.extended': 'extended',
    'cp.a.page.ended': 'ended',
    'cp.a.page.deleted': 'deleted',
    'cp.a.page.token_renewed': 'new access link'
  };
  const AR = {
    'cp.title': 'صفحات العملاء',
    'cp.sub': 'كل صفحة لها كود قصير تطبعه على الكارت. الرابط بيفضل شغال حتى لو غيّرت اسم الصفحة.',
    'cp.new': 'صفحة جديدة',
    'cp.count': 'صفحة',
    'cp.empty': 'لا توجد صفحات عملاء بعد.',
    'cp.loadErr': 'تعذّر تحميل صفحات العملاء.',
    'cp.retry': 'حاول مرة أخرى',
    'cp.permanent': 'دائمة',
    'cp.remaining': 'متبقي',
    'cp.ended': 'منتهية',
    'cp.expired': 'انتهت المدة',
    'cp.status.active': 'شغالة',
    'cp.status.ended': 'منتهية',
    'cp.code': 'الكود',
    'cp.copy': 'نسخ',
    'cp.copied': 'تم النسخ.',
    'cp.open': 'فتح',
    'cp.rename': 'تغيير الاسم',
    'cp.extend': 'تمديد',
    'cp.end': 'إنهاء الاشتراك',
    'cp.delete': 'حذف',
    'cp.access': 'رابط الدخول',
    'cp.newTitle': 'صفحة عميل جديدة',
    'cp.template': 'القالب',
    'cp.tpl.redirect': 'تحويل إلى رابط',
    'cp.tpl.vcard': 'كارت رقمي (المرحلة الجاية)',
    'cp.tpl.menu': 'منيو (المرحلة الجاية)',
    'cp.tpl.vcard.short': 'كارت رقمي',
    'cp.tpl.menu.short': 'منيو',
    'cp.name': 'اسم الصفحة',
    'cp.nameHint': 'الاسم بيتحول لعنوان الصفحة. تغيير الاسم بيخلي كل الروابط القديمة شغالة.',
    'cp.dest': 'رابط التحويل',
    'cp.destHint': 'الرابط اللي الصفحة بتفتحه للزائر. لازم يبدأ بـ http:// أو https://.',
    'cp.perm': 'اشتراك دائم',
    'cp.permHint': 'مفعّل: الصفحة مش بتنتهي. مقفول: تبدأ بـ 30 يوم.',
    'cp.create': 'إنشاء الصفحة',
    'cp.creating': 'جاري الإنشاء...',
    'cp.created': 'تم إنشاء الصفحة.',
    'cp.renameTitle': 'تغيير اسم الصفحة',
    'cp.renameGo': 'حفظ الاسم',
    'cp.renamed': 'تم تغيير الاسم. الرابط القديم لسه شغال.',
    'cp.extendTitle': 'تمديد الاشتراك',
    'cp.extendHint': 'المدة بتتضاف على السيرفر من تاريخ الانتهاء الحالي.',
    'cp.day': 'يوم',
    'cp.week': 'أسبوع',
    'cp.month': 'شهر',
    'cp.year': 'سنة',
    'cp.extended': 'تم تمديد الاشتراك.',
    'cp.endTitle': 'إنهاء الاشتراك؟',
    'cp.endWarn': 'الصفحة هتورّي رسالة انتهاء الاشتراك لأي حد يفتحها، والتحويل هيتوقف. لو مدّدتها تاني هترجع.',
    'cp.endGo': 'إنهاء الاشتراك',
    'cp.endedMsg': 'تم إنهاء الاشتراك.',
    'cp.deleteTitle': 'حذف الصفحة؟',
    'cp.deleteWarn': 'الصفحة هتتوقف نهائياً وتخرج من القائمة. بتفضل في قاعدة البيانات متعلّمة كمحذوفة، وسجل التغييرات بياخد سطر page.deleted.',
    'cp.deleteType': 'اكتب كود الصفحة للتأكيد',
    'cp.deleteGo': 'حذف الصفحة',
    'cp.deleted': 'تم حذف الصفحة.',
    'cp.accessTitle': 'رابط الدخول',
    'cp.accessNone': 'الصفحة لسه ملهاش رابط دخول.',
    'cp.accessMake': 'إنشاء رابط دخول',
    'cp.accessRenew': 'استبدال رابط الدخول',
    'cp.accessWarn': 'الرابط الجديد بيلغي القديم فوراً.',
    'cp.accessMade': 'تم إنشاء رابط دخول جديد.',
    'cp.accessRedirect': 'صفحة التحويل ملهاش رابط دخول: مفيش حاجة تتعدّل.',
    'cp.cancel': 'إلغاء',
    'cp.close': 'إغلاق',
    'cp.session': 'انتهت الجلسة. سجّل الدخول تاني.',
    'cp.svcDown': 'خدمة صفحات العملاء رفضت الطلب. باقي اللوحة مش متأثر.',
    'cp.errGeneric': 'حصل خطأ. حاول تاني.',
    'cp.auditTitle': 'آخر حركة على الصفحات',
    'cp.a.page.created': 'إنشاء',
    'cp.a.page.renamed': 'تغيير اسم',
    'cp.a.page.extended': 'تمديد',
    'cp.a.page.ended': 'إنهاء',
    'cp.a.page.deleted': 'حذف',
    'cp.a.page.token_renewed': 'رابط دخول جديد'
  };
  if (window.I18N && window.I18N.en) Object.assign(window.I18N.en, EN);
  if (window.I18N && window.I18N.ar) Object.assign(window.I18N.ar, AR);
  const T = k => (window.t ? window.t(k) : k);

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const token = () => sessionStorage.getItem(TOKEN_KEY) || '';
  const base = () => String((window.HEXA_CONFIG && window.HEXA_CONFIG.pagesBase) || '').replace(/\/+$/, '');
  const isAr = () => !!((window.I18N && window.I18N.current === 'ar'));

  let pages = [];
  let loading = false;
  let ticker = null;
  let busy = false;

  /* ---------- api ----------
     A refusal from the pages Worker is never a reason to sign the panel out. The
     panel's own session belongs to the store API; this block reports its own
     trouble inside its own card and leaves the rest of the panel signed in. */
  function sessionEnded(){
    alertBox(T('cp.svcDown'), 'err');
  }
  async function api(path, opts){
    opts = opts || {};
    const r = await fetch(base() + '/__pages/api' + path, {
      method: opts.method || 'GET',
      headers: Object.assign({ 'Content-Type': 'application/json' }, token() ? { Authorization: 'Bearer ' + token() } : {}),
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      mode: 'cors',
      cache: 'no-store'
    });
    if (r.status === 401){
      const err = new Error(T('cp.session'));
      err.status = 401;
      err.local = true;              // this block's problem, not the panel's
      throw err;
    }
    let data = null;
    try { data = await r.json(); } catch (e) {}
    if (!r.ok){
      const err = new Error((data && data.error) || T('cp.errGeneric'));
      err.status = r.status; err.field = data && data.field; err.code = data && data.code;
      throw err;
    }
    return data;
  }

  /* ---------- countdown ---------- */
  function remain(ms){
    if (ms == null) return T('cp.permanent');
    if (ms <= 0) return T('cp.expired');
    const m = Math.floor(ms / 60000);
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    /* Arabic keeps its own digits and words, the way the store does. */
    if (isAr()){
      const n = x => (window.num ? window.num(String(x)) : String(x));
      const parts = [];
      if (d) parts.push(n(d) + ' يوم');
      if (h) parts.push(n(h) + ' ساعة');
      if (mi) parts.push(n(mi) + ' دقيقة');
      return parts.length ? parts.join(' ') : 'أقل من دقيقة';
    }
    if (d > 0) return d + 'd ' + h + 'h ' + mi + 'm';
    if (h > 0) return h + 'h ' + mi + 'm';
    if (mi > 0) return mi + 'm';
    return '<1m';
  }
  function tick(){
    if (!pages.length) return;
    const now = Date.now();
    document.querySelectorAll('#cpList [data-exp]').forEach(el => {
      const exp = el.getAttribute('data-exp');
      const perm = el.getAttribute('data-perm') === '1';
      if (perm){ el.textContent = T('cp.permanent'); return; }
      const ms = Number(exp) - now;
      el.textContent = remain(ms);
      el.classList.toggle('cp-warn', ms > 0 && ms < 3 * 86400000);
      el.classList.toggle('cp-dead', ms <= 0);
    });
  }

  /* ---------- styles ---------- */
  function injectStyles(){
    if ($('cpStyles')) return;
    const st = document.createElement('style');
    st.id = 'cpStyles';
    st.textContent = `
      #cpBlock{margin-top:34px;border-top:1px solid var(--line);padding-top:24px}
      .cp-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .cp-head h2{font-size:19px;margin:0}
      .cp-sub{font-size:13px;color:var(--muted);margin:6px 0 14px;max-width:640px}
      .cp-list{display:grid;gap:12px}
      .cp-row{border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:14px}
      .cp-row-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .cp-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:19px;font-weight:700;letter-spacing:2px}
      .cp-url{font-size:12.5px;color:var(--muted);word-break:break-all;margin-top:6px;direction:ltr;text-align:left}
      .cp-meta{display:flex;gap:16px;flex-wrap:wrap;margin-top:10px;font-size:13px}
      .cp-meta b{font-weight:700}
      .cp-warn{color:#b45309}
      .cp-dead{color:var(--danger)}
      .cp-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
      .cp-actions .icon-btn,.cp-actions .btn{height:38px;padding:0 12px;font-size:13.5px}
      .cp-pill{font-size:12px;padding:3px 9px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
      .cp-pill.on{color:#0a7a3d;border-color:#0a7a3d33;background:#0a7a3d14}
      .cp-pill.off{color:var(--danger);border-color:var(--danger);background:transparent}
      #cpDlg{position:fixed;inset:0;background:rgba(4,10,22,.6);z-index:95;display:none;align-items:center;justify-content:center;padding:16px}
      #cpDlg.on{display:flex}
      .cp-sheet{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px;max-width:480px;width:100%;box-shadow:var(--shadow);max-height:92vh;overflow:auto}
      .cp-sheet h3{margin:0 0 12px;font-size:18px}
      .cp-sheet .field{margin-bottom:12px}
      .cp-sheet .hint{font-size:12.5px;color:var(--muted);margin:4px 0 0}
      .cp-foot{display:flex;gap:10px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
      .cp-tok{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:15px;word-break:break-all;background:var(--bg,#f4f7fd);border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 0;direction:ltr;text-align:left}
      .cp-ext{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      #cpDlgBody input.cp-inp{width:100%;box-sizing:border-box;height:44px;padding:0 12px;border:1px solid var(--line);
        border-radius:10px;background:var(--surface);color:var(--text);font:inherit;font-size:15px}
      .cp-audit{font-size:12.5px;color:var(--muted);margin-top:16px}
      .cp-audit li{margin:2px 0}
      @media(max-width:520px){.cp-ext{grid-template-columns:1fr}}
    `;
    document.head.appendChild(st);
  }

  /* ---------- markup ---------- */
  function build(){
    const sec = $('tab-manage');
    /* Wait for the products block: panel-manage.js owns the section and fills it
       once, so appending before that would be wiped by its own build. */
    if (!sec || !$('mgList') || $('cpBlock')) return;
    const block = document.createElement('div');
    block.id = 'cpBlock';
    block.innerHTML = `
      <div class="cp-head">
        <h2 data-i18n="cp.title">${T('cp.title')}</h2>
        <span class="pill" id="cpCount" style="display:none"></span>
        <div class="spacer"></div>
        <button class="btn btn-primary" type="button" id="cpNew">${T('cp.new')}</button>
      </div>
      <p class="hint cp-sub">${T('cp.sub')}</p>
      <div id="cpAlert"></div>
      <div id="cpList" class="cp-list"></div>
      <div id="cpAuditBox"></div>`;
    sec.appendChild(block);

    const dlg = document.createElement('div');
    dlg.id = 'cpDlg';
    dlg.innerHTML = `<div class="cp-sheet" role="dialog" aria-modal="true"><div id="cpDlgBody"></div></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg) closeDlg(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && dlg.classList.contains('on')) closeDlg(); });
    $('cpNew').addEventListener('click', openNew);
  }

  function closeDlg(){
    const d = $('cpDlg');
    if (d) d.classList.remove('on');
    const b = $('cpDlgBody');
    if (b) b.innerHTML = '';
    busy = false;
  }
  function openDlg(html){
    $('cpDlgBody').innerHTML = html;
    $('cpDlg').classList.add('on');
  }
  function alertBox(msg, kind){
    const box = $('cpAlert');
    if (!box) return;
    box.innerHTML = msg ? `<div class="alert ${kind === 'ok' ? 'ok' : 'err'}" style="margin:10px 0">${esc(msg)}</div>` : '';
    if (msg && kind === 'ok') setTimeout(() => { if (box.textContent.trim() === msg) box.innerHTML = ''; }, 4000);
  }

  /* ---------- list ---------- */
  async function load(){
    if (loading) return;
    /* No token yet means the panel has not finished signing in. Asking now would
       only earn a 401 and paint an error over a page that is still loading. */
    if (!token()) return;
    loading = true;
    try {
      const d = await api('/pages');
      pages = d.pages || [];
      renderList();
      loadAudit();
    } catch (e){
      if (e.status === 401){ alertBox(T('cp.svcDown'), 'err'); return; }
      const box = $('cpList');
      if (box) box.innerHTML = `<div class="alert err">${esc(e.message || T('cp.loadErr'))}
        <button class="icon-btn" type="button" id="cpRetry" style="margin-${isAr() ? 'right' : 'left'}:10px">${T('cp.retry')}</button></div>`;
      const r = $('cpRetry');
      if (r) r.addEventListener('click', load);
    } finally { loading = false; }
  }

  function statusPill(p){
    const live = p.status === 'active' && (p.permanent || (p.expires_at || 0) > Date.now());
    return `<span class="cp-pill ${live ? 'on' : 'off'}">${esc(live ? T('cp.status.active') : T('cp.status.ended'))}</span>`;
  }

  /* One line, one meaning: "Permanent", or "left 29d 16h 47m", or "Expired". */
  function metaLabel(p){
    const expired = !p.permanent && (p.expires_at || 0) <= Date.now();
    const attrs = `data-exp="${p.expires_at == null ? '' : esc(p.expires_at)}" data-perm="${p.permanent ? '1' : '0'}"`;
    if (p.permanent) return `<b ${attrs}>${esc(T('cp.permanent'))}</b>`;
    const label = expired ? '' : T('cp.remaining');
    return (label ? esc(label) + ' ' : '') +
      `<b ${attrs} class="${expired ? 'cp-dead' : ''}">${esc(remain((p.expires_at || 0) - Date.now()))}</b>`;
  }

  function templateLabel(p){
    if (p.template === 'redirect') return T('cp.tpl.redirect');
    if (p.template === 'vcard') return T('cp.tpl.vcard.short');
    if (p.template === 'menu') return T('cp.tpl.menu.short');
    return p.template;
  }

  function renderList(){
    const box = $('cpList');
    if (!box) return;
    const cnt = $('cpCount');
    if (cnt){
      cnt.style.display = pages.length ? '' : 'none';
      cnt.textContent = pages.length + ' ' + T('cp.count');
    }
    if (!pages.length){
      box.innerHTML = `<div class="hint" style="border:1px dashed var(--line);border-radius:14px;padding:18px;text-align:center">${T('cp.empty')}</div>`;
      return;
    }
    box.innerHTML = pages.map(p => `
      <div class="cp-row" data-id="${esc(p.id)}">
        <div class="cp-row-top">
          <span class="cp-code">${esc(p.code)}</span>
          ${statusPill(p)}
          <div class="spacer"></div>
          <button class="icon-btn" type="button" data-act="copy" data-code="${esc(p.code)}" title="${T('cp.copy')}">${T('cp.copy')}</button>
          <a class="icon-btn" href="${esc(p.url)}" target="_blank" rel="noopener">${T('cp.open')}</a>
        </div>
        <div class="cp-url">${esc(p.url)}</div>
        <div class="cp-meta">
          <span>${metaLabel(p)}</span>
          <span>${esc(templateLabel(p))}</span>
        </div>
        <div class="cp-actions">
          <button class="icon-btn" type="button" data-act="rename">${T('cp.rename')}</button>
          <button class="icon-btn" type="button" data-act="extend">${T('cp.extend')}</button>
          <button class="icon-btn" type="button" data-act="end">${T('cp.end')}</button>
          ${p.template === 'redirect' ? '' : `<button class="icon-btn" type="button" data-act="access">${T('cp.access')}</button>`}
          <button class="icon-btn" type="button" data-act="delete" style="color:var(--danger)">${T('cp.delete')}</button>
        </div>
      </div>`).join('');
    box.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', onRowAction));
    tick();
  }

  async function loadAudit(){
    const box = $('cpAuditBox');
    if (!box) return;
    try {
      const d = await api('/audit?limit=8');
      const rows = d.entries || [];
      if (!rows.length){ box.innerHTML = ''; return; }
      box.innerHTML = `<div class="cp-audit"><b>${T('cp.auditTitle')}</b><ul style="margin:6px 0 0;padding-${isAr() ? 'right' : 'left'}:18px">` +
        rows.map(r => `<li>${esc(new Date(Number(r.created_at)).toLocaleString(isAr() ? 'ar-EG' : 'en-GB'))} — ${esc(T('cp.a.' + r.action))}${r.actor ? ' · ' + esc(r.actor) : ''}</li>`).join('') +
        '</ul></div>';
    } catch (e) { box.innerHTML = ''; }
  }

  /* ---------- actions ---------- */
  function onRowAction(e){
    const btn = e.currentTarget;
    const id = btn.closest('.cp-row').getAttribute('data-id');
    const page = pages.find(p => p.id === id);
    if (!page) return;
    const act = btn.getAttribute('data-act');
    if (act === 'copy'){ copyText(page.url); return; }
    if (act === 'rename') return openRename(page);
    if (act === 'extend') return openExtend(page);
    if (act === 'end') return openEnd(page);
    if (act === 'delete') return openDelete(page);
    if (act === 'access') return openAccess(page);
  }

  function copyText(text){
    const done = () => window.toast(T('cp.copied'));
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done){
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(ta);
  }

  function openNew(){
    openDlg(`
      <h3>${T('cp.newTitle')}</h3>
      <div class="field"><label for="cpTpl">${T('cp.template')}</label>
        <select id="cpTpl">
          <option value="redirect">${T('cp.tpl.redirect')}</option>
          <option value="vcard" disabled>${T('cp.tpl.vcard')}</option>
          <option value="menu" disabled>${T('cp.tpl.menu')}</option>
        </select></div>
      <div class="field"><label for="cpName">${T('cp.name')}</label>
        <input id="cpName" type="text" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false">
        <p class="hint">${T('cp.nameHint')}</p></div>
      <div class="field" id="cpDestField"><label for="cpDest">${T('cp.dest')}</label>
        <input id="cpDest" class="cp-inp" type="url" inputmode="url" placeholder="https://" autocomplete="off" spellcheck="false" dir="ltr">
        <p class="hint">${T('cp.destHint')}</p></div>
      <div class="field"><label style="display:flex;align-items:center;gap:8px;cursor:pointer">
          <input id="cpPerm" type="checkbox" checked style="width:auto"> ${T('cp.perm')}</label>
        <p class="hint">${T('cp.permHint')}</p></div>
      <div id="cpNewErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpCancel">${T('cp.cancel')}</button>
        <button class="btn btn-primary" type="button" id="cpCreate">${T('cp.create')}</button>
      </div>`);
    $('cpCancel').addEventListener('click', closeDlg);
    $('cpCreate').addEventListener('click', createPage);
    $('cpName').focus();
  }

  async function createPage(){
    const name = $('cpName').value.trim();
    const dest = $('cpDest').value.trim();
    const perm = $('cpPerm').checked;
    const err = $('cpNewErr');
    err.innerHTML = '';
    if (!name){ err.innerHTML = `<div class="alert err" style="margin-bottom:10px">${T('cp.name')}</div>`; return; }
    if (dest && !/^https?:\/\//i.test(dest)){ err.innerHTML = `<div class="alert err" style="margin-bottom:10px">${T('cp.destHint')}</div>`; return; }
    busy = true;
    const btn = $('cpCreate');
    btn.disabled = true; btn.textContent = T('cp.creating');
    try {
      await api('/pages', { method: 'POST', body: { template: 'redirect', name, permanent: perm, redirect_url: dest } });
      closeDlg();
      alertBox(T('cp.created'), 'ok');
      await load();
    } catch (e){
      if (e.status !== 401){
        err.innerHTML = `<div class="alert err" style="margin-bottom:10px">${esc(e.message || T('cp.errGeneric'))}</div>`;
        btn.disabled = false; btn.textContent = T('cp.create'); busy = false;
      }
    }
  }

  function openRename(page){
    openDlg(`
      <h3>${T('cp.renameTitle')}</h3>
      <div class="field"><label for="cpRName">${T('cp.name')}</label>
        <input id="cpRName" type="text" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" value="${esc(page.slug)}">
        <p class="hint">${T('cp.nameHint')}</p></div>
      <div id="cpRErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpRCancel">${T('cp.cancel')}</button>
        <button class="btn btn-primary" type="button" id="cpRGo">${T('cp.renameGo')}</button>
      </div>`);
    $('cpRCancel').addEventListener('click', closeDlg);
    $('cpRGo').addEventListener('click', async () => {
      const name = $('cpRName').value.trim();
      if (!name) return;
      try {
        await api('/pages/' + page.id, { method: 'PATCH', body: { name } });
        closeDlg(); alertBox(T('cp.renamed'), 'ok'); await load();
      } catch (e){ if (e.status !== 401) $('cpRErr').innerHTML = `<div class="alert err" style="margin-bottom:10px">${esc(e.message)}</div>`; }
    });
  }

  function openExtend(page){
    openDlg(`
      <h3>${T('cp.extendTitle')}</h3>
      <p class="hint" style="margin:0 0 12px">${T('cp.extendHint')}</p>
      <div class="cp-ext">
        <button class="btn btn-ghost" type="button" data-unit="day">${T('cp.day')}</button>
        <button class="btn btn-ghost" type="button" data-unit="week">${T('cp.week')}</button>
        <button class="btn btn-ghost" type="button" data-unit="month">${T('cp.month')}</button>
        <button class="btn btn-ghost" type="button" data-unit="year">${T('cp.year')}</button>
      </div>
      <div id="cpEErr"></div>
      <div class="cp-foot"><button class="btn btn-ghost" type="button" id="cpECancel">${T('cp.cancel')}</button></div>`);
    $('cpECancel').addEventListener('click', closeDlg);
    $('cpDlgBody').querySelectorAll('[data-unit]').forEach(b => b.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      try {
        await api('/pages/' + page.id + '/extend', { method: 'POST', body: { unit: b.getAttribute('data-unit') } });
        closeDlg(); alertBox(T('cp.extended'), 'ok'); await load();
      } catch (e){ busy = false; if (e.status !== 401) $('cpEErr').innerHTML = `<div class="alert err" style="margin:10px 0">${esc(e.message)}</div>`; }
    }));
  }

  function openEnd(page){
    openDlg(`
      <h3>${T('cp.endTitle')}</h3>
      <p style="font-size:14px;margin:0 0 6px">${T('cp.endWarn')}</p>
      <div id="cpEndErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpEndCancel">${T('cp.cancel')}</button>
        <button class="btn btn-primary" type="button" id="cpEndGo" style="background:var(--danger);border-color:var(--danger)">${T('cp.endGo')}</button>
      </div>`);
    $('cpEndCancel').addEventListener('click', closeDlg);
    $('cpEndGo').addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      try {
        await api('/pages/' + page.id + '/end', { method: 'POST' });
        closeDlg(); alertBox(T('cp.endedMsg'), 'ok'); await load();
      } catch (e){ busy = false; if (e.status !== 401) $('cpEndErr').innerHTML = `<div class="alert err" style="margin:10px 0">${esc(e.message)}</div>`; }
    });
  }

  function openDelete(page){
    openDlg(`
      <h3>${T('cp.deleteTitle')}</h3>
      <p class="mono" style="margin:0 0 8px;font-weight:700;letter-spacing:2px">${esc(page.code)}</p>
      <p style="font-size:14px;margin:0 0 12px">${T('cp.deleteWarn')}</p>
      <div class="field"><label for="cpDelCode">${T('cp.deleteType')}</label>
        <input id="cpDelCode" type="text" autocomplete="off" spellcheck="false" autocapitalize="characters" dir="ltr" maxlength="12"></div>
      <div id="cpDelErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpDelCancel">${T('cp.cancel')}</button>
        <button class="btn btn-primary" type="button" id="cpDelGo" style="background:var(--danger);border-color:var(--danger)">${T('cp.deleteGo')}</button>
      </div>`);
    $('cpDelCancel').addEventListener('click', closeDlg);
    $('cpDelCode').focus();
    $('cpDelGo').addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      try {
        await api('/pages/' + page.id, { method: 'DELETE', body: { confirm: $('cpDelCode').value.trim() } });
        closeDlg(); alertBox(T('cp.deleted'), 'ok'); await load();
      } catch (e){
        busy = false;
        if (e.status !== 401) $('cpDelErr').innerHTML = `<div class="alert err" style="margin:10px 0">${esc(e.message)}</div>`;
      }
    });
  }

  async function openAccess(page){
    openDlg(`<h3>${T('cp.accessTitle')}</h3><p class="hint">${T('cp.loadErr')}</p>`);
    let d = null;
    try { d = await api('/pages/' + page.id + '/token'); }
    catch (e){ if (e.status !== 401) openDlg(`<h3>${T('cp.accessTitle')}</h3><div class="alert err">${esc(e.message)}</div>`); return; }
    const tok = d && d.token;
    openDlg(`
      <h3>${T('cp.accessTitle')}</h3>
      ${tok
        ? `<div class="cp-tok" id="cpTokVal">${esc(d.access_url || tok)}</div>
           <div class="cp-foot" style="justify-content:flex-start">
             <button class="icon-btn" type="button" id="cpTokCopy">${T('cp.copy')}</button>
           </div>`
        : `<p class="hint">${T('cp.accessNone')}</p>`}
      <p class="hint" style="margin-top:12px">${T('cp.accessWarn')}</p>
      <div id="cpTokErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpTokClose">${T('cp.close')}</button>
        <button class="btn btn-primary" type="button" id="cpTokNew">${tok ? T('cp.accessRenew') : T('cp.accessMake')}</button>
      </div>`);
    $('cpTokClose').addEventListener('click', closeDlg);
    const c = $('cpTokCopy');
    if (c) c.addEventListener('click', () => copyText(d.access_url || tok));
    $('cpTokNew').addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await api('/pages/' + page.id + '/token/renew', { method: 'POST' });
        closeDlg(); alertBox(T('cp.accessMade'), 'ok');
        await load();
        const fresh = pages.find(p => p.id === page.id);
        if (fresh) openAccess(fresh);
        return r;
      } catch (e){
        busy = false;
        if (e.status !== 401) $('cpTokErr').innerHTML = `<div class="alert err" style="margin:10px 0">${esc(e.message)}</div>`;
      }
    });
  }

  /* ---------- boot ---------- */
  function startTicker(){
    if (ticker) return;
    ticker = setInterval(tick, TICK);
  }

  function refreshLabels(){
    const h = document.querySelector('#cpBlock h2');
    if (h) h.textContent = T('cp.title');
    const nb = $('cpNew');
    if (nb) nb.textContent = T('cp.new');
    const sb = document.querySelector('#cpBlock .cp-sub');
    if (sb) sb.textContent = T('cp.sub');
    renderList();
    loadAudit();
  }

  function boot(){
    injectStyles();
    build();
    if (!$('cpBlock')) setTimeout(boot, 400);
    if ($('cpBlock')){
      startTicker();
      const sec = $('tab-manage');
      if (sec && !sec.hidden) load();
      /* The Manage tab is opened by panel-manage.js, which does not know about this
         block: load whenever the section becomes visible. */
      if (window.MutationObserver && sec){
        new MutationObserver(() => { if (!sec.hidden) load(); })
          .observe(sec, { attributes: true, attributeFilter: ['hidden'] });
      }
    }
    document.addEventListener('hexa:lang', refreshLabels);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  document.addEventListener('hexa:ready', boot);
})();
