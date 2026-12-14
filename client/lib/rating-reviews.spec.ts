import { describe, expect, it } from "vitest";
import {
  EMPTY_RATING_SUMMARY,
  MAX_FEEDBACK_LENGTH,
  canSubmitRating,
  isValidStarRating,
  normaliseFeedback,
  resolveAuthorName,
  summariseStars,
} from "./rating-reviews";

describe("summariseStars", () => {
  it("returns an empty summary when there are no reviews", () => {
    expect(summariseStars([])).toEqual(EMPTY_RATING_SUMMARY);
    expect(summariseStars([])).toEqual({ average: 0, count: 0 });
  });

  it("averages the rows to one decimal, like the Android client", () => {
    expect(summariseStars([5])).toEqual({ average: 5, count: 1 });
    expect(summariseStars([5, 4])).toEqual({ average: 4.5, count: 2 });
    expect(summariseStars([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
    expect(summariseStars([1, 2, 3, 4, 5])).toEqual({ average: 3, count: 5 });
  });

  it("ignores values the table's check constraint would reject", () => {
    expect(summariseStars([5, 0, 6, null, undefined, NaN, 3])).toEqual({
      average: 4,
      count: 2,
    });
  });
});

describe("isValidStarRating", () => {
  it("accepts only the integers 1 to 5", () => {
    for (const value of [1, 2, 3, 4, 5]) expect(isValidStarRating(value)).toBe(true);
    for (const value of [0, 6, -1, 3.5, "4", null, undefined, NaN]) {
      expect(isValidStarRating(value)).toBe(false);
    }
  });
});

describe("canSubmitRating", () => {
  it("requires a real author id and a 1–5 star selection", () => {
    expect(canSubmitRating("8f3c-user-id", 5)).toBe(true);
    expect(canSubmitRating("8f3c-user-id", 1)).toBe(true);
    expect(canSubmitRating("8f3c-user-id", 0)).toBe(false);
    expect(canSubmitRating("8f3c-user-id", 6)).toBe(false);
    expect(canSubmitRating(null, 5)).toBe(false);
    expect(canSubmitRating(undefined, 5)).toBe(false);
    expect(canSubmitRating("", 5)).toBe(false);
    expect(canSubmitRating("   ", 5)).toBe(false);
  });
});

describe("normaliseFeedback", () => {
  it("trims and treats missing feedback as an empty string", () => {
    expect(normaliseFeedback("  Good work  ")).toBe("Good work");
    expect(normaliseFeedback(null)).toBe("");
    expect(normaliseFeedback(undefined)).toBe("");
    expect(normaliseFeedback("   ")).toBe("");
  });

  it("caps at the column's 2000-character check", () => {
    const long = "x".repeat(MAX_FEEDBACK_LENGTH + 50);
    expect(normaliseFeedback(long)).toHaveLength(MAX_FEEDBACK_LENGTH);
  });
});

describe("resolveAuthorName", () => {
  it("prefers the session metadata name and never falls back to an email", () => {
    expect(resolveAuthorName({ user_metadata: { name: "Priya S" } })).toBe("Priya S");
    expect(resolveAuthorName({ user_metadata: { full_name: "Ramesh Kumar" } })).toBe(
      "Ramesh Kumar",
    );
    expect(resolveAuthorName({ user_metadata: { display_name: "Meena" } })).toBe("Meena");
    expect(resolveAuthorName({ user_metadata: {} })).toBe("Builderco customer");
    expect(resolveAuthorName(null)).toBe("Builderco customer");
  });

  it("trims long names to a sane column width", () => {
    const long = "a".repeat(120);
    expect(resolveAuthorName({ user_metadata: { name: long } })).toHaveLength(80);
  });
});
