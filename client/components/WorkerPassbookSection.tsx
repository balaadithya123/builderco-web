import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { formatRupees, passbookApi } from "@/lib/passbook";
import { RATE_UNIT_LABEL, type PublicPassbook } from "@shared/passbook";

/**
 * Public Work Passbook summary on a worker's profile. Renders nothing until
 * the worker has a confirmed job or a listed rate, and stays silent if the
 * feature is not available yet.
 */
export default function WorkerPassbookSection({ workerId }: { workerId: string }) {
  const [data, setData] = useState<PublicPassbook | null>(null);

  useEffect(() => {
    let mounted = true;
    setData(null);
    passbookApi<PublicPassbook>(`/api/passbook/workers/${encodeURIComponent(workerId)}`)
      .then((result) => {
        if (mounted) setData(result);
      })
      .catch(() => {
        // Optional section: a failed load just hides it.
      });
    return () => {
      mounted = false;
    };
  }, [workerId]);

  if (!data || (data.confirmed_jobs === 0 && data.rates.length === 0)) return null;

  return (
    <section
      aria-labelledby="passbook-heading"
      className="rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4 sm:p-5 shadow-sm"
    >
      <h2 id="passbook-heading" className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#17140F] dark:text-[#F7F3EA]">
        <BadgeCheck size={16} className="text-[#3F6B57] dark:text-[#6E9B82]" />
        Work Passbook
      </h2>

      {data.confirmed_jobs > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-[#17140F] dark:text-[#F7F3EA]">
            <span className="font-semibold">{data.confirmed_jobs}</span> job{data.confirmed_jobs === 1 ? "" : "s"}{" "}
            confirmed by customers
            {data.distinct_customers > 0 ? ` (${data.distinct_customers} different customer${data.distinct_customers === 1 ? "" : "s"})` : ""}
          </p>
          <ul className="space-y-1 text-xs text-[#5E574C] dark:text-[#A79E91]">
            {data.recent.map((job, i) => (
              <li key={`${job.service_label}-${i}`}>
                {job.service_label} · {job.month}
                {job.locality ? ` · ${job.locality}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.rates.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t border-[#D9D0C3] dark:border-white/10 pt-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5E574C] dark:text-[#A79E91]">
            Typical rates (set by the worker)
          </p>
          <ul className="space-y-1.5 text-sm">
            {data.rates.map((r, i) => (
              <li key={`${r.service_label}-${i}`} className="flex justify-between gap-3 text-[#17140F] dark:text-[#F7F3EA]">
                <span>{r.service_label}</span>
                <span className="font-semibold">
                  {formatRupees(r.rate_min)}
                  {r.rate_max !== r.rate_min ? ` – ${formatRupees(r.rate_max)}` : ""} {RATE_UNIT_LABEL[r.rate_unit]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
