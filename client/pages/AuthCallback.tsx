import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { consumeGoogleIntentRole } from "@/lib/oauth-intent";
import { roleHomePath, normalizeRole, isKnownRole } from "@/lib/role";

function getOAuthErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(
    window.location.hash.replace(/^#/, ""),
  );
  const message =
    params.get("error_description") ||
    hashParams.get("error_description") ||
    params.get("error") ||
    hashParams.get("error");
  if (!message) return null;
  return message.replace(/\+/g, " ");
}

export default function AuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    const urlError = getOAuthErrorFromUrl();
    if (urlError) {
      setError(urlError);
      return;
    }

    let cancelled = false;
    const finish = (user: any | null) => {
      if (cancelled || handledRef.current) return;
      if (!user) return;
      handledRef.current = true;
      const role = user.user_metadata?.role;
      if (isKnownRole(role)) {
        consumeGoogleIntentRole();
        navigate(roleHomePath(normalizeRole(role)), { replace: true });
      } else {
        navigate("/complete-profile", { replace: true });
      }
    };

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) finish(session.user);
    });

    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) finish(data.session.user);
    });

    const timeout = window.setTimeout(() => {
      if (cancelled || handledRef.current) return;
      setError(
        "We could not complete the Google sign-in. The session may have expired — please try again.",
      );
    }, 12000);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      listener.subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F2EEE5] px-5 text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      <div className="w-full max-w-md rounded-[24px] border border-[#D9D0C3] bg-[#FBF8F1] p-7 text-center shadow-sm dark:border-white/10 dark:bg-[#181714]">
        {error ? (
          <>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
              <AlertCircle size={24} />
            </span>
            <h1 className="mt-4 font-display text-2xl">Sign-in could not be completed</h1>
            <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">{error}</p>
            <Link
              to="/login"
              className="btn-oxide mt-6 inline-flex h-11 items-center justify-center gap-2 px-6 text-sm"
            >
              <ArrowLeft size={15} /> Back to sign in
            </Link>
          </>
        ) : (
          <>
            <Loader2 size={28} className="mx-auto animate-spin text-[#C94A25]" />
            <h1 className="mt-4 font-display text-2xl">Finishing sign-in…</h1>
            <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
              Connecting your Google account to Builderco.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
