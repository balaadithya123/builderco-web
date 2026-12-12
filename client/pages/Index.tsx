/**
 * Home page.
 *
 * Guardrails (see docs/home-v2-guardrails.md):
 *  - No IIFEs inside JSX. Compute derived values before `return`.
 *  - Only use i18n keys that exist; otherwise use COPY literals (no raw keys in UI).
 *  - Run `npx tsc --noEmit` before calling the task done.
 *
 * Order: Hero (single column) → Trades (+ Materials) → Professionals → Join CTA.
 * The hero availability board and the trust strip were intentionally removed.
 */
import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  MapPin,
  ChevronDown,
  Search,
  Zap,
  Wrench,
  Hammer,
  Paintbrush,
  Sparkles,
  LayoutGrid,
  Package,
  ArrowRight,
  Mic,
  Navigation,
} from "lucide-react";
import type { Worker } from "@shared/workers";
import type { WorkersResponse } from "@shared/api";
import { logAnalyticsEvent } from "@/lib/analytics";
import WorkerCard from "@/components/workers/WorkerCard";
import { WorkerCardSkeleton } from "@/components/PageSkeletons";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useLanguage } from "@/lib/i18n";
import { useVoiceAssistant } from "@/lib/voice-assistant-context";
import {
  getStandardLocation,
  setStandardLocation,
  detectGpsLocation,
  UserLocationProvider,
} from "@/lib/location";
import { categoryMatches, getNearbyWorkers } from "@/lib/nearby";
import { COPY } from "@/lib/copy";
import { supabase } from "@/lib/supabase";
import { EmptyState, LocationModal, LocationModalSection, LocationChip, LocationInput, LocationActions } from "@/components/site/primitives";
import { cn } from "@/lib/utils";
import { resolveWorkers } from "@/data/seed";

type ProTab = "a" | "r" | "n";

const CATEGORY_TILES = [
  { label: "Electrician", match: "Electrician", icon: Zap, note: "Wiring & fans" },
  { label: "Plumber", match: "Plumber", icon: Wrench, note: "Leaks & geysers" },
  { label: "Carpenter", match: "Carpenter", icon: Hammer, note: "Furniture & locks" },
  { label: "Painter", match: "Painter", icon: Paintbrush, note: "Interiors & damp" },
  { label: "Cleaner", match: "Cleaner", icon: Sparkles, note: "Deep home clean" },
  { label: "All services", match: "All", icon: LayoutGrid, note: "Every verified pro", dark: true },
] as const;

const POPULAR_LOCALITIES = [
  "Anna Nagar", "T. Nagar", "Adyar", "Velachery", "Mylapore",
  "Indiranagar", "Koramangala", "HSR Layout", "Whitefield",
];

/** Quiet section marker, used to orient without competing with the heading. */
function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 text-sm font-semibold text-[#A9391A] dark:text-[#F08A66]">
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </p>
  );
}

/** Short oxide rule that draws in once, when its section enters the viewport. */
function SectionRule() {
  const ref = useRef<HTMLSpanElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setDrawn(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn("draw-rule mt-4", drawn && "is-drawn")}
    />
  );
}

function HomeContent() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { openCall } = useVoiceAssistant();

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [location, setLocation] = useState(() => getStandardLocation());
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [customLocationInput, setCustomLocationInput] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProTab>("a");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      const role = data.session?.user?.user_metadata?.role;
      if (role === "worker") navigate("/worker-dashboard", { replace: true });
      else if (role === "agency") navigate("/agency", { replace: true });
      else if (role === "supplier") navigate("/supplier", { replace: true });
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      const role = s?.user?.user_metadata?.role;
      if (role === "worker") navigate("/worker-dashboard", { replace: true });
      else if (role === "agency") navigate("/agency", { replace: true });
      else if (role === "supplier") navigate("/supplier", { replace: true });
    });
    return () => listener.subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    let mounted = true;
    void fetch(`/api/workers?_=${Date.now()}`, { cache: "no-store" })
      .then(async (res) => (res.ok ? (res.json() as Promise<WorkersResponse>) : null))
      .then((data) => {
        if (mounted && data && Array.isArray(data.workers)) setWorkers(data.workers);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const handleChange = (e: CustomEvent<{ location: string }>) => {
      setLocation(e.detail.location);
    };
    window.addEventListener("user-location-changed", handleChange as EventListener);
    return () =>
      window.removeEventListener("user-location-changed", handleChange as EventListener);
  }, []);

  const handleGps = async () => {
    if (!navigator.geolocation) return;
    setGpsLoading(true);
    try {
      const details = await detectGpsLocation(true);
      const detected = details?.locality || details?.city || details?.formatted;
      if (detected) {
        setLocation(detected);
        setStandardLocation(detected);
        setShowLocationModal(false);
      }
    } finally {
      setGpsLoading(false);
    }
  };

  const applyLocation = (value: string) => {
    const trimmed = value.trim();
    setLocation(trimmed);
    setStandardLocation(trimmed);
    setShowLocationModal(false);
  };

  const displayWorkers = resolveWorkers(workers);

  const nearby = useMemo(
    () => getNearbyWorkers({ workers: displayWorkers, location }),
    [displayWorkers, location],
  );

  const displayPros = nearby.workers;
  const cityLabel = nearby.city || location || t("pros.yourLocalArea");
  const availablePros = displayPros.filter((worker) => !worker.away_until);

  const filteredPros = useMemo(() => {
    if (activeTab === "r") {
      return [...displayPros]
        .filter((w) => (w.avg_rating ?? w.rating ?? 0) >= 4.5)
        .sort(
          (a, b) =>
            (b.avg_rating ?? b.rating ?? 0) - (a.avg_rating ?? a.rating ?? 0) ||
            (b.reviews_count ?? 0) - (a.reviews_count ?? 0),
        );
    }
    if (activeTab === "n") {
      return [...displayPros].sort(
        (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity),
      );
    }
    return availablePros;
  }, [activeTab, displayPros, availablePros]);

  const buildSearchUrl = (query?: string, service?: string) => {
    const params = new URLSearchParams();
    if (query && query.trim()) {
      params.set("q", query.trim());
      params.set("service", query.trim());
    } else if (service) {
      params.set("service", service);
    }
    if (location.trim()) params.set("location", location.trim());
    const qs = params.toString();
    return `/search${qs ? `?${qs}` : ""}`;
  };

  const submitSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    void logAnalyticsEvent("search_performed", null, { query: searchQuery, location });
    navigate(buildSearchUrl(searchQuery));
  };

  const runChip = (chip: string) => {
    setSearchQuery(chip);
    void logAnalyticsEvent("search_performed", null, { query: chip, location });
    navigate(buildSearchUrl(chip));
  };

  const categoryCount = (match: string) =>
    match === "All"
      ? displayPros.length
      : displayPros.filter((w) => categoryMatches(w.category, match)).length;

  const tabs: { key: ProTab; label: string }[] = [
    { key: "a", label: COPY.proTabs.availableToday },
    { key: "r", label: COPY.proTabs.topRated },
    { key: "n", label: COPY.proTabs.nearest },
  ];

  return (
    <div className="min-h-screen bg-[#F2EEE5] text-[#17140F] dark:bg-[#14110D] dark:text-[#F4EFE6]">
      <SiteHeader />
      <main id="main-content" className="pb-[110px] min-[900px]:pb-0">
        {/* ===== HERO (single column) ===== */}
        <section className="wrap">
          <div className="max-w-[920px] pt-14 sm:pt-16 min-[900px]:pt-24">
            <p className="eyebrow mb-4 flex items-center gap-3 text-[#A9391A] dark:text-[#F08A66]">
              {COPY.heroEyebrow}
            </p>
            <h1 className="font-display text-[clamp(2.3rem,5vw,4.1rem)] leading-[1.05] tracking-[-0.035em]">
              Good work starts with the{" "}
              <span className="text-[#C94A25] dark:text-[#E4673F]">{COPY.heroAccent}</span>
            </h1>
            <p className="mb-8 mt-5 max-w-[48ch] text-[clamp(1.05rem,1.6vw,1.22rem)] leading-relaxed text-[#5B554B] dark:text-[#B3AB9E]">
              {COPY.heroSub}
            </p>

            {/* Search */}
            <form
              onSubmit={submitSearch}
              role="search"
              aria-describedby="hero-location"
              className="grid gap-2 rounded-[22px] border-[1.5px] border-[#DDD6C8] bg-white p-2 shadow-[0_16px_36px_-22px_rgba(23,20,15,0.45)] transition-[border-color,box-shadow] focus-within:border-[#C94A25] focus-within:shadow-[0_0_0_4px_rgba(201,74,37,0.16),0_16px_36px_-22px_rgba(23,20,15,0.45)] sm:grid-cols-[minmax(0,1fr)_190px_auto] sm:items-center dark:border-[#3A342C] dark:bg-[#1F1B16]"
            >
              <div className="flex min-h-[54px] min-w-0 items-center gap-2.5 pl-3.5 pr-2.5 text-[#5B554B] dark:text-[#B3AB9E]">
                <Search size={20} className="shrink-0" aria-hidden="true" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("hero.searchPlaceholder")}
                  aria-label={t("hero.searchPlaceholder")}
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent font-medium text-[#17140F] outline-none placeholder:text-[#5B554B]/80 dark:text-[#F4EFE6] dark:placeholder:text-[#B3AB9E]/80"
                />
                <button
                  type="button"
                  onClick={() => openCall(true)}
                  aria-label={t("hero.voiceCta")}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#C94A25]/[0.14] text-[#A9391A] transition-[transform,background,color] hover:scale-105 hover:bg-[#C94A25] hover:text-white active:scale-95 dark:bg-[#E4673F]/[0.2] dark:text-[#F08A66]"
                >
                  <Mic size={18} />
                </button>
              </div>

              <div className="flex min-h-[54px] items-center gap-2.5 border-t border-[#DDD6C8] px-3.5 sm:border-l sm:border-t-0 dark:border-[#3A342C]">
                <button
                  type="button"
                  onClick={() => {
                    setCustomLocationInput(location);
                    setShowLocationModal(true);
                  }}
                  aria-label={t("hero.selectArea")}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left font-medium text-[#17140F] dark:text-[#F4EFE6]"
                >
                  <MapPin size={18} className="shrink-0 text-[#A9391A] dark:text-[#F08A66]" />
                  <span className="truncate">{location || t("hero.selectArea")}</span>
                  <ChevronDown size={16} className="ml-auto shrink-0 text-[#5B554B] dark:text-[#B3AB9E]" />
                </button>
              </div>

              <button
                type="submit"
                className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-[15px] bg-[#C94A25] px-7 font-bold text-white transition-[transform,box-shadow,background] hover:-translate-y-0.5 hover:bg-[#A9391A] hover:shadow-[0_14px_26px_-10px_rgba(201,74,37,0.6)] active:scale-[0.98]"
              >
                Find help
                <ArrowRight size={18} />
              </button>
            </form>
            <p id="hero-location" className="sr-only">
              {t("hero.selectArea")}: {location || "Not selected"}
            </p>

            {/* Quick chips */}
            <div className="mt-5 flex items-center gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-none">
              <span className="shrink-0 font-data text-[13px] font-medium uppercase tracking-[0.1em] text-[#5B554B] dark:text-[#B3AB9E]">
                Try
              </span>
              {COPY.quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => runChip(chip)}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full border border-[#DDD6C8] bg-white px-4 text-[15px] font-medium text-[#17140F] transition-[transform,border-color,background,color] hover:-translate-y-0.5 hover:border-[#C94A25] hover:bg-[#C94A25] hover:text-white dark:border-[#3A342C] dark:bg-[#1F1B16] dark:text-[#F4EFE6]"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ===== TRADES + MATERIALS ===== */}
        <section className="wrap pt-16 sm:pt-20 min-[900px]:pt-28" aria-labelledby="trades-title">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <Kicker>Trades</Kicker>
              <h2
                id="trades-title"
                className="mt-3 font-display text-[clamp(1.7rem,3.2vw,2.4rem)] leading-[1.1] tracking-[-0.03em]"
              >
                {COPY.startWithJob}
              </h2>
              <SectionRule />
            </div>
            <Link
              to="/search"
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 font-semibold text-[#A9391A] transition-colors hover:text-[#C94A25] dark:text-[#F08A66]"
            >
              All services
              <ArrowRight size={16} className="transition-transform duration-300 hover:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 min-[1100px]:grid-cols-6">
            {CATEGORY_TILES.map((tile) => {
              const Icon = tile.icon;
              const isDark = "dark" in tile && tile.dark;
              const count = categoryCount(tile.match);
              return (
                <Link
                  key={tile.label}
                  to={buildSearchUrl(undefined, tile.match === "All" ? undefined : tile.match)}
                  className={cn(
                    "rail-card group relative flex min-h-[204px] flex-col rounded-[20px] border border-[#DDD6C8] bg-white p-[18px] transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-2 hover:border-[#C94A25] hover:shadow-[0_24px_40px_-24px_rgba(23,20,15,0.5)] focus-visible:z-10 dark:border-[#3A342C] dark:bg-[#1F1B16] dark:hover:border-[#E4673F] sm:p-5",
                    isDark &&
                      "border-[#17140F] bg-[#17140F] text-[#F2EEE5] hover:border-[#17140F] dark:border-[#0B0907] dark:bg-[#0B0907]",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute right-[18px] top-5 -translate-x-2 text-[#A9391A] opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100 dark:text-[#F08A66]",
                      isDark && "text-[#F2EEE5] dark:text-[#F2EEE5]",
                    )}
                  >
                    <ArrowRight size={18} />
                  </span>
                  <span
                    className={cn(
                      "mb-auto flex h-[50px] w-[50px] items-center justify-center rounded-[15px] bg-[#C94A25]/[0.14] text-[#A9391A] transition-[transform,background,color] duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-hover:-rotate-6 group-hover:scale-105 group-hover:bg-[#C94A25] group-hover:text-white dark:bg-[#E4673F]/[0.2] dark:text-[#F08A66]",
                      isDark && "bg-white/[0.12] text-[#F2EEE5] group-hover:bg-[#C94A25] dark:bg-white/[0.12]",
                    )}
                  >
                    <Icon size={22} />
                  </span>
                  <b className="mt-[18px] font-display text-[18px] font-bold">{tile.label}</b>
                  <small
                    className={cn(
                      "mt-0.5 text-[14px] leading-[1.35] text-[#5B554B] dark:text-[#B3AB9E]",
                      isDark && "text-white/70 dark:text-white/70",
                    )}
                  >
                    {tile.note}
                  </small>
                  <span
                    className={cn(
                      "tile-count -ml-2 mt-3 inline-flex w-fit items-center rounded-full border border-transparent px-2 py-1 font-data text-[12px] font-semibold uppercase tracking-[0.08em] text-[#A9391A] dark:text-[#F08A66]",
                      isDark && "text-[#F2EEE5] dark:text-[#F2EEE5]",
                    )}
                  >
                    {count} pro{count === 1 ? "" : "s"}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Materials banner — sits directly under the category grid */}
          <Link
            to="/materials"
            className="rail-card group mt-6 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-[24px] border border-[#DDD6C8] bg-gradient-to-br from-[#F3E2DA] via-white to-white p-[22px] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C94A25] hover:shadow-[0_22px_40px_-26px_rgba(23,20,15,0.5)] sm:px-6 dark:border-[#3A342C] dark:from-[#2A1C16] dark:via-[#1F1B16] dark:to-[#1F1B16] dark:hover:border-[#E4673F]"
          >
            <span className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[15px] bg-[#E3E8DE] text-[#2F5B48] dark:bg-[#243127] dark:text-[#9ED3B6]">
              <Package size={22} />
            </span>
            <div className="min-w-[220px] flex-1">
              <b className="block font-display text-[19px] font-bold text-[#17140F] dark:text-[#F4EFE6]">
                {COPY.materialsTitle}
              </b>
              <small className="text-[14.5px] text-[#5B554B] dark:text-[#B3AB9E]">
                {COPY.materialsCopy}
              </small>
            </div>
            <ul className="flex flex-wrap gap-2">
              {COPY.materialsChips.map((chip) => (
                <li
                  key={chip}
                  className="materials-chip rounded-full border border-[#DDD6C8] bg-white px-3 py-1.5 text-[13.5px] font-medium text-[#17140F] dark:border-[#3A342C] dark:bg-[#1F1B16] dark:text-[#F4EFE6]"
                >
                  {chip}
                </li>
              ))}
            </ul>
            <span className="flex min-h-[48px] items-center gap-2 rounded-[14px] bg-[#17140F] px-5 font-bold text-[#F2EEE5] transition-colors group-hover:bg-[#C94A25] group-hover:text-white dark:bg-[#F4EFE6] dark:text-[#17140F] dark:group-hover:bg-[#E4673F] dark:group-hover:text-white">
              {COPY.materialsCta}
              <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
            </span>
          </Link>
        </section>

        {/* ===== PROFESSIONALS NEAR YOU ===== */}
        <section className="wrap pt-16 sm:pt-20 min-[900px]:pt-28" aria-labelledby="pros-title">
          <div className="mb-8 flex flex-col gap-5 min-[900px]:flex-row min-[900px]:items-end min-[900px]:justify-between">
            <div>
              <Kicker>Professionals</Kicker>
              <h2
                id="pros-title"
                className="mt-3 font-display text-[clamp(1.7rem,3.2vw,2.4rem)] leading-[1.1] tracking-[-0.03em]"
              >
                Professionals near you
              </h2>
              <SectionRule />
            </div>

            {/* Tabs */}
            <div
              role="group"
              aria-label="Sort professionals"
              className="flex w-full max-w-full gap-1.5 overflow-x-auto rounded-full border border-[#DDD6C8] bg-white p-[5px] scrollbar-none min-[900px]:w-auto dark:border-[#3A342C] dark:bg-[#1F1B16]"
            >
              {tabs.map((tab) => {
                const selected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveTab(tab.key)}
                    className={cn(
                      "min-h-[42px] shrink-0 rounded-full px-[18px] font-semibold transition-[background,color,transform] active:scale-[0.96]",
                      selected
                        ? "bg-[#17140F] text-[#F2EEE5] dark:bg-[#F4EFE6] dark:text-[#14110D]"
                        : "text-[#5B554B] hover:text-[#17140F] dark:text-[#B3AB9E] dark:hover:text-[#F4EFE6]",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="grid gap-6 [grid-template-columns:repeat(auto-fill,minmax(290px,1fr))]">
              {[0, 1, 2, 3].map((i) => (
                <WorkerCardSkeleton key={i} />
              ))}
            </div>
          ) : filteredPros.length > 0 ? (
            <div
              className="grid gap-4 sm:gap-5 lg:gap-6 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]"
              aria-live="polite"
            >
              {filteredPros.map((worker, idx) => (
                <WorkerCard key={worker.id} worker={worker} index={idx} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Search size={24} />}
              title={t("pros.noneFound", { area: cityLabel })}
              description={COPY.nearbyEmpty(cityLabel)}
              action={
                <Link to="/search" className="btn-oxide">
                  {t("pros.browseAll")}
                </Link>
              }
            />
          )}
        </section>

        {/* ===== JOIN CTA ===== */}
        <section className="wrap pt-16 sm:pt-20 min-[900px]:pt-28">
          <div className="join-cta grid gap-5 rounded-[26px] bg-[#17140F] p-6 text-[#F2EEE5] sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8 sm:p-9 dark:bg-[#0B0907]">
            <div>
              <h2 className="font-display text-[clamp(1.4rem,2.6vw,2rem)] font-extrabold tracking-[-0.02em]">
                {COPY.joinCtaTitle}
              </h2>
              <p className="mt-1.5 text-[#F2EEE5]/70">{COPY.joinCtaSub}</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/join"
                className="flex min-h-[48px] items-center rounded-[14px] bg-[#C94A25] px-5 font-semibold text-white transition-[transform,background] hover:-translate-y-0.5 hover:bg-[#A9391A]"
              >
                {COPY.joinWorker}
              </Link>
              <Link
                to="/register-agency"
                className="flex min-h-[48px] items-center rounded-[14px] border border-white/30 px-5 font-semibold transition-[transform,background,color] hover:-translate-y-0.5 hover:bg-[#F2EEE5] hover:text-[#17140F]"
              >
                {COPY.joinAgency}
              </Link>
              <Link
                to="/register-supplier"
                className="flex min-h-[48px] items-center rounded-[14px] border border-white/30 px-5 font-semibold transition-[transform,background,color] hover:-translate-y-0.5 hover:bg-[#F2EEE5] hover:text-[#17140F]"
              >
                {COPY.joinSupplierCta}
              </Link>
            </div>
          </div>
        </section>

        <div className="h-[72px]" aria-hidden="true" />
      </main>

      <SiteFooter />
      <MobileBottomNav />

      {/* Hero city picker (header has its own) */}
      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        title={t("area.title")}
      >
        <LocationModalSection title={t("area.useGps")}>
          <LocationChip variant="primary" onClick={handleGps} disabled={gpsLoading}>
            <Navigation size={14} className={cn("mr-2", gpsLoading && "animate-spin")} />
            {gpsLoading ? t("area.detecting") : t("area.useGps")}
          </LocationChip>
        </LocationModalSection>

        <LocationModalSection title={t("area.popular")}>
          {POPULAR_LOCALITIES.map((locName) => (
            <LocationChip key={locName} onClick={() => applyLocation(locName)}>
              {locName}
            </LocationChip>
          ))}
        </LocationModalSection>

        <LocationInput
          value={customLocationInput}
          onChange={setCustomLocationInput}
          onSubmit={() => applyLocation(customLocationInput)}
          placeholder={t("area.placeholder")}
        />

        <LocationActions
          onApply={() => applyLocation(customLocationInput)}
          onReset={() => applyLocation("")}
          hasLocation={!!location}
          applyText={t("area.apply")}
          resetText={t("area.reset")}
        />
      </LocationModal>
    </div>
  );
}

export default function Index() {
  return (
    <UserLocationProvider>
      <HomeContent />
    </UserLocationProvider>
  );
}
