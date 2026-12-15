# 2026-12-15 — dead legacy UI

Nine components that were left in the live source tree after earlier design
changes replaced them. Nothing imported any of them (checked across
`client/`, `server/` and `shared/` before moving), so they were not bundled and
not reachable from any route. They are kept here verbatim, at their original
paths, so a piece can be restored without digging through git history.

Archived 2026-12-15, from `main` at `d592fec`.

## What was moved

| File | What it was | Why it was dead |
|---|---|---|
| `client/components/Hero3DCanvas.tsx` | Three.js/WebGL hero canvas for the pre-v2 homepage | Homepage v2 (`client/pages/Index.tsx`) replaced the 3D hero with the cream/terracotta layout. Only consumer of `three`, `@react-three/fiber`, `@react-three/drei` (deps intentionally left installed). |
| `client/components/PostNeedModal.tsx` | "Post a need" capture modal with AI parsing | Superseded by `/assistant` (`ChatAssistantPage.tsx`) and the search/requirements flow. |
| `client/components/ScreenshotShowcase.tsx` | Screenshot carousel used by an older marketing page | The marketing surface is now the landing prototype in `client/components/landing/`. |
| `client/components/TopBar.tsx` | Earlier desktop top bar (pre-`SiteHeader`) | Replaced by `client/components/SiteHeader.tsx`, which every page reaches through `PageShell`. |
| `client/components/TrackRecordFollowUpBanner.tsx` | Prompt to rate a finished job from the old track-record flow | Superseded by the `rating_reviews` dialog (`components/RatingReviewsDialog.tsx`). |
| `client/components/WorkerPortfolioGallery.tsx` | Standalone portfolio lightbox | `WorkerProfile.tsx` renders the portfolio inline now. |
| `client/components/materials/SupplierCard.tsx` | Old supplier list card | `Materials.tsx` and `SupplierProfilePage.tsx` render suppliers directly. `materials/categoryMeta.ts` is **still live** (used by `SupplierProfile.tsx`). |
| `client/components/materials/SupplierSkeleton.tsx` | Loading placeholder for the card above | Only the card used it. |
| `client/pages/AgencyProfileCompleteness.tsx` | Agency onboarding checklist screen, never routed | `client/App.tsx` has no route for it; the agency dashboard covers this. |

## Deliberately kept in the live tree

`client/components/TrustStripWorkerCard.tsx` is also unreferenced, but it was
just given the `rating_reviews` chip, so it stays. `TopBar`'s two remaining
helpers are still used: `LanguageSelector` (in `SiteHeader`) and `MobileMenu`
(in `SiteHeader`).

## To restore one of these

Copy the file back to the same path under `client/` and import it. No other file
in this folder needs to move with it.
