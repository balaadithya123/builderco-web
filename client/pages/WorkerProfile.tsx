import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Bookmark,
  Building2,
  Brush,
  Check,
  Hammer,
  MapPin,
  MessageCircle,
  Paintbrush,
  Phone,
  ShieldCheck,
  Share2,
  Star,
  StickyNote,
  UserX,
  AlertCircle,
  ArrowLeft,
  Wind,
  Wrench,
  Zap,
  X,
  Briefcase,
} from "lucide-react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import PageShell from "@/components/PageShell";
import { type Worker } from "@/data/workers";
import { seedWorkers, resolveWorkers } from "@/data/seed";
import type { WorkersResponse, WorkerPortfolioItem } from "@shared/api";
import { RATE_UNIT_LABEL, type PublicPassbook } from "@shared/passbook";
import { formatRupees, passbookApi } from "@/lib/passbook";
import { getWorkerContactHref, getWorkerWhatsAppHref, isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import { findWorkerById } from "@/lib/workers";
import {
  getSavedWorkerIds,
  toggleSavedWorker,
  getWorkerNote,
  setWorkerNote,
} from "@/lib/favorites";
import { addRecentlyViewedWorker } from "@/lib/recently-viewed";
import {
  formatDistance,
  getAvailability,
  getDistanceToWorker,
  getNearbyWorkers,
  getStartingRate,
} from "@/lib/nearby";
import { logAnalyticsEvent, logContactEvent } from "@/lib/analytics";
import { useViewer } from "@/lib/role";
import { useUserLocation } from "@/lib/location";
import { useRatingSummary } from "@/lib/rating-reviews";
import { COPY } from "@/lib/copy";
import { cn } from "@/lib/utils";
import RatingReviewsDialog from "@/components/RatingReviewsDialog";
import WorkerCard from "@/components/workers/WorkerCard";
import WorkerTrackRecordSection from "@/components/WorkerTrackRecordSection";
import WorkerPassbookSection from "@/components/WorkerPassbookSection";
import { WorkerProfileSkeleton } from "@/components/PageSkeletons";

const categoryIcons: Record<string, typeof Zap> = {
  Electrician: Zap,
  Plumber: Wrench,
  Carpenter: Hammer,
  Painter: Paintbrush,
  Painting: Paintbrush,
  Cleaner: Brush,
  Cleaning: Brush,
  "AC Repair": Wind,
};

const availabilityTone: Record<string, string> = {
  away:
    "border-[#A9844F]/40 bg-[#F0E6D3] text-[#7C5A2B] dark:border-[#D6B57E]/30 dark:bg-[#2D2519] dark:text-[#D6B57E]",
  urgent:
    "border-[#C94A25]/30 bg-[#F2E7D1] text-[#A93516] dark:border-[#E56A45]/30 dark:bg-[#3A241C] dark:text-[#F0B29B]",
  available:
    "border-[#3F6B57]/30 bg-[#E3E8DE] text-[#2F5A48] dark:border-[#9FB79A]/25 dark:bg-[#1D2A1D] dark:text-[#9FB79A]",
};

export default function WorkerProfile() {
  const routeParams = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isLoggedIn } = useViewer();
  const { locationName } = useUserLocation();

  const [availableWorkers, setAvailableWorkers] = useState<Worker[]>(seedWorkers);
  const [portfolioPhotos, setPortfolioPhotos] = useState<WorkerPortfolioItem[]>([]);
  const [passbook, setPassbook] = useState<PublicPassbook | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [personalNote, setPersonalNote] = useState("");
  const [activePhoto, setActivePhoto] = useState<{
    image_url: string;
    label?: string;
  } | null>(null);
  const [loadingWorkers, setLoadingWorkers] = useState(true);
  const [loadingError, setLoadingError] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);

  const requestedWorkerId =
    routeParams.id || searchParams.get("worker") || searchParams.get("id");
  const worker = findWorkerById(availableWorkers, requestedWorkerId);
  const workerRating = useRatingSummary("worker", worker?.id ?? "");
  const ratingValue = workerRating.average;
  const reviewsCount = workerRating.count;

  useEffect(() => {
    setSaved(
      requestedWorkerId ? getSavedWorkerIds().includes(requestedWorkerId) : false,
    );
    if (requestedWorkerId) {
      setPersonalNote(getWorkerNote(requestedWorkerId));
    }
  }, [requestedWorkerId]);

  const handleNoteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!worker?.id) return;
    const val = e.target.value;
    setPersonalNote(val);
    setWorkerNote(worker.id, val);
  };

  useEffect(() => {
    let mounted = true;
    setLoadingWorkers(true);
    fetch("/api/workers", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return r.json() as Promise<WorkersResponse>;
      })
      .then((data) => {
        if (mounted && Array.isArray(data.workers)) {
          setAvailableWorkers(resolveWorkers(data.workers));
          setLoadingError(false);
        }
      })
      .catch(() => {
        if (mounted) setLoadingError(true);
      })
      .finally(() => {
        if (mounted) setLoadingWorkers(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Approved portfolio photos only — the server already filters by status.
  useEffect(() => {
    if (!worker?.id) return;
    let mounted = true;
    setPortfolioPhotos([]);
    fetch(`/api/workers/${worker.id}/portfolio`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return { photos: [] };
        return res.json();
      })
      .then((data) => {
        if (mounted && Array.isArray(data.photos)) {
          setPortfolioPhotos(data.photos);
        }
      })
      .catch(() => {
        if (mounted) setPortfolioPhotos([]);
      });

    return () => {
      mounted = false;
    };
  }, [worker?.id]);

  // Rate cards + confirmed-job count for the contact card and stat tiles.
  useEffect(() => {
    if (!worker?.id) return;
    let mounted = true;
    setPassbook(null);
    passbookApi<PublicPassbook>(
      `/api/passbook/workers/${encodeURIComponent(worker.id)}`,
    )
      .then((result) => {
        if (mounted) setPassbook(result);
      })
      .catch(() => {
        // Optional data: a failed load just hides the tiles.
      });
    return () => {
      mounted = false;
    };
  }, [worker?.id]);

  useEffect(() => {
    if (worker?.id) {
      addRecentlyViewedWorker(worker.id);
      void logAnalyticsEvent("profile_view", worker.id);
    }
  }, [worker?.id]);

  // Approved work photos only. Never stock photography.
  const workPhotos = useMemo(() => {
    if (!worker) return [];
    return portfolioPhotos.map((p) => ({
      image_url: p.image_url,
      label: p.label || `${worker.name}'s work sample`,
    }));
  }, [worker, portfolioPhotos]);

  // "More [category] near you" — same category, same city, within 60 km.
  // Hidden entirely unless there are at least 3 peers (app parity).
  const relatedWorkers = useMemo(() => {
    if (!worker) return [];
    const { workers: matches } = getNearbyWorkers({
      workers: availableWorkers,
      location: worker.locality,
      category: worker.category,
      excludeId: worker.id,
      limit: 8,
    });
    return matches.length >= 3 ? matches : [];
  }, [availableWorkers, worker]);

  if (loadingWorkers && !worker) {
    return (
      <PageShell backTo="/search" backLabel="Search specialists">
        <WorkerProfileSkeleton />
      </PageShell>
    );
  }

  if (!worker) {
    return (
      <PageShell backTo="/search" backLabel="Search specialists">
        <div className="flex flex-col items-center justify-center min-h-[420px] p-6 sm:p-10 text-center rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] max-w-2xl mx-auto my-6 sm:my-10">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500 border border-rose-500/20 mb-6 shrink-0">
            {loadingError ? <AlertCircle size={28} /> : <UserX size={28} />}
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
            {loadingError ? "Connection Failed" : "Profile Not Found"}
          </h1>

          <p className="mt-2.5 text-xs sm:text-sm text-[#5E574C] dark:text-[#A79E91] max-w-md leading-relaxed">
            {loadingError
              ? "We encountered a temporary issue loading our directory of specialists. Check your internet connection and try again."
              : "The requested specialist profile is currently unavailable. The profile may have been unlisted, moved, or the ID is incorrect."}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <Link
              to="/search"
              className="flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#C94A25] hover:bg-[#A93516] px-6 text-xs font-bold text-white transition-all duration-200 active:scale-[0.98]"
            >
              <ArrowLeft size={14} />
              <span>Back to search</span>
            </Link>

            {loadingError && (
              <button
                type="button"
                onClick={() => {
                  setLoadingWorkers(true);
                  fetch("/api/workers", { cache: "no-store" })
                    .then(async (r) => {
                      if (!r.ok) throw new Error();
                      return r.json() as Promise<WorkersResponse>;
                    })
                    .then((data) => {
                      if (Array.isArray(data.workers)) {
                        setAvailableWorkers(resolveWorkers(data.workers));
                        setLoadingError(false);
                      }
                    })
                    .catch(() => {
                      setLoadingError(true);
                    })
                    .finally(() => {
                      setLoadingWorkers(false);
                    });
                }}
                className="flex h-11 w-full sm:w-auto items-center justify-center rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-6 text-xs font-bold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 transition-all duration-200 active:scale-[0.98]"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      </PageShell>
    );
  }

  const contactHref = getWorkerContactHref(worker);
  const whatsappHref = getWorkerWhatsAppHref(worker);
  const profileHref = `/worker?worker=${encodeURIComponent(worker.id)}`;

  const availability = getAvailability(worker);
  const listedRates = passbook?.rates ?? [];
  const startingRate = getStartingRate(worker) ??
    (listedRates.length
      ? { amount: listedRates[0].rate_min, unit: listedRates[0].rate_unit }
      : null);
  const distance =
    worker.distanceKm ?? getDistanceToWorker(worker, locationName);
  const verified = worker.phone_verified !== false;
  const initials =
    worker.initials || worker.name.slice(0, 2).toUpperCase();
  const TradeIcon = categoryIcons[worker.category] || Briefcase;

  const requireLogin = () => {
    if (isLoggedIn) return false;
    navigate("/login", { state: { from: profileHref } });
    return true;
  };

  const handleCall = () => {
    if (requireLogin()) return;
    void logContactEvent(worker.id, "call", {
      name: worker.name,
      category: worker.category,
    });
    void logAnalyticsEvent("call_click", worker.id, { source: "worker_profile" });
    const href = dialProfile(worker.phone);
    if (href) {
      window.location.href = href;
    } else {
      const notice = showDummyProfileNotice(worker.phone);
      if (notice) alert(notice);
    }
  };

  const handleWhatsApp = () => {
    if (requireLogin()) return;
    void logContactEvent(worker.id, "whatsapp", {
      name: worker.name,
      category: worker.category,
    });
    void logAnalyticsEvent("whatsapp_click", worker.id, {
      source: "worker_profile",
    });
    const waHref = whatsappProfile(worker.phone, `Hi, I found you on Builderco. Are you available for ${worker.category}?`);
    if (waHref) {
      window.open(waHref, "_blank", "noopener,noreferrer");
    } else {
      const notice = showDummyProfileNotice(worker.phone);
      if (notice) alert(notice);
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true);
        void logAnalyticsEvent("share_profile_copy", worker.id, {
          category: worker.category,
        });
        setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => {});
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareTitle = `${worker.name} - Verified ${worker.category}`;
    const shareText = `Check out ${worker.name}, a verified ${worker.category} in ${worker.locality || "your area"} on Builderco!`;

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        void logAnalyticsEvent("share_profile_native", worker.id, {
          category: worker.category,
        });
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          copyToClipboard(shareUrl);
        }
      }
    } else {
      copyToClipboard(shareUrl);
    }
  };

  const save = () => {
    toggleSavedWorker(worker.id);
    setSaved(getSavedWorkerIds().includes(worker.id));
  };

  const statTiles = [
    verified
      ? { icon: ShieldCheck, title: COPY.verifiedId, sub: "Phone verified" }
      : null,
  ].filter(Boolean) as Array<{ icon: typeof Zap; title: string; sub: string }>;

  return (
    <PageShell backTo="/search" backLabel="Back" containerWidth="xl" className="relative">
      {/* Toast */}
      {copied && (
        <div className="fixed top-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#3F6B57]/30 bg-white/95 dark:bg-[#181714]/95 px-4 py-2 text-xs font-bold text-[#3F6B57] shadow-lg backdrop-blur-md">
          <span className="flex h-1.5 w-1.5 rounded-full bg-[#3F6B57] animate-pulse" />
          <span>Profile link copied to clipboard!</span>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ============ MAIN COLUMN ============ */}
        <div className="min-w-0 space-y-4">
          {/* 1. HEADER CARD */}
          <section className="overflow-hidden rounded-[24px] border-2 border-[#D9D0C3] bg-white dark:border-[#3a3630] dark:bg-[#1a1815]">
            {/* Banner: approved-photo collage, or a branded gradient */}
            {workPhotos.length > 0 ? (
              <div className="grid h-44 gap-1 sm:h-56 sm:grid-cols-[1.6fr_1fr]">
                <button
                  type="button"
                  onClick={() => setActivePhoto(workPhotos[0])}
                  className="group relative h-full overflow-hidden bg-[#22201C] text-left"
                  aria-label={`View photo: ${workPhotos[0].label || "work sample"}`}
                >
                  <img
                    src={workPhotos[0].image_url}
                    alt={workPhotos[0].label || `${worker.name} work sample`}
                    width={640}
                    height={224}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  {workPhotos[0].label && (
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent p-2.5 text-[11px] font-semibold text-white">
                      {workPhotos[0].label}
                    </span>
                  )}
                </button>
                {workPhotos.slice(1, 3).map((photo, idx) => (
                  <button
                    key={`${photo.image_url}-${idx}`}
                    type="button"
                    onClick={() => setActivePhoto(photo)}
                    className="group relative hidden overflow-hidden bg-[#22201C] sm:block"
                    aria-label={`View photo: ${photo.label || "work sample"}`}
                  >
                    <img
                      src={photo.image_url}
                      alt={photo.label || `${worker.name} work sample`}
                      width={320}
                      height={224}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                ))}
              </div>
            ) : null}

            {/* Identity */}
            <div className="p-4 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F2DED4] font-bold text-[#A93516] dark:bg-[#3A241C] dark:text-[#F0B29B]">
                  {worker.photo_url ? (
                    <img
                      src={worker.photo_url}
                      alt={worker.name}
                      width={64}
                      height={64}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2">
                    <h1 className="min-w-0 text-xl font-extrabold leading-tight tracking-tight text-[#17140F] dark:text-[#F7F3EA] sm:text-2xl">
                      {worker.name}
                    </h1>
                    {verified && (
                      <BadgeCheck
                        size={17}
                        aria-label={COPY.verifiedPro}
                        className="mt-1 shrink-0 text-[#3F6B57] dark:text-[#9FB79A]"
                      />
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#F2DED4] px-2.5 py-0.5 text-[11px] font-bold text-[#A93516] dark:bg-[#3A241C] dark:text-[#F0B29B]">
                      {worker.category}
                    </span>
                    {availability.kind !== "none" && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                          availabilityTone[availability.kind],
                        )}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                        {availability.label}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-medium text-[#5E574C] dark:text-[#B8B3AB]">
                    <button
                      type="button"
                      onClick={() => setReviewsOpen(true)}
                      aria-label={
                        reviewsCount > 0
                          ? `${ratingValue.toFixed(1)} from ${reviewsCount} reviews. Read or add a review for ${worker.name}`
                          : `No reviews yet. Be the first to rate ${worker.name}`
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full font-bold text-[#17140F] transition hover:underline dark:text-[#F7F3EA]"
                    >
                      <Star size={13} className="fill-[#A9844F] text-[#A9844F]" aria-hidden="true" />
                      {reviewsCount > 0 ? (
                        <>
                          {ratingValue.toFixed(1)}
                          <span className="font-normal text-[#5E574C] dark:text-[#B8B3AB]">
                            ({reviewsCount} {reviewsCount === 1 ? "review" : "reviews"})
                          </span>
                        </>
                      ) : (
                        <span className="font-semibold">New</span>
                      )}
                    </button>
                    {worker.locality && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} className="shrink-0 text-[#C94A25]" aria-hidden="true" />
                        {worker.locality}
                      </span>
                    )}
                    {distance !== null && (
                      <span className="font-semibold">{formatDistance(distance)}</span>
                    )}
                    {worker.experience && (
                      <span className="inline-flex items-center gap-1">
                        <Briefcase size={13} className="shrink-0" aria-hidden="true" />
                        {worker.experience} experience
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleShare}
                    title="Share profile link"
                    aria-label="Share"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D9D0C3] text-[#5E574C] transition hover:border-[#C94A25]/50 hover:text-[#17140F] dark:border-[#3a3630] dark:text-[#B8B3AB] dark:hover:text-[#F7F3EA]"
                  >
                    <Share2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    aria-pressed={saved}
                    title={saved ? "Saved to your Circle" : "Save to your Circle"}
                    aria-label={saved ? "Remove from Saved Circle" : "Save to Saved Circle"}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D9D0C3] text-[#5E574C] transition hover:border-[#C94A25]/50 dark:border-[#3a3630] dark:text-[#B8B3AB]"
                  >
                    <Bookmark
                      size={15}
                      className={saved ? "fill-[#C94A25] text-[#C94A25]" : ""}
                    />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. STAT TILES */}
          {statTiles.length > 0 && (
            <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {statTiles.map(({ icon: Icon, title, sub }) => (
                <div
                  key={title}
                  className="rounded-2xl border-2 border-[#D9D0C3] bg-white p-3.5 dark:border-[#3a3630] dark:bg-[#1a1815]"
                >
                  <Icon size={16} className="text-[#3F6B57] dark:text-[#9FB79A]" aria-hidden="true" />
                  <p className="mt-2 text-[13px] font-bold leading-snug text-[#17140F] dark:text-[#F7F3EA]">
                    {title}
                  </p>
                  <p className="mt-0.5 text-[10.5px] font-medium text-[#5E574C] dark:text-[#B8B3AB]">
                    {sub}
                  </p>
                </div>
              ))}
            </section>
          )}

          {/* 3. SERVICES & RATES */}
          {(listedRates.length > 0 || (worker.services?.length ?? 0) > 0) && (
            <section className="rounded-[24px] border-2 border-[#D9D0C3] bg-white p-4 dark:border-[#3a3630] dark:bg-[#1a1815] sm:p-6">
              <h2 className="text-sm font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                {COPY.servicesRates}
              </h2>
              {listedRates.length > 0 ? (
                <ul className="mt-3 divide-y divide-[#EAE4D8] dark:divide-white/5">
                  {listedRates.map((rate, idx) => (
                    <li
                      key={`${rate.service_label}-${idx}`}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <span className="min-w-0 truncate text-[13px] font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                        {rate.service_label}
                      </span>
                      <span className="shrink-0 font-data text-[12px] font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                        {formatRupees(rate.rate_min)}
                        {rate.rate_max > rate.rate_min
                          ? `–${formatRupees(rate.rate_max)}`
                          : ""}{" "}
                        <span className="font-medium text-[#5E574C] dark:text-[#B8B3AB]">
                          {RATE_UNIT_LABEL[rate.rate_unit]}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {worker.services.map((service) => (
                    <span
                      key={service}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D0C3] bg-[#F2EEE5] px-3 py-1.5 text-xs font-medium text-[#17140F] dark:border-white/10 dark:bg-[#11100D] dark:text-[#F7F3EA]"
                    >
                      <Check size={13} className="text-[#C94A25]" aria-hidden="true" />
                      {service}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4. WORK PORTFOLIO */}
          <section className="rounded-[24px] border-2 border-[#D9D0C3] bg-white p-4 dark:border-[#3a3630] dark:bg-[#1a1815] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                {COPY.portfolioTitle}
                {workPhotos.length > 0 && (
                  <span className="ml-2 font-data text-xs font-semibold text-[#7A7265] dark:text-[#B8B3AB]">
                    ({workPhotos.length})
                  </span>
                )}
              </h2>
            </div>
            {workPhotos.length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {workPhotos.map((photo, idx) => (
                  <button
                    key={`${photo.image_url}-${idx}`}
                    type="button"
                    onClick={() => setActivePhoto(photo)}
                    className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-[#22201C] text-left"
                    aria-label={`View photo: ${photo.label || "work sample"}`}
                  >
                    <img
                      src={photo.image_url}
                      alt={photo.label || `${worker.name} work sample`}
                      width={320}
                      height={240}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    {photo.label && (
                      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent p-2 text-[10.5px] font-semibold text-white">
                        {photo.label}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-[#D9D0C3] bg-[#FBF8F1]/60 px-4 py-6 text-center text-xs font-medium text-[#5E574C] dark:border-white/15 dark:bg-white/[0.02] dark:text-[#B8B3AB]">
                {COPY.portfolioEmpty}
              </p>
            )}
          </section>

          {/* 5. ABOUT / WORK EXPERIENCE */}
          {worker.about && worker.about.trim().length > 0 && (
            <section className="rounded-[24px] border-2 border-[#D9D0C3] bg-white p-4 dark:border-[#3a3630] dark:bg-[#1a1815] sm:p-6">
              <h2 className="text-sm font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                {COPY.workExperience}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#17140F] dark:text-[#F7F3EA]">
                {worker.about}
              </p>
            </section>
          )}

          {/* 6. WORK PASSBOOK */}
          <WorkerPassbookSection workerId={worker.id} />

          <WorkerTrackRecordSection workerId={worker.id} workerName={worker.name} />

          {/* Personal note (Saved Circle feature) */}
          {(saved || personalNote.trim().length > 0) && (
            <section className="rounded-[24px] border border-[#C94A25]/30 bg-[#F2DED4]/40 p-4 space-y-2 dark:bg-[#3A241C]/30 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#C94A25]">
                <StickyNote size={14} aria-hidden="true" />
                <span>My Circle Personal Note</span>
              </div>
              <input
                type="text"
                value={personalNote}
                onChange={handleNoteChange}
                placeholder="Add a note (e.g. 'Fixed geyser in May, very punctual')..."
                className="w-full rounded-xl border border-[#D9D0C3] bg-white px-3.5 py-2 text-xs text-[#17140F] placeholder:text-[#5E574C] focus:border-[#C94A25] focus:outline-none dark:border-white/10 dark:bg-[#181714] dark:text-[#F7F3EA] dark:placeholder:text-[#A79E91]"
              />
              <p className="text-[10px] text-[#5E574C] dark:text-[#A79E91]">
                Saved privately on this device.
              </p>
            </section>
          )}

          {/* 7. AGENCY AFFILIATION */}
          {worker.agency_name && (
            <section className="rounded-[24px] border-2 border-[#D9D0C3] bg-white p-4 dark:border-[#3a3630] dark:bg-[#1a1815] sm:p-6">
              <h2 className="text-sm font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                {COPY.agencyAffiliation}
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0E6D3] text-[#A9844F] dark:bg-[#2D2519] dark:text-[#D6B57E]">
                  <Building2 size={18} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#17140F] dark:text-[#F7F3EA]">
                    <span className="truncate">{worker.agency_name}</span>
                    <BadgeCheck size={14} className="shrink-0 text-[#3F6B57] dark:text-[#9FB79A]" aria-label="Verified agency" />
                  </p>
                  <p className="text-[11px] font-medium text-[#5E574C] dark:text-[#B8B3AB]">
                    Agency-affiliated specialist{worker.locality ? ` · ${worker.locality}` : ""}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* 8. MORE {CATEGORY} NEAR YOU */}
          {relatedWorkers.length > 0 && (
            <section className="rounded-[24px] border-2 border-[#D9D0C3] bg-white p-4 dark:border-[#3a3630] dark:bg-[#1a1815] sm:p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                  More {worker.category ? `${worker.category}s` : "Pros"} Near You
                </h2>
                <Link
                  to={`/search?service=${encodeURIComponent(worker.category || "")}&location=${encodeURIComponent(worker.locality || "")}`}
                  className="text-xs font-bold text-[#B23D1A] hover:underline dark:text-[#F08A68]"
                >
                  View all &rarr;
                </Link>
              </div>
              <div className="-mx-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-2 pb-2 scrollbar-none sm:mx-0 sm:px-0">
                {relatedWorkers.map((relWorker) => (
                  <WorkerCard key={relWorker.id} worker={relWorker} variant="compact" />
                ))}
              </div>
            </section>
          )}

          <div className="pt-1 text-center">
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E574C] transition hover:text-[#C94A25] dark:text-[#A79E91]"
            >
              <ShieldCheck size={13} aria-hidden="true" />
              <span>Report or Provide Feedback</span>
            </Link>
          </div>
        </div>

        {/* ============ DESKTOP CONTACT CARD ============ */}
        <aside
          aria-label="Contact options"
          className="hidden self-start lg:sticky lg:top-24 lg:block"
        >
          <div className="rounded-[24px] border-2 border-[#D9D0C3] bg-white p-5 dark:border-[#3a3630] dark:bg-[#1a1815]">
            <p className="font-data text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#7A7265] dark:text-[#B8B3AB]">
              {COPY.rateLabel}
            </p>
            <p className="mt-1 text-xl font-bold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
              {startingRate
                ? `${formatRupees(startingRate.amount)} / ${startingRate.unit === "day" ? COPY.rateUnitDay : startingRate.unit === "hour" ? COPY.rateUnitHour : COPY.rateUnitJob}`
                : COPY.noRates}
            </p>
            {availability.kind !== "none" && (
              <span
                className={cn(
                  "mt-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold",
                  availabilityTone[availability.kind],
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                {availability.label}
              </span>
            )}

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={handleCall}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[#17140F] text-xs font-bold text-white transition hover:bg-[#2B261F] active:scale-[0.99] dark:bg-[#F7F3EA] dark:text-[#17140F] dark:hover:bg-white"
              >
                <Phone size={15} aria-hidden="true" />
                {COPY.call}
              </button>
              <button
                type="button"
                onClick={handleWhatsApp}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[#3F6B57] text-xs font-bold text-white transition hover:bg-[#2F5A48] active:scale-[0.99]"
              >
                <MessageCircle size={15} aria-hidden="true" />
                {COPY.whatsapp}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={save}
                  aria-pressed={saved}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-[14px] border-2 border-[#D9D0C3] text-xs font-semibold text-[#17140F] transition hover:border-[#C94A25]/50 dark:border-[#3a3630] dark:text-[#F7F3EA]"
                >
                  <Bookmark size={14} className={saved ? "fill-[#C94A25] text-[#C94A25]" : ""} aria-hidden="true" />
                  {saved ? "Saved" : COPY.save}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-[14px] border-2 border-[#D9D0C3] text-xs font-semibold text-[#17140F] transition hover:border-[#C94A25]/50 dark:border-[#3a3630] dark:text-[#F7F3EA]"
                >
                  <Share2 size={14} aria-hidden="true" />
                  {COPY.share}
                </button>
              </div>
            </div>

          </div>
        </aside>
      </div>

      {/* LIGHTBOX */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setActivePhoto(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-[24px] bg-white dark:bg-[#181714] border border-[#D9D0C3] dark:border-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePhoto(null)}
              className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
              aria-label="Close photo preview"
            >
              <X size={18} />
            </button>
            <img
              src={activePhoto.image_url}
              alt={activePhoto.label || "Proof of work photo"}
              className="max-h-[75vh] w-full object-contain bg-black"
            />
            {activePhoto.label && (
              <div className="border-t border-[#D9D0C3] p-4 dark:border-white/10">
                <p className="text-xs font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                  {activePhoto.label}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MOBILE STICKY CALL / WHATSAPP BAR (tablet + phone only) */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[#D9D0C3] bg-[#F2EEE5]/95 px-4 pt-3 shadow-[0_-8px_30px_rgba(23,20,15,0.12)] backdrop-blur-md dark:border-[#3a3630] dark:bg-[#11100D]/95 lg:hidden"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <button
            type="button"
            onClick={handleCall}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#17140F] text-xs font-bold text-white transition hover:bg-[#2B261F] active:scale-[0.99] dark:bg-[#F7F3EA] dark:text-[#17140F]"
          >
            <Phone size={15} aria-hidden="true" />
            {COPY.call}
          </button>
          <button
            type="button"
            onClick={handleWhatsApp}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#3F6B57] text-xs font-bold text-white transition hover:bg-[#2F5A48] active:scale-[0.99]"
          >
            <MessageCircle size={15} aria-hidden="true" />
            {COPY.whatsapp}
          </button>
        </div>
      </div>

      <RatingReviewsDialog
        targetType="worker"
        targetId={worker.id}
        targetName={worker.name}
        open={reviewsOpen}
        onOpenChange={setReviewsOpen}
      />
    </PageShell>
  );
}
