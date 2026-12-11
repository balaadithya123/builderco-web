import type { Worker } from "@shared/workers";
import { getDistance, isLocationMatch } from "@/lib/location";

/**
 * One query function for every "near you" surface.
 *
 * The P0 bug in the old web app was that each rail filtered differently, so a
 * cleaner profile could list plumbers and Chennai could list Bengaluru
 * localities. Everything now goes through `getNearbyWorkers`.
 */
export const SEARCH_RADIUS_KM = 60;

type CityInfo = { name: string; lat: number; lng: number; aliases: string[] };

const CITIES: CityInfo[] = [
  { name: "Chennai", lat: 13.0827, lng: 80.2707, aliases: ["madras"] },
  { name: "Bangalore", lat: 12.9716, lng: 77.5946, aliases: ["bengaluru"] },
  { name: "Coimbatore", lat: 11.0168, lng: 76.9558, aliases: ["kovai"] },
  { name: "Mumbai", lat: 19.076, lng: 72.8777, aliases: ["bombay"] },
  { name: "Hyderabad", lat: 17.385, lng: 78.4867, aliases: [] },
  { name: "Pune", lat: 18.5204, lng: 73.8567, aliases: [] },
  { name: "Delhi", lat: 28.6139, lng: 77.209, aliases: ["new delhi"] },
  { name: "Kolkata", lat: 22.5726, lng: 88.3639, aliases: ["calcutta"] },
];

/** Neighbourhood-only searches ("Adyar") still resolve to the right city. */
const LOCALITY_CITY: Record<string, string> = {
  adyar: "Chennai",
  "t nagar": "Chennai",
  "t. nagar": "Chennai",
  velachery: "Chennai",
  "anna nagar": "Chennai",
  mylapore: "Chennai",
  guindy: "Chennai",
  sriperumbudur: "Chennai",
  tambaram: "Chennai",
  porur: "Chennai",
  indiranagar: "Bangalore",
  koramangala: "Bangalore",
  "hsr layout": "Bangalore",
  whitefield: "Bangalore",
  jayanagar: "Bangalore",
  "rs puram": "Coimbatore",
  gandhipuram: "Coimbatore",
};

const normalizeToken = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const cityByName = (name: string | null) =>
  name ? CITIES.find((city) => city.name === name) ?? null : null;

/** Resolve a free-text location ("Adyar, Chennai", "HSR Layout", "Bengaluru") to a city. */
export function resolveCity(value?: string | null): string | null {
  if (!value || !value.trim()) return null;
  const norm = normalizeToken(value);

  for (const city of CITIES) {
    if (norm === normalizeToken(city.name)) return city.name;
    for (const alias of city.aliases) {
      if (norm === normalizeToken(alias)) return city.name;
    }
  }

  // "Chennai 600020", "near Chennai", etc.
  for (const city of CITIES) {
    const names = [city.name, ...city.aliases].map(normalizeToken);
    if (names.some((name) => norm.includes(name))) return city.name;
  }

  for (const [area, city] of Object.entries(LOCALITY_CITY)) {
    if (norm.includes(normalizeToken(area))) return city;
  }

  return null;
}

export function getWorkerCity(worker: Pick<Worker, "locality">): string | null {
  const locality = (worker.locality || "").trim();
  if (!locality) return null;
  const resolved = resolveCity(locality);
  if (resolved) return resolved;
  const parts = locality.split(",");
  return parts.length > 1 ? parts[parts.length - 1].trim() : locality;
}

export function getWorkerArea(worker: Pick<Worker, "locality">): string {
  const locality = (worker.locality || "").trim();
  return locality.split(",")[0].trim() || locality;
}

export function isTrustFlagged(worker: Worker): boolean {
  const flags = Array.isArray(worker.trust_flags)
    ? worker.trust_flags.map((flag) => String(flag).toLowerCase())
    : [];
  return (
    flags.some((flag) => flag.includes("trust") && flag.includes("flag")) ||
    (worker as Worker & { trustFlagged?: boolean }).trustFlagged === true
  );
}

export function isAway(worker: Pick<Worker, "away_until">): boolean {
  if (!worker.away_until) return false;
  const until = new Date(`${worker.away_until}T00:00:00`);
  if (Number.isNaN(until.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return until.getTime() >= today.getTime();
}

/** Locale-aware short date: "2026-12-15" -> "15 Dec". Never show raw ISO. */
export function formatAwayDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** "%.1f km" / "<1 km" per the app contract. */
export function formatDistance(km: number): string {
  if (!Number.isFinite(km) || km < 0) return "";
  if (km < 1) return "<1 km";
  return `${km.toFixed(1)} km`;
}

export type AvailabilityKind = "away" | "urgent" | "available" | "none";

export interface Availability {
  kind: AvailabilityKind;
  label: string;
}

/** Max one badge. Priority: Away > Urgent > Available > none. */
export function getAvailability(worker: Worker): Availability {
  if (isAway(worker)) {
    return {
      kind: "away",
      label: `Away until ${formatAwayDate(worker.away_until as string)}`,
    };
  }
  if (worker.available_today) {
    if (worker.urgent_today) return { kind: "urgent", label: "Urgent Jobs" };
    return { kind: "available", label: "Available Today" };
  }
  return { kind: "none", label: "" };
}

const CATEGORY_EQUIVALENTS: Record<string, string[]> = {
  electrician: ["electrician", "electrical"],
  plumber: ["plumber", "plumbing"],
  carpenter: ["carpenter", "carpentry", "woodwork"],
  painter: ["painter", "painting", "paint"],
  cleaner: ["cleaner", "cleaning", "housekeeping", "deep cleaning"],
  "ac repair": ["ac repair", "ac", "air conditioner", "air conditioning", "hvac"],
  mason: ["mason", "masonry"],
  "appliance repair": ["appliance repair", "appliance", "appliances"],
  all: ["all", "all services"],
};

const normalizeCategory = (value: string) =>
  normalizeToken(value).replace(/\b(services?|pros?|specialists?)\b/g, "").trim();

/** Category matching across the app's "Cleaning" vs web "Cleaner" labels. */
export function categoryMatches(workerCategory: string, requested?: string | null): boolean {
  if (!requested) return true;
  const wanted = normalizeCategory(requested);
  if (!wanted || wanted === "all") return true;
  const wantedList = CATEGORY_EQUIVALENTS[wanted] ?? [wanted];
  const actual = normalizeCategory(workerCategory);
  if (wantedList.some((item) => actual === item)) return true;
  return wantedList.some((item) => actual.includes(item) || item.includes(actual));
}

export function getStartingRate(worker: Worker): { amount: number; unit: "day" } | null {
  if (typeof worker.daily_rate === "number" && worker.daily_rate > 0) {
    return { amount: worker.daily_rate, unit: "day" };
  }
  return null;
}

const verified = (worker: Worker) => worker.phone_verified !== false;

/** Distance from the selected city centre, when the worker is in that city. */
export function getDistanceToWorker(
  worker: Worker,
  location?: string | null,
): number | null {
  const targetCity = resolveCity(location);
  if (!targetCity) return worker.distanceKm ?? null;
  if (getWorkerCity(worker) !== targetCity) return worker.distanceKm ?? null;
  const center = cityByName(targetCity);
  if (
    !center ||
    typeof worker.latitude !== "number" ||
    typeof worker.longitude !== "number"
  ) {
    return worker.distanceKm ?? null;
  }
  return getDistance(center.lat, center.lng, worker.latitude, worker.longitude);
}

export interface NearbyOptions {
  workers: Worker[];
  /** Selected area or city, e.g. "Adyar, Chennai". */
  location?: string | null;
  /** Explicit city override. */
  city?: string | null;
  /** Requested trade, e.g. "Cleaner" or "Cleaning". */
  category?: string | null;
  /** Worker currently being viewed (exclude from a "more like this" rail). */
  excludeId?: string | null;
  radiusKm?: number;
  onlyAvailable?: boolean;
  limit?: number;
}

export interface NearbyResult {
  workers: Worker[];
  /** Resolved city name, when known. */
  city: string | null;
  /** Workers considered before category/city/radius filtering. */
  total: number;
  /** Workers dropped because they were outside the city or 60 km radius. */
  outOfRange: number;
}

/**
 * Single nearby query used by Home, Search, Saved Circle and profile rails.
 * - excludes trust-flagged workers (never public)
 * - filters category (with Android label equivalents)
 * - filters by selected city and the app's 60 km radius
 * - demotes away workers to the end (or removes them with onlyAvailable)
 * - injects a resolved `distanceKm` for display
 */
export function getNearbyWorkers({
  workers,
  location,
  city,
  category,
  excludeId,
  radiusKm = SEARCH_RADIUS_KM,
  onlyAvailable = false,
  limit,
}: NearbyOptions): NearbyResult {
  const targetCity = resolveCity(city) ?? resolveCity(location) ?? (city?.trim() || null);
  const targetLabel = targetCity || (location?.trim() || null);
  const visible = workers.filter((worker) => !isTrustFlagged(worker));

  let outOfRange = 0;
  const matched: Worker[] = [];

  for (const worker of visible) {
    if (excludeId && worker.id === excludeId) continue;
    if (category && !categoryMatches(worker.category, category)) continue;

    const workerCity = getWorkerCity(worker);
    if (targetCity) {
      if (workerCity) {
        if (workerCity !== targetCity) {
          outOfRange += 1;
          continue;
        }
      } else if (!isLocationMatch(worker.locality, targetCity)) {
        outOfRange += 1;
        continue;
      }
    } else if (location && !isLocationMatch(worker.locality, location)) {
      outOfRange += 1;
      continue;
    }

    const center = cityByName(targetCity);
    let distance: number | null = worker.distanceKm ?? null;
    if (
      center &&
      typeof worker.latitude === "number" &&
      typeof worker.longitude === "number"
    ) {
      distance = getDistance(center.lat, center.lng, worker.latitude, worker.longitude);
    }

    if (distance !== null && distance > radiusKm) {
      outOfRange += 1;
      continue;
    }

    if (onlyAvailable && (!worker.available_today || isAway(worker))) continue;

    matched.push(distance !== null ? { ...worker, distanceKm: distance } : worker);
  }

  matched.sort((a, b) => {
    // Away workers always sit at the end of a list.
    const awayDiff = Number(isAway(a)) - Number(isAway(b));
    if (awayDiff !== 0) return awayDiff;

    const availableDiff = Number(Boolean(b.available_today)) - Number(Boolean(a.available_today));
    if (availableDiff !== 0) return availableDiff;

    const verifiedDiff = Number(verified(b)) - Number(verified(a));
    if (verifiedDiff !== 0) return verifiedDiff;

    const ratingA = Number(a.avg_rating ?? a.rating ?? 0);
    const ratingB = Number(b.avg_rating ?? b.rating ?? 0);
    if (ratingB !== ratingA) return ratingB - ratingA;

    const jobsDiff = Number(b.confirmed_jobs ?? 0) - Number(a.confirmed_jobs ?? 0);
    if (jobsDiff !== 0) return jobsDiff;

    return (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER);
  });

  return {
    workers: typeof limit === "number" ? matched.slice(0, limit) : matched,
    city: targetLabel,
    total: visible.length,
    outOfRange,
  };
}
