# Miss Geyer's Classroom

A classroom toolkit (whiteboard, planner, pickers, games) built with React + Vite
and deployed on **Cloudflare Workers** with a **D1** database for accounts and
cross-device sync.

## Architecture

| Piece | What it does |
| --- | --- |
| `src/` | React SPA (all the classroom tools) |
| `worker/` | The Cloudflare Worker: serves the built SPA and the `/api/*` JSON API |
| `worker/migrations/` | D1 schema migrations |
| `wrangler.jsonc` | Worker name, assets, D1 binding, SPA fallback |

### Accounts

- Username + password sign-up; passwords are hashed with **PBKDF2-SHA256**
  (100k iterations — the maximum Cloudflare's runtime allows — with a per-user
  salt) using the Workers-native WebCrypto — no external auth service.
- Cookie sessions (`HttpOnly`, `SameSite=Lax`, hashed tokens in D1, 30 days,
  revocable). Login attempts are throttled per username/IP.
- **Optional two-factor auth**: TOTP authenticator apps with a QR enrolment
  flow, plus ten one-time recovery codes. Codes are replay-protected.
- The app still works fully **signed out** — everything is saved locally.
  Signing in adds cross-device sync.

### Sync

Each feature keeps a JSON document per account in the `documents` table
(`whiteboard`, `planner`, `soundtrails`, `student-lists`, ...). localStorage
stays the instant,
offline cache; saves are pushed (debounced) with a revision check, and conflicts
(rare — the same document changed on two devices) prompt "keep the account copy
or keep this device's copy". On first sign-in an empty account is filled from
the device automatically.

## Local development

```sh
npm install
npm run db:migrate:local   # create the local D1 schema (once)
npm run dev                # Vite + the Worker in workerd, with local D1
```

The dev server runs the Worker and the SPA together (Cloudflare Vite plugin), so
`/api/*` works exactly as it does in production. No Cloudflare account is needed
for local development.

Other commands:

```sh
npm run lint
npm run build              # client -> dist/client, worker -> dist/miss_geyers_classroom
npm run preview            # preview the production build in workerd
```

## Deploying to Cloudflare

One-time setup (needs your Cloudflare account):

```sh
npx wrangler login
npx wrangler d1 create miss-geyers-classroom
# copy the database_id from the output into wrangler.jsonc
npm run db:migrate:remote
npm run deploy             # builds and runs wrangler deploy
```

After the first deploy the app is live at
`https://miss-geyers-classroom.<your-subdomain>.workers.dev`. Add a custom
domain later via the Cloudflare dashboard or the `routes` field in
`wrangler.jsonc`.

## Testing

Pure logic (canvas geometry, colour maths, crypto, TOTP) is exercised with Node
scripts — for example, the TOTP implementation is checked against the RFC 6238
test vectors. The API is smoke-tested locally by running `npx wrangler dev` and
calling `/api/health`, `/api/auth/*` and `/api/documents/*`.
