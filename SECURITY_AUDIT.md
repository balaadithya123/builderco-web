# Builderco web security audit (14-item checklist)

Scope: `builderco-web` server code. NOT checked: React client code (XSS sinks, keys in the built bundle), Supabase RLS policies.

## Before merging
Run `npm run typecheck && npm test` and check the Vercel preview. Do not edit `vercel.json`.

## Results
| # | Item | Result |
|---|------|--------|
| 1 | Script in username | Not checked (client). React escapes by default. |
| 2 | Change ID in URL | FAILED, fixed: portfolio delete, callback PATCH/DELETE, agency join/leave/remove-worker/projects lacked ownership checks. |
| 3 | /admin | Admin API passes. FAILED, fixed: agency dashboard gave the admin agency to any email containing "admin". |
| 4 | API key in browser | Server keys come from env. Client bundle not checked. |
| 5 | Prompt-inject AI | FAILED, fixed: chat/voice anonymous and unlimited. |
| 6 | Admin at signup | Passes. Suppliers auto-verified (decision needed). |
| 7 | Edit the price | Passes. |
| 8 | Fake a payment | N/A, no payments. |
| 9 | Redeem 100 times | FAILED, fixed: lead/track-record/post-a-need unlimited. |
| 10 | Order -1 items | Passes. |
| 11 | Guess login code | FAILED, fixed: no rate limits. |
| 12 | Query your database | FAILED, fixed: URL ids interpolated into PostgREST filters. |
| 13 | .env in Git | .gitignore had !.env. Fixed. Check history for old secrets. |
| 14 | Upload non-photo | FAILED, partly fixed (SSRF/javascript: URLs). Image bytes still not verified. |

## Still needs you
- Worker identity is a public phone number until SMS OTP is on. Set REQUIRE_PHONE_OTP=true once it works.
- /api/workers/register stays anonymous (rate limited).
- Add a Vercel Firewall rate-limit rule and static-page security headers in vercel.json.
- server/lib/supabase.ts returns a fake user when NODE_ENV=test; never set that in production.
- Rotate any secret ever committed to git history.
