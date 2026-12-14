import { useState, type FormEvent } from "react";
import PageShell from "@/components/PageShell";

const options = [
  "Incorrect information",
  "Worker no longer available",
  "Inappropriate information",
  "Other",
];

export default function Report() {
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: formData.get("reason"),
          feedback: formData.get("feedback"),
        }),
      });

      if (!response.ok) {
        throw new Error(
          "Unable to submit your feedback right now. Please try again.",
        );
      }

      setSubmitted(true);
      form.reset();
    } catch {
      setError("Unable to submit your feedback right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageShell backTo="/search" backLabel="Back">
      <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] px-6 py-7 sm:px-8 sm:py-9 shadow-sm">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
          Community Trust
        </span>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
          Report or Give Feedback
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5E574C] dark:text-[#A79E91]">
          Help us keep Builderco accurate, safe, and useful for everyone.
        </p>
      </section>

      {submitted ? (
        <section className="mt-6 rounded-[24px] border border-[#3F6B57]/30 bg-[#3F6B57]/10 p-6 text-center shadow-sm">
          <h2 className="text-base font-extrabold text-[#17140F] dark:text-[#F7F3EA]">
            Thank you. Your feedback has been submitted.
          </h2>
          <p className="mt-1 text-xs font-medium text-[#5E574C] dark:text-[#A79E91]">
            Our moderation team reviews reports carefully to maintain verified listings.
          </p>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 shadow-sm sm:p-7"
        >
          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-wider text-[#5E574C] dark:text-[#A79E91]">
              What would you like to report?
            </legend>
            <div className="mt-3.5 space-y-2.5">
              {options.map((option) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 text-sm font-medium text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/40 transition"
                >
                  <input
                    type="radio"
                    name="reason"
                    value={option}
                    required
                    className="h-4 w-4 accent-[#C94A25]"
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
          <label
            htmlFor="feedback"
            className="mt-6 block text-xs font-bold uppercase tracking-wider text-[#5E574C] dark:text-[#A79E91]"
          >
            Additional details
          </label>
          <textarea
            id="feedback"
            name="feedback"
            required
            rows={5}
            placeholder="Tell us what happened..."
            className="mt-2 w-full resize-none rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-3 text-sm text-[#17140F] dark:text-[#F7F3EA] outline-none placeholder:text-[#5E574C]/70 focus:border-[#C94A25] transition"
          />
          {error ? (
            <p className="mt-4 text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>
          ) : null}
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="mt-5 flex h-11 w-full items-center justify-center rounded-full bg-[#C94A25] text-sm font-bold text-white shadow-sm transition hover:bg-[#A93516] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer active:scale-[0.99]"
          >
            {isSubmitting ? "Submitting..." : "Submit"}
          </button>
        </form>
      )}
    </PageShell>
  );
}
