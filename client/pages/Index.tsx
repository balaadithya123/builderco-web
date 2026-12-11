import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  MapPin,
  ChevronDown,
  ChevronRight,
  Search,
  Zap,
  Wrench,
  Hammer,
  Paintbrush,
  Brush,
  ArrowRight,
  Mic,
  ShieldCheck,
  CheckCircle2,
  Package,
  IndianRupee,
  Users,
  Phone,
  Navigation,
} from "lucide-react";
import type { Worker } from "@shared/workers";
import type { WorkersResponse } from "@shared/api";
import { logAnalyticsEvent } from "@/lib/analytics";
import WorkerCard from "@/components/workers/WorkerCard";
import { WorkerCardSkeleton } from "@/components/PageSkeletons";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { useLanguage } from "@/lib/i18n";
import { useVoiceAssistant } from "@/lib/voice-assistant-context";
import {
  getStandardLocation,
  setStandardLocation,
  detectGpsLocation,
  UserLocationProvider,
} from "@/lib/location";
import { getNearbyWorkers } from "@/lib/nearby";
import { COPY } from "@/lib/copy";
import { supabase } from "@/lib/supabase";
import { SectionHeading, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";
import { resolveWorkers } from "@/data/seed";
import { Card, CardAvatar, CardTitle, CardMeta, CardChip } from "@/components/site/primitives";
import { CardSection, CardDivider } from "@/components/site/primitives";
import { LocationModal, LocationModalSection, LocationChip, LocationInput, LocationActions } from "@/components/site/primitives";
import MobileBottomNav from "@/components/MobileBottomNav";
import { getSavedWorkerIds } from "@/lib/favorites";

const CATEGORY_TILES = [
  { name: "Electrician", icon: Zap, note: "Wiring, switchboards & fans" },
  { name: "Plumber", icon: Wrench, note: "Leaks, taps, geysers & motors" },
  { name: "Carpenter", icon: Hammer, note: "Furniture, locks & woodwork" },
  { name: "Painter", icon: Paintbrush, note: "Interiors, exteriors & damp" },
  { name: "Cleaner", icon: Brush, note: "Home, kitchen & deep cleaning" },
  { name: "All Services", icon: ChevronRight, note: "Every verified specialist" },
] as const;

function HomeContent() {
  const navigate = useNavigate();
  const { t, translateCategory } = useLanguage();
  const { openCall } = useVoiceAssistant();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [location, setLocation] = useState(() => getStandardLocation());
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [customLocationInput, setCustomLocationInput] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const revealRef = useRef<HTMLDivElement>(null);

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
      .then(async (res) => res.ok ? res.json() as Promise<WorkersResponse> : null)
      .then((data) => { if (mounted && data && Array.isArray(data.workers)) setWorkers(data.workers); })
      .catch(() => {})
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const handleChange = (e: CustomEvent<{ location: string }>) => {
      setLocation(e.detail.location);
    };
    window.addEventListener("user-location-changed", handleChange as EventListener);
    return () => window.removeEventListener("user-location-changed", handleChange as EventListener);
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
    } finally { setGpsLoading(false); }
  };

  const applyLocation = (value: string) => {
    const trimmed = value.trim();
    setLocation(trimmed);
    setStandardLocation(trimmed);
    setShowLocationModal(false);
  };

  const displayWorkers = resolveWorkers(workers);

  const nearby = useMemo(
    () => getNearbyWorkers({ workers: displayWorkers, location, limit: 6 }),
    [displayWorkers, location],
  );
  const displayPros = nearby.workers;
  const cityProsCount = nearby.total;

  const submitSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    void logAnalyticsEvent("search_performed", null, { query: searchQuery, location });
    const params = new URLSearchParams();
    if (searchQuery.trim()) { params.set("q", searchQuery.trim()); params.set("service", searchQuery.trim()); }
    if (location.trim()) params.set("location", location.trim());
    navigate(`/search${params.toString() ? `?${params}` : ""}`);
  };

  const openCategory = (name: string) => {
    const params = new URLSearchParams();
    if (name !== "All Services") params.set("service", name);
    if (location) params.set("location", location);
    navigate(`/search?${params}`);
  };

  const reducedMotion = typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const [activeTab, setActiveTab] = useState<"a" | "r" | "n">("a");

  const getFilteredWorkers = () => {
    switch (activeTab) {
      case "r":
        return [...displayPros].filter((w) => (w.avg_rating || w.rating || 0) >= 4.5)
          .sort((a, b) => (b.avg_rating || b.rating || 0) - (a.avg_rating || a.rating || 0));
      case "n":
        return [...displayPros].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
      default: // "a" - Available today
        return displayPros.filter((w) => w.available_today && !w.away_until);
    }
  };

  const filteredPros = getFilteredWorkers();

  const savedIds = getSavedWorkerIds();
  const savedWorkers = savedIds.length > 0
    ? displayPros.filter((w) => savedIds.includes(w.id))
    : [];

  return (
    <div className="min-h-screen bg-[#F2EEE5] text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      <SiteHeader />
      <main id="main-content" className="pb-28 lg:pb-0" ref={revealRef}>
        {/* ===== HERO (split layout) ===== */}
        <section className="border-b border-[#D9D0C3]/60 dark:border-white/10">
          <div className="site-container py-12 lg:py-16">
            <div className="grid gap-8 lg:grid-cols-3 gap-x-8 items-start">
              {/* Left: text + search */}
              <div className="lg:col-span-2 space-y-6">
                <div className="flex items-center gap-3">
                  <span className="h-px w-10 bg-[#C94A25]" />
                  <span className="eyebrow text-[#C94A25]">{COPY.heroEyebrow}</span>
                </div>
                <h1 className="mt-6 max-w-3xl font-display text-[clamp(2.5rem,5vw,4rem)] leading-tight tracking-tight">
                  Good work starts with the <span className="text-[#C94A25]">{COPY.heroAccent}</span>
                </h1>

                <p className="mt-4 text-lg leading-relaxed text-[#5E574C] dark:text-[#B8B3AB] max-w-xl">
                  {COPY.heroSub}
                </p>

                {/* Search bar */}
                <form onSubmit={submitSearch} className="mt-6 grid overflow-hidden rounded-2xl border-2 border-[#D9D0C3] bg-[#FBF8F1] p-2 shadow-[0_18px_50px_-35px_rgba(23,20,15,0.55)] dark:border-[#3a3630] dark:bg-[#1a1815] md:grid-cols-[minmax(0,1fr)_210px_auto]" aria-describedby="location-desc">
                  <label className="flex min-w-0 items-center gap-3 px-3 py-3">
                    <Search size={19} className="shrink-0 text-[#7A7265]" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t("hero.searchPlaceholder")}
                      className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#9E958F]"
                    />
                  </label>
                  <div id="location-desc" className="sr-only">{t("hero.selectArea")}: {location || "Not selected"}</div>
                  <button
                    type="button"
                    onClick={() => { setCustomLocationInput(location); setShowLocationModal(true); }}
                    className="flex items-center gap-2 border-t border-2 border-[#D9D0C3] px-3 py-3 text-left text-xs font-semibold dark:border-[#3a3630] md:border-l md:border-t-0"
                    aria-label={t("hero.selectArea")}
                  >
                    <MapPin size={16} className="text-[#C94A25]" />
                    <span className="truncate">{location || t("hero.selectArea")}</span>
                    <ChevronDown size={14} className={cn("ml-auto transition", showLocationModal && "rotate-180")} />
                  </button>
                  <div className="flex items-center gap-2 border-t border-2 border-[#D9D0C3] p-1 dark:border-[#3a3630] md:border-t-0">
                    <button type="button" onClick={() => openCall(true)} className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#D9D0C3] text-[#C94A25] transition hover:border-[#C94A25] dark:border-[#3a3630]" aria-label={t("hero.voiceCta")}><Mic size={17} /></button>
                    <button type="submit" className="btn-oxide h-11 flex-1 md:flex-none">Find help<ArrowRight size={16} /></button>
                  </div>
                </form>
              </div>

              {/* Quick chips */}
              <div className="mt-5 flex flex-wrap gap-2">
                {COPY.quickChips.map((chip, idx) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => { setSearchQuery(chip); void submitSearch(); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D0C3] bg-white px-3 py-1.5 text-xs font-medium text-[#17140F] transition hover:border-[#C94A25]/50 dark:border-white/10 dark:bg-[#1a1815] dark:text-[#F7F3EA] dark:hover:border-[#E56A45]/50 cursor-pointer"
                    style={{ animationDelay: `${idx * 50}ms` }}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Live availability panel (desktop only, hide <1024) */}
            <div className="hidden lg:block space-y-4">
              <div className="rounded-[24px] border-2 border-[#D9D0C3] bg-[#F2EEE5] p-5 dark:border-[#3a3630] dark:bg-[#1a1815]">
                <div className="flex items-center gap-2 mb-3">
                  <span className="flex h-2 w-2 rounded-full bg-[#3F6B57] animate-pulse" aria-hidden="true" />
                  <span className="text-sm font-bold text-[#17140F] dark:text-[#F7F3EA]">{t("availableRailTitle")}</span>
                </div>
                <p className="text-[12px] font-medium text-[#5E574C] dark:text-[#B8B3AB] mb-3">
                  {COPY.availableIn(location || t("pros.yourLocalArea"))}
                </p>
                <div className="space-y-2">
                  {loading
                    ? [1, 2, 3].map((i) => (
                        <div key={i} className="flex gap-3 h-10 items-center rounded-xl bg-[#EAE4D8] animate-pulse px-3" />
                      ))
                    : displayPros.filter((w) => w.available_today && !w.away_until).slice(0, 3).map((w) => (
                        <div key={w.id} className="flex gap-3 h-10 items-center justify-between px-3 py-1.5 rounded-xl border border-[#D9D0C3] bg-white dark:border-[#3a3630] dark:bg-[#1a1815]">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F2DED4] text-xs font-bold text-[#A93516] dark:bg-[#3A241C] dark:text-[#F0B29B]">
                              {w.initials || w.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-semibold text-[#17140F] dark:text-[#F7F3EA]">{w.name}</p>
                              <p className="truncate text-[11px] text-[#5E574C] dark:text-[#B8B3AB]">{w.locality}</p>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-[#3F6B57] dark:text-[#9FB79A]">{t("card.availableToday")}</span>
                        </div>
                      ))}
                </div>
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[#A9844F] dark:text-[#D6B57E]">
                {displayPros.filter((w) => w.available_today && !w.away_until).length} {COPY.prosInCity(cityProsCount || displayPros.length, location || t("pros.yourLocalArea"))}
              </p>
            </div>
          </div>
        </section>

        {/* ===== TRUST STRIP ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <div className="rounded-[24px] border-2 border-[#D9D0C3] bg-white px-6 py-5 dark:border-[#3a3630] dark:bg-[#1a1815] sm:grid sm:grid-cols-4 sm:gap-6 sm:px-8 sm:py-6">
              {[
                { icon: <ShieldCheck size={18} className="text-[#3F6B57] dark:text-[#9FB79A]" />, label: COPY.trustStrip.verifiedPros },
                { icon: <Phone size={18} className="text-[#17140F] dark:text-[#F7F3EA]" />, label: COPY.trustStrip.directContact },
                { icon: <IndianRupee size={16} className="text-[#C94A25]" />, label: COPY.trustStrip.commission },
                { icon: <Users size={18} className="text-[#A9844F] dark:text-[#D6B57E]" />, label: COPY.prosInCity(cityProsCount || displayPros.length, location || t("pros.yourLocalArea")) },
              ].map((item, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F2DED4] text-[#A93516] dark:bg-[#3A241C] dark:text-[#F0B29B]">
                    {item.icon}
                  </div>
                  <p className="text-sm font-semibold leading-snug text-[#17140F] dark:text-[#F7F3EA]">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== AVAILABLE TODAY RAIL ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            {(() => {
              const available = displayPros.filter((w) => w.available_today && !w.away_until);
              if (available.length === 0) return null;
              return (
                <>
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <span className="eyebrow tone=olive">{COPY.availableRailTitle}</span>
                      <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                        Available today in {location || t("pros.yourLocalArea")}
                      </h2>
                      <p className="mt-1 text-xs text-[#5E574C] dark:text-[#B8B3AB]">{COPY.availableRailSub}</p>
                    </div>
                    <Link to="/search?availability=today" className="text-xs font-bold text-[#C94A25] hover:underline dark:text-[#E56A45]">
                      View all <ArrowRight size={13} />
                    </Link>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory -mx-2 px-2 sm:mx-0 sm:px-0">
                    {loading ? [1, 2, 3].map((i) => (
                      <div key={i} className="shrink-0 w-[272px] h-[320px] rounded-[20px] bg-[#EAE4D8] animate-pulse" />
                    )) : available.slice(0, 6).map((w) => (
                      <div key={w.id} className="shrink-0 w-[272px] snap-start">
                        <WorkerCard worker={w} variant="compact" />
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        </section>

        {/* ===== START WITH THE JOB - CATEGORY GRID ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <SectionHeading index="02" eyebrow={t("services.eyebrow")} title={COPY.startWithJob} description={COPY.startWithJobSub} aside={<Link to="/search" className="btn-ghost">{t("services.viewAll")}<ArrowRight size={14} /></Link>} />
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {CATEGORY_TILES.map(({ name, icon: Icon, note }) => (
                <Card
                  key={name}
                  onClick={() => openCategory(name)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openCategory(name);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Browse ${translateCategory(name)} specialists`}
                  className="h-full group flex flex-col overflow-hidden p-5 text-left"
                >
                  <CardAvatar className="h-11 w-11 rounded-xl bg-[#F2DED4] text-[#C94A25] dark:bg-[#3A241C] dark:text-[#F0B29B] mb-3">
                    <Icon size={19} />
                  </CardAvatar>
                  <CardTitle className="text-base font-bold text-[#17140F] dark:text-[#F7F3EA]">{translateCategory(name)}</CardTitle>
                  <CardMeta className="mt-1 text-[11px] font-medium text-[#5E574C] dark:text-[#B8B3AB]">{note}</CardMeta>
                  <CardSection divider padded={false} className="mt-auto pt-4">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A7265] group-hover:text-[#C94A25] dark:text-[#B8B3AB]">
                      Explore<ArrowRight size={12} className="transition group-hover:translate-x-1" />
                    </span>
                  </CardSection>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* ===== MATERIALS & SUPPLIERS BANNER ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <Link to="/materials" className="group relative overflow-hidden rounded-[24px] border border-[#D9D0C3] bg-[#F2EEE5] p-6 dark:border-[#3a3630] dark:bg-[#1a1815] sm:flex sm:items-center sm:gap-6 sm:p-8">
              <span className="flex h-12 w-12 rounded-2xl bg-[#E3E8DE] text-[#485A43] dark:bg-[#1D2A1D] dark:text-[#9FB79A] flex-shrink-0">
                <Package size={23} />
              </span>
              <div className="mt-4 sm:mt-0 flex-1">
                <h3 className="text-base font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">{COPY.materialsTitle}</h3>
                <p className="mt-1 text-xs text-[#5E574C] dark:text-[#B8B3AB]">{COPY.materialsCopy}</p>
              </div>
              <span className="mt-4 sm:mt-0 inline-flex items-center gap-2 text-xs font-bold text-[#C94A25] dark:text-[#E56A45]">
                {COPY.materialsCta}<ArrowRight size={14} className="transition group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </section>

        {/* ===== PROFESSIONALS NEAR YOU (Tabbed Grid) ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className="eyebrow">{COPY.registeredInArea}</span>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">{t("pros.heading")}</h2>
                <p className="mt-1 text-xs text-[#5E574C] dark:text-[#B8B3AB]">{t("pros.showingFor", { area: location || t("pros.yourLocalArea") })}</p>
              </div>
              <button type="button" onClick={handleGps} disabled={gpsLoading} className="btn-ghost">
                <Navigation size={14} className={gpsLoading ? "animate-spin" : ""} /> {gpsLoading ? t("pros.locating") : t("pros.refreshLocation")}
              </button>
            </div>
            {!location && <div className="mb-6 rounded-xl border border-[#C94A25]/25 bg-[#F2DED4]/60 px-4 py-3 text-xs text-[#5E574C] dark:bg-[#3A241C]/40 dark:text-[#D4D0C8]">Select your area to see pros registered nearby.</div>}
            
            {/* Tab Bar */}
            <div className="flex gap-2 mb-6" role="tablist" aria-label="Professionals filter">
              <button
                role="tab"
                aria-selected={activeTab === "a"}
                onClick={() => setActiveTab("a")}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-semibold transition",
                  activeTab === "a"
                    ? "bg-[#C94A25] text-white"
                    : "bg-white dark:bg-[#1a1815] text-[#17140F] dark:text-[#F7F3EA] border border-[#D9D0C3] dark:border-[#3a3630] hover:border-[#C94A25]/50"
                )}
              >
                {t("pros.tabAvailable")}
              </button>
              <button
                role="tab"
                aria-selected={activeTab === "r"}
                onClick={() => setActiveTab("r")}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-semibold transition",
                  activeTab === "r"
                    ? "bg-[#C94A25] text-white"
                    : "bg-white dark:bg-[#1a1815] text-[#17140F] dark:text-[#F7F3EA] border border-[#D9D0C3] dark:border-[#3a3630] hover:border-[#C94A25]/50"
                )}
              >
                {t("pros.tabTopRated")}
              </button>
              <button
                role="tab"
                aria-selected={activeTab === "n"}
                onClick={() => setActiveTab("n")}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-semibold transition",
                  activeTab === "n"
                    ? "bg-[#C94A25] text-white"
                    : "bg-white dark:bg-[#1a1815] text-[#17140F] dark:text-[#F7F3EA] border border-[#D9D0C3] dark:border-[#3a3630] hover:border-[#C94A25]/50"
                )}
              >
                {t("pros.tabNearest")}
              </button>
            </div>

            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => <WorkerCardSkeleton key={i} />)}
              </div>
            ) : filteredPros.length ? (
              <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredPros.map((worker, idx) => (
                  <WorkerCard key={worker.id} worker={worker} index={idx} />
                ))}
              </div>
            ) : (
              <div className="mt-7">
                <EmptyState
                  icon={<Search size={24} />}
                  title={t("pros.noneFound", { area: location || t("pros.yourLocalArea") })}
                  description={COPY.nearbyEmpty(location || t("pros.yourLocalArea"))}
                  action={<Link to="/search" className="btn-oxide">{t("pros.browseAll")}</Link>}
                />
              </div>
            )}
          </div>
        </section>

        {/* ===== FAIR RATE GUIDE TEASER ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <div className="rounded-[24px] border-2 border-[#D9D0C3] bg-[#17140F] p-6 text-[#F7F3EA] dark:bg-[#F7F3EA] dark:text-[#17140F] sm:p-10">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="eyebrow text-[#D6B57E] dark:text-[#A9844F]">{COPY.rateTeaserTitle}</span>
                  <h3 className="mt-1 text-xl font-extrabold tracking-tight text-[#F7F3EA] dark:text-[#17140F]">{COPY.rateTeaserSub}</h3>
                </div>
                <Link to="/rate-guide" className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#C94A25] px-5 text-xs font-bold text-white hover:bg-[#A93516] transition">
                  Explore local rates<ArrowRight size={15} />
                </Link>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-4">
                {[
                  { trade: "Plumber", low: "₹500", high: "₹1,500", unit: COPY.rateUnitDay },
                  { trade: "Electrician", low: "₹400", high: "₹1,200", unit: COPY.rateUnitDay },
                  { trade: "Painter", low: "₹350", high: "₹900", unit: COPY.rateUnitDay },
                ].map((row) => (
                  <div key={row.trade} className="border border-[#D9D0C3]/30 p-3 rounded-xl dark:border-white/10">
                    <p className="text-[11px] font-semibold text-[#C8C3B8] dark:text-[#5E574C]">{row.trade}</p>
                    <p className="mt-1 text-xs font-bold text-[#F7F3EA] dark:text-[#17140F]">{row.low} – {row.high} / {row.unit}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ===== HOW IT WORKS ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <SectionHeading index="03" eyebrow={t("hero.badge")} title={COPY.howItWorks} description="Simple steps to get your job done by a verified pro." />
            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              {COPY.HOW_IT_WORKS.map((step, idx) => (
                <Card
                  key={step.title}
                  className="rounded-[20px] border border-[#D9D0C3] bg-white p-5 text-left dark:border-[#3a3630] dark:bg-[#1a1815]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F2DED4] text-[#C94A25] font-bold text-xs mb-4">
                    0{idx + 1}
                  </div>
                  <h4 className="text-base font-bold text-[#17140F] dark:text-[#F7F3EA] mb-2">{step.title}</h4>
                  <p className="text-sm leading-relaxed text-[#5E574C] dark:text-[#B8B3AB]">{step.body}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* ===== RECENTLY VIEWED / SAVED CIRCLE ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <div className="space-y-6">
              {/* Saved Circle strip */}
              {savedWorkers.length > 0 && (
                <div>
                  <span className="eyebrow tone=brass">{COPY.savedCircle}</span>
                  <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">{COPY.savedCircle}</h2>
                  <div className="mt-5 flex gap-3 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory -mx-2 px-2 sm:mx-0 sm:px-0">
                    {savedWorkers.slice(0, 6).map((w) => (
                      <div key={w.id} className="shrink-0 w-[272px] snap-start">
                        <WorkerCard worker={w} variant="compact" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ===== POPULAR LOCALITIES ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <span className="eyebrow">{COPY.popularLocalities}</span>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">Popular localities</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {COPY.localities.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => { setLocation(loc); setStandardLocation(loc); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D0C3] bg-white px-3 py-1.5 text-xs font-medium text-[#17140F] transition hover:border-[#C94A25]/50 dark:border-white/10 dark:bg-[#1a1815] dark:text-[#F7F3EA] dark:hover:border-[#E56A45]/50 cursor-pointer"
                  >
                    <MapPin size={13} className="shrink-0 text-[#C94A25]" /> {loc}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ===== JOIN CTA BAND ===== */}
        <section className="pt-12 lg:pt-16">
          <div className="site-container py-0">
            <div className="rounded-[24px] border-2 border-[#D9D0C3] bg-[#F2EEE5] p-8 text-center dark:border-[#3a3630] dark:bg-[#1a1815] sm:p-12 sm:text-left sm:grid sm:grid-cols-2 sm:gap-8 sm:items-center">
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">{COPY.joinBandTitle}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#5E574C] dark:text-[#B8B3AB]">{COPY.joinBandSub}</p>
              </div>
              <div className="mt-6 sm:mt-0 flex flex-col sm:flex-row sm:justify-end gap-3">
                <Link to="/join" className="flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#C94A25] px-5 text-xs font-bold text-white hover:bg-[#A93516] transition">
                  {COPY.joinPro}<ArrowRight size={15} />
                </Link>
                <Link to="/register-supplier" className="flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full border-2 border-[#D9D0C3] px-5 text-xs font-bold text-[#17140F] hover:border-[#C94A25]/50 dark:border-white/10 dark:text-[#F7F3EA] dark:hover:border-[#E56A45]/50 transition">
                  {COPY.joinSupplier}<ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MobileBottomNav />
      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        title={t("area.title")}
      >
        <LocationModalSection title={t("area.useGps")}>
          <LocationChip
            variant="primary"
            onClick={handleGps}
            disabled={gpsLoading}
          >
            <Navigation size={14} className={cn("mr-2", gpsLoading && "animate-spin")} />
            {gpsLoading ? t("area.detecting") : t("area.useGps")}
          </LocationChip>
        </LocationModalSection>

        <LocationModalSection title={t("area.popular")}>
          {COPY.localities.map((locName) => (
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