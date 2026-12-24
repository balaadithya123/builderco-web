import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Loader2, MailCheck, Plus, X } from "lucide-react";
import PageShell from "@/components/PageShell";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import { supabase } from "@/lib/supabase";
import { MATERIAL_CATEGORIES, isValidPincode } from "@/lib/materials";

type ProductRow = { name: string; unit: string; price: string };

const STEPS = ["Business", "Address", "Contact & login", "Products"] as const;

const fieldClass =
  "w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none transition focus:border-[#C94A25]";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[#5E574C] dark:text-[#A79E91]">{hint}</span>}
    </label>
  );
}

export default function SupplierRegister() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  // Business
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(MATERIAL_CATEGORIES[0]);
  const [description, setDescription] = useState("");

  // Address
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalPincode, setPostalPincode] = useState("");
  const [pincodes, setPincodes] = useState("");
  const [radius, setRadius] = useState("");

  // Contact & login
  const [contactName, setContactName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Products
  const [products, setProducts] = useState<ProductRow[]>([{ name: "", unit: "", price: "" }]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const updateProduct = (i: number, patch: Partial<ProductRow>) =>
    setProducts((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const parsedServicePins = () =>
    pincodes
      .split(/[\s,]+/)
      .map((p) => p.trim())
      .filter(Boolean);

  /** Returns an error message for the given step, or "" when it is valid. */
  const validate = (s: number): string => {
    if (s === 0) {
      if (!name.trim()) return "Enter your business name.";
      if (!category.trim()) return "Choose a main category.";
      return "";
    }
    if (s === 1) {
      if (!addressLine1.trim()) return "Enter your address.";
      if (!city.trim()) return "Enter your city.";
      if (!state.trim()) return "Enter your state.";
      if (!/^\d{6}$/.test(postalPincode.trim())) return "Postal pincode must be 6 digits.";
      if (parsedServicePins().some((p) => !isValidPincode(p))) {
        return "Service pincodes must be 6 digits each, separated by commas.";
      }
      return "";
    }
    if (s === 2) {
      if (!contactName.trim()) return "Enter a contact person.";
      if (!/^\d{10}$/.test(whatsapp.replace(/\D/g, ""))) return "Enter a valid 10-digit WhatsApp number.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Enter a valid email address.";
      if (password.length < 6) return "Password must be at least 6 characters.";
      if (password !== confirmPassword) return "Passwords do not match.";
      return "";
    }
    if (!products.some((p) => p.name.trim())) return "Add at least one product.";
    return "";
  };

  const next = () => {
    const msg = validate(step);
    setError(msg);
    if (!msg) setStep((s) => s + 1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Pressing Enter on an earlier step should advance, not submit.
    if (step < STEPS.length - 1) {
      next();
      return;
    }
    for (let s = 0; s < STEPS.length; s += 1) {
      const msg = validate(s);
      if (msg) {
        setError(msg);
        setStep(s);
        return;
      }
    }
    if (!supabase) {
      setError("Registration is not configured yet.");
      return;
    }

    const payload = {
      name: name.trim(),
      category,
      description: description.trim(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim(),
      area: area.trim(),
      city: city.trim(),
      state: state.trim(),
      postalPincode: postalPincode.trim(),
      servicePincodes: parsedServicePins(),
      deliveryRadiusKm: radius ? Number(radius) : null,
      contactName: contactName.trim(),
      whatsapp: whatsapp.replace(/\D/g, ""),
      products: products
        .filter((p) => p.name.trim())
        .map((p) => ({
          name: p.name.trim(),
          unit: p.unit.trim(),
          indicativePrice: p.price ? Number(p.price) : null,
        })),
    };

    setSubmitting(true);
    setError("");
    try {
      // 1. Create the account (or reuse it when the email is already registered).
      let session = null as any;
      const signUp = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { role: "supplier", name: name.trim(), phone: whatsapp.replace(/\D/g, "") },
        },
      });
      if (signUp.error) {
        const already = /already|registered|exists/i.test(signUp.error.message);
        if (!already) throw signUp.error;
        const signIn = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signIn.error) {
          throw new Error(
            "That email is already registered. Sign in with your existing password, or use another email.",
          );
        }
        session = signIn.data.session;
      } else {
        session = signUp.data.session;
      }

      // 2. No session means email confirmation is switched on. Park the depot
      // payload so the dashboard can finish the job on the first sign-in.
      if (!session?.access_token) {
        try {
          localStorage.setItem("builderco_pending_supplier", JSON.stringify(payload));
        } catch {
          /* storage blocked — the dashboard will show "no depot" instead */
        }
        setNeedsConfirm(true);
        return;
      }

      // 3. Create the depot server-side with the verified token.
      const response = await fetch("/api/suppliers/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || "Couldn't create your depot. Please try again.");
      }

      navigate("/supplier", { replace: true });
    } catch (err: any) {
      console.warn("[SupplierRegister] failed:", err);
      setError(err?.message || "Couldn't submit your listing. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  };

  if (needsConfirm) {
    return (
      <PageShell backTo="/materials" backLabel="Materials" containerWidth="md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-3 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] py-14 px-6 text-center shadow-sm"
        >
          <MailCheck className="mx-auto h-12 w-12 text-[#C94A25]" />
          <h1 className="text-xl font-extrabold text-[#17140F] dark:text-[#F7F3EA]">
            Check your email to confirm
          </h1>
          <p className="mx-auto max-w-sm text-sm text-[#5E574C] dark:text-[#A79E91]">
            We sent a confirmation link to <strong>{email.trim()}</strong>. Confirm it, then
            sign in — your depot is created as soon as you finish signing in.
          </p>
          <Link
            to="/login"
            className="inline-block rounded-full bg-[#C94A25] hover:bg-[#A93516] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition"
          >
            Go to sign in
          </Link>
        </motion.div>
      </PageShell>
    );
  }

  const isLast = step === STEPS.length - 1;

  return (
    <PageShell backTo="/materials" backLabel="Materials" containerWidth="md">
      <form onSubmit={(e) => void submit(e)} className="space-y-6 pb-24" noValidate>
        <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] p-6 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
            Supplier onboarding
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
            List your business
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#5E574C] dark:text-[#A79E91]">
            Create a depot account. Your listing goes live the moment your email is confirmed.
          </p>
        </section>

        <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4 shadow-sm sm:p-5">
          <GoogleAuthButton intentRole="supplier" label="Sign up with Google" />
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5E574C] dark:text-[#A79E91]">
              or sign up with email
            </span>
            <span className="h-px flex-1 bg-[#D9D0C3] dark:bg-white/10" />
          </div>
        </section>

        <div aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`} className="space-y-2">
          <div className="flex gap-1.5">
            {STEPS.map((label, i) => (
              <div
                key={label}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i <= step ? "bg-[#C94A25]" : "bg-[#D9D0C3] dark:bg-white/10"
                }`}
              />
            ))}
          </div>
          <p className="text-xs font-bold text-[#5E574C] dark:text-[#A79E91]">
            Step {step + 1} of {STEPS.length} ·{" "}
            <span className="text-[#17140F] dark:text-[#F7F3EA]">{STEPS[step]}</span>
          </p>
        </div>

        <div className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 sm:p-6 shadow-sm">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {step === 0 && (
                <>
                  <Field label="Business name">
                    <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
                  </Field>
                  <Field label="Main category">
                    <select className={fieldClass} value={category} onChange={(e) => setCategory(e.target.value)}>
                      {MATERIAL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Short description (optional)">
                    <textarea
                      className={fieldClass}
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </Field>
                </>
              )}

              {step === 1 && (
                <>
                  <Field label="Address line 1">
                    <input
                      className={fieldClass}
                      placeholder="Shop / godown number and street"
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                    />
                  </Field>
                  <Field label="Address line 2 (optional)">
                    <input className={fieldClass} value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Area">
                      <input className={fieldClass} value={area} onChange={(e) => setArea(e.target.value)} />
                    </Field>
                    <Field label="City">
                      <input className={fieldClass} value={city} onChange={(e) => setCity(e.target.value)} />
                    </Field>
                    <Field label="State">
                      <input className={fieldClass} value={state} onChange={(e) => setState(e.target.value)} />
                    </Field>
                    <Field label="Postal pincode">
                      <input
                        className={fieldClass}
                        inputMode="numeric"
                        maxLength={6}
                        value={postalPincode}
                        onChange={(e) => setPostalPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      />
                    </Field>
                  </div>
                  <Field label="Delivery radius (km, optional)">
                    <input
                      className={fieldClass}
                      inputMode="numeric"
                      value={radius}
                      onChange={(e) => setRadius(e.target.value.replace(/\D/g, ""))}
                    />
                  </Field>
                  <Field
                    label="Service pincodes (optional)"
                    hint="Comma separated, e.g. 600032, 600016. Customers in these areas will find you when they filter by pincode."
                  >
                    <input className={fieldClass} value={pincodes} onChange={(e) => setPincodes(e.target.value)} />
                  </Field>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Contact person">
                      <input className={fieldClass} value={contactName} onChange={(e) => setContactName(e.target.value)} />
                    </Field>
                    <Field label="WhatsApp number">
                      <input
                        className={fieldClass}
                        inputMode="tel"
                        maxLength={10}
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      />
                    </Field>
                  </div>
                  <Field label="Email (your login)">
                    <input
                      className={fieldClass}
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Password" hint="At least 6 characters.">
                      <input
                        className={fieldClass}
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </Field>
                    <Field label="Confirm password">
                      <input
                        className={fieldClass}
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </Field>
                  </div>
                </>
              )}

              {step === 3 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
                    Products and indicative prices
                  </p>
                  {products.map((p, i) => (
                    <div key={i} className="grid grid-cols-[1fr_4.5rem_5rem_auto] items-center gap-2">
                      <input
                        className={fieldClass}
                        placeholder="Product"
                        aria-label={`Product ${i + 1} name`}
                        value={p.name}
                        onChange={(e) => updateProduct(i, { name: e.target.value })}
                      />
                      <input
                        className={fieldClass}
                        placeholder="Unit"
                        aria-label={`Product ${i + 1} unit`}
                        value={p.unit}
                        onChange={(e) => updateProduct(i, { unit: e.target.value })}
                      />
                      <input
                        className={fieldClass}
                        inputMode="decimal"
                        placeholder="₹"
                        aria-label={`Product ${i + 1} price`}
                        value={p.price}
                        onChange={(e) => updateProduct(i, { price: e.target.value.replace(/[^\d.]/g, "") })}
                      />
                      <button
                        type="button"
                        aria-label={`Remove product ${i + 1}`}
                        disabled={products.length === 1}
                        onClick={() => setProducts((rows) => rows.filter((_, idx) => idx !== i))}
                        className="rounded-full p-1.5 text-[#5E574C] dark:text-[#A79E91] hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setProducts((rows) => [...rows, { name: "", unit: "", price: "" }])}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#C94A25] hover:underline cursor-pointer"
                  >
                    <Plus size={13} /> Add product
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setStep((s) => s - 1);
              }}
              className="rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] px-5 py-3 text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] transition hover:border-[#C94A25]/50 cursor-pointer"
            >
              Back
            </button>
          )}
          {isLast ? (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#C94A25] hover:bg-[#A93516] px-4 py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 size={15} className="animate-spin" />}
              <span>{submitting ? "Creating your depot…" : "Create depot account"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={next}
              className="flex-1 rounded-full bg-[#C94A25] hover:bg-[#A93516] px-4 py-3 text-sm font-bold text-white shadow-sm transition cursor-pointer"
            >
              Continue
            </button>
          )}
        </div>
      </form>
    </PageShell>
  );
}
