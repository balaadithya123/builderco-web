import React, { Suspense, lazy, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { supabase } from "@/lib/supabase";
import { RouteAppShellSkeleton } from "@/components/PageSkeletons";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { LanguageProvider } from "@/lib/i18n";
import { VoiceAssistantProvider } from "@/lib/voice-assistant-context";
import VoiceAssistantCall from "@/components/VoiceAssistantCall";
import FloatingChatButton from "@/components/FloatingChatButton";
import { registerSW } from "virtual:pwa-register";
import "./global.css";

import { applyTheme, getInitialTheme } from "./lib/theme";

const NotFound = lazy(() => import("./pages/NotFound"));
const SearchResults = lazy(() => import("./pages/SearchResults"));
const WorkerProfile = lazy(() => import("./pages/WorkerProfile"));
const SavedWorkers = lazy(() => import("./pages/SavedWorkers"));
const Register = lazy(() => import("./pages/Register"));
const AgencyRegister = lazy(() => import("./pages/AgencyRegister"));
const AgencyDashboard = lazy(() => import("./pages/AgencyDashboard"));
const AgencyProfileEdit = lazy(() => import("./pages/AgencyProfileEdit"));
const Login = lazy(() => import("./pages/Login"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const CompleteProfile = lazy(() => import("./pages/CompleteProfile"));
const Profile = lazy(() => import("./pages/Profile"));
const WorkerDashboard = lazy(() => import("./pages/WorkerDashboard"));
const ChatAssistantPage = lazy(() => import("./pages/ChatAssistantPage"));
const VoiceOnboarding = lazy(() => import("./pages/VoiceOnboarding"));
const Index = lazy(() => import("./pages/Index"));
const LandingV2 = lazy(() => import("./pages/LandingV2"));
const Materials = lazy(() => import("./pages/Materials"));
const SupplierRegister = lazy(() => import("./pages/SupplierRegister"));
const SupplierProfile = lazy(() => import("./pages/SupplierProfile"));
const WorkerPassbook = lazy(() => import("./pages/WorkerPassbook"));
const JobSlip = lazy(() => import("./pages/JobSlip"));
const RateGuide = lazy(() => import("./pages/RateGuide"));
const LeadsPage = lazy(() => import("./pages/LeadsPage"));
const MessagesPage = lazy(() => import("./pages/MessagesPage"));
const BookingsPage = lazy(() => import("./pages/BookingsPage"));
const SupplierDashboard = lazy(() => import("./pages/SupplierDashboard"));
const SupplierCatalogue = lazy(() => import("./pages/SupplierCatalogue"));
const SupplierQuotes = lazy(() => import("./pages/SupplierQuotes"));
const SupplierProfilePage = lazy(() => import("./pages/SupplierProfilePage"));
const AgencyTeam = lazy(() => import("./pages/AgencyTeam"));
const AgencyProjects = lazy(() => import("./pages/AgencyProjects"));
const AgencyAccount = lazy(() => import("./pages/AgencyAccount"));
const AgencyProfile = lazy(() => import("./pages/AgencyProfile"));
const InboxPage = lazy(() => import("./pages/InboxPage"));
const WorkerCallbackRequests = lazy(() => import("./pages/WorkerCallbackRequests"));
const WorkerCommitments = lazy(() => import("./pages/WorkerCommitments"));
const Report = lazy(() => import("./pages/Report"));
const ProfileCompleteness = lazy(() => import("./pages/ProfileCompleteness"));
const RecentlyViewed = lazy(() => import("./pages/RecentlyViewed"));

const queryClient = new QueryClient();

function RouteLoadingFallback() {
  return <RouteAppShellSkeleton />;
}

function RootRoute() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [isAuth, setIsAuth] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      return;
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setIsAuth(true);
        const role = data.session.user.user_metadata?.role;
        if (role === "worker") {
          navigate("/worker-dashboard", { replace: true });
        } else if (role === "agency") {
          navigate("/agency", { replace: true });
        } else if (role === "supplier") {
          navigate("/supplier", { replace: true });
        } else if (role === "customer") {
          navigate("/home", { replace: true });
        } else {
          navigate("/complete-profile", { replace: true });
        }
      } else {
        setChecking(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      if (s?.user) {
        setIsAuth(true);
        const role = s.user.user_metadata?.role;
        if (role === "worker") {
          navigate("/worker-dashboard", { replace: true });
        } else if (role === "agency") {
          navigate("/agency", { replace: true });
        } else if (role === "supplier") {
          navigate("/supplier", { replace: true });
        } else if (role === "customer") {
          navigate("/home", { replace: true });
        } else {
          navigate("/complete-profile", { replace: true });
        }
      } else {
        setIsAuth(false);
        setChecking(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [navigate]);

  if (checking || isAuth) {
    return <RouteLoadingFallback />;
  }

  return <LandingV2 />;
}

/**
 * The landing prototype draws its own full-bleed layout. The app's floating
 * chat and voice-call buttons belong to the product shell and would sit on top
 * of it, so they are hidden on the landing routes only.
 */
function FloatingWidgets() {
  const { pathname } = useLocation();
  if (["/", "/landing", "/overview", "/about"].includes(pathname)) return null;

  return (
    <>
      <FloatingChatButton />
      <VoiceAssistantCall />
    </>
  );
}

function NavigationOriginTracker() {
  const location = useLocation();

  React.useEffect(() => {
    const pathname = location.pathname;
    if (
      pathname === "/" ||
      pathname === "/landing" ||
      pathname === "/overview" ||
      pathname === "/about"
    ) {
      sessionStorage.setItem("lw_auth_origin", "landing");
    } else if (
      pathname !== "/login" &&
      pathname !== "/join" &&
      pathname !== "/register" &&
      pathname !== "/register-agency" &&
      pathname !== "/register-supplier"
    ) {
      sessionStorage.setItem("lw_auth_origin", "main");
    }
  }, [location.pathname]);

  return null;
}

export default function App() {
  // The pre-React boot skeleton lives inside #root in index.html. React replaces
  // it on first render; this removes it defensively once the app has mounted.
  React.useEffect(() => {
    document.getElementById("boot-skeleton")?.remove();
  }, []);

  React.useEffect(() => {
    const initial = getInitialTheme();
    applyTheme(initial);
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    try {
      registerSW({
        immediate: true,
        onRegisterError(error) {
          console.warn("[PWA] Service worker registration error:", error);
        },
      });
    } catch (err) {
      console.warn("[PWA] Service worker setup skipped:", err);
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <VoiceAssistantProvider>
              <NavigationOriginTracker />
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                  {/* Public / Landing Routes */}
                  <Route path="/" element={<RootRoute />} />
                  <Route path="/landing" element={<LandingV2 />} />
                  <Route path="/overview" element={<LandingV2 />} />
                  <Route path="/about" element={<LandingV2 />} />
                  <Route path="/voice-onboarding" element={<VoiceOnboarding />} />
                  <Route path="/voice" element={<VoiceOnboarding />} />

                  {/* Auth Routes */}
                  <Route path="/login" element={<Login />} />
                  <Route path="/join" element={<Register />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/register-agency" element={<AgencyRegister />} />
                  <Route path="/register-supplier" element={<SupplierRegister />} />

                  {/* Google OAuth Callback */}
                  <Route path="/auth/callback" element={<AuthCallback />} />
                  <Route path="/complete-profile" element={<CompleteProfile />} />

                  {/* Customer Routes */}
                  <Route path="/home" element={<Index />} />
                  <Route path="/app" element={<Index />} />
                  <Route path="/explore" element={<Index />} />
                  <Route path="/search" element={<SearchResults />} />
                  <Route path="/worker" element={<WorkerProfile />} />
                  <Route path="/worker/:id" element={<WorkerProfile />} />
                  <Route path="/assistant" element={<ChatAssistantPage />} />
                  <Route path="/chat" element={<ChatAssistantPage />} />
                  <Route path="/saved" element={<SavedWorkers />} />
                  <Route path="/my-circle" element={<SavedWorkers />} />
                  <Route path="/recently-viewed" element={<RecentlyViewed />} />
                  <Route path="/bookings" element={<BookingsPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route path="/inbox" element={<InboxPage />} />
                  <Route path="/rate-guide" element={<RateGuide />} />
                  <Route path="/materials" element={<Materials />} />
                  <Route path="/materials/:id" element={<SupplierProfile />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/profile-completeness" element={<ProfileCompleteness />} />
                  <Route path="/report" element={<Report />} />

                  {/* Worker Routes */}
                  <Route path="/worker-dashboard" element={<WorkerDashboard />} />
                  <Route path="/worker-passbook" element={<WorkerPassbook />} />
                  <Route path="/leads" element={<LeadsPage />} />
                  <Route path="/callback-requests" element={<WorkerCallbackRequests />} />
                  <Route path="/worker-commitments" element={<WorkerCommitments />} />

                  {/* Agency Routes */}
                  <Route path="/agency" element={<AgencyDashboard />} />
                  <Route path="/agency/team" element={<AgencyTeam />} />
                  <Route path="/agency/projects" element={<AgencyProjects />} />
                  <Route path="/agency/account" element={<AgencyAccount />} />
                  <Route path="/agency/profile" element={<AgencyProfile />} />
                  <Route path="/agency/profile/edit" element={<AgencyProfileEdit />} />
                  <Route path="/agency/dashboard" element={<Navigate to="/agency" replace />} />
                  <Route path="/agency/edit" element={<Navigate to="/agency/profile/edit" replace />} />
                  <Route path="/agency/register" element={<Navigate to="/register-agency" replace />} />

                  {/* Supplier Routes */}
                  <Route path="/supplier" element={<SupplierDashboard />} />
                  <Route path="/supplier/catalogue" element={<SupplierCatalogue />} />
                  <Route path="/supplier/quotes" element={<SupplierQuotes />} />
                  <Route path="/supplier/profile" element={<SupplierProfilePage />} />
                  <Route path="/supplier/register" element={<Navigate to="/register-supplier" replace />} />
                  <Route path="/supplier-dashboard" element={<Navigate to="/supplier" replace />} />

                  {/* Shared / Utility */}
                  <Route path="/job/:token" element={<JobSlip />} />

                  {/* Admin / Hidden Ops (no product navigation) */}
                  <Route path="/admin/analytics" element={<AdminDashboard />} />
                  <Route path="/admin/suppliers" element={<AdminSuppliers />} />
                  <Route path="/admin/portfolio" element={<PortfolioModeration />} />
                  <Route path="/portfolio-screen" element={<PortfolioModeration />} />
                  <Route path="/portfolio-screening" element={<PortfolioModeration />} />
                  <Route path="/portfolio-moderation" element={<PortfolioModeration />} />

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
              <OfflineIndicator />
              <FloatingWidgets />
            </VoiceAssistantProvider>
          </BrowserRouter>
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminSuppliers = lazy(() => import("./pages/AdminSuppliers"));
const PortfolioModeration = lazy(() => import("./pages/PortfolioModeration"));

const rootElement = document.getElementById("root");
if (rootElement) {
  const globalWithRoot = window as unknown as {
    __reactRoot?: ReturnType<typeof createRoot>;
  };
  if (!globalWithRoot.__reactRoot) {
    globalWithRoot.__reactRoot = createRoot(rootElement);
  }
  globalWithRoot.__reactRoot.render(<App />);
}