import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate, Link, useLocation } from "react-router-dom";
import { AlertCircle, Loader2, CheckCircle, Mail } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const type = searchParams.get("type") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [hasToken, setHasToken] = useState(false);

  // Check if we have a valid token when the component mounts
  useEffect(() => {
    const t = token.trim();
    setHasToken(t.length > 0);

    if (!t) {
      setError("The password reset link is invalid or has expired.");
    }
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    setSuccess(false);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      setLoading(false);
      return;
    }

    try {
      // Use Supabase's updateUser to set the new password.
      // This works after the user has been identified via the reset token.
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setError(
          error.message || "Failed to set new password. Please try again.",
        );
      } else {
        setSuccess(true);
        // Small delay then navigate to login
        const timer = setTimeout(() => {
          navigate("/login", { replace: true });
        }, 2000);
        // Clean up the timer on unmount
        return () => clearTimeout(timer);
      }
    } catch (err: any) {
      setError(
        err.message || "Unable to set new password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2EEE5] px-5 text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      <div className="w-full max-w-md rounded-[24px] border border-[#D9D0C3] bg-[#FBF8F1] p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#181714]">
        {hasToken && !success ? (
          <>
            <Mail size={20} className="mx-auto mb-3 text-[#C94A25]" />
            <h2 className="mt-4 font-display text-2xl text-[#17140F]">Reset your password</h2>
            <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
              Enter your new password below. The link in your email is valid and ready.
            </p>

            {error && (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {error}
              </p>
            )}

            {!error && (
              <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                <div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="New password"
                    required
                    minLength={6}
                    className="mt-3 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-3 text-sm font-medium text-[#17140F] dark:text-[#F7F3EA] focus:shadow-[0_12px_30px_-22px_rgba(201,74,37,0.85)] focus-ring-2 focus-ring-[#C94A25]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    required
                    minLength={6}
                    className="mt-3 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-3 text-sm font-medium text-[#17140F] dark:text-[#F7F3EA] focus:shadow-[0_12px_30px_-22px_rgba(201,74,37,0.85)] focus-ring-2 focus-ring-[#C94A25]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-full bg-gradient-to-r from-[#C94A25] via-[#D35730] to-[#E07A45] py-3 text-sm font-bold text-white shadow-[0_18px_36px_-18px_rgba(201,74,37,0.85)] transition-shadow duration-300 hover:shadow-[0_26px_50px_-20px_rgba(201,74,37,0.95)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25]/50 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-80 dark:focus-visible:ring-offset-[#11100D]"
                  >
                    {loading ? "Updating…" : "Set new password"}
                  </button>
                </div>

                <p className="mt-4 text-xs text-[#5E574C] dark:text-[#A79E91]">
                  <Link to="/login" className="font-bold text-[#C94A25]">
                    Go to sign in
                  </Link>
                </p>
              </form>
            )}

            {!hasToken && (
              <p className="mt-4 text-sm text-[#5E574C] dark:text-[#A79E91]">
                The password reset link is invalid or has expired.
              </p>
            )}

            {success && (
              <p
                className="mt-6 text-lg text-[#17140F] dark:text-[#F7F3EA]"
              >
                <CheckCircle size={24} className="mx-auto mb-2 text-emerald-500" />
                Your password has been reset successfully.
              </p>
            )}
          </>
        ) : (
          <>
            {/* No token - show instructions or sign in */}
            <div className="pt-12">
              <Mail size={32} className="mx-auto mb-4 text-[#C94A25]" />
              <h2 className="mt-4 font-display text-2xl text-[#17140F]">Password reset link missing</h2>
              <p className="mt-3 text-sm text-[#5E574C] dark:text-[#A79E91]">
                We didn't find a valid password reset token in the URL. Please <Link to="/forgot-password" className="font-bold text-[#C94A25]">request a new password reset link</Link> or <Link to="/login" className="font-bold text-[#C94A25]">sign in</Link>.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}