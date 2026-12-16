import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

/**
 * The registration wizard primitives. Modelled on the supplier onboarding flow
 * that already shipped in SupplierRegister.tsx, so every sign-up form moves
 * through the same three beats: progress rail, one step at a time, Back/Continue.
 *
 * Steps are hidden with `hidden` rather than unmounted on purpose: the forms read
 * their values from a single FormData on submit, so a field from step 1 has to
 * still be in the DOM when the form posts on step 3.
 */

interface StepProgressProps {
  steps: readonly string[];
  current: number;
}

export function StepProgress({ steps, current }: StepProgressProps) {
  const remaining = steps.length - current - 1;

  return (
    <div
      aria-label={`Step ${current + 1} of ${steps.length}: ${steps[current]}`}
      className="space-y-2.5"
    >
      <div className="flex gap-1.5">
        {steps.map((label, i) => (
          <div
            key={label}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              i <= current ? "bg-[#C94A25]" : "bg-[#D9D0C3] dark:bg-white/10"
            }`}
          />
        ))}
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-bold text-[#5E574C] dark:text-[#A79E91]">
          Step {current + 1} of {steps.length} ·{" "}
          <span className="text-[#17140F] dark:text-[#F7F3EA]">{steps[current]}</span>
        </p>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5E574C] dark:text-[#A79E91]">
          {remaining === 0 ? "Last step" : `${remaining} left`}
        </p>
      </div>
    </div>
  );
}

interface StepProps {
  index: number;
  current: number;
  children: ReactNode;
}

/** One step's fields. Always mounted; hidden (not removed) when inactive. */
export function Step({ index, current, children }: StepProps) {
  return (
    <div data-step={index} hidden={index !== current} className="space-y-4">
      {children}
    </div>
  );
}

/**
 * True when every control inside the step holds a valid value. Used by the
 * Continue button, which is type="button" so the form only posts on the last step.
 */
export function isStepValid(
  form: HTMLFormElement | null,
  index: number,
): boolean {
  if (!form) return true;
  const container = form.querySelector<HTMLElement>(`[data-step="${index}"]`);
  if (!container) return true;
  const fields = container.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >("input, select, textarea");
  for (const field of Array.from(fields)) {
    if (!field.checkValidity()) return false;
  }
  return true;
}

/**
 * Finds the first step with an invalid control so a submit from the last step
 * can bounce back to it instead of failing silently. Returns -1 when all valid.
 */
export function firstInvalidStep(form: HTMLFormElement | null, total: number): number {
  for (let i = 0; i < total; i += 1) {
    if (!isStepValid(form, i)) return i;
  }
  return -1;
}

interface StepButtonsProps {
  current: number;
  total: number;
  busy?: boolean;
  submitLabel: string;
  onBack: () => void;
  onNext: () => void;
}

export function StepButtons({
  current,
  total,
  busy = false,
  submitLabel,
  onBack,
  onNext,
}: StepButtonsProps) {
  const isLast = current === total - 1;

  return (
    <div className="flex gap-3 pt-1">
      {current > 0 && (
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] px-5 py-3 text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] transition hover:border-[#C94A25]/50 cursor-pointer active:scale-[0.99]"
        >
          Back
        </button>
      )}
      {isLast ? (
        <button
          type="submit"
          disabled={busy}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#C94A25] hover:bg-[#A93516] px-4 py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-50 cursor-pointer active:scale-[0.99]"
        >
          {busy && <Loader2 size={15} className="animate-spin" />}
          <span>{submitLabel}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className="flex-1 rounded-full bg-[#C94A25] hover:bg-[#A93516] px-4 py-3 text-sm font-bold text-white shadow-sm transition cursor-pointer active:scale-[0.99]"
        >
          Continue
        </button>
      )}
    </div>
  );
}
