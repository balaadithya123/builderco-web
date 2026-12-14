import {
  X,
  UserRound,
  LogOut,
  Search,
  Bell,
  Heart,
  ShieldCheck,
  Building2,
  Package,
  IndianRupee,
  Menu,
  PhoneCall,
  BriefcaseBusiness,
  Users,
  FolderOpen,
  CreditCard,
  LayoutDashboard,
  Lock,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getSavedWorkerIds } from "@/lib/favorites";
import { getStoredDueBadgeCount, getLiveDueBadgeCount } from "@/lib/home-items";
import ThemeToggle from "@/components/ThemeToggle";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import { LanguageSelector } from "@/components/LanguageSelector";
import { useLanguage } from "@/lib/i18n";
import { useVoiceAssistant } from "@/lib/voice-assistant-context";
import { useViewer, type ViewerRole, setPreviewRoleOverride } from "@/lib/role";
import { cn } from "@/lib/utils";

const roleIcons: Record<ViewerRole, any> = {
  customer: UserRound,
  worker: BriefcaseBusiness,
  agency: Building2,
  supplier: Package,
};

export default function MobileMenu() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { openCall } = useVoiceAssistant();
  const { role, session, isPreview, isLoggedIn } = useViewer();
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [dueRemindersCount, setDueRemindersCount] = useState(0);

  // Session is managed by useViewer hook, no need to duplicate
  useEffect(() => {
    // The session is already handled by useViewer
  }, []);

  useEffect(() => {
    const refresh = () => {
      setSavedCount(getSavedWorkerIds().length);
      setDueRemindersCount(getStoredDueBadgeCount(session?.user?.id));
      void getLiveDueBadgeCount(session?.user?.id).then((cnt) => {
        setDueRemindersCount(cnt);
      });
    };
    refresh();
    window.addEventListener("saved-workers-changed", refresh);
    window.addEventListener("home-items-changed", refresh);
    return () => {
      window.removeEventListener("saved-workers-changed", refresh);
      window.removeEventListener("home-items-changed", refresh);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    let active = true;
    setUnread(0);
    if (!session || session.user?.user_metadata?.role === "worker") return;
    void fetch("/api/notifications", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((result) => {
        if (active && result) {
          setUnread(
            (result.notifications || []).filter((n: any) => !n.read_at).length,
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    // The mobile bottom nav's "More" tab opens this menu.
    const openMenu = () => setOpen(true);
    window.addEventListener("builderco:open-menu", openMenu);
    return () => window.removeEventListener("builderco:open-menu", openMenu);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const logout = async () => {
    await supabase?.auth.signOut();
    setOpen(false);
    navigate("/", { replace: true });
  };

  const loggedIn = !!session;
  const displayName = session?.user?.user_metadata?.name || session?.user?.email || "";
  const initialLetter = displayName.trim().charAt(0).toUpperCase();
  const RoleIcon = roleIcons[role];

  const roleMenuItems = () => {
    if (role === "worker") {
      return (
        <>
          <Link
            to="/worker-dashboard"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#17140F] dark:text-[#F7F3EA] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C]"
          >
            <LayoutDashboard size={14} className="text-[#C94A25]" />
            <span>{t("menu.workerPortal")}</span>
          </Link>
          <Link
            to="/leads"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
          >
            <BriefcaseBusiness size={14} className="text-[#485A43] dark:text-[#9FB79A]" />
            <span>{t("nav.leads")}</span>
          </Link>
          <Link
            to="/worker-passbook"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
          >
            <CreditCard size={14} className="text-[#A9844F] dark:text-[#D6B57E]" />
            <span>{t("nav.passbook")}</span>
          </Link>
        </>
      );
    }
    if (role === "agency") {
      return (
        <>
          <Link
            to="/agency"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#17140F] dark:text-[#F7F3EA] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C]"
          >
            <LayoutDashboard size={14} className="text-[#A9844F] dark:text-[#D6B57E]" />
            <span>{t("menu.agencyPortal")}</span>
          </Link>
          <Link
            to="/agency/team"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
          >
            <Users size={14} className="text-[#A9844F] dark:text-[#D6B57E]" />
            <span>{t("nav.team")}</span>
          </Link>
          <Link
            to="/agency/projects"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
          >
            <FolderOpen size={14} className="text-[#A9844F] dark:text-[#D6B57E]" />
            <span>{t("nav.projects")}</span>
          </Link>
        </>
      );
    }
    if (role === "supplier") {
      return (
        <>
          <Link
            to="/supplier"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#17140F] dark:text-[#F7F3EA] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C]"
          >
            <LayoutDashboard size={14} className="text-[#C94A25]" />
            <span>{t("menu.supplierPortal")}</span>
          </Link>
          <Link
            to="/supplier/catalogue"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
          >
            <Package size={14} className="text-[#C94A25]" />
            <span>{t("nav.catalogue")}</span>
          </Link>
          <Link
            to="/supplier/quotes"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
          >
            <CreditCard size={14} className="text-[#C94A25]" />
            <span>{t("nav.quotes")}</span>
          </Link>
        </>
      );
    }
    return null;
  };

  const totalBadge = unread + dueRemindersCount;

  return (
    <div ref={menuRef} className="relative z-50 flex items-center">
      <button
        type="button"
        aria-label={open ? "Close menu" : loggedIn ? "Account menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative flex h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer active:scale-95",
          loggedIn
            ? "border-[#C94A25]/30 bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25] hover:border-[#C94A25]"
            : "border-[#D9D0C3] dark:border-white/10 bg-transparent text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5",
        )}
      >
        {open ? (
          <X size={15} />
        ) : (
          <Menu size={16} />
        )}

        {totalBadge > 0 && !open && (
          <span
            aria-hidden="true"
            className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-[#C94A25] ring-2 ring-[#F2EEE5] dark:ring-[#11100D]"
          />
        )}
      </button>

      {open && (
        <nav
          aria-label="Account and navigation menu"
          className="absolute right-0 top-11 z-[100] w-72 origin-top-right rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-2 shadow-2xl transition animate-in fade-in zoom-in-95 duration-150 text-[#17140F] dark:text-[#F7F3EA]"
        >
          {/* User / Account Header */}
          {loggedIn ? (
            <Link
              to={role === "worker" ? "/worker-dashboard" : role === "agency" ? "/agency" : role === "supplier" ? "/supplier" : "/profile"}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                  {displayName}
                </p>
                <p className="text-[11px] text-[#5E574C] dark:text-[#A79E91]">
                  {role === "worker"
                    ? t("menu.workerAccount")
                    : role === "agency"
                    ? t("menu.agencyAccount")
                    : role === "supplier"
                    ? t("menu.supplierAccount")
                    : t("menu.memberAccount")}
                </p>
              </div>
              <RoleIcon size={14} className="shrink-0 text-[#C94A25]" />
            </Link>
          ) : (
            <div className="px-2.5 py-2">
              <p className="text-xs font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                Builderco
              </p>
              <p className="text-[11px] text-[#5E574C] dark:text-[#A79E91]">
                {t("menu.subtitle")}
              </p>
            </div>
          )}

          {/* Voice Call Quick Launch */}
          <div className="mt-1 px-1 space-y-1.5">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openCall(true);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#C94A25]/30 bg-[#F2DED4] dark:bg-[#3A241C] py-2 text-xs font-bold text-[#C94A25] transition hover:bg-[#C94A25] hover:text-white cursor-pointer"
              >
                <PhoneCall size={13} />
                <span>{t("hero.voiceCta")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/login", { state: { from: "/voice" } });
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#C94A25]/30 bg-[#F2DED4] dark:bg-[#3A241C] py-2 text-xs font-bold text-[#C94A25] cursor-pointer"
              >
                <PhoneCall size={13} />
                <span>{t("hero.voiceCta")}</span>
                <Lock size={12} className="ml-1" />
              </button>
            )}
          </div>

          {/* Role Management Shortcuts */}
          {isLoggedIn && (
            <div className="mt-1.5 border-t border-[#D9D0C3]/70 dark:border-white/10 pt-1.5 space-y-0.5">
              {roleMenuItems()}
              {role !== "worker" && (
                <Link
                  to={role === "agency" ? "/inbox" : role === "supplier" ? "/supplier/quotes" : "/messages"}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-[#17140F] dark:text-[#F7F3EA] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C]"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell size={14} className="text-[#5E574C] dark:text-[#A79E91]" />
                    <span>{role === "supplier" ? t("nav.quotes") : t("menu.inboxReminders")}</span>
                  </span>
                  {totalBadge > 0 && (
                    <span className="text-[11px] font-bold text-[#C94A25] tabular-nums">
                      {totalBadge}
                    </span>
                  )}
                </Link>
              )}
            </div>
          )}

          {/* Directory & Utility Links */}
          <div className="mt-1.5 border-t border-[#D9D0C3]/70 dark:border-white/10 pt-1.5 space-y-0.5">
            <Link
              to="/search?type=workers"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white md:hidden"
            >
              <Search size={14} />
              <span>{t("menu.searchPros")}</span>
            </Link>

            <Link
              to="/materials"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
            >
              <Package size={14} />
              <span>{t("menu.materials")}</span>
            </Link>

            <Link
              to="/rate-guide"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
            >
              <IndianRupee size={14} />
              <span>{t("menu.rateGuide")}</span>
            </Link>

            {isLoggedIn ? (
              <Link
                to="/saved"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] hover:text-[#17140F] dark:hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Heart size={14} />
                  <span>{t("menu.savedCircle")}</span>
                </span>
                {savedCount > 0 && (
                  <span className="text-[11px] font-semibold text-[#7A7265] dark:text-[#8A8175] tabular-nums">
                    {savedCount}
                  </span>
                )}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => { setOpen(false); navigate("/login", { state: { from: "/saved" } }); }}
                className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-[#C94A25] hover:bg-[#F2DED4] dark:hover:bg-[#3A241C] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Heart size={14} />
                  <span>{t("menu.savedCircle")}</span>
                </span>
                <Lock size={12} className="text-[#C94A25]" />
              </button>
            )}
          </div>

          {/* 6-Language Switcher */}
          <div className="mt-1.5 border-t border-[#D9D0C3]/70 dark:border-white/10 pt-1">
            <LanguageSelector variant="menu" />
          </div>

          {/* Install & Appearance */}
          <div className="mt-1 border-t border-[#D9D0C3]/70 dark:border-white/10 pt-1.5 space-y-1">
            <PWAInstallButton variant="menu-item" onAction={() => setOpen(false)} />
            <ThemeToggle variant="dropdown-item" />
          </div>

          {/* Dev Preview Role Switcher */}
          {isPreview && (
            <div className="mt-1.5 border-t border-[#D9D0C3]/70 dark:border-white/10 pt-1.5 space-y-0.5">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold text-[#C94A25] uppercase tracking-wider">
                Preview Role
              </div>
              {(["customer", "worker", "agency", "supplier"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setPreviewRoleOverride(r);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C]",
                    role === r
                      ? "text-[#C94A25] font-semibold"
                      : "text-[#5E574C] dark:text-[#A79E91]",
                  )}
                >
                  <span className="capitalize">{r}</span>
                  {role === r && <span className="text-[#C94A25]">✓</span>}
                </button>
              ))}
            </div>
          )}

          {/* Auth Footer */}
          {loggedIn ? (
            <div className="mt-1.5 border-t border-[#D9D0C3]/70 dark:border-white/10 pt-1.5 flex items-center justify-between px-2.5 py-1.5">
              <Link
                to="/profile"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-[#5E574C] dark:text-[#A79E91] transition hover:text-[#17140F] dark:hover:text-white"
              >
                {t("menu.accountSettings")}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 transition hover:opacity-80 cursor-pointer"
              >
                <LogOut size={13} />
                <span>{t("menu.logout")}</span>
              </button>
            </div>
          ) : (
            <div className="mt-1.5 border-t border-[#D9D0C3]/70 dark:border-white/10 pt-2 px-1 pb-1 space-y-2">
              <Link
                to="/login"
                state={{ from: "main" }}
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-2 w-full rounded-full bg-[#17140F] text-white dark:bg-white dark:text-[#17140F] py-2 text-xs font-semibold transition hover:opacity-90"
              >
                <span>{t("nav.signIn")}</span>
              </Link>
              <div className="flex items-center justify-center gap-3 text-[11px] font-medium text-[#5E574C] dark:text-[#A79E91]">
                <Link
                  to="/join"
                  onClick={() => setOpen(false)}
                  className="hover:text-[#C94A25] transition"
                >
                  {t("menu.joinWorker")}
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  to="/register-agency"
                  onClick={() => setOpen(false)}
                  className="hover:text-[#C94A25] transition"
                >
                  {t("menu.joinAgency")}
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  to="/register-supplier"
                  onClick={() => setOpen(false)}
                  className="hover:text-[#C94A25] transition"
                >
                  {t("menu.joinSupplier")}
                </Link>
              </div>
            </div>
          )}
        </nav>
      )}
    </div>
  );
}


