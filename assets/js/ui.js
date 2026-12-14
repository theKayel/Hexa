/* Shared chrome, theme, language, small helpers. */
(function(){
  const C = window.HEXA_CONFIG;
  const root = document.documentElement;

  /* ---------- theme ---------- */
  function applyTheme(t){
    root.setAttribute('data-theme', t);
    localStorage.setItem('hexa_theme', t);
    const b = document.getElementById('themeBtn');
    if (b) b.setAttribute('aria-label', t === 'dark' ? 'Light theme' : 'Dark theme');
    if (b) b.innerHTML = t === 'dark' ? sunIcon() : moonIcon();
  }
  window.toggleTheme = function(){
    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  };
  const savedTheme = localStorage.getItem('hexa_theme');
  const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(savedTheme || (sysDark ? 'dark' : 'light'));

  /* ---------- page title and description ----------
     The head ships English tags so a crawler reads them without running any
     script. When the visitor is on Arabic, the tab title and the description
     switch too, so each language has its own title and description. */
  function applyMeta(){
    const lang = window.I18N.current;
    const page = (document.body && document.body.dataset.page) || 'home';
    const override = window.HEXA_META && window.HEXA_META[lang];
    const key = 'meta.' + page;
    const has = k => (window.I18N[lang] || {})[k] !== undefined;
    let title = null, desc = null;
    if (override && override.title) { title = override.title; desc = override.desc || ''; }
    else if (has(key + '.title')) { title = window.t(key + '.title'); desc = window.t(key + '.desc'); }
    else if (document.body && document.body.dataset.titleKey) { title = window.t(document.body.dataset.titleKey) + ' | HexaGO'; }
    if (!title) return;
    document.title = title;
    const setMeta = (sel, val) => { const el = document.head.querySelector(sel); if (el && val) el.setAttribute('content', val); };
    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', desc);
  }
  window.applyMeta = applyMeta;

  /* ---------- language ---------- */
  function applyLang(l){
    window.I18N.current = l;
    localStorage.setItem('hexa_lang', l);
    root.setAttribute('lang', l);
    root.setAttribute('dir', l === 'ar' ? 'rtl' : 'ltr');
    applyI18n();
    document.querySelectorAll('[data-lang-block]').forEach(el => {
      el.hidden = el.getAttribute('data-lang-block') !== l;
    });
    const lb = document.getElementById('langBtn');
    if (lb) lb.textContent = l === 'ar' ? 'English' : 'العربية';
    const yr = document.getElementById('ftYear');
    if (yr) yr.textContent = window.num(new Date().getFullYear());
    applyMeta();
    document.dispatchEvent(new CustomEvent('hexa:lang', { detail:{ lang:l } }));
  }
  window.setLang = applyLang;
  window.toggleLang = function(){ applyLang(window.I18N.current === 'ar' ? 'en' : 'ar'); };

  window.applyI18n = function(scope){
    const s = scope || document;
    s.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = window.t(el.getAttribute('data-i18n')); });
    s.querySelectorAll('[data-i18n-ph]').forEach(el => { el.setAttribute('placeholder', window.t(el.getAttribute('data-i18n-ph'))); });
    s.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', window.t(el.getAttribute('data-i18n-aria'))); });
    if (document.title && document.body && document.body.dataset.titleKey){
      document.title = window.t(document.body.dataset.titleKey) + ' | HexaGO';
    }
  };

  /* ---------- product photos ----------
     A photo uploaded from the panel is served by the API host. If that request
     fails (no route to the host, a blocked network, a dead version), the image
     falls back to the copy that ships with the site, and only then to the
     placeholder drawing. Nothing about the shop depends on the API host for a
     picture. */
  document.addEventListener('error', function(ev){
    const img = ev.target;
    if (!img || img.tagName !== 'IMG') return;
    const src = img.currentSrc || img.src || '';
    const m = /\/api\/products\/([^\/]+)\/photo/.exec(src);
    if (m){
      const id = decodeURIComponent(m[1]);
      img.dataset.photoStep = 'local';
      img.src = '/assets/img/products/' + encodeURIComponent(id) + '.jpg';
      return;
    }
    if (img.dataset.photoStep === 'local' && window.HEXA_placeholder){
      img.dataset.photoStep = 'placeholder';
      img.src = window.HEXA_placeholder;
    }
  }, true);

  /* ---------- icons ---------- */
  function moonIcon(){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'; }
  function sunIcon(){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'; }
  function cartIcon(){
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6L21 7H6"/></svg>';
  }

  function searchIcon(){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'; }
  const hexMark = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.2 20.5 7v10L12 21.8 3.5 17V7L12 2.2z" stroke="url(#hg)" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 7.4v9.2M8.1 9.6v4.8M15.9 9.6v4.8" stroke="url(#hg)" stroke-width="1.8" stroke-linecap="round"/><defs><linearGradient id="hg" x1="0" y1="0" x2="24" y2="24"><stop stop-color="#2563eb"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs></svg>';

  /* ---------- numbers ---------- */
  /* Counts and quantities follow the language: Arabic-Indic digits in
     Arabic. Codes, references, phone numbers and input values stay Latin. */
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  window.num = function(n){
    const s = String(n == null ? '' : n);
    if (window.I18N.current !== 'ar') return s;
    return s.replace(/[0-9]/g, d => AR_DIGITS[+d]);
  };

  /* ---------- money ---------- */
  window.money = function(n){
    const v = Number(n) || 0;
    const s = v.toLocaleString(window.I18N.current === 'ar' ? 'ar-EG' : 'en-US');
    return window.I18N.current === 'ar' ? s + ' ج.م' : s + ' ' + (C.currency || 'EGP');
  };

  /* ---------- toast ---------- */
  let toastEl;
  window.toast = function(msg){
    if (!toastEl){ toastEl = document.createElement('div'); toastEl.className = 'toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('on'), 2200);
  };

  /* ---------- copy, with a quiet confirmation next to the thing copied ----------
     The pill only ever appears when the copy really happened. If the clipboard is
     refused, the text is selected instead so it can be copied by hand. */
  window.copyText = async function(text, anchor, source){
    const ok = await copyAttempt(text);
    if (ok){ copyPill(anchor); return true; }
    selectContents(source);
    return false;
  };
  async function copyAttempt(text){
    if (navigator.clipboard && navigator.clipboard.writeText){
      try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    }
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    let ok = false;
    try { ta.select(); ta.setSelectionRange(0, ta.value.length); ok = document.execCommand('copy') === true; }
    catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function selectContents(el){
    if (!el || !window.getSelection || !document.createRange) return;
    try {
      const r = document.createRange(); r.selectNodeContents(el);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    } catch (e) {}
  }
  function copyPill(anchor){
    if (!anchor || !anchor.parentNode) return;
    const host = anchor.parentNode;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    let pill = host.querySelector('.copied-pill');
    if (!pill){ pill = document.createElement('span'); pill.className = 'copied-pill'; host.appendChild(pill); }
    pill.textContent = window.t ? window.t('common.copied') : 'Copied';
    const hb = host.getBoundingClientRect(), ab = anchor.getBoundingClientRect();
    pill.style.left = Math.max(0, Math.round(ab.left - hb.left)) + 'px';
    pill.style.top = Math.max(0, Math.round(ab.top - hb.top - 27)) + 'px';
    pill.classList.add('on');
    clearTimeout(pill._t);
    pill._t = setTimeout(() => pill.classList.remove('on'), 1500);
  }

  /* ---------- chrome ---------- */

  const t = (k) => (window.t ? window.t(k) : k);

  function menuIcon(){
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
  }

  function sideTrackBlock(){
    return `<div class="side-track">
      <h4 data-i18n="menu.track">Track your orders</h4>
      <div id="sideOrders"><p class="hint" data-i18n="menu.noOrders">No orders saved in this browser.</p></div>
    </div>`;
  }

  function storedOrders(){
    try { const a = JSON.parse(localStorage.getItem('hexa_orders') || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; }
  }

  function saveOrder(ref, code, product){
    const list = storedOrders().filter(o => o && o.ref !== ref);
    list.unshift({ ref, code, product, ts: Date.now() });
    try { localStorage.setItem('hexa_orders', JSON.stringify(list.slice(0, 30))); } catch(e){}
  }

  function sideTrack(){
    const box = document.getElementById('sideOrders');
    if (!box) return;
    const list = storedOrders();
    if (!list.length){
      box.innerHTML = '<p class="hint" data-i18n="menu.noOrders">' + t('menu.noOrders') + '</p>' +
        '<div class="field"><label data-i18n="order.ref">Order reference</label><input id="sideRef" type="text" placeholder="HX-XXXXXX" autocomplete="off"></div>' +
        '<div class="field"><label data-i18n="order.code">Access code</label><input id="sideCode" type="text" autocomplete="off"></div>' +
        '<button class="btn btn-primary" type="button" id="sideGo" style="width:100%;height:44px" data-i18n="order.lookupBtn">Track order</button>' +
        '<div id="sideErr" class="alert err" style="display:none;margin-top:12px"></div>';
      const go = document.getElementById('sideGo');
      const err = document.getElementById('sideErr');
      const fail = m => { err.textContent = m; err.style.display = 'block'; };
      go.addEventListener('click', async () => {
        const ref = (document.getElementById('sideRef').value || '').trim().toUpperCase();
        const code = (document.getElementById('sideCode').value || '').trim();
        err.style.display = 'none';
        if (!ref || !code) return fail(t('order.errMissing'));
        go.disabled = true;
        try {
          await window.API.get('/api/orders/' + encodeURIComponent(ref) + '?token=' + encodeURIComponent(code));
          location.href = '/order?ref=' + encodeURIComponent(ref) + '&token=' + encodeURIComponent(code);
        } catch (e) {
          go.disabled = false;
          fail(e && e.status === 404 ? t('order.notFound') : t('order.netErr'));
        }
      });
      if (window.applyI18n) window.applyI18n();
      return;
    }
    box.innerHTML = list.map(o => `
      <a class="side-order" href="/order?ref=${encodeURIComponent(o.ref)}&token=${encodeURIComponent(o.code)}">
        <span class="so-main"><strong class="mono">${o.ref}</strong>
          <span class="so-sub">${o.product ? t('p.' + o.product + '.name') : ''}</span></span>
        <span class="so-status" data-ref="${o.ref}">${t('menu.loading')}</span>
      </a>`).join('');
    list.forEach(async o => {
      const el = box.querySelector('.so-status[data-ref="' + o.ref + '"]');
      if (!el) return;
      try {
        const r = await window.API.get('/api/orders/' + encodeURIComponent(o.ref) + '?token=' + encodeURIComponent(o.code), { timeout: 12000 });
        el.textContent = t('st.' + r.status);
        el.classList.add('st-' + r.status);
      } catch (e) {
        el.textContent = o.ref ? t('menu.statusUnknown') : '';
      }
    });
  }

  function wireMenu(){
    const btn = document.getElementById('menuBtn');
    const menu = document.getElementById('sideMenu');
    if (!btn || !menu) return;
    const open = () => { menu.classList.add('open'); menu.setAttribute('aria-hidden', 'false'); document.documentElement.style.overflow = 'hidden'; sideTrack(); };
    const close = () => { menu.classList.remove('open'); menu.setAttribute('aria-hidden', 'true'); document.documentElement.style.overflow = ''; };
    btn.addEventListener('click', open);
    menu.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', close));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    window.hexaSideTrack = sideTrack;
  }

  window.HEXA_saveOrder = saveOrder;


  /* ---------- service worker (network-first HTML) ---------- */
  function swBoot(){
    if (!('serviceWorker' in navigator)) return;
    const on = !window.HEXA_CONFIG || window.HEXA_CONFIG.swEnabled !== false;
    if (!on){
      const s = document.createElement('script');
      s.src = '/sw-kill.js';
      document.head.appendChild(s);
      return;
    }
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('/sw-v3.js?v=2026-12-14-1530', { scope: '/' }).catch(function(){});
    });
  }

  function chrome(){
    const h = document.getElementById('site-header');
    if (h) h.outerHTML = `
<header class="site">
  <div class="wrap bar">
    <div class="hdr-top">
      <button class="icon-btn menu-btn" id="menuBtn" aria-label="Menu" title="Menu">${menuIcon()}</button>
      <a class="brand" href="/">${hexMark}<span>HEXA<span style="color:var(--accent)">.</span></span></a>
      <span class="hdr-gap"></span>
      <button class="icon-btn lang-switch" id="langBtn" aria-label="Language">العربية</button>
      <button class="icon-btn" id="themeBtn" aria-label="Theme"></button>
    </div>
    <nav class="nav">
      <a href="/#shop" data-i18n="nav.shop">Shop</a>
      <a href="/#how" data-i18n="nav.how">How it works</a>
      <a href="/delivery" data-i18n="nav.delivery">Delivery</a>
      <a href="/returns" data-i18n="nav.returns">Returns</a>
      <a href="/contact" data-i18n="nav.contact">Contact</a>
      <a href="/order" class="nav-track" data-i18n="nav.track">Track order</a>
    </nav>
    <div class="hdr-main">
      <div class="hdr-search">
        <span class="hdr-search-icon" aria-hidden="true">${searchIcon()}</span>
        <input id="hdrSearch" type="search" autocomplete="off" enterkeyhint="search"
               data-i18n-ph="common.searchPh" placeholder="Search products" aria-label="Search products">
        <div id="hdrResults" class="hdr-results" hidden></div>
      </div>
      <a class="icon-btn cart-btn" id="cartBtn" href="/cart" aria-label="Cart" title="Cart">${cartIcon()}<span id="cartCount" class="cart-count" hidden>0</span></a>
    </div>
  </div>
</header>
<div class="side-menu" id="sideMenu" aria-hidden="true">
  <div class="side-backdrop" data-close="1"></div>
  <aside class="side-panel" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="side-head">
      <strong data-i18n="menu.title">Menu</strong>
      <button class="icon-btn" type="button" data-close="1" aria-label="Close">✕</button>
    </div>
    ${sideTrackBlock()}
    <nav class="side-nav">
      <a href="/#shop" data-i18n="nav.shop">Shop</a>
      <a href="/#how" data-i18n="nav.how">How it works</a>
      <a href="/delivery" data-i18n="nav.delivery">Delivery</a>
      <a href="/returns" data-i18n="nav.returns">Returns</a>
      <a href="/faq" data-i18n="nav.faq">FAQ</a>
      <a href="/contact" data-i18n="ft.contact">Contact us</a>
    </nav>
  </aside>
</div>`;
    const f = document.getElementById('site-footer');
    if (f) f.outerHTML = `
<footer class="site">
  <div class="wrap cols">
    <div>
      <div class="brand" style="margin-bottom:8px">${hexMark}<span>HEXA<span style="color:var(--accent)">.</span></span></div>
      <p style="color:var(--muted);font-size:13.5px;max-width:26em" data-i18n="ft.about">Premium NFC cards.</p>
      <p style="color:var(--muted);font-size:12.5px;margin-top:14px">© <span id="ftYear">${new Date().getFullYear()}</span> HexaGO Solutions. <span data-i18n="ft.rights">All rights reserved.</span></p>
    </div>
    <div>
      <h4 data-i18n="ft.shop">Shop</h4>
      <a href="/#shop" data-i18n="nav.shop">Shop</a>
      <a href="/#how" data-i18n="nav.how">How it works</a>
      <a href="/order" data-i18n="order.lookupTitle">Track an order</a>
      <a href="/faq" data-i18n="ft.faq">FAQ</a>
      <a href="/contact" data-i18n="ft.contact">Contact us</a>
    </div>
    <div>
      <h4 data-i18n="ft.legal">Legal</h4>
      <a href="/terms" data-i18n="nav.terms">Terms of Service</a>
      <a href="/returns" data-i18n="nav.returns">Returns &amp; Refunds</a>
      <a href="/privacy" data-i18n="nav.privacy">Privacy Policy</a>
      <a href="/delivery" data-i18n="nav.delivery">Delivery</a>
    </div>
  </div>
</footer>`;
    const themeBtn = document.getElementById('themeBtn');
    if (themeBtn) themeBtn.onclick = window.toggleTheme;
    if (window.HEXA_CART && window.HEXA_CART.paint) window.HEXA_CART.paint();
    const langBtn = document.getElementById('langBtn');
    if (langBtn) langBtn.onclick = window.toggleLang;
    injectChromeStyles();
    applyTheme(root.getAttribute('data-theme'));
    wireSearch();
  }

  function injectChromeStyles(){
    if (document.getElementById('hexaChromeStyles')) return;
    const s = document.createElement('style');
    s.id = 'hexaChromeStyles';
    s.textContent = [
      '.nav .nav-track{color:var(--accent)}',
      '.nav .nav-track:hover{text-decoration:underline}',
      '@media(max-width:960px){.nav .nav-track{display:none}}',
      '.side-menu .side-track{border-top:0;padding-top:0;border-bottom:1px solid var(--line);padding-bottom:14px;margin-bottom:14px}',
      '.copied-pill{position:absolute;z-index:9;background:var(--text);color:var(--bg);font-size:11.5px;font-weight:700;padding:4px 9px;border-radius:7px;opacity:0;transform:translateY(3px);transition:opacity .15s,transform .15s;pointer-events:none;white-space:nowrap}',
      '.copied-pill.on{opacity:1;transform:none}'
    ].join('');
    document.head.appendChild(s);
  }

  /* The header search is a real field: type, see matches under it, tap one. */
  function wireSearch(){
    const inp = document.getElementById('hdrSearch');
    const res = document.getElementById('hdrResults');
    if (!inp || !res) return;
    let timer = null;
    const close = () => { res.hidden = true; res.innerHTML = ''; };
    function render(q){
      const query = String(q || '').trim().toLowerCase();
      if (!query){ close(); return; }
      const list = (window.HEXA_CATALOG || []).filter(p => {
        const hay = (window.t('p.' + p.id + '.name') + ' ' + window.t('p.' + p.id + '.desc') + ' ' + p.id).toLowerCase();
        return hay.includes(query);
      }).slice(0, 6);
      res.innerHTML = list.length ? list.map(p => {
        const banded = (p.type === 'tier' || p.type === 'ladder') && p.tiers && p.tiers[0];
        const price = banded ? window.money(p.tiers[0][2])
          : p.type === 'contact' ? window.t('product.quote') : window.money(p.price);
        return `<a class="hdr-hit" href="/product?id=${encodeURIComponent(p.id)}">
          <img src="${p.img}" alt="" width="44" height="44">
          <span class="hdr-hit-t"><strong>${window.t('p.' + p.id + '.name')}</strong><em>${price}</em></span></a>`;
      }).join('') : `<div class="hdr-none">${window.t('common.noresults')}</div>`;
      res.hidden = false;
    }
    inp.addEventListener('input', e => {
      clearTimeout(timer);
      const v = e.target.value;
      timer = setTimeout(() => render(v), 120);
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape'){ inp.value = ''; close(); inp.blur(); }
      if (e.key === 'Enter'){
        e.preventDefault();
        const first = res.querySelector('a.hdr-hit');
        if (first) location.href = first.getAttribute('href');
        else { close(); location.href = '/#shop'; }
      }
    });
    document.addEventListener('click', e => {
      if (!res.hidden && !e.target.closest('.hdr-search')) close();
    });
    document.addEventListener('hexa:lang', () => { if (inp.value.trim()) render(inp.value); });
  }

  /* ---------- init ---------- */
  document.addEventListener('DOMContentLoaded', function(){
    chrome();
  wireMenu();
    swBoot();
    applyLang(window.I18N.current);
    document.dispatchEvent(new CustomEvent('hexa:ready'));
  });
})();

/* ---------- never run a stale page after a deploy ---------- */
(function(){
  // The version query only exists to bust the cache for one navigation.
  // Drop it from the address bar as soon as the page has loaded.
  try {
    var cur = new URL(location.href);
    if (cur.searchParams.has('_v')){
      cur.searchParams.delete('_v');
      var q = cur.searchParams.toString();
      history.replaceState(history.state, '', cur.pathname + (q ? '?' + q : '') + cur.hash);
    }
  } catch(e){}

  var mine = window.HEXA_PAGE_VERSION;
  if (!mine) return;
  fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(function(r){ return r.json(); })
    .then(function(d){
      if (!d || !d.version) return;
      var key = 'hexa_reload_' + d.version;
      if (d.version === mine){
        try { sessionStorage.removeItem(key); } catch(e){}
        return;
      }
      // One reload per new build per tab session: no version-check loop.
      var tried = false;
      try { tried = sessionStorage.getItem(key) === '1'; } catch(e){}
      if (tried) return;
      var u = new URL(location.href);
      if (u.searchParams.get('_v') === d.version) return;
      try { sessionStorage.setItem(key, '1'); } catch(e){}
      u.searchParams.set('_v', d.version);
      location.replace(u.toString());
    })
    .catch(function(){});
})();
