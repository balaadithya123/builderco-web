import { useEffect, useState, useCallback } from "react";
import {
  FolderKanban,
  MapPin,
  Phone,
  MessageSquare,
  Clock,
  CheckCircle2,
  Play,
  RotateCcw,
  Loader2,
  Building2,
  Calendar,
  AlertCircle,
  Check,
} from "lucide-react";
import { isDummyPhone, dialProfile, whatsappProfile, showDummyProfileNotice } from "@/lib/contact";
import { supabase } from "@/lib/supabase";
import { CompactSectionSkeleton } from "@/components/PageSkeletons";

export interface AssignedProject {
  id: string;
  agency_id: string;
  worker_id: string;
  worker_name: string;
  title: string;
  client_name: string;
  client_phone: string;
  service: string;
  location: string;
  deadline?: string;
  status: "active" | "in_progress" | "completed" | "cancelled";
  created_at: string;
}

interface WorkerAssignedProjectsProps {
  workerId?: string;
  workerPhone?: string;
  workerName?: string;
}

export default function WorkerAssignedProjects({
  workerId,
  workerPhone,
  workerName,
}: WorkerAssignedProjectsProps) {
  const [projects, setProjects] = useState<AssignedProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "active" | "in_progress" | "completed"
  >("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const loadProjects = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const cleanPhone = String(workerPhone || "")
          .replace(/^\+91/, "")
          .replace(/\D/g, "")
          .slice(-10);
        const { data: sessionData } = await supabase.auth.getSession();
        const headers: Record<string, string> = {};
        if (sessionData?.session?.access_token) {
          headers["Authorization"] =
            `Bearer ${sessionData.session.access_token}`;
        }

        const res = await fetch(
          `/api/workers/projects?workerId=${encodeURIComponent(workerId || "")}&phone=${encodeURIComponent(cleanPhone)}`,
          { headers, cache: "no-store" },
        );

        if (res.ok) {
          const data = await res.json();
          setProjects(data.projects || []);
        }
      } catch (e) {
        console.warn("[WorkerAssignedProjects] Error loading projects:", e);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [workerId, workerPhone],
  );

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const updateStatus = async (
    projectId: string,
    nextStatus: AssignedProject["status"],
  ) => {
    setUpdatingId(projectId);
    try {
      const res = await fetch(
        `/api/workers/projects/${encodeURIComponent(projectId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        },
      );

      if (res.ok) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId ? { ...p, status: nextStatus } : p,
          ),
        );
        showToast(`Project status updated to ${nextStatus.replace("_", " ")}.`);
      } else {
        showToast("Unable to update project status.");
      }
    } catch {
      showToast("Network error updating status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered = projects.filter((p) => {
    if (filter === "all") return true;
    return p.status === filter;
  });

  const activeCount = projects.filter(
    (p) => p.status === "active" || p.status === "in_progress",
  ).length;

  return (
    <section className="rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#D9D0C3] dark:border-white/10 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]">
            <FolderKanban size={18} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#17140F] dark:text-[#F7F3EA]">
                Agency Assigned Projects
              </h2>
              <span className="rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-2.5 py-0.5 text-[10px] font-semibold text-[#5E574C] dark:text-[#A79E91]">
                {activeCount} active job{activeCount === 1 ? "" : "s"}
              </span>
            </div>
            <p className="text-xs text-[#5E574C] dark:text-[#A79E91]">
              Client contracts and field job assignments dispatched to you by
              your affiliated agency.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadProjects(true)}
          disabled={refreshing}
          className="inline-flex h-8 items-center gap-1.5 self-start rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3 text-xs font-semibold text-[#17140F] dark:text-[#F7F3EA] transition hover:border-[#C94A25]/50 disabled:opacity-50 cursor-pointer sm:self-auto"
          title="Refresh assigned jobs"
        >
          <RotateCcw
            size={12}
            className={refreshing ? "animate-spin text-current" : ""}
          />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#3F6B57]/30 bg-[#3F6B57]/10 p-2.5 text-xs font-semibold text-[#3F6B57]">
          <Check size={14} />
          <span>{notice}</span>
        </div>
      )}

      {/* Filter Tabs */}
      {projects.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5 text-xs">
          {(["all", "active", "in_progress", "completed"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`rounded-full px-3.5 py-1.5 font-semibold transition cursor-pointer capitalize ${
                filter === t
                  ? "bg-[#C94A25] text-white"
                  : "border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] text-[#5E574C] dark:text-[#A79E91] hover:text-[#17140F] dark:hover:text-[#F7F3EA]"
              }`}
            >
              {t === "all" ? `All (${projects.length})` : t.replace("_", " ")}
            </button>
          ))}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <CompactSectionSkeleton variant="grid" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] p-6 text-center text-xs text-[#5E574C] dark:text-[#A79E91]">
          <FolderKanban size={24} className="mx-auto mb-2 text-[#5E574C] dark:text-[#A79E91]" />
          <p className="font-bold text-[#17140F] dark:text-[#F7F3EA]">
            No assigned projects{" "}
            {filter !== "all" ? `with status "${filter}"` : "yet"}
          </p>
          <p className="mt-1 text-[11px] text-[#5E574C] dark:text-[#A79E91]">
            When your affiliated agency assigns you to a client project or
            repair contract, the job details and client contacts will appear
            here in real-time.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {filtered.map((proj) => {
            const isUpdating = updatingId === proj.id;
            const phoneDigits = (proj.client_phone || "").replace(/\D/g, "");

            return (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] p-4 transition hover:border-[#C94A25]/50"
              >
                <div>
                  {/* Top Badge & Title */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-block rounded-full bg-[#EAE4D8] dark:bg-[#22201C] px-2.5 py-0.5 text-[10px] font-bold text-[#17140F] dark:text-[#F7F3EA] uppercase tracking-wide">
                      {proj.service || "Contract"}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                        proj.status === "completed"
                          ? "bg-[#3F6B57]/10 text-[#3F6B57]"
                          : proj.status === "in_progress"
                            ? "bg-[#C94A25]/15 text-[#C94A25]"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {proj.status.replace("_", " ")}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold text-[#17140F] dark:text-[#F7F3EA]">
                    {proj.title}
                  </h3>

                  {/* Details Grid */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    {/* Client Name & Phone */}
                    <div className="rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-2.5">
                      <span className="text-[10px] uppercase font-bold text-[#5E574C] dark:text-[#A79E91]">
                        Client Name
                      </span>
                      <p className="mt-0.5 font-semibold text-[#17140F] dark:text-[#F7F3EA] truncate">
                        {proj.client_name}
                      </p>
                      {proj.client_phone && (
                        <p className="mt-0.5 text-[11px] font-mono text-[#5E574C] dark:text-[#A79E91]">
                          +91 {proj.client_phone}
                        </p>
                      )}
                    </div>

                    {/* Site Location */}
                    <div className="rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-2.5">
                      <span className="text-[10px] uppercase font-bold text-[#5E574C] dark:text-[#A79E91] flex items-center gap-1">
                        <MapPin size={10} /> Location
                      </span>
                      <p className="mt-0.5 font-semibold text-[#17140F] dark:text-[#F7F3EA] truncate">
                        {proj.location || "Site location"}
                      </p>
                    </div>

                    {/* Target Deadline */}
                    {proj.deadline && (
                      <div className="rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-2.5 col-span-2">
                        <span className="text-[10px] uppercase font-bold text-[#5E574C] dark:text-[#A79E91] flex items-center gap-1">
                          <Calendar size={10} /> Target Completion
                        </span>
                        <p className="mt-0.5 font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                          {proj.deadline}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Action Bar */}
                <div className="mt-3.5 space-y-2 border-t border-[#D9D0C3] dark:border-white/10 pt-3">
                  {/* Contact Buttons */}
                  <div className="flex items-center gap-2">
                    {proj.client_phone && (
                      <>
                        <a
                          onClick={(e) => {
                            e.preventDefault();
                            const telHref = dialProfile(proj.client_phone);
                            if (telHref) window.location.href = telHref;
                            else { const notice = showDummyProfileNotice(proj.client_phone); if (notice) alert(notice); }
                          }}
                          className="flex-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#17140F] text-white dark:bg-white dark:text-[#17140F] px-2 text-xs font-bold transition hover:opacity-90"
                        >
                          <Phone size={12} />
                          <span>Call Client</span>
                        </a>
                        <a
                          onClick={(e) => {
                            e.preventDefault();
                            const waHref = whatsappProfile(
                              proj.client_phone,
                              `Hello ${proj.client_name}, I am your assigned technician for "${proj.title}" on Builderco.`
                            );
                            if (waHref) window.open(waHref, "_blank", "noopener,noreferrer");
                            else { const notice = showDummyProfileNotice(proj.client_phone); if (notice) alert(notice); }
                          }}
                          className="flex-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#3F6B57] hover:bg-[#2F5A48] text-white px-2 text-xs font-bold transition hover:opacity-90"
                        >
                          <MessageSquare size={12} />
                          <span>WhatsApp</span>
                        </a>
                      </>
                    )}
                  </div>

                  {/* Status update controls */}
                  <div className="flex items-center justify-between gap-1.5 pt-1">
                    <span className="text-[10px] text-[#5E574C] dark:text-[#A79E91]">
                      Assigned {new Date(proj.created_at).toLocaleDateString()}
                    </span>

                    <div className="flex items-center gap-1">
                      {proj.status === "active" && (
                        <button
                          type="button"
                          onClick={() => updateStatus(proj.id, "in_progress")}
                          disabled={isUpdating}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] px-2.5 text-[11px] font-semibold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 transition cursor-pointer"
                        >
                          <Play size={10} />
                          <span>Start Work</span>
                        </button>
                      )}

                      {proj.status !== "completed" && (
                        <button
                          type="button"
                          onClick={() => updateStatus(proj.id, "completed")}
                          disabled={isUpdating}
                          className="inline-flex h-7 items-center gap-1 rounded-full bg-[#C94A25] hover:bg-[#A93516] text-white px-3 text-[11px] font-semibold transition cursor-pointer active:scale-95"
                        >
                          <CheckCircle2 size={11} />
                          <span>Mark Done</span>
                        </button>
                      )}

                      {proj.status === "completed" && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3F6B57]">
                          <CheckCircle2 size={13} /> Completed
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
