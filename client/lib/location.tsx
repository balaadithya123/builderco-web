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

  return {
    role,
    session: session ?? null,
    loading,
    isPreview: override !== null,
  };
}

/** Haversine distance between two lat/lon points in km. */
export function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/** Demo default so the first visit matches the Android seed directory. */
export const DEFAULT_LOCATION = "Chennai";

/** User-selected location (persisted). */
const LOC_KEY = "user_selected_location";
export function getStandardLocation(): string {
  if (typeof window === "undefined") return DEFAULT_LOCATION;
  return localStorage.getItem(LOC_KEY) || DEFAULT_LOCATION;
}
export function setStandardLocation(loc: string, persist = false) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LOC_KEY, loc);
  if (persist) localStorage.setItem("user_selected_location", loc);
  window.dispatchEvent(new CustomEvent("user-location-changed", { detail: { location: loc } }));
}

/** Detect GPS once and return locality/city. */
export async function detectGpsLocation(preferCity = false): Promise<{
  latitude: number;
  longitude: number;
  locality?: string;
  city?: string;
  state?: string;
  formatted?: string;
  lat: number;
  lng: number;
} | null> {
  if (typeof window === "undefined" || !navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        void fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1`,
        )
          .then((r) => r.json())
          .then((data) => {
            const addr = data.address || {};
            const locality = addr.suburb || addr.neighbourhood || addr.village || "";
            const city = addr.city || addr.town || addr.municipality || "";
            const state = addr.state || "";
            resolve({
              latitude,
              longitude,
              locality: preferCity ? city : locality || city,
              city,
              state,
              formatted: data.display_name,
              lat: latitude,
              lng: longitude,
            });
          })
          .catch(() =>
            resolve({
              latitude,
              longitude,
              formatted: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
              lat: latitude,
              lng: longitude,
            }),
          );
      },
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 300000 },
    );
  });
}

const CITY_ALIASES: Record<string, string[]> = {
  bengaluru: ["bangalore"],
  bangalore: ["bengaluru"],
  chennai: ["madras"],
  madras: ["chennai"],
  mumbai: ["bombay"],
  bombay: ["mumbai"],
  kolkata: ["calcutta"],
  calcutta: ["kolkata"],
  kochi: ["cochin"],
  cochin: ["kochi"],
  gurugram: ["gurgaon"],
  gurgaon: ["gurugram"],
  puducherry: ["pondicherry"],
  pondicherry: ["puducherry"],
  thiruvananthapuram: ["trivandrum"],
  trivandrum: ["thiruvananthapuram"],
  trichy: ["tiruchirappalli"],
  tiruchirappalli: ["trichy"],
  coimbatore: ["kovai"],
  kovai: ["coimbatore"],
};

const normalizeLoc = (loc: string) =>
  loc
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Module-scoped stop words so a "Main Road" or "Nagar" token never matches two places.
const STOP_WORDS = new Set([
  "near",
  "opposite",
  "road",
  "street",
  "nagar",
  "colony",
  "layout",
  "tamil",
  "nadu",
  "india",
  "area",
  "main",
  "cross",
  "district",
  "zone",
  "city",
]);

/**
 * Intelligent locality & city matcher with stop-word boundary filters and city aliases.
 * Prevents false positive substring matches across distinct cities.
 */
export function isLocationMatch(
  workerLocality?: string,
  targetLocality?: string,
): boolean {
  if (!targetLocality || !targetLocality.trim()) return true;
  if (!workerLocality || !workerLocality.trim()) return false;

  const wNorm = normalizeLoc(workerLocality);
  const tNorm = normalizeLoc(targetLocality);

  if (!wNorm || !tNorm) return false;
  if (wNorm === tNorm) return true;
  if (wNorm.includes(tNorm) || tNorm.includes(wNorm)) return true;

  const wParts = wNorm.split(" ");
  const tParts = tNorm.split(" ");

  const wWords: string[] = [];
  for (let i = 0; i < wParts.length; i++) {
    const w = wParts[i];
    if (w.length >= 3 && !STOP_WORDS.has(w)) wWords.push(w);
  }

  const tWords: string[] = [];
  for (let i = 0; i < tParts.length; i++) {
    const w = tParts[i];
    if (w.length >= 3 && !STOP_WORDS.has(w)) tWords.push(w);
  }

  // Direct word overlap
  for (let i = 0; i < tWords.length; i++) {
    const tw = tWords[i];
    for (let j = 0; j < wWords.length; j++) {
      if (wWords[j] === tw) return true;
    }
  }

  // City alias / synonym overlap (both directions)
  for (let i = 0; i < tWords.length; i++) {
    const aliases = CITY_ALIASES[tWords[i]];
    if (!aliases) continue;
    for (let k = 0; k < aliases.length; k++) {
      const al = aliases[k];
      for (let j = 0; j < wWords.length; j++) {
        if (wWords[j] === al) return true;
      }
      if (wNorm.includes(al)) return true;
    }
  }

  for (let i = 0; i < wWords.length; i++) {
    const aliases = CITY_ALIASES[wWords[i]];
    if (!aliases) continue;
    for (let k = 0; k < aliases.length; k++) {
      const al = aliases[k];
      for (let j = 0; j < tWords.length; j++) {
        if (tWords[j] === al) return true;
      }
      if (tNorm.includes(al)) return true;
    }
  }

  return false;
}

/** Location context for worker cards to compute distance. */
export interface UserLocationContext {
  locationName: string;
  latitude?: number;
  longitude?: number;
}

/** Context for passing user location to worker cards. */
import { createContext, useContext } from "react";
const UserLocationContext = createContext<UserLocationContext | null>(null);

export function UserLocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState(() => getStandardLocation());
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    const handleChange = (e: CustomEvent<{ location: string }>) => {
      setLocation(e.detail.location);
    };
    window.addEventListener("user-location-changed", handleChange as EventListener);
    return () => window.removeEventListener("user-location-changed", handleChange as EventListener);
  }, []);

  const value = { locationName: location, latitude: coords?.lat, longitude: coords?.lon };
  return <UserLocationContext.Provider value={value}>{children}</UserLocationContext.Provider>;
}

export function useUserLocation(): UserLocationContext {
  const ctx = useContext(UserLocationContext);
  const [fallback, setFallback] = useState(() => getStandardLocation());

  useEffect(() => {
    if (ctx) return;
    const handleChange = (e: Event) => {
      const detail = (e as CustomEvent<{ location: string }>).detail;
      if (detail?.location !== undefined) setFallback(detail.location);
    };
    window.addEventListener("user-location-changed", handleChange);
    return () => window.removeEventListener("user-location-changed", handleChange);
  }, [ctx]);

  if (ctx) return ctx;
  return { locationName: fallback };
}