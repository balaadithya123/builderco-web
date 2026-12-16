import { Package, CreditCard, Users, ArrowUpRight, ChevronRight, MessageSquare, MapPin, Plus, ClipboardList, TrendingUp, Eye, CheckCircle2, Clock } from "lucide-react";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import { useViewer } from "@/lib/role";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, Tag, EmptyState } from "@/components/site/primitives";

type Enquiry = { id: string; customer_name: string; product_name: string; created_at: string; status: "new" | "quoted" | "closed" };
type DashboardData = {
  stats: { products: number; active_quotes: number; total_enquiries: number; catalogue_views: number };
  recent_enquiries: Enquiry[];
  supplier: { name: string; business_name: string; is_verified: boolean; categories: string[] } | null;
};

const previewData: DashboardData = {
  stats: { products: 24, active_quotes: 7, total_enquiries: 38, catalogue_views: 416 },
  supplier: { name: "R. Kumar", business_name: "Sri Sakthi Materials", is_verified: true, categories: ["Cement & Aggregates", "Steel & TMT Bars", "Sand & Gravel"] },
  recent_enquiries: [
    { id: "q1", customer_name: "Arun Prakash", product_name: "UltraTech Cement 50 kg · 40 bags", created_at: "2026-12-09T09:30:00Z", status: "new" },
    { id: "q2", customer_name: "Meena Constructions", product_name: "TMT Steel Bars 12 mm · 180 kg", created_at: "2026-12-09T07:15:00Z", status: "new" },
    { id: "q3", customer_name: "Vignesh R", product_name: "M-Sand · 2 units", created_at: "2026-12-08T13:40:00Z", status: "quoted" },
    { id: "q4", customer_name: "Lakshmi Homes", product_name: "River Sand · 3 units", created_at: "2026-12-08T10:20:00Z", status: "quoted" },
  ],
};

export default function SupplierDashboard() {
  const { t } = useLanguage();
  const { isPreview } = useViewer();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (isPreview && !session?.user) {
      setData(previewData);
      setLoading(false);
      return;
    }
    if (!session?.user) { setLoading(false); return; }
    setLoading(true);
    void (async () => {
      const headers = { Authorization: `Bearer ${session.access_token}` };
      try {
        let res = await fetch("/api/supplier/dashboard", { headers, cache: "no-store" });

        // Email-confirmation flow: the depot payload was parked at sign-up and
        // has not been created yet. Finish it on the first signed-in load.
        if (res.status === 404) {
          const pending = localStorage.getItem("builderco_pending_supplier");
          if (pending) {
            const created = await fetch("/api/suppliers/register", {
              method: "POST",
              headers: { ...headers, "Content-Type": "application/json" },
              body: pending,
            });
            if (created.ok) {
              localStorage.removeItem("builderco_pending_supplier");
              res = await fetch("/api/supplier/dashboard", { headers, cache: "no-store" });
            }
          }
        }

        const d: DashboardData | null = res.ok ? await res.json() : null;
        setData(d || (isPreview ? previewData : null));
      } catch {
        setData(isPreview ? previewData : null);
      } finally {
        setLoading(false);
      }
    })();
  }, [session, isPreview]);

  const supplier = data?.supplier || (isPreview ? previewData.supplier : null);
  const enquiries = data?.recent_enquiries || [];
  const stats = data?.stats || { products: 0, active_quotes: 0, total_enquiries: 0, catalogue_views: 0 };
  const newCount = enquiries.filter((item) => item.status === "new").length;

  return (
    <PageShell hideBack containerWidth="xl" contentPadding="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <section className="relative overflow-hidden rounded-[26px] bg-[#20251E] p-6 text-[#F7F3EA] sm:p-8 lg:p-10">
        <div className="site-grid absolute inset-0 opacity-15" />
        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-3"><span className="eyebrow text-[#D6B57E]">Supplier workspace</span>{supplier?.is_verified && <span className="inline-flex items-center gap-1 rounded-full border border-[#9FB79A]/30 bg-[#9FB79A]/10 px-2.5 py-1 text-[10px] font-semibold text-[#9FB79A]"><CheckCircle2 size={11} />Verified depot</span>}</div>
            <h1 className="mt-4 font-display text-5xl leading-none tracking-tight sm:text-6xl">{supplier?.business_name || "Your material depot"}</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-[#C8C3B8]">Track customer enquiries, keep your catalogue current and respond to quote requests from one desktop workspace.</p>
          </div>
          <div className="flex flex-wrap gap-3"><Link to="/supplier/catalogue" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#C94A25] px-5 text-xs font-bold text-white transition hover:bg-[#A93516]"><Plus size={15} />Add product</Link><Link to="/supplier/quotes" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-5 text-xs font-bold transition hover:bg-white/10"><MessageSquare size={15} />Open quotes{newCount > 0 && <span className="rounded-full bg-[#D6B57E] px-2 py-0.5 text-[#20251E]">{newCount}</span>}</Link></div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[{ label: "Catalogue products", value: stats.products, note: "Across 6 material groups", icon: Package, tone: "text-[#C94A25] bg-[#F2DED4] dark:bg-[#3A241C]" }, { label: "Open quotes", value: stats.active_quotes, note: `${newCount} awaiting your response`, icon: ClipboardList, tone: "text-[#485A43] bg-[#E3E8DE] dark:bg-[#1D2A1D] dark:text-[#9FB79A]" }, { label: "Total enquiries", value: stats.total_enquiries, note: "This month", icon: TrendingUp, tone: "text-[#A9844F] bg-[#F0E6D3] dark:bg-[#2D2519] dark:text-[#D6B57E]" }, { label: "Catalogue views", value: stats.catalogue_views, note: "From local customers", icon: Eye, tone: "text-[#17140F] bg-[#EAE4D8] dark:bg-[#22201C] dark:text-[#F7F3EA]" }].map(({ label, value, note, icon: Icon, tone }) => <Panel key={label} className="flex items-start justify-between"><div><p className="eyebrow text-[#5E574C] dark:text-[#A79E91]">{label}</p><p className="mt-3 font-display text-5xl leading-none">{loading ? "—" : value}</p><p className="mt-2 text-[11px] text-[#7A7265]">{note}</p></div><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}><Icon size={20} /></span></Panel>)}
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.55fr)]">
        <Panel padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#D9D0C3] p-5 dark:border-white/10 sm:p-6"><div><p className="eyebrow text-[#C94A25]">Latest activity</p><h2 className="mt-2 font-display text-3xl">Quote requests</h2></div><Link to="/supplier/quotes" className="btn-ghost">View all<ChevronRight size={14} /></Link></div>
          {enquiries.length === 0 ? <div className="p-6"><EmptyState icon={<MessageSquare size={22} />} title="No enquiries yet" description="New customer quote requests will appear here." /></div> : <div className="divide-y divide-[#D9D0C3] dark:divide-white/10">{enquiries.map((enquiry) => <Link to="/supplier/quotes" key={enquiry.id} className="group grid gap-3 p-5 transition hover:bg-[#F2EEE5] dark:hover:bg-[#22201C] sm:grid-cols-[minmax(0,1fr)_150px_100px_24px] sm:items-center sm:px-6"><div><p className="text-sm font-bold">{enquiry.customer_name}</p><p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">{enquiry.product_name}</p></div><span className="font-data text-[10px] text-[#7A7265]">{new Date(enquiry.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {new Date(enquiry.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span><Tag tone={enquiry.status === "new" ? "oxide" : enquiry.status === "quoted" ? "olive" : "default"}>{enquiry.status}</Tag><ArrowUpRight size={15} className="hidden text-[#9E958F] transition group-hover:text-[#C94A25] sm:block" /></Link>)}</div>}
        </Panel>

        <div className="space-y-6">
          <Panel>
            <p className="eyebrow text-[#C94A25]">Depot profile</p>
            <h2 className="mt-2 font-display text-3xl">Your public presence</h2>
            <div className="mt-5 flex items-center gap-3 rounded-xl bg-[#F2EEE5] p-4 dark:bg-[#11100D]"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#C94A25] font-display text-xl text-white">{(supplier?.business_name || "S").slice(0, 1)}</span><div className="min-w-0"><p className="truncate text-sm font-bold">{supplier?.business_name || "Complete your depot profile"}</p><p className="mt-0.5 flex items-center gap-1 text-xs text-[#5E574C] dark:text-[#A79E91]"><MapPin size={12} />Sriperumbudur, Tamil Nadu</p></div></div>
            <div className="mt-4 flex flex-wrap gap-2">{(supplier?.categories || []).map((category) => <Tag key={category}>{category}</Tag>)}</div>
            <Link to="/supplier/profile" className="btn-ghost mt-5 w-full">Edit depot profile<ArrowUpRight size={14} /></Link>
          </Panel>
          <Panel className="bg-[#F0E6D3] dark:bg-[#2D2519]">
            <Clock size={20} className="text-[#A9844F] dark:text-[#D6B57E]" /><h3 className="mt-3 font-display text-2xl">Respond while the job is active.</h3><p className="mt-2 text-xs leading-5 text-[#5E574C] dark:text-[#C8C3B8]">Customers typically contact two or three depots. A clear price, stock position and delivery time wins the conversation.</p><Link to="/supplier/quotes" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#A9844F] dark:text-[#D6B57E]">Review pending quotes<ArrowUpRight size={14} /></Link>
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}
