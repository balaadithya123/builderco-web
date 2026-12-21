import type { Request, RequestHandler, Response } from "express";
import { supabase } from "../lib/supabase";
import { phoneForUser } from "../lib/security";
import { normalizePhone, requireUser } from "../lib/worker-identity";
import { getAllWorkers } from "./workers";

const db = supabase as any;

/**
 * Worker ids that belong to the caller. Identity comes ONLY from the phone
 * number (see phoneForUser). user_metadata.worker_id / profile_id and name
 * matching were removed: any signed-in user could edit them and read another
 * worker's customer leads.
 */
const callerWorkerIds = async (req: Request): Promise<Set<string>> => {
  const user = await requireUser(req);
  const phone = phoneForUser(user);
  if (!phone) throw new Error("PHONE_NOT_VERIFIED");
  const ids = new Set<string>([phone]);
  for (const column of ["phone_number", "phone"]) {
    const { data, error } = await db.from("workers").select("id").eq(column, phone);
    if (error) continue;
    for (const row of data ?? []) ids.add(String(row.id));
  }
  for (const worker of await getAllWorkers()) {
    if (normalizePhone(worker.phone) === phone) ids.add(String(worker.id));
  }
  return ids;
};

const ownedCallback = async (req: Request, id: string) => {
  const ids = await callerWorkerIds(req);
  const { data, error } = await db
    .from("callback_requests")
    .select("id,worker_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data || !ids.has(String(data.worker_id))) throw new Error("NOT_FOUND");
  return data as { id: string; worker_id: string };
};

const sendError = (res: Response, error: unknown, tag: string) => {
  const code = error instanceof Error ? error.message : "";
  if (code === "UNAUTHORIZED") {
    res.status(401).json({ message: "Your login session is invalid or expired." });
    return;
  }
  if (code === "PHONE_NOT_VERIFIED") {
    res
      .status(403)
      .json({ message: "Verify your phone number to manage callback requests." });
    return;
  }
  if (code === "NOT_FOUND") {
    res.status(404).json({ message: "Callback request not found." });
    return;
  }
  console.error(`[callback-requests] ${tag} failed:`, error);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

export const handleGetWorkerCallbackRequests: RequestHandler = async (req, res) => {
  try {
    const ids = await callerWorkerIds(req);
    const { data, error } = await db
      .from("callback_requests")
      .select(
        "id,client_name,client_phone,service_needed,preferred_time,notes,created_at,status",
      )
      .in("worker_id", Array.from(ids))
      .order("created_at", { ascending: false });
    if (error) throw error;
    res.json({ requests: data ?? [] });
  } catch (error) {
    sendError(res, error, "load");
  }
};

export const handleDeleteWorkerCallbackRequest: RequestHandler = async (req, res) => {
  try {
    const id = String(req.params.id || "");
    if (!id) {
      res.status(400).json({ message: "Callback ID is required." });
      return;
    }
    const row = await ownedCallback(req, id);
    const { error } = await db
      .from("callback_requests")
      .delete()
      .eq("id", row.id)
      .eq("worker_id", row.worker_id);
    if (error) throw error;
    res.json({ success: true, message: "Callback request deleted." });
  } catch (error) {
    sendError(res, error, "delete");
  }
};

export const handleUpdateWorkerCallbackStatus: RequestHandler = async (req, res) => {
  try {
    const id = String(req.params.id || "");
    const status = String(req.body?.status ?? "");
    if (!id) {
      res.status(400).json({ message: "Callback ID is required." });
      return;
    }
    if (!/^[a-z_]{2,20}$/.test(status)) {
      res.status(400).json({ message: "A valid status is required." });
      return;
    }
    const row = await ownedCallback(req, id);
    const { error } = await db
      .from("callback_requests")
      .update({ status })
      .eq("id", row.id)
      .eq("worker_id", row.worker_id);
    if (error) throw error;
    res.json({ success: true, message: "Callback status updated." });
  } catch (error) {
    sendError(res, error, "update");
  }
};
