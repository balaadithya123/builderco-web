import { useEffect } from "react";
import BuilderCoV2Landing from "@/components/landing/BuilderCoV2Landing";

/**
 * Public landing page. Renders the approved Builderco v2 design exactly as in
 * the HTML prototype (see components/landing/BuilderCoV2Landing.tsx).
 */
export default function LandingPage() {
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    if (wasDark) {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
    }
    document.body.classList.add("lv2-landing");
    return () => {
      document.body.classList.remove("lv2-landing");
      if (wasDark || localStorage.getItem("localworker_theme") === "dark") {
        root.classList.add("dark");
        root.setAttribute("data-theme", "dark");
      }
    };
  }, []);
  return <BuilderCoV2Landing />;
}
