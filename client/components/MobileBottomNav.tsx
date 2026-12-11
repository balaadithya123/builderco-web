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

const isActivePath = (pathname: string, path: string) =>
  path === "/home"
    ? pathname === "/home" || pathname === "/" || pathname === "/app"
    : pathname === path;

/**
 * Customer mobile bottom nav (spec §4). Mirrors the Android floating island:
 * Home · Search · Bookings · Messages · More. Saved Circle lives inside More.
 * Shown below the 1024px desktop breakpoint, with safe-area padding.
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

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="mobile-bottom-nav fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-lg items-stretch rounded-[26px] border-2 border-[#D9D0C3] bg-[#FBF8F1]/95 px-1.5 pt-1 shadow-[0_12px_35px_rgba(23,20,15,0.18)] backdrop-blur-xl dark:border-[#3a3630] dark:bg-[#1a1815]/95 lg:hidden"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = tab.to === "/home"
          ? pathname === "/home" || pathname === "/" || pathname === "/app"
          : pathname === tab.to;
        return (
          <Link
            key={tab.key}
            to={tab.to}
            aria-label={tab.label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-1 text-[10px] font-semibold transition-colors",
              active
                ? "text-[#B23D1A] dark:text-[#F08A68]"
                : "text-[#5E574C] hover:text-[#17140F] dark:text-[#B8B3AB] dark:hover:text-[#F7F3EA]",
            )}
          >
            <span
              className={cn(
                "flex h-7 w-10 items-center justify-center rounded-full",
                active && "bg-[#F2DED4] dark:bg-[#3A241C]",
              )}
            >
              <Icon size={19} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
              {tab.key === "messages" && messageCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C94A25] px-1 text-[9px] font-bold text-white">
                  {messageCount > 9 ? "9+" : messageCount}
                </span>
              )}
            </span>
            <span>{tab.label}</span>
            {active && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 h-0.5 w-5 rounded-full bg-[#C94A25]"
              />
            )}
          </Link>
        );
      })}

      <button
        type="button"
        aria-label={t("nav.more")}
        onClick={() => window.dispatchEvent(new Event("builderco:open-menu"))}
        className="relative flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-1 text-[10px] font-semibold text-[#5E574C] transition-colors hover:text-[#17140F] dark:text-[#B8B3AB] dark:hover:text-[#F7F3EA]"
      >
        <span className="flex h-7 w-10 items-center justify-center rounded-full">
          <MoreHorizontal size={19} strokeWidth={2} aria-hidden="true" />
        </span>
        <span>{t("nav.more")}</span>
      </button>
    </nav>
  );
}