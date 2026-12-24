import { Calendar, Clock, MapPin, Phone, MessageSquare, CheckCircle, AlertCircle, XCircle, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import { useLanguage } from "@/lib/i18n";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, EmptyState, Tag } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type Booking = {
  id: string;
  worker_id: string;
  worker_name: string;
  worker_avatar: string | null;
  worker_trade: string;
  worker_phone: string;
  scheduled_at: string;
  duration_minutes: number;
  address: string;
  status: "confirmed" | "pending" | "completed" | "cancelled";
  notes: string | null;
};

export default function BookingsPage() {
  const { t } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "upcoming" | "past">("upcoming");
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
    void fetch("/api/bookings", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : []))
      .then((data: Booking[]) => setBookings(data))
      .catch(() => setBookings([]))
      .finally(() => setLoading(false));
  }, [session]);

  const now = new Date();
  const filtered = bookings
    .filter((b) => {
      const scheduled = new Date(b.scheduled_at);
      if (filter === "upcoming") return scheduled >= now && b.status !== "cancelled";
      if (filter === "past") return scheduled < now || b.status === "cancelled";
      return true;
    })
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const statusTone: Record<Booking["status"], "default" | "oxide" | "olive" | "ink"> = {
    confirmed: "olive",
    pending: "oxide",
    completed: "ink",
    cancelled: "default",
  };

  return (
    <PageShell backTo="/home" backLabel={t("callbacks.back")} containerWidth="xl">
      <SectionHeading
        eyebrow={t("bookings.eyebrow")}
        title={t("bookings.title")}
        description={t("bookings.sub")}
      />

      <div className="flex flex-wrap gap-2 mb-6">
        {(["all", "upcoming", "past"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn("site-tab", filter === f ? "site-tab-active" : "")}
          >
            {t(`bookings.${f}`)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[...Array(4)].map((_, i) => (
            <Panel key={i} className="animate-pulse p-5">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-full bg-[#EAE2DC] dark:bg-white/10 animate-pulse" />
                <div className="flex-1 space-y-3">
                  <div className="h-5 w-64 bg-[#EAE2DC] dark:bg-white/10 rounded animate-pulse" />
                  <div className="h-4 w-48 bg-[#EAE2DC] dark:bg-white/10 rounded animate-pulse" />
                  <div className="h-4 w-72 bg-[#EAE2DC] dark:bg-white/10 rounded animate-pulse" />
                </div>
              </div>
            </Panel>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Calendar size={24} />}
          title={t("bookings.emptyTitle")}
          description={t("bookings.emptySub")}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => (
            <Panel key={b.id} hover className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="relative shrink-0">
                    <div className="h-14 w-14 rounded-full bg-[#F2DED4] dark:bg-[#3A241C] flex items-center justify-center overflow-hidden">
                      {b.worker_avatar ? (
                        <img src={b.worker_avatar} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-display text-2xl text-[#C94A25]">
                          {b.worker_name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-3 flex-wrap mb-1">
                      <h3 className="font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                        {b.worker_name}
                      </h3>
                      <Tag tone={statusTone[b.status]}>
                        {t(`bookings.${b.status}`)}
                      </Tag>
                    </div>
                    <p className="text-sm text-[#5E574C] dark:text-[#A79E91]">{b.worker_trade}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[#5E574C] dark:text-[#A79E91]">
                      <span className="flex items-center gap-1">
                        <Calendar size={14} />
                        {formatDate(b.scheduled_at)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock size={14} />
                        {formatTime(b.scheduled_at)} · {b.duration_minutes} min
                      </span>
                      <span className="flex items-center gap-1 truncate">
                        <MapPin size={14} />
                        {b.address}
                      </span>
                    </div>
                    {b.notes && (
                      <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91] italic">
                        {b.notes}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 shrink-0">
                  <a
                    onClick={(e) => {
                      e.preventDefault();
                      const telHref = dialProfile(b.worker_phone);
                      if (telHref) window.location.href = telHref;
                      else { const notice = showDummyProfileNotice(b.worker_phone); if (notice) alert(notice); }
                    }}
                    className="btn-oxide text-xs w-full sm:w-auto"
                  >
                    <Phone size={14} />
                    Call
                  </a>
                  <a
                      onClick={(e) => {
                        e.preventDefault();
                        const waHref = whatsappProfile(
                          b.worker_phone,
                          `Hi, I found you on Builderco. Are you available for ${b.worker_trade}?`
                        );
                        if (waHref) window.open(waHref, "_blank", "noopener,noreferrer");
                        else {
                          const notice = showDummyProfileNotice(b.worker_phone);
                          if (notice) alert(notice);
                        }
                      }}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost text-xs w-full sm:w-auto"
                    >
                      <MessageSquare size={14} />
                      Chat
                    </a>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </PageShell>
  );
}