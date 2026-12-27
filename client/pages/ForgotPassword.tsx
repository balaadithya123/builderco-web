import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2, Mail } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    setSent(false);

    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim());

      // Supabase always returns the same response for security
      setSent(true);
      setEmail("");

      // Small delay so the user sees the loading state
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } catch (err: any) {
      setError(
        err.message || "Unable to process password reset request.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2EEE5] px-5 text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      <div className="w-full max-w-md rounded-[24px] border border-[#D9D0C3] bg-[#FBF8F1] p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#181714]">
        {sent ? (
          <>
            <Loader2 size={28} className="mx-auto animate-spin text-[#C94A25]" />
            <h2 className="mt-6 font-display text-2xl text-[#17140F]">Check your email</h2>
            <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
              If an account with that email exists, a password reset link has been sent.
            </p>
            <p className="mt-6 text-sm">
              <Link to="/login" className="font-bold text-[#C94A25]">
                Go to sign in
              </Link>
            </p>
          </>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <div>
                <Mail size={20} className="mx-auto mb-3 text-[#C94A25]" />
                <h2 className="mt-4 font-display text-2xl text-[#17140F]">Forgot password?</h2>
                <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
                  Enter your email address and we'll send you a link to reset your password.
                </p>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="mt-3 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-3 text-sm font-medium text-[#17140F] dark:text-[#F7F3EA] focus:shadow-[0_12px_30px_-22px_rgba(201,74,37,0.85)] focus-ring-2 focus-ring-[#C94A25]/20 focus:outline-none"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  {error}
                </p>
              )}

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-gradient-to-r from-[#C94A25] via-[#D35730] to-[#E07A45] py-3 text-sm font-bold text-white shadow-[0_18px_36px_-18px_rgba(201,74,37,0.85)] transition-shadow duration-300 hover:shadow-[0_26px_50px_-20px_rgba(201,74,37,0.95)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25]/50 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-80 dark:focus-visible:ring-offset-[#11100D]"
                >
                  {loading ? "Sending…" : "Send reset link"}
                </button>
              </div>

              <p className="mt-4 text-xs text-[#5E574C] dark:text-[#A79E91]">
                <Link to="/login" className="font-bold text-[#C94A25]">
                  Sign in instead
                </Link>
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}