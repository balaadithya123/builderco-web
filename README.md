# Builderco

A local-trades marketplace: clients find workers, agencies and material
suppliers near them, workers keep a verified track record, and suppliers quote
on jobs.

React SPA + Express API in one codebase, TypeScript throughout.

## Quick start

```powershell
npm install
Copy-Item .env.example .env      # then fill in the keys you need
npm run dev                      # http://localhost:3000
```

The dev server runs the SPA and the API on a single port (3000) through one Vite
server that mounts Express as middleware.

## Routes

| Route | Page |
|---|---|
| `/` | **Landing** for anonymous visitors; signed-in users are redirected by role |
| `/landing`, `/overview`, `/about` | the same landing |
| `/home`, `/app`, `/explore` | the app homepage |
| `/search` | search results |
| `/worker`, `/worker/:id` | worker profile |
| `/materials`, `/materials/:id` | materials and supplier profile |
| `/join`, `/register` | worker sign-up |
| `/register-agency`, `/register-supplier` | agency and supplier sign-up |
| `/worker-dashboard`, `/worker-passbook`, `/leads` | worker tools |
| `/agency`, `/agency/team`, `/agency/projects`, `/agency/account` | agency tools |
| `/supplier`, `/supplier/catalogue`, `/supplier/quotes` | supplier tools |
| `/admin/analytics`, `/admin/suppliers`, `/admin/portfolio` | admin |
| `*` | not found |

The full list, including redirect aliases, is in `client/App.tsx`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | dev server on port 3000 (client + API, hot reload) |
| `npm run build` | production build → `dist/spa` (client) + `dist/server` (API) |
| `npm start` | serve the production build |
| `npm run test` | Vitest, one run |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run format.fix` | Prettier |

Run `npm run typecheck` and `npm run test` before opening a pull request.

## Structure

```
client/            React SPA
├── pages/         route components (Index.tsx = app homepage)
├── components/    UI; components/landing/ holds the marketing landing prototype
├── lib/           supabase client, i18n, analytics, geometry helpers
├── data/          seed data used when Supabase is not configured
└── global.css     Tailwind theme and design tokens

server/            Express API, mounted into Vite in dev
shared/            types used by both sides
public/            static files served as-is
docs/              design history and structural notes
prev-versions/     archived, non-served designs
```

Path aliases: `@/*` → `client/`, `@shared/*` → `shared/`.

## The landing page

`/` renders a self-contained prototype from `client/components/landing/`. It is
shipped as four raw assets (HTML, CSS, JS, types) imported with Vite's `?raw`
suffix and mounted into `#bc-root` by `BuilderCoV2Landing`, which also tears
down the injected `<style>`, font links and script on unmount.

Two things are app-owned rather than prototype-owned: CTA routing (the prototype
`data-go` attributes are mapped to React Router paths) and hiding the floating
chat/voice buttons on landing routes. See
`prev-versions/2026-12-14-landing-v2-live/README.md` for the full mechanism.

## Environment

`.env.example` lists every key. Nothing is required to boot the app: without
Supabase it falls back to seed data in `client/data/seed.ts`, and Google Maps /
Resend / Gemini features degrade to manual input or are hidden.

Never commit `.env`.

## Design history

`docs/design-history.md` lists every homepage and landing this repo has carried,
its routes, its commit anchor and the hashes of its files.
`docs/home-v2-guardrails.md` describes the homepage's structure and the rules to
follow when editing it.

Superseded designs live in `prev-versions/` and are never imported or served.

## Deployment

`npm run build` produces a self-contained client and server. Vercel
(`vercel.json`) and Netlify (`netlify.toml`) configs are both present; Capacitor
is configured for the Android build.
