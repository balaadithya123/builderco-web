import { ArrowLeft } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { type ReactNode, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface PageShellProps {
  children: ReactNode;
  backTo?: string;
  backLabel?: string;
  headerTitle?: ReactNode;
  headerRight?: ReactNode;
  onBack?: () => void;
  hideBack?: boolean;
  hideHome?: boolean;
  /** Landing-origin flows render without the app chrome. */
  hideHeader?: boolean;
  hideFooter?: boolean;
  disableBrandNavigation?: boolean;
  containerWidth?: "sm" | "md" | "lg" | "xl" | "full";
  contentPadding?: string;
  className?: string;
}

const maxWidthMap = {
  sm: "max-w-xl",
  md: "max-w-3xl",
  lg: "max-w-6xl",
  xl: "max-w-[1200px]",
  full: "max-w-full",
};

export default function PageShell({
  children,
  backTo,
  backLabel = "Back",
  headerTitle,
  headerRight,
  onBack,
  hideBack = false,
  hideHome = false,
  hideHeader = false,
  hideFooter = false,
  disableBrandNavigation = false,
  containerWidth = "xl",
  contentPadding,
  className = "",
}: PageShellProps) {
  const navigate = useNavigate();
  const [session, setSession] = useState<any>(null);

  // Keep session for back navigation logic
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) =>
      setSession(s),
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  const loggedIn = !!session;
  const userRole = session?.user?.user_metadata?.role;
  const isWorker = userRole === "worker";
  const isAgency = userRole === "agency";

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (
      window.history.state &&
      typeof window.history.state.idx === "number" &&
      window.history.state.idx > 0
    ) {
      navigate(-1);
    } else if (backTo) {
      if (backTo === "/" && loggedIn) {
        navigate(isWorker ? "/worker-dashboard" : isAgency ? "/agency" : "/home");
      } else {
        navigate(backTo);
      }
    } else {
      navigate(-1);
    }
  };

  const noHome = hideHome || disableBrandNavigation;
  const maxWidthClass = maxWidthMap[containerWidth] || maxWidthMap.lg;
  const paddingClass =
    contentPadding !== undefined
      ? contentPadding
      : "px-4 py-6 sm:px-6 sm:py-8 lg:px-8";

  return (
    <div className="min-h-[100svh] bg-[#F2EEE5] dark:bg-[#11100D] text-[#17140F] dark:text-[#F7F3EA] flex flex-col selection:bg-[#C94A25]/20">
      {!hideHeader && <SiteHeader disableBrandNavigation={noHome} />}

      {/* Main Content Area */}
      <main id="main-content" className={`flex-1 ${paddingClass} pb-28 lg:pb-0`}>
        <div className={`mx-auto ${maxWidthClass} ${className}`}>
          {!hideBack && (
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] px-3.5 py-1.5 text-xs font-semibold text-[#17140F] dark:text-[#F7F3EA] transition-all hover:border-[#C94A25]/50 cursor-pointer active:scale-95"
                >
                  <ArrowLeft size={14} />
                  <span>{backLabel}</span>
                </button>
                {headerTitle && (
                  <h1 className="text-base sm:text-lg font-bold text-[#17140F] dark:text-[#F7F3EA] tracking-tight truncate">
                    {headerTitle}
                  </h1>
                )}
              </div>
              {headerRight && <div className="shrink-0">{headerRight}</div>}
            </div>
          )}

          {children}
        </div>
      </main>

      {!hideFooter && <SiteFooter />}
    </div>
  );
}
