import { describe, expect, it } from "vitest";
import { seedWorkers } from "@/data/seed";
import {
  categoryMatches,
  formatAwayDate,
  formatDistance,
  getAvailability,
  getNearbyWorkers,
  getWorkerCity,
  isTrustFlagged,
  resolveCity,
} from "./nearby";
import type { Worker } from "@shared/workers";

const withFlags = (worker: Worker, flags: string[]): Worker => ({
  ...worker,
  trust_flags: flags,
});

describe("resolveCity", () => {
  it("resolves city names, aliases and neighbourhoods", () => {
    expect(resolveCity("Chennai")).toBe("Chennai");
    expect(resolveCity("Bengaluru")).toBe("Bangalore");
    expect(resolveCity("Adyar, Chennai")).toBe("Chennai");
    expect(resolveCity("HSR Layout")).toBe("Bangalore");
    expect(resolveCity("T. Nagar")).toBe("Chennai");
    expect(resolveCity("Coimbatore")).toBe("Coimbatore");
  });

  it("returns null for unknown places", () => {
    expect(resolveCity("Madurai")).toBeNull();
    expect(resolveCity("")).toBeNull();
  });
});

describe("getNearbyWorkers", () => {
  it("never mixes Bengaluru localities into a Chennai rail", () => {
    const { workers } = getNearbyWorkers({ workers: seedWorkers, location: "Chennai" });
    expect(workers.length).toBeGreaterThan(0);
    for (const worker of workers) {
      expect(getWorkerCity(worker)).toBe("Chennai");
    }
    expect(workers.some((worker) => worker.locality.includes("Bangalore"))).toBe(false);
  });

  it("filters a cleaner profile rail to cleaners only", () => {
    const { workers } = getNearbyWorkers({
      workers: seedWorkers,
      location: "Chennai",
      category: "Cleaning",
      excludeId: "w5",
    });
    expect(workers.every((worker) => categoryMatches(worker.category, "Cleaning"))).toBe(true);
    expect(workers.some((worker) => worker.id === "w5")).toBe(false);
  });

  it("accepts the web label (Cleaner) for the app label (Cleaning)", () => {
    const { workers } = getNearbyWorkers({
      workers: seedWorkers,
      location: "Chennai",
      category: "Cleaner",
    });
    expect(workers.map((worker) => worker.id)).toContain("w5");
  });

  it("excludes trust-flagged workers from every public surface", () => {
    const flagged = withFlags(seedWorkers[0], ["trustFlagged"]);
    const { workers } = getNearbyWorkers({
      workers: [flagged, seedWorkers[1]],
      location: "Chennai",
    });
    expect(workers.some((worker) => worker.id === flagged.id)).toBe(false);
  });

  it("keeps away workers in the list but demotes them to the end", () => {
    const { workers } = getNearbyWorkers({ workers: seedWorkers, location: "Chennai" });
    const awayIndex = workers.findIndex((worker) => worker.id === "w3");
    expect(awayIndex).toBe(workers.length - 1);
  });

  it("returns no away workers from an Available Today rail", () => {
    const { workers } = getNearbyWorkers({
      workers: seedWorkers,
      location: "Chennai",
      onlyAvailable: true,
    });
    expect(workers.length).toBeGreaterThan(0);
    expect(workers.every((worker) => worker.available_today && !worker.away_until)).toBe(true);
  });

  it("applies the 60 km radius to workers outside the city", () => {
    const farWorker: Worker = {
      ...seedWorkers[1],
      id: "far",
      locality: "Chennai",
      latitude: 10.0,
      longitude: 79.0,
      available_today: true,
    };
    const { workers, outOfRange } = getNearbyWorkers({
      workers: [farWorker, ...seedWorkers],
      location: "Chennai",
    });
    expect(workers.some((worker) => worker.id === "far")).toBe(false);
    expect(outOfRange).toBeGreaterThan(0);
  });

  it("injects a display distance for cards", () => {
    const { workers } = getNearbyWorkers({ workers: seedWorkers, location: "Chennai" });
    expect(workers.every((worker) => typeof worker.distanceKm === "number")).toBe(true);
  });
});

describe("formatting and availability", () => {
  it("formats raw ISO dates as 15 Dec", () => {
    expect(formatAwayDate("2026-12-15")).toBe("15 Dec");
  });

  it("formats distance the way the app does", () => {
    expect(formatDistance(0.4)).toBe("<1 km");
    expect(formatDistance(4.24)).toBe("4.2 km");
    expect(formatDistance(12)).toBe("12.0 km");
  });

  it("uses one badge with Away > Urgent > Available priority", () => {
    // Derive the away date instead of hard-coding it: a fixed seed date silently
    // stops being "away" once the calendar passes it and turns CI red.
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const awayUntil = tomorrow.toISOString().slice(0, 10);
    const awayWorker = { ...seedWorkers[2], away_until: awayUntil };

    expect(getAvailability(seedWorkers[0]).kind).toBe("urgent");
    expect(getAvailability(seedWorkers[1]).kind).toBe("available");
    expect(getAvailability(awayWorker).kind).toBe("away");
    expect(getAvailability(awayWorker).label).toBe(
      `Away until ${formatAwayDate(awayUntil)}`,
    );
    expect(getAvailability({ ...seedWorkers[1], available_today: false }).kind).toBe("none");
  });

  it("detects trust flags defensively", () => {
    expect(isTrustFlagged(withFlags(seedWorkers[0], ["trust_flagged"]))).toBe(true);
    expect(isTrustFlagged(seedWorkers[0])).toBe(false);
  });
});
