/**
 * Landing v2 — the approved Builderco-v2 prototype, served at `/` (via
 * RootRoute, anonymous visitors only) and at /landing, /overview and /about.
 *
 * The prototype's own HTML, CSS and scroll engine live in
 * client/components/landing/ and are mounted untouched. The app homepage
 * (v2, frozen) stays at /home, /app and /explore.
 */
import BuilderCoV2Landing from "@/components/landing/BuilderCoV2Landing";

export default function LandingV2() {
  return <BuilderCoV2Landing />;
}
