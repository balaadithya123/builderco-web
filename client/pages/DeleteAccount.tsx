import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, useSearchParams, Link } from "react-router-dom";
import { AlertCircle, Loader2, CheckCircle, Mail, Shield } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function DeleteAccount() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const wasCanceled = searchParams.get("canceled") === "true";

  const [password, setPassword] = useState("");
  const [type, setType] = useState<"password" | "google">("password");
  const [verifying, setVerifying] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [canceled, setCanceled] = useState(false);
  const [error, setError] = useState("");

  // Check if the account was already canceled (user signed in within 7 days)
  useEffect(() => {
    if (wasCanceled) {
      setCanceled(true);
    }
  }, [wasCanceled]);

  const handleVerify = async () => {
    setError("");
    setVerifying(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        return setError(
          "You need to be signed in to verify your account. Please sign in first.",
        );
      }

      const user = data.session.user;

      // Call the server to verify identity and mark account for deletion
      const { data: result, error: reqError } = await fetch(
        "/api/delete-account/verify",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({
            password,
            type, // "password" or "google"
            idToken: type === "google" ? password : undefined,
          }),
        }
      ).then((r) => r.json());

      if (reqError) {
        return setError(
          result?.message || "Failed to verify identity. Please try again.",
        );
      }

      if (!result?.ok) {
        return setError(result?.message || "Verification failed.");
      }

      // Account marked for deletion - show the hold period info
      setDeleted(true);
      setPassword("");
    } catch (err: any) {
      setError(
        err.message || "Unable to process delete account request.",
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleCancel = async () => {
    // User signed in to cancel the deletion - reset deleted_at
    setCanceled(true);
    setDeleted(false);
    navigate("/home", { replace: true });
  };

  if (canceled) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F2EEE5] px-5 text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
        <div className="w-full max-w-md rounded-[24px] border border-[#D9D0C3] bg-[#FBF8F1] p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#181714]">
          <CheckCircle size={48} className="mx-auto mb-6 text-emerald-500" />
          <h2 className="mt-4 font-display text-2xl text-[#17140F]">Deletion cancelled</h2>
          <p className="mt-3 text-sm text-[#5E574C] dark:text-[#A79E91]">
            Your account has been restored. No data was permanently deleted.
          </p>
          <p className="mt-6">
            <Link to="/home" className="font-bold text-[#C94A25]">
              Return to Builderco
            </Link>
          </p>
        </div>
      </div>
    );
  }

  if (deleted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F2EEE5] px-5 text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
        <div className="w-full max-w-md rounded-[24px] border border-[#D9D0C3] bg-[#FBF8F1] p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#181714]">
          <AlertCircle size={48} className="mx-auto mb-6 text-rose-500" />
          <h2 className="mt-4 font-display text-2xl text-[#17140F]">Account marked for deletion</h2>
          <p className="mt-3 text-sm text-[#5E574C] dark:text-[#A79E91]">
            Your account has been marked for deletion. It will be permanently
            removed in 7 days unless you sign in to cancel.
          </p>
          <div className="mt-6 p-4 rounded-xl border border-[#D9D0C3] bg-white dark:bg-[#181714]">
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#C94A25] mb-2">
              Days remaining
            </p>
            <p className="text-3xl font-bold text-[#17140F]">
              7
            </p>
          </div>
          <p className="mt-6 text-sm text-[#5E574C] dark:text-[#A79E91]">
            <Link to="/home" className="font-bold text-[#C94A25]">
              Return to Builderco
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2EEE5] px-5 text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      <div className="w-full max-w-md rounded-[24px] border border-[#D9D0C3] bg-[#FBF8F1] p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#181714]">
        <Shield size={24} className="mx-auto mb-4 text-[#C94A25]" />

        <h2 className="mt-4 font-display text-2xl text-[#17140F]">Delete account</h2>

        <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
          Are you sure you want to delete your Builderco account?
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
          >
            <AlertCircle size={12} className="mr-2" />
            {error}
          </div>
        )}

        {!verifying && !deleted && !canceled && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleVerify();
            }}
            className="mt-8 space-y-4"
          >
            <div>
              <label className="block mb-2">
                <input
                  type="radio"
                  name="verifyMethod"
                  value="password"
                  checked={type === "password"}
                  onChange={() => setType("password")}
                  className="rounded w-5 h-5 border-[#D9D0C3] bg-white cursor-pointer"
                />
                Enter your password
              </label>
            </div>

            <div>
              <label className="block mb-2">
                <input
                  type="radio"
                  name="verifyMethod"
                  value="google"
                  checked={type === "google"}
                  onChange={() => setType("google")}
                  className="rounded w-5 h-5 border-[#D9D0C3] bg-white cursor-pointer"
                />
                Continue with Google
              </label>
            </div>

            {type === "password" && (
              <div>
                <label className="block mb-2">
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your account password"
                    required
                    className="mt-2 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-3 text-sm font-medium text-[#17140F] dark:text-[#F7F3EA] focus:shadow-[0_12px_30px_-22px_rgba(201,74,37,0.85)] focus-ring-2 focus-ring-[#C94A25]/20 focus:outline-none"
                  />
                </label>
              </div>
            )}

            {type === "google" && (
              <>
                <p className="mt-3 text-sm text-[#5E574C] dark:text-[#A79E91]">
                  Click Continue with Google to sign in again and verify your identity.
                </p>
                <button
                  className="btn-test"
                  aria-label="Google sign-in"
                  onClick={() => setError("Google flow not implemented")}
                >
                  Continue with Google
                </button>
              </>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="w-full rounded-full bg-gradient-to-r from-[#C94A25] via-[#D35730] to-[#E07A45] py-3 text-sm font-bold text-white shadow-[0_18px_36px_-18px_rgba(201,74,37,0.85)] transition-shadow duration-300 hover:shadow-[0_26px_50px_-20px_rgba(201,74,37,0.95)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25]/50 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-80 dark:focus-visible:ring-offset-[#11100D]"
            >
              {verifying ? "Verifying…" : "Mark account for deletion"}
            </button>
          </form>
        )}

        {verifying && (
          <p className="mt-4 text-sm text-[#5E574C] dark:text-[#A79E91]">Verifying your identity...</p>
        )}
      </div>
    </div>
  );
}