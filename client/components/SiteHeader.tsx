import { Link, useLocation, useNavigate } from "react-router-dom";
import { MapPin, ChevronDown, X, Satellite, Mic, Globe } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import BrandLogo from "@/components/BrandLogo";
import MobileMenu from "@/components/MobileMenu";
import { LanguageSelector } from "@/components/LanguageSelector";
import { useLanguage } from "@/lib/i18n";
import { useVoiceAssistant } from "@/lib/voice-assistant-context";
import { useViewer, roleHomePath, type ViewerRole } from "@/lib/role";
import { useUserLocation, getStandardLocation, setStandardLocation, detectGpsLocation } from "@/lib/location";
import { cn } from "@/lib/utils";
import { LocationModal, LocationModalSection, LocationChip, LocationInput, LocationActions } from "@/components/site/primitives";

type NavItem = { label: string; to: string; external?: boolean };

export function useRoleNav(role: ViewerRole, isLoggedIn: boolean): NavItem[] {
  const { t } = useLanguage();
  if (role === "worker") {
    return [
      { label: t("nav.dashboard"), to: "/worker-dashboard" },
      { label: t("nav.leads"), to: "/leads" },
      { label: t("nav.passbook"), to: "/worker-passbook" },
      { label: t("nav.account"), to: "/profile" },
    ];
  }
  if (role === "agency") {
    return [
      { label: t("nav.dashboard"), to: "/agency" },
      { label: t("nav.team"), to: "/agency/team" },
      { label: t("nav.projects"), to: "/agency/projects" },
      { label: t("nav.account"), to: "/agency/account" },
    ];
  }
  if (role === "supplier") {
    return [
      { label: t("nav.dashboard"), to: "/supplier" },
      { label: t("nav.catalogue"), to: "/supplier/catalogue" },
      { label: t("nav.quotes"), to: "/supplier/quotes" },
      { label: t("nav.profile"), to: "/supplier/profile" },
    ];
  }
  const baseRoutes = [
    { label: t("nav.home"), to: "/home" },
    { label: t("nav.search"), to: "/search" },
  ];
  if (isLoggedIn) {
    return [
      ...baseRoutes,
      { label: t("nav.savedCircle"), to: "/saved" },
      { label: t("nav.bookings"), to: "/bookings" },
      { label: t("nav.messages"), to: "/messages" },
    ];
  }
  return [
    ...baseRoutes,
    { label: t("nav.savedCircle"), to: "/login", external: true },
    { label: t("nav.bookings"), to: "/login", external: true },
    { label: t("nav.messages"), to: "/login", external: true },
  ];
}

const POPULAR_LOCALITIES = [
  "Sriperumbudur", "Indiranagar", "Koramangala", "HSR Layout",
  "Whitefield", "Coimbatore", "Adyar", "Velachery", "T. Nagar",
  "Anna Nagar", "Mylapore", "Guindy",
];

export default function SiteHeader({
  disableBrandNavigation = false,
}: { disableBrandNavigation?: boolean }) {
  const skipLinkRef = useRef<HTMLAnchorElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { role, isLoggedIn } = useViewer();
  const { openCall } = useVoiceAssistant();
  const { locationName } = useUserLocation();
  const { t } = useLanguage();
  const nav = useRoleNav(role, isLoggedIn);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [customLocationInput, setCustomLocationInput] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleGps = async () => {
    if (!navigator.geolocation) return;
    setGpsLoading(true);
    try {
      const details = await detectGpsLocation(true);
      const detected = details?.locality || details?.city || details?.formatted;
      if (detected) {
        setStandardLocation(detected);
        setShowLocationModal(false);
      }
    } finally {
      setGpsLoading(false);
    }
  };

  const applyLocation = (value: string) => {
    const trimmed = value.trim();
    if (trimmed) {
      setStandardLocation(trimmed);
    }
    setShowLocationModal(false);
  };

  const isActive = (item: NavItem) => {
    if (item.to === "/home") {
      return location.pathname === "/home" || location.pathname === "/";
    }
    if (item.to === "/saved") {
      return location.pathname === "/saved" || location.pathname === "/my-circle" || location.pathname === "/recently-viewed";
    }
    return location.pathname.startsWith(item.to);
  };

  const currentLocation = locationName || t("hero.selectArea");

  return (
    <>
      <a
        ref={skipLinkRef}
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[#C94A25] focus:px-4 focus:py-2 focus:text-white focus:font-semibold"
      >
        Skip to main content
      </a>
      <header className="sticky top-[10px] z-40 mx-auto mt-[10px] w-[calc(100%-24px)] max-w-[1200px] sm:w-[calc(100%-48px)] xl:w-[calc(100%-64px)]">
        <div
          className={cn(
            "site-header-island grid h-16 grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[20px] border border-[#DDD6C8] bg-[#FFFFFF] px-4 shadow-[0_10px_28px_-18px_rgba(23,20,15,0.45)] dark:border-[#3A342C] dark:bg-[#1F1B16] sm:gap-4 sm:px-5",
            scrolled && "is-scrolled",
          )}
        >
          {/* Brand + location */}
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex shrink-0 items-center gap-3">
              {disableBrandNavigation ? (
                <div aria-label="Builderco"><BrandLogo className="h-8 w-auto" /></div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate(roleHomePath(role))}
                  aria-label="Builderco home"
                  className="group flex items-center rounded-lg text-left"
                >
                  <BrandLogo className="h-8 w-auto transition-transform group-hover:scale-[1.02]" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setCustomLocationInput(locationName);
                setShowLocationModal(true);
              }}
              aria-label={t("hero.selectArea")}
              className="hidden min-w-0 items-center gap-1.5 rounded-lg border border-[#D9D0C3] bg-white/70 px-2.5 py-1.5 text-[13px] font-semibold text-[#17140F] transition hover:border-[#C94A25]/50 hover:bg-white md:inline-flex dark:border-white/10 dark:bg-white/[0.03] dark:text-[#F7F3EA] dark:hover:bg-white/[0.06]"
            >
              <MapPin size={14} className="shrink-0 text-[#C94A25]" />
              <span className="max-w-[132px] truncate">{currentLocation}</span>
              <ChevronDown
                size={13}
                className={cn(
                  "shrink-0 text-[#5E574C] transition-transform duration-200 dark:text-[#B8B3AB]",
                  showLocationModal && "rotate-180",
                )}
              />
            </button>
          </div>

          {/* Navigation */}
          <nav aria-label="Primary navigation" className="hidden items-center justify-center gap-0.5 lg:flex">
            {nav.map((item) => {
              const active = isActive(item);
              if (item.external) {
                return (
                  <button
                    key={item.label}
                    onClick={() => navigate("/login", { state: { from: item.to.replace("/login", "") } })}
                    className={cn("btn-nav", active ? "btn-nav-active" : "btn-nav-locked")}
                  >
                    {item.label}
                  </button>
                );
              }
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={cn("btn-nav", active ? "btn-nav-active" : "btn-nav-inactive")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex shrink-0 items-center justify-end gap-2">
            <LanguageSelector variant="topbar" />
            <button
              type="button"
              onClick={() => openCall(true)}
              aria-label="Voice call"
              title="Voice call"
              className="btn-icon btn-icon-primary"
            >
              <Mic size={15} />
            </button>
            <div>
              <MobileMenu />
            </div>
          </div>
        </div>
      </header>

      {/* Location Modal */}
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
            <Satellite size={14} className={cn("mr-2", gpsLoading && "animate-spin")} />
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
          hasLocation={!!locationName}
          applyText={t("area.apply")}
          resetText={t("area.reset")}
        />
      </LocationModal>
    </>
  );
}