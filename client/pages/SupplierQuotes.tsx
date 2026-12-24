import { Search, MessageSquare, Phone, Send, MapPin, Package, Clock, CheckCircle2, XCircle, ChevronRight, UserRound } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import { useLanguage } from "@/lib/i18n";
import { useViewer } from "@/lib/role";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, Tag, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type QuoteStatus = "new" | "quoted" | "accepted" | "declined";
type QuoteRequest = { id: string; customer_name: string; customer_phone: string; product_name: string; product_category: string; quantity: number; delivery_pincode: string; notes: string | null; status: QuoteStatus; quoted_price: number | null; created_at: string };
const previewQuotes: QuoteRequest[] = [
  { id: "q1", customer_name: "Arun Prakash", customer_phone: "9876543210", product_name: "UltraTech Cement 50 kg", product_category: "Cement & Aggregates", quantity: 40, delivery_pincode: "602105", notes: "Need delivery to a villa site near Sriperumbudur. Ground-floor unloading preferred.", status: "new", quoted_price: null, created_at: "2026-12-09T09:30:00Z" },
  { id: "q2", customer_name: "Meena Constructions", customer_phone: "9898989898", product_name: "TMT Steel Bars 12 mm", product_category: "Steel & TMT Bars", quantity: 180, delivery_pincode: "602117", notes: "Please include transport and unloading in your quote.", status: "new", quoted_price: null, created_at: "2026-12-09T07:15:00Z" },
  { id: "q3", customer_name: "Vignesh R", customer_phone: "9765432108", product_name: "Washed M-Sand", product_category: "Sand & Gravel", quantity: 2, delivery_pincode: "600032", notes: "Delivery needed before Friday morning.", status: "quoted", quoted_price: 11200, created_at: "2026-12-08T13:40:00Z" },
  { id: "q4", customer_name: "Lakshmi Homes", customer_phone: "9654321087", product_name: "River Sand", product_category: "Sand & Gravel", quantity: 3, delivery_pincode: "600016", notes: null, status: "accepted", quoted_price: 19800, created_at: "2026-12-08T10:20:00Z" },
];

export default function SupplierQuotes() {
  const { t } = useLanguage();
  const { isPreview } = useViewer();
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | QuoteStatus>("all");
  const [search, setSearch] = useState("");
  const [session, setSession] = useState<any>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quotePrice, setQuotePrice] = useState("");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (isPreview && !session?.user) { setQuotes(previewQuotes); setSelectedId(previewQuotes[0].id); setLoading(false); return; }
    if (!session?.user) { setLoading(false); return; }
    setLoading(true);
    void fetch("/api/supplier/quotes", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" })
      .then(async (r) => (r.ok ? r.json() : []))
      .then((items) => { const list = Array.isArray(items) && items.length ? items : isPreview ? previewQuotes : []; setQuotes(list); if (list[0]) setSelectedId(list[0].id); })
      .catch(() => { setQuotes(isPreview ? previewQuotes : []); })
      .finally(() => setLoading(false));
  }, [session, isPreview]);

  const filtered = quotes.filter((q) => (filter === "all" || q.status === filter) && (!search || `${q.customer_name} ${q.product_name} ${q.customer_phone}`.toLowerCase().includes(search.toLowerCase())));
  const selected = quotes.find((q) => q.id === selectedId) || filtered[0] || null;

  const updateQuote = (id: string, patch: Partial<QuoteRequest>) => setQuotes((prev) => prev.map((q) => q.id === id ? { ...q, ...patch } : q));
  const submitQuote = () => { if (selected && Number(quotePrice) > 0) { updateQuote(selected.id, { status: "quoted", quoted_price: Number(quotePrice) }); setQuotePrice(""); } };

  return (
    <PageShell hideBack containerWidth="xl" contentPadding="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <SectionHeading index="01" eyebrow="Customer enquiries" title="Quote requests" description="Review the requirement, check delivery scope and respond with a clear price." aside={<div className="flex gap-2"><Tag tone="oxide">{quotes.filter((q) => q.status === "new").length} new</Tag><Tag tone="olive">{quotes.filter((q) => q.status === "quoted").length} awaiting decision</Tag></div>} />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9E958F]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customer or material..." className="site-input pl-10" /></div>
        <div className="flex gap-1 overflow-x-auto rounded-xl border border-[#D9D0C3] bg-[#FBF8F1] p-1 dark:border-white/10 dark:bg-[#181714]">{(["all", "new", "quoted", "accepted", "declined"] as const).map((item) => <button key={item} onClick={() => setFilter(item)} className={cn("rounded-lg px-3 py-2 text-xs font-semibold capitalize transition", filter === item ? "bg-[#17140F] text-white dark:bg-[#F7F3EA] dark:text-[#17140F]" : "text-[#5E574C] dark:text-[#A79E91]")}>{item}</button>)}</div>
      </div>

      <div className="mt-5 grid min-h-[620px] gap-5 lg:grid-cols-[390px_minmax(0,1fr)]">
        <Panel padded={false} className="overflow-hidden">
          <div className="border-b border-[#D9D0C3] bg-[#F8F5EE] px-5 py-3 font-data text-[10px] uppercase tracking-widest text-[#7A7265] dark:border-white/10 dark:bg-[#11100D]">{filtered.length} requests</div>
          {loading ? <div className="space-y-3 p-4">{[1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-[#EAE4D8]" />)}</div> : filtered.length === 0 ? <div className="p-5"><EmptyState icon={<MessageSquare size={22} />} title="No quote requests" description="Try a different filter or search." /></div> : <div className="max-h-[680px] divide-y divide-[#D9D0C3] overflow-y-auto dark:divide-white/10">{filtered.map((quote) => <button key={quote.id} onClick={() => setSelectedId(quote.id)} className={cn("w-full p-5 text-left transition", selected?.id === quote.id ? "bg-[#F2DED4]/60 dark:bg-[#3A241C]/35" : "hover:bg-[#F8F5EE] dark:hover:bg-[#22201C]")}><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-bold">{quote.customer_name}</p><p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">{quote.product_name} · Qty {quote.quantity}</p></div><Tag tone={quote.status === "new" ? "oxide" : quote.status === "quoted" ? "olive" : quote.status === "accepted" ? "ink" : "default"}>{quote.status}</Tag></div><div className="mt-3 flex items-center justify-between"><span className="font-data text-[10px] text-[#7A7265]">{new Date(quote.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>{quote.quoted_price ? <span className="font-data text-xs font-semibold">₹{quote.quoted_price.toLocaleString("en-IN")}</span> : <span className="text-[10px] font-semibold text-[#C94A25]">Needs your price</span>}</div></button>)}</div>}
        </Panel>

        {selected ? <Panel padded={false} className="overflow-hidden">
          <div className="flex flex-col justify-between gap-4 border-b border-[#D9D0C3] p-6 dark:border-white/10 sm:flex-row sm:items-center"><div className="flex items-center gap-4"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F2DED4] font-display text-xl text-[#C94A25] dark:bg-[#3A241C]">{selected.customer_name.slice(0, 1)}</span><div><h2 className="font-display text-3xl">{selected.customer_name}</h2><p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">Request #{selected.id.toUpperCase()} · {new Date(selected.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p></div></div><Tag tone={selected.status === "new" ? "oxide" : selected.status === "quoted" ? "olive" : "ink"}>{selected.status}</Tag></div>
          <div className="grid gap-6 p-6 sm:grid-cols-2">
            <div className="rounded-xl border border-[#D9D0C3] p-5 dark:border-white/10"><p className="eyebrow text-[#7A7265]">Material requested</p><div className="mt-4 flex items-start gap-3"><Package size={20} className="text-[#C94A25]" /><div><p className="text-sm font-bold">{selected.product_name}</p><p className="mt-1 text-xs text-[#5E574C]">{selected.product_category}</p></div></div><div className="mt-5 flex items-end justify-between border-t border-[#D9D0C3] pt-4 dark:border-white/10"><span className="text-xs text-[#5E574C]">Quantity</span><span className="font-display text-3xl">{selected.quantity}</span></div></div>
            <div className="rounded-xl border border-[#D9D0C3] p-5 dark:border-white/10"><p className="eyebrow text-[#7A7265]">Delivery & contact</p><div className="mt-4 space-y-4"><div className="flex items-center gap-3"><MapPin size={17} className="text-[#C94A25]" /><div><p className="text-xs text-[#5E574C]">Delivery pincode</p><p className="font-data text-sm font-semibold">{selected.delivery_pincode}</p></div></div><div className="flex items-center gap-3"><UserRound size={17} className="text-[#C94A25]" /><div><p className="text-xs text-[#5E574C]">Customer phone</p><p className="font-data text-sm font-semibold">{selected.customer_phone}</p></div></div></div><div className="mt-5 flex gap-2">
              <a
                onClick={(e) => {
                  e.preventDefault();
                  const telHref = dialProfile(selected.customer_phone);
                  if (telHref) window.location.href = telHref;
                  else { const notice = showDummyProfileNotice(selected.customer_phone); if (notice) alert(notice); }
                }}
                className="btn-ghost flex-1"><Phone size={14} />Call</a>
              <a
                onClick={(e) => {
                  e.preventDefault();
                  const waHref = whatsappProfile(selected.customer_phone, `Hi, I found you on Builderco.`);
                  if (waHref) window.open(waHref, "_blank", "noopener,noreferrer");
                  else { const notice = showDummyProfileNotice(selected.customer_phone); if (notice) alert(notice); }
                }}
                className="btn-ghost flex-1"><MessageSquare size={14} />WhatsApp</a>
            </div></div>
          </div>
          <div className="px-6"><div className="rounded-xl bg-[#F2EEE5] p-5 dark:bg-[#11100D]"><p className="eyebrow text-[#7A7265]">Customer notes</p><p className="mt-2 text-sm leading-6 text-[#5E574C] dark:text-[#A79E91]">{selected.notes || "No additional delivery notes provided."}</p></div></div>
          <div className="p-6">
            {selected.status === "new" && <div className="rounded-xl border border-[#C94A25]/30 bg-[#F2DED4]/45 p-5 dark:bg-[#3A241C]/25"><p className="eyebrow text-[#C94A25]">Your response</p><h3 className="mt-2 font-display text-2xl">Send a clear, all-in quote.</h3><p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">Include material, transport and unloading where possible.</p><div className="mt-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><span className="absolute left-4 top-1/2 -translate-y-1/2 font-data text-sm">₹</span><input type="number" min="1" value={quotePrice} onChange={(e) => setQuotePrice(e.target.value)} placeholder="Total quote amount" className="site-input pl-8" /></div><button onClick={submitQuote} disabled={!quotePrice} className="btn-oxide disabled:opacity-50"><Send size={15} />Send quote</button></div></div>}
            {selected.status === "quoted" && <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#485A43]/30 bg-[#E3E8DE]/60 p-5 dark:bg-[#1D2A1D] sm:flex-row sm:items-center"><div><p className="eyebrow text-[#485A43] dark:text-[#9FB79A]">Quote sent</p><p className="mt-1 font-display text-3xl">₹{selected.quoted_price?.toLocaleString("en-IN")}</p><p className="text-xs text-[#5E574C] dark:text-[#A79E91]">Waiting for the customer's decision.</p></div><div className="flex gap-2"><button onClick={() => updateQuote(selected.id, { status: "accepted" })} className="btn-ghost"><CheckCircle2 size={14} />Mark accepted</button><button onClick={() => updateQuote(selected.id, { status: "declined" })} className="btn-ghost text-rose-600"><XCircle size={14} />Declined</button></div></div>}
            {selected.status === "accepted" && <div className="flex items-center gap-4 rounded-xl bg-[#E3E8DE] p-5 text-[#485A43] dark:bg-[#1D2A1D] dark:text-[#9FB79A]"><CheckCircle2 size={26} /><div><p className="font-display text-2xl">Quote accepted</p><p className="text-xs">Coordinate delivery directly with the customer.</p></div></div>}
            {selected.status === "declined" && <div className="flex items-center gap-4 rounded-xl bg-[#EAE4D8] p-5 text-[#5E574C] dark:bg-[#22201C] dark:text-[#A79E91]"><XCircle size={26} /><div><p className="font-display text-2xl">Request declined</p><p className="text-xs">This enquiry is closed.</p></div></div>}
          </div>
        </Panel> : <Panel><EmptyState icon={<ChevronRight size={24} />} title="Select a request" description="Choose a customer enquiry to review and respond." /></Panel>}
      </div>
    </PageShell>
  );
}
