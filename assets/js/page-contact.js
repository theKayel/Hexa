document.addEventListener('hexa:ready', async () => {
  const s = await window.API.settings();
  const wa = (s.whatsapp || window.HEXA_CONFIG.contactWhatsapp || '').replace(/[^\d+]/g, '');
  const mail = (s.email || '').trim();
  const digits = wa.replace(/^\+/, '');
  const waHref = wa ? 'https://wa.me/' + digits : 'contact.html';
  ['waLink', 'waLink2'].forEach(id => { const e = document.getElementById(id); if (e) e.href = waHref; });
  ['mailLink', 'mailLink2'].forEach(id => { const e = document.getElementById(id); if (e) e.href = 'mailto:' + mail; });
  // the number is never written into the page; WhatsApp is the only way in
  if (!mail) ['mailLink','mailLink2'].forEach(id => { const e = document.getElementById(id); if (e) { const row = e.closest('.card') || e.closest('.cta-row') || e.parentElement; if (row) row.style.display = 'none'; } });
});
