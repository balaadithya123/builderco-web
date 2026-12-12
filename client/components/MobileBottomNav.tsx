import { Link, useLocation } from "react-router-dom";
import {
  Home,
  Search,
  CalendarCheck,
  MessageSquare,
  MoreHorizontal,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Customer mobile bottom nav — matches builderco-home-v2.html `.bn`:
 * dark floating island, oxide active tab, safe-area padding, hidden ≥ lg.
 * Home · Search · Bookings · Messages · More (Saved Circle lives in More).
 */
export default function MobileBottomNav({
  messageCount = 0,
}: {
  messageCount?: number;
}) {
  const { t } = useLanguage();
  const { pathname } = useLocation();

  const tabs = [
    { key: "home", label: t("nav.home"), to: "/home", icon: Home },
    { key: "search", label: t("nav.search"), to: "/search", icon: Search },
    { key: "bookings", label: t("nav.bookings"), to: "/bookings", icon: CalendarCheck },
    { key: "messages", label: t("nav.messages"), to: "/messages", icon: MessageSquare },
  ];

  const isActive = (to: string) =>
    to === "/home"
      ? pathname === "/home" || pathname === "/" || pathname === "/app"
      : pathname === to;

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="mobile-bottom-nav fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-lg items-stretch gap-0.5 rounded-[24px] bg-[#17140F] p-1.5 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.5)] min-[900px]:hidden dark:bg-[#0B0907]"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = isActive(tab.to);
        return (
          <Link
            key={tab.key}
            to={tab.to}
            aria-label={tab.label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] text-[11.5px] font-semibold transition-colors",
              active
                ? "bg-[#C94A25] text-white"
                : "text-[#F2EEE5]/70 hover:bg-white/10 hover:text-[#F2EEE5]",
            )}
          >
            <span className="relative flex items-center justify-center">
              <Icon size={19} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
              {tab.key === "messages" && messageCount > 0 && (
                <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C94A25] px-1 text-[9px] font-bold text-white">
                  {messageCount > 9 ? "9+" : messageCount}
                </span>
              )}
            </span>
            <span className="leading-none">{tab.label}</span>
          </Link>
        );
      })}

      <button
        type="button"
        aria-label={t("nav.more")}
        onClick={() => window.dispatchEvent(new Event("builderco:open-menu"))}
        className="relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] text-[11.5px] font-semibold text-[#F2EEE5]/70 transition-colors hover:bg-white/10 hover:text-[#F2EEE5]"
      >
        <MoreHorizontal size={19} strokeWidth={2} aria-hidden="true" />
        <span className="leading-none">{t("nav.more")}</span>
      </button>
    </nav>
  );
}
