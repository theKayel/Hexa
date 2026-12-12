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
    'cp.edit': 'Edit content',
    'cp.editTitle': 'Edit content',
    'cp.saved': 'Saved.',
    'cp.extend': 'Extend',
    'cp.end': 'End subscription',
    'cp.delete': 'Delete',
    'cp.access': 'Access link',
    'cp.newTitle': 'New client page',
    'cp.template': 'Template',
    'cp.tpl.redirect': 'Redirect to a link',
    'cp.tpl.vcard': 'Digital card',
    'cp.tpl.menu': 'Menu',
    'cp.tpl.vcard.short': 'Digital card',
    'cp.tpl.menu.short': 'Menu',
    'cp.name': 'Page name',
    'cp.nameHint': 'The name becomes the address. Renaming keeps every old link working.',
    'cp.dest': 'Destination link',
    'cp.destHint': 'Where the page sends the visitor. Must start with http:// or https://.',
    'cp.vc.name': 'Full name',
    'cp.vc.title': 'Job title (optional)',
    'cp.vc.company': 'Company (optional)',
    'cp.vc.phone': 'Phone (optional)',
    'cp.vc.email': 'Email (optional)',
    'cp.vc.website': 'Website (optional)',
    'cp.vc.address': 'Address (optional)',
    'cp.mn.title': 'Menu title',
    'cp.mn.tagline': 'Tagline (optional)',
    'cp.mn.currency': 'Currency (optional)',
    'cp.mn.phone': 'Phone (optional)',
    'cp.mn.whatsapp': 'WhatsApp (optional)',
    'cp.mn.address': 'Address (optional)',
    'cp.mn.items': 'Items',
    'cp.mn.itemsHint': 'One item per line: name | price | description. Start a line with # to open a new section.',
    'cp.mn.itemsExample': 'Espresso | 45 | Double shot\n# Cold\nIced latte | 70',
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
    'cp.endWarnPerm': 'This page has no expiry. Once it is ended it stays off until you press Resume on it. Nothing else brings it back.',
    'cp.endCheckPerm': 'I understand this page has no expiry and will stay off until I resume it.',
    'cp.resume': 'Resume',
    'cp.resumeTitle': 'Bring this page back?',
    'cp.resumeWarn': 'The page starts working again straight away, exactly as it was.',
    'cp.resumeWarnPerm': 'This page has no expiry, so it comes back with no time limit, exactly as it was.',
    'cp.resumeGo': 'Resume page',
    'cp.resumedMsg': 'Page is back.',
    'cp.a.page.resumed': 'resumed',
    'cp.a.page.content_updated': 'content updated',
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
    'cp.save': 'Save',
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
    'cp.edit': 'تعديل المحتوى',
    'cp.editTitle': 'تعديل المحتوى',
    'cp.saved': 'تم الحفظ.',
    'cp.extend': 'تمديد',
    'cp.end': 'إنهاء الاشتراك',
    'cp.delete': 'حذف',
    'cp.access': 'رابط الدخول',
    'cp.newTitle': 'صفحة عميل جديدة',
    'cp.template': 'القالب',
    'cp.tpl.redirect': 'تحويل إلى رابط',
    'cp.tpl.vcard': 'كارت رقمي',
    'cp.tpl.menu': 'منيو',
    'cp.tpl.vcard.short': 'كارت رقمي',
    'cp.tpl.menu.short': 'منيو',
    'cp.name': 'اسم الصفحة',
    'cp.nameHint': 'الاسم بيتحول لعنوان الصفحة. تغيير الاسم بيخلي كل الروابط القديمة شغالة.',
    'cp.dest': 'رابط التحويل',
    'cp.destHint': 'الرابط اللي الصفحة بتفتحه للزائر. لازم يبدأ بـ http:// أو https://.',
    'cp.vc.name': 'الاسم بالكامل',
    'cp.vc.title': 'المسمى الوظيفي (اختياري)',
    'cp.vc.company': 'الشركة (اختياري)',
    'cp.vc.phone': 'التليفون (اختياري)',
    'cp.vc.email': 'الإيميل (اختياري)',
    'cp.vc.website': 'الموقع (اختياري)',
    'cp.vc.address': 'العنوان (اختياري)',
    'cp.mn.title': 'اسم المنيو',
    'cp.mn.tagline': 'سطر تعريفي (اختياري)',
    'cp.mn.currency': 'العملة (اختياري)',
    'cp.mn.phone': 'التليفون (اختياري)',
    'cp.mn.whatsapp': 'واتساب (اختياري)',
    'cp.mn.address': 'العنوان (اختياري)',
    'cp.mn.items': 'الأصناف',
    'cp.mn.itemsHint': 'صنف في كل سطر: الاسم | السعر | الوصف. ابدأ السطر بـ # لفتح قسم جديد.',
    'cp.mn.itemsExample': 'إسبريسو | ٤٥ | جرعة مزدوجة\n# مشروبات باردة\nآيس لاتيه | ٧٠',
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
    'cp.endWarnPerm': 'الصفحة دي من غير تاريخ انتهاء. لو أنهيتها هتفضل مقفولة لحد ما تدوس «استئناف». مفيش حاجة تانية هترجّعها.',
    'cp.endCheckPerm': 'فاهم إن الصفحة دي من غير تاريخ انتهاء وهتفضل مقفولة لحد ما أعمل استئناف.',
    'cp.resume': 'استئناف',
    'cp.resumeTitle': 'نرجّع الصفحة؟',
    'cp.resumeWarn': 'الصفحة هتشتغل تاني على طول، زي ما كانت بالظبط.',
    'cp.resumeWarnPerm': 'الصفحة دي من غير تاريخ انتهاء، فهترجع من غير أي مدة، زي ما كانت بالظبط.',
    'cp.resumeGo': 'استئناف الصفحة',
    'cp.resumedMsg': 'الصفحة رجعت.',
    'cp.a.page.resumed': 'استئناف',
    'cp.a.page.content_updated': 'تعديل محتوى',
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
    'cp.save': 'حفظ',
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
    /* The server decides what live means, using the same rule the public gate
       uses, so the pill can never say Live while the page answers 410. */
    const live = !!p.live;
    return `<span class="cp-pill ${live ? 'on' : 'off'}">${esc(live ? T('cp.status.active') : T('cp.status.ended'))}</span>`;
  }

  /* One line, one meaning: "Permanent", or "left 29d 16h 47m", or "Expired". */
  function metaLabel(p){
    const expired = !p.permanent && !p.live;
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
          ${p.template === 'vcard' || p.template === 'menu' ? `<button class="icon-btn" type="button" data-act="content">${T('cp.edit')}</button>` : ''}
          <button class="icon-btn" type="button" data-act="extend">${T('cp.extend')}</button>
          ${p.status === 'ended' ? `<button class="icon-btn" type="button" data-act="resume">${T('cp.resume')}</button>` : `<button class="icon-btn" type="button" data-act="end">${T('cp.end')}</button>`}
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
    if (act === 'content') return openContent(page);
    if (act === 'extend') return openExtend(page);
    if (act === 'end') return openEnd(page);
    if (act === 'resume') return openResume(page);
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
          <option value="vcard">${T('cp.tpl.vcard')}</option>
          <option value="menu">${T('cp.tpl.menu')}</option>
        </select></div>
      <div class="field"><label for="cpName">${T('cp.name')}</label>
        <input id="cpName" type="text" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false">
        <p class="hint">${T('cp.nameHint')}</p></div>
      <div class="field" id="cpDestField"><label for="cpDest">${T('cp.dest')}</label>
        <input id="cpDest" class="cp-inp" type="url" inputmode="url" placeholder="https://" autocomplete="off" spellcheck="false" dir="ltr">
        <p class="hint">${T('cp.destHint')}</p></div>
      <div id="cpVcardFields" hidden></div>
      <div id="cpMenuFields" hidden></div>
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
    $('cpTpl').addEventListener('change', syncTemplateFields);
    syncTemplateFields();
    $('cpName').focus();
  }

  /* Show only the fields the chosen template uses. */
  function syncTemplateFields(){
    const tpl = $('cpTpl').value;
    $('cpDestField').hidden = tpl !== 'redirect';
    $('cpVcardFields').hidden = tpl !== 'vcard';
    $('cpMenuFields').hidden = tpl !== 'menu';
    if (tpl === 'vcard' && !$('cpVcardFields').dataset.built){
      $('cpVcardFields').innerHTML = contentFieldsHtml('vcard', {});
      $('cpVcardFields').dataset.built = '1';
    }
    if (tpl === 'menu' && !$('cpMenuFields').dataset.built){
      $('cpMenuFields').innerHTML = contentFieldsHtml('menu', {});
      $('cpMenuFields').dataset.built = '1';
    }
  }

  /* "name | price | description", "# Section" opens a section. */
  function parseMenuItems(text){
    const sections = [{ name: '', items: [] }];
    for (const rawLine of String(text || '').split('\n')){
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('#')){ sections.push({ name: line.replace(/^#+/, '').trim(), items: [] }); continue; }
      const parts = line.split('|');
      const name = (parts[0] || '').trim();
      if (!name) continue;
      sections[sections.length - 1].items.push({
        name,
        price: (parts[1] || '').trim(),
        desc: parts.slice(2).join('|').trim()
      });
    }
    return sections.filter(x => x.items.length);
  }

  async function createPage(){
    const tpl = $('cpTpl').value;
    const name = $('cpName').value.trim();
    const dest = $('cpDest').value.trim();
    const perm = $('cpPerm').checked;
    const err = $('cpNewErr');
    const fail = (msg) => { err.innerHTML = `<div class="alert err" style="margin-bottom:10px">${esc(msg)}</div>`; };
    err.innerHTML = '';
    if (!name){ fail(T('cp.name')); return; }
    if (tpl === 'redirect' && dest && !/^https?:\/\//i.test(dest)){ fail(T('cp.destHint')); return; }

    const payload = { template: tpl, name, permanent: perm };
    if (tpl === 'redirect'){
      payload.redirect_url = dest;
    } else {
      const c = readContentFields(tpl);
      if (c.error){ fail(c.error); return; }
      payload.content = c.value;
    }

    busy = true;
    const btn = $('cpCreate');
    btn.disabled = true; btn.textContent = T('cp.creating');
    try {
      await api('/pages', { method: 'POST', body: payload });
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

  /* The card and menu text fields, used by both the create and edit dialogs. */
  function contentFieldsHtml(tpl, c){
    c = c || {};
    if (tpl === 'vcard'){
      return `<div class="field"><label for="cpVcName">${T('cp.vc.name')}</label>
          <input id="cpVcName" type="text" maxlength="80" autocomplete="off" value="${esc(c.name || '')}"></div>
        <div class="field"><label for="cpVcTitle">${T('cp.vc.title')}</label>
          <input id="cpVcTitle" type="text" maxlength="80" autocomplete="off" value="${esc(c.title || '')}"></div>
        <div class="field"><label for="cpVcCompany">${T('cp.vc.company')}</label>
          <input id="cpVcCompany" type="text" maxlength="80" autocomplete="off" value="${esc(c.company || '')}"></div>
        <div class="field"><label for="cpVcPhone">${T('cp.vc.phone')}</label>
          <input id="cpVcPhone" type="tel" inputmode="tel" maxlength="32" autocomplete="off" dir="ltr" value="${esc(c.phone || '')}"></div>
        <div class="field"><label for="cpVcEmail">${T('cp.vc.email')}</label>
          <input id="cpVcEmail" type="email" maxlength="120" autocomplete="off" dir="ltr" value="${esc(c.email || '')}"></div>
        <div class="field"><label for="cpVcWebsite">${T('cp.vc.website')}</label>
          <input id="cpVcWebsite" type="url" inputmode="url" placeholder="https://" maxlength="300" autocomplete="off" dir="ltr" value="${esc(c.website || '')}"></div>
        <div class="field"><label for="cpVcAddress">${T('cp.vc.address')}</label>
          <input id="cpVcAddress" type="text" maxlength="200" autocomplete="off" value="${esc(c.address || '')}"></div>`;
    }
    return `<div class="field"><label for="cpMnTitle">${T('cp.mn.title')}</label>
        <input id="cpMnTitle" type="text" maxlength="80" autocomplete="off" value="${esc(c.title || '')}"></div>
      <div class="field"><label for="cpMnTagline">${T('cp.mn.tagline')}</label>
        <input id="cpMnTagline" type="text" maxlength="120" autocomplete="off" value="${esc(c.tagline || '')}"></div>
      <div class="field"><label for="cpMnCurrency">${T('cp.mn.currency')}</label>
        <input id="cpMnCurrency" type="text" maxlength="8" autocomplete="off" value="${esc(c.currency || '')}"></div>
      <div class="field"><label for="cpMnPhone">${T('cp.mn.phone')}</label>
        <input id="cpMnPhone" type="tel" inputmode="tel" maxlength="32" autocomplete="off" dir="ltr" value="${esc(c.phone || '')}"></div>
      <div class="field"><label for="cpMnWhatsapp">${T('cp.mn.whatsapp')}</label>
        <input id="cpMnWhatsapp" type="tel" inputmode="tel" maxlength="32" autocomplete="off" dir="ltr" value="${esc(c.whatsapp || '')}"></div>
      <div class="field"><label for="cpMnAddress">${T('cp.mn.address')}</label>
        <input id="cpMnAddress" type="text" maxlength="200" autocomplete="off" value="${esc(c.address || '')}"></div>
      <div class="field"><label for="cpMnItems">${T('cp.mn.items')}</label>
        <textarea id="cpMnItems" rows="8" spellcheck="false" placeholder="${esc(T('cp.mn.itemsExample'))}">${esc(menuToText(c))}</textarea>
        <p class="hint">${T('cp.mn.itemsHint')}</p></div>`;
  }

  function menuToText(c){
    if (!c || !Array.isArray(c.sections)) return '';
    const out = [];
    c.sections.forEach((s, i) => {
      if (i > 0 && s.name) out.push('#' + s.name);
      (s.items || []).forEach(it => out.push([it.name, it.price || '', it.desc || ''].join(' | ')));
    });
    return out.join('\n');
  }

  function readContentFields(tpl){
    if (tpl === 'vcard'){
      const name = $('cpVcName').value.trim();
      if (!name) return { error: T('cp.vc.name') };
      return { value: {
        name,
        title: $('cpVcTitle').value.trim(),
        company: $('cpVcCompany').value.trim(),
        phone: $('cpVcPhone').value.trim(),
        email: $('cpVcEmail').value.trim(),
        website: $('cpVcWebsite').value.trim(),
        address: $('cpVcAddress').value.trim()
      } };
    }
    const title = $('cpMnTitle').value.trim();
    if (!title) return { error: T('cp.mn.title') };
    const sections = parseMenuItems($('cpMnItems').value);
    if (!sections.length) return { error: T('cp.mn.items') };
    return { value: {
      title, tagline: $('cpMnTagline').value.trim(), currency: $('cpMnCurrency').value.trim(),
      phone: $('cpMnPhone').value.trim(), whatsapp: $('cpMnWhatsapp').value.trim(),
      address: $('cpMnAddress').value.trim(), sections
    } };
  }

  function openContent(page){
    openDlg(`
      <h3>${T('cp.editTitle')}</h3>
      <div id="cpEditFields">${contentFieldsHtml(page.template, page.content)}</div>
      <div id="cpEditErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpEditCancel">${T('cp.cancel')}</button>
        <button class="btn btn-primary" type="button" id="cpEditSave">${T('cp.save')}</button>
      </div>`);
    $('cpEditCancel').addEventListener('click', closeDlg);
    $('cpEditSave').addEventListener('click', async () => {
      const err = $('cpEditErr');
      err.innerHTML = '';
      const c = readContentFields(page.template);
      if (c.error){ err.innerHTML = `<div class="alert err" style="margin-bottom:10px">${esc(c.error)}</div>`; return; }
      const btn = $('cpEditSave');
      btn.disabled = true;
      try {
        await api('/pages/' + encodeURIComponent(page.id) + '/content', { method: 'PATCH', body: { content: c.value } });
        closeDlg(); alertBox(T('cp.saved'), 'ok'); await load();
      } catch (e){
        if (e.status !== 401){
          err.innerHTML = `<div class="alert err" style="margin-bottom:10px">${esc(e.message || T('cp.errGeneric'))}</div>`;
          btn.disabled = false;
        }
      }
    });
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
    const perm = !!page.permanent;
    openDlg(`
      <h3>${T('cp.endTitle')}</h3>
      <p style="font-size:14px;margin:0 0 6px">${T('cp.endWarn')}</p>
      ${perm ? `<div class="alert err" style="margin:0 0 10px">${T('cp.endWarnPerm')}</div>
      <div class="field"><label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;font-size:13.5px">
        <input id="cpEndCheck" type="checkbox" style="width:auto;margin-top:3px"> <span>${T('cp.endCheckPerm')}</span></label></div>` : ''}
      <div id="cpEndErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpEndCancel">${T('cp.cancel')}</button>
        <button class="btn btn-primary" type="button" id="cpEndGo"${perm ? ' disabled' : ''} style="background:var(--danger);border-color:var(--danger)">${T('cp.endGo')}</button>
      </div>`);
    $('cpEndCancel').addEventListener('click', closeDlg);
    /* A permanent page has nothing to extend, so the box has to be ticked before
       the button will do anything at all. */
    if (perm){
      $('cpEndCheck').addEventListener('change', (e) => { $('cpEndGo').disabled = !e.target.checked; });
    }
    $('cpEndGo').addEventListener('click', async () => {
      if (busy) return;
      if (perm && !$('cpEndCheck').checked) return;
      busy = true;
      try {
        await api('/pages/' + page.id + '/end', { method: 'POST' });
        closeDlg(); alertBox(T('cp.endedMsg'), 'ok'); await load();
      } catch (e){ busy = false; if (e.status !== 401) $('cpEndErr').innerHTML = `<div class="alert err" style="margin:10px 0">${esc(e.message)}</div>`; }
    });
  }

  function openResume(page){
    const perm = !!page.permanent;
    openDlg(`
      <h3>${T('cp.resumeTitle')}</h3>
      <p style="font-size:14px;margin:0 0 6px">${perm ? T('cp.resumeWarnPerm') : T('cp.resumeWarn')}</p>
      <div id="cpResErr"></div>
      <div class="cp-foot">
        <button class="btn btn-ghost" type="button" id="cpResCancel">${T('cp.cancel')}</button>
        <button class="btn btn-primary" type="button" id="cpResGo">${T('cp.resumeGo')}</button>
      </div>`);
    $('cpResCancel').addEventListener('click', closeDlg);
    $('cpResGo').addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      try {
        await api('/pages/' + page.id + '/resume', { method: 'POST' });
        closeDlg(); alertBox(T('cp.resumedMsg'), 'ok'); await load();
      } catch (e){
        busy = false;
        if (e.status !== 401) $('cpResErr').innerHTML = `<div class="alert err" style="margin:10px 0">${esc(e.message)}</div>`;
      }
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
