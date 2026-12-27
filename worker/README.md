# Cloudflare Workers test deployment

This Worker serves the same React SPA (`dist/spa`) and the same Express API
(`server/index.ts`) as the Vercel deployment, under the Worker name
`builderco-web-test`.

## How it works

- `wrangler.toml` uploads `dist/spa` as static assets and runs `worker/index.ts`
  first for every request.
- Request order in `worker/index.ts`:
  1. `/api/*` -> Express app bridged with Cloudflare's `cloudflare:node`
     `httpServerHandler` (no Vercel changes, no duplicated API routes).
  2. Existing files -> served from the `ASSETS` binding.
  3. Navigation routes -> `index.html` (React Router).
  4. Anything else (e.g. a missing `/assets/*.js`) -> real `404`, never HTML.
- Vercel stays untouched: `vercel.json`, `server/node-build.ts` and the Vercel
  build output (`dist/server`) are unchanged.

## Environment variables

The `builderco-test` Supabase project does not exist yet (the Supabase account
only has `App_1`, the live production project, and `Handoff Hub`). To make sure
the test Worker can never read or write the live database, `wrangler.toml`
sets the Supabase variables to a non-resolvable placeholder
(`https://builderco-test.invalid`). The client build script
`build:worker:client` bakes the same placeholder into the bundle, because
`client/lib/supabase.ts` and `server/lib/supabase.ts` otherwise fall back to
the live `App_1` project when env vars are missing.

When the `builderco-test` project exists, replace these values (never commit
real keys; use `wrangler secret put` for anything sensitive):

| Name | Kind | Used by |
| --- | --- | --- |
| `SUPABASE_URL` | runtime var | Express API |
| `SUPABASE_ANON_KEY` | runtime var | Express API |
| `SUPABASE_SERVICE_ROLE_KEY` | runtime secret | Express API (admin/profile writes) |
| `VITE_SUPABASE_URL` | build-time var | client bundle (`build:worker:client`) |
| `VITE_SUPABASE_ANON_KEY` | build-time var | client bundle |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | build-time var | client bundle |
| `VITE_GOOGLE_MAPS_API_KEY` | build-time var | client maps |
| `VITE_PUBLIC_BUILDER_KEY` | build-time var | client |
| `GOOGLE_MAPS_API_KEY` | runtime var | `/api/maps/*` |
| `GEMINI_API_KEY` | runtime secret | chat / voice / portfolio screening |
| `RESEND_API_KEY` | runtime secret | email |
| `RESEND_FROM_EMAIL` | runtime var | email |
| `ALLOWED_ORIGINS` | runtime var | CORS allow-list |
| `PING_MESSAGE` | runtime var | `/api/ping` |

## Commands

```bash
# Build the SPA with the safe placeholder backend config
npm run build:worker:client

# Local Worker (http://127.0.0.1:8787)
npm run dev:worker

# Deploy (needs Cloudflare auth: `wrangler login` or CLOUDFLARE_API_TOKEN)
npm run deploy:worker

# Deploy without auth to a temporary preview account (expires; claim via the
# printed link to keep the Worker)
npx wrangler deploy --temporary
```

## Verified behaviour

- `GET /` -> `200 text/html` (built `index.html`).
- `GET /assets/index-*.js` and `index-*.css` -> `200` with the real JS/CSS
  bundles; content matches the local build.
- `GET /assets/<missing>.js` -> `404 text/plain` (not HTML).
- `GET /workers/<id>` (navigation) -> `200 text/html` (SPA route).
- `GET /api/ping` -> `200 {"message":"ping"}`.
- `GET /api/workers` without a session -> `401` (same auth check as `main`).
- `GET /api/maps/geocode` -> `200` JSON fallback data.
- Browser load of `/`, `/login`, `/register` renders the real Builderco UI.
