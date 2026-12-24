import { Search, Filter, ChevronDown, Star, Phone, MessageSquare, MapPin, Clock } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import { useLanguage } from "@/lib/i18n";
import PageShell from "@/components/PageShell";
import { Panel, Tag, SectionHeading, EmptyState } from "@/components/site/primitives";
import { seedCallbacks } from "@/data/seed";
import { cn } from "@/lib/utils";

type Lead = {
  id: string;
  customer_name: string;
  customer_phone: string;
  service_needed: string;
  preferred_time: string | null;
  notes_location: string | null;
  status: "new" | "contacted" | "saved" | "closed";
  created_at: string;
  is_saved: boolean;
};

/** Android seed callback requests mapped to the lead shape so the inbox previews with data. */
const seedLeads: Lead[] = seedCallbacks.map((cb) => ({
  id: cb.id,
  customer_name: cb.customer_name,
  customer_phone: cb.customer_phone,
  service_needed: cb.service_needed,
  preferred_time: cb.preferred_time,
  notes_location: cb.notes,
  status: cb.status as Lead["status"],
  created_at: cb.created_at,
  is_saved: cb.status === "saved",
}));

export default function LeadsPage() {
  const { t } = useLanguage();
  const [leads, setLeads] = useState<Lead[]>(seedLeads);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "new" | "contacted" | "saved">("all");
  const [search, setSearch] = useState("");
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void fetch("/api/leads", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : []))
      .then((data: Lead[]) => setLeads(Array.isArray(data) && data.length ? data : seedLeads))
      .catch(() => setLeads(seedLeads))
      .finally(() => setLoading(false));
  }, [session]);

  const filteredLeads = leads
    .filter((l) => (filter === "all" ? true : l.status === filter))
    .filter((l) =>
      search
        ? l.customer_name.toLowerCase().includes(search.toLowerCase()) ||
          l.customer_phone.includes(search) ||
          l.service_needed.toLowerCase().includes(search.toLowerCase())
        : true,
    );

  const handleStatusChange = async (id: string, status: Lead["status"]) => {
    if (!session) return;
    void fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status }),
    }).then(() =>
      setLeads((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status } : l)),
      ),
    );
  };

  const toggleSave = async (id: string, current: boolean) => {
    if (!session) return;
    void fetch(`/api/leads/${id}/save`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ save: !current }),
    }).then(() =>
      setLeads((prev) =>
        prev.map((l) => (l.id === id ? { ...l, is_saved: !current } : l)),
      ),
    );
  };

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <PageShell headerTitle={t("leads.title")} containerWidth="lg">
      <SectionHeading
        eyebrow={t("leads.eyebrow")}
        title={t("leads.title")}
        description={t("leads.sub")}
      />

      <div className="flex flex-col gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#9E958F]" />
          <input
            type="search"
            placeholder={t("leads.searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="site-input pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "new", "contacted", "saved"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "site-tab",
                filter === f ? "site-tab-active" : "",
              )}
            >
              {t(`leads.${f}`)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[...Array(5)].map((_, i) => (
            <Panel key={i} className="animate-pulse">
              <div className="flex items-center justify-between">
                <div className="h-5 w-48 bg-[#EAE2DC] dark:bg-white/10 rounded animate-pulse" />
                <div className="h-5 w-24 bg-[#EAE2DC] dark:bg-white/10 rounded animate-pulse" />
              </div>
            </Panel>
          ))}
        </div>
      ) : filteredLeads.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} />}
          title={t(`leads.empty${filter === "saved" ? "Saved" : filter === "all" ? "All" : "Title"}`)}
          description={t(`leads.empty${filter === "saved" ? "Saved" : filter === "all" ? "All" : filter === "new" ? "All" : "Title"}`)}
        />
      ) : (
        <div className="space-y-4">
          {filteredLeads.map((lead) => (
            <Panel
              key={lead.id}
              hover
              className="p-5 sm:p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap mb-2">
                    <h3 className="font-semibold text-[#17140F] dark:text-[#F7F3EA] truncate">
                      {lead.customer_name}
                    </h3>
                    <Tag tone={lead.status === "new" ? "oxide" : lead.status === "contacted" ? "olive" : "ink"}>
                      {t(`leads.${lead.status}`)}
                    </Tag>
                    <span className="font-data text-xs text-[#9E958F]">
                      {formatTime(lead.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-[#5E574C] dark:text-[#A79E91]">
                    {lead.service_needed}
                  </p>
                  {lead.preferred_time && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
                      <Clock size={14} />
                      <span>{t("leads.preferredTime")}: {lead.preferred_time}</span>
                    </div>
                  )}
                  {lead.notes_location && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
                      <MapPin size={14} />
                      <span>{lead.notes_location}</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleStatusChange(lead.id, lead.status === "new" ? "contacted" : "new")}
                      className="btn-ghost text-xs"
                    >
                      {lead.status === "new" ? t("leads.markContacted") : t("leads.new")}
                    </button>
                    <button
                      onClick={() => toggleSave(lead.id, lead.is_saved)}
                      className={cn(
                        "site-chip",
                        lead.is_saved && "site-chip-oxide",
                      )}
                    >
                      <Star size={12} className={lead.is_saved ? "fill-current" : ""} />
                      {lead.is_saved ? t("leads.saved") : t("leads.save")}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      onClick={(e) => {
                        e.preventDefault();
                        const telHref = dialProfile(lead.customer_phone);
                        if (telHref) window.location.href = telHref;
                        else { const notice = showDummyProfileNotice(lead.customer_phone); if (notice) alert(notice); }
                      }}
                      className="btn-oxide text-xs"
                    >
                      <Phone size={14} />
                      {lead.customer_phone}
                    </a>
                    <a
                      onClick={(e) => {
                        e.preventDefault();
                        const waHref = whatsappProfile(
                          lead.customer_phone,
                          `Hi, I found you on Builderco. Are you available for ${lead.service_needed}?`
                        );
                        if (waHref) window.open(waHref, "_blank", "noopener,noreferrer");
                        else {
                          const notice = showDummyProfileNotice(lead.customer_phone);
                          if (notice) alert(notice);
                        }
                      }}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost text-xs"
                    >
                      <MessageSquare size={14} />
                      WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </PageShell>
  );
}