import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  setGoogleIntentRole,
  type GoogleIntentRole,
} from "@/lib/oauth-intent";

/**
 * The official multicolour Google "G" mark. The installed lucide-react does
 * not export a Google icon, so the glyph lives here as an inline SVG.
 */
export function GoogleMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

interface GoogleAuthButtonProps {
  intentRole?: GoogleIntentRole;
  label?: string;
  onError?: (message: string) => void;
  className?: string;
}

export default function GoogleAuthButton({
  intentRole,
  label = "Continue with Google",
  onError,
  className = "",
}: GoogleAuthButtonProps) {
  const reduceMotion = useReducedMotion();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleClick = async () => {
    if (loading) return;
    setError("");
    onError?.("");
    setLoading(true);
    setGoogleIntentRole(intentRole ?? null);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setLoading(false);
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Unable to continue with Google. Please try again.";
      setError(message);
      onError?.(message);
    }
  };

  return (
    <div className={className}>
      <motion.button
        type="button"
        onClick={() => void handleClick()}
        disabled={loading}
        whileHover={reduceMotion || loading ? undefined : { y: -2, scale: 1.01 }}
        whileTap={reduceMotion || loading ? undefined : { scale: 0.975 }}
        transition={{ type: "spring", stiffness: 420, damping: 24 }}
        className="group relative flex h-12 w-full items-center justify-center gap-3 overflow-hidden rounded-2xl border border-[#D9D0C3] bg-white px-5 text-sm font-bold text-[#17140F] shadow-[0_14px_30px_-24px_rgba(23,20,15,0.55)] transition-[border-color,box-shadow,background-color] duration-300 hover:border-[#C94A25]/45 hover:shadow-[0_22px_44px_-24px_rgba(201,74,37,0.62)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25]/45 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-80 dark:border-white/10 dark:bg-[#1C1A16] dark:text-[#F7F3EA] dark:focus-visible:ring-offset-[#11100D]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/80 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[420%] dark:via-white/10"
        />
        <motion.span
          aria-hidden="true"
          className="relative flex h-5 w-5 shrink-0 items-center justify-center"
          whileHover={reduceMotion ? undefined : { rotate: -10, scale: 1.12 }}
          transition={{ type: "spring", stiffness: 400, damping: 14 }}
        >
          {loading ? (
            <Loader2 size={17} className="animate-spin text-[#C94A25]" />
          ) : (
            <GoogleMark className="h-5 w-5" />
          )}
        </motion.span>
        <span className="relative">
          {loading ? "Redirecting to Google..." : label}
        </span>
        {!loading && (
          <ArrowRight
            size={15}
            aria-hidden="true"
            className="relative text-[#9E958F] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#C94A25]"
          />
        )}
      </motion.button>

      <AnimatePresence initial={false}>
        {error && !onError && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            className="mt-2 flex items-start gap-2 overflow-hidden text-left text-xs font-semibold text-rose-600 dark:text-rose-400"
          >
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
