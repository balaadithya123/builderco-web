import { Search, MessageSquare, Phone, Clock, ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import { useLanguage } from "@/lib/i18n";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, EmptyState } from "@/components/site/primitives";

type Conversation = {
  id: string;
  worker_id: string;
  worker_name: string;
  worker_avatar: string | null;
  worker_trade: string;
  last_message: string;
  last_message_at: string;
  unread_count: number;
  worker_phone: string;
};

export default function MessagesPage() {
  const { t } = useLanguage();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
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
    void fetch("/api/conversations", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : []))
      .then((data: Conversation[]) => setConversations(data))
      .catch(() => setConversations([]))
      .finally(() => setLoading(false));
  }, [session]);

  const filtered = conversations.filter(
    (c) =>
      !search ||
      c.worker_name.toLowerCase().includes(search.toLowerCase()) ||
      c.worker_trade.toLowerCase().includes(search.toLowerCase()) ||
      c.last_message.toLowerCase().includes(search.toLowerCase()),
  );

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <PageShell backTo="/home" backLabel={t("callbacks.back")} containerWidth="xl">
      <SectionHeading
        eyebrow={t("messages.eyebrow")}
        title={t("messages.title")}
        description={t("messages.sub")}
      />

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#9E958F]" />
        <input
          type="search"
          placeholder="Search conversations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="site-input pl-10"
        />
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[...Array(6)].map((_, i) => (
            <Panel key={i} className="animate-pulse p-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-[#EAE2DC] dark:bg-white/10 animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 bg-[#EAE2DC] dark:bg-white/10 rounded animate-pulse" />
                  <div className="h-3 w-64 bg-[#EAE2DC] dark:bg-white/10 rounded animate-pulse" />
                </div>
              </div>
            </Panel>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} />}
          title={t("messages.emptyTitle")}
          description={t("messages.emptySub")}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <Panel
              key={c.id}
              hover
              className="p-4"
            >
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <div className="h-12 w-12 rounded-full bg-[#F2DED4] dark:bg-[#3A241C] flex items-center justify-center overflow-hidden">
                    {c.worker_avatar ? (
                      <img src={c.worker_avatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-display text-xl text-[#C94A25]">
                        {c.worker_name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  {c.unread_count > 0 && (
                    <span className="absolute -right-1 -top-1 h-5 min-w-5 rounded-full bg-[#C94A25] text-white text-[10px] font-bold flex items-center justify-center px-1">
                      {c.unread_count > 9 ? "9+" : c.unread_count}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-[#17140F] dark:text-[#F7F3EA] truncate">
                      {c.worker_name}
                    </h3>
                    <span className="font-data text-xs text-[#9E958F] shrink-0">
                      {formatTime(c.last_message_at)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
                    <span className="truncate">{c.worker_trade}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{c.last_message}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    onClick={(e) => {
                      e.preventDefault();
                      const telHref = dialProfile(c.worker_phone);
                      if (telHref) window.location.href = telHref;
                      else { const notice = showDummyProfileNotice(c.worker_phone); if (notice) alert(notice); }
                    }}
                    className="btn-oxide text-xs"
                  >
                    <Phone size={14} />
                    Call
                  </a>
                  <a
                      onClick={(e) => {
                        e.preventDefault();
                        const waHref = whatsappProfile(
                          c.worker_phone,
                          `Hi, I found you on Builderco. Are you available for ${c.worker_trade}?`
                        );
                        if (waHref) window.open(waHref, "_blank", "noopener,noreferrer");
                        else {
                          const notice = showDummyProfileNotice(c.worker_phone);
                          if (notice) alert(notice);
                        }
                      }}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost text-xs"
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