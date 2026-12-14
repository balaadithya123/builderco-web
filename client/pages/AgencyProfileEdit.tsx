import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageShell from "@/components/PageShell";
import { FormCardSkeleton } from "@/components/PageSkeletons";
import { supabase } from "@/lib/supabase";
const SERVICES = [
  "Electrician",
  "Plumber",
  "Carpenter",
  "Painter",
  "AC Technician",
  "Appliance Repair",
  "Mason",
  "Welder",
  "Driver",
  "Cleaner",
  "Other",
];
const empty = {
  name: "",
  contactPersonName: "",
  phone: "",
  email: "",
  categories: [] as string[],
  serviceLocations: "",
  teamSizeBand: "2-5",
  businessRegistrationNumber: "",
  logoUrl: "",
  description: "",
};
export default function AgencyProfileEdit() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<any>(empty);
  const [agencyCode, setAgencyCode] = useState("");
  useEffect(() => {
    (async () => {
      try {
        if (!supabase) return;
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          navigate("/login", { replace: true });
          return;
        }
        const { data: a, error: e } = await supabase
          .from("agencies")
          .select(
            "id,name,contact_person_name,phone,email,categories,service_locations,team_size_band,business_registration_number,logo_url,description,location,agency_code",
          )
          .eq("user_id", data.session.user.id)
          .maybeSingle();
        if (e) throw e;
        if (!a) throw new Error("Your agency profile was not found.");
        setAgencyCode(a.agency_code || "");
        setForm({
          name: a.name || "",
          contactPersonName: a.contact_person_name || "",
          phone: a.phone || "",
          email: a.email || data.session.user.email || "",
          categories: Array.isArray(a.categories) ? a.categories : [],
          serviceLocations: (Array.isArray(a.service_locations) &&
          a.service_locations.length
            ? a.service_locations
            : [a.location].filter(Boolean)
          ).join(", "),
          teamSizeBand: a.team_size_band || "2-5",
          businessRegistrationNumber: a.business_registration_number || "",
          logoUrl: a.logo_url || "",
          description: a.description || "",
        });
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : "Unable to load your existing agency profile.",
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [navigate]);
  const toggle = (s: string) =>
    setForm((f: any) => ({
      ...f,
      categories: f.categories.includes(s)
        ? f.categories.filter((x: string) => x !== s)
        : [...f.categories, s],
    }));
  const save = async (e: any) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setError("");
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session)
        throw new Error("Your session has expired. Please log in again.");
      const locations = form.serviceLocations
        .split(",")
        .map((x: string) => x.trim())
        .filter(Boolean);
      const { error: e } = await supabase
        .from("agencies")
        .update({
          name: form.name.trim(),
          contact_person_name: form.contactPersonName.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          categories: form.categories,
          service_locations: locations,
          location: locations.join(", "),
          services: form.categories.join(", "),
          team_size_band: form.teamSizeBand,
          business_registration_number:
            form.businessRegistrationNumber.trim() || null,
          logo_url: form.logoUrl.trim() || null,
          description: form.description.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", data.session.user.id);
      if (e) throw e;
      navigate("/agency/dashboard", { replace: true });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to save agency profile.",
      );
    } finally {
      setSaving(false);
    }
  };
  if (loading)
    return (
      <PageShell hideBack hideHome>
        <FormCardSkeleton />
      </PageShell>
    );
  return (
    <PageShell hideBack hideHome>
      <form onSubmit={save} className="mx-auto max-w-3xl space-y-5 py-4">
        <button
          type="button"
          onClick={() =>
            window.history.state &&
            typeof window.history.state.idx === "number" &&
            window.history.state.idx > 0
              ? navigate(-1)
              : navigate("/agency/dashboard")
          }
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-[#F7F3EA] transition cursor-pointer"
        >
          <ArrowLeft size={15} />
          Back to Dashboard
        </button>

        <div className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] p-6 sm:p-7">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
            Agency Profile Settings
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
            Edit agency profile
          </h1>
          <p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">
            Your existing information is loaded below. Your agency code is
            generated automatically.
          </p>
          {agencyCode && (
            <p className="mt-3 text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Agency code:{" "}
              <span className="ml-1 rounded-md bg-[#F2DED4] dark:bg-[#3A241C] px-2 py-0.5 font-mono tracking-wider text-[#C94A25]">
                {agencyCode}
              </span>
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-semibold text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-6 space-y-4">
          <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Agency name
            <input
              required
              className="mt-1.5 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Contact person
            <input
              required
              className="mt-1.5 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
              value={form.contactPersonName}
              onChange={(e) =>
                setForm({ ...form, contactPersonName: e.target.value })
              }
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Phone
              <input
                required
                pattern="[0-9]{10}"
                className="mt-1.5 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Email
              <input
                required
                type="email"
                className="mt-1.5 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
          </div>
          <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Service areas
            <p className="mt-0.5 text-[11px] font-normal text-[#5E574C] dark:text-[#A79E91]">
              Separate areas with commas
            </p>
            <input
              className="mt-1.5 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
              value={form.serviceLocations}
              onChange={(e) =>
                setForm({ ...form, serviceLocations: e.target.value })
              }
            />
          </label>
          <div>
            <p className="text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
              Service categories
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SERVICES.map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => toggle(s)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    form.categories.includes(s)
                      ? "border-[#C94A25] bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]"
                      : "border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-[#F7F3EA]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Team size
            <select
              className="mt-1.5 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
              value={form.teamSizeBand}
              onChange={(e) =>
                setForm({ ...form, teamSizeBand: e.target.value })
              }
            >
              <option>2-5</option>
              <option>6-15</option>
              <option>15+</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Logo URL
            <input
              className="mt-1.5 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
              value={form.logoUrl}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
            />
          </label>
          <label className="block text-xs font-bold text-[#17140F] dark:text-[#F7F3EA]">
            Description
            <textarea
              className="mt-1.5 min-h-28 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none focus:border-[#C94A25]"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </label>
          <button
            disabled={saving}
            className="w-full h-11 rounded-full bg-[#C94A25] hover:bg-[#A93516] text-sm font-semibold text-white transition disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving..." : "Save agency profile"}
          </button>
        </section>
      </form>
    </PageShell>
  );
}
