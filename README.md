# Hexa store

Static storefront for Hexa NFC cards, served by GitHub Pages on https://hexagosolutions.tech/.
The API, admin dashboard backend and database live in a separate Cloudflare Worker (`../worker`).

## Pages
- `index.html` shop grid, `product.html?id=...` product page, `checkout.html` order form
- `order.html?ref=...&token=...` order status and invoice download
- `admin.html` dashboard (orders, audit log, settings) - noindex
- `terms.html`, `returns.html`, `privacy.html`, `delivery.html`, `contact.html` legal and contact pages, English and Arabic

## Notes
- Prices in `assets/js/catalog.js` are display only; the Worker re-prices every order server-side.
- The API base URL is set in `assets/js/config.js`.
- Product images are AI-generated and visually edited; product pages carry a small note saying so.
- The previous HexaGO BPO site is preserved on the `legacy-bpo-site` branch.
