import { describe, expect, it } from "vitest";
import { isKnownRole, normalizeRole, roleHomePath } from "./role";

describe("role helpers", () => {
  it("treats every stored account role as known, including legacy employer", () => {
    expect(isKnownRole("worker")).toBe(true);
    expect(isKnownRole("agency")).toBe(true);
    expect(isKnownRole("supplier")).toBe(true);
    expect(isKnownRole("customer")).toBe(true);
    expect(isKnownRole("employer")).toBe(true);
    expect(isKnownRole(undefined)).toBe(false);
    expect(isKnownRole("")).toBe(false);
  });

  it("maps legacy employer to customer and routes by role", () => {
    expect(normalizeRole("employer")).toBe("customer");
    expect(normalizeRole("worker")).toBe("worker");
    expect(roleHomePath(normalizeRole("employer"))).toBe("/home");
    expect(roleHomePath("customer")).toBe("/home");
    expect(roleHomePath("worker")).toBe("/worker-dashboard");
    expect(roleHomePath("agency")).toBe("/agency");
    expect(roleHomePath("supplier")).toBe("/supplier");
  });
});
