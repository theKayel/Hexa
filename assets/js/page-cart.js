/* The cart page: every line with its quantity, its price and its total, then one
   checkout over all of them. */
function renderCart(){
  const box = document.getElementById('cartView');
  if (!box) return;
  const c = window.HEXA_CART.priced();
  if (!c.lines.length){
    box.innerHTML = '<div class="alert warn" style="margin:0 0 16px">' + t('cart.empty') + '</div>' +
      '<a class="btn btn-primary" href="index.html#shop">' + t('cart.shop') + '</a>';
    return;
  }
  const rows = c.lines.map(l => {
    const p = l.entry;
    const name = t('p.' + l.id + '.name');
    const img = p ? p.img : '';
    const unit = l.known ? window.money(l.calc.unit) : '&#8212;';
    const total = l.known ? window.money(l.calc.total) : '&#8212;';
    const logo = (window.HEXA_logoFor ? window.HEXA_logoFor(l.id) : null);
    /* Not .card: that class stacks its children in a column, and a cart line is a
       row. The row is written out here so it cannot inherit the card's direction. */
    return `<div style="display:flex;flex-direction:row;flex-wrap:nowrap;gap:14px;padding:14px;margin:0 0 12px;align-items:center;border:1px solid var(--line);border-radius:14px;background:var(--surface)">
        <img src="${img}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px;background:var(--surface-2)">
        <div style="flex:1 1 auto;min-width:0">
          <div style="font-weight:700">${name}</div>
          ${l.known ? `<div class="hint" style="margin-top:2px">${unit} &times; ${window.num(l.qty)}</div>` : `<div class="hint" style="margin-top:2px">&#8212;</div>`}
          ${logo ? `<div class="hint" style="margin-top:4px">${t('cart.logoSet')}</div>` : (p && p.requires_image ? `<div class="hint" style="margin-top:4px;color:var(--warn)">${t('cart.logoMissing')} <a href="product.html?id=${encodeURIComponent(l.id)}">${t('cart.addLogo')}</a></div>` : '')}
        </div>
        <div class="qty" style="flex:0 0 auto">
          <button type="button" data-minus="${l.id}" aria-label="minus">&minus;</button>
          <input type="text" inputmode="numeric" value="${window.num(l.qty)}" data-qty="${l.id}" aria-label="${t('common.qty')}">
          <button type="button" data-plus="${l.id}" aria-label="plus">+</button>
        </div>
        <div style="min-width:92px;text-align:end;font-weight:800">${total}</div>
        <button class="icon-btn" type="button" data-remove="${l.id}" aria-label="${t('cart.remove')}" title="${t('cart.remove')}">&#10005;</button>
      </div>`;
  }).join('');

  box.innerHTML = rows +
    `<div class="total-line" style="margin-top:16px"><span>${t('common.total')}</span><strong id="cartTotal">${c.ok ? window.money(c.total) : '&#8212;'}</strong></div>
     <p class="hint" style="margin:0 0 14px">${t('cart.shipNote')}</p>
     <button class="btn btn-primary" id="cartGo" style="width:100%;height:52px;font-size:16px"${c.ok ? '' : ' disabled'}>${t('cart.checkout')}</button>`;

  const digits = v => String(v == null ? '' : v)
    .replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x0660)
    .replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x06F0);
  box.querySelectorAll('[data-plus]').forEach(b => b.onclick = () => {
    const id = b.getAttribute('data-plus');
    const l = window.HEXA_CART.lines().find(x => x.id === id);
    window.HEXA_CART.set(id, (l ? l.qty : 1) + 1);
    renderCart();
  });
  box.querySelectorAll('[data-minus]').forEach(b => b.onclick = () => {
    const id = b.getAttribute('data-minus');
    const l = window.HEXA_CART.lines().find(x => x.id === id);
    window.HEXA_CART.set(id, (l ? l.qty : 1) - 1);
    renderCart();
  });
  box.querySelectorAll('[data-qty]').forEach(inp => {
    inp.onchange = () => { window.HEXA_CART.set(inp.getAttribute('data-qty'), parseInt(digits(inp.value), 10)); renderCart(); };
  });
  box.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
    window.HEXA_CART.remove(b.getAttribute('data-remove'));
    renderCart();
  });
  const go = document.getElementById('cartGo');
  if (go) go.onclick = () => { location.href = 'checkout.html?cart=1'; };
  /* The header count is repainted from the same list this page just drew, so the
     badge and the lines can never disagree. */
  if (window.HEXA_CART) window.HEXA_CART.paint();
}
document.addEventListener('hexa:ready', renderCart);
document.addEventListener('hexa:lang', renderCart);
document.addEventListener('hexa:catalog', renderCart);
