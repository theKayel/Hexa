/* Hexa store config - edit these values, nothing else needs changing. */
window.HEXA_CONFIG = {
  // Cloudflare Worker API base (no trailing slash)
  apiBase: 'https://hexa-store-api.hexagosolutions.workers.dev',
  // Client pages Worker (panel API for pages; links use the Worker's own public base)
  pagesBase: 'https://hexa-pages.hexagosolutions.workers.dev',
  // Shown on the contact page until the store settings override them.
  contactEmail: 'info@hexagosolutions.tech',
  contactWhatsapp: '',
  // Set to false to switch the service worker off and clear its caches on the next visit.
  swEnabled: true,
  currency: 'EGP',
  deliveryWindow: '7-14'
};
