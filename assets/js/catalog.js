/* Shop grid + pricing used for display. The Worker re-prices every order server-side,
   so editing prices here alone will NOT change what a customer is charged. */
window.HEXA_CATALOG = [
  { id:'hexa-card',       type:'fixed',   price:199, img:'assets/img/hexa-card.jpg', badge:'' },
  { id:'hexa-custom',     type:'fixed',   price:299, img:'assets/img/hexa-custom.jpg', badge:'popular' },
  { id:'hexa-trio',       type:'fixed',   price:750, img:'assets/img/hexa-trio.jpg', badge:'best' },
  { id:'hexa-pack',       type:'tier',    min:5,  max:9,  tiers:[[5,9,180]],   img:'assets/img/hexa-pack.jpg', badge:'' },
  { id:'hexa-business',   type:'tier',    min:10, max:19, tiers:[[10,19,150]], img:'assets/img/hexa-business.jpg', badge:'' },
  { id:'hexa-enterprise', type:'contact', contactAt:20, img:'assets/img/hexa-enterprise.jpg', badge:'' },
  { id:'nfc-medal',   type:'fixed',   price:250, img:'assets/img/nfc-medal.jpg', badge:'' },
  { id:'hexa-duo',        type:'fixed',   price:400, img:'assets/img/hexa-duo.jpg', badge:'' }
];
window.HEXA_priceFor = function(id, qty){
  const p = window.HEXA_CATALOG.find(x => x.id === id);
  if (!p) return null;
  qty = Math.max(1, parseInt(qty, 10) || 1);
  if (p.type === 'fixed') return { unit:p.price, total:p.price * qty, qty:qty };
  if (p.type === 'contact') return { contact:true, qty:qty };
  if (p.type === 'tier') {
    if (qty >= p.contactAt) return { contact:true, qty:qty };
    if (qty < p.min) qty = p.min;
    if (qty > p.max) qty = p.max;
    const row = p.tiers.find(t => qty >= t[0] && qty <= t[1]);
    if (!row) return null;
    return { unit:row[2], total:row[2] * qty, qty:qty };
  }
  return null;
};
