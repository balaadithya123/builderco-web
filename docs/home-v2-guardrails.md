# Home v2 — implementation guardrails

This page was rebuilt from `builderco-home-v2.html`. Most of the earlier bugs came
from drift between that reference and `client/pages/Index.tsx`. Keep the two in
sync.

## Source of truth

1. `builderco-home-v2.html` — layout, spacing, colours, motion, section order.
2. `client/lib/copy.ts` — every user-facing claim/label used by the home page.
3. `client/components/workers/WorkerCard.tsx` — the **only** worker card. Pass
   `index` so the entrance stagger works.

If the reference and the code disagree, the reference wins. If you intentionally
diverge, write the reason in a comment next to it.

## Section order (do not add/remove casually)

1. Hero — single centred column: eyebrow, headline, sub, search, quick chips.
2. Trades — 6 category tiles, then the Materials banner **inside** this section.
3. Professionals — heading + tabs + card grid.
4. Join CTA band.

The hero availability board ("Near you now") and the 4-item trust strip were
**intentionally removed** at the client's request — do not re-add them. Other extra
sections (fair-rate teaser, a standalone "Available today" rail, how-it-works,
saved-circle rail, popular localities) are also out of scope. Adding anything back
is a deliberate product decision, not a styling tweak.

## Copy rules

- Never call `t("some.key")` unless the key exists in `client/lib/i18n.tsx`. `t()`
  returns the raw key when it is missing, which shows up as `availableRailTitle`
  in the UI.
- Prefer `COPY.*` for home-page strings. Reuse existing keys only for nav/area/labels
  (`nav.*`, `hero.searchPlaceholder`, `hero.selectArea`, `area.*`, `pros.*`, `card.*`).
- There is **no** "Available today" headline. "Available today" survives only as
  the first Professionals tab (`COPY.proTabs.availableToday`).

## JSX / TS rules (the bug that broke the last build)

- **No IIFEs in JSX.** Never write `{(() => { ... })()}` inside `return`. Compute
  derived values before `return` (e.g. `filteredPros`, `count`, `cityLabel`).
- **No duplicate declarations/sections.** The last regression had `submitSearch`,
  `openCategory` and the available-today rail copy-pasted 3×.
- **No escaped quotes in attribute strings.** Use `cn(...)` or single quotes instead
  of `tone=\"olive\"`.
- Container is `.wrap` (defined in `client/global.css`, max 1200px, 16/24/32px
  padding). `site-container` does not exist — using it removes all side padding.

## Definition of done

Before calling the task complete, run all of these and wait for success:

```powershell
npx tsc --noEmit
npm run test
npm run build
```

Then eyeball the page at 390 / 768 / 1440 / 1920:
- content is centred with side padding (not edge-to-edge),
- the hero is a single centred column with the search bar spanning it,
- only one mobile bottom nav is rendered,
- no string looks like a code key (`pros.tabNearest`, `availableRailTitle`, …),
- the Materials banner sits directly under the category grid.
