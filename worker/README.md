# Hexa store API (Cloudflare Worker)

The backend for hexagosolutions.tech: orders, payment proof, admin panel API,
audit log, rate limits, Turnstile verification and Telegram notifications.
It is a single Cloudflare Worker with a D1 (SQLite) database.

The storefront itself is static HTML/CSS/JS at the repo root and is served by
GitHub Pages. This folder is only the API.

## Files

| Path | What it is |
| --- | --- |
| `src/index.js` | Worker entry: public API (order create, payment submit, order lookup, invoice), Turnstile check, rate limits, notifications |
| `src/admin.js` | Admin panel API: login, orders, status changes, audit log, notifications, banned IPs, settings |
| `src/lib.js` | Shared helpers: JSON responses, CORS, validation, auth, ids |
| `schema.sql` | Full D1 schema (orders, audit_log, settings, screenshots, banned_ips, notifications, rate_limits) |
| `wrangler.toml` | Deploy config. Personal values are placeholders here, see below |
| `package.json` | Wrangler dev dependency and scripts |

## Before you deploy: read this

`wrangler.toml` in this repo has **placeholders** for three values that must
never be committed to a public repo:

- `TELEGRAM_CHAT_ID` (where order notifications go)
- `NOTIFY_EMAIL`
- the Telegram bot token and the Turnstile secret, which are Worker **secrets**

They are already set on the live worker. Deploy with `--keep-vars` so a deploy
does not blank them:

```bash
npx wrangler deploy --keep-vars
```

Without `--keep-vars`, Cloudflare will apply the placeholder values and
notifications will stop. If that ever happens, set the real values in the
dashboard (Workers & Pages -> hexa-store-api -> Settings -> Variables) and
deploy again with `--keep-vars`.

## Deploy, step by step

```bash
cd worker
npm install                      # installs wrangler
npx wrangler login               # or export CLOUDFLARE_API_TOKEN=...
npx wrangler deploy --keep-vars
```

The deploy prints a version id and the worker URL
(`https://hexa-store-api.hexagosolutions.workers.dev`). Nothing else in the
site needs to change: the storefront reads the API base from
`assets/js/config.js`.

Secrets, if you ever need to set them on a fresh worker:

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TURNSTILE_SECRET
```

## Database

D1 database `hexa-store`, id `b1f512e3-64c6-400b-827f-2f49d6e60a2f`, bound as
`env.DB`. To create it from scratch:

```bash
npx wrangler d1 create hexa-store
npx wrangler d1 execute hexa-store --remote --file schema.sql
```

Take a backup before touching live data:

```bash
npx wrangler d1 export hexa-store --remote --output backup-$(date +%Y%m%d-%H%M%S).sql
```

## Verify a deploy

1. `curl -s -o /dev/null -w '%{http_code}\n' -X POST https://hexa-store-api.hexagosolutions.workers.dev/api/orders -H 'content-type: application/json' -H 'Idempotency-Key: probe-1' -d '{}'` should return 400 or 403, never 500.
2. A POST to `/api/orders` without a Turnstile token must return `403 {"code":"TURNSTILE"}` while `TURNSTILE_ENFORCE` is `1`.
3. Open the panel at https://hexagosolutions.tech/panel/ and check the footer build number matches the site.

## Current protection settings (as deployed)

- Turnstile enforced on order create and payment submit.
- Rate limits per IP, in the `rate_limits` table: order create 10/hour, payment 10/hour, order lookup 60/hour.
- Admin login lockout: 6 wrong passwords per IP, 15 minute lock.
- Every admin action writes an `audit_log` row.
