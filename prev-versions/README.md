# prev-versions

Archive of superseded builds. Nothing in here is imported by the app, bundled
or served — it exists so a replaced implementation can be inspected or restored
without digging through git history.

## Convention

When a build is finalised and a new version replaces it:

1. Create `prev-versions/<YYYY-MM-DD>-<short-name>/`.
2. Move the superseded source (zip or files) and any one-off scripts into it.
3. Add a `README.md` saying what it was, what replaced it, and why.
4. Delete anything that only the archived version used from the live source
   tree — imports, styles, assets, routes.
5. Never archive generated output (`dist/`, `dev-dist/`); delete it and let the
   build recreate it.

## Contents

| Folder | Replaced by | Date |
|---|---|---|
| `2026-12-13-original-homepage-navbar/` | `client/pages/Index.tsx` (v2 homepage, tag `home-v2-frozen`) | 2026-12-13 |
| `2026-12-14-landing-v2-live/` | still live at `/` — frozen reference copy, not a replacement | 2026-12-14 |
| `2026-12-15-dead-legacy-ui/` | superseded components nothing imported (9 files) | 2026-12-15 |

The second folder is a snapshot of the design that is *currently* shipping, kept
so a future replacement has a known-good reference to diff against. It is not a
retired design, and the live files remain authoritative.
