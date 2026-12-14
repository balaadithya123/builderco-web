import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useViewer } from "@/lib/role";
import { cn } from "@/lib/utils";
import {
  MAX_FEEDBACK_LENGTH,
  RatingAuthError,
  canSubmitRating,
  getMyRatingReview,
  listRatingReviews,
  submitRatingReview,
  useRatingSummary,
  type RatingReview,
  type RatingTargetType,
} from "@/lib/rating-reviews";

interface RatingReviewsDialogProps {
  targetType: RatingTargetType;
  targetId: string;
  targetName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STAR_HINT: Record<number, string> = {
  1: "Poor service",
  2: "Could be better",
  3: "Average",
  4: "Very good",
  5: "Excellent",
};

function formatCount(count: number): string {
  return `${count} ${count === 1 ? "review" : "reviews"}`;
}

function StarRow({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={cn(
            star <= value
              ? "fill-amber-400 text-amber-400"
              : "text-[#D9D0C3] dark:text-white/20",
          )}
        />
      ))}
    </span>
  );
}

export default function RatingReviewsDialog({
  targetType,
  targetId,
  targetName,
  open,
  onOpenChange,
}: RatingReviewsDialogProps) {
  const { session } = useViewer();
  const user = session?.user ?? null;
  const location = useLocation();
  const navigate = useNavigate();
  const summary = useRatingSummary(targetType, targetId);

  const [reviews, setReviews] = useState<RatingReview[]>([]);
  const [myReview, setMyReview] = useState<RatingReview | null>(null);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stars, setStars] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const userId = user?.id ?? null;

  const load = useCallback(async () => {
    if (!targetId) return;
    setLoadingReviews(true);
    setLoadError(null);
    try {
      const rows = await listRatingReviews(targetType, targetId);
      setReviews(rows);
      if (userId) {
        const mine = await getMyRatingReview(targetType, targetId, userId);
        setMyReview(mine);
        setStars(mine?.rating ?? 0);
        setFeedback(mine?.feedback ?? "");
      } else {
        setMyReview(null);
        setStars(0);
        setFeedback("");
      }
    } catch {
      setLoadError("Couldn't load reviews. Please try again.");
    } finally {
      setLoadingReviews(false);
    }
  }, [targetType, targetId, userId]);

  useEffect(() => {
    if (!open) return;
    setSaved(false);
    setSubmitError(null);
    setHovered(0);
    void load();
  }, [open, load]);

  const activeStars = hovered || stars;
  const loginHref = `/login?from=${encodeURIComponent(`${location.pathname}${location.search}`)}`;
  const canSubmit = canSubmitRating(user?.id, stars);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    // Guests never submit: no session means the form is replaced by the sign-in
    // prompt above, and this guard catches any stale/misrendered state.
    if (!canSubmit) {
      if (!user) navigate(loginHref);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitRatingReview({ targetType, targetId, rating: stars, feedback });
      setSaved(true);
      await load();
    } catch (error) {
      setSubmitError(
        error instanceof RatingAuthError
          ? "Your session expired. Please sign in again."
          : error instanceof Error
            ? error.message
            : "Couldn't save your rating. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-[calc(100%-1.5rem)] max-w-md gap-0 overflow-y-auto rounded-[22px] border-[#D9D0C3] bg-white p-0 dark:border-white/10 dark:bg-[#181714]">
        <div className="space-y-4 p-5 sm:p-6">
          <DialogHeader className="space-y-1 pr-8 text-left">
            <DialogTitle className="text-lg font-extrabold tracking-tight text-[#17140F] dark:text-[#F7F3EA]">
              Ratings for {targetName}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5E574C] dark:text-[#A79E91]">
              Anyone can read reviews. Only signed-in customers can post.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StarRow value={Math.round(summary.average)} size={16} />
            <b className="text-sm text-[#17140F] dark:text-[#F7F3EA]">
              {summary.count ? summary.average.toFixed(1) : "New"}
            </b>
            <span className="text-xs text-[#5E574C] dark:text-[#A79E91]">
              {summary.count ? `(${formatCount(summary.count)})` : "No reviews yet"}
            </span>
          </div>

          <section aria-label="Existing reviews" className="rounded-2xl border border-[#D9D0C3] dark:border-white/10">
            <div className="max-h-[220px] overflow-y-auto divide-y divide-[#EFEAE0] dark:divide-white/10">
              {loadingReviews ? (
                <p className="p-4 text-xs text-[#5E574C] dark:text-[#A79E91]">Loading reviews…</p>
              ) : loadError ? (
                <div className="flex items-center justify-between gap-3 p-4">
                  <p className="text-xs text-[#A93516] dark:text-[#F0B29B]">{loadError}</p>
                  <button
                    type="button"
                    onClick={() => void load()}
                    className="rounded-full border border-[#D9D0C3] px-3 py-1 text-xs font-semibold text-[#17140F] hover:border-[#C94A25]/50 dark:border-white/15 dark:text-[#F7F3EA]"
                  >
                    Retry
                  </button>
                </div>
              ) : reviews.length === 0 ? (
                <p className="p-4 text-xs text-[#5E574C] dark:text-[#A79E91]">
                  No written reviews yet.
                </p>
              ) : (
                reviews.map((review) => (
                  <div key={review.id} className="space-y-1 p-3.5">
                    <StarRow value={review.rating} size={12} />
                    <p className="text-xs leading-relaxed text-[#17140F] dark:text-[#F7F3EA]">
                      {review.feedback.trim() ? (
                        review.feedback
                      ) : (
                        <span className="italic text-[#5E574C] dark:text-[#A79E91]">
                          Rated without feedback
                        </span>
                      )}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          {!user ? (
            <div className="rounded-2xl border border-dashed border-[#D9D0C3] p-4 dark:border-white/15">
              <p className="text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA]">
                Sign in to leave a rating or feedback.
              </p>
              <p className="mt-1 text-xs text-[#5E574C] dark:text-[#A79E91]">
                Reviews stay readable for everyone.
              </p>
              <Link
                to={loginHref}
                className="mt-3 inline-flex items-center justify-center rounded-full bg-[#C94A25] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#A93516]"
              >
                Sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5E574C] dark:text-[#A79E91]">
                  Your rating
                </p>
                <div className="mt-1.5 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setStars(star)}
                      onMouseEnter={() => setHovered(star)}
                      onMouseLeave={() => setHovered(0)}
                      aria-label={`${star} star${star === 1 ? "" : "s"}`}
                      aria-pressed={stars === star}
                      className="rounded-md p-1 transition hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C94A25]/40"
                    >
                      <Star
                        size={26}
                        className={cn(
                          star <= activeStars
                            ? "fill-amber-400 text-amber-400"
                            : "text-[#D9D0C3] dark:text-white/20",
                        )}
                      />
                    </button>
                  ))}
                  <span className="ml-1 text-xs font-semibold text-[#A93516] dark:text-[#F0B29B]">
                    {activeStars ? STAR_HINT[activeStars] : ""}
                  </span>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#5E574C] dark:text-[#A79E91]">
                  Feedback (optional)
                </span>
                <textarea
                  rows={3}
                  value={feedback}
                  maxLength={MAX_FEEDBACK_LENGTH}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="Describe the job done, pricing, punctuality, or quality…"
                  className="w-full resize-none rounded-xl border border-[#D9D0C3] bg-[#F2EEE5] p-3 text-sm text-[#17140F] outline-none focus:border-[#C94A25] focus:ring-2 focus:ring-[#C94A25]/20 dark:border-white/10 dark:bg-[#11100D] dark:text-[#F7F3EA]"
                />
              </label>
              <p className="text-right text-[11px] text-[#5E574C] dark:text-[#A79E91]">
                {feedback.length}/{MAX_FEEDBACK_LENGTH}
              </p>

              {submitError && (
                <p className="rounded-xl bg-[#F2DED4] px-3 py-2 text-xs font-medium text-[#A93516] dark:bg-[#3A241C] dark:text-[#F0B29B]">
                  {submitError}
                </p>
              )}
              {saved && !submitError && (
                <p className="rounded-xl bg-[#E3E8DE] px-3 py-2 text-xs font-medium text-[#2F5B48] dark:bg-[#243127] dark:text-[#9ED3B6]">
                  Thanks — your rating is saved.
                </p>
              )}

              <button
                type="submit"
                disabled={!canSubmit || submitting}
                className="flex min-h-[42px] w-full items-center justify-center rounded-full bg-[#C94A25] px-5 text-sm font-bold text-white transition hover:bg-[#A93516] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Saving…" : myReview ? "Update rating" : "Save rating"}
              </button>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
