import type { RequestHandler } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { phoneForUser } from "../lib/security";
import { requireUser } from "../lib/worker-identity";

const db = supabase as any;

const referralSchema = z.object({
  workerId: z.string().trim().min(1).max(100),
  referralSource: z.string().trim().max(200).min(1),
});

export const handleRecordWorkerReferral: RequestHandler = async (req, res) => {
  try {
    const body = referralSchema.parse(req.body);
    const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { error } = await supabase
      .from("workers")
      .update({ referral_source: body.referralSource })
      .eq("id", body.workerId)
      .is("referral_source", null)
      .gte("created_at", cutoff);
    if (error) throw error;
    res.json({ ok: true });
  } catch {
    res.status(400).json({ message: "Unable to record referral." });
  }
};

export const handleGetWorkerStats: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    if (user.user_metadata?.role !== "worker") throw new Error("FORBIDDEN");
    // Identity is the phone number only. user_metadata.worker_id was removed:
    // any signed-in user could set it and read another worker's stats/referral code.
    const phone = phoneForUser(user);

    let worker: {
      id: string;
      referral_code: string | null;
      phone_verified: boolean;
    } | null = null;
    if (phone) {
      for (const column of ["phone_number", "phone"]) {
        const { data, error } = await db
          .from("workers")
          .select("id,referral_code,phone_verified")
          .eq(column, phone)
          .limit(1)
          .maybeSingle();
        if (!error && data) {
          worker = data;
          break;
        }
      }
    }
    if (!worker) {
      res.json({
        profileViewsThisWeek: 0,
        referralCode: null,
        phoneVerified: false,
      });
      return;
    }

    const { count: totalCount, error: totalError } = await supabase
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "profile_view")
      .eq("worker_id", worker.id);
    if (totalError) throw totalError;

    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(
      now.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1),
    );
    startOfWeek.setHours(0, 0, 0, 0);

    const { count: weeklyCount, error: weeklyError } = await supabase
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "profile_view")
      .eq("worker_id", worker.id)
      .gte("created_at", startOfWeek.toISOString());
    if (weeklyError) throw weeklyError;

    res.json({
      profileViewsTotal: totalCount ?? 0,
      profileViewsThisWeek: weeklyCount ?? 0,
      referralCode: worker.referral_code ?? null,
      phoneVerified: Boolean(worker.phone_verified),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "UNAUTHORIZED") {
      res.status(401).json({ message: "Your login session is invalid or expired." });
      return;
    }
    if (code === "FORBIDDEN") {
      res.status(403).json({ message: "Worker account required." });
      return;
    }
    console.error("[worker-stats] failed:", error);
    res
      .status(500)
      .json({ message: "Unable to load your profile reach right now." });
  }
};
