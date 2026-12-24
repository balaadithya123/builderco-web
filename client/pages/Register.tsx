import {
  useState,
  useRef,
  useEffect,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Building2,
  HardHat,
  Loader2,
  Users,
  Mic,
  Square,
  CheckCircle2,
  AlertCircle,
  Navigation,
  Package,
} from "lucide-react";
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
import { setStandardLocation, detectGpsLocation } from "@/lib/location";

type Role = "worker" | "employer" | "supplier";
const categories = [
  "Electrician",
  "Plumber",
  "Carpenter",
  "Painter",
  "Cleaner",
  "Other",
];
const experienceBands = ["<1", "1–3", "3–5", "5+"];
const inputClass =
  "h-11 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 text-sm font-medium text-[#17140F] dark:text-[#F7F3EA] focus:border-[#C94A25] focus:ring-2 focus:ring-[#C94A25]/20 focus:outline-none transition placeholder:text-[#7A7265] dark:placeholder:text-[#8A8175]";
const normalizePhone = (value: string) => value.replace(/\D/g, "").slice(0, 10);

const WORKER_STEPS = ["Your login", "Your trade", "Service area"] as const;
const EMPLOYER_STEPS = ["Your login", "Contact", "Location"] as const;

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const refCode = (searchParams.get("ref") || searchParams.get("code") || "")
    .trim()
    .toUpperCase();
  // Only the landing's "Register Account" CTA sends this flag; a bare /register
  // keeps the normal app chrome.
  const fromLanding = searchParams.get("from") === "landing";

  const [role, setRole] = useState<Role | null>(refCode ? "worker" : null);
  const [otpSent, setOtpSent] = useState(false);
  const [affiliation, setAffiliation] = useState(
    refCode ? "agency" : "independent",
  );
  const [enteredAgencyCode, setEnteredAgencyCode] = useState(refCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [step, setStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  // Reset the wizard whenever the chosen role changes.
  useEffect(() => setStep(0), [role]);

  /** The wizard forms are noValidate; this is the gate instead. */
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

  useEffect(() => {
    if (refCode) {
      setRole("worker");
      setAffiliation("agency");
      setEnteredAgencyCode(refCode);
    }
  }, [refCode]);

  // Worker Form Controlled Fields
  const [workerFullName, setWorkerFullName] = useState("");
  const [workerCategory, setWorkerCategory] = useState("");
  const [workerLocation, setWorkerLocation] = useState("");
  const [workerExperience, setWorkerExperience] = useState("");
  const [employerLocation, setEmployerLocation] = useState("");

  // Voice Fill State
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [voiceSuccess, setVoiceSuccess] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startVoiceFill = async () => {
    setVoiceError("");
    setVoiceSuccess("");
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "audio/mp4";

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        await processVoiceAudio(audioBlob);
      };

      recorder.start(250);
      setIsVoiceRecording(true);
    } catch (err: any) {
      console.error("Microphone error:", err);
      setVoiceError(
        "Could not access microphone. Please check browser permissions.",
      );
      setIsVoiceRecording(false);
    }
  };

  const stopVoiceFill = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsVoiceRecording(false);
  };

  const processVoiceAudio = async (blob: Blob) => {
    setIsVoiceProcessing(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = (reader.result as string).split(",")[1];
        try {
          const res = await fetch("/api/voice-onboarding", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: base64Data,
              mimeType: blob.type,
            }),
          });
          const data = await res.json();
          if (!res.ok)
            throw new Error(data.error || "Could not extract voice details.");

          const p = data.profile;
          if (p) {
            if (p.full_name) setWorkerFullName(p.full_name);
            if (p.service_area) setWorkerLocation(p.service_area);

            // Match service category
            if (
              Array.isArray(p.service_categories) &&
              p.service_categories.length > 0
            ) {
              const matched = categories.find((c) =>
                p.service_categories.some((sc: string) =>
                  sc.toLowerCase().includes(c.toLowerCase()),
                ),
              );
              if (matched) {
                setWorkerCategory(matched);
              } else {
                setWorkerCategory("Other");
              }
            }

            // Match experience band
            if (typeof p.years_experience === "number") {
              const yrs = p.years_experience;
              if (yrs < 1) setWorkerExperience("<1");
              else if (yrs <= 3) setWorkerExperience("1–3");
              else if (yrs <= 5) setWorkerExperience("3–5");
              else setWorkerExperience("5+");
            }

            setVoiceSuccess(
              "Details filled from your voice recording. You can adjust any field before submitting.",
            );
          }
        } catch (err: any) {
          setVoiceError(err.message || "Failed to process audio.");
        } finally {
          setIsVoiceProcessing(false);
        }
      };
      reader.readAsDataURL(blob);
    } catch (err: any) {
      setVoiceError("Audio reading failed.");
      setIsVoiceProcessing(false);
    }
  };

  const reset = () => {
    setError("");
    setSuccess("");
  };

  const beginPhoneVerification = async (phone: string) => {
    if (!supabase) throw new Error("Registration is not configured yet.");
    const { error: e } = await supabase.auth.updateUser({
      phone: `+91${phone}`,
    });
    if (e) throw e;
    setOtpSent(true);
    setSuccess(
      "Your email account is ready. We sent a separate phone OTP for contact verification.",
    );
  };

  const finishPhoneVerification = async (phone: string, otp: string) => {
    if (!supabase) throw new Error("Registration is not configured yet.");
    if (!otp) throw new Error("Enter the OTP sent to your phone.");
    const { error: e } = await supabase.auth.verifyOtp({
      phone: `+91${phone}`,
      token: otp,
      type: "phone_change",
    });
    if (e) throw e;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session)
      throw new Error(
        "Phone verified, but the email session could not be restored.",
      );
    const response = await fetch("/api/phone-verification/complete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    const data = await response.json().catch(() => null);
    if (!response.ok)
      throw new Error(data?.message || "Unable to save phone verification.");
    return session.access_token;
  };

  const handleWorker = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    reset();
    const form = new FormData(event.currentTarget);
    const phone = normalizePhone(String(form.get("phone") || ""));
    const otp = String(form.get("otp") || "").trim();
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const fullName = String(
      form.get("fullName") || workerFullName || "",
    ).trim();
    const category = String(form.get("category") || workerCategory || "");
    const location = String(
      form.get("location") || workerLocation || "",
    ).trim();
    const experience = String(form.get("experience") || workerExperience || "");
    const agencyCode = String(form.get("agencyCode") || "")
      .trim()
      .toUpperCase();

    if (!/^\d{10}$/.test(phone)) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!fullName || !category || !location || !experience) {
      setError("Please complete the required registration fields.");
      return;
    }
    if (affiliation === "agency" && !/^AGN-[A-Z0-9]{4,6}$/.test(agencyCode)) {
      setError("Enter a valid agency code such as AGN-7K2P.");
      return;
    }
    setStandardLocation(location, true);
    setBusy(true);
    try {
      if (!otpSent) {
        const { data, error: e } = await supabase!.auth.signUp({
          email,
          password,
          options: {
            data: {
              role: "worker",
              name: fullName,
              phone,
              category,
              location,
              experience,
            },
          },
        });
        if (e) throw e;
        if (!data.session) {
          setSuccess(
            "Account created. Confirm your email, then sign in to verify your phone.",
          );
          return;
        }
        await beginPhoneVerification(phone);
        return;
      }
      const token = await finishPhoneVerification(phone, otp);
      const response = await fetch("/api/workers/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName,
          phone,
          category,
          location,
          experience,
          services: "Not added yet",
          about: "Not added yet",
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(data?.message || "Worker registration failed.");
      if (affiliation === "agency") {
        const join = await fetch("/api/agencies/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workerId: data.worker.id, agencyCode }),
        });
        const joinData = await join.json().catch(() => null);
        if (!join.ok)
          throw new Error(
            joinData?.message ||
              "Worker was created but could not be linked to that agency.",
          );
      }
      navigate("/worker-dashboard", { replace: true });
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

  const handleEmployer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    reset();
    const form = new FormData(event.currentTarget);
    const phone = normalizePhone(String(form.get("phone") || ""));
    const otp = String(form.get("otp") || "").trim();
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const name = String(form.get("name") || "").trim();
    const location = String(
      form.get("location") || employerLocation || "",
    ).trim();

    if (!/^\d{10}$/.test(phone)) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!name) {
      setError("Name is required.");
      return;
    }
    if (location) {
      setStandardLocation(location, true);
    }
    setBusy(true);
    try {
      if (!otpSent) {
        const { data, error: e } = await supabase!.auth.signUp({
          email,
          password,
          options: {
            data: {
              role: "employer",
              name,
              phone,
              location,
            },
          },
        });
        if (e) throw e;
        if (!data.session) {
          setSuccess(
            "Account created. Confirm your email, then sign in to verify your phone.",
          );
          return;
        }
        await beginPhoneVerification(phone);
        return;
      }
      await finishPhoneVerification(phone, otp);
      navigate("/home", { replace: true });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Registration failed. Please try again",
      );
    } finally {
      setBusy(false);
    }
  };

  if (!role) {
    return (
      <PageShell
        backTo="/"
        backLabel="Back"
        onBack={fromLanding ? () => navigate("/") : undefined}
        hideHeader={fromLanding}
        hideFooter={fromLanding}
        containerWidth={fromLanding ? "lg" : "xl"}
      >
        <section
          className={`rounded-[24px] border bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] px-5 py-8 text-center sm:px-8 sm:py-10 ${
            fromLanding
              ? "font-display rounded-[28px] border-[#E4C8B8] shadow-[0_30px_80px_-40px_rgba(201,74,37,0.35)] dark:border-white/15"
              : "border-[#D9D0C3] shadow-sm dark:border-white/10"
          }`}
        >
          <p
            className={`text-[11px] font-bold uppercase text-[#C94A25] ${
              fromLanding ? "tracking-[0.2em]" : "tracking-[0.12em]"
            }`}
          >
            Join Builderco
          </p>
          <h1
            className={`mt-2 font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA] ${
              fromLanding ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl"
            }`}
          >
            Create your account
          </h1>
          <p
            className={`mx-auto mt-3 max-w-xl text-[#5E574C] dark:text-[#A79E91] ${
              fromLanding ? "text-base sm:text-lg" : "text-sm"
            }`}
          >
            Choose how you want to use Builderco.
          </p>
          <div className="mx-auto mt-6 max-w-md">
            <GoogleAuthButton label="Sign up with Google" />
            <div className="mt-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E574C] dark:text-[#A79E91]">
                or choose a role below
              </span>
              <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
            </div>
          </div>
          <div className="mx-auto mt-6 grid max-w-5xl gap-5 sm:grid-cols-4">
            <Card
              focused={fromLanding}
              icon={<HardHat size={24} />}
              title="Register as Specialist"
              text="Create a profile so nearby people can find your skills and services."
              actionLabel="Continue →"
              onClick={() => {
                setRole("worker");
                setOtpSent(false);
                setAffiliation("independent");
              }}
            />
            <Card
              focused={fromLanding}
              icon={<Building2 size={24} />}
              title="Register as Homeowner"
              text="Create a lightweight client account to track requests and reminders."
              onClick={() => {
                setRole("employer");
                setOtpSent(false);
              }}
            />
            <Card
              focused={fromLanding}
              icon={<Users size={24} />}
              title="Register as Agency"
              text="Create an agency profile and manage a team of local specialists."
              onClick={() => navigate("/register-agency")}
            />
            <Card
              focused={fromLanding}
              icon={<Package size={24} />}
              title="Register as Supplier"
              text="List your materials depot and get quote requests from customers."
              onClick={() => navigate("/register-supplier")}
            />
          </div>
          <p
            className={`mt-10 text-[#5E574C] dark:text-[#A79E91] ${
              fromLanding ? "text-base font-semibold sm:text-lg" : "text-sm"
            }`}
          >
            Already have an account?{" "}
            <Link
              to="/login"
              state={{ from: fromLanding ? "landing" : "main" }}
              className={`text-[#C94A25] hover:underline ${
                fromLanding
                  ? "font-extrabold underline decoration-2 underline-offset-4"
                  : "font-bold"
              }`}
            >
              Sign In
            </Link>
          </p>
        </section>
      </PageShell>
    );
  }

  if (role === "worker") {
    return (
      <PageShell
        backTo={fromLanding ? "/register?from=landing" : "/register"}
        backLabel="Back"
        hideHeader={fromLanding}
        hideFooter={fromLanding}
        onBack={() => {
          if (refCode && window.history.state?.idx > 0) {
            navigate(-1);
          } else {
            setRole(null);
          }
        }}
      >
        <Header
          title="Register as a Specialist"
          text="Email is your login. Phone verification is separate and powers your verified contact badge."
        />

        <div className="mt-6 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4 shadow-sm sm:p-5">
          <GoogleAuthButton intentRole="worker" label="Sign up with Google" />
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E574C] dark:text-[#A79E91]">
              or sign up with email
            </span>
            <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
          </div>
        </div>

        {/* Voice Auto-fill Bar directly inside form */}
        <div className="mt-6 rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 shadow-sm transition-colors">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#17140F] dark:text-[#F7F3EA]">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]">
                  <Mic
                    size={15}
                    className={isVoiceRecording ? "animate-pulse" : ""}
                  />
                </span>
                <span>Quick voice fill</span>
              </div>
              <p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">
                Speak your name, trade, location, and years of experience to
                automatically fill the fields below.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isVoiceRecording ? (
                <button
                  type="button"
                  onClick={stopVoiceFill}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-rose-600 px-4 text-xs font-bold text-white transition hover:bg-rose-700 shadow-sm cursor-pointer"
                >
                  <Square size={13} className="fill-white" />
                  <span>Stop & Fill</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startVoiceFill}
                  disabled={isVoiceProcessing}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 text-xs font-bold text-[#17140F] dark:text-[#F7F3EA] transition hover:border-[#C94A25]/50 disabled:opacity-50 shadow-sm cursor-pointer"
                >
                  {isVoiceProcessing ? (
                    <>
                      <Loader2 size={13} className="animate-spin text-[#C94A25]" />
                      <span>Extracting details...</span>
                    </>
                  ) : (
                    <>
                      <Mic size={14} className="text-[#C94A25]" />
                      <span>Speak to fill</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {isVoiceRecording && (
            <div className="mt-3 flex items-center gap-2 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
              <span>
                Listening... Speak naturally in English, Tamil, or Hindi.
              </span>
            </div>
          )}

          {voiceSuccess && (
            <div className="mt-3 flex items-center gap-2 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 px-3.5 py-1.5 text-xs font-medium text-[#3F6B57] dark:text-[#6E9B82]">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>{voiceSuccess}</span>
            </div>
          )}

          {voiceError && (
            <div className="mt-3 flex items-center gap-2 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
              <AlertCircle size={15} className="shrink-0" />
              <span>{voiceError}</span>
            </div>
          )}
        </div>

        <form
          ref={formRef}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!allStepsValid(WORKER_STEPS.length)) return;
            void handleWorker(e);
          }}
          className="mt-6 space-y-5 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 shadow-sm sm:p-8"
        >
          <StepProgress steps={WORKER_STEPS} current={step} />
          <Step index={0} current={step}>
          <Field
            name="email"
            label="Email Address"
            required
            placeholder="you@example.com"
            type="email"
          />
          <Field
            name="password"
            label="Password"
            required
            placeholder="At least 6 characters"
            type="password"
          />
          <Field
            name="phone"
            label="Phone Number"
            required
            placeholder="10-digit mobile number"
            numeric
          />
          </Step>

          <Step index={1} current={step}>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Name
            </label>
            <input
              name="fullName"
              required
              value={workerFullName}
              onChange={(e) => setWorkerFullName(e.target.value)}
              placeholder="Your name"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Primary Service Category
            </label>
            <select
              name="category"
              required
              value={workerCategory}
              onChange={(e) => setWorkerCategory(e.target.value)}
              className={inputClass}
            >
              <option value="">Select one</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Years of Experience
            </label>
            <select
              name="experience"
              required
              value={workerExperience}
              onChange={(e) => setWorkerExperience(e.target.value)}
              className={inputClass}
            >
              <option value="">Select a band</option>
              {experienceBands.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Agency Affiliation
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-3 text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] cursor-pointer">
                <input
                  type="radio"
                  name="affiliation"
                  value="independent"
                  checked={affiliation === "independent"}
                  onChange={() => setAffiliation("independent")}
                  className="accent-[#C94A25]"
                />{" "}
                Join as independent
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-3 text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] cursor-pointer">
                <input
                  type="radio"
                  name="affiliation"
                  value="agency"
                  checked={affiliation === "agency"}
                  onChange={() => setAffiliation("agency")}
                  className="accent-[#C94A25]"
                />{" "}
                Enter agency code
              </label>
            </div>
            {affiliation === "agency" && (
              <input
                name="agencyCode"
                required
                value={enteredAgencyCode}
                onChange={(e) =>
                  setEnteredAgencyCode(e.target.value.toUpperCase())
                }
                placeholder="AGN-7K2P"
                className={`${inputClass} mt-2 font-mono tracking-wider`}
              />
            )}
          </div>
          </Step>

          <Step index={2} current={step}>
          <GoogleLocationInput
            name="location"
            label="Service Area / Location Covered"
            required
            autoDetectGPSOnMount={true}
            setAsStandardOnSelect={true}
            value={workerLocation}
            onChange={(loc) => setWorkerLocation(loc)}
            placeholder="Auto-detecting via GPS or search..."
            helperText="Auto-detected via GPS. Tap to change or search address."
          />

          {otpSent && (
            <Field
              name="otp"
              label="Phone OTP"
              required
              placeholder="Enter 6-digit OTP"
              numeric
            />
          )}

          {error && (
            <p
              role="alert"
              className="text-center text-xs font-semibold text-rose-600 dark:text-rose-400"
            >
              {error}
            </p>
          )}

          {success && (
            <p
              role="status"
              className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 px-4 py-2 text-center text-xs font-semibold text-[#3F6B57] dark:text-[#6E9B82]"
            >
              {success}
            </p>
          )}
          </Step>

          <StepButtons
            current={step}
            total={WORKER_STEPS.length}
            busy={busy}
            submitLabel={
              otpSent ? "Verify phone & register" : "Create account & verify phone"
            }
            onBack={() => {
              setError("");
              setStep((s) => Math.max(0, s - 1));
            }}
            onNext={() => gotoNext(step)}
          />
        </form>
      </PageShell>
    );
  }

  return (
    <PageShell
      backTo={fromLanding ? "/register?from=landing" : "/register"}
      backLabel="Back"
      hideHeader={fromLanding}
      hideFooter={fromLanding}
      onBack={() => setRole(null)}
    >
      <Header
        title="Register as a Homeowner"
        text="Email is your login. Phone verification is separate and required for contact purposes."
      />
      <div className="mt-6 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4 shadow-sm sm:p-5">
        <GoogleAuthButton intentRole="employer" label="Sign up with Google" />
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
          if (!allStepsValid(EMPLOYER_STEPS.length)) return;
          void handleEmployer(e);
        }}
        className="mt-6 space-y-5 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 shadow-sm sm:p-8"
      >
        <StepProgress steps={EMPLOYER_STEPS} current={step} />
        <Step index={0} current={step}>
        <Field
          name="email"
          label="Email Address"
          required
          placeholder="you@example.com"
          type="email"
        />
        <Field
          name="password"
          label="Password"
          required
          placeholder="At least 6 characters"
          type="password"
        />
        </Step>

        <Step index={1} current={step}>
        <Field
          name="phone"
          label="Phone Number"
          required
          placeholder="10-digit mobile number"
          numeric
        />
        <Field name="name" label="Name" required placeholder="Your name" />
        </Step>

        <Step index={2} current={step}>
        <GoogleLocationInput
          name="location"
          label="Default Location"
          autoDetectGPSOnMount={true}
          setAsStandardOnSelect={true}
          value={employerLocation}
          onChange={(loc) => setEmployerLocation(loc)}
          placeholder="Auto-detecting via GPS or search..."
          helperText="Auto-detected via GPS. Used as your standard search location."
        />
        {otpSent && (
          <Field
            name="otp"
            label="Phone OTP"
            required
            placeholder="Enter 6-digit OTP"
            numeric
          />
        )}
        {error && (
          <p
            role="alert"
            className="text-center text-xs font-semibold text-rose-600 dark:text-rose-400"
          >
            {error}
          </p>
        )}
        {success && (
          <p
            role="status"
            className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 px-4 py-2 text-center text-xs font-semibold text-[#3F6B57] dark:text-[#6E9B82]"
          >
            {success}
          </p>
        )}
        </Step>

        <StepButtons
          current={step}
          total={EMPLOYER_STEPS.length}
          busy={busy}
          submitLabel={
            otpSent ? "Verify phone & register" : "Create account & verify phone"
          }
          onBack={() => {
            setError("");
            setStep((s) => Math.max(0, s - 1));
          }}
          onNext={() => gotoNext(step)}
        />
      </form>
    </PageShell>
  );
}

function Card({
  icon,
  title,
  text,
  onClick,
  focused = false,
  actionLabel = "Continue →",
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  onClick: () => void;
  focused?: boolean;
  actionLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-6 text-left shadow-sm transition hover:border-[#C94A25]/50 hover:shadow-[0_18px_40px_-28px_rgba(201,74,37,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25]/40 active:scale-[0.99]"
    >
      <div>
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]">
          {icon}
        </div>
        <h2
          className={`text-[#17140F] dark:text-[#F7F3EA] ${
            focused ? "text-xl font-extrabold" : "text-lg font-bold"
          }`}
        >
          {title}
        </h2>
        <p
          className={`mt-1.5 text-[#5E574C] dark:text-[#A79E91] leading-relaxed ${
            focused ? "text-sm" : "text-xs"
          }`}
        >
          {text}
        </p>
      </div>
      <div className="mt-5 space-y-3">
        {children}
        <span
          className={`inline-flex items-center gap-1 font-bold text-[#C94A25] transition group-hover:underline ${
            focused ? "text-sm" : "text-xs"
          }`}
        >
          {actionLabel}
        </span>
      </div>
    </div>
  );
}

function Header({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] px-6 py-6 shadow-sm sm:px-8 sm:py-8">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
        Account Registration
      </p>
      <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA] sm:text-3xl">
        {title}
      </h1>
      <p className="mt-1 text-xs sm:text-sm text-[#5E574C] dark:text-[#A79E91]">{text}</p>
    </section>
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
      <label className="mb-1.5 block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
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
