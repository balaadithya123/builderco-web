import { useEffect, useState } from "react";
import { Heart, StickyNote, ShieldCheck, Search } from "lucide-react";
import { Link } from "react-router-dom";
import PageShell from "@/components/PageShell";
import NavBar from "@/components/NavBar";
import WorkerCard from "@/components/workers/WorkerCard";
import { workers as staticWorkers, type Worker } from "@/data/workers";
import type { WorkersResponse } from "@shared/api";
import {
  getSavedWorkerIds,
  getWorkerNote,
  setWorkerNote,
} from "@/lib/favorites";
import { getNearbyWorkers } from "@/lib/nearby";
import {
  loadCachedDirectoryWorkers,
  saveCachedDirectoryWorkers,
} from "@/lib/offline-cache";
import { useLanguage } from "@/lib/i18n";

function WorkerNoteInput({ workerId }: { workerId: string }) {
  const { t } = useLanguage();
  const [note, setNote] = useState(() => getWorkerNote(workerId));

  useEffect(() => {
    setNote(getWorkerNote(workerId));
  }, [workerId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNote(val);
    setWorkerNote(workerId, val);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mt-3 rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] p-3 transition-colors focus-within:border-[#C94A25]"
    >
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#C94A25]">
        <StickyNote size={13} />
        <span>{t("savedCircle.personalNote")}</span>
      </div>
      <input
        type="text"
        value={note}
        onChange={handleChange}
        placeholder={t("savedCircle.notePlaceholder")}
        className="mt-1 w-full bg-transparent text-xs sm:text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] placeholder:text-[#5E574C] dark:placeholder:text-[#A79E91] focus:outline-none"
      />
    </div>
  );
}

export default function SavedWorkers() {
  const { t } = useLanguage();
  const [workers, setWorkers] = useState<Worker[]>(
    () => loadCachedDirectoryWorkers<Worker>()?.workers || staticWorkers,
  );
  const [savedIds, setSavedIds] = useState<string[]>(getSavedWorkerIds);

  const refreshSaved = () => setSavedIds(getSavedWorkerIds());

  useEffect(() => {
    fetch("/api/workers")
      .then(async (response) =>
        response.ok
          ? ((await response.json()) as WorkersResponse).workers
          : null,
      )
      .then((fresh) => {
        if (fresh && fresh.length > 0) {
          setWorkers(fresh);
          saveCachedDirectoryWorkers(fresh);
        }
      })
      .catch(() => {});

    window.addEventListener("saved-workers-changed", refreshSaved);
    return () =>
      window.removeEventListener("saved-workers-changed", refreshSaved);
  }, []);

  // Saved Circle keeps every saved pro, wherever they are, but never shows
  // trust-flagged profiles (same rule as Home, Search and profile rails).
  const savedWorkers = getNearbyWorkers({ workers }).workers.filter((worker) =>
    savedIds.includes(worker.id),
  );

  return (
    <PageShell
      backTo="/search"
      backLabel={t("callbacks.back")}
      containerWidth="xl"
      className="pb-28"
    >
      <div className="space-y-4">
        {/* Header Card */}
        <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C94A25] text-white shrink-0">
                <Heart size={22} className="fill-current" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
                  {t("savedCircle.eyebrow")}
                </span>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
                  {t("savedCircle.title")}
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#5E574C] dark:text-[#A79E91]">
                  {t("savedCircle.sub")}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-white/80 dark:bg-[#181714]/80 border border-[#D9D0C3] dark:border-white/10 px-3.5 py-1 text-xs font-extrabold text-[#17140F] dark:text-[#F7F3EA] shrink-0">
              {t("savedCircle.count", { count: savedWorkers.length })}
            </span>
          </div>
        </section>

        {/* Workers List */}
        <section className="pt-1">
          {savedWorkers.length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {savedWorkers.map((worker) => (
                <div key={worker.id} className="space-y-2">
                  <WorkerCard worker={worker} />
                  <WorkerNoteInput workerId={worker.id} />
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-8 sm:p-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25] mb-3.5">
                <ShieldCheck size={28} />
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#17140F] dark:text-[#F7F3EA]">
                {t("savedCircle.emptyTitle")}
              </h2>
              <p className="mt-1 text-xs sm:text-sm font-medium text-[#5E574C] dark:text-[#A79E91] max-w-sm mx-auto leading-relaxed">
                {t("savedCircle.emptySub")}
              </p>
              <Link
                to="/search"
                className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#C94A25] hover:bg-[#A93516] text-white px-6 text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <Search size={14} />
                <span>{t("savedCircle.findPros")}</span>
              </Link>
            </div>
          )}
        </section>
      </div>

      <NavBar />
    </PageShell>
  );
}
