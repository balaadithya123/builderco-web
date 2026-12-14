import { FolderOpen, Plus, Search, Filter, Calendar, MapPin, Users, Trash2, Edit, MoreVertical, ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, Tag, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type Project = {
  id: string;
  name: string;
  description: string | null;
  location: string;
  start_date: string;
  end_date: string | null;
  status: "planning" | "active" | "on_hold" | "completed";
  team_members: Array<{ id: string; name: string; avatar_url: string | null }>;
  created_at: string;
};

export default function AgencyProjects() {
  const { t } = useLanguage();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "planning" | "active" | "on_hold" | "completed">("all");
  const [session, setSession] = useState<any>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProject, setNewProject] = useState({
    name: "",
    description: "",
    location: "",
    start_date: new Date().toISOString().split("T")[0],
    end_date: "",
  });

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    setLoading(true);
    void fetch("/api/agency/projects", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? r.json() : []))
      .then((data: Project[]) => setProjects(data))
      .catch(() => setProjects([]))
      .finally(() => setLoading(false));
  }, [session]);

  const filtered = projects
    .filter((p) => (statusFilter === "all" ? true : p.status === statusFilter))
    .filter((p) =>
      search
        ? p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.location.toLowerCase().includes(search.toLowerCase()) ||
          (p.description || "").toLowerCase().includes(search.toLowerCase())
        : true,
    );

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const handleCreate = async () => {
    if (!session || !newProject.name) return;
    await fetch("/api/agency/projects", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(newProject),
    }).then(() => {
      setShowCreateModal(false);
      setNewProject({
        name: "",
        description: "",
        location: "",
        start_date: new Date().toISOString().split("T")[0],
        end_date: "",
      });
      // Refresh
      void fetch("/api/agency/projects", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      }).then(async (r) => {
        const data = await r.json();
        setProjects(data);
      });
    });
  };

  const handleDelete = async (id: string) => {
    if (!session || !confirm("Delete this project?")) return;
    await fetch(`/api/agency/projects/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).then(() => setProjects((prev) => prev.filter((p) => p.id !== id)));
  };

  return (
    <PageShell headerTitle={t("agency.projectsTitle")} containerWidth="lg">
      <SectionHeading
        eyebrow={t("agency.projectsEyebrow")}
        title={t("agency.projectsTitle")}
        description={t("agency.projectsSub")}
        aside={
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-oxide"
          >
            <Plus size={16} />
            New Project
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#9E958F]" />
          <input
            type="search"
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="site-input pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "planning", "active", "on_hold", "completed"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={cn("site-tab", statusFilter === f ? "site-tab-active" : "")}
            >
              {t(`agency.project.${f}`)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[...Array(4)].map((_, i) => (
            <Panel key={i} className="animate-pulse p-5">
              <div className="h-6 w-64 bg-[#EAE2DC] dark:bg-white/10 rounded mb-3" />
              <div className="h-4 w-80 bg-[#EAE2DC] dark:bg-white/10 rounded" />
            </Panel>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen size={24} />}
          title="No projects found"
          description={statusFilter !== "all" ? "Try a different status filter" : "Create your first project to get started"}
          action={
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn-oxide"
            >
              <Plus size={16} />
              New Project
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => (
            <Panel key={p.id} hover className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap mb-2">
                    <h3 className="font-semibold text-[#17140F] dark:text-[#F7F3EA] truncate">
                      {p.name}
                    </h3>
                    <Tag
                      tone={
                        p.status === "active"
                          ? "olive"
                          : p.status === "planning"
                          ? "oxide"
                          : p.status === "completed"
                          ? "ink"
                          : "default"
                      }
                    >
                      {t(`agency.project.${p.status}`)}
                    </Tag>
                  </div>
                  {p.description && (
                    <p className="text-sm text-[#5E574C] dark:text-[#A79E91] mb-2 line-clamp-2">
                      {p.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 text-sm text-[#5E574C] dark:text-[#A79E91]">
                    <span className="flex items-center gap-1">
                      <MapPin size={14} />
                      {p.location}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar size={14} />
                      {formatDate(p.start_date)} {p.end_date ? `– ${formatDate(p.end_date)}` : "– Ongoing"}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users size={14} />
                      {p.team_members.length} members
                    </span>
                  </div>
                  {p.team_members.length > 0 && (
                    <div className="mt-3 flex -space-x-2">
                      {p.team_members.slice(0, 5).map((m) => (
                        <div
                          key={m.id}
                          className="h-8 w-8 rounded-full border-2 border-white dark:border-[#11100D] bg-[#F2DED4] dark:bg-[#3A241C] flex items-center justify-center overflow-hidden shrink-0"
                        >
                          {m.avatar_url ? (
                            <img src={m.avatar_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <span className="font-display text-sm text-[#C94A25]">
                              {m.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                      ))}
                      {p.team_members.length > 5 && (
                        <div className="h-8 w-8 rounded-full border-2 border-white dark:border-[#11100D] bg-[#EAE2DC] dark:bg-white/10 flex items-center justify-center shrink-0">
                          <span className="font-data text-xs text-[#5E574C] dark:text-[#A79E91]">
                            +{p.team_members.length - 5}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      // TODO: Navigate to project detail
                    }}
                    className="btn-ghost text-sm"
                  >
                    View
                    <ChevronRight size={14} />
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="btn-ghost text-sm text-rose-600 hover:text-rose-700 dark:text-rose-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#181714] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-2xl text-[#17140F] dark:text-[#F7F3EA]">
                New Project
              </h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-[#9E958F] hover:text-[#17140F] dark:hover:text-[#F7F3EA]"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  className="site-input"
                  required
                  placeholder="e.g. Residential Complex - Phase 1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mb-1">
                  Description
                </label>
                <textarea
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  className="site-input min-h-[100px]"
                  placeholder="Brief description of the project"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={newProject.location}
                  onChange={(e) => setNewProject({ ...newProject, location: e.target.value })}
                  className="site-input"
                  required
                  placeholder="Site address, city, pincode"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={newProject.start_date}
                    onChange={(e) => setNewProject({ ...newProject, start_date: e.target.value })}
                    className="site-input"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mb-1">
                    End Date (optional)
                  </label>
                  <input
                    type="date"
                    value={newProject.end_date}
                    onChange={(e) => setNewProject({ ...newProject, end_date: e.target.value })}
                    className="site-input"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-ghost flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-oxide flex-1">
                  <Plus size={16} />
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageShell>
  );
}