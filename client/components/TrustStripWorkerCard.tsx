import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BadgeCheck, Star, MapPin, Phone, MessageCircle, Heart, Building2, Navigation } from "lucide-react";
import type { Worker } from "@shared/workers";
import type { PublicPassbook } from "@shared/passbook";
import { getWorkerContactHref, getWorkerWhatsAppHref, isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import { logAnalyticsEvent, logContactEvent } from "@/lib/analytics";
import { isWorkerSaved, toggleSavedWorker } from "@/lib/favorites";
import { useRatingSummary } from "@/lib/rating-reviews";
import { useLanguage } from "@/lib/i18n";
import { formatRupees } from "@/lib/passbook";
import { formatAwayDate, isAway as isWorkerAway } from "@/lib/nearby";
import { useUserLocation, getDistance } from "@/lib/location";
import { useViewer } from "@/lib/role";
import RatingReviewsDialog from "./RatingReviewsDialog";
import {
  Card,
  CardHeader,
  CardAvatar,
  CardTitle,
  CardMeta,
  CardSection,
  CardRow,
  CardChip,
  CardBody,
  CardFooter,
  CardAction,
  StatRow,
} from "@/components/site/primitives";

export default function TrustStripWorkerCard({ worker }: { worker: Worker }) {
  const navigate = useNavigate();
  const { t, translateCategory } = useLanguage();
  const { latitude, longitude } = useUserLocation();
  const { isLoggedIn } = useViewer();
  const [saved, setSaved] = useState(() => isWorkerSaved(worker.id));
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  const ratingStats = useRatingSummary("worker", worker.id);
  const [passbook, setPassbook] = useState<PublicPassbook | null>(null);

  useEffect(() => {
    const handleSavedChange = () => setSaved(isWorkerSaved(worker.id));
    window.addEventListener("saved-workers-changed", handleSavedChange);
    return () => {
      window.removeEventListener("saved-workers-changed", handleSavedChange);
    };
  }, [worker.id]);

  useEffect(() => {
    let active = true;
    void fetch(`/api/passbook/workers/${encodeURIComponent(worker.id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: PublicPassbook | null) => {
        if (active) setPassbook(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [worker.id]);

  const profileHref = `/worker?worker=${encodeURIComponent(worker.id)}`;
  const phoneHref = getWorkerContactHref(worker);
  const whatsappHref = getWorkerWhatsAppHref(worker);
  const services = Array.isArray(worker.services) ? worker.services : [];
  const isAway = isWorkerAway(worker);
  const isAvailableToday = Boolean(worker.available_today) && !isAway;
  const urgent = Boolean(worker.urgent_today) && isAvailableToday;
  const rate = passbook?.rates?.[0];

  const distanceKm =
    latitude && longitude && worker.latitude && worker.longitude
      ? getDistance(latitude, longitude, worker.latitude, worker.longitude)
      : worker.distanceKm ?? null;

  const handleToggleSaved = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleSavedWorker(worker.id);
    setSaved(isWorkerSaved(worker.id));
  };
  const handleQuickCall = (e: React.MouseEvent) => {
    e.stopPropagation();
    void logContactEvent(worker.id, "call", { name: worker.name, category: worker.category });
    void logAnalyticsEvent("call_click", worker.id, { source: "card_quick_action" });
    const href = dialProfile(worker.phone);
    if (href) {
      window.location.href = href;
    } else {
      const notice = showDummyProfileNotice(worker.phone);
      if (notice) alert(notice);
    }
  };
  const handleQuickWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    void logContactEvent(worker.id, "whatsapp", { name: worker.name, category: worker.category });
    void logAnalyticsEvent("whatsapp_click", worker.id, { source: "card_quick_action" });
    const waHref = whatsappProfile(worker.phone, `Hi, I found you on Builderco. Are you available for ${worker.category}?`);
    if (waHref) {
      window.open(waHref, "_blank", "noopener,noreferrer");
    } else {
      const notice = showDummyProfileNotice(worker.phone);
      if (notice) alert(notice);
    }
  };
  const handleLockedClick = () => {
    navigate("/login", { state: { from: profileHref } });
  };

  return (
    <>
      <Card className="group relative isolate">
        <Link
          to={profileHref}
          aria-label={`View profile of ${worker.name}`}
          className="absolute inset-0 z-10 rounded-2xl"
        >
          <span className="sr-only">View {worker.name}&apos;s profile</span>
        </Link>

        <CardHeader>
          <div className="flex min-w-0 items-center gap-3">
            <CardAvatar>
              {worker.photo_url ? (
                <img src={worker.photo_url} alt="" className="h-full w-full object-cover" />
              ) : (
                worker.initials || worker.name.slice(0, 2).toUpperCase()
              )}
            </CardAvatar>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <CardTitle title={worker.name}>{worker.name}</CardTitle>
                {worker.phone_verified !== false && (
                  <BadgeCheck size={16} className="shrink-0 text-[#485A43] dark:text-[#9FB79A]" />
                )}
              </div>
              <CardMeta>
                {translateCategory(worker.category)}
                {worker.experience ? ` · ${worker.experience} experience` : ""}
              </CardMeta>
              <p
                className={`mt-1 inline-flex min-h-[16px] max-w-full items-center gap-1 truncate text-[11px] font-semibold text-[#A9844F] dark:text-[#D6B57E] ${
                  worker.agency_name || worker.agency_id ? "" : "invisible"
                }`}
              >
                <Building2 size={12} className="shrink-0" />
                <span className="truncate">{worker.agency_name || "Agency-affiliated specialist"}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleSaved}
            className="relative z-20 rounded-full border-2 border-[#D9D0C3] p-2 text-[#7A7265] transition hover:border-rose-300 hover:text-rose-500 dark:border-[#3a3630]"
            aria-label={saved ? `Unsave ${worker.name}` : `Save ${worker.name}`}
          >
            <Heart size={15} className={saved ? "fill-rose-500 text-rose-500" : ""} />
          </button>
        </CardHeader>

        <CardSection>
          <CardRow>
            <CardChip variant={urgent ? "urgent" : isAvailableToday ? "available" : "neutral"}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {urgent
                ? "Urgent jobs"
                : isAway
                  ? `Away until ${formatAwayDate(worker.away_until as string)}`
                  : isAvailableToday
                    ? t("card.availableToday")
                    : t("card.bookAhead")}
            </CardChip>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsRateModalOpen(true);
              }}
              className="relative z-20 inline-flex items-center gap-1 rounded-full border-2 border-[#D9D0C3] px-2.5 py-1 text-[11px] font-semibold transition hover:border-[#C94A25]/40 dark:border-[#3a3630]"
              aria-label={
                ratingStats.count > 0
                  ? `${ratingStats.average.toFixed(1)} from ${ratingStats.count} reviews. Rate ${worker.name}`
                  : `No reviews yet. Rate ${worker.name}`
              }
            >
              <Star size={12} className="fill-[#A9844F] text-[#A9844F]" />
              {ratingStats.count > 0 ? (
                <>
                  {ratingStats.average.toFixed(1)}
                  <span className="font-normal text-[#7A7265] dark:text-[#B8B3AB]">({ratingStats.count})</span>
                </>
              ) : (
                <span>New</span>
              )}
            </button>
          </CardRow>

          <CardRow className="mt-2">
            <MapPin size={14} className="shrink-0 text-[#C94A25]" />
            <span className="truncate">{worker.locality || t("card.locationMissing")}</span>
            {distanceKm !== null && (
              <CardChip variant="distance">
                <Navigation size={10} className="text-[#C94A25]" />
                {distanceKm} km away
              </CardChip>
            )}
          </CardRow>
        </CardSection>

        <CardSection divider>
          <StatRow
            label="Starting rate"
            value={
              rate
                ? `${formatRupees(rate.rate_min)}–${formatRupees(rate.rate_max)}`
                : worker.daily_rate
                  ? `${formatRupees(worker.daily_rate)} / day`
                  : "—"
            }
          />
          {rate && (
            <p className="mt-1 truncate text-[11px] text-[#7A7265] dark:text-[#B8B3AB]">
              {rate.service_label} · {rate.rate_unit}
            </p>
          )}
        </CardSection>

        {services.length > 0 && (
          <CardBody className="flex-1">
            <div className="flex flex-wrap gap-1.5">
              {services.slice(0, 3).map((service) => (
                <span
                  key={service}
                  className="rounded-full border-2 border-[#D9D0C3] bg-[#F2EEE5] px-2.5 py-1 text-[11px] font-medium text-[#5E574C] dark:border-[#3a3630] dark:bg-[#22201C] dark:text-[#B8B3AB]"
                >
                  {service}
                </span>
              ))}
            </div>
          </CardBody>
        )}

        <CardFooter className="relative z-20">
          {isLoggedIn ? (
            <>
              {whatsappHref && (
                <CardAction
                  variant="whatsapp"
                  onClick={handleQuickWhatsApp}
                  aria-label={`Message ${worker.name} on WhatsApp`}
                >
                  <MessageCircle size={15} />
                  {t("card.whatsapp")}
                </CardAction>
              )}
              <CardAction
                variant="call"
                onClick={handleQuickCall}
                aria-label={`Call ${worker.name}`}
              >
                <Phone size={14} />
                {t("card.call")}
              </CardAction>
            </>
          ) : (
            <>
              <CardAction
                variant="whatsapp"
                locked
                onClick={(e) => {
                  e.stopPropagation();
                  handleLockedClick();
                }}
              >
                <MessageCircle size={15} />
                {t("card.whatsapp")}
              </CardAction>
              <CardAction
                variant="call"
                locked
                onClick={(e) => {
                  e.stopPropagation();
                  handleLockedClick();
                }}
              >
                <Phone size={14} />
                {t("card.call")}
              </CardAction>
            </>
          )}
        </CardFooter>
      </Card>
      <RatingReviewsDialog
        targetType="worker"
        targetId={worker.id}
        targetName={worker.name}
        open={isRateModalOpen}
        onOpenChange={setIsRateModalOpen}
      />
    </>
  );
}
