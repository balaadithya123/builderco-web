import type { RequestHandler, Response } from "express";
import { supabase } from "../lib/supabase";
import { phoneForUser } from "../lib/security";
import { requireUser } from "../lib/worker-identity";
// The old handler also clears the in-memory fallback cache in portfolio.ts.
// It only runs AFTER ownership is proven below. Remove it when portfolio.ts is next edited.
import { handleDeletePortfolioPhoto as legacyMemoryCleanup } from "./portfolio";

const db = supabase as any;

const parsePhotos = (raw: unknown): any[] => {
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const findWorker = async (phone: string) => {
  if (!phone) return null;
  for (const column of ["phone_number", "phone"]) {
    const { data, error } = await db
      .from("workers")
      .select("id,portfolio_photos")
      .eq(column, phone)
      .limit(1)
      .maybeSingle();
    if (!error && data) return data;
  }
  return null;
};

// DELETE /api/workers/portfolio/:photoId  (owner only)
export const handleDeletePortfolioPhoto: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const photoId = String(req.params.photoId || "").trim();
    if (!photoId) {
      res.status(400).json({ message: "Photo ID is required." });
      return;
    }
    const phone = phoneForUser(user);
    const worker = await findWorker(phone);

    let deleted = false;
    const { data: row } = await db
      .from("worker_portfolio")
      .select("id,user_id,worker_id")
      .eq("id", photoId)
      .maybeSingle();

    if (row) {
      const owns =
        row.user_id === user.id ||
        (!row.user_id &&
          (String(row.worker_id) === phone ||
            (worker && String(row.worker_id) === String(worker.id))));
      if (!owns) {
        res.status(404).json({ message: "Photo not found." });
        return;
      }
      const { error } = await db
        .from("worker_portfolio")
        .delete()
        .eq("id", photoId);
      if (error) throw error;
      deleted = true;
    }

    if (worker) {
      const photos = parsePhotos(worker.portfolio_photos);
      const kept = photos.filter((photo) => photo?.id !== photoId);
      if (kept.length !== photos.length) {
        const { error } = await db
          .from("workers")
          .update({ portfolio_photos: JSON.stringify(kept) })
          .eq("id", worker.id);
        if (error) throw error;
        deleted = true;
      }
    }

    if (!deleted) {
      res.status(404).json({ message: "Photo not found." });
      return;
    }

    try {
      const discard = {
        status() {
          return discard;
        },
        json() {
          return discard;
        },
      } as unknown as Response;
      await legacyMemoryCleanup(req, discard, () => undefined);
    } catch {
      // best-effort cache cleanup only
    }

    res.json({ message: "Portfolio photo deleted successfully." });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "UNAUTHORIZED") {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    console.error("[portfolio] delete error:", error);
    res.status(500).json({ message: "Unable to delete portfolio photo." });
  }
};
