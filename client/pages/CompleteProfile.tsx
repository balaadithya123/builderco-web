import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, AlertCircle, UserRound, ArrowRight } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { supabase } from "@/lib/supabase";
import { consumeGoogleIntentRole } from "@/lib/oauth-intent";
import { roleHomePath, normalizeRole, isKnownRole, type ViewerRole } from "@/lib/role";

const ROLES: { value: ViewerRole; label: string; hint: string }[] = [
  { value: "customer", label: "Customer", hint: "Hire workers, agencies and suppliers" },
  { value: "worker", label: "Worker", hint: "Find work and manage your passbook" },
  { value: "agency", label: "Agency", hint: "Manage your team and projects" },
  { value: "supplier", label: "Supplier", hint: "List materials and quote requests" },
];

export default function CompleteProfile() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<ViewerRole | "">("");
  const [needsName, setNeedsName] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data, error: userError }) => {
      if (userError || !data.user) {
        navigate("/login", { replace: true });
        return;
      }
      const meta = data.user.user_metadata || {};
      const googleName = String(meta.full_name || meta.name || meta.fullName || "").trim();
      const existingRole = meta.role;

      if (isKnownRole(existingRole)) {
        consumeGoogleIntentRole();
        navigate(roleHomePath(normalizeRole(existingRole)), { replace: true });
        return;
      }

      const storedPhone = String(meta.phone || "").replace(/\D/g, "");
      setEmail(String(data.user.email || meta.email || ""));
      setAvatarUrl(String(meta.avatar_url || meta.picture || ""));
      setFullName(googleName);
      setNeedsName(!googleName);
      setRole(consumeGoogleIntentRole() ?? "");
      // Android may store the phone with a 91 country code; keep the last 10 digits.
      setPhone(storedPhone.length > 10 ? storedPhone.slice(-10) : storedPhone);
      setLoading(false);
    });
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!role) {
      setError("Please select how you will use Builderco.");
      return;
    }
    if (needsName && !fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError("Enter a valid 10-digit Indian mobile number, or leave it blank.");
      return;
    }

    setSaving(true);
    const cleanName = fullName.trim();
    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        email: email.trim(),
        full_name: cleanName,
        name: cleanName,
        avatar_url: avatarUrl,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        role,
      },
    });
    setSaving(false);
    if (updateError) {
      setError(updateError.message || "Unable to save your profile. Please try again.");
      return;
    }
    navigate(roleHomePath(role), { replace: true });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F2EEE5] dark:bg-[#11100D]">
        <Loader2 size={28} className="animate-spin text-[#C94A25]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F2EEE5] px-5 py-10 text-[#17140F] dark:bg-[#11100D] dark:text-[#F7F3EA]">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex justify-center">
          <BrandLogo className="h-8 w-auto" />
        </div>
        <section className="rounded-[24px] border border-[#D9D0C3] bg-[#FBF8F1] p-6 shadow-sm dark:border-white/10 dark:bg-[#181714] sm:p-8">
          <span className="eyebrow text-[#C94A25]">Almost there</span>
          <h1 className="mt-2 font-display text-3xl">Complete your profile</h1>
          <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
            We pulled your details from Google. Just choose how you want to use Builderco
            {needsName ? " and add your name." : "."}
          </p>

          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#D9D0C3] bg-[#F2EEE5] p-3 dark:border-white/10 dark:bg-[#11100D]">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E3E8DE] text-[#485A43]">
                <UserRound size={20} />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{fullName || "Google account"}</p>
              <p className="truncate text-xs text-[#5E574C] dark:text-[#A79E91]">{email}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {needsName && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold">Full name</span>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="site-input"
                />
              </label>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">
                Phone number <span className="font-normal text-[#5E574C] dark:text-[#A79E91]">(optional)</span>
              </span>
              <input
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="10-digit mobile number"
                className="site-input"
              />
              <span className="mt-1 block text-[11px] text-[#5E574C] dark:text-[#A79E91]">
                Used by workers and customers to reach you across Builderco apps.
              </span>
            </label>

            <fieldset>
              <legend className="mb-1.5 block text-xs font-bold">How will you use Builderco?</legend>
              <div className="grid grid-cols-2 gap-2">
                {ROLES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setRole(item.value)}
                    className={`rounded-xl border p-3 text-left transition ${
                      role === item.value
                        ? "border-[#C94A25] bg-[#F2DED4] dark:bg-[#3A241C]"
                        : "border-[#D9D0C3] bg-white hover:border-[#C94A25]/60 dark:border-white/10 dark:bg-[#11100D]"
                    }`}
                  >
                    <span className="block text-xs font-bold">{item.label}</span>
                    <span className="mt-0.5 block text-[10px] text-[#5E574C] dark:text-[#A79E91]">
                      {item.hint}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="btn-oxide h-12 w-full disabled:opacity-60"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : null}
              {saving ? "Saving..." : "Continue"}
              <ArrowRight size={16} />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
