import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type ViewerRole = "customer" | "worker" | "agency" | "supplier";

const OVERRIDE_KEY = "builderco_preview_role";
const ROLE_EVENT = "builderco-preview-role-changed";

/** Read the preview role override (dev/preview only). */
export function getPreviewRoleOverride(): ViewerRole | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(OVERRIDE_KEY);
  if (raw === "customer" || raw === "worker" || raw === "agency" || raw === "supplier")
    return raw;
  return null;
}

export function setPreviewRoleOverride(role: ViewerRole | null) {
  if (typeof window === "undefined") return;
  if (role) window.localStorage.setItem(OVERRIDE_KEY, role);
  else window.localStorage.removeItem(OVERRIDE_KEY);
  window.dispatchEvent(new Event(ROLE_EVENT));
}

export function normalizeRole(raw: unknown): ViewerRole {
  if (raw === "worker" || raw === "agency" || raw === "supplier") return raw;
  return "customer";
}

/** True when the stored metadata role identifies an existing account type. */
export function isKnownRole(raw: unknown): boolean {
  return (
    raw === "worker" ||
    raw === "agency" ||
    raw === "supplier" ||
    raw === "customer" ||
    raw === "employer"
  );
}

export function roleHomePath(role: ViewerRole): string {
  switch (role) {
    case "worker":
      return "/worker-dashboard";
    case "agency":
      return "/agency";
    case "supplier":
      return "/supplier";
    default:
      return "/home";
  }
}

export interface ViewerState {
  role: ViewerRole;
  session: any | null;
  loading: boolean;
  isPreview: boolean;
  isLoggedIn: boolean;
}

/** Resolve the effective role from the preview override or the live session. */
export function useViewer(): ViewerState {
  const [session, setSession] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [override, setOverride] = useState<ViewerRole | null>(() =>
    getPreviewRoleOverride(),
  );

  useEffect(() => {
    const onRole = () => setOverride(getPreviewRoleOverride());
    window.addEventListener(ROLE_EVENT, onRole);
    window.addEventListener("storage", onRole);
    return () => {
      window.removeEventListener(ROLE_EVENT, onRole);
      window.removeEventListener("storage", onRole);
    };
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_e, s) => {
      if (active) setSession(s ?? null);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const sessionRole = normalizeRole(session?.user?.user_metadata?.role);
  const role = override ?? sessionRole;
  const isLoggedIn = !!session || override !== null || !supabase;

  return {
    role,
    session: session ?? null,
    loading,
    isPreview: override !== null,
    isLoggedIn,
  };
}
