import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  Search as SearchIcon,
  Heart,
  BadgeCheck,
  Building2,
  Users,
  MessageCircle,
  Sparkles,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  BrainCircuit,
  RotateCcw,
  AlertTriangle,
  X,
  Zap,
  Wrench,
  Hammer,
  Paintbrush,
  Brush,
  Wind,
  LayoutGrid,
  Star,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import PageShell from "@/components/PageShell";
import NavBar from "@/components/NavBar";
import WorkerCard from "@/components/workers/WorkerCard";
import RatingReviewsDialog from "@/components/RatingReviewsDialog";
import { type Worker } from "@/data/workers";
import { seedWorkers, seedAgencies, resolveWorkers } from "@/data/seed";
import type { WorkersResponse } from "@shared/api";
import { getSavedWorkerIds } from "@/lib/favorites";
import { logAnalyticsEvent } from "@/lib/analytics";
import { supabase } from "@/lib/supabase";
import {
  getStandardLocation,
  setStandardLocation,
  detectGpsLocation,
} from "@/lib/location";
import { getNearbyWorkers } from "@/lib/nearby";
import {
  fetchRatingSummaries,
  useRatingSummaries,
  useRatingSummary,
} from "@/lib/rating-reviews";
import { useLanguage } from "@/lib/i18n";
import { isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";

const categoryList = [
  { name: "All", label: "All Services", icon: LayoutGrid },
  { name: "Electrician", label: "Electricians", icon: Zap },
  { name: "Plumber", label: "Plumbers", icon: Wrench },
  { name: "Carpenter", label: "Carpenters", icon: Hammer },
  { name: "Painter", label: "Painters", icon: Paintbrush },
  { name: "Cleaner", label: "Cleaners", icon: Brush },
  { name: "AC Repair", label: "AC Repair", icon: Wind },
];

const stemWord = (word: string) => {
  const w = word.trim().toLowerCase();
  if (w.endsWith("ians") || w.endsWith("ian")) return w.replace(/ians?$/, "");
  if (w.endsWith("ers") || w.endsWith("er")) return w.replace(/ers?$/, "");
  if (w.endsWith("ors") || w.endsWith("or")) return w.replace(/ors?$/, "");
  if (w.endsWith("ing")) return w.replace(/ing$/, "");
  if (w.endsWith("s") && w.length > 3) return w.slice(0, -1);
  return w;
};

const matchStandardCategory = (val: string) => {
  if (
    !val ||
    val.toLowerCase() === "all" ||
    val.toLowerCase() === "all services"
  )
    return "All";
  const v = val.trim().toLowerCase().replace(/-/g, " ");
  if (v.includes("ac") || v.includes("air conditioner")) return "AC Repair";
  if (
    v.includes("plumb") ||
    v.includes("geyser") ||
    v.includes("water purifier") ||
    v.includes("ro") ||
    v.includes("water pump") ||
    v.includes("tank") ||
    v.includes("sump")
  )
    return "Plumber";
  if (
    v.includes("electric") ||
    v.includes("inverter") ||
    v.includes("battery") ||
    v.includes("washing machine")
  )
    return "Electrician";
  if (
    v.includes("clean") ||
    v.includes("pest") ||
    v.includes("chimney") ||
    v.includes("exhaust")
  )
    return "Cleaner";
  if (v.includes("paint")) return "Painter";
  if (v.includes("carpent")) return "Carpenter";
  const found = categoryList.find((c) => {
    const cl = c.name.toLowerCase();
    return (
      cl === v ||
      v.startsWith(cl.slice(0, 4)) ||
      cl.startsWith(v.slice(0, 4)) ||
      stemWord(cl) === stemWord(v)
    );
  });
  return found ? found.name : val;
};

const getCategoryHeaderTitle = (cat: string) => {
  if (!cat || cat === "All") return "All Services";
  const match = categoryList.find(
    (c) => c.name.toLowerCase() === cat.toLowerCase(),
  );
  if (match) return match.label;
  return `${cat}s`;
};

type Agency = {
  id: string;
  name: string;
  phone?: string;
  categories: string[];
  service_locations: string[];
  location?: string;
  team_size_band: string;
  logo_url?: string | null;
  description: string;
  verified: boolean;
  worker_count: number;
};

type SearchType = "all" | "workers" | "agencies";

/** Android seed agencies mapped to the local Agency shape (adds derived worker_count). */
const seedAgencyList: Agency[] = seedAgencies.map((a) => ({
  id: a.id,
  name: a.name,
  phone: a.phone,
  categories: a.categories,
  service_locations: a.service_locations,
  location: a.location,
  team_size_band: a.team_size_band,
  description: a.description,
  verified: a.verified,
  worker_count: (a.linked_worker_ids || []).length,
}));

export default function SearchResults() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, translateCategory } = useLanguage();

  const rawType = searchParams.get("type")?.toLowerCase();
  const initialType: SearchType =
    rawType === "agencies"
      ? "agencies"
      : rawType === "workers"
        ? "workers"
        : "all";

  const requestedService =
    searchParams.get("service") || searchParams.get("category") || "";
  const requestedLocation = searchParams.get("location")?.trim() || "";

  const [searchType, setSearchType] = useState<SearchType>(initialType);
  const [availableWorkers, setAvailableWorkers] =
    useState<Worker[]>(seedWorkers);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>(getSavedWorkerIds);
  const [category, setCategory] = useState(() =>
    matchStandardCategory(requestedService),
  );
  const [locality, setLocality] = useState(requestedLocation);

  // Search filter inputs
  const [freeTextNeed, setFreeTextNeed] = useState(
    searchParams.get("need") || searchParams.get("q") || "",
  );
  const [onlyAvailableToday, setOnlyAvailableToday] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [minRating4Plus, setMinRating4Plus] = useState(false);

  // Reasoning Ranker State
  const [rankingMap, setRankingMap] = useState<
    Record<string, { rank: number; score: number; reason: string }>
  >({});
  const [excludedWorkers, setExcludedWorkers] = useState<
    Array<{ worker_id: string; reason: string }>
  >([]);
  const [showExcluded, setShowExcluded] = useState(false);

  // Real aggregates from rating_reviews: one query for the whole page.
  const { summaries: workerRatings } = useRatingSummaries(
    "worker",
    availableWorkers.map((w) => w.id),
  );

  // Sync state when URL params change
  useEffect(() => {
    const t = searchParams.get("type")?.toLowerCase();
    if (t === "agencies" && searchType !== "agencies")
      setSearchType("agencies");
    else if (t === "workers" && searchType !== "workers")
      setSearchType("workers");
    else if (
      !t &&
      searchType !== "all" &&
      rawType !== "agencies" &&
      rawType !== "workers"
    )
      setSearchType("all");

    const s = searchParams.get("service") || searchParams.get("category") || "";
    setCategory(matchStandardCategory(s));

    const l = searchParams.get("location")?.trim() || "";
    setLocality(l);

    const n = searchParams.get("need") || searchParams.get("q") || "";
    if (n) setFreeTextNeed(n);
  }, [searchParams]);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/workers?availability_refresh=${Date.now()}`, {
        cache: "no-store",
      });
      if (r.ok) {
        const d = (await r.json()) as WorkersResponse;
        setAvailableWorkers(resolveWorkers(d.workers));
      }
    } catch {}
    try {
      const session = (await supabase?.auth.getSession())?.data.session;
      const token = session?.access_token;
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      let clientRes: any = null;
      if (supabase) {
        try {
          clientRes = await supabase
            .from("agencies")
            .select(
              "id,name,phone,email,categories,service_locations,location,team_size_band,logo_url,description,verified,agency_code,created_at",
            );
        } catch {}
      }

      const serverRes = await fetch(`/api/agencies?_=${Date.now()}`, {
        headers,
        cache: "no-store",
      }).catch(() => null);

      const serverAgencies =
        serverRes && serverRes.ok
          ? ((await serverRes.json())?.agencies as Agency[])
          : [];
      const clientAgencies =
        clientRes && !clientRes.error && Array.isArray(clientRes.data)
          ? (clientRes.data as Agency[])
          : [];

      const mergedMap = new Map<string, Agency>();
      for (const a of serverAgencies || []) {
        if (a?.id) mergedMap.set(a.id, a);
      }
      for (const a of clientAgencies || []) {
        if (a?.id && !mergedMap.has(a.id)) {
          mergedMap.set(a.id, {
            ...a,
            categories: Array.isArray(a.categories)
              ? a.categories
              : [String(a.categories || "")],
            service_locations: Array.isArray(a.service_locations)
              ? a.service_locations
              : [String(a.service_locations || a.location || "")],
          });
        }
      }

      setAgencies(mergedMap.size ? Array.from(mergedMap.values()) : seedAgencyList);
    } catch {}
  }, []);

  useEffect(() => {
    void load();
    const i = window.setInterval(() => void load(), 10000);
    return () => window.clearInterval(i);
  }, [load]);

  useEffect(() => {
    const refresh = () => setSavedIds(getSavedWorkerIds());
    window.addEventListener("saved-workers-changed", refresh);
    return () => window.removeEventListener("saved-workers-changed", refresh);
  }, []);

  useEffect(() => {
    void logAnalyticsEvent("search_performed", null, {
      search_term: requestedService,
      location: requestedLocation,
      type: searchType,
    });
  }, [requestedService, requestedLocation, searchType]);

  const handleTypeChange = (newType: SearchType) => {
    setSearchType(newType);
    const nextParams = new URLSearchParams(searchParams);
    if (newType === "all") {
      nextParams.delete("type");
    } else {
      nextParams.set("type", newType);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat);
    const next = new URLSearchParams(searchParams);
    if (newCat === "All") {
      next.delete("service");
      next.delete("category");
    } else {
      next.set("service", newCat);
      next.set("category", newCat);
    }
    setSearchParams(next, { replace: true });
  };

  const handleLocalityChange = (newLoc: string) => {
    const trimmed = newLoc.trim();
    setLocality(trimmed);
    if (trimmed) {
      setStandardLocation(trimmed);
    }
    const next = new URLSearchParams(searchParams);
    if (!trimmed) next.delete("location");
    else next.set("location", trimmed);
    setSearchParams(next, { replace: true });
  };

  const [gpsDetecting, setGpsDetecting] = useState(false);
  const handleQuickGps = async () => {
    if (!navigator.geolocation) return;
    setGpsDetecting(true);
    try {
      const details = await detectGpsLocation(true);
      if (details) {
        const detected = details.locality || details.city || details.formatted;
        if (detected) {
          handleLocalityChange(detected);
        }
      }
    } catch {
    } finally {
      setGpsDetecting(false);
    }
  };

  const handleResetFilters = () => {
    setCategory("All");
    setLocality("");
    setFreeTextNeed("");
    setSearchType("all");
    setOnlyAvailableToday(false);
    setOnlyVerified(false);
    setMinRating4Plus(false);
    const next = new URLSearchParams();
    setSearchParams(next, { replace: true });
  };

  // Trigger Reasoning-Based Ranking
  const runRankingEvaluation = useCallback(
    async (
      workersToRank: Worker[],
      userNeed: string,
      cat: string,
      loc: string,
    ) => {
      if (!workersToRank.length) {
        setRankingMap({});
        setExcludedWorkers([]);
        return;
      }

      let ratingSummaries: Awaited<ReturnType<typeof fetchRatingSummaries>> = {};
      try {
        ratingSummaries = await fetchRatingSummaries(
          "worker",
          workersToRank.map((w) => w.id),
        );
      } catch {
        // Ranking still works without ratings; unrated workers score 0.
      }

      try {
        const candidates = workersToRank.map((w) => {
          const isLocMatch = loc
            ? w.locality.toLowerCase().includes(loc.toLowerCase())
            : true;
          return {
            worker_id: w.id,
            name: w.name,
            categories: [w.category, ...(w.services || [])],
            years_experience: parseInt(w.experience || "3") || 3,
            locality: w.locality,
            distance_km: isLocMatch ? 1.2 : 4.8,
            avg_rating: ratingSummaries[w.id]?.average ?? 0,
            num_ratings: ratingSummaries[w.id]?.count ?? 0,
            last_active_days_ago: (w as any).available_today ? 0 : 2,
            responds_on_whatsapp: Boolean(w.phone_verified || true),
            profile_completeness_pct: (w as any).work_photos?.length ? 92 : 78,
            trust_flags: Array.isArray((w as any).trust_flags)
              ? (w as any).trust_flags
              : [],
          };
        });

        const res = await fetch("/api/ranking/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            search: {
              category: cat && cat !== "All" ? cat : "General",
              locality: loc || "Local area",
              free_text_need: userNeed.trim() || null,
            },
            candidates,
          }),
        });

        const data = await res.json();
        if (data.ranked && Array.isArray(data.ranked)) {
          const map: Record<
            string,
            { rank: number; score: number; reason: string }
          > = {};
          for (const item of data.ranked) {
            map[item.worker_id] = {
              rank: item.rank,
              score: item.score,
              reason: item.reason,
            };
          }
          setRankingMap(map);
          setExcludedWorkers(Array.isArray(data.excluded) ? data.excluded : []);
        }
      } catch (err) {
        console.warn("[ranking] Evaluation warning:", err);
      }
    },
    [],
  );

  const targetCategory = category !== "All" ? category : requestedService;
  const targetLocality = locality.trim() || requestedLocation.trim();

  const matchingWorkers = useMemo(() => {
    const qLower = freeTextNeed.trim().toLowerCase();

    // One query function for city + 60 km radius + trust-flag exclusion.
    const { workers: nearby } = getNearbyWorkers({
      workers: availableWorkers,
      location: targetLocality,
      category: targetCategory,
      onlyAvailable: onlyAvailableToday,
    });

    return nearby.filter((w) => {
      const verifiedMatched = !onlyVerified || Boolean(w.phone_verified);
      const ratingMatched =
        !minRating4Plus || (workerRatings[w.id]?.average ?? 0) >= 4.5;

      const qMatched =
        !qLower ||
        w.name.toLowerCase().includes(qLower) ||
        w.category.toLowerCase().includes(qLower) ||
        (w.locality || "").toLowerCase().includes(qLower) ||
        (w.services || []).some((s) => s.toLowerCase().includes(qLower));

      return qMatched && verifiedMatched && ratingMatched;
    });
  }, [
    availableWorkers,
    targetCategory,
    targetLocality,
    freeTextNeed,
    onlyAvailableToday,
    onlyVerified,
    minRating4Plus,
    workerRatings,
  ]);

  // Auto-run ranking when matching workers or search filters change
  useEffect(() => {
    if (matchingWorkers.length > 0 && freeTextNeed.trim()) {
      const timer = setTimeout(() => {
        void runRankingEvaluation(
          matchingWorkers,
          freeTextNeed,
          targetCategory,
          targetLocality,
        );
      }, 350);
      return () => clearTimeout(timer);
    } else {
      setRankingMap({});
      setExcludedWorkers([]);
    }
  }, [
    matchingWorkers,
    freeTextNeed,
    targetCategory,
    targetLocality,
    runRankingEvaluation,
  ]);

  const sortedWorkers = useMemo(() => {
    return [...matchingWorkers].sort((a, b) => {
      // 1. AI Reasoning rank if available
      const rA = rankingMap[a.id]?.rank;
      const rB = rankingMap[b.id]?.rank;
      if (rA !== undefined && rB !== undefined) return rA - rB;
      if (rA !== undefined) return -1;
      if (rB !== undefined) return 1;

      // 2. Locality match priority
      if (targetLocality) {
        const aLoc = (a.locality || "")
          .toLowerCase()
          .includes(targetLocality.toLowerCase())
          ? 1
          : 0;
        const bLoc = (b.locality || "")
          .toLowerCase()
          .includes(targetLocality.toLowerCase())
          ? 1
          : 0;
        if (bLoc !== aLoc) return bLoc - aLoc;
      }

      // 3. Verified pro priority
      const aVer = a.phone_verified ? 1 : 0;
      const bVer = b.phone_verified ? 1 : 0;
      if (bVer !== aVer) return bVer - aVer;

      // 4. Rating priority
      const aRating = Number(a.avg_rating || a.rating || 4.8);
      const bRating = Number(b.avg_rating || b.rating || 4.8);
      if (bRating !== aRating) return bRating - aRating;

      // 5. Available today
      if (b.available_today && !a.available_today) return 1;
      if (!b.available_today && a.available_today) return -1;

      return 0;
    });
  }, [matchingWorkers, rankingMap, targetLocality]);

  const matchingAgencies = agencies.filter((a) => {
    const qLower = freeTextNeed.trim().toLowerCase();

    const catMatched =
      !targetCategory ||
      targetCategory === "All" ||
      (a.categories || []).some((c) =>
        String(c).toLowerCase().includes(targetCategory.toLowerCase()),
      ) ||
      (a.categories || []).some(
        (c) => stemWord(String(c)) === stemWord(targetCategory),
      );

    const locMatched =
      !targetLocality ||
      (a.service_locations || []).some((l) =>
        String(l).toLowerCase().includes(targetLocality.toLowerCase()),
      ) ||
      Boolean(
        a.location &&
        String(a.location).toLowerCase().includes(targetLocality.toLowerCase()),
      );

    const qMatched =
      !qLower ||
      a.name.toLowerCase().includes(qLower) ||
      (a.categories || []).some((c) =>
        String(c).toLowerCase().includes(qLower),
      ) ||
      (a.service_locations || []).some((l) =>
        String(l).toLowerCase().includes(qLower),
      );

    const verifiedMatched = !onlyVerified || Boolean(a.verified);

    return catMatched && locMatched && qMatched && verifiedMatched;
  });

  // Combine or filter strictly according to selected searchType
  const combined: Array<
    { type: "agency"; data: Agency } | { type: "worker"; data: Worker }
  > = [];

  if (searchType === "agencies") {
    matchingAgencies.forEach((a) => combined.push({ type: "agency", data: a }));
  } else if (searchType === "workers") {
    sortedWorkers.forEach((w) => combined.push({ type: "worker", data: w }));
  } else {
    let wi = 0,
      ai = 0;
    while (wi < sortedWorkers.length || ai < matchingAgencies.length) {
      if (ai < matchingAgencies.length)
        combined.push({ type: "agency", data: matchingAgencies[ai++] });
      for (let n = 0; n < 2 && wi < sortedWorkers.length; n++) {
        combined.push({ type: "worker", data: sortedWorkers[wi++] });
      }
    }
  }

  const hasActiveFilters =
    category !== "All" ||
    locality.trim() !== "" ||
    searchType !== "all" ||
    onlyAvailableToday ||
    onlyVerified ||
    minRating4Plus ||
    freeTextNeed.trim() !== "";

  return (
    <PageShell
      backLabel={t("callbacks.back")}
      backTo="/home"
      headerTitle={category === "All" ? t("cat.All Services") : translateCategory(category)}
      headerRight={
        <Link
          to="/saved"
          aria-label="Saved listings"
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] px-3 text-xs font-semibold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 active:scale-95 transition"
        >
          <Heart
            size={13}
            className={
              savedIds.length ? "text-[#C94A25] fill-[#C94A25]" : "text-[#5E574C] dark:text-[#A79E91]"
            }
          />
          <span>{savedIds.length}</span>
        </Link>
      }
      containerWidth="xl"
      className="pb-24"
    >
      {/* 1. CATEGORY HEADER OR CATEGORY SELECTOR CAROUSEL */}
      {category !== "All" ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] p-5"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
              Service Directory
            </span>
            <div className="mt-1 flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                {translateCategory(category)}
              </h1>
              <span className="rounded-full bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25] px-2.5 py-0.5 text-xs font-mono font-bold">
                {matchingWorkers.length} {matchingWorkers.length === 1 ? "pro" : "pros"}
              </span>
            </div>
            <p className="text-xs text-[#5E574C] dark:text-[#A79E91] mt-1">
              Verified {category.toLowerCase()} professionals{targetLocality ? ` near ${targetLocality}` : ""}
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => handleCategoryChange("All")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white/80 dark:bg-[#181714]/80 px-4 py-2 text-xs font-semibold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 transition cursor-pointer"
          >
            <span>All Categories</span>
          </motion.button>
        </motion.div>
      ) : (
        <div className="mb-4">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0">
            {categoryList.map((cat) => {
              const Icon = cat.icon;
              const isSelected =
                (category === "All" && cat.name === "All") ||
                category.toLowerCase() === cat.name.toLowerCase();

              return (
                <motion.button
                  key={cat.name}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleCategoryChange(cat.name)}
                  className={`inline-flex shrink-0 snap-start items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#C94A25] text-white"
                      : "border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50"
                  }`}
                >
                  <Icon
                    size={13}
                    className={
                      isSelected
                        ? "text-white"
                        : "text-[#C94A25]"
                    }
                  />
                  <span>
                    {cat.name === "All"
                      ? t("cat.All Services")
                      : translateCategory(cat.name)}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. COMPACT TOOLBAR & FILTER STRIP */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleQuickGps}
            disabled={gpsDetecting}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              locality
                ? "border border-[#C94A25]/40 bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]"
                : "border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] text-[#5E574C] dark:text-[#A79E91] hover:border-[#C94A25]/50"
            }`}
            title="Current search location (Click to refresh via GPS)"
          >
            <MapPin size={12} className="text-[#C94A25]" />
            <span>
              {gpsDetecting
                ? "Detecting GPS..."
                : locality
                  ? locality
                  : "All Locations (Tap GPS)"}
            </span>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setOnlyAvailableToday(!onlyAvailableToday)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              onlyAvailableToday
                ? "bg-[#3F6B57] text-white"
                : "border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] text-[#17140F] dark:text-[#F7F3EA] hover:border-[#3F6B57]/50"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${onlyAvailableToday ? "bg-white" : "bg-[#3F6B57] animate-pulse"}`}
            />
            <span>{t("card.availableToday")}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setOnlyVerified(!onlyVerified)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              onlyVerified
                ? "bg-[#17140F] text-white dark:bg-white dark:text-[#17140F]"
                : "border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50"
            }`}
          >
            <BadgeCheck
              size={12}
              className={onlyVerified ? "text-current" : "text-[#3F6B57]"}
            />
            <span>Verified</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setMinRating4Plus(!minRating4Plus)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              minRating4Plus
                ? "bg-[#17140F] text-white dark:bg-white dark:text-[#17140F]"
                : "border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50"
            }`}
          >
            <Star size={11} className="fill-amber-400 text-amber-400" />
            <span>4.5+ Rating</span>
          </motion.button>

          {hasActiveFilters && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C94A25] hover:underline cursor-pointer ml-1"
            >
              <RotateCcw size={11} />
              <span>Reset</span>
            </motion.button>
          )}
        </div>

        {/* Segmented Type Switcher */}
        <div className="inline-flex rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-1 text-xs">
          <button
            type="button"
            onClick={() => handleTypeChange("all")}
            className={`rounded-full px-3.5 py-1 font-semibold transition cursor-pointer ${
              searchType === "all"
                ? "bg-[#17140F] text-white dark:bg-white dark:text-[#17140F]"
                : "text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-[#F7F3EA]"
            }`}
          >
            All ({matchingWorkers.length + matchingAgencies.length})
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("workers")}
            className={`rounded-full px-3.5 py-1 font-semibold transition cursor-pointer ${
              searchType === "workers"
                ? "bg-[#17140F] text-white dark:bg-white dark:text-[#17140F]"
                : "text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-[#F7F3EA]"
            }`}
          >
            Pros ({matchingWorkers.length})
          </button>
          {matchingAgencies.length > 0 && (
            <button
              type="button"
              onClick={() => handleTypeChange("agencies")}
              className={`rounded-full px-3.5 py-1 font-semibold transition cursor-pointer ${
                searchType === "agencies"
                  ? "bg-[#17140F] text-white dark:bg-white dark:text-[#17140F]"
                  : "text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-[#F7F3EA]"
              }`}
            >
              Agencies ({matchingAgencies.length})
            </button>
          )}
        </div>
      </div>

      {/* 3. WORKER & AGENCY LISTINGS */}
      <section>
        <AnimatePresence mode="wait">
          {combined.length ? (
            <motion.div
              key={`${category}-${searchType}-${locality}-${onlyAvailableToday ? "today" : ""}-${onlyVerified ? "ver" : ""}-${minRating4Plus ? "star" : ""}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {combined.map((item, index) => (
                <motion.div
                  key={item.type === "agency" ? `a-${item.data.id}-${index}` : `w-${item.data.id}`}
                  layout
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.18 }}
                >
                  {item.type === "agency" ? (
                    <AgencyCard agency={item.data} />
                  ) : (
                    <WorkerCard worker={item.data} />
                  )}
                </motion.div>
              ))}
            </motion.div>
          ) : (
            /* Empty State */
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-8 text-center"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25] mb-3.5">
                <SearchIcon size={24} />
              </div>
              <h3 className="text-base font-extrabold text-[#17140F] dark:text-[#F7F3EA]">
                No Specialists Found
              </h3>
              <p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91] max-w-sm mx-auto">
                We couldn&apos;t find any{" "}
                {category !== "All" ? category.toLowerCase() : ""} professionals
                matching your current filters
                {targetLocality ? ` near ${targetLocality}` : ""}.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-[#C94A25] hover:bg-[#A93516] text-white px-5 text-xs font-bold transition cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <Link
                  to="/assistant"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-5 text-xs font-bold text-[#17140F] dark:text-[#F7F3EA] transition hover:border-[#C94A25]/50"
                >
                  <Sparkles size={13} className="text-[#C94A25]" />
                  <span>Ask Matchmaker</span>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Excluded Candidates Section */}
        {excludedWorkers.length > 0 && (
          <div className="mt-6 rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4">
            <button
              type="button"
              onClick={() => setShowExcluded(!showExcluded)}
              className="flex items-center justify-between w-full text-xs font-semibold text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-[#F7F3EA] cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <AlertTriangle size={13} className="text-[#C94A25]" />
                <span>
                  Excluded from Top Recommendations ({excludedWorkers.length})
                </span>
              </span>
              {showExcluded ? (
                <ChevronUp size={13} />
              ) : (
                <ChevronDown size={13} />
              )}
            </button>
            {showExcluded && (
              <div className="mt-3 space-y-2 pt-2 border-t border-[#D9D0C3] dark:border-white/10">
                {excludedWorkers.map((ex, idx) => (
                  <div
                    key={`${ex.worker_id}-${idx}`}
                    className="rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between text-[#5E574C] dark:text-[#A79E91]">
                      <span className="font-bold text-[#17140F] dark:text-[#F7F3EA]">
                        Candidate ID: {ex.worker_id}
                      </span>
                      <span className="text-[10px] text-rose-500 font-bold">
                        Filtered
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">
                      {ex.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <NavBar />
    </PageShell>
  );
}

function AgencyCard({ agency }: { agency: Agency }) {
  const rating = useRatingSummary("agency", agency.id);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const phone = String(agency.phone || "").replace(/\D/g, "");

  return (
    <article className="rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 flex flex-col justify-between hover:border-[#C94A25]/50 transition-all group">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]">
              {agency.logo_url ? (
                <img
                  src={agency.logo_url}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 size={20} className="text-current" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-base font-bold text-[#17140F] dark:text-[#F7F3EA] group-hover:text-[#C94A25] transition">
                  {agency.name}
                </h4>
                {agency.verified && (
                  <BadgeCheck size={15} className="text-[#3F6B57] shrink-0" />
                )}
              </div>
              <p className="text-xs font-medium text-[#5E574C] dark:text-[#A79E91]">
                {agency.team_size_band} Team · Agency Hub
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EAE4D8] dark:bg-[#22201C] border border-[#D9D0C3] dark:border-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Agency
            </span>
            <button
              type="button"
              onClick={() => setReviewsOpen(true)}
              aria-label={
                rating.count > 0
                  ? `${rating.average.toFixed(1)} from ${rating.count} reviews. Rate ${agency.name}`
                  : `No reviews yet. Rate ${agency.name}`
              }
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#5E574C] transition hover:text-[#C94A25] dark:text-[#A79E91]"
            >
              <Star size={12} className="fill-[#D9902B] stroke-none text-[#D9902B]" aria-hidden="true" />
              {rating.count > 0 ? (
                <>
                  {rating.average.toFixed(1)}
                  <span className="font-normal">({rating.count})</span>
                </>
              ) : (
                <span>New</span>
              )}
            </button>
          </div>
        </div>

        <div className="mt-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-[#5E574C] dark:text-[#A79E91]">
            <span className="flex items-center gap-1 truncate max-w-[190px]">
              <MapPin size={12} className="shrink-0 text-[#C94A25]" /> {agency.service_locations.join(", ")}
            </span>
            <span className="font-semibold text-[#3F6B57]">Active Agency</span>
          </div>
          <p className="text-xs text-[#5E574C] dark:text-[#A79E91] line-clamp-2 leading-relaxed">
            {agency.description || agency.categories.join(" · ")}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {agency.categories.map((cat, idx) => (
            <span
              key={idx}
              className="rounded-md bg-[#EAE4D8] dark:bg-[#22201C] px-2.5 py-0.5 text-[11px] text-[#5E574C] dark:text-[#A79E91] font-medium"
            >
              {cat}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[#D9D0C3] dark:border-white/10 flex items-center justify-between gap-2">
        <Link
          to={`/agency-profile?agency=${encodeURIComponent(agency.id)}`}
          className="text-xs font-bold text-[#17140F] dark:text-[#F7F3EA] hover:text-[#C94A25] transition cursor-pointer"
        >
          View Agency
        </Link>

        <div className="flex items-center gap-2">
          {phone && (
            <a
              onClick={(e) => {
                e.preventDefault();
                const waHref = whatsappProfile(phone, `Hi, I found you on Builderco.`);
                if (waHref) window.open(waHref, "_blank", "noopener,noreferrer");
                else { const notice = showDummyProfileNotice(phone); if (notice) alert(notice); }
              }}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3F6B57] hover:bg-[#2F5A48] text-white px-3.5 text-xs font-semibold transition cursor-pointer active:scale-95"
            >
              <MessageCircle size={13} />
              <span>WhatsApp</span>
            </a>
          )}
          <Link
            to={`/agency-profile?agency=${encodeURIComponent(agency.id)}`}
            className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#17140F] text-white dark:bg-white dark:text-[#17140F] px-3.5 text-xs font-semibold transition hover:opacity-90 cursor-pointer active:scale-95"
          >
            <span>Connect</span>
            <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      <RatingReviewsDialog
        targetType="agency"
        targetId={agency.id}
        targetName={agency.name}
        open={reviewsOpen}
        onOpenChange={setReviewsOpen}
      />
    </article>
  );
}
