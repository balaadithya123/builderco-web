import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft, Compass } from "lucide-react";
import PageShell from "@/components/PageShell";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname,
    );
  }, [location.pathname]);

  return (
    <PageShell backTo="/home" backLabel="Home" containerWidth="sm">
      <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] p-8 sm:p-10 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25]">
          <Compass size={28} />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
          Error 404
        </span>
        <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#5E574C] dark:text-[#A79E91]">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            to="/home"
            className="inline-flex items-center gap-2 rounded-full bg-[#C94A25] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#A93516] transition active:scale-95"
          >
            <ArrowLeft size={15} />
            Return to Home
          </Link>
        </div>
      </section>
    </PageShell>
  );
};

export default NotFound;
