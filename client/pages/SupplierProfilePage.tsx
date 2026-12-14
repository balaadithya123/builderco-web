import { UserRound, Building2, MapPin, Phone, Mail, Package, CheckCircle, Save, Camera, Loader2, Star } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import { useViewer } from "@/lib/role";
import { useRatingSummary } from "@/lib/rating-reviews";
import PageShell from "@/components/PageShell";
import RatingReviewsDialog from "@/components/RatingReviewsDialog";
import { Panel, SectionHeading, Tag, KeyValue, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type SupplierProfile = {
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
  rating: number;
  review_count: number;
  created_at: string;
};

const previewProfile: SupplierProfile = {
  id: "preview-supplier",
  name: "R. Kumar",
  business_name: "Sri Sakthi Materials",
  description: "Trusted construction material depot serving residential and commercial sites with transparent pricing and scheduled local delivery.",
  address: "24, Bangalore High Road",
  city: "Sriperumbudur",
  state: "Tamil Nadu",
  pincode: "602105",
  phone: "98765 43210",
  email: "orders@srisakthimaterials.in",
  website: "www.srisakthimaterials.in",
  logo_url: null,
  banner_url: null,
  categories: ["Cement & Aggregates", "Steel & TMT Bars", "Sand & Gravel"],
  is_verified: true,
  rating: 4.8,
  review_count: 32,
  created_at: "2026-01-12T00:00:00Z",
};

export default function SupplierProfilePage() {
  const { t } = useLanguage();
  const { isPreview } = useViewer();
  const [profile, setProfile] = useState<SupplierProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState<Partial<SupplierProfile>>({});
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const rating = useRatingSummary("supplier", profile?.id ?? "");
  const [reviewsOpen, setReviewsOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (isPreview && !session?.user) {
      setProfile(previewProfile);
      setFormData({
        name: previewProfile.name,
        business_name: previewProfile.business_name,
        description: previewProfile.description || "",
        address: previewProfile.address,
        city: previewProfile.city,
        state: previewProfile.state,
        pincode: previewProfile.pincode,
        phone: previewProfile.phone,
        email: previewProfile.email || "",
        website: previewProfile.website || "",
        categories: previewProfile.categories,
      });
      setLogoPreview(previewProfile.logo_url);
      setBannerPreview(previewProfile.banner_url);
      setLoading(false);
      return;
    }
    if (!session?.user) { setLoading(false); return; }
    setLoading(true);
    void fetch("/api/supplier/profile", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data: SupplierProfile | null) => {
        setProfile(data || (isPreview ? previewProfile : null));
        if (data || isPreview) {
          const src = data || previewProfile;
          setFormData({
            name: src.name,
            business_name: src.business_name,
            description: src.description || "",
            address: src.address,
            city: src.city,
            state: src.state,
            pincode: src.pincode,
            phone: src.phone,
            email: src.email || "",
            website: src.website || "",
            categories: src.categories,
          });
          setLogoPreview(src.logo_url);
          setBannerPreview(src.banner_url);
        }
      })
      .catch(() => setProfile(isPreview ? previewProfile : null))
      .finally(() => setLoading(false));
  }, [session, isPreview]);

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
      await fetch("/api/supplier/profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: form,
      });
      setEditMode(false);
      // Refresh profile
      const res = await fetch("/api/supplier/profile", {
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
      <PageShell headerTitle={t("supplier.profileTitle")} containerWidth="lg">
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
      <PageShell headerTitle={t("supplier.profileTitle")} containerWidth="lg">
        <EmptyState
          icon={<Building2 size={24} />}
          title="Profile not found"
          description="Your supplier profile could not be loaded."
        />
      </PageShell>
    );
  }

  return (
    <PageShell headerTitle={t("supplier.profileTitle")} containerWidth="lg">
      <SectionHeading
        eyebrow={t("supplier.profileEyebrow")}
        title={profile.business_name || profile.name}
        description={profile.description || undefined}
        aside={
          profile.is_verified && (
            <Tag tone="olive" className="flex items-center gap-1">
              <CheckCircle size={12} />
              Verified Supplier
            </Tag>
          )
        }
      />

      {/* Banner & Logo */}
      <Panel className="p-0 overflow-hidden">
        <div className="relative h-48 bg-gradient-to-br from-[#C94A25] to-[#A93516]">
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
            <div className="h-24 w-24 rounded-xl border-4 border-white dark:border-[#11100D] bg-[#F2DED4] dark:bg-[#3A241C] flex items-center justify-center overflow-hidden">
              {logoPreview ? (
                <img src={logoPreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <Building2 size={32} className="text-[#C94A25]" />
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
                  placeholder="Business Name"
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
                {!isPreview && (
                  <button
                    type="button"
                    onClick={() => setReviewsOpen(true)}
                    aria-label={
                      rating.count > 0
                        ? `${rating.average.toFixed(1)} from ${rating.count} reviews. Read or add a review for ${profile.business_name}`
                        : `No reviews yet. See what buyers say or rate ${profile.business_name}`
                    }
                    className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#17140F] transition hover:underline dark:text-[#F7F3EA]"
                  >
                    <Star size={12} className="fill-[#A9844F] text-[#A9844F]" aria-hidden="true" />
                    {rating.count > 0 ? (
                      <>
                        {rating.average.toFixed(1)}
                        <span className="font-normal text-[#5E574C] dark:text-[#A79E91]">
                          ({rating.count} {rating.count === 1 ? "review" : "reviews"})
                        </span>
                      </>
                    ) : (
                      <span>New</span>
                    )}
                  </button>
                )}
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
            eyebrow={t("supplier.businessDetails")}
            title={t("supplier.businessDetailsTitle")}
          />
          <div className="mt-6 space-y-4">
            <KeyValue label={t("supplier.ownerName")}>
              {editMode ? (
                <input name="name" value={formData.name || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.name
              )}
            </KeyValue>
            <KeyValue label={t("supplier.businessName")}>
              {editMode ? (
                <input name="business_name" value={formData.business_name || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.business_name
              )}
            </KeyValue>
            <KeyValue label={t("supplier.description")}>
              {editMode ? (
                <textarea name="description" value={formData.description || ""} onChange={handleInputChange} className="site-input w-full min-h-[100px]" />
              ) : (
                profile.description || "—"
              )}
            </KeyValue>
            <KeyValue label={t("supplier.address")}>
              {editMode ? (
                <input name="address" value={formData.address || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.address
              )}
            </KeyValue>
            <div className="grid gap-4 sm:grid-cols-3">
              <KeyValue label={t("supplier.city")}>
                {editMode ? (
                  <input name="city" value={formData.city || ""} onChange={handleInputChange} className="site-input w-full" />
                ) : (
                  profile.city
                )}
              </KeyValue>
              <KeyValue label={t("supplier.state")}>
                {editMode ? (
                  <input name="state" value={formData.state || ""} onChange={handleInputChange} className="site-input w-full" />
                ) : (
                  profile.state
                )}
              </KeyValue>
              <KeyValue label={t("supplier.pincode")}>
                {editMode ? (
                  <input name="pincode" value={formData.pincode || ""} onChange={handleInputChange} className="site-input w-full" />
                ) : (
                  profile.pincode
                )}
              </KeyValue>
            </div>
            <KeyValue label={t("supplier.phone")}>
              {editMode ? (
                <input name="phone" value={formData.phone || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.phone
              )}
            </KeyValue>
            <KeyValue label={t("supplier.email")}>
              {editMode ? (
                <input name="email" type="email" value={formData.email || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.email || "—"
              )}
            </KeyValue>
            <KeyValue label={t("supplier.website")}>
              {editMode ? (
                <input name="website" type="url" value={formData.website || ""} onChange={handleInputChange} className="site-input w-full" />
              ) : (
                profile.website || "—"
              )}
            </KeyValue>
          </div>
        </Panel>

        <Panel className="p-6">
          <SectionHeading
            index="02"
            eyebrow={t("supplier.categories")}
            title={t("supplier.categoriesTitle")}
          />
          <div className="mt-6">
            {editMode ? (
              <div className="space-y-3">
                {[
                  "Cement & Aggregates",
                  "Steel & TMT Bars",
                  "Bricks & Blocks",
                  "Sand & Gravel",
                  "Paint & Coatings",
                  "Plumbing & Sanitary",
                  "Electrical & Wiring",
                  "Tiles & Flooring",
                  "Roofing & Waterproofing",
                  "Tools & Equipment",
                  "Safety & PPE",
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
                  <span className="text-[#9E958F] text-sm">No categories set</span>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-[#D9D0C3] dark:border-white/10">
            <SectionHeading
              index="03"
              eyebrow={t("supplier.verification")}
              title={t("supplier.verificationTitle")}
            />
            <div className="mt-4 flex items-center gap-4">
              {profile.is_verified ? (
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E3E8DE] text-[#485A43]">
                    <CheckCircle size={20} />
                  </div>
                  <div>
                    <p className="font-medium text-[#17140F] dark:text-[#F7F3EA]">
                      Verified Supplier
                    </p>
                    <p className="text-sm text-[#5E574C] dark:text-[#A79E91]">
                      Your business has been verified by Builderco
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2DED4] text-[#C94A25]">
                    <Package size={20} />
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

      {!isPreview && (
        <RatingReviewsDialog
          targetType="supplier"
          targetId={profile.id}
          targetName={profile.business_name || profile.name}
          open={reviewsOpen}
          onOpenChange={setReviewsOpen}
        />
      )}
    </PageShell>
  );
}