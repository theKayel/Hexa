/* Panel: Manage products.
   This file owns the whole section: its strings, its markup, its tab button and its
   behaviour. It edits nothing else in the panel, so the nav work, panel.js and
   panel/index.html stay untouched. It needs assets/css/panel-manage.css, which it
   links itself at boot. */
(function(){
  'use strict';

  const TOKEN_KEY = 'hexa_panel_token';
  const NAME_MAX = 60;
  const PRICE_MAX = 99999;
  const DESC_MAX = 800;
  const REASON_MAX = 200;

  /* ---------- strings ----------
     Merged into the panel's dictionaries so the language toggle keeps working
     without editing i18n.js. */
  const EN = {
    'panel.mgTab':'Manage',
    'panel.mgTitle':'Products',
    'panel.mgSub':'Tap a product to edit its name and price.',
    'panel.mgCount':'products',
    'panel.mgEdit':'Edit',
    'panel.mgEmpty':'No products yet.',
    'panel.mgLoadErr':'Could not load the products.',
    'panel.mgRetry':'Try again',
    'panel.mgEditTitle':'Edit product',
    'panel.mgAddTitle':'New product',
    'panel.mgAdd':'Add product',
    'panel.mgAdded':'Product added.',
    'panel.mgName':'Name',
    'panel.mgPrice':'Price (EGP)',
    'panel.mgQuote':'Quoted on request',
    'panel.mgPriceNote':'This product has no fixed price: it is quoted on request.',
    'panel.mgNoChange':'Nothing changed.',
    'panel.mgDesc':'Description',
    'panel.mgDescHint':'Shown on the product page. 800 characters at most.',
    'panel.mgDescLong':'Keep the description to 800 characters or fewer.',
    'panel.mgDelete':'Delete',
    'panel.mgDeleteQ':'Delete this product?',
    'panel.mgDeleteWarn':'It is hidden from the shop and marked deleted. The panel cannot undo it.',
    'panel.mgDelConfirm':'Delete product',
    'panel.mgDeleted':'Product deleted.',
    'panel.mgReason':'Reason (optional)',
    'panel.mgDeletedBadge':'Deleted',
    'panel.mgSave':'Save',
    'panel.mgSaving':'Saving...',
    'panel.mgCancel':'Cancel',
    'panel.mgClose':'Close',
    'panel.mgSaved':'Product saved.',
    'panel.mgNameReq':'Enter a name.',
    'panel.mgNameLong':'Keep the name to 60 characters or fewer.',
    'panel.mgPriceReq':'Enter a price.',
    'panel.mgPriceBad':'Use a whole number of EGP from 1 to 99,999.',
    'panel.mgDiscard':'You have unsaved changes. Discard them?',
    'panel.mgSession':'Your session ended. Sign in again.',
    'panel.mgId':'ID'
  };
  const AR = {
    'panel.mgTab':'إدارة',
    'panel.mgTitle':'المنتجات',
    'panel.mgSub':'اضغط على منتج لتعديل اسمه وسعره.',
    'panel.mgCount':'منتج',
    'panel.mgEdit':'تعديل',
    'panel.mgEmpty':'لا توجد منتجات بعد.',
    'panel.mgLoadErr':'تعذّر تحميل المنتجات.',
    'panel.mgRetry':'حاول مرة أخرى',
    'panel.mgEditTitle':'تعديل المنتج',
    'panel.mgAddTitle':'منتج جديد',
    'panel.mgAdd':'إضافة منتج',
    'panel.mgAdded':'تمت إضافة المنتج.',
    'panel.mgName':'الاسم',
    'panel.mgPrice':'السعر (ج.م)',
    'panel.mgQuote':'يُسعَّر عند الطلب',
    'panel.mgPriceNote':'هذا المنتج بلا سعر ثابت: يُسعَّر عند الطلب.',
    'panel.mgNoChange':'لا يوجد تغيير.',
    'panel.mgDesc':'الوصف',
    'panel.mgDescHint':'يظهر في صفحة المنتج. 800 حرف كحد أقصى.',
    'panel.mgDescLong':'اجعل الوصف 800 حرف أو أقل.',
    'panel.mgDelete':'حذف',
    'panel.mgDeleteQ':'حذف هذا المنتج؟',
    'panel.mgDeleteWarn':'سيُخفى من المتجر ويُعلَّم كمحذوف. لا يمكن التراجع من اللوحة.',
    'panel.mgDelConfirm':'حذف المنتج',
    'panel.mgDeleted':'تم حذف المنتج.',
    'panel.mgReason':'السبب (اختياري)',
    'panel.mgDeletedBadge':'محذوف',
    'panel.mgSave':'حفظ',
    'panel.mgSaving':'جارٍ الحفظ...',
    'panel.mgCancel':'إلغاء',
    'panel.mgClose':'إغلاق',
    'panel.mgSaved':'تم حفظ المنتج.',
    'panel.mgNameReq':'أدخل الاسم.',
    'panel.mgNameLong':'اجعل الاسم 60 حرفاً أو أقل.',
    'panel.mgPriceReq':'أدخل السعر.',
    'panel.mgPriceBad':'استخدم رقماً صحيحاً من 1 إلى 99,999 ج.م.',
    'panel.mgDiscard':'لديك تغييرات غير محفوظة. تريد تجاهلها؟',
    'panel.mgSession':'انتهت الجلسة. سجّل الدخول مرة أخرى.',
    'panel.mgId':'المعرّف'
  };
  if (window.I18N && window.I18N.en) Object.assign(window.I18N.en, EN);
  if (window.I18N && window.I18N.ar) Object.assign(window.I18N.ar, AR);

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const T = k => (window.t ? window.t(k) : k);

  let products = [];
  let loading = false;
  let editing = null;      // the product open in the editor, or null
  let editorMode = 'edit';  // 'edit' or 'new'
  let saving = false;
  let dirty = false;
  let tabBtn = null;

  /* ---------- api ---------- */
  function token(){ return sessionStorage.getItem(TOKEN_KEY) || ''; }

  /* The session lives in panel.js. When it is gone, go through the panel's own
     sign-out so the login form comes back instead of leaving a dead screen. */
  function sessionEnded(){
    closeEditor(true);
    window.toast(T('panel.mgSession'));
    const b = $('logoutBtn');
    if (b) b.click();
    else { sessionStorage.removeItem(TOKEN_KEY); location.reload(); }
  }

  async function api(path, opts){
    opts = opts || {};
    const r = await fetch(window.API.base + path, {
      method: opts.method || 'GET',
      headers: Object.assign({ 'Content-Type': 'application/json' }, token() ? { Authorization: 'Bearer ' + token() } : {}),
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      mode: 'cors',
      cache: 'no-store'
    });
    if (r.status === 401){ sessionEnded(); throw new Error(T('panel.mgSession')); }
    let data = null;
    try { data = await r.json(); } catch (e) { /* an empty body is fine */ }
    if (!r.ok){
      const err = new Error((data && data.error) || ('HTTP ' + r.status));
      err.status = r.status;
      err.code = (data && data.code) || '';
      err.field = (data && data.field) || '';
      throw err;
    }
    return data || {};
  }

  /* The product object, with the obvious variants tolerated so a small difference in
     field naming cannot blank the screen. */
  function norm(p){
    p = p || {};
    const raw = p.price;
    const n = Number(raw);
    return {
      id: String(p.id || ''),
      name: String(p.name || ''),
      name_ar: String(p.name_ar || ''),
      /* A contact product has no fixed price at all: keep the null, do not turn it
         into a zero that a later save would try to write back. */
      price: (raw === null || raw === undefined || raw === '') ? null : (isFinite(n) ? n : null),
      type: String(p.type || ''),
      description: String(p.description != null ? p.description : ''),
      description_ar: String(p.description_ar || ''),
      active: p.active !== false,
      sort: Number(p.sort) || 0,
      photo_version: Number(p.photo_version) || 0,
      updated_at: String(p.updated_at || '')
    };
  }

  function priceLabel(n){
    if (n === null) return T('panel.mgQuote');
    return window.money ? window.money(n) : n + ' EGP';
  }

  /* ---------- markup ---------- */
  function build(){
    if ($('tab-manage') || !$('appView')) return;
    const sec = document.createElement('section');
    sec.id = 'tab-manage';
    sec.hidden = true;
    sec.innerHTML = `
      <div class="mg-head">
        <h2 data-i18n="panel.mgTitle">Products</h2>
        <span class="pill" id="mgCount" style="display:none"></span>
        <div class="spacer"></div>
        <button class="btn btn-primary mg-newbtn" type="button" id="mgNew" data-i18n="panel.mgAdd">Add product</button>
      </div>
      <p class="hint mg-sub" data-i18n="panel.mgSub"></p>
      <div id="mgAlert"></div>
      <div id="mgList" class="mg-list"></div>`;
    $('appView').appendChild(sec);

    const dlg = document.createElement('div');
    dlg.id = 'mgDlg';
    dlg.innerHTML = `
      <div class="mg-sheet" role="dialog" aria-modal="true" aria-labelledby="mgDlgTitle">
        <div class="mg-sheet-head">
          <h3 id="mgDlgTitle" data-i18n="panel.mgEditTitle">Edit product</h3>
          <button class="icon-btn" type="button" id="mgClose" data-i18n-aria="panel.mgClose" aria-label="Close">&#10005;</button>
        </div>
        <form id="mgForm" novalidate>
          <div class="mg-body">
            <p class="mg-id" id="mgIdRow"></p>
            <div id="mgErr"></div>
            <div class="field">
              <label for="mgName" data-i18n="panel.mgName">Name</label>
              <input id="mgName" type="text" maxlength="60" autocomplete="off" spellcheck="false" dir="auto">
              <div class="err" id="mgNameErr"></div>
            </div>
            <div class="field">
              <label for="mgPrice" data-i18n="panel.mgPrice">Price (EGP)</label>
              <input id="mgPrice" type="number" inputmode="numeric" step="1" min="1" max="99999">
              <p class="hint" id="mgPriceNote" hidden data-i18n="panel.mgPriceNote">This product has no fixed price: it is quoted on request.</p>
              <div class="err" id="mgPriceErr"></div>
            </div>
            <div class="field">
              <label for="mgDescription" data-i18n="panel.mgDesc">Description</label>
              <textarea id="mgDescription" rows="4" maxlength="800" dir="auto"></textarea>
              <div class="mg-count" id="mgDescCount"></div>
              <div class="err" id="mgDescriptionErr"></div>
            </div>
          </div>
          <div class="mg-foot" id="mgFoot">
            <button type="button" class="btn btn-ghost mg-danger" id="mgDelete" data-i18n="panel.mgDelete">Delete</button>
            <div class="spacer"></div>
            <button type="button" class="btn btn-ghost" id="mgCancel" data-i18n="panel.mgCancel">Cancel</button>
            <button type="submit" class="btn btn-primary" id="mgSave" data-i18n="panel.mgSave">Save</button>
          </div>
          <div class="mg-foot mg-confirm" id="mgConfirm" style="display:none">
            <p class="mg-confirm-q" id="mgConfirmQ"></p>
            <p class="hint mg-confirm-warn" id="mgConfirmWarn"></p>
            <div class="field">
              <label for="mgDelReason" data-i18n="panel.mgReason">Reason (optional)</label>
              <input id="mgDelReason" type="text" maxlength="200" autocomplete="off" dir="auto">
            </div>
            <div class="mg-confirm-btns">
              <button type="button" class="btn btn-ghost" id="mgDelCancel" data-i18n="panel.mgCancel">Cancel</button>
              <button type="button" class="btn btn-primary mg-danger-solid" id="mgDelGo" data-i18n="panel.mgDelConfirm">Delete product</button>
            </div>
          </div>
        </form>
      </div>`;
    document.body.appendChild(dlg);
  }

  function injectStyles(){
    if ($('hexaManageStyles')) return;
    const l = document.createElement('link');
    l.id = 'hexaManageStyles';
    l.rel = 'stylesheet';
    l.href = '../assets/css/panel-manage.css?v=' + encodeURIComponent(window.HEXA_PAGE_VERSION || '1');
    document.head.appendChild(l);
  }

  /* ---------- list ---------- */
  function setAlert(kind, msg){
    const box = $('mgAlert');
    if (!box) return;
    box.innerHTML = msg ? '<div class="alert ' + kind + '">' + msg + '</div>' : '';
  }

  async function load(){
    if (loading) return;
    loading = true;
    const out = $('mgList');
    if (!products.length && out) out.innerHTML = '<p class="hint">' + esc(T('common.loading')) + '...</p>';
    setAlert('', '');
    try {
      const d = await api('/api/panel/products');
      const list = Array.isArray(d.products) ? d.products : (Array.isArray(d) ? d : []);
      products = list.map(norm).sort((a, b) =>
        (a.active === b.active ? 0 : (a.active ? -1 : 1)) || (a.sort - b.sort) || a.name.localeCompare(b.name));
      renderList();
    } catch (err){
      if (err.status === 401) return;
      if (!out) return;
      out.innerHTML = '<div class="alert err">' + esc(T('panel.mgLoadErr')) +
        ' <span class="mg-raw">(' + esc(err.message) + ')</span></div>' +
        '<button class="btn btn-ghost" type="button" id="mgRetry" style="height:42px">' + esc(T('panel.mgRetry')) + '</button>';
      const r = $('mgRetry');
      if (r) r.onclick = () => load();
    } finally {
      loading = false;
    }
  }

  function renderList(){
    const out = $('mgList');
    if (!out) return;
    if (!products.length){
      out.innerHTML = '<div class="alert warn">' + esc(T('panel.mgEmpty')) + '</div>';
      renderCount();
      return;
    }
    out.innerHTML = products.map(p => `
      <div class="mg-row${p.active ? '' : ' is-deleted'}" role="button" tabindex="0" data-id="${esc(p.id)}" aria-label="${esc(p.name)}">
        <span class="mg-thumb">${esc((p.name || '?').trim().charAt(0).toUpperCase())}</span>
        <span class="mg-main">
          <span class="mg-name" dir="auto">${esc(p.name)}</span>
          <span class="mg-meta"><span class="mono">${esc(priceLabel(p.price))}</span><span class="mg-id-inline mono">${esc(p.id)}</span>${p.active ? '' : '<span class="badge rejected">' + esc(T('panel.mgDeletedBadge')) + '</span>'}</span>
          ${p.description ? '<span class="mg-desc" dir="auto">' + esc(p.description) + '</span>' : ''}
        </span>
        ${p.active ? '<button class="icon-btn" type="button" tabindex="-1">' + esc(T('panel.mgEdit')) + '</button>' : ''}
      </div>`).join('');
    out.querySelectorAll('.mg-row').forEach(row => {
      const id = row.getAttribute('data-id');
      const open = () => openEditor(id);
      row.addEventListener('click', open);
      row.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); open(); }
      });
    });
    renderCount();
  }

  function renderCount(){
    const el = $('mgCount');
    if (!el) return;
    const n = products.length;
    el.textContent = (window.num ? window.num(n) : String(n)) + ' ' + T('panel.mgCount');
    el.style.display = n ? '' : 'none';
  }

  /* ---------- editor ---------- */
  function openEditor(id){
    const p = products.filter(x => x.id === id)[0];
    if (!p || !p.active) return;
    startEditor('edit', p);
  }

  function openNew(){ startEditor('new', null); }

  function startEditor(mode, p){
    if (!$('mgDlg')) return;
    editorMode = mode;
    editing = p;
    dirty = false;
    const contact = !!(p && p.type === 'contact');
    $('mgDlgTitle').textContent = mode === 'new' ? T('panel.mgAddTitle') : T('panel.mgEditTitle');
    $('mgName').value = p ? p.name : '';
    $('mgPrice').value = (p && p.price !== null) ? String(p.price) : '';
    $('mgPrice').disabled = contact;
    $('mgPriceNote').hidden = !contact;
    $('mgDescription').value = p ? p.description : '';
    $('mgIdRow').textContent = p ? (T('panel.mgId') + ': ' + p.id) : '';
    $('mgIdRow').style.display = p ? '' : 'none';
    $('mgDelete').style.display = p ? '' : 'none';
    showConfirm(false);
    $('mgDelReason').value = '';
    updateDescCount();
    clearFieldErrors();
    $('mgErr').innerHTML = '';
    $('mgSave').disabled = false;
    $('mgSave').textContent = mode === 'new' ? T('panel.mgAdd') : T('panel.mgSave');
    $('mgDlg').classList.add('on');
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => { const f = $('mgName'); if (f) { f.focus(); f.select(); } }, 40);
  }

  function closeEditor(force){
    if (!$('mgDlg') || !$('mgDlg').classList.contains('on')) return;
    if (!force && dirty && !window.confirm(T('panel.mgDiscard'))) return;
    $('mgDlg').classList.remove('on');
    document.documentElement.style.overflow = '';
    showConfirm(false);
    editing = null;
    editorMode = 'edit';
    dirty = false;
    const b = $('mgSave');
    if (b){ b.disabled = false; b.textContent = T('panel.mgSave'); }
  }

  /* The delete question takes over the sheet's footer: the product stays on screen,
     nothing is hidden behind a second dialog, and the answer is one tap. */
  function showConfirm(on){
    if (!$('mgFoot')) return;
    $('mgFoot').style.display = on ? 'none' : '';
    $('mgConfirm').style.display = on ? 'flex' : 'none';
    if (on){
      $('mgConfirmQ').innerHTML = '<strong>' + esc(editing ? editing.name : '') + '</strong>';
      $('mgConfirmWarn').textContent = T('panel.mgDeleteWarn');
      setTimeout(() => { const b = $('mgDelCancel'); if (b) b.focus(); }, 40);
    } else {
      const b = $('mgDelGo');
      if (b) b.disabled = false;
    }
  }

  function updateDescCount(){
    const el = $('mgDescCount');
    const f = $('mgDescription');
    if (!el || !f) return;
    const n = (f.value || '').length;
    el.textContent = (window.num ? window.num(n) : String(n)) + ' / ' + (window.num ? window.num(DESC_MAX) : DESC_MAX);
    el.classList.toggle('over', n > DESC_MAX);
  }

  function clearFieldErrors(){
    ['mgName', 'mgPrice', 'mgDescription'].forEach(id => {
      const f = $(id);
      if (!f) return;
      const field = f.closest('.field');
      if (field) field.classList.remove('invalid');
      const e = $(id + 'Err');
      if (e) e.textContent = '';
    });
  }

  function fieldError(id, msg){
    const f = $(id);
    if (!f) return false;
    const field = f.closest('.field');
    if (field) field.classList.add('invalid');
    const e = $(id + 'Err');
    if (e) e.textContent = msg;
    return false;
  }

  /* The payload for a save, or null when a field is wrong. An edit sends only the
     fields he actually changed, as the contract requires: type, tiers, both Arabic
     fields and the photo keep whatever they already had. */
  function readForm(){
    clearFieldErrors();
    const name = ($('mgName').value || '').trim();
    const rawPrice = ($('mgPrice').value || '').trim();
    const description = ($('mgDescription').value || '').trim();
    const contact = !!(editing && editing.type === 'contact');
    let ok = true;
    if (!name) ok = fieldError('mgName', T('panel.mgNameReq'));
    else if (name.length > NAME_MAX) ok = fieldError('mgName', T('panel.mgNameLong'));
    if (!contact){
      if (!rawPrice) ok = fieldError('mgPrice', T('panel.mgPriceReq'));
      else if (!/^\d{1,5}$/.test(rawPrice) || Number(rawPrice) < 1 || Number(rawPrice) > PRICE_MAX)
        ok = fieldError('mgPrice', T('panel.mgPriceBad'));
    }
    if (description.length > DESC_MAX) ok = fieldError('mgDescription', T('panel.mgDescLong'));
    if (!ok) return null;
    if (editorMode === 'new'){
      /* A product added here has one price, so it is a fixed-price product. */
      return { type: 'fixed', name: name, price: Number(rawPrice), description: description };
    }
    const body = {};
    if (name !== editing.name) body.name = name;
    if (!contact && Number(rawPrice) !== editing.price) body.price = Number(rawPrice);
    if (description !== (editing.description || '')) body.description = description;
    return body;
  }

  async function save(){
    if (saving) return;
    if (editorMode === 'edit' && !editing) return;
    const body = readForm();
    if (!body) return;
    if (editorMode === 'edit' && !Object.keys(body).length){
      window.toast(T('panel.mgNoChange'));
      closeEditor(true);
      return;
    }
    saving = true;
    const btn = $('mgSave');
    const isNew = editorMode === 'new';
    const id = isNew ? '' : editing.id;
    btn.disabled = true;
    btn.textContent = T('panel.mgSaving');
    $('mgErr').innerHTML = '';
    try {
      let res;
      if (isNew) res = await api('/api/panel/products', { method: 'POST', body: body });
      else res = await api('/api/panel/products/' + encodeURIComponent(id), { method: 'PATCH', body: body });
      const saved = norm(res.product || res);
      const i = products.findIndex(x => x.id === id);
      if (isNew) products.push(saved);
      else if (i >= 0) products[i] = Object.assign({}, products[i], saved, { id: id });
      products.sort((a, b) =>
        (a.active === b.active ? 0 : (a.active ? -1 : 1)) || (a.sort - b.sort) || a.name.localeCompare(b.name));
      dirty = false;
      closeEditor(true);
      renderList();
      const msg = isNew ? T('panel.mgAdded') : T('panel.mgSaved');
      setAlert('ok', esc(msg));
      window.toast(msg);
    } catch (err){
      if (err.status === 401) return;
      $('mgErr').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
      /* The API names the field it rejected; mark that field, not a random one. */
      const FIELD = { name: 'mgName', price: 'mgPrice', description: 'mgDescription' };
      if (err.field && FIELD[err.field]) fieldError(FIELD[err.field], err.message);
      window.toast(err.message);
    } finally {
      saving = false;
      if ($('mgSave')){ $('mgSave').disabled = false; $('mgSave').textContent = isNew ? T('panel.mgAdd') : T('panel.mgSave'); }
    }
  }

  /* ---------- delete ---------- */
  async function removeProduct(){
    if (!editing || saving) return;
    const id = editing.id;
    const name = editing.name;
    const btn = $('mgDelGo');
    btn.disabled = true;
    btn.textContent = T('panel.mgSaving');
    $('mgErr').innerHTML = '';
    try {
      /* The id is repeated in the body: a delete has to say which product it means. */
      await api('/api/panel/products/' + encodeURIComponent(id), {
        method: 'DELETE',
        body: { confirm: id, reason: ($('mgDelReason').value || '').trim().slice(0, REASON_MAX) }
      });
      dirty = false;
      closeEditor(true);
      window.toast(T('panel.mgDeleted'));
      await load();
      setAlert('ok', esc(T('panel.mgDeleted')) + ' ' + esc(name));
    } catch (err){
      if (err.status === 401) return;
      showConfirm(false);
      $('mgErr').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
      window.toast(err.message);
    } finally {
      if ($('mgDelGo')){ $('mgDelGo').disabled = false; $('mgDelGo').textContent = T('panel.mgDelConfirm'); }
    }
  }

  /* ---------- tab ---------- */
  function clearActive(){
    if (tabBtn){ tabBtn.classList.remove('is-active'); tabBtn.removeAttribute('aria-current'); }
  }

  function selectTab(){
    document.querySelectorAll('section[id^=tab-]').forEach(s => { s.hidden = true; });
    const sec = $('tab-manage');
    if (sec) sec.hidden = false;
    if (tabBtn){ tabBtn.classList.add('is-active'); tabBtn.setAttribute('aria-current', 'page'); }
    load();
  }

  function injectTab(){
    if (!$('tab-manage')) return;
    if (!tabBtn) tabBtn = document.querySelector('#appView [data-tab="manage"]');
    if (tabBtn) return;
    const anchor = document.querySelector('#appView [data-tab="orders"]');
    if (!anchor) return;
    const wrap = document.createElement('span');
    wrap.className = 'tabwrap';
    const b = document.createElement('button');
    b.className = 'icon-btn';
    b.type = 'button';
    b.setAttribute('data-tab', 'manage');
    b.setAttribute('data-i18n', 'panel.mgTab');
    b.textContent = T('panel.mgTab');
    wrap.appendChild(b);
    (anchor.closest('.tabwrap') || anchor).insertAdjacentElement('afterend', wrap);
    b.addEventListener('click', selectTab);
    /* panel.js only knows the tabs that were in the markup when it loaded, so it
       cannot clear this button's active state. Do it from here. */
    document.addEventListener('click', e => {
      const other = e.target.closest && e.target.closest('[data-tab]');
      if (other && other !== b) clearActive();
    }, true);
    tabBtn = b;
    watchNav();
  }

  /* The nav row belongs to another file. If it is rebuilt and takes this button with
     it, put it back once instead of leaving the section unreachable. */
  let navWatch = null;
  function watchNav(){
    if (navWatch || !window.MutationObserver || !tabBtn) return;
    const row = tabBtn.closest('.tabwrap').parentElement;
    if (!row) return;
    navWatch = new MutationObserver(() => {
      if (document.contains(tabBtn)) return;
      navWatch.disconnect();
      navWatch = null;
      tabBtn = null;
      injectTab();
    });
    navWatch.observe(row, { childList: true });
    setTimeout(() => { if (navWatch){ navWatch.disconnect(); navWatch = null; } }, 10000);
  }

  /* ---------- boot ---------- */
  function wire(){
    const form = $('mgForm');
    if (!form || form.dataset.wired) return;
    form.dataset.wired = '1';
    form.addEventListener('submit', e => { e.preventDefault(); save(); });
    form.addEventListener('input', () => { dirty = true; });
    $('mgDescription').addEventListener('input', updateDescCount);
    $('mgNew').addEventListener('click', openNew);
    $('mgDelete').addEventListener('click', () => showConfirm(true));
    $('mgDelCancel').addEventListener('click', () => showConfirm(false));
    $('mgDelGo').addEventListener('click', removeProduct);
    $('mgCancel').addEventListener('click', () => closeEditor(false));
    $('mgClose').addEventListener('click', () => closeEditor(false));
    $('mgDlg').addEventListener('click', e => { if (e.target === $('mgDlg')) closeEditor(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && $('mgDlg').classList.contains('on')) closeEditor(false);
    });
    /* A language switch re-renders the panel's own strings; keep this section in
       step without a reload. */
    document.addEventListener('hexa:lang', () => {
      if (tabBtn) tabBtn.textContent = T('panel.mgTab');
      renderCount();
      if (!editing && editorMode !== 'new') return;
      $('mgDlgTitle').textContent = editorMode === 'new' ? T('panel.mgAddTitle') : T('panel.mgEditTitle');
      $('mgSave').textContent = saving ? T('panel.mgSaving') : (editorMode === 'new' ? T('panel.mgAdd') : T('panel.mgSave'));
      if ($('mgConfirm').style.display !== 'none') showConfirm(true);
      updateDescCount();
    });
  }

  injectStyles();
  build();
  injectTab();

  document.addEventListener('hexa:ready', () => {
    injectTab();
    wire();
  });
})();
