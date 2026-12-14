import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Ratings live in the shared `rating_reviews` table that the Android app created.
 * Both clients must agree on: target types, target ids, the aggregate calculation,
 * the review count and the optional-feedback behaviour. Keep this file in sync with
 * `Builderco-android/supabase/migrations/20261214225000_create_rating_reviews.sql`.
 */
export type RatingTargetType = "worker" | "agency" | "supplier";

export interface RatingReview {
  id: string;
  target_type: RatingTargetType;
  target_id: string;
  rating: number;
  feedback: string;
  author_id: string;
  created_at: string;
}

export interface RatingSummary {
  average: number;
  count: number;
}

export const EMPTY_RATING_SUMMARY: RatingSummary = { average: 0, count: 0 };
export const RATING_REVIEWS_CHANGED = "rating-reviews-changed";
export const REVIEWS_SHOWN = 10;
export const MAX_FEEDBACK_LENGTH = 2000;

export class RatingAuthError extends Error {
  constructor() {
    super("Sign in to leave a rating.");
    this.name = "RatingAuthError";
  }
}

// The generated Supabase types do not know this table yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function db(): any {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

/**
 * The one aggregate calculation. Android applies the same weighted average, so a
 * target's average here matches what the app shows after the same rows exist.
 * 0 reviews must render as "New", never as 4.8.
 */
export function summariseStars(stars: Array<number | null | undefined>): RatingSummary {
  const valid = stars.filter(
    (value): value is number =>
      typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 5,
  );
  if (!valid.length) return { ...EMPTY_RATING_SUMMARY };
  const total = valid.reduce((sum, value) => sum + value, 0);
  return {
    average: Math.round((total / valid.length) * 10) / 10,
    count: valid.length,
  };
}

export function isValidStarRating(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

/**
 * The single submit gate. Both the dialog and the data layer call this, so a guest
 * can never reach an insert: no author id means no submission, regardless of stars.
 */
export function canSubmitRating(
  authorId: string | null | undefined,
  rating: number,
): boolean {
  return typeof authorId === "string" && authorId.trim().length > 0 && isValidStarRating(rating);
}

/** Optional feedback: trimmed, capped at the table's 2000-char check, never null. */
export function normaliseFeedback(value: string | null | undefined): string {
  return (value ?? "").trim().slice(0, MAX_FEEDBACK_LENGTH);
}

/** Author name shown in the app; never falls back to an email address. */
export function resolveAuthorName(user: {
  user_metadata?: Record<string, unknown> | null;
  phone?: string | null;
} | null | undefined): string {
  const meta = user?.user_metadata ?? {};
  for (const candidate of [meta.name, meta.full_name, meta.display_name]) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim().slice(0, 80);
    }
  }
  return "Builderco customer";
}

const summaryCache = new Map<string, RatingSummary>();

function cacheKey(targetType: RatingTargetType, targetId: string): string {
  return `${targetType}:${targetId}`;
}

export function peekRatingSummary(
  targetType: RatingTargetType,
  targetId: string,
): RatingSummary | undefined {
  return summaryCache.get(cacheKey(targetType, targetId));
}

interface PendingSummary {
  targetType: RatingTargetType;
  targetId: string;
  resolve: (summary: RatingSummary) => void;
  reject: (error: unknown) => void;
}

// Cards mount in the same tick; queue their requests and issue one query per type.
let pending: PendingSummary[] = [];
let flushScheduled = false;

function queueSummary(
  targetType: RatingTargetType,
  targetId: string,
): Promise<RatingSummary> {
  return new Promise<RatingSummary>((resolve, reject) => {
    pending.push({ targetType, targetId, resolve, reject });
    if (!flushScheduled) {
      flushScheduled = true;
      void Promise.resolve().then(flushPending);
    }
  });
}

async function flushPending(): Promise<void> {
  flushScheduled = false;
  const batch = pending;
  pending = [];
  if (!batch.length) return;

  const byType = new Map<RatingTargetType, PendingSummary[]>();
  for (const item of batch) {
    const list = byType.get(item.targetType) ?? [];
    list.push(item);
    byType.set(item.targetType, list);
  }

  for (const [targetType, items] of byType) {
    const ids = Array.from(new Set(items.map((item) => item.targetId)));
    try {
      const summaries = await fetchRatingSummaries(targetType, ids);
      for (const item of items) {
        item.resolve(summaries[item.targetId] ?? { ...EMPTY_RATING_SUMMARY });
      }
    } catch (error) {
      for (const item of items) item.reject(error);
    }
  }
}

/** One query for many targets — used by search pages and the card batcher. */
export async function fetchRatingSummaries(
  targetType: RatingTargetType,
  targetIds: string[],
): Promise<Record<string, RatingSummary>> {
  const ids = Array.from(new Set(targetIds.filter(Boolean)));
  const result: Record<string, RatingSummary> = {};
  if (!ids.length) return result;

  const { data, error } = await db()
    .from("rating_reviews")
    .select("target_id,rating")
    .eq("target_type", targetType)
    .in("target_id", ids);

  if (error) throw new Error(error.message || "Could not load ratings.");

  const grouped = new Map<string, number[]>();
  for (const row of (data ?? []) as Array<{ target_id: string; rating: number }>) {
    const list = grouped.get(row.target_id) ?? [];
    list.push(row.rating);
    grouped.set(row.target_id, list);
  }

  for (const id of ids) {
    const summary = summariseStars(grouped.get(id) ?? []);
    result[id] = summary;
    summaryCache.set(cacheKey(targetType, id), summary);
  }
  return result;
}

export async function getRatingSummary(
  targetType: RatingTargetType,
  targetId: string,
  options: { force?: boolean } = {},
): Promise<RatingSummary> {
  if (!targetId) return { ...EMPTY_RATING_SUMMARY };
  const key = cacheKey(targetType, targetId);
  if (options.force) summaryCache.delete(key);
  const cached = summaryCache.get(key);
  if (cached) return cached;
  return queueSummary(targetType, targetId);
}

function invalidateSummary(targetType: RatingTargetType, targetId: string): void {
  summaryCache.delete(cacheKey(targetType, targetId));
}

function notifyRatingChange(targetType: RatingTargetType, targetId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(RATING_REVIEWS_CHANGED, { detail: { targetType, targetId } }),
  );
}

/** Newest 10 reviews, matching the Android sheet's `takeLast(10).reversed()`. */
export async function listRatingReviews(
  targetType: RatingTargetType,
  targetId: string,
  limit = REVIEWS_SHOWN,
): Promise<RatingReview[]> {
  if (!targetId) return [];
  const { data, error } = await db()
    .from("rating_reviews")
    .select("id,target_type,target_id,rating,feedback,author_id,created_at")
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message || "Could not load reviews.");
  return ((data ?? []) as RatingReview[]).map((row) => ({
    ...row,
    feedback: row.feedback ?? "",
  }));
}

/** The signed-in user's existing review, so the form can edit instead of duplicate. */
export async function getMyRatingReview(
  targetType: RatingTargetType,
  targetId: string,
  authorId: string,
): Promise<RatingReview | null> {
  if (!targetId || !authorId) return null;
  const { data, error } = await db()
    .from("rating_reviews")
    .select("id,target_type,target_id,rating,feedback,author_id,created_at")
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .eq("author_id", authorId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message || "Could not load your review.");
  return data ? { ...(data as RatingReview), feedback: data.feedback ?? "" } : null;
}

export interface SubmitRatingInput {
  targetType: RatingTargetType;
  targetId: string;
  rating: number;
  feedback?: string;
}

/**
 * Authenticated submit. `author_id` always comes from the verified session, never
 * from the form, which is exactly what the RLS insert policy checks.
 * One review per user per target: update the existing row, otherwise insert.
 */
export async function submitRatingReview(input: SubmitRatingInput): Promise<void> {
  if (!isValidStarRating(input.rating)) {
    throw new Error("Choose a rating between 1 and 5 stars.");
  }

  const { data: auth, error: authError } = await supabase.auth.getUser();
  const user = auth?.user;
  if (authError || !user) throw new RatingAuthError();

  if (!canSubmitRating(user.id, input.rating)) throw new RatingAuthError();

  const payload = {
    target_type: input.targetType,
    target_id: input.targetId,
    rating: input.rating,
    feedback: normaliseFeedback(input.feedback),
    author_id: user.id,
    author_name: resolveAuthorName(user),
    updated_at: new Date().toISOString(),
  };

  const client = db();
  const { data: existing, error: findError } = await client
    .from("rating_reviews")
    .select("id")
    .eq("target_type", input.targetType)
    .eq("target_id", input.targetId)
    .eq("author_id", user.id)
    .limit(1);

  if (findError) throw new Error(findError.message || "Could not save your rating.");

  if (existing?.length) {
    const { error } = await client
      .from("rating_reviews")
      .update(payload)
      .eq("id", existing[0].id);
    if (error) throw new Error(error.message || "Could not update your rating.");
  } else {
    const { error } = await client.from("rating_reviews").insert(payload);
    if (error) throw new Error(error.message || "Could not save your rating.");
  }

  invalidateSummary(input.targetType, input.targetId);
  notifyRatingChange(input.targetType, input.targetId);
}

/** Live average + count for one card. Refreshes when any review is submitted. */
export function useRatingSummary(targetType: RatingTargetType, targetId: string) {
  const [summary, setSummary] = useState<RatingSummary>(
    () => peekRatingSummary(targetType, targetId) ?? EMPTY_RATING_SUMMARY,
  );
  const [loading, setLoading] = useState(Boolean(targetId));

  useEffect(() => {
    let active = true;
    if (!targetId) {
      setSummary(EMPTY_RATING_SUMMARY);
      setLoading(false);
      return;
    }
    setLoading(true);
    void getRatingSummary(targetType, targetId)
      .then((next) => {
        if (active) setSummary(next);
      })
      .catch(() => {
        // A failed summary must not break the card; show "New" instead.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [targetType, targetId]);

  useEffect(() => {
    if (!targetId) return;
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ targetType?: string; targetId?: string }>).detail;
      if (detail?.targetType && detail.targetType !== targetType) return;
      if (detail?.targetId && detail.targetId !== targetId) return;
      void getRatingSummary(targetType, targetId, { force: true })
        .then((next) => setSummary(next))
        .catch(() => {});
    };
    window.addEventListener(RATING_REVIEWS_CHANGED, onChange);
    return () => window.removeEventListener(RATING_REVIEWS_CHANGED, onChange);
  }, [targetType, targetId]);

  return { ...summary, loading };
}

/** Batched summaries for a page of results. */
export function useRatingSummaries(targetType: RatingTargetType, targetIds: string[]) {
  const key = targetIds.filter(Boolean).join("|");
  const [summaries, setSummaries] = useState<Record<string, RatingSummary>>({});
  const [loading, setLoading] = useState(Boolean(key));

  useEffect(() => {
    let active = true;
    const ids = key ? key.split("|") : [];
    if (!ids.length) {
      setSummaries({});
      setLoading(false);
      return;
    }
    setLoading(true);
    void fetchRatingSummaries(targetType, ids)
      .then((next) => {
        if (active) setSummaries(next);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [targetType, key]);

  return { summaries, loading };
}
