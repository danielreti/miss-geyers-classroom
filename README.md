# TeachSuite

A classroom toolkit (whiteboard, planner, pickers, games) built with React + Vite
and deployed on **Cloudflare Workers** with a **D1** database for accounts and
cross-device sync. Live at **https://teachsuite.danandgem.com**.

## Architecture

| Piece | What it does |
| --- | --- |
| `src/` | React SPA (all the classroom tools) |
| `worker/` | The Cloudflare Worker: serves the built SPA and the `/api/*` JSON API |
| `worker/migrations/` | D1 schema migrations |
| `wrangler.jsonc` | Worker name, custom domain, assets, D1 binding, SPA fallback |

### Accounts

The app ships blank and everything sits behind an account, so each account's
work is its own.

- **Passwordless sign-in.** `POST /api/auth/request-code` emails a six-digit
  code (via Resend); `POST /api/auth/verify-code` checks it and starts a
  session. Codes are stored hashed in D1, expire after 10 minutes, allow five
  tries, and are rate-limited to one a minute / ten a day per address.
- An account is created by the first successful code: the username sent with
  the request is used, and it only ever appears on the Ideas & Bugs board.
- Cookie sessions (`HttpOnly`, `SameSite=Lax`, hashed tokens in D1, 30 days,
  sliding while the app is used, revocable).
- With no `RESEND_API_KEY` the code is written to the Worker log instead
  (`npm run dev` output, or `wrangler tail` in production), so nobody can be
  locked out of their own app.

### Sync

Each feature keeps a JSON document per account in the `documents` table
(`whiteboard`, `planner`, `soundtrails`, `student-lists`, ...). localStorage
stays the instant, offline cache; saves are pushed (debounced) with a revision
check, and conflicts (rare — the same document changed on two devices) prompt
"keep the account copy or keep this device's copy". On first sign-in an empty
account is filled from the device automatically.

## Local development

```sh
npm install
npm run db:migrate:local   # create the local D1 schema (once)
npm run dev                # Vite + the Worker in workerd, with local D1
```

Sign-in codes are printed to the dev server output while `RESEND_API_KEY` is
unset, which is how the whole sign-in flow is tested locally.

Other commands:

```sh
npm run lint
npm run build              # client -> dist/client, worker -> dist/teachsuite
npm run preview            # preview the production build in workerd
```

## Deploying to Cloudflare

One-time setup (needs your Cloudflare account):

```sh
npx wrangler login
npx wrangler d1 create teachsuite
# copy the database_id from the output into wrangler.jsonc
npm run db:migrate:remote
npm run deploy             # builds and runs wrangler deploy
npx wrangler secret put RESEND_API_KEY   # so codes are emailed, not logged
```

`wrangler.jsonc` binds the custom domain `teachsuite.danandgem.com` and sets
`workers_dev: false`, so the Worker only answers on that hostname.

## Testing

Pure logic (canvas geometry, colour maths, one-time codes) is exercised with Node
scripts — for example `node worker/lib/otp.test.js` checks code generation,
email/username validation and the expiry and rate-limit rules. The API is
smoke-tested locally by running `npm run dev` and calling `/api/health`,
`/api/auth/*` and `/api/documents/*`.

