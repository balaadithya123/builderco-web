import type { ViewerRole } from "@/lib/role";

const INTENT_ROLE_KEY = "builderco.oauth.intentRole";

export type GoogleIntentRole = ViewerRole | "employer";

/**
 * Remember the role the visitor picked before leaving for Google OAuth.
 * Stored per-tab so the callback can pre-select the same role on profile setup.
 */
export function setGoogleIntentRole(role?: GoogleIntentRole | null) {
  if (typeof window === "undefined") return;
  try {
    if (role) window.sessionStorage.setItem(INTENT_ROLE_KEY, role);
    else window.sessionStorage.removeItem(INTENT_ROLE_KEY);
  } catch {
    // Session storage may be unavailable in private browsing; OAuth still works.
  }
}

/** Read and clear the remembered role. Legacy "employer" maps to "customer". */
export function consumeGoogleIntentRole(): ViewerRole | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(INTENT_ROLE_KEY);
    window.sessionStorage.removeItem(INTENT_ROLE_KEY);
    if (raw === "employer") return "customer";
    if (raw === "worker" || raw === "agency" || raw === "supplier" || raw === "customer") {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}
