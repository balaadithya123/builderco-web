import { useRef, useState, type FormEvent } from "react";
import { Building2, Loader2, CheckCircle2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/PageShell";
import {
  Step,
  StepButtons,
  StepProgress,
  firstInvalidStep,
} from "@/components/registration/RegistrationSteps";
import GoogleLocationInput from "@/components/GoogleLocationInput";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import { supabase } from "@/lib/supabase";
import { setStandardLocation } from "@/lib/location";

const categoryOptions = [
  "Electrician",
  "Plumber",
  "Carpenter",
  "Painter",
  "Cleaner",
  "Other",
];
const inputClass =
  "h-11 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 text-sm text-[#17140F] dark:text-[#F7F3EA] placeholder:text-[#5E574C] dark:placeholder:text-[#A79E91] outline-none focus:border-[#C94A25] transition";
const normalizePhone = (value: string) => value.replace(/\D/g, "").slice(0, 10);

const AGENCY_STEPS = ["Your agency", "Your login", "Coverage & profile"] as const;

export default function AgencyRegister() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [serviceAreaInput, setServiceAreaInput] = useState("");

  const [step, setStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const allStepsValid = (total: number) => {
    const bad = firstInvalidStep(formRef.current, total);
    if (bad === -1) return true;
    setStep(bad);
    setError("Please complete the highlighted field.");
    return false;
  };

  const gotoNext = (current: number) => {
    if (!allStepsValid(current + 1)) return;
    setError("");
    setStep(current + 1);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!supabase) {
      setError("Registration is not configured yet.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const contactPersonName = String(
      form.get("contactPersonName") || "",
    ).trim();
    const phone = normalizePhone(String(form.get("phone") || ""));
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const rawLocations = String(
      form.get("serviceLocations") || serviceAreaInput || "",
    ).trim();
    const serviceLocations = rawLocations
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    const teamSizeBand = String(form.get("teamSizeBand") || "2-5");
    const businessRegistrationNumber = String(
      form.get("businessRegistrationNumber") || "",
    ).trim();
    const logoUrl = String(form.get("logoUrl") || "").trim();
    const description = String(form.get("description") || "").trim();

    if (!/^\d{10}$/.test(phone)) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!contactPersonName || !name) {
      setError("Agency name and contact person are required.");
      return;
    }
    if (!categories.length) {
      setError("Select at least one service category.");
      return;
    }
    if (!serviceLocations.length) {
      setError("Add at least one service area.");
      return;
    }

    if (serviceLocations[0]) {
      setStandardLocation(serviceLocations[0], true);
    }

    setBusy(true);
    try {
      // 1. Sign up user
      let token = "";
      const { data: signUpData, error: authError } = await supabase.auth.signUp(
        {
          email,
          password,
          options: {
            data: {
              role: "agency",
              name,
              phone,
              location: serviceLocations[0],
            },
          },
        },
      );

      if (authError) {
        // If user already exists, try signing in
        if (authError.message.toLowerCase().includes("already registered")) {
          const { data: signInData, error: signInError } =
            await supabase.auth.signInWithPassword({
              email,
              password,
            });
          if (signInError)
            throw new Error(
              "An account with this email already exists. Please sign in or use a different email.",
            );
          token = signInData.session?.access_token || "";
        } else {
          throw authError;
        }
      } else {
        token = signUpData.session?.access_token || "";
      }

      if (!token) {
        // In case email verification is strictly required by Supabase project
        setSuccess(
          "Agency account created. If email verification is enabled, please confirm your email, then sign in.",
        );
        setBusy(false);
        return;
      }

      // 2. Persist agency profile immediately
      const response = await fetch("/api/agencies/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          contactPersonName,
          phone,
          email,
          categories,
          serviceLocations,
          teamSizeBand,
          businessRegistrationNumber,
          logoUrl,
          description,
        }),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(result?.message || "Unable to save agency profile.");

      setSuccess("Agency profile registered successfully!");
      setTimeout(() => {
        navigate("/agency/dashboard", { replace: true });
      }, 1000);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Registration failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell backTo="/register" backLabel="Back">
      <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] px-5 py-7 sm:px-8 sm:py-8">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#C94A25] text-white shadow-sm">
            <Building2 size={24} />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
              Agency Onboarding
            </span>
            <h1 className="mt-0.5 text-2xl sm:text-[30px] font-extrabold leading-tight tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
              Register as an Agency
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#5E574C] dark:text-[#A79E91]">
              Create an agency profile to get listed in the directory and manage
              local service bookings.
            </p>
          </div>
        </div>
      </section>

      <div className="mt-6 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4 shadow-sm sm:p-5">
        <GoogleAuthButton intentRole="agency" label="Sign up with Google" />
        <div className="mt-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E574C] dark:text-[#A79E91]">
            or sign up with email
          </span>
          <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
        </div>
      </div>

      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!allStepsValid(AGENCY_STEPS.length)) return;
          void submit(e);
        }}
        className="mt-6 space-y-5 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 sm:p-7"
      >
        <StepProgress steps={AGENCY_STEPS} current={step} />
        <Step index={0} current={step}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="name"
            label="Agency Name"
            required
            placeholder="Your agency name"
          />
          <Field
            name="contactPersonName"
            label="Contact Person Name"
            required
            placeholder="Person responsible for the agency"
          />
        </div>
        </Step>

        <Step index={1} current={step}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="email"
            label="Email Address"
            required
            type="email"
            placeholder="agency@example.com"
          />
          <Field
            name="password"
            label="Password"
            required
            type="password"
            placeholder="At least 6 characters"
          />
          <Field
            name="phone"
            label="Phone Number"
            required
            placeholder="10-digit mobile number"
            numeric
          />
        </div>
        </Step>

        <Step index={2} current={step}>
        <div>
          <label className="mb-2 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Service Categories
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {categoryOptions.map((c) => (
              <label
                key={c}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 transition"
              >
                <input
                  type="checkbox"
                  checked={categories.includes(c)}
                  onChange={() =>
                    setCategories((v) =>
                      v.includes(c) ? v.filter((x) => x !== c) : [...v, c],
                    )
                  }
                  className="rounded accent-[#C94A25]"
                />
                <span>{c}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <GoogleLocationInput
            name="serviceLocations"
            label="Primary Service Area / Coverage Hub"
            required
            autoDetectGPSOnMount={true}
            setAsStandardOnSelect={true}
            value={serviceAreaInput}
            onChange={(loc) => setServiceAreaInput(loc)}
            placeholder="Auto-detecting via GPS or search..."
            helperText="Auto-detected via GPS. Multiple service coverage areas can be comma separated."
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Team Size
          </label>
          <select name="teamSizeBand" defaultValue="2-5" className={inputClass}>
            <option value="2-5">2–5 workers</option>
            <option value="6-15">6–15 workers</option>
            <option value="15+">15+ workers</option>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="businessRegistrationNumber"
            label="Business Registration / GST (optional)"
            placeholder="Optional"
          />
          <Field
            name="logoUrl"
            label="Logo URL (optional)"
            placeholder="Optional image URL"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            About the Agency
          </label>
          <textarea
            name="description"
            rows={4}
            placeholder="Tell people what your agency does"
            className="w-full resize-none rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-3 text-sm text-[#17140F] dark:text-[#F7F3EA] placeholder:text-[#5E574C] dark:placeholder:text-[#A79E91] outline-none focus:border-[#C94A25] transition"
          />
        </div>

        </Step>

        {error && (
          <p
            role="alert"
            className="text-center text-xs font-semibold text-rose-600 dark:text-rose-400"
          >
            {error}
          </p>
        )}
        {success && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#3F6B57]/10 border border-[#3F6B57]/30 px-3 py-2.5 text-center text-xs font-semibold text-[#3F6B57]"
          >
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        <StepButtons
          current={step}
          total={AGENCY_STEPS.length}
          busy={busy}
          submitLabel="Create agency profile"
          onBack={() => {
            setError("");
            setStep((s) => Math.max(0, s - 1));
          }}
          onNext={() => gotoNext(step)}
        />

        <p className="text-center text-sm text-[#5E574C] dark:text-[#A79E91]">
          Already registered?{" "}
          <Link
            to="/login"
            state={{ from: "main" }}
            className="font-semibold text-[#C94A25] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </PageShell>
  );
}

function Field({
  name,
  label,
  required,
  placeholder,
  type = "text",
  numeric = false,
}: {
  name: string;
  label: string;
  required?: boolean;
  placeholder: string;
  type?: string;
  numeric?: boolean;
}) {
  return (
    <div>
      <label className="mb-2 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
        {label}
        {!required && (
          <span className="ml-1 font-normal text-[#5E574C] dark:text-[#A79E91]">(optional)</span>
        )}
      </label>
      <input
        name={name}
        required={required}
        type={type}
        minLength={type === "password" ? 6 : undefined}
        inputMode={numeric ? "numeric" : undefined}
        maxLength={numeric ? 10 : undefined}
        onInput={
          numeric
            ? (e) => {
                e.currentTarget.value = e.currentTarget.value
                  .replace(/\D/g, "")
                  .slice(0, 10);
              }
            : undefined
        }
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}
