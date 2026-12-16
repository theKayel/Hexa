/* Panel: Manage products.
   This file owns the whole section: its strings, its markup, its tab button and its
   behaviour. It edits nothing else in the panel, so the nav work, panel.js and
   panel// stay untouched. It needs assets/css/panel-manage.css, which it
   links itself at boot. */
(function(){
  'use strict';

  const TOKEN_KEY = 'hexa_panel_token';
  const NAME_MAX = 60;
  const PRICE_MAX = 99999;
  const DESC_MAX = 800;
  const REASON_MAX = 200;
  const PHOTO_MAX_SIDE = 1200;          // longest edge after downscaling
  const PHOTO_MAX_BYTES = 300 * 1024;   // the API's hard cap, checked before upload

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
    'panel.mgHasCustom':'Has a custom version',
    'panel.mgHasCustomHint':'Adds a second option on the product page where the customer uploads their own logo.',
    'panel.mgNameAr':'Name (Arabic)',
    'panel.mgPrice':'Price (EGP)',
    'panel.mgPricePerCard':'Price per card (EGP)',
    'panel.mgQuote':'Quoted on request',
    'panel.mgPriceNote':'This product has no fixed price: it is quoted on request.',
    'panel.mgNoChange':'Nothing changed.',
    'panel.mgDesc':'Description',
    'panel.mgDescriptionAr':'Description (Arabic)',
    'panel.mgPhoto':'Photo',
    'panel.mgPickPhoto':'Add photo',
    'panel.mgAddPhoto':'Add photo',
    'panel.mgChangePhoto':'Change photo',
    'panel.mgRemovePhoto':'Remove',
    'panel.mgNoPhoto':'No photo',
    'panel.mgPhotoHint':'JPG or PNG. It is resized before upload.',
    'panel.mgImgType':'That file is not an image.',
    'panel.mgImgBad':'That image could not be opened. Try a JPG or PNG.',
    'panel.mgImgBig':'That image is still too large after resizing. Try a smaller one.',
    'panel.mgImgBusy':'Preparing the photo...',
    'panel.mgPhotoFail':'The photo could not be loaded.',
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
    'panel.mgId':'ID',
    'panel.mgType':'Price type',
    'panel.mgTypeFixed':'Single price',
    'panel.mgTypeTier':'Quantity bands',
    'panel.mgTypeContact':'By request',
    'panel.mgTypeRow':'Type',
    'panel.mgBands':'Quantity bands',
    'panel.mgBandFrom':'From',
    'panel.mgBandTo':'To',
    'panel.mgBandPrice':'Price per card',
    'panel.mgBandAdd':'Add a band',
    'panel.mgBandDel':'Remove band',
    'panel.mgBandsHint':'The per-card price for each range of quantity. A bigger order must never cost less than a smaller one.',
    'panel.mgBandsEmpty':'Add at least one band.',
    'panel.mgBandBad':'Band {n}: enter from, to and a price.',
    'panel.mgBandGap':'The band from {from} to {to} must start at {next}, so the quantities have no gap.',
    'panel.mgBandDip':'The band from {from} to {to} at {price} EGP per card makes {from} cards total {total} EGP, which is not more than {prev} cards at {prevTotal} EGP. Change that band\'s price or range.',
    'panel.mgActive':'Shown in the shop',
    'panel.mgHiddenBadge':'Hidden',
    'panel.mgHide':'Hide',
    'panel.mgShow':'Show',
    'panel.mgHidOk':'Hidden from the shop. It is no longer on the storefront.',
    'panel.mgShownOk':'Shown in the shop again.',
    'panel.mgMinQty':'Minimum quantity',
    'panel.mgMinQtyHint':'The smallest quantity a customer can order. Leave it empty for no minimum.',
    'panel.mgMinQtyBad':'Use a whole number from 1 to 9,999, or leave it empty.',
    'panel.mgTypeGrad':'Graduated block',
    'panel.mgGradQty':'Pieces in the first block',
    'panel.mgGradFirst':'Price inside the block',
    'panel.mgGradExtra':'Price past the block',
    'panel.mgGradMax':'Maximum quantity',
    'panel.mgGradHint':'The first block is one price and every piece after it another. A bigger order must never total less.',
    'panel.mgGradBad':'Check the block: whole numbers, and the price past the block is not above the block price.',
    'panel.mgVariantOf':'Variant of',
    'panel.mgNeedsImage':'The customer must attach an image'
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
    'panel.mgHasCustom':'له نسخة مخصصة',
    'panel.mgHasCustomHint':'يضيف اختياراً تانياً في صفحة المنتج يرفع فيه العميل شعاره.',
    'panel.mgNameAr':'الاسم (بالعربية)',
    'panel.mgPrice':'السعر (ج.م)',
    'panel.mgPricePerCard':'سعر الكارت (ج.م)',
    'panel.mgQuote':'يُسعَّر عند الطلب',
    'panel.mgPriceNote':'هذا المنتج بلا سعر ثابت: يُسعَّر عند الطلب.',
    'panel.mgNoChange':'لا يوجد تغيير.',
    'panel.mgDesc':'الوصف',
    'panel.mgDescriptionAr':'الوصف (بالعربية)',
    'panel.mgPhoto':'الصورة',
    'panel.mgPickPhoto':'إضافة صورة',
    'panel.mgAddPhoto':'إضافة صورة',
    'panel.mgChangePhoto':'تغيير الصورة',
    'panel.mgRemovePhoto':'إزالة',
    'panel.mgNoPhoto':'بدون صورة',
    'panel.mgPhotoHint':'JPG أو PNG. تُصغَّر قبل الرفع.',
    'panel.mgImgType':'هذا الملف ليس صورة.',
    'panel.mgImgBad':'تعذّر فتح هذه الصورة. جرّب JPG أو PNG.',
    'panel.mgImgBig':'الصورة ما زالت كبيرة بعد التصغير. جرّب صورة أصغر.',
    'panel.mgImgBusy':'جارٍ تجهيز الصورة...',
    'panel.mgPhotoFail':'تعذّر تحميل الصورة.',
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
    'panel.mgId':'المعرّف',
    'panel.mgType':'نوع السعر',
    'panel.mgTypeFixed':'سعر واحد',
    'panel.mgTypeTier':'شرائح كمية',
    'panel.mgTypeContact':'بالطلب',
    'panel.mgTypeRow':'النوع',
    'panel.mgBands':'شرائح الكمية',
    'panel.mgBandFrom':'من',
    'panel.mgBandTo':'إلى',
    'panel.mgBandPrice':'سعر الكارت',
    'panel.mgBandAdd':'إضافة شريحة',
    'panel.mgBandDel':'حذف الشريحة',
    'panel.mgBandsHint':'سعر الكارت لكل مدى كمية. الطلب الأكبر مايصحّش يطلع أرخص من الأصغر.',
    'panel.mgBandsEmpty':'أضف شريحة واحدة على الأقل.',
    'panel.mgBandBad':'الشريحة {n}: اكتب من وإلى وسعر صحيح.',
    'panel.mgBandGap':'الشريحة من {from} إلى {to} لازم تبدأ من {next}، عشان الكميات تبقى متصلة من غير فراغ.',
    'panel.mgBandDip':'الشريحة من {from} إلى {to} بسعر {price} للكارت: {from} كارت بإجمالي {total} ج.م، مش أكبر من {prev} كارت بإجمالي {prevTotal} ج.م. عدّل سعر الشريحة أو حدودها.',
    'panel.mgActive':'ظاهر في المتجر',
    'panel.mgHiddenBadge':'مخفي',
    'panel.mgHide':'إخفاء',
    'panel.mgShow':'إظهار',
    'panel.mgHidOk':'تم إخفاء المنتج، ولم يعد ظاهراً في المتجر.',
    'panel.mgShownOk':'المنتج ظاهر في المتجر مرة أخرى.',
    'panel.mgMinQty':'الحد الأدنى للكمية',
    'panel.mgMinQtyHint':'أقل كمية يقدر العميل يطلبها. سيبها فاضية لو مفيش حد أدنى.',
    'panel.mgMinQtyBad':'استخدم رقماً صحيحاً من 1 إلى 9,999، أو سيبها فاضية.',
    'panel.mgTypeGrad':'سعر متدرج',
    'panel.mgGradQty':'عدد القطع في البلوك الأول',
    'panel.mgGradFirst':'سعر القطعة في البلوك',
    'panel.mgGradExtra':'سعر القطعة بعد البلوك',
    'panel.mgGradMax':'أقصى كمية',
    'panel.mgGradHint':'البلوك الأول بسعر، وكل قطعة بعده بسعر. الطلب الأكبر مايصحّش يطلع أرخص.',
    'panel.mgGradBad':'راجع البلوك: أعداد صحيحة، وسعر ما بعد البلوك مش أكبر من سعر البلوك.',
    'panel.mgVariantOf':'نسخة من',
    'panel.mgNeedsImage':'العميل لازم يرفع صورة'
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
  let newType = 'fixed';    // the price type chosen for a new product
  let draftBands = null;    // bands typed for a new product before it is saved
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
      updated_at: String(p.updated_at || ''),
      /* A tier product's price is its bands, so they have to survive the read:
         an editor that cannot see them can only flatten them. */
      tiers: (Array.isArray(p.tiers) ? p.tiers : [])
        .filter(r => Array.isArray(r) && r.length >= 3)
        .map(r => [Number(r[0]), Number(r[1]), Number(r[2])]),
      min_qty: (p.min_qty == null || p.min_qty === '') ? null : Number(p.min_qty),
      max_qty: (p.max_qty == null || p.max_qty === '') ? null : Number(p.max_qty),
      /* The block, the variant and the image requirement are how a product is
         sold, so the editor reads them instead of guessing from the type. */
      first_qty: (p.first_qty == null || p.first_qty === '') ? null : Number(p.first_qty),
      first_price: (p.first_price == null || p.first_price === '') ? null : Number(p.first_price),
      extra_price: (p.extra_price == null || p.extra_price === '') ? null : Number(p.extra_price),
      variant_of: p.variant_of || null,
      requires_image: p.requires_image === true
    };
  }

  function priceLabel(n){
    if (n === null) return T('panel.mgQuote');
    return window.money ? window.money(n) : n + ' EGP';
  }

  /* ---------- markup ---------- */
  function build(){
    const app = $('appView');
    if (!app) return;
    let sec = $('tab-manage');
    if (!sec){
      sec = document.createElement('section');
      sec.id = 'tab-manage';
      sec.hidden = true;
      app.appendChild(sec);
    }
    /* The nav work ships this section empty, so fill it instead of bailing out:
       an empty section with a working tab is a blank panel. */
    if (!sec.querySelector('#mgList')) sec.innerHTML = `
      <div class="mg-head">
        <h2 data-i18n="panel.mgTitle">Products</h2>
        <span class="pill" id="mgCount" style="display:none"></span>
        <div class="spacer"></div>
        <button class="btn btn-primary mg-newbtn" type="button" id="mgNew" data-i18n="panel.mgAdd">Add product</button>
      </div>
      <p class="hint mg-sub" data-i18n="panel.mgSub"></p>
      <div id="mgAlert"></div>
      <div id="mgList" class="mg-list"></div>`;

    if ($('mgDlg')) return;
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
            <div class="mg-photo">
              <div class="mg-prev" id="mgPrev"></div>
              <div class="mg-photo-side">
                <div class="mg-photo-btns">
                  <button type="button" class="icon-btn" id="mgPick" data-i18n="panel.mgPickPhoto">Choose photo</button>
                  <button type="button" class="icon-btn mg-danger" id="mgPhotoClear" data-i18n="panel.mgRemovePhoto">Remove</button>
                </div>
                <p class="hint" id="mgPhotoNote" data-i18n="panel.mgPhotoHint">JPG or PNG. It is resized before upload.</p>
              </div>
              <input type="file" id="mgFile" accept="image/*" hidden>
            </div>
            <div class="field">
              <label for="mgName" data-i18n="panel.mgName">Name</label>
              <input id="mgName" type="text" maxlength="60" autocomplete="off" spellcheck="false" dir="auto">
              <div class="err" id="mgNameErr"></div>
            </div>
            <div class="field">
              <label for="mgNameAr" data-i18n="panel.mgNameAr">Name (Arabic)</label>
              <input id="mgNameAr" type="text" maxlength="60" dir="rtl" lang="ar" autocomplete="off" spellcheck="false">
              <div class="err" id="mgNameArErr"></div>
            </div>
            <div class="field" id="mgTypeField" hidden>
              <label data-i18n="panel.mgType">Price type</label>
              <div class="mg-seg" id="mgTypeSeg" role="radiogroup" aria-label="Price type">
                <button type="button" class="mg-seg-btn" data-type="fixed" role="radio" aria-checked="true" data-i18n="panel.mgTypeFixed">Single price</button>
                <button type="button" class="mg-seg-btn" data-type="tier" role="radio" aria-checked="false" data-i18n="panel.mgTypeTier">Quantity bands</button>
                <button type="button" class="mg-seg-btn" data-type="graduated" role="radio" aria-checked="false" data-i18n="panel.mgTypeGrad">Graduated block</button>
                <button type="button" class="mg-seg-btn" data-type="contact" role="radio" aria-checked="false" data-i18n="panel.mgTypeContact">By request</button>
              </div>
            </div>
            <p class="mg-typerow" id="mgTypeRow" hidden></p>
            <div class="field" id="mgPriceField">
              <label for="mgPrice" id="mgPriceLabel" data-i18n="panel.mgPrice">Price (EGP)</label>
              <input id="mgPrice" type="number" inputmode="numeric" step="1" min="1" max="99999">
              <p class="hint" id="mgPriceNote" hidden data-i18n="panel.mgPriceNote">This product has no fixed price: it is quoted on request.</p>
              <div class="err" id="mgPriceErr"></div>
            </div>
            <div class="field" id="mgBandsField" hidden>
              <label data-i18n="panel.mgBands">Quantity bands</label>
              <div class="mg-bands">
                <div class="mg-band mg-band-head" aria-hidden="true">
                  <span data-i18n="panel.mgBandFrom">From</span>
                  <span data-i18n="panel.mgBandTo">To</span>
                  <span data-i18n="panel.mgBandPrice">Price per card (EGP)</span>
                  <span></span>
                </div>
                <div id="mgBandRows"></div>
              </div>
              <div class="err" id="mgBandsErr"></div>
              <button type="button" class="icon-btn mg-band-add" id="mgBandAdd" data-i18n="panel.mgBandAdd">Add a band</button>
              <p class="hint" data-i18n="panel.mgBandsHint">The per-card price for each range of quantity. A bigger order must never cost less than a smaller one.</p>
            </div>
            <div class="field" id="mgMinField" hidden>
              <label for="mgMinQty" data-i18n="panel.mgMinQty">Minimum quantity</label>
              <input id="mgMinQty" type="number" inputmode="numeric" step="1" min="1" max="9999">
              <p class="hint" data-i18n="panel.mgMinQtyHint">The quantity the quote starts at. Leave it empty for no minimum.</p>
              <div class="err" id="mgMinQtyErr"></div>
            </div>
            <div class="field" id="mgGradField" hidden>
              <label data-i18n="panel.mgGradQty">Pieces in the first block</label>
              <div class="mg-bands">
                <div class="mg-band">
                  <input id="mgGradQty" type="number" inputmode="numeric" step="1" min="1" max="9999" aria-label="Pieces in the first block">
                  <input id="mgGradFirst" type="number" inputmode="numeric" step="1" min="1" max="99999" aria-label="Price inside the block">
                  <input id="mgGradExtra" type="number" inputmode="numeric" step="1" min="1" max="99999" aria-label="Price past the block">
                  <input id="mgGradMax" type="number" inputmode="numeric" step="1" min="1" max="9999" aria-label="Maximum quantity">
                </div>
                <div class="mg-band mg-band-head" aria-hidden="true" style="margin-top:4px">
                  <span data-i18n="panel.mgGradQty">Pieces in the first block</span>
                  <span data-i18n="panel.mgGradFirst">Price inside the block</span>
                  <span data-i18n="panel.mgGradExtra">Price past the block</span>
                  <span data-i18n="panel.mgGradMax">Maximum quantity</span>
                </div>
              </div>
              <p class="hint" data-i18n="panel.mgGradHint">The first block is one price and every piece after it another.</p>
              <div class="err" id="mgGradErr"></div>
            </div>
            <label class="mg-toggle" id="mgActiveWrap">
              <input type="checkbox" id="mgActive" checked>
              <span data-i18n="panel.mgActive">Shown in the shop</span>
            </label>
            <div class="field" id="mgCustomField" hidden>
              <label class="mg-toggle" id="mgHasCustomWrap">
                <input type="checkbox" id="mgHasCustom">
                <span data-i18n="panel.mgHasCustom">Has a custom version</span>
              </label>
              <p class="hint" data-i18n="panel.mgHasCustomHint">Adds a second option on the product page where the customer uploads their own logo.</p>
            </div>
            <div class="field">
              <label for="mgDescription" data-i18n="panel.mgDesc">Description</label>
              <textarea id="mgDescription" rows="4" maxlength="800" dir="auto"></textarea>
              <div class="mg-count" id="mgDescCount"></div>
              <div class="err" id="mgDescriptionErr"></div>
            </div>
            <div class="field">
              <label for="mgDescriptionAr" data-i18n="panel.mgDescriptionAr">Description (Arabic)</label>
              <textarea id="mgDescriptionAr" rows="4" maxlength="800" dir="rtl" lang="ar"></textarea>
              <div class="mg-count" id="mgDescArCount"></div>
              <div class="err" id="mgDescriptionArErr"></div>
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

  /* The row shows the description in the panel's own language. He writes both,
     and an Arabic panel that printed the English text made it look as though the
     Arabic one was missing. */
  function rowDesc(p){
    const ar = (window.I18N && window.I18N.current === 'ar');
    return ar ? (p.description_ar || p.description || '') : (p.description || p.description_ar || '');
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
        ${thumbHtml(p)}
        <span class="mg-main">
          <span class="mg-name" dir="auto">${esc(p.name)}</span>
          <span class="mg-meta"><span class="mono">${esc(priceLabel(p.price))}</span><span class="mg-id-inline mono" dir="ltr">${esc(p.id)}</span>${p.active ? '' : '<span class="badge rejected">' + esc(T('panel.mgHiddenBadge')) + '</span>'}</span>
          ${rowDesc(p) ? '<span class="mg-desc" dir="auto">' + esc(rowDesc(p)) + '</span>' : ''}
        </span>
        <span class="mg-actions">
          <button class="icon-btn" type="button" tabindex="-1" data-toggle="${esc(p.id)}" aria-pressed="${p.active ? 'true' : 'false'}" title="${esc(p.active ? T('panel.mgHide') : T('panel.mgShow'))}">${esc(p.active ? T('panel.mgHide') : T('panel.mgShow'))}</button>
          <button class="icon-btn" type="button" tabindex="-1">${esc(T('panel.mgEdit'))}</button>
        </span>
      </div>`).join('');
    out.querySelectorAll('[data-toggle]').forEach(btn => {
      btn.addEventListener('click', async ev => {
        /* The row itself opens the editor, so the control must not bubble. */
        ev.stopPropagation();
        const id = btn.getAttribute('data-toggle');
        const p = products.find(x => x.id === id);
        if (!p || btn.disabled) return;
        btn.disabled = true;
        try {
          await api('/api/panel/products/' + encodeURIComponent(id), { method: 'PATCH', body: { active: !p.active } });
          p.active = !p.active;
          renderList();
          setAlert('ok', esc(T(p.active ? 'panel.mgShownOk' : 'panel.mgHidOk')));
        } catch (err){
          btn.disabled = false;
          setAlert('err', esc(errorText(err)));
        }
      });
    });
    out.querySelectorAll('.mg-row').forEach(row => {
      const id = row.getAttribute('data-id');
      const open = () => openEditor(id);
      row.addEventListener('click', open);
      row.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); open(); }
      });
    });
    renderCount();
    loadThumbs();
  }

  function thumbHtml(p){
    const initial = esc((p.name || '?').trim().charAt(0).toUpperCase());
    if (p.photo_version > 0){
      const key = p.id + ':' + p.photo_version;
      if (photoCache.has(key)) return '<span class="mg-thumb"><img src="' + esc(photoCache.get(key)) + '" alt=""></span>';
      return '<span class="mg-thumb" data-photo="' + esc(p.id) + '" data-ver="' + p.photo_version + '">' + initial + '</span>';
    }
    return '<span class="mg-thumb"><img src="' + esc(PHOTO_PLACEHOLDER) + '" alt=""></span>';
  }

  function loadThumbs(){
    document.querySelectorAll('#mgList [data-photo]').forEach(async el => {
      const id = el.getAttribute('data-photo');
      const ver = el.getAttribute('data-ver');
      const key = id + ':' + ver;
      let url = photoCache.get(key);
      if (!url){
        url = await fetchPhoto(id, ver);
        if (!url) return;
        photoCache.set(key, url);
      }
      if (!document.contains(el)) return;
      el.innerHTML = '<img src="' + esc(url) + '" alt="">';
    });
  }

  function renderCount(){
    const el = $('mgCount');
    if (!el) return;
    const n = products.length;
    el.textContent = (window.num ? window.num(n) : String(n)) + ' ' + T('panel.mgCount');
    el.style.display = n ? '' : 'none';
  }

  /* ---------- photo ----------
     The API serves a product photo at /api/products/:id/photo, but the panel's CSP
     allows img-src 'self' data: blob: only, so an <img> pointing at the API host is
     blocked. Fetch it with the session header and show it through a blob URL, the
     same way panel.js opens a transfer screenshot. */
  let photoData;                  // undefined = unchanged, null = remove, string = new data URL
  let photoUrl = '';              // what is on screen
  let photoBusy = false;
  const photoCache = new Map();   // "id:version" -> blob URL, shared with the list

  function bytesOf(dataUrl){
    const i = dataUrl.indexOf(',');
    return i < 0 ? 0 : Math.floor((dataUrl.length - i - 1) * 3 / 4);
  }

  function revokePhotoUrl(){
    if (photoUrl && photoUrl.indexOf('blob:') === 0) URL.revokeObjectURL(photoUrl);
    photoUrl = '';
  }

  function setPreview(src, note){
    const box = $('mgPrev');
    if (!box) return;
    box.innerHTML = src
      ? '<img src="' + esc(src) + '" alt="">'
      : '<span class="mg-prev-empty">' + esc(note || T('panel.mgNoPhoto')) + '</span>';
  }

  /* The photo lives in the database, never in the bundled files. A product with no
     photo row shows the same neutral placeholder the shop shows, so the two screens
     always agree about what the product looks like. */
  const PHOTO_PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">' +
    '<rect width="400" height="300" fill="#eef3fd"/>' +
    '<path d="M200 92l62 36v72l-62 36-62-36v-72z" fill="none" stroke="#9fb4d8" stroke-width="7" stroke-linejoin="round"/>' +
    '<path d="M200 128v72M170 146v36M230 146v36" stroke="#9fb4d8" stroke-width="7" stroke-linecap="round"/></svg>');

  function resetPhoto(p){
    revokePhotoUrl();
    photoData = undefined;
    photoBusy = false;
    $('mgPhotoNote').textContent = T('panel.mgPhotoHint');
    $('mgPick').textContent = T('panel.mgPickPhoto');
    $('mgPhotoClear').style.display = 'none';
    setPreview('', T('panel.mgNoPhoto'));
    if (p && p.photo_version > 0){ loadPhotoInto(p); return; }
    if (p){
      /* No photo row yet: the same placeholder the shop would show. Nothing to
         remove, so Remove stays hidden and the button offers to add one. */
      photoUrl = PHOTO_PLACEHOLDER;
      setPreview(PHOTO_PLACEHOLDER, '');
      $('mgPick').textContent = T('panel.mgAddPhoto');
    }
  }

  async function fetchPhoto(id, version){
    try {
      const r = await fetch(window.API.base + '/api/products/' + encodeURIComponent(id) + '/photo?v=' + encodeURIComponent(version), {
        headers: token() ? { Authorization: 'Bearer ' + token() } : {},
        mode: 'cors',
        cache: 'force-cache'
      });
      if (r.status === 401){ sessionEnded(); return ''; }
      if (!r.ok) return '';
      return URL.createObjectURL(await r.blob());
    } catch (e){ return ''; }
  }

  async function loadPhotoInto(p){
    const key = p.id + ':' + p.photo_version;
    if (photoCache.has(key)){
      photoUrl = photoCache.get(key);
      setPreview(photoUrl, '');
      $('mgPhotoClear').style.display = '';
      $('mgPick').textContent = T('panel.mgChangePhoto');
      return;
    }
    setPreview('', T('common.loading'));
    const url = await fetchPhoto(p.id, p.photo_version);
    /* He may have closed the sheet or opened another product while this was in flight. */
    if (!editing || editing.id !== p.id) return;
    if (!url){ setPreview('', T('panel.mgPhotoFail')); return; }
    photoCache.set(key, url);
    if (photoData !== undefined) return;
    photoUrl = url;
    setPreview(url, '');
    $('mgPhotoClear').style.display = '';
    $('mgPick').textContent = T('panel.mgChangePhoto');
  }

  /* Shrink to at most 1200x1200 and re-encode until it fits the API's 300 KB cap.
     WebP when the browser can encode it, JPEG otherwise. */
  function downscale(file){
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type || '')) return reject(new Error(T('panel.mgImgType')));
      const src = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(src);
        const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
        if (!w0 || !h0) return reject(new Error(T('panel.mgImgBad')));
        let scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(w0, h0));
        let q = 0.82;
        for (let i = 0; i < 6; i++){
          const cw = Math.max(1, Math.round(w0 * scale));
          const ch = Math.max(1, Math.round(h0 * scale));
          const c = document.createElement('canvas');
          c.width = cw; c.height = ch;
          const ctx = c.getContext('2d');
          /* JPEG has no transparency, and a transparent PNG would come out black. */
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          let data = c.toDataURL('image/webp', q);
          if (data.indexOf('data:image/webp') !== 0) data = c.toDataURL('image/jpeg', q);
          if (bytesOf(data) <= PHOTO_MAX_BYTES) return resolve(data);
          q = Math.max(0.5, q - 0.12);
          scale = scale * 0.8;
        }
        reject(new Error(T('panel.mgImgBig')));
      };
      img.onerror = () => { URL.revokeObjectURL(src); reject(new Error(T('panel.mgImgBad'))); };
      img.src = src;
    });
  }

  async function onPhotoPicked(file){
    if (!file || photoBusy) return;
    photoBusy = true;
    $('mgPhotoNote').textContent = T('panel.mgImgBusy');
    $('mgPick').disabled = true;
    try {
      const data = await downscale(file);
      photoData = data;
      revokePhotoUrl();
      photoUrl = data;
      setPreview(data, '');
      $('mgPhotoClear').style.display = '';
      $('mgPick').textContent = T('panel.mgChangePhoto');
      $('mgPhotoNote').textContent = (window.num ? window.num(Math.round(bytesOf(data) / 1024)) : Math.round(bytesOf(data) / 1024)) + ' KB';
      dirty = true;
    } catch (err){
      $('mgPhotoNote').textContent = T('panel.mgPhotoHint');
      $('mgErr').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
      window.toast(err.message);
    } finally {
      photoBusy = false;
      $('mgPick').disabled = false;
      const f = $('mgFile');
      if (f) f.value = '';
    }
  }

  function clearPhoto(){
    /* An uploaded photo can be removed. A bundled one cannot: there is nothing on
       the server to clear, so the click just drops a pick that has not been saved. */
    const uploaded = !!(editing && editing.photo_version > 0);
    photoData = uploaded ? null : undefined;
    revokePhotoUrl();
    if (editing){ photoUrl = PHOTO_PLACEHOLDER; setPreview(PHOTO_PLACEHOLDER, ''); }
    else setPreview('', T('panel.mgNoPhoto'));
    $('mgPhotoClear').style.display = uploaded ? '' : 'none';
    $('mgPick').textContent = uploaded ? T('panel.mgChangePhoto') : T('panel.mgAddPhoto');
    $('mgPhotoNote').textContent = T('panel.mgPhotoHint');
    dirty = true;
  }

  /* ---------- price type and quantity bands ----------
     A tier product's price is its bands, not one number, so the sheet edits the
     bands themselves. The rule is the worker's rule: a bigger quantity may never
     total less than or equal to a smaller one, and the message names the band. */
  function typeLabel(t){
    return t === 'tier' ? T('panel.mgTypeTier')
      : t === 'graduated' ? T('panel.mgTypeGrad')
      : t === 'contact' ? T('panel.mgTypeContact') : T('panel.mgTypeFixed');
  }

  function setTypeUI(){
    const isNew = editorMode === 'new';
    const type = isNew ? newType : ((editing && editing.type) || 'fixed');
    if ($('mgTypeField')) $('mgTypeField').hidden = !isNew;
    if ($('mgTypeRow')){
      $('mgTypeRow').hidden = isNew;
      if (!isNew){
        let line = T('panel.mgTypeRow') + ': ' + typeLabel(type);
        if (editing && editing.variant_of) line += ' · ' + T('panel.mgVariantOf') + ': ' + editing.variant_of;
        if (editing && editing.requires_image) line += ' · ' + T('panel.mgNeedsImage');
        $('mgTypeRow').textContent = line;
      }
    }
    document.querySelectorAll('#mgTypeSeg .mg-seg-btn').forEach(b => {
      const on = b.getAttribute('data-type') === type;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    if ($('mgPriceField')) $('mgPriceField').hidden = type !== 'fixed';
    if ($('mgBandsField')) $('mgBandsField').hidden = type !== 'tier';
    /* The minimum is a field of its own only where the price does not already set
       it: a single-price product, and a quote. On a band product the first band's
       start is the minimum, and on a graduated one the first block's quantity is. */
    if ($('mgMinField')) $('mgMinField').hidden = !(type === 'fixed' || type === 'contact');
    if ($('mgGradField')) $('mgGradField').hidden = type !== 'graduated';
  }

  function numOrNull(v){
    const t = String(v == null ? '' : v).trim();
    if (!t) return null;
    const n = Number(t);
    return isFinite(n) ? n : null;
  }

  function bandRow(band, i){
    const b = band || [null, null, null];
    const val = x => (x == null || x === '') ? '' : esc(String(x));
    return '<div class="mg-band" data-i="' + i + '">' +
      '<input type="number" class="mg-band-min" inputmode="numeric" step="1" min="1" max="9999" value="' + val(b[0]) + '" aria-label="' + esc(T('panel.mgBandFrom')) + '">' +
      '<input type="number" class="mg-band-max" inputmode="numeric" step="1" min="1" max="9999" value="' + val(b[1]) + '" aria-label="' + esc(T('panel.mgBandTo')) + '">' +
      '<input type="number" class="mg-band-price" inputmode="numeric" step="1" min="1" max="99999" value="' + val(b[2]) + '" aria-label="' + esc(T('panel.mgBandPrice')) + '">' +
      '<button type="button" class="mg-band-del" aria-label="' + esc(T('panel.mgBandDel')) + '">&#10005;</button>' +
      '</div>';
  }

  function renderBands(bands){
    const list = (Array.isArray(bands) && bands.length) ? bands : [[1, 99, null]];
    const box = $('mgBandRows');
    if (!box) return;
    box.innerHTML = list.map(bandRow).join('');
    if ($('mgBandsErr')) $('mgBandsErr').textContent = '';
    updateBandDel();
  }

  function updateBandDel(){
    const rows = document.querySelectorAll('#mgBandRows .mg-band');
    rows.forEach(r => {
      const b = r.querySelector('.mg-band-del');
      if (b) b.disabled = rows.length <= 1;
    });
  }

  function readBands(){
    return Array.prototype.map.call(document.querySelectorAll('#mgBandRows .mg-band'), r => ([
      numOrNull(r.querySelector('.mg-band-min').value),
      numOrNull(r.querySelector('.mg-band-max').value),
      numOrNull(r.querySelector('.mg-band-price').value)
    ]));
  }

  /* Replace every occurrence: the band message uses {from} twice, and a single
     replace() would leave the second one on screen as {from}. */
  function fill(tpl, map){
    return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (k in map ? String(map[k]) : m));
  }

  function checkBands(bands){
    if (!bands.length) return { ok:false, msg:T('panel.mgBandsEmpty') };
    const out = [];
    for (let i = 0; i < bands.length; i++){
      const f = bands[i][0], t = bands[i][1], p = bands[i][2];
      if (f == null || t == null || p == null || !Number.isInteger(f) || !Number.isInteger(t) || !Number.isInteger(p) ||
          f < 1 || f > 9999 || t < f || t > 9999 || p < 1 || p > 99999){
        return { ok:false, band:i, msg:fill(T('panel.mgBandBad'), { n: i + 1 }) };
      }
      out.push([f, t, p]);
    }
    for (let i = 1; i < out.length; i++){
      if (out[i][0] !== out[i - 1][1] + 1){
        return { ok:false, band:i, msg:fill(T('panel.mgBandGap'),
          { from: out[i][0], to: out[i][1], next: out[i - 1][1] + 1 }) };
      }
    }
    for (let i = 1; i < out.length; i++){
      const from = out[i][0], price = out[i][2], prevPrice = out[i - 1][2];
      const total = from * price, prevTotal = (from - 1) * prevPrice;
      if (total <= prevTotal){
        return { ok:false, band:i, msg:fill(T('panel.mgBandDip'),
          { from: from, to: out[i][1], price: price, total: total, prev: from - 1, prevTotal: prevTotal }) };
      }
    }
    return { ok:true, value:out };
  }

  /* The last refusal, kept so it can be painted again in whichever language the
     panel is in now. A message stuck in the language it was raised in is the one
     thing he would read as broken. */
  let lastError = null;
  let lastField = null;
  function errorText(e){
    const lang = (window.I18N && window.I18N.current) || 'ar';
    const ar = (e && e.ar) || '';
    const en = (e && e.en) || ar;
    return lang === 'en' ? en : ar;
  }
  function paintError(){
    const box = $('mgErr');
    if (!box) return;
    box.innerHTML = lastError ? '<div class="alert err">' + esc(errorText(lastError)) + '</div>' : '';
    if (lastField) fieldError(lastField.id, errorText(lastField));
  }

  function bandError(chk, silent){
    if ($('mgBandsErr')) $('mgBandsErr').textContent = chk.msg || '';
    document.querySelectorAll('#mgBandRows .mg-band').forEach((r, i) => r.classList.toggle('invalid', chk.band === i));
    /* The message is what he has to read, so bring it into view, not just the row. */
    if ($('mgBandsErr') && $('mgBandsErr').scrollIntoView) $('mgBandsErr').scrollIntoView({ block:'nearest' });
    if (!silent) window.toast(chk.msg || '');
    return false;
  }

  function switchType(next){
    if (editorMode !== 'new' || next === newType) return;
    if (newType === 'tier') draftBands = readBands();
    newType = next;
    setTypeUI();
    if (next === 'tier') renderBands(draftBands);
    dirty = true;
  }

  /* ---------- editor ---------- */
  function openEditor(id){
    const p = products.filter(x => x.id === id)[0];
    if (!p) return;
    startEditor('edit', p);
  }

  function openNew(){ startEditor('new', null); }

  function startEditor(mode, p){
    if (!$('mgDlg')) return;
    editorMode = mode;
    editing = p;
    dirty = false;
    const contact = !!(p && p.type === 'contact');
    if (mode === 'new'){ newType = 'fixed'; draftBands = null; }
    /* A custom twin is made once, when the product is created. */
    if ($('mgCustomField')) $('mgCustomField').hidden = mode !== 'new';
    if ($('mgHasCustom')) $('mgHasCustom').checked = false;
    $('mgDlgTitle').textContent = mode === 'new' ? T('panel.mgAddTitle') : T('panel.mgEditTitle');
    $('mgPriceLabel').textContent = T('panel.mgPrice');
    $('mgName').value = p ? p.name : '';
    $('mgPrice').value = (p && p.price !== null) ? String(p.price) : '';
    $('mgPrice').disabled = contact;
    $('mgPriceNote').hidden = !contact;
    $('mgActive').checked = p ? p.active !== false : true;
    $('mgMinQty').value = (p && p.min_qty != null) ? String(p.min_qty) : '';
    if ($('mgGradQty')) $('mgGradQty').value = (p && p.first_qty != null) ? String(p.first_qty) : '';
    if ($('mgGradFirst')) $('mgGradFirst').value = (p && p.first_price != null) ? String(p.first_price) : '';
    if ($('mgGradExtra')) $('mgGradExtra').value = (p && p.extra_price != null) ? String(p.extra_price) : '';
    if ($('mgGradMax')) $('mgGradMax').value = (p && p.max_qty != null) ? String(p.max_qty) : '';
    if ($('mgGradErr')) $('mgGradErr').textContent = '';
    $('mgMinQtyErr').textContent = '';
    renderBands(p && p.type === 'tier' ? p.tiers : null);
    setTypeUI();
    $('mgDescription').value = p ? p.description : '';
    $('mgNameAr').value = p ? p.name_ar : '';
    $('mgDescriptionAr').value = p ? p.description_ar : '';
    updateDescArCount();
    resetPhoto(p);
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

  function updateDescArCount(){
    const el = $('mgDescArCount');
    const f = $('mgDescriptionAr');
    if (!el || !f) return;
    const n = (f.value || '').length;
    el.textContent = (window.num ? window.num(n) : String(n)) + ' / ' + (window.num ? window.num(DESC_MAX) : DESC_MAX);
    el.classList.toggle('over', n > DESC_MAX);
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
    ['mgName', 'mgNameAr', 'mgPrice', 'mgDescription', 'mgDescriptionAr', 'mgMinQty'].forEach(id => {
      const f = $(id);
      if (!f) return;
      const field = f.closest('.field');
      if (field) field.classList.remove('invalid');
      const e = $(id + 'Err');
      if (e) e.textContent = '';
    });
    if ($('mgBandsErr')) $('mgBandsErr').textContent = '';
    document.querySelectorAll('#mgBandRows .mg-band').forEach(r => r.classList.remove('invalid'));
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
    const nameAr = ($('mgNameAr').value || '').trim();
    const descriptionAr = ($('mgDescriptionAr').value || '').trim();
    const type = editorMode === 'new' ? newType : ((editing && editing.type) || 'fixed');
    let ok = true;
    if (!name) ok = fieldError('mgName', T('panel.mgNameReq'));
    else if (name.length > NAME_MAX) ok = fieldError('mgName', T('panel.mgNameLong'));
    if (type === 'fixed'){
      if (!rawPrice) ok = fieldError('mgPrice', T('panel.mgPriceReq'));
      else if (!/^\d{1,5}$/.test(rawPrice) || Number(rawPrice) < 1 || Number(rawPrice) > PRICE_MAX)
        ok = fieldError('mgPrice', T('panel.mgPriceBad'));
    }
    if (description.length > DESC_MAX) ok = fieldError('mgDescription', T('panel.mgDescLong'));
    if (nameAr.length > NAME_MAX) ok = fieldError('mgNameAr', T('panel.mgNameLong'));
    if (descriptionAr.length > DESC_MAX) ok = fieldError('mgDescriptionAr', T('panel.mgDescLong'));

    /* Bands are checked here with the same rule the worker enforces, so a bad
       band is named on screen and never costs a request. */
    let bands = null;
    if (type === 'tier'){
      const chk = checkBands(readBands());
      if (!chk.ok){ bandError(chk); ok = false; }
      else bands = chk.value;
    }
    /* The graduated block is checked with the same rule the worker enforces. */
    let grad = null;
    if (type === 'graduated'){
      const gq = ($('mgGradQty').value || '').trim();
      const gp = ($('mgGradFirst').value || '').trim();
      const ge = ($('mgGradExtra').value || '').trim();
      const gm = ($('mgGradMax').value || '').trim();
      const whole = (v, min, max) => /^\d{1,5}$/.test(v) && Number(v) >= min && Number(v) <= max;
      if (!whole(gq, 1, 9999) || !whole(gp, 1, PRICE_MAX) || !whole(ge, 1, PRICE_MAX) || (gm && !whole(gm, 1, 9999))){
        ok = fieldError('mgGradQty', T('panel.mgGradBad'));
      } else if (Number(ge) > Number(gp)){
        ok = fieldError('mgGradQty', T('panel.mgGradBad'));
      } else if (gm && Number(gm) < Number(gq)){
        ok = fieldError('mgGradQty', T('panel.mgGradBad'));
      } else {
        grad = { first_qty: Number(gq), first_price: Number(gp), extra_price: Number(ge) };
        if (gm) grad.max_qty = Number(gm);
      }
    }
    let minQty = null;
    if (type === 'contact' || type === 'fixed'){
      const raw = ($('mgMinQty').value || '').trim();
      if (raw){
        if (!/^\d{1,4}$/.test(raw) || Number(raw) < 1) ok = fieldError('mgMinQty', T('panel.mgMinQtyBad'));
        else minQty = Number(raw);
      }
    }
    if (!ok) return null;

    if (editorMode === 'new'){
      /* The type is chosen here; the server derives the id and the bands' range. */
      const fresh = { name: name, name_ar: nameAr, type: type,
                      description: description, description_ar: descriptionAr,
                      active: $('mgActive').checked };
      if (type === 'fixed') fresh.price = Number(rawPrice);
      if (type === 'tier') fresh.tiers = bands;
      if ((type === 'contact' || type === 'fixed') && minQty !== null) fresh.min_qty = minQty;
      if (type === 'graduated' && grad) Object.assign(fresh, grad);
      if (photoData !== undefined) fresh.photo = photoData;
      fresh.has_custom = !!($('mgHasCustom') && $('mgHasCustom').checked);
      return fresh;
    }
    const body = {};
    if (name !== editing.name) body.name = name;
    if (type === 'fixed' && Number(rawPrice) !== editing.price) body.price = Number(rawPrice);
    if (type === 'tier' && JSON.stringify(bands) !== JSON.stringify(editing.tiers)) body.tiers = bands;
    if ((type === 'contact' || type === 'fixed') && minQty !== editing.min_qty) body.min_qty = minQty;
    if (type === 'graduated' && grad){
      if (grad.first_qty !== editing.first_qty) body.first_qty = grad.first_qty;
      if (grad.first_price !== editing.first_price) body.first_price = grad.first_price;
      if (grad.extra_price !== editing.extra_price) body.extra_price = grad.extra_price;
      if (grad.max_qty != null && grad.max_qty !== editing.max_qty) body.max_qty = grad.max_qty;
    }
    if (description !== (editing.description || '')) body.description = description;
    if (nameAr !== (editing.name_ar || '')) body.name_ar = nameAr;
    if (descriptionAr !== (editing.description_ar || '')) body.description_ar = descriptionAr;
    if ($('mgActive').checked !== editing.active) body.active = $('mgActive').checked;
    if (photoData !== undefined) body.photo = photoData;
    return body;
  }

  async function save(){
    if (saving) return;
    if (photoBusy){ window.toast(T('panel.mgImgBusy')); return; }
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
    lastError = null;
    lastField = null;
    paintError();
    try {
      let res;
      const wantCustom = isNew && !!body.has_custom;
      const baseBody = Object.assign({}, body);
      delete baseBody.has_custom;
      if (isNew) res = await api('/api/panel/products', { method: 'POST', body: baseBody });
      else res = await api('/api/panel/products/' + encodeURIComponent(id), { method: 'PATCH', body: body });
      /* The custom version is a product of its own: it is the one that asks for a
         logo, and the product page pairs it with its base as Original / Custom. */
      if (wantCustom){
        const base = res.product || res;
        const twin = Object.assign({}, baseBody, {
          name: String(baseBody.name || base.name) + ' Custom',
          name_ar: baseBody.name_ar ? String(baseBody.name_ar) + ' مخصص' : '',
          description_ar: baseBody.description_ar || '',
          variant_of: base.id,
          requires_image: true,
          copy_photo_from: base.id
        });
        delete twin.photo;
        try { await api('/api/panel/products', { method: 'POST', body: twin }); }
        catch (e2){ window.toast(T('panel.mgHasCustomHint') + ' — ' + ((e2.data && e2.data.error) || e2.message)); }
      }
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
      /* The worker writes the band rule in Arabic; the English sheet uses its own
         wording of the same sentence. */
      /* The worker sends the same refusal in both languages; which one shows
         depends on the panel's language now, not when the answer arrived. */
      const arText = (err.data && err.data.error) || err.message;
      const enText = (err.data && err.data.error_en) || arText;
      lastError = { ar: arText, en: enText };
      paintError();
      const text = errorText(lastError);
      /* The API names the field it rejected; mark that field, not a random one. */
      const FIELD = { name: 'mgName', price: 'mgPrice', description: 'mgDescription', min_qty: 'mgMinQty', first_qty: 'mgGradQty' };
      if (err.field === 'tiers'){
        bandError({ msg: text, band: (err.data && typeof err.data.band === 'number') ? err.data.band : -1 }, true);
      } else if (err.field && FIELD[err.field]){
        lastField = { id: FIELD[err.field], ar: arText, en: enText };
        fieldError(FIELD[err.field], text);
      }
      window.toast(text);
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
    /* aria-current="true" is what panel-nav.css marks the open section with. */
    if (tabBtn){ tabBtn.classList.add('is-active'); tabBtn.setAttribute('aria-current', 'true'); }
    load();
  }

  function injectTab(){
    if (!$('tab-manage')) return;
    let b = document.querySelector('#appView [data-tab="manage"]');
    if (!b){
      const anchor = document.querySelector('#appView [data-tab="orders"]');
      if (!anchor) return;
      const wrap = document.createElement('span');
      wrap.className = 'tabwrap';
      b = document.createElement('button');
      b.className = 'icon-btn';
      b.type = 'button';
      b.setAttribute('data-tab', 'manage');
      b.setAttribute('data-i18n', 'panel.mgTab');
      b.textContent = T('panel.mgTab');
      wrap.appendChild(b);
      (anchor.closest('.tabwrap') || anchor).insertAdjacentElement('afterend', wrap);
    }
    tabBtn = b;
    /* The nav row may already carry this button, and panel.js only wires the tabs
       that were in the markup when it loaded, so bind it here either way. */
    if (!b.dataset.mgWired){
      b.dataset.mgWired = '1';
      b.addEventListener('click', selectTab);
      document.addEventListener('click', e => {
        const other = e.target.closest && e.target.closest('[data-tab]');
        if (other && other !== b) clearActive();
      }, true);
    }
    watchNav();
  }

  /* The nav row belongs to another file. If it is rebuilt and takes this button with
     it, put it back once instead of leaving the section unreachable. */
  let navWatch = null;
  function watchNav(){
    if (navWatch || !window.MutationObserver || !tabBtn) return;
    const row = tabBtn.closest('#panelNavTrack') || tabBtn.parentElement;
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
    $('mgDescriptionAr').addEventListener('input', updateDescArCount);
    $('mgNew').addEventListener('click', openNew);
    document.querySelectorAll('#mgTypeSeg .mg-seg-btn').forEach(b => {
      b.addEventListener('click', () => switchType(b.getAttribute('data-type')));
    });
    $('mgBandAdd').addEventListener('click', () => {
      const rows = readBands();
      const last = rows[rows.length - 1];
      rows.push((last && last[1] != null) ? [last[1] + 1, null, null] : [null, null, null]);
      renderBands(rows);
      dirty = true;
      const inputs = document.querySelectorAll('#mgBandRows .mg-band:last-child input');
      if (inputs[0]) inputs[0].focus();
    });
    /* One delegated handler: the rows are re-rendered on every add and remove. */
    $('mgBandRows').addEventListener('click', e => {
      const btn = e.target.closest && e.target.closest('.mg-band-del');
      if (!btn) return;
      const rows = readBands();
      if (rows.length <= 1) return;
      rows.splice(Number(btn.closest('.mg-band').getAttribute('data-i')), 1);
      renderBands(rows);
      dirty = true;
    });
    $('mgBandRows').addEventListener('input', () => { dirty = true; });
    $('mgPick').addEventListener('click', () => $('mgFile').click());
    $('mgPhotoClear').addEventListener('click', clearPhoto);
    $('mgFile').addEventListener('change', e => onPhotoPicked(e.target.files && e.target.files[0]));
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
      /* The list, the refusal and the placeholder are all text this section drew
         itself, so they are redrawn here rather than left in the old language. */
      try { renderList(); } catch (e) {}
      paintError();
      const berr = $('mgBandsErr');
      if (berr && berr.textContent.trim()){
        const chk = checkBands(readBands());
        if (!chk.ok) bandError(chk, true);
      }
      const prevBox = $('mgPrev');
      if (prevBox && !prevBox.querySelector('img') && editorMode === 'new' && !photoData) setPreview('', T('panel.mgNoPhoto'));
      if ($('mgDlg') && $('mgDlg').classList.contains('on')){
        setTypeUI();
        $('mgPriceLabel').textContent = T('panel.mgPrice');
        if (!photoBusy && photoData === undefined) $('mgPhotoNote').textContent = T('panel.mgPhotoHint');
        $('mgPick').textContent = (photoData !== null && (photoData || photoUrl)) ? T('panel.mgChangePhoto') : T('panel.mgPickPhoto');
      }
      if (!editing && editorMode !== 'new') return;
      $('mgDlgTitle').textContent = editorMode === 'new' ? T('panel.mgAddTitle') : T('panel.mgEditTitle');
      $('mgSave').textContent = saving ? T('panel.mgSaving') : (editorMode === 'new' ? T('panel.mgAdd') : T('panel.mgSave'));
      if ($('mgConfirm').style.display !== 'none') showConfirm(true);
      updateDescCount();
      updateDescArCount();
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
