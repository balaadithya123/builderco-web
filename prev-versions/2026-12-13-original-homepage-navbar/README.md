# Original homepage (navbar era) — archived

The homepage design this repo carried **before** the v2 homepage was settled,
kept as reference. It is not imported, bundled or served.

| | |
|---|---|
| Source branch | `landingpage2` |
| Source commit | `be2b93a` (`chore: archive superseded landing v1, delete dev build output`) |
| Live now | `client/pages/Index.tsx` — the v2 homepage, tag `home-v2-frozen` |
| Routes that used it | `/` (via `RootRoute`), `/home`, `/app`, `/explore` |
| Routes now | `/` is the landing; `/home`, `/app`, `/explore` are the v2 homepage |

## Why it was archived

While the landing was being imported from `landingpage2` into this branch, that
branch still carried its own homepage: a `NavBar` + `TopBar` layout with
category and "verified pros" sections. This branch's homepage is the newer v2
design, and v2 is what ships. The older page was moved here rather than deleted
so the two can be compared side by side.

The v3 "Job Board" homepage that was prototyped in this branch was **not** kept:
it was scrapped before this archive was made.

## What is in this folder

| File | Note |
|---|---|
| `client/pages/Index.tsx` | the archived homepage (35 KB, 792 lines) |
| `client/components/NavBar.tsx` | its header |
| `client/components/BrandLogo.tsx` | its logo |
| `client/global.css` | the stylesheet it was built against (8.9 KB) |

`TopBar`, `TrustStripWorkerCard`, `PostNeedModal` and `PageSkeletons` are also
imported by that page, but they are identical to the live tree, so they were not
duplicated here.

## Restoring it

Do not restore it into the live tree while v2 is shipping. If you need to look
at it, copy this folder into a throwaway branch:

```powershell
git switch -c sandbox/old-homepage
Copy-Item -Recurse -Force prev-versions/2026-12-13-original-homepage-navbar/client/* client/
```

That overwrites `Index.tsx`, `NavBar.tsx`, `BrandLogo.tsx` and `global.css`, so
do it on a branch you intend to throw away.
