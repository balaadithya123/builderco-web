import { useEffect, useState, useMemo } from "react";
import { MapPin, Search, Filter, X, Star, Truck, MapPin as MapPinIcon, Phone, MessageSquare, ChevronDown, Building2, Package } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useLanguage } from "@/lib/i18n";
import { seedSuppliers } from "@/data/seed";
import { isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import PageShell from "@/components/PageShell";
import { SectionHeading, Tag, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";
import { formatRupees } from "@/lib/passbook";
import { Card, CardHeader, CardAvatar, CardTitle, CardMeta, CardBadge, CardSection, CardRow, CardChip, CardBody, CardFooter, CardAction } from "@/components/site/primitives";

const MATERIAL_CATEGORIES = [
  "All",
  "Cement & Aggregates",
  "Steel & TMT Bars",
  "Sand & Gravel",
  "Bricks & Blocks",
  "Paint & Coatings",
  "Plumbing & Sanitary",
  "Electrical & Wiring",
  "Tiles & Flooring",
  "Roofing & Waterproofing",
  "Tools & Equipment",
  "Safety & PPE",
];

export default function Materials() {
  const { t, translateCategory } = useLanguage();
  const navigate = useNavigate();
  const [suppliers] = useState(seedSuppliers);
  const [category, setCategory] = useState("All");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const catMatch = category === "All" || s.category === category;
      const cityMatch = !city || s.city.toLowerCase().includes(city.toLowerCase()) || s.area.toLowerCase().includes(city.toLowerCase());
      const pinMatch = !pincode || s.service_pincodes?.some((p) => p.startsWith(pincode));
      return catMatch && cityMatch && pinMatch;
    });
  }, [suppliers, category, city, pincode]);

  const hasActiveFilters = category !== "All" || city || pincode;

  return (
    <PageShell hideBack containerWidth="xl" contentPadding="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Hero Section */}
      <section className="mb-8 rounded-[26px] bg-gradient-to-br from-[#C94A25] via-[#A93516] to-[#8B2D12] p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow text-white/80">{t("materials.eyebrow")}</span>
            <h1 className="mt-2 font-display text-3xl text-white sm:text-4xl">{t("materials.title")}</h1>
            <p className="mt-2 max-w-xl text-sm text-white/90">{t("materials.sub")}</p>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/supplier/register" className="btn-ghost border-white/40 text-white hover:bg-white/10">
              Become a Supplier
            </Link>
          </div>
        </div>
      </section>

      {/* Search & Filters Bar */}
      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-1 gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[280px]">
            <MapPinIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#9E958F]" />
            <input
              type="search"
              placeholder={t("materials.cityPlaceholder")}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="site-input pl-10"
            />
          </div>
          <div className="relative w-full sm:w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#9E958F]" />
            <input
              type="search"
              placeholder={t("materials.pincodePlaceholder")}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="site-input pl-10"
              maxLength={6}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={cn("inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition", hasActiveFilters ? "border-[#C94A25] bg-[#F2DED4] text-[#C94A25] dark:bg-[#3A241C]" : "border-[#D9D0C3] bg-white text-[#5E574C] hover:border-[#C94A25]/50 dark:border-white/10 dark:bg-[#181714] dark:text-[#A79E91]")}
          >
            <Filter size={16} />
            <span>Filters</span>
            {hasActiveFilters && <span className="h-1.5 w-1.5 rounded-full bg-[#C94A25]" />}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => { setCategory("All"); setCity(""); setPincode(""); }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C94A25]/30 bg-[#F2DED4] px-3 py-2.5 text-sm font-semibold text-[#C94A25] transition hover:bg-[#C94A25] hover:text-white"
            >
              <X size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="mt-4 flex flex-wrap gap-2 overflow-x-auto pb-2" role="group" aria-label="Material categories">
        {MATERIAL_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition whitespace-nowrap",
              category === cat
                ? "bg-[#C94A25] text-white shadow-sm"
                : "border-2 border-[#D9D0C3] bg-white text-[#5E574C] hover:border-[#C94A25]/50 dark:border-[#3a3630] dark:bg-[#1a1815] dark:text-[#A79E91]"
            )}
          >
            {cat === "All" ? <Package size={14} /> : null}
            {translateCategory(cat)}
          </button>
        ))}
      </div>

      {/* Advanced Filters Panel */}
      {showFilters && (
        <div className="mt-4 card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[#17140F] dark:text-[#F7F3EA]">Refine results</h3>
            <button type="button" onClick={() => { setCategory("All"); setCity(""); setPincode(""); setShowFilters(false); }} className="text-xs font-bold text-[#C94A25] hover:underline">Clear all</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-[#5E574C] dark:text-[#A79E91] mb-1.5">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="site-input">
                {MATERIAL_CATEGORIES.map((cat) => <option key={cat} value={cat}>{translateCategory(cat)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5E574C] dark:text-[#A79E91] mb-1.5">City / Area</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Chennai, Bangalore" className="site-input" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5E574C] dark:text-[#A79E91] mb-1.5">Delivery Pincode</label>
              <input value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit pincode" className="site-input" maxLength={6} />
            </div>
          </div>
        </div>
      )}

      {/* Supplier Grid */}
      <div className="mt-8">
        {filteredSuppliers.length === 0 ? (
          <EmptyState icon={<Building2 size={24} />} title="No suppliers found" description="Try adjusting your filters or search in a different area." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSuppliers.map((supplier) => (
              <MaterialSupplierCard key={supplier.id} supplier={supplier} translateCategory={translateCategory} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

function MaterialSupplierCard({ supplier, translateCategory }: { supplier: typeof seedSuppliers[0]; translateCategory: (cat: string) => string }) {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <Card className="group relative isolate flex flex-col cursor-pointer">
      <Link
        to={`/materials/${supplier.id}`}
        aria-label={`View ${supplier.name} profile`}
        className="absolute inset-0 z-10 rounded-2xl"
      />
      <CardHeader>
        <div className="flex min-w-0 items-center gap-3">
          <CardAvatar className="h-12 w-12 rounded-xl bg-[#E3E8DE] text-[#485A43] dark:bg-[#1D2A1D] dark:text-[#9FB79A]">
            <Package size={22} />
          </CardAvatar>
          <div className="min-w-0">
            <CardTitle title={supplier.name}>{supplier.name}</CardTitle>
            <CardMeta>{translateCategory(supplier.category)}</CardMeta>
          </div>
        </div>
        <CardBadge>
          <Tag tone="olive" className="shrink-0"><Star size={12} className="mr-1" /> {supplier.rating.toFixed(1)}</Tag>
        </CardBadge>
      </CardHeader>

      <CardSection>
        <CardRow>
          <MapPin size={12} className="text-[#C94A25]" />
          <span className="truncate">{supplier.area}, {supplier.city}</span>
        </CardRow>

        <CardRow>
          <CardChip variant="distance">
            <Truck size={10} className="text-[#C94A25]" />
            {supplier.delivery_radius_km} km radius
          </CardChip>
          <CardChip variant="neutral">
            <Building2 size={10} className="text-[#C94A25]" />
            {supplier.products.length} products
          </CardChip>
        </CardRow>
      </CardSection>

      <CardSection divider={true}>
        <p className="eyebrow text-[#7A7265] dark:text-[#B8B3AB]">Featured products</p>
        <div className="mt-3 space-y-2 max-h-40 overflow-y-auto">
          {supplier.products.slice(0, 3).map((product) => (
            <div key={product.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate text-[#17140F] dark:text-[#F7F3EA]">{product.name}</span>
              <span className="font-data text-sm font-semibold text-[#C94A25] shrink-0">{formatRupees(product.indicative_price)} <span className="font-normal text-[#7A7265]">/ {product.unit}</span></span>
            </div>
          ))}
          {supplier.products.length > 3 && (
            <span className="text-xs font-semibold text-[#C94A25] hover:underline cursor-pointer">+{supplier.products.length - 3} more products</span>
          )}
        </div>
      </CardSection>

      <CardBody className="flex-1">
        <div className="flex items-center justify-between gap-3 text-xs text-[#7A7265] dark:text-[#B8B3AB]">
          <span className="truncate">Contact: {supplier.contact_name}</span>
          <Tag tone="default">Verified depot</Tag>
        </div>
      </CardBody>

      <CardFooter className="relative z-20">
        <CardAction variant="whatsapp" onClick={(e) => {
          e.preventDefault();
          const waHref = whatsappProfile(supplier.phone, `Hi, I found you on Builderco. Are you available for supplier work?`);
          if (waHref) window.open(waHref, "_blank", "noopener,noreferrer");
          else { const notice = showDummyProfileNotice(supplier.phone); if (notice) alert(notice); }
        }} aria-label={`Message ${supplier.name} on WhatsApp`}>
          <MessageSquare size={14} />{t("card.whatsapp")}
        </CardAction>
        <CardAction variant="call" onClick={(e) => {
          e.preventDefault();
          const telHref = dialProfile(supplier.phone);
          if (telHref) window.location.href = telHref;
          else { const notice = showDummyProfileNotice(supplier.phone); if (notice) alert(notice); }
        }} aria-label={`Call ${supplier.name}`}>
          <Phone size={14} />{t("card.call")}
        </CardAction>
      </CardFooter>
    </Card>
  );
}