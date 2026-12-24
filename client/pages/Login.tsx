import { FormEvent, useState } from "react";
import {
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  HardHat,
  Building2,
  Package,
  UserRound,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { supabase } from "@/lib/supabase";
import { setPreviewRoleOverride, type ViewerRole } from "@/lib/role";

const REMEMBER_KEY = "localworker.rememberMe";
const EMAIL_KEY = "localworker.rememberedEmail";

/** Used only by the design-preview buttons at the bottom of the card. */
const previewRoles: {
  role: ViewerRole;
  label: string;
  icon: typeof UserRound;
  home: string;
}[] = [
  { role: "customer", label: "Customer", icon: UserRound, home: "/home" },
  { role: "worker", label: "Worker", icon: HardHat, home: "/worker-dashboard" },
  { role: "agency", label: "Agency", icon: Building2, home: "/agency" },
  { role: "supplier", label: "Supplier", icon: Package, home: "/supplier" },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const remembered =
    typeof window !== "undefined" && localStorage.getItem(REMEMBER_KEY) === "true";
  const [email, setEmail] = useState(
    remembered ? (localStorage.getItem(EMAIL_KEY) ?? "") : "",
  );
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(remembered);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogleLogin = async () => {
    setError("");
    setGoogleLoading(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (oauthError) {
      setGoogleLoading(false);
      setError(oauthError.message || "Unable to continue with Google. Please try again.");
    }
  };

  const fromState = (location.state as any)?.from;
  const fromParam = new URLSearchParams(location.search).get("from");
  const fromStorage =
    typeof window !== "undefined"
      ? sessionStorage.getItem("lw_auth_origin")
      : null;
  const isFromLanding =
    fromState === "landing" ||
    fromParam === "landing" ||
    (!fromState && !fromParam && fromStorage === "landing");

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    if (!supabase) {
      setError(
        "Login is not configured yet. Please check the Supabase environment variables.",
      );
      return;
    }
    setLoading(true);
    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (loginError) {
      setError(
        loginError.message.includes("Invalid login credentials")
          ? "Incorrect email or password."
          : loginError.message,
      );
      return;
    }
    if (rememberMe) {
      localStorage.setItem(REMEMBER_KEY, "true");
      localStorage.setItem(EMAIL_KEY, email.trim());
    } else {
      localStorage.removeItem(REMEMBER_KEY);
      localStorage.removeItem(EMAIL_KEY);
    }
    // The workspace is decided by the account itself — never by a UI toggle.
    const role = data.user?.user_metadata?.role;
    const next = new URLSearchParams(location.search).get("next");
    if (next && /^\/job\/[a-f0-9]{32}$/.test(next)) {
      navigate(next, { replace: true });
      return;
    }
    navigate(
      role === "worker"
        ? "/worker-dashboard"
        : role === "agency"
          ? "/agency"
          : role === "supplier"
            ? "/supplier"
            : "/home",
      { replace: true },
    );
  };

  const previewRole = (role: ViewerRole) => {
    setPreviewRoleOverride(role);
    const option = previewRoles.find((item) => item.role === role)!;
    navigate(option.home, { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F2EEE5] text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      <header className="border-b border-[#D9D0C3] bg-[#FBF8F1]/90 backdrop-blur-xl dark:border-white/10 dark:bg-[#11100D]/90">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">
          <button
            type="button"
            onClick={() => navigate(isFromLanding ? "/" : "/home")}
            aria-label="Builderco home"
          >
            <BrandLogo className="h-8 w-auto" />
          </button>
          <button
            type="button"
            onClick={() => navigate(isFromLanding ? "/" : "/home")}
            className="btn-ghost"
          >
            <ArrowLeft size={15} /> Back
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-20 lg:py-20">
        <section className="hidden lg:block">
          <span className="eyebrow text-[#C94A25]">One account. Every worksite.</span>
          <h1 className="mt-5 font-display text-6xl leading-[0.95] tracking-[-0.035em]">
            Welcome back to the <em className="text-[#C94A25]">site office.</em>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-[#5E574C] dark:text-[#A79E91]">
            One login for every role — whether you are hiring, working, managing a
            crew, or supplying the job. We open the right workspace for your account.
          </p>
          <div className="mt-10 grid max-w-md grid-cols-2 gap-3">
            {[
              "Verified local network",
              "Direct contact, no commission",
              "Work history & fair rates",
              "Materials & supplier quotes",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 text-xs font-medium text-[#5E574C] dark:text-[#A79E91]"
              >
                <ShieldCheck size={15} className="text-[#485A43]" />
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="site-card overflow-hidden">
          <div className="border-b border-[#D9D0C3] bg-[#FBF8F1] p-6 dark:border-white/10 dark:bg-[#181714] sm:p-8">
            <span className="eyebrow text-[#C94A25]">Account access</span>
            <h2 className="mt-2 font-display text-4xl">Sign in to Builderco</h2>
            <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
              Use the email and password for your account. Your dashboard opens
              automatically — worker, agency, supplier or customer.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold">Email address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="site-input"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold">Password</span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your account password"
                    className="site-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E574C]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#5E574C] dark:text-[#A79E91]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 accent-[#C94A25]"
                />
                Remember me
              </label>
              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
                >
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="btn-oxide h-12 w-full"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                {loading ? "Signing in..." : "Sign in"}
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={googleLoading}
                className="btn-ghost w-full justify-center py-3 my-4 text-left flex items-center gap-3 disabled:opacity-60"
              >
                {googleLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                <span className="text-[#4285f2]">
                  {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
                </span>
              </button>
            </form>

            <div className="mt-5 text-center text-xs text-[#5E574C] dark:text-[#A79E91]">
              New here?{" "}
              <Link to="/join" className="font-bold text-[#C94A25] hover:underline">
                Create an account
              </Link>
            </div>
          </div>

          <div className="border-t border-dashed border-[#D9D0C3] bg-[#FBF8F1] px-6 py-5 dark:border-white/10 dark:bg-[#181714] sm:px-8">
            <p className="eyebrow mb-3 text-[#5E574C] dark:text-[#A79E91]">
              Design preview · no password needed
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {previewRoles.map(({ role, label, icon: Icon }) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => previewRole(role)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-[#D9D0C3] px-2 py-2 text-[11px] font-semibold transition hover:border-[#C94A25] hover:text-[#C94A25] dark:border-white/10"
                >
                  <Icon size={13} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
