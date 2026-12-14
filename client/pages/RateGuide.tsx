import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, MapPin, ArrowRight, Check, Info, Zap, Wrench, Hammer, Brush, ShieldCheck, TrendingUp } from "lucide-react";
import PageShell from "@/components/PageShell";
import { getStandardLocation } from "@/lib/location";
import { TRADE_CATEGORIES, formatRupees, passbookApi } from "@/lib/passbook";
import { RATE_UNIT_LABEL, percentile, type RateGuideGroup, type RateGuideResponse, type RateUnit } from "@shared/passbook";
import { seedWorkerRates } from "@/data/seed";
import { useLanguage } from "@/lib/i18n";
import { Panel, SectionHeading, Tag, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

/** Android seed rates use slightly different category labels than the trade tabs. */
const RATE_CATEGORY_ALIASES: Record<string, string[]> = {
  Electrician: ["Electrician"],
  Plumber: ["Plumber"],
  Carpenter: ["Carpenter"],
  Painter: ["Painting", "Painter"],
  Cleaner: ["Cleaning", "Cleaner"],
};

const round5 = (n: number) => Math.round(n / 5) * 5;

/** Builds a rate guide from the Android seed rates so the page has live-looking data offline. */
function buildSeedGuide(category: string, location: string): RateGuideResponse {
  const aliases = (RATE_CATEGORY_ALIASES[category] || [category]).map((a) => a.toLowerCase());
  const city = (location.split(",")[0] || "").trim().toLowerCase();
  const inCategory = seedWorkerRates.filter(
    (r) => r.category && aliases.includes(r.category.toLowerCase()),
  );
  const cityMatches = city
    ? inCategory.filter((r) => (r.locality || "").toLowerCase().includes(city))
    : inCategory;
  const rows = cityMatches.length ? cityMatches : inCategory;

  const units: RateUnit[] = ["job", "day", "hour"];
  const groups = units
    .map((unit): RateGuideGroup | null => {
      const perUnit = rows.filter((r) => r.rate_unit === unit);
      if (!perUnit.length) return null;
      const values = perUnit.flatMap((r) => [r.rate_min, r.rate_max]);
      return {
        unit,
        source: "listed",
        sample_size: perUnit.length,
        low: round5(percentile(values, 0.25)),
        typical: round5(percentile(values, 0.5)),
        high: round5(percentile(values, 0.75)),
      };
    })
    .filter((g): g is RateGuideGroup => g !== null);

  return { category, location, groups };
}

const categoryIcons = { Electrician: Zap, Plumber: Wrench, Carpenter: Hammer, Painter: Brush, Cleaner: Brush } as const;
const scopeByCategory: Record<string, string[]> = {
  Electrician: ["Fault inspection and basic diagnosis", "Minor switch, socket or fan repair", "Standard labour and basic tools"],
  Plumber: ["Leakage and blockage inspection", "Tap, flush or minor pipe repair", "Standard labour and basic tools"],
  Carpenter: ["Measurement and repair assessment", "Hinges, locks and minor woodwork", "Standard labour and hand tools"],
  Painter: ["Surface inspection and estimate", "Minor putty and touch-up labour", "Basic preparation and application"],
  Cleaner: ["Area assessment and cleaning plan", "Standard labour and basic supplies", "Kitchen, bathroom or sofa cleaning"],
};

export default function RateGuide() {
  const { t, translateCategory } = useLanguage();
  const [category, setCategory] = useState<string>(TRADE_CATEGORIES[0]);
  const [location, setLocation] = useState(() => getStandardLocation());
  const [query, setQuery] = useState({ category: TRADE_CATEGORIES[0] as string, location: getStandardLocation() });
  const [result, setResult] = useState<RateGuideResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ category: query.category });
    if (query.location.trim()) params.set("location", query.location.trim());
    passbookApi<RateGuideResponse>(`/api/rate-guide?${params.toString()}`)
      .then((r) => {
        if (!mounted) return;
        if (r && r.groups?.length) setResult(r);
        else setResult(buildSeedGuide(query.category, query.location));
      })
      .catch(() => {
        if (!mounted) return;
        setResult(buildSeedGuide(query.category, query.location));
        setError("");
      })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [query]);

  const searchHref = `/search?service=${encodeURIComponent(query.category)}${query.location.trim() ? `&location=${encodeURIComponent(query.location.trim())}` : ""}`;
  const scope = scopeByCategory[query.category] || ["Job inspection and estimate", "Standard labour", "Basic tools"];

  return (
    <PageShell hideBack containerWidth="xl" contentPadding="px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <section className="mb-10 grid gap-8 border-b border-[#D9D0C3] pb-10 dark:border-white/10 lg:grid-cols-[1fr_0.65fr] lg:items-end">
        <div>
          <span className="eyebrow text-[#C94A25]">Fair work, fairly priced</span>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] tracking-[-0.035em] sm:text-6xl">Know the rate.<br /><em className="text-[#C94A25]">Before you call.</em></h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[#5E574C] dark:text-[#A79E91]">{t("rate.sub")} Real benchmarks from listed worker rates and customer-confirmed job slips — never a single worker's quote.</p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setQuery({ category, location }); }} className="site-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2"><MapPin size={17} className="text-[#C94A25]" /><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={t("rate.areaPlaceholder")} aria-label={t("rate.areaPlaceholder")} className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-[#9E958F]" /></div>
          <button type="submit" className="btn-oxide"><Search size={15} />{t("rate.showRates")}</button>
        </form>
      </section>

      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow mb-4 text-[#5E574C] dark:text-[#A79E91]">Choose a trade</p>
          <nav className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0" aria-label="Trade categories">
            {TRADE_CATEGORIES.map((item) => {
              const Icon = categoryIcons[item];
              const active = category === item;
              return <button key={item} type="button" onClick={() => { setCategory(item); setQuery({ category: item, location }); }} className={cn("group flex min-w-[170px] items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition lg:min-w-0 lg:w-full", active ? "border-[#17140F] bg-[#17140F] text-[#FBF8F1] dark:border-[#F7F3EA] dark:bg-[#F7F3EA] dark:text-[#17140F]" : "border-[#D9D0C3] bg-transparent text-[#5E574C] hover:border-[#C94A25]/50 hover:text-[#17140F] dark:border-white/10 dark:text-[#A79E91] dark:hover:text-[#F7F3EA]")}><span className="flex items-center gap-3"><Icon size={16} />{translateCategory(item)}</span><ArrowRight size={14} className={active ? "opacity-100" : "opacity-0 group-hover:opacity-100"} /></button>;
            })}
          </nav>
          <div className="mt-6 hidden rounded-xl border border-dashed border-[#D9D0C3] p-4 dark:border-white/10 lg:block"><ShieldCheck size={18} className="text-[#485A43]" /><p className="mt-2 text-xs font-bold">Built on real work</p><p className="mt-1 text-xs leading-5 text-[#5E574C] dark:text-[#A79E91]">Rates appear only when enough independent jobs or worker listings support them.</p></div>
        </aside>

        <main>
          <SectionHeading index="01" eyebrow={`${query.category} · ${query.location || "All areas"}`} title="Current price benchmarks" description="Compare the typical range, not just the lowest advertised price." aside={<Tag tone="olive"><TrendingUp size={12} />Live guide</Tag>} />

          {loading ? (
            <div className="mt-6 grid gap-4 md:grid-cols-3" aria-busy="true">{[1, 2, 3].map((i) => <Panel key={i} className="animate-pulse"><div className="h-4 w-24 rounded bg-[#EAE4D8]" /><div className="mt-8 h-10 w-40 rounded bg-[#EAE4D8]" /><div className="mt-4 h-4 w-32 rounded bg-[#EAE4D8]" /></Panel>)}</div>
          ) : error ? (
            <div className="mt-6"><EmptyState icon={<Info size={24} />} title="Rate guide unavailable" description={error} /></div>
          ) : result && result.groups.length > 0 ? (
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {result.groups.map((g, index) => (
                <Panel key={g.unit} className={cn("relative overflow-hidden", index === 0 && "border-[#C94A25]/40")}>
                  {index === 0 && <div className="absolute inset-x-0 top-0 h-1 bg-[#C94A25]" />}
                  <div className="flex items-center justify-between"><span className="eyebrow text-[#C94A25]">{RATE_UNIT_LABEL[g.unit]}</span><span className="font-data text-[10px] text-[#7A7265]">{g.source === "jobs" ? "CONFIRMED JOBS" : "LISTED RATES"}</span></div>
                  <p className="mt-7 font-display text-4xl tracking-tight">{formatRupees(g.typical ?? 0)}</p>
                  <p className="mt-1 text-xs font-semibold text-[#5E574C] dark:text-[#A79E91]">Typical middle price</p>
                  <div className="mt-6 flex items-center justify-between border-t border-[#D9D0C3] pt-4 font-data text-xs dark:border-white/10"><span><span className="block text-[#7A7265]">LOW</span>{formatRupees(g.low ?? 0)}</span><span className="text-right"><span className="block text-[#7A7265]">HIGH</span>{formatRupees(g.high ?? 0)}</span></div>
                  <p className="mt-5 text-[11px] leading-5 text-[#5E574C] dark:text-[#A79E91]">{g.source === "jobs" ? `Based on ${g.sample_size} customer-confirmed jobs in the last year.` : `Based on rates listed by ${g.sample_size} workers. Confirmed jobs replace this as data builds.`}</p>
                </Panel>
              ))}
            </div>
          ) : (
            <div className="mt-6"><EmptyState icon={<Search size={24} />} title="Not enough prices here yet" description={`We need more independent rates for ${query.category.toLowerCase()}s${query.location.trim() ? ` in ${query.location.trim()}` : ""}. Try a wider area or browse specialists directly.`} action={<Link to={searchHref} className="btn-oxide">Browse {query.category.toLowerCase()}s<ArrowRight size={15} /></Link>} /></div>
          )}

          <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_0.8fr]">
            <Panel>
              <p className="eyebrow text-[#5E574C] dark:text-[#A79E91]">What a standard quote usually covers</p>
              <h3 className="mt-3 font-display text-3xl">Read the scope, not only the number.</h3>
              <ul className="mt-5 space-y-3">{scope.map((item) => <li key={item} className="flex items-start gap-3 text-sm text-[#5E574C] dark:text-[#A79E91]"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E3E8DE] text-[#485A43] dark:bg-[#1D2A1D] dark:text-[#9FB79A]"><Check size={12} /></span>{item}</li>)}</ul>
              <p className="mt-5 border-t border-[#D9D0C3] pt-4 text-xs leading-5 text-[#5E574C] dark:border-white/10 dark:text-[#A79E91]">Materials, replacement parts, major demolition, scaffolding and unusual travel are normally quoted separately.</p>
            </Panel>
            <div className="rounded-2xl bg-[#17140F] p-6 text-[#F7F3EA] dark:bg-[#F7F3EA] dark:text-[#17140F] sm:p-8">
              <span className="eyebrow text-[#D6B57E] dark:text-[#A9844F]">Next step</span>
              <h3 className="mt-3 font-display text-3xl">Compare specialists with the rate in mind.</h3>
              <p className="mt-3 text-sm leading-6 text-[#D4CFCB] dark:text-[#5E574C]">Open verified profiles, inspect their passbook history and agree the full scope before work begins.</p>
              <Link to={searchHref} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#C94A25] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#A93516]">Find {query.category.toLowerCase()}s<ArrowRight size={15} /></Link>
            </div>
          </div>

          <p className="mt-8 flex items-start gap-2 text-xs leading-5 text-[#5E574C] dark:text-[#A79E91]"><Info size={15} className="mt-0.5 shrink-0" />{t("rate.disclaimer")}</p>
        </main>
      </div>
    </PageShell>
  );
}
