import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Bookmark,
  Star,
} from "lucide-react";
import type { Worker } from "@shared/workers";
import RateWorkerModal from "@/components/RateWorkerModal";
import { getWorkerContactHref, getWorkerWhatsAppHref } from "@/lib/contact";
import { logAnalyticsEvent, logContactEvent } from "@/lib/analytics";
import { isWorkerSaved, toggleSavedWorker } from "@/lib/favorites";
import { getComputedWorkerRating } from "@/lib/ratings";
import { useLanguage } from "@/lib/i18n";
import { formatDistance, getAvailability, getDistanceToWorker, getStartingRate } from "@/lib/nearby";
import { useUserLocation } from "@/lib/location";
import { useViewer } from "@/lib/role";
import { COPY } from "@/lib/copy";
import { cn } from "@/lib/utils";

export type WorkerCardVariant = "grid" | "compact";

interface WorkerCardProps {
  worker: Worker;
  variant?: WorkerCardVariant;
  className?: string;
  /** Position in the grid, used for the staggered entrance animation. */
  index?: number;
}

const badgeTone: Record<string, string> = {
  away:
    "bg-[#EFEAE0] text-[#5B554B] dark:bg-[#2A251F] dark:text-[#B3AB9E]",
  urgent:
    "bg-[#F4E6CC] text-[#7A4A0B] dark:bg-[#3A2E16] dark:text-[#F0C98A]",
  available:
    "bg-[#E3E8DE] text-[#2F5B48] dark:bg-[#243127] dark:text-[#9ED3B6]",
};

/**
 * The one Worker Card. Matches builderco-home-v2.html card markup and motion.
 * Two variants share the same slots:
 *   grid    — full card, all slots, fluid width
 *   compact — board/rail card (identity, status, location, rate, actions)
 */
export default function WorkerCard({
  worker,
  variant = "grid",
  className,
  index = 0,
}: WorkerCardProps) {
  const compact = variant === "compact";
  const navigate = useNavigate();
  const { translateCategory } = useLanguage();
  const { locationName } = useUserLocation();
  const { isLoggedIn } = useViewer();
  const [saved, setSaved] = useState(() => isWorkerSaved(worker.id));
  const [rateOpen, setRateOpen] = useState(false);
  const [rating, setRating] = useState(() => getComputedWorkerRating(worker));

  useEffect(() => {
    const onSaved = () => setSaved(isWorkerSaved(worker.id));
    const onRating = (event: Event) => {
      const detail = (event as CustomEvent<{ workerId?: string }>).detail;
      if (!detail || detail.workerId === worker.id) {
        setRating(getComputedWorkerRating(worker));
      }
    };
    window.addEventListener("saved-workers-changed", onSaved);
    window.addEventListener("worker-rating-updated", onRating);
    return () => {
      window.removeEventListener("saved-workers-changed", onSaved);
      window.removeEventListener("worker-rating-updated", onRating);
    };
  }, [worker]);

  const profileHref = `/worker?worker=${encodeURIComponent(worker.id)}`;
  const phoneHref = getWorkerContactHref(worker);
  const whatsappHref = getWorkerWhatsAppHref(worker);
  const services = Array.isArray(worker.services) ? worker.services.filter(Boolean) : [];
  const availability = getAvailability(worker);
  const rate = getStartingRate(worker);
  const distance = worker.distanceKm ?? getDistanceToWorker(worker, locationName);
  const verified = worker.phone_verified !== false;
  const initials =
    worker.initials ||
    worker.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase();

  const requireLogin = () => {
    if (isLoggedIn) return false;
    navigate("/login", { state: { from: profileHref } });
    return true;
  };

  const handleSave = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    toggleSavedWorker(worker.id);
    setSaved(isWorkerSaved(worker.id));
  };

  const handleCall = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (requireLogin()) return;
    void logContactEvent(worker.id, "call", { name: worker.name, category: worker.category });
    void logAnalyticsEvent("call_click", worker.id, { source: "worker_card" });
    window.location.href = phoneHref;
  };

  const handleWhatsApp = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (requireLogin()) return;
    void logContactEvent(worker.id, "whatsapp", { name: worker.name, category: worker.category });
    void logAnalyticsEvent("whatsapp_click", worker.id, { source: "worker_card" });
    window.open(whatsappHref, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      <article
        className={cn(
          "wc-in group relative flex flex-col gap-[14px] rounded-[24px] border border-[#DDD6C8] bg-[#FFFFFF] p-6 text-left",
          "transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(.22,1,.36,1)]",
          "hover:-translate-y-2 hover:border-[#C94A25] hover:shadow-[0_28px_46px_-26px_rgba(23,20,15,0.55)]",
          "dark:border-[#3A342C] dark:bg-[#1F1B16] dark:hover:border-[#E4673F] dark:hover:shadow-[0_28px_46px_-26px_rgba(0,0,0,0.6)]",
          compact ? "w-[280px] shrink-0 snap-start min-h-[420px]" : "w-full min-h-full",
          className,
        )}
        style={{ animationDelay: `${index * 70}ms` }}
        data-worker-card={worker.id}
        data-variant={variant}
      >
        <Link
          to={profileHref}
          aria-label={`View ${worker.name}'s profile`}
          className="absolute inset-0 z-10 rounded-[24px]"
        >
          <span className="sr-only">View {worker.name}&apos;s profile</span>
        </Link>

        {/* Bookmark — top right */}
        <button
          type="button"
          onClick={handleSave}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${worker.name} from Saved Circle` : `Save ${worker.name} to Saved Circle`}
          className="wc-save absolute right-[14px] top-[14px] z-20 flex h-[44px] w-[44px] items-center justify-center rounded-full border-0 bg-transparent text-[#5B554B] transition-[background,color,transform] duration-200 hover:bg-[#EFEAE0] hover:text-[#17140F] active:scale-95 dark:text-[#B3AB9E] dark:hover:bg-[#2A251F] dark:hover:text-[#F4EFE6] cursor-pointer"
        >
          <Bookmark size={20} className={saved ? "text-[#C94A25]" : ""} />
        </button>

        {/* 1. Identity row */}
        <div className="flex min-h-[72px] items-start gap-[14px] pr-[40px]">
          <span
            className="flex h-[58px] w-[58px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F2DED4] text-[18px] font-bold text-[#A9391A] shadow-[0_0_0_4px_color-mix(in_srgb,var(--ac)_12%,transparent)] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.08] group-hover:-rotate-4 dark:bg-[#3A241C] dark:text-[#F0B29B]"
            aria-hidden="true"
          >
            {worker.photo_url ? (
              <img
                src={worker.photo_url}
                alt=""
                width={58}
                height={58}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="mb-0.5 mt-0 text-[18px] font-bold leading-[1.2] tracking-[-.01em] text-[#17140F] dark:text-[#F4EFE6]">
              {worker.name}
              {verified && (
                <BadgeCheck
                  size={18}
                  aria-label={COPY.verifiedPro}
                  className="ml-1.5 inline align-[-3px] text-[#3F6B57] dark:text-[#9FB79A]"
                />
              )}
            </h3>
            <p className="m-0 text-[15px] text-[#5B554B] dark:text-[#B3AB9E]">
              {translateCategory(worker.category)}
            </p>
          </div>
        </div>

        {/* 2. Status: availability badge + rating */}
        <div className="flex flex-wrap items-center justify-between gap-[8px]">
          {availability.kind !== "none" && (
            <span
              className={cn(
                "inline-flex min-h-[30px] items-center gap-[7px] rounded-full px-3 text-[13px] font-semibold",
                badgeTone[availability.kind],
              )}
            >
              <span
                className={cn(
                  "h-[7px] w-[7px] rounded-full bg-current",
                  availability.kind !== "away" && "animate-pulse",
                )}
                aria-hidden="true"
              />
              {availability.label}
            </span>
          )}
          {rating.rating > 0 && (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setRateOpen(true);
              }}
              aria-label={`${rating.rating.toFixed(1)} from ${rating.reviewsCount} reviews. Rate ${worker.name}`}
              className="relative z-20 inline-flex items-center gap-[5px] text-[14px] text-[#5B554B] dark:text-[#B3AB9E]"
            >
              <Star size={16} className="fill-[#D9902B] stroke-none text-[#D9902B]" aria-hidden="true" />
              <b className="text-[#17140F] dark:text-[#F4EFE6]">{rating.rating.toFixed(1)}</b>
              <span>({rating.reviewsCount} reviews)</span>
            </button>
          )}
        </div>

        {/* 3. Location + distance */}
        <p className="m-0 flex items-start gap-[8px] text-[14.5px] text-[#5B554B] dark:text-[#B3AB9E]">
          <span className="mt-[2px] shrink-0 text-[#A9391A]" aria-hidden="true">
            <svg className="i" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          </span>
          <span className="min-w-0">
            {worker.locality}
            {distance !== null && (
              <span className="font-semibold"> · {formatDistance(distance)}</span>
            )}
          </span>
        </p>

        {/* 4. Experience + agency */}
        <p className="m-0 min-h-[2.9em] pl-[25px] text-[13.5px] text-[#5B554B] dark:text-[#B3AB9E]">
          {worker.experience} experience
          {worker.agency_name && ` · ${worker.agency_name}`}
        </p>

        {/* 5. Service chips — max 2 + N */}
        <div className="flex min-h-[72px] flex-wrap content-start gap-[8px]">
          {services.slice(0, 2).map((service) => (
            <span
              key={service}
              className="inline-flex min-h-[32px] items-center rounded-full bg-[#EFEAE0] px-[13px] text-[13.5px] font-medium text-[#5B554B] dark:bg-[#2A251F] dark:text-[#B3AB9E]"
            >
              {service}
            </span>
          ))}
          {services.length > 2 && (
            <span className="text-[13.5px] font-semibold text-[#5B554B] dark:text-[#B3AB9E]">
              +{services.length - 2}
            </span>
          )}
        </div>

        {/* 6. Contact footer */}
        <div className="cf mt-auto grid gap-[14px] border-t border-dashed border-[#DDD6C8] pt-4 dark:border-[#3A342C]">
          <div className="flex items-baseline gap-[6px] text-[14px] text-[#5B554B] dark:text-[#B3AB9E]">
            <small className="mr-auto font-data text-[11px] font-medium uppercase tracking-[.12em] text-[#5B554B] dark:text-[#B3AB9E]">
              Starting rate
            </small>
            <b className="text-[26px] tracking-[-.02em] text-[#17140F] dark:text-[#F4EFE6]">
              ₹{rate ? rate.amount : 0}
            </b>
            <span>/ day</span>
          </div>
          <div className="grid grid-cols-2 gap-[10px]">
            <button
              type="button"
              onClick={handleWhatsApp}
              className="relative z-20 flex min-h-[48px] items-center justify-center gap-[8px] rounded-[14px] border-[1.5px] border-[#3F6B57] text-[15px] font-bold text-[#3F6B57] transition-[transform,background,color,box-shadow] duration-200 hover:bg-[#3F6B57] hover:text-white hover:shadow-[0_12px_22px_-12px_var(--wa)] active:scale-95 dark:border-[#7FB89C] dark:text-[#7FB89C] dark:hover:bg-[#7FB89C] dark:hover:text-[#14110D]"
            >
              <svg className="i" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20l1.5-4A8 8 0 1112 20a8 8 0 01-3.5-.8z" />
              </svg>
              WhatsApp
            </button>
            <button
              type="button"
              onClick={handleCall}
              className="wc-call relative z-20 flex min-h-[48px] items-center justify-center gap-[8px] rounded-[14px] bg-[#17140F] text-[15px] font-bold text-[#F2EEE5] transition-[transform,background,color,box-shadow] duration-200 hover:bg-[#C94A25] hover:text-white hover:shadow-[0_12px_22px_-10px_var(--ac)] active:scale-95 dark:bg-[#F4EFE6] dark:text-[#17140F] dark:hover:bg-[#E4673F] dark:hover:text-white"
            >
              <svg className="i wc-phone" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />
              </svg>
              Call
            </button>
          </div>
        </div>

        <RateWorkerModal
          worker={worker}
          isOpen={rateOpen}
          onClose={() => setRateOpen(false)}
          onRatingSuccess={() => setRating(getComputedWorkerRating(worker))}
        />
      </article>
    </>
  );
}
