import { Link, useLocation } from "react-router-dom";
import {
  Home,
  Search,
  Heart,
  UserRound,
  LayoutDashboard,
  MessageSquare,
  Building2,
  Users,
  FolderOpen,
  Package,
  CreditCard,
  Briefcase,
  Clock,
} from "lucide-react";
import { useViewer, type ViewerRole } from "@/lib/role";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Tab = {
  label: string;
  to: string;
  icon: any;
  match?: string[];
};

export function useRoleTabs(role: ViewerRole): Tab[] {
  const { t } = useLanguage();
  if (role === "worker") {
    return [
      { label: t("nav.dashboard"), to: "/worker-dashboard", icon: LayoutDashboard },
      { label: t("nav.leads"), to: "/leads", icon: Briefcase },
      { label: t("nav.passbook"), to: "/worker-passbook", icon: CreditCard },
      { label: t("nav.account"), to: "/profile", icon: UserRound },
    ];
  }
  if (role === "agency") {
    return [
      { label: t("nav.dashboard"), to: "/agency", icon: LayoutDashboard },
      { label: t("nav.team"), to: "/agency/team", icon: Users },
      { label: t("nav.projects"), to: "/agency/projects", icon: FolderOpen },
      { label: t("nav.account"), to: "/agency/account", icon: UserRound },
    ];
  }
  if (role === "supplier") {
    return [
      { label: t("nav.dashboard"), to: "/supplier", icon: LayoutDashboard },
      { label: t("nav.catalogue"), to: "/supplier/catalogue", icon: Package },
      { label: t("nav.quotes"), to: "/supplier/quotes", icon: CreditCard },
      { label: t("nav.profile"), to: "/supplier/profile", icon: UserRound },
    ];
  }
  return [
    { label: t("nav.home"), to: "/home", icon: Home },
    { label: t("nav.search"), to: "/search", icon: Search },
    { label: t("nav.savedCircle"), to: "/saved", icon: Heart },
    { label: t("nav.messages"), to: "/messages", icon: MessageSquare },
  ];
}

function TabButton({
  tab,
  active,
}: {
  tab: Tab;
  active: boolean;
}) {
  const Icon = tab.icon;
  return (
    <Link
      to={tab.to}
      aria-label={tab.label}
      className={cn(
        "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[10px] font-semibold transition",
        active
          ? "text-[#C94A25]"
          : "text-[#5E574C] dark:text-[#A79E91]",
      )}
    >
      <span
        className={cn(
          "relative flex h-7 w-9 items-center justify-center rounded-full",
          active ? "bg-[#F2DED4] dark:bg-[#3A241C]" : "",
        )}
      >
        <Icon size={18} strokeWidth={active ? 2.4 : 2} />
      </span>
      <span>{tab.label}</span>
      {active && (
        <span className="absolute bottom-0 h-0.5 w-5 rounded-full bg-[#C94A25]" />
      )}
    </Link>
  );
}

export default function SiteFooter() {
  const location = useLocation();
  const { role } = useViewer();
  const tabs = useRoleTabs(role);

  const hiddenPaths = [
    "/login",
    "/join",
    "/register",
    "/register-agency",
    "/register-supplier",
    "/voice",
    "/voice-onboarding",
  ];
  if (
    hiddenPaths.includes(location.pathname) ||
    location.pathname.startsWith("/register")
  ) {
    return null;
  }

  const isActive = (tab: Tab) => {
    if (tab.to === "/home") {
      return (
        location.pathname === "/home" ||
        location.pathname === "/app" ||
        location.pathname === "/explore" ||
        location.pathname === "/"
      );
    }
    if (tab.to === "/saved") {
      return (
        location.pathname === "/saved" ||
        location.pathname === "/my-circle" ||
        location.pathname === "/recently-viewed"
      );
    }
    if (tab.match) {
      return tab.match.some((m) => location.pathname.startsWith(m));
    }
    return location.pathname.startsWith(tab.to);
  };

  return (
    <nav
      aria-label={`${role} bottom navigation`}
      className="md:hidden fixed bottom-3 left-3 right-3 z-40 mx-auto flex max-w-lg items-center justify-around rounded-[26px] border border-[#D9D0C3] dark:border-white/10 bg-white/95 dark:bg-[#181714]/95 px-2 py-2 shadow-xl backdrop-blur-xl"
    >
      {tabs.map((tab) => (
        <TabButton key={tab.label} tab={tab} active={isActive(tab)} />
      ))}
    </nav>
  );
}
