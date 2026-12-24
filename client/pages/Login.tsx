import { FormEvent, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "framer-motion";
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
  Mail,
  Lock,
  AlertCircle,
  Check,
} from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import GoogleAuthButton from "@/components/GoogleAuthButton";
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

const highlights = [
  "Verified local network",
  "Direct contact, no commission",
  "Work history & fair rates",
  "Materials & supplier quotes",
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const remembered =
    typeof window !== "undefined" && localStorage.getItem(REMEMBER_KEY) === "true";
  const [email, setEmail] = useState(
    remembered ? (localStorage.getItem(EMAIL_KEY) ?? "") : "",
  );
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(remembered);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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

  const parent: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.08,
        delayChildren: reduceMotion ? 0 : 0.04,
      },
    },
  };
  const rise: Variants = reduceMotion
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 24 },
        show: {
          opacity: 1,
          y: 0,
          transition: { type: "spring", stiffness: 135, damping: 19 },
        },
      };
  const fieldRise: Variants = reduceMotion
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 12 },
        show: {
          opacity: 1,
          y: 0,
          transition: { type: "spring", stiffness: 180, damping: 20 },
        },
      };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F2EEE5] text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      {/* Ambient blueprint background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-80"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(201,74,37,0.13) 1px, transparent 1px), linear-gradient(to bottom, rgba(201,74,37,0.13) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage:
              "radial-gradient(ellipse 75% 68% at 50% 42%, black 12%, transparent 78%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 75% 68% at 50% 42%, black 12%, transparent 78%)",
          }}
        />
        <motion.div
          className="absolute -left-28 top-10 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(201,74,37,0.2),transparent_65%)] blur-2xl dark:bg-[radial-gradient(circle,rgba(229,106,69,0.18),transparent_65%)]"
          animate={
            reduceMotion
              ? undefined
              : {
                  x: [0, 44, -18, 0],
                  y: [0, -30, 22, 0],
                  scale: [1, 1.12, 0.96, 1],
                }
          }
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -right-24 bottom-0 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(63,107,87,0.17),transparent_65%)] blur-2xl dark:bg-[radial-gradient(circle,rgba(110,155,130,0.14),transparent_65%)]"
          animate={
            reduceMotion
              ? undefined
              : {
                  x: [0, -36, 26, 0],
                  y: [0, 28, -24, 0],
                  scale: [1, 0.94, 1.1, 1],
                }
          }
          transition={{ duration: 21, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <header className="relative z-10 border-b border-[#D9D0C3]/80 bg-[#FBF8F1]/70 backdrop-blur-xl dark:border-white/10 dark:bg-[#11100D]/70">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8"
        >
          <motion.button
            type="button"
            onClick={() => navigate(isFromLanding ? "/" : "/home")}
            aria-label="Builderco home"
            whileHover={reduceMotion ? undefined : { scale: 1.03 }}
            whileTap={reduceMotion ? undefined : { scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
          >
            <BrandLogo className="h-8 w-auto" />
          </motion.button>
          <motion.button
            type="button"
            onClick={() => navigate(isFromLanding ? "/" : "/home")}
            className="btn-ghost group"
            whileHover={reduceMotion ? undefined : { x: -3 }}
            whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
          >
            <ArrowLeft
              size={15}
              className="transition-transform duration-300 group-hover:-translate-x-0.5"
            />{" "}
            Back
          </motion.button>
        </motion.div>
      </header>

      <motion.main
        variants={parent}
        initial="hidden"
        animate="show"
        className="relative z-10 mx-auto grid max-w-7xl gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-20 lg:py-20"
      >
        <section className="hidden lg:block">
          <motion.div
            variants={rise}
            className="inline-flex items-center gap-2 rounded-full border border-[#C94A25]/25 bg-[#F2DED4]/70 px-3.5 py-1.5 font-data text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C94A25] backdrop-blur-sm dark:bg-[#3A241C]/70"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C94A25] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C94A25]" />
            </span>
            One account. Every worksite.
          </motion.div>

          <motion.h1
            variants={rise}
            className="mt-6 font-display text-6xl leading-[0.95] tracking-[-0.035em]"
          >
            Welcome back to the{" "}
            <em className="relative inline-block not-italic text-[#C94A25]">
              site office.
              <motion.span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-1.5 w-full origin-left rounded-full bg-gradient-to-r from-[#C94A25] via-[#E07A45] to-transparent"
                initial={reduceMotion ? undefined : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.55, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              />
            </em>
          </motion.h1>

          <motion.p
            variants={rise}
            className="mt-7 max-w-md text-base leading-7 text-[#5E574C] dark:text-[#A79E91]"
          >
            One login for every role — whether you are hiring, working, managing a
            crew, or supplying the job. We open the right workspace for your account.
          </motion.p>

          <div className="mt-10 grid max-w-lg grid-cols-2 gap-3">
            {highlights.map((item) => (
              <motion.div
                key={item}
                variants={rise}
                whileHover={reduceMotion ? undefined : { x: 4, scale: 1.02 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                className="group flex items-center gap-2.5 rounded-2xl border border-[#D9D0C3]/80 bg-[#FBF8F1]/70 px-3 py-2.5 text-xs font-semibold text-[#5E574C] shadow-[0_12px_28px_-24px_rgba(23,20,15,0.55)] backdrop-blur-sm transition-colors hover:border-[#C94A25]/40 dark:border-white/10 dark:bg-[#181714]/60 dark:text-[#A79E91]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#E3E8DE] text-[#485A43] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 dark:bg-[#26332A] dark:text-[#9FBBA5]">
                  <ShieldCheck size={15} />
                </span>
                {item}
              </motion.div>
            ))}
          </div>
        </section>

        <motion.section
          variants={rise}
          className="site-card relative overflow-hidden"
        >
          {/* Animated top accent */}
          <motion.span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 z-10 h-1 origin-left bg-gradient-to-r from-[#C94A25] via-[#E07A45] to-[#3F6B57]"
            initial={reduceMotion ? undefined : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.2, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          />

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
              <motion.div variants={fieldRise}>
                <label className="block">
                  <span className="mb-1.5 flex items-center justify-between text-xs font-bold">
                    <span>Email address</span>
                    <span className="font-data text-[10px] font-medium uppercase tracking-[0.12em] text-[#9E958F]">
                      required
                    </span>
                  </span>
                  <div className="group/input relative">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9E958F] transition-all duration-300 group-focus-within/input:-rotate-6 group-focus-within/input:scale-110 group-focus-within/input:text-[#C94A25]"
                    />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="site-input pl-10 transition-all duration-300 focus:shadow-[0_12px_30px_-22px_rgba(201,74,37,0.85)]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#C94A25] via-[#E07A45] to-transparent transition-transform duration-300 ease-out group-focus-within/input:scale-x-100"
                    />
                  </div>
                </label>
              </motion.div>

              <motion.div variants={fieldRise}>
                <label className="block">
                  <span className="mb-1.5 flex items-center justify-between text-xs font-bold">
                    <span>Password</span>
                    <span className="font-data text-[10px] font-medium uppercase tracking-[0.12em] text-[#9E958F]">
                      required
                    </span>
                  </span>
                  <div className="group/input relative">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9E958F] transition-all duration-300 group-focus-within/input:-rotate-6 group-focus-within/input:scale-110 group-focus-within/input:text-[#C94A25]"
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your account password"
                      className="site-input pl-10 pr-11 transition-all duration-300 focus:shadow-[0_12px_30px_-22px_rgba(201,74,37,0.85)]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#C94A25] via-[#E07A45] to-transparent transition-transform duration-300 ease-out group-focus-within/input:scale-x-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[#5E574C] transition-colors hover:bg-[#F2DED4] hover:text-[#C94A25] dark:text-[#A79E91] dark:hover:bg-[#3A241C]"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={showPassword ? "hide" : "show"}
                          initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
                          animate={{ rotate: 0, opacity: 1, scale: 1 }}
                          exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
                          transition={{ duration: 0.18 }}
                          className="block"
                        >
                          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </motion.span>
                      </AnimatePresence>
                    </button>
                  </div>
                </label>
              </motion.div>

              <motion.div variants={fieldRise}>
                <label className="group inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#5E574C] dark:text-[#A79E91]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="peer sr-only"
                  />
                  <motion.span
                    aria-hidden="true"
                    whileTap={reduceMotion ? undefined : { scale: 0.82 }}
                    className={`flex h-5 w-5 items-center justify-center rounded-md border transition-[background-color,border-color,box-shadow] duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-[#C94A25]/45 peer-focus-visible:ring-offset-2 ${
                      rememberMe
                        ? "border-[#C94A25] bg-[#C94A25] text-white shadow-[0_8px_18px_-10px_rgba(201,74,37,0.9)]"
                        : "border-[#D9D0C3] bg-white group-hover:border-[#C94A25]/50 dark:border-white/15 dark:bg-[#11100D]"
                    }`}
                  >
                    <AnimatePresence initial={false}>
                      {rememberMe && (
                        <motion.span
                          initial={{ scale: 0, opacity: 0, rotate: -30 }}
                          animate={{ scale: 1, opacity: 1, rotate: 0 }}
                          exit={{ scale: 0, opacity: 0, rotate: 30 }}
                          transition={{ type: "spring", stiffness: 500, damping: 22 }}
                          className="flex"
                        >
                          <Check size={12} strokeWidth={3.2} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.span>
                  Remember me
                </label>
              </motion.div>

              <AnimatePresence initial={false} mode="wait">
                {error && (
                  <motion.p
                    key={error}
                    role="alert"
                    initial={{ opacity: 0, height: 0, y: -8 }}
                    animate={{
                      opacity: 1,
                      height: "auto",
                      y: 0,
                      x: reduceMotion ? 0 : [0, -7, 7, -4, 4, 0],
                    }}
                    exit={{ opacity: 0, height: 0, y: -8 }}
                    transition={{ duration: reduceMotion ? 0.15 : 0.42, ease: "easeOut" }}
                    className="flex items-start gap-2 overflow-hidden rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold leading-5 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
                  >
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>

              <motion.div variants={fieldRise}>
                <motion.button
                  type="submit"
                  disabled={loading}
                  whileHover={reduceMotion || loading ? undefined : { scale: 1.015, y: -1 }}
                  whileTap={reduceMotion || loading ? undefined : { scale: 0.975 }}
                  transition={{ type: "spring", stiffness: 420, damping: 24 }}
                  className="group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#C94A25] via-[#D35730] to-[#E07A45] px-5 text-sm font-bold text-white shadow-[0_18px_36px_-18px_rgba(201,74,37,0.85)] transition-shadow duration-300 hover:shadow-[0_26px_50px_-20px_rgba(201,74,37,0.95)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25]/50 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-80 dark:focus-visible:ring-offset-[#11100D]"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-white/30 blur-sm transition-transform duration-700 ease-out group-hover:translate-x-[420%]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.3),transparent_55%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={loading ? "loading" : "idle"}
                      initial={{ y: 12, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -12, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="relative flex items-center gap-2"
                    >
                      {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                      {loading ? "Signing in..." : "Sign in"}
                    </motion.span>
                  </AnimatePresence>
                  {!loading && (
                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                      className="relative transition-transform duration-300 group-hover:translate-x-1.5"
                    />
                  )}
                </motion.button>
              </motion.div>

              <motion.div variants={fieldRise} className="flex items-center gap-3 py-1">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D9D0C3] dark:to-white/15" />
                <span className="font-data text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9E958F]">
                  or
                </span>
                <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D9D0C3] dark:to-white/15" />
              </motion.div>

              <motion.div variants={fieldRise}>
                <GoogleAuthButton onError={setError} />
              </motion.div>
            </form>

            <div className="mt-6 text-center text-xs text-[#5E574C] dark:text-[#A79E91]">
              New here?{" "}
              <Link
                to="/join"
                className="group relative inline-flex items-center gap-1 font-bold text-[#C94A25]"
              >
                <span>
                  Create an account
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 left-0 h-px w-0 bg-current transition-all duration-300 group-hover:w-full"
                  />
                </span>
                <ArrowRight
                  size={13}
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </Link>
            </div>
          </div>

          <div className="border-t border-dashed border-[#D9D0C3] bg-[#FBF8F1] px-6 py-5 dark:border-white/10 dark:bg-[#181714] sm:px-8">
            <p className="eyebrow mb-3 text-[#5E574C] dark:text-[#A79E91]">
              Design preview · no password needed
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {previewRoles.map(({ role, label, icon: Icon }) => (
                <motion.button
                  key={role}
                  type="button"
                  onClick={() => previewRole(role)}
                  whileHover={reduceMotion ? undefined : { y: -2, scale: 1.04 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 420, damping: 22 }}
                  className="group flex items-center justify-center gap-1.5 rounded-xl border border-[#D9D0C3] bg-white/60 px-2 py-2 text-[11px] font-semibold transition-colors hover:border-[#C94A25] hover:text-[#C94A25] dark:border-white/10 dark:bg-transparent"
                >
                  <Icon
                    size={13}
                    className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
                  />
                  {label}
                </motion.button>
              ))}
            </div>
          </div>
        </motion.section>
      </motion.main>
    </div>
  );
}
