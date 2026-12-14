# Builderco-v2 landing (live design) — archived copy

The landing page that ships at `/` as of 2026-12-14, kept as a frozen reference.
It is not imported, bundled or served from this folder.

| | |
|---|---|
| Live files | `client/components/landing/`, `client/pages/LandingV2.tsx` |
| Live routes | `/` (anonymous visitors), `/landing`, `/overview`, `/about` |
| Source branch | `landingpage2` |
| Committed in | `911ce08` `feat(landing): serve the approved Builderco-v2 landing at /` |
| Copied | 2026-12-14 |

## What is in this folder

| File | Note |
|---|---|
| `client/components/landing/BuilderCoV2Landing.tsx` | React host: mounts the prototype, maps CTAs, injects CSS/fonts/script |
| `client/components/landing/builderco-v2.body.html` | the prototype markup (27 KB) |
| `client/components/landing/builderco-v2.css` | global prototype stylesheet (42 KB) |
| `client/components/landing/builderco-v2.script.js` | scroll/hero behaviour, run through `new Function` (32 KB) |
| `client/components/landing/raw.d.ts` | types for Vite `?raw` imports |
| `client/pages/LandingV2.tsx` | the route component that renders the above |
| `reference/v2-homepage.html` | static HTML render of the v2 homepage that lives at `/home` |

The files under `client/` mirror their live paths, so the folder can be diffed
against the live tree or restored wholesale.

## How the landing is built

The prototype ships as four untracked-by-React assets imported with Vite's
`?raw` suffix:

```ts
import bodyHtml from "./builderco-v2.body.html?raw";
import css from "./builderco-v2.css?raw";
import script from "./builderco-v2.script.js?raw";
```

`BuilderCoV2Landing` injects the markup into a `#bc-root` div, adds the
stylesheet as a `<style data-bc-v2>`, loads the two fonts as
`<link data-bc-v2>`, and evaluates the script inside `new Function`. Everything
is torn down on unmount, which is what stops the prototype's global `body` and
`:root` rules from leaking into the rest of the app.

Two behaviours are ours, not the prototype's:

- **CTA routing.** The prototype's `data-go` attributes are intercepted and
  mapped to React Router paths (`/login`, `/register`, `/materials`, `/join`,
  `/register-agency`, `/register-supplier`).
- **Floating widgets.** `App.tsx` hides `FloatingChatButton` and
  `VoiceAssistantCall` on landing routes. The prototype ships its own
  `HIDE_APP_CHROME` rule keyed to `body.lv2-landing`, but its script never adds
  that class, so the rule was dead and the buttons sat on top of the hero.

## Design note

The first ~4 screens are the prototype's signature *finale*: a `430vh` dark
section that traces the Builderco wordmark as you scroll before the hero
reveals. It looks like a rendering bug on a short viewport. It is not.

## Restoring it

The live files are byte-identical to this copy, so normal use needs no restore.
If the landing is ever replaced and you want it back:

```powershell
Copy-Item -Recurse -Force prev-versions/2026-12-14-landing-v2-live/client/* client/
```

That overwrites `LandingV2.tsx` and the five files in
`client/components/landing/`, but it does **not** re-add the route wiring or the
widget gate in `client/App.tsx` — restore those from commit `911ce08`.
