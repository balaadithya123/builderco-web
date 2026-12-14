import { useEffect, useState } from "react";
import { Clock3, Trash2, MapPin, ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/PageShell";
import { workers as staticWorkers, type Worker } from "@/data/workers";
import type { WorkersResponse } from "@shared/api";
import {
  getRecentlyViewedWorkerIds,
  clearRecentlyViewedWorkers,
} from "@/lib/recently-viewed";
import {
  loadCachedDirectoryWorkers,
  saveCachedDirectoryWorkers,
} from "@/lib/offline-cache";

export default function RecentlyViewed() {
  const navigate = useNavigate();
  const [workers, setWorkers] = useState<Worker[]>(
    () => loadCachedDirectoryWorkers<Worker>()?.workers || staticWorkers,
  );
  const [ids, setIds] = useState<string[]>(getRecentlyViewedWorkerIds);

  useEffect(() => {
    let mounted = true;
    fetch("/api/workers")
      .then((r) =>
        r.ok
          ? (r.json() as unknown as Promise<WorkersResponse>)
          : Promise.reject(),
      )
      .then((data) => {
        if (mounted && Array.isArray(data?.workers) && data.workers.length > 0) {
          setWorkers(data.workers);
          saveCachedDirectoryWorkers(data.workers);
        }
      })
      .catch(() => {});

    const refresh = () => setIds(getRecentlyViewedWorkerIds());
    window.addEventListener("recently-viewed-changed", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("recently-viewed-changed", refresh);
    };
  }, []);

  const viewed = ids
    .map((id) => workers.find((w) => w.id === id))
    .filter((w): w is Worker => Boolean(w));

  return (
    <PageShell backTo="/search" backLabel="Back">
      <div className="space-y-4">
        {/* Header Card */}
        <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] p-5 sm:p-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C94A25] text-white">
                <Clock3 size={22} />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
                  Browsing History
                </span>
                <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA] sm:text-2xl">
                  Recently Viewed
                </h1>
              </div>
            </div>

            {viewed.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearRecentlyViewedWorkers();
                  setIds([]);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white/80 dark:bg-[#181714]/80 px-3.5 text-xs font-semibold text-[#5E574C] dark:text-[#A79E91] transition hover:border-rose-500/40 hover:text-rose-500 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Clear</span>
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-[#5E574C] dark:text-[#A79E91] sm:text-sm">
            Workers whose full profiles you checked recently.
          </p>
        </section>

        {/* List Section */}
        <section className="pt-2">
          {viewed.length ? (
            <div className="space-y-3">
              {viewed.map((worker) => (
                <article
                  key={worker.id}
                  onClick={() =>
                    navigate(`/worker?worker=${encodeURIComponent(worker.id)}`)
                  }
                  className="group relative flex flex-col justify-between gap-3 rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4 transition-colors hover:border-[#C94A25]/50 cursor-pointer sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2DED4] dark:bg-[#3A241C] text-sm font-bold text-[#C94A25]">
                      {worker.photo_url ? (
                        <img
                          src={worker.photo_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        worker.initials
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-base font-extrabold text-[#17140F] dark:text-[#F7F3EA] group-hover:text-[#C94A25] transition-colors">
                        {worker.name}
                      </h2>
                      <p className="mt-0.5 text-xs font-semibold text-[#C94A25]">
                        {worker.category}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-[#5E574C] dark:text-[#A79E91] truncate">
                        <MapPin size={13} className="shrink-0" />
                        <span className="truncate">{worker.locality}</span>
                        {worker.experience && (
                          <>
                            <span className="text-[10px]">·</span>
                            <span>{worker.experience} exp</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-[#D9D0C3] dark:border-white/10 pt-3 sm:border-0 sm:pt-0">
                    <Link
                      to={`/worker?worker=${encodeURIComponent(worker.id)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#17140F] text-white dark:bg-white dark:text-[#17140F] px-4 text-xs font-semibold transition hover:opacity-90 sm:flex-initial"
                    >
                      <span>View Profile</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]">
                <Clock3 size={24} />
              </div>
              <h2 className="mt-3 text-base font-extrabold text-[#17140F] dark:text-[#F7F3EA]">
                No recently viewed workers
              </h2>
              <p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">
                Profiles you open while browsing will appear here automatically.
              </p>
              <Link
                to="/search"
                className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-[#C94A25] hover:bg-[#A93516] px-5 text-xs font-semibold text-white transition"
              >
                Browse Directory
              </Link>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
