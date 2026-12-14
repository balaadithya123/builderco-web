import { UserRound, Building2, MapPin, Phone, Mail, ShieldCheck, Save, Loader2, Camera } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, Tag, KeyValue } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type AgencyProfile = {
  id: string;
  name: string;
  business_name: string;
  description: string | null;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string | null;
  website: string | null;
  logo_url: string | null;
  banner_url: string | null;
  categories: string[];
  is_verified: boolean;
  license_number: string | null;
  gst_number: string | null;
  created_at: string;
};

export default function AgencyAccount() {
  const { t } = useLanguage();
  const [profile, setProfile] = useState<AgencyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState<Partial<AgencyProfile>>({});
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    setLoading(true);
    void fetch("/api/agency/profile", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data: AgencyProfile | null) => {
        setProfile(data);
        if (data) {
          setFormData({
            name: data.name,
            business_name: data.business_name,
            description: data.description || "",
            address: data.address,
            city: data.city,
            state: data.state,
            pincode: data.pincode,
            phone: data.phone,
            email: data.email || "",
            website: data.website || "",
            categories: data.categories,
            license_number: data.license_number || "",
            gst_number: data.gst_number || "",
          });
          setLogoPreview(data.logo_url);
          setBannerPreview(data.banner_url);
        }
      })
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [session]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCategoriesChange = (categories: string[]) => {
    setFormData((prev) => ({ ...prev, categories }));
  };

  const handleFileChange = (field: "logo" | "banner", file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (field === "logo") setLogoPreview(e.target?.result as string);
      else setBannerPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!session) return;
    setSaving(true);
    try {
      const form = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        if (key === "categories") {
          form.append(key, JSON.stringify(value));
        } else {
          form.append(key, value as string);
        }
      });
      // TODO: Handle file uploads
      await fetch("/api/agency/profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: form,
      });
      setEditMode(false);
      // Refresh profile
      const res = await fetch("/api/agency/profile", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const data = await res.json();
      setProfile(data);
    } catch (e) {
      console.error("Failed to save profile", e);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageShell headerTitle={t("agency.accountTitle")} containerWidth="lg">
        <div className="space-y-6 animate-pulse" aria-busy="true">
          <Panel>
            <div className="h-32 bg-gradient-to-r from-[#EAE2DC] to-[#F2DED4] dark:from-white/10 dark:to-white/5 rounded-xl" />
          </Panel>
          <Panel>
            <div className="space-y-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-12 bg-[#EAE2DC] dark:bg-white/10 rounded" />
              ))}
            </div>
          </Panel>
        </div>
      </PageShell>
    );
  }

  if (!profile) {
    return (
      <PageShell headerTitle={t("agency.accountTitle")} containerWidth="lg">
        <Panel className="text-center py-16">
          <Building2 size={48} className="mx-auto mb-4 text-[#9E958F]" />
          <h3 className="font-display text-2xl text-[#17140F] dark:text-[#F7F3EA] mb-2">
            Agency Profile Not Found
          </h3>
          <p className="text-[#5E574C] dark:text-[#A79E91]">
            Your agency profile could not be loaded. Please try again later.
          </p>
        </Panel>
      </PageShell>
    );
  }

  return (
    <PageShell headerTitle={t("agency.accountTitle")} containerWidth="lg">
      <SectionHeading
        eyebrow={t("agency.accountEyebrow")}
        title={profile.business_name || profile.name}
        description={profile.description || undefined}
        aside={
          profile.is_verified && (
            <Tag tone="olive" className="flex items-center gap-1">
              <ShieldCheck size={12} />
              Verified Agency
            </Tag>
          )
        }
      />

      {/* Banner & Logo */}
      <Panel className="p-0 overflow-hidden">
        <div className="relative h-48 bg-gradient-to-br from-[#A9844F] to-[#8A6D3E]">
          {bannerPreview && (
            <img
              src={bannerPreview}
              alt=""
              className="h-full w-full object-cover opacity-90"
            />
          )}
          {editMode && (
            <label className="absolute bottom-4 right-4 cursor-pointer">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && handleFileChange("banner", e.target.files[0])}
                className="sr-only"
              />
              <button type="button" className="btn-ghost bg-white/90">
                <Camera size={16} />
                Change Banner
              </button>
            </label>
          )}
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-6 p-6 -mt-12 mb-6 relative">
          <div className="relative shrink-0">
            <div className="h-24 w-24 rounded-xl border-4 border-white dark:border-[#11100D] bg-[#F0E6D3] dark:bg-[#2D2519] flex items-center justify-center overflow-hidden">
              {logoPreview ? (
                <img src={logoPreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <Building2 size={32} className="text-[#A9844F]" />
              )}
            </div>
            {editMode && (
              <label className="absolute bottom-0 right-0 cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && handleFileChange("logo", e.target.files[0])}
                  className="sr-only"
                />
                <button type="button" className="btn-ghost h-8 w-8 p-0">
                  <Camera size={16} />
                </button>
              </label>
            )}
          </div>
          <div className="flex-1 min-w-0">
            {editMode ? (
              <div className="space-y-3">
                <input
                  name="business_name"
                  defaultValue={profile.business_name}
                  onChange={handleInputChange}
                  className="site-input text-xl font-semibold"
                  placeholder="Agency Name"
                />
                <input
                  name="name"
                  defaultValue={profile.name}
                  onChange={handleInputChange}
                  className="site-input"
                  placeholder="Owner Name"
                />
              </div>
            ) : (
              <>
                <h2 className="font-display text-3xl text-[#17140F] dark:text-[#F7F3EA]">
                  {profile.business_name}
                </h2>
                <p className="text-[#5E574C] dark:text-[#A79E91]">
                  {profile.name}
                </p>
              </>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[#5E574C] dark:text-[#A79E91]">
              <span className="flex items-center gap-1">
                <MapPin size={14} />
                {profile.address}, {profile.city}, {profile.state} - {profile.pincode}
              </span>
              <span className="flex items-center gap-1">
                <Phone size={14} />
                {profile.phone}
              </span>
              {profile.email && (
                <span className="flex items-center gap-1">
                  <Mail size={14} />
                  {profile.email}
                </span>
              )}
            </div>
          </div>
          {editMode ? (
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => setEditMode(false)}
                className="btn-ghost"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-oxide"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditMode(true)}
              className="btn-ghost shrink-0"
            >
              Edit Profile
            </button>
          )}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="p-6">
          <SectionHeading
            index="01"
            eyebrow={t("agency.businessDetails")}
            title={t("agency.businessDetailsTitle")}
          />
          <div className="mt-6 space-y-4">
            <KeyValue label={t("agency.ownerName")}>
              {editMode ? (
                <input name="name" value={formData.name || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.name
              )}
            </KeyValue>
            <KeyValue label={t("agency.agencyName")}>
              {editMode ? (
                <input name="business_name" value={formData.business_name || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.business_name
              )}
            </KeyValue>
            <KeyValue label={t("agency.description")}>
              {editMode ? (
                <textarea name="description" value={formData.description || ""} onChange={handleInputChange} className="site-input w-full min-h-[100px]" />
              ) : (
                profile.description || "—"
              )}
            </KeyValue>
            <KeyValue label={t("agency.address")}>
              {editMode ? (
                <input name="address" value={formData.address || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.address
              )}
            </KeyValue>
            <div className="grid gap-4 sm:grid-cols-3">
              <KeyValue label={t("agency.city")}>
                {editMode ? (
                  <input name="city" value={formData.city || ""} onChange={handleInputChange} className="site-input w-full" />
                ) : (
                  profile.city
                )}
              </KeyValue>
              <KeyValue label={t("agency.state")}>
                {editMode ? (
                  <input name="state" value={formData.state || ""} onChange={handleInputChange} className="site-input w-full" />
                ) : (
                  profile.state
                )}
              </KeyValue>
              <KeyValue label={t("agency.pincode")}>
                {editMode ? (
                  <input name="pincode" value={formData.pincode || ""} onChange={handleInputChange} className="site-input w-full" />
                ) : (
                  profile.pincode
                )}
              </KeyValue>
            </div>
            <KeyValue label={t("agency.phone")}>
              {editMode ? (
                <input name="phone" value={formData.phone || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.phone
              )}
            </KeyValue>
            <KeyValue label={t("agency.email")}>
              {editMode ? (
                <input name="email" type="email" value={formData.email || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.email || "—"
              )}
            </KeyValue>
            <KeyValue label={t("agency.website")}>
              {editMode ? (
                <input name="website" type="url" value={formData.website || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.website || "—"
              )}
            </KeyValue>
            <KeyValue label={t("agency.licenseNumber")}>
              {editMode ? (
                <input name="license_number" value={formData.license_number || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.license_number || "—"
              )}
            </KeyValue>
            <KeyValue label={t("agency.gstNumber")}>
              {editMode ? (
                <input name="gst_number" value={formData.gst_number || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.gst_number || "—"
              )}
            </KeyValue>
          </div>
        </Panel>

        <Panel className="p-6">
          <SectionHeading
            index="02"
            eyebrow={t("agency.specializations")}
            title={t("agency.specializationsTitle")}
          />
          <div className="mt-6">
            {editMode ? (
              <div className="space-y-3">
                {[
                  "Residential Construction",
                  "Commercial Construction",
                  "Industrial Construction",
                  "Renovation & Remodeling",
                  "Interior Design",
                  "Architectural Design",
                  "Structural Engineering",
                  "Project Management",
                  "Civil Works",
                  "Electrical Works",
                  "Plumbing Works",
                  "HVAC Installation",
                  "Waterproofing",
                  "Landscaping",
                  "Other",
                ].map((cat) => (
                  <label key={cat} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.categories?.includes(cat) || false}
                      onChange={(e) => {
                        const cats = formData.categories || [];
                        if (e.target.checked) {
                          handleCategoriesChange([...cats, cat]);
                        } else {
                          handleCategoriesChange(cats.filter((c) => c !== cat));
                        }
                      }}
                      className="h-4 w-4 rounded border-[#D9D0C3] text-[#C94A25] focus:ring-[#C94A25]"
                    />
                    <span className="text-sm text-[#17140F] dark:text-[#F7F3EA]">{cat}</span>
                  </label>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {profile.categories.map((cat) => (
                  <Tag key={cat} tone="default">
                    {cat}
                  </Tag>
                ))}
                {profile.categories.length === 0 && (
                  <span className="text-[#9E958F] text-sm">No specializations set</span>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-[#D9D0C3] dark:border-white/10">
            <SectionHeading
              index="03"
              eyebrow={t("agency.verification")}
              title={t("agency.verificationTitle")}
            />
            <div className="mt-4 flex items-center gap-4">
              {profile.is_verified ? (
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E3E8DE] text-[#485A43]">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <p className="font-medium text-[#17140F] dark:text-[#F7F3EA]">
                      Verified Agency
                    </p>
                    <p className="text-sm text-[#5E574C] dark:text-[#A79E91]">
                      Your agency has been verified by Builderco
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F0E6D3] text-[#A9844F]">
                    <Building2 size={20} />
                  </div>
                  <div>
                    <p className="font-medium text-[#17140F] dark:text-[#F7F3EA]">
                      Not Verified
                    </p>
                    <p className="text-sm text-[#5E574C] dark:text-[#A79E91]">
                      Complete your profile to get verified
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Panel>
      </div>
    </PageShell>
  );
}