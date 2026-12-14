import { Users, Plus, Search, Mail, Phone, MoreVertical, Trash2, Edit, UserPlus, UserCheck, UserX } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, Tag, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type TeamMember = {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string;
  role: "admin" | "manager" | "member";
  status: "active" | "invited" | "suspended";
  avatar_url: string | null;
  joined_at: string;
};

export default function AgencyTeam() {
  const { t } = useLanguage();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [session, setSession] = useState<any>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "manager" | "member">("member");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    setLoading(true);
    void fetch("/api/agency/team", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : []))
      .then((data: TeamMember[]) => setMembers(data))
      .catch(() => setMembers([]))
      .finally(() => setLoading(false));
  }, [session]);

  const filtered = members.filter(
    (m) =>
      !search ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase()) ||
      m.phone.includes(search),
  );

  const handleInvite = async () => {
    if (!session || !inviteEmail) return;
    await fetch("/api/agency/team/invite", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    }).then(() => {
      setShowInviteModal(false);
      setInviteEmail("");
      // Refresh
      void fetch("/api/agency/team", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      }).then(async (r) => {
        const data = await r.json();
        setMembers(data);
      });
    });
  };

  const handleRemove = async (id: string) => {
    if (!session || !confirm("Remove this team member?")) return;
    await fetch(`/api/agency/team/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).then(() => setMembers((prev) => prev.filter((m) => m.id !== id)));
  };

  const handleRoleChange = async (id: string, role: TeamMember["role"]) => {
    if (!session) return;
    await fetch(`/api/agency/team/${id}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role }),
    }).then(() =>
      setMembers((prev) =>
        prev.map((m) => (m.id === id ? { ...m, role } : m)),
      ),
    );
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <PageShell headerTitle={t("agency.teamTitle")} containerWidth="lg">
      <SectionHeading
        eyebrow={t("agency.teamEyebrow")}
        title={t("agency.teamTitle")}
        description={t("agency.teamSub")}
        aside={
          <button
            onClick={() => setShowInviteModal(true)}
            className="btn-oxide"
          >
            <UserPlus size={16} />
            Invite Member
          </button>
        }
      />

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#9E958F]" />
        <input
          type="search"
          placeholder="Search team members..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="site-input pl-10"
        />
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[...Array(5)].map((_, i) => (
            <Panel key={i} className="animate-pulse p-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-[#EAE2DC] dark:bg-white/10" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 w-48 bg-[#EAE2DC] dark:bg-white/10 rounded" />
                  <div className="h-4 w-64 bg-[#EAE2DC] dark:bg-white/10 rounded" />
                </div>
              </div>
            </Panel>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users size={24} />}
          title="No team members"
          description="Invite your first team member to get started"
          action={
            <button
              onClick={() => setShowInviteModal(true)}
              className="btn-oxide"
            >
              <UserPlus size={16} />
              Invite Member
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <Panel key={m.id} hover className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="relative shrink-0">
                    <div className="h-12 w-12 rounded-full bg-[#F2DED4] dark:bg-[#3A241C] flex items-center justify-center overflow-hidden">
                      {m.avatar_url ? (
                        <img src={m.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-display text-xl text-[#C94A25]">
                          {m.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    {m.status === "invited" && (
                      <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-[#F2DED4] dark:bg-[#3A241C] flex items-center justify-center">
                        <span className="font-data text-[9px] text-[#C94A25]">!</span>
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-[#17140F] dark:text-[#F7F3EA] truncate">
                        {m.name}
                      </h3>
                      <Tag tone={m.role === "admin" ? "ink" : m.role === "manager" ? "olive" : "default"}>
                        {m.role}
                      </Tag>
                      <Tag tone={m.status === "active" ? "olive" : m.status === "invited" ? "oxide" : "default"}>
                        {m.status}
                      </Tag>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-[#5E574C] dark:text-[#A79E91] mt-1">
                      <span className="flex items-center gap-1 truncate">
                        <Mail size={14} />
                        {m.email}
                      </span>
                      <span className="flex items-center gap-1 truncate">
                        <Phone size={14} />
                        {m.phone}
                      </span>
                      <span className="font-data text-xs text-[#9E958F]">
                        Joined {formatDate(m.joined_at)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={m.role}
                    onChange={(e) => handleRoleChange(m.id, e.target.value as TeamMember["role"])}
                    className="site-input w-32 text-xs py-1.5"
                  >
                    <option value="admin">Admin</option>
                    <option value="manager">Manager</option>
                    <option value="member">Member</option>
                  </select>
                  <button
                    onClick={() => handleRemove(m.id)}
                    className="btn-ghost text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#181714] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-2xl text-[#17140F] dark:text-[#F7F3EA]">
                Invite Team Member
              </h2>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-[#9E958F] hover:text-[#17140F] dark:hover:text-[#F7F3EA]"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleInvite();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="site-input"
                  required
                  placeholder="colleague@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mb-1">
                  Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "admin" | "manager" | "member")}
                  className="site-input"
                >
                  <option value="member">Member</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="btn-ghost flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-oxide flex-1">
                  <UserPlus size={16} />
                  Send Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageShell>
  );
}