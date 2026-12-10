# Landing v1 — React port (archived 2026-12-10)

The first React implementation of the Builderco landing page:

- `LandingV2.tsx` — 55KB page composition
- `SteelSignStage.tsx` — steel-sign intro
- `useScrollProgress.ts` — scroll progress hook
- `signLetters.ts` — letter paths
- `landing.css` — 37KB of scoped `.lv2` styles
- the matching `LandingPage.tsx` and `BrandLogo.tsx`

Superseded on 2026-12-10 by the v2 landing that now lives in
`client/components/landing/` (a pixel-parity mount of the approved
`Builderco-v2.html` prototype).

## Why it was replaced

- steel-sign intro lighting read as flat
- the category arc rail overlapped the heading on short viewports
- material card borders fragmented at section edges
- a stale service worker hid local edits

## Using this archive

Nothing in this folder is imported by the app; it is reference only.

`source.zip` contains the eight files listed above as they were before removal.

`one-off-fixes/` holds the PowerShell scripts used while iterating on v1. They
edit files that no longer exist (e.g. `client/components/landing/landing.css`)
and are kept only as a record of what was tried. They are not runnable.
