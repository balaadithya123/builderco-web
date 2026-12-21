/**
 * Hardened replacements for the agency handlers that had no real auth or
 * ownership checks (join, leave, remove-worker, affiliation, projects,
 * dashboard, callback status). The rest of agencies.ts is unchanged.
 */
import { randomInt } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { requireAdmin } from "../lib/admin-auth";
import { readRegisteredWorkers } from "../lib/registered-workers";
import { phoneForUser } from "../lib/security";
import { supabase } from "../lib/supabase";
import { normalizePhone, requireUser } from "../lib/worker-identity";

const db = supabase as any;
type Row = Record<string, any>;

const AGENCY_COLUMNS =
  "id,name,phone,email,categories,service_locations,location,team_size_band,logo_url,description,verified,agency_code,user_id";
const WORKER_COLUMNS = "id,name,agency_id,category,locality,phone_verified";
const ADMIN_ALIASES = ["admin", "agency-admin", "agn-admn"];

const adminAgencyTemplate = (): Row => ({
  id: "agency-admin",
  user_id: "admin-system",
  name: "Admin Agency",
  contact_person_name: "Admin",
  phone: "8825551402",
  email: "pgbalaadithya@gmail.com",
  categories: [
    "Electrician",
    "Plumber",
    "Carpenter",
    "Painter",
    "Cleaner",
    "AC Repair",
    "Other",
  ],
  service_locations: ["Chennai", "Trichy", "Kattur", "Tamil Nadu"],
  location: "Chennai, Trichy",
  team_size_band: "6-15",
  logo_url: null,
  description:
    "Verified multi-service agency providing licensed electricians, plumbers, carpenters, and technical repair teams across all zones.",
  verified: true,
  agency_code: "AGN-ADMN",
  created_at: new Date().toISOString(),
});

const ensureArray = (value: any): string[] => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* fall through */
    }
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
};

const stripPrefix = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^agn-/, "")
    .replace(/^agency-/, "");

/**
 * Exact match on the agency's own id / code / owner id only. The old code also
 * matched "agency-admin" for EVERY agency and used substring matching, which
 * showed one agency another agency's workers and customer leads.
 */
const matchesAgency = (value: unknown, agency: Row): boolean => {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return false;
  const candidates = [agency.id, agency.agency_code, agency.user_id]
    .filter(Boolean)
    .map((x) => String(x).trim().toLowerCase());
  if (candidates.includes(raw)) return true;
  const stripped = stripPrefix(raw);
  return Boolean(stripped) && candidates.some((c) => stripPrefix(c) === stripped);
};

const newAgencyCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "AGN-";
  for (let i = 0; i < 6; i++) code += chars[randomInt(chars.length)];
  return code;
};

const sendError = (res: Response, error: unknown, tag: string) => {
  const code = error instanceof Error ? error.message : "";
  if (code === "UNAUTHORIZED") {
    res.status(401).json({ message: "Your login session is invalid or expired." });
    return;
  }
  if (code === "FORBIDDEN") {
    res.status(403).json({ message: "You don't have access to this." });
    return;
  }
  console.error(`[agencies] ${tag} failed:`, error);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

const ownAgency = async (userId: string): Promise<Row | null> => {
  const { data, error } = await db
    .from("agencies")
    .select(AGENCY_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
};

const isAdminRequest = (req: Request) =>
  requireAdmin(req).then(
    () => true,
    () => false,
  );

/** The caller's own agency, or the admin agency for a confirmed admin. */
const agencyScope = async (req: Request) => {
  const user = await requireUser(req);
  const agency = await ownAgency(user.id);
  if (agency) return { user, agency };
  if (await isAdminRequest(req)) {
    return { user, agency: { ...adminAgencyTemplate(), user_id: user.id } as Row };
  }
  throw new Error("FORBIDDEN");
};

const findWorkerByPhone = async (phone: string): Promise<Row | null> => {
  for (const column of ["phone_number", "phone"]) {
    const { data, error } = await db
      .from("workers")
      .select(WORKER_COLUMNS)
      .eq(column, phone)
      .limit(1)
      .maybeSingle();
    if (!error && data) return data;
  }
  return null;
};

const findWorkerById = async (id: string): Promise<Row | null> => {
  const { data, error } = await db
    .from("workers")
    .select(WORKER_COLUMNS)
    .eq("id", id)
    .limit(1)
    .maybeSingle();
  return error ? null : (data ?? null);
};

const findAgency = async (input: string): Promise<Row | null> => {
  const upper = input.toUpperCase();
  const code = upper.startsWith("AGN-") ? upper : `AGN-${upper}`;
  const lookups: Array<[string, string]> = [
    ["agency_code", code],
    ["agency_code", upper],
    ["id", input],
    ["id", `agency-${input.toLowerCase()}`],
  ];
  for (const [column, value] of lookups) {
    const { data, error } = await db
      .from("agencies")
      .select(AGENCY_COLUMNS)
      .eq(column, value)
      .limit(1)
      .maybeSingle();
    if (!error && data) return data;
  }
  if (ADMIN_ALIASES.includes(input.toLowerCase())) return adminAgencyTemplate();
  return null;
};

/* --------------------------------- join ----------------------------------- */

// POST /api/agencies/join  (signed-in worker, joins as themselves)
export const handleJoinAgency: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const phone = phoneForUser(user);
    if (!phone) {
      res
        .status(403)
        .json({ message: "Verify your phone number before joining an agency." });
      return;
    }
    const rawInput = String(
      req.body?.agencyCode || req.body?.agencyId || req.body?.code || "",
    )
      .trim()
      .slice(0, 80);
    if (!rawInput) {
      res.status(400).json({
        message: "Please enter an agency code or ID (e.g. AGN-ADMN).",
      });
      return;
    }
    const agency = await findAgency(rawInput);
    if (!agency) {
      res.status(404).json({
        message: "Agency not found. Please verify the code or ID and try again.",
      });
      return;
    }

    const now = new Date().toISOString();
    const existing = await findWorkerByPhone(phone);
    let updated: Row | null = null;
    if (existing) {
      const { data, error } = await db
        .from("workers")
        .update({ agency_id: agency.id, updated_at: now })
        .eq("id", existing.id)
        .select("id,name,agency_id,category,locality,phone")
        .single();
      if (error) throw error;
      updated = data;
    } else {
      const payload = {
        id: `worker-${phone}`,
        name: String(user.user_metadata?.name || "Specialist").slice(0, 120),
        agency_id: agency.id,
        category: "General",
        locality: "Local area",
        phone,
        phone_number: phone,
        phone_verified: /^\d{10}$/.test(normalizePhone(user.phone)),
        available_today: true,
        contact_events_count: 0,
        created_at: now,
        updated_at: now,
      };
      const { data, error } = await db
        .from("workers")
        .upsert(payload)
        .select("id,name,agency_id,category,locality,phone")
        .single();
      if (error) throw error;
      updated = data ?? payload;
    }

    if (agency.user_id && agency.user_id !== "admin-system") {
      try {
        await db.from("notifications").insert({
          recipient_id: agency.user_id,
          type: "worker_joined",
          title: "New Worker Linked to Agency",
          message: `${updated?.name || "A worker"} successfully joined your agency roster.`,
          worker_id: updated?.id,
          read: false,
          created_at: now,
        });
      } catch {
        /* notification is best-effort */
      }
    }

    res.json({
      worker: updated,
      agency: {
        id: agency.id,
        name: agency.name,
        agency_code: agency.agency_code,
        verified: agency.verified,
        phone: agency.phone,
        team_size_band: agency.team_size_band,
      },
    });
  } catch (error) {
    sendError(res, error, "join");
  }
};

/* --------------------------------- leave ---------------------------------- */

// POST /api/agencies/leave  (signed-in worker leaves for themselves only)
export const handleLeaveAgency: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const phone = phoneForUser(user);
    const worker = phone ? await findWorkerByPhone(phone) : await findWorkerById(user.id);
    if (!worker) {
      res.status(404).json({ message: "No worker profile found for your account." });
      return;
    }
    const { error } = await db
      .from("workers")
      .update({ agency_id: null, updated_at: new Date().toISOString() })
      .eq("id", worker.id);
    if (error) throw error;
    res.json({ message: "Successfully unlinked from agency." });
  } catch (error) {
    sendError(res, error, "leave");
  }
};

/* ----------------------------- remove worker ------------------------------ */

// POST /api/agencies/remove-worker  (agency owner, own roster only)
export const handleRemoveWorkerFromAgency: RequestHandler = async (req, res) => {
  try {
    const { agency } = await agencyScope(req);
    const workerId = String(req.body?.workerId ?? "").trim().slice(0, 100);
    const phone = normalizePhone(req.body?.phone);
    let worker: Row | null = null;
    if (workerId) worker = await findWorkerById(workerId);
    if (!worker && /^\d{10}$/.test(phone)) worker = await findWorkerByPhone(phone);
    if (!worker || !matchesAgency(worker.agency_id, agency)) {
      res.status(404).json({ message: "That worker is not on your roster." });
      return;
    }
    const { error } = await db
      .from("workers")
      .update({ agency_id: null, updated_at: new Date().toISOString() })
      .eq("id", worker.id);
    if (error) throw error;
    res.json({
      success: true,
      message: "Worker has been removed from your agency roster.",
    });
  } catch (error) {
    sendError(res, error, "remove-worker");
  }
};

/* ------------------------------- affiliation ------------------------------ */

// GET /api/agencies/worker-affiliation  (public-safe: no raw filter strings)
export const handleGetWorkerAffiliation: RequestHandler = async (req, res) => {
  try {
    let userId = "";
    let userPhone = "";
    if (req.headers.authorization?.startsWith("Bearer ")) {
      try {
        const user = await requireUser(req);
        userId = user.id;
        userPhone = phoneForUser(user);
      } catch {
        /* anonymous lookup is allowed */
      }
    }
    const queryPhone = normalizePhone(req.query.phone || userPhone);
    const queryWorkerId = String(req.query.workerId || userId || "")
      .trim()
      .slice(0, 100);
    if (!queryPhone && !queryWorkerId) {
      res.json({ agency: null, worker: null });
      return;
    }

    let worker: Row | null = null;
    if (queryWorkerId) worker = await findWorkerById(queryWorkerId);
    if (!worker && /^\d{10}$/.test(queryPhone)) {
      worker = await findWorkerByPhone(queryPhone);
    }
    if (!worker || !worker.agency_id) {
      res.json({ agency: null, worker });
      return;
    }

    let agency: Row | null = null;
    const columns =
      "id,name,phone,email,agency_code,verified,team_size_band,categories,service_locations,description";
    for (const column of ["id", "agency_code"]) {
      const { data, error } = await db
        .from("agencies")
        .select(columns)
        .eq(column, String(worker.agency_id))
        .limit(1)
        .maybeSingle();
      if (!error && data) {
        agency = data;
        break;
      }
    }
    if (!agency && matchesAgency(worker.agency_id, adminAgencyTemplate())) {
      const { user_id: _omit, ...publicAdmin } = adminAgencyTemplate();
      agency = publicAdmin;
    }
    res.json({
      agency: agency ?? {
        id: worker.agency_id,
        name: "Affiliated Agency",
        verified: false,
      },
      worker,
    });
  } catch (error) {
    sendError(res, error, "affiliation");
  }
};

/* -------------------------------- dashboard ------------------------------- */

const isDummyProfile = (name?: string, phone?: string) => {
  const n = String(name || "").toLowerCase().trim();
  const p = String(phone || "").trim();
  return (
    n.includes("anika rao") ||
    n === "demo worker" ||
    n === "test worker" ||
    n === "sample worker" ||
    p === "9876543210" ||
    p === "1234567890" ||
    p === "0000000000"
  );
};

// GET /api/agencies/dashboard
export const handleGetAgencyDashboard: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const isAdmin = await isAdminRequest(req);
    const role = user.user_metadata?.role || user.app_metadata?.role;
    if (role !== "agency" && !isAdmin) throw new Error("FORBIDDEN");

    let agency = await ownAgency(user.id);

    // Claim an agency pre-registered for this person: unclaimed rows only,
    // verified identifiers only (never user_metadata, never "email contains admin").
    if (!agency) {
      const claims: Array<[string, string]> = [];
      const email = user.email_confirmed_at
        ? String(user.email ?? "").trim().toLowerCase()
        : "";
      const phone = normalizePhone(user.phone);
      if (email) claims.push(["email", email]);
      if (/^\d{10}$/.test(phone)) {
        claims.push(["phone", phone], ["phone", `+91${phone}`]);
      }
      for (const [column, value] of claims) {
        const { data } = await db
          .from("agencies")
          .select(AGENCY_COLUMNS)
          .eq(column, value)
          .is("user_id", null)
          .limit(1)
          .maybeSingle();
        if (!data) continue;
        const { error } = await db
          .from("agencies")
          .update({ user_id: user.id })
          .eq("id", data.id)
          .is("user_id", null);
        if (!error) {
          agency = { ...data, user_id: user.id };
          break;
        }
      }
    }

    if (!agency && isAdmin) {
      agency = { ...adminAgencyTemplate(), user_id: user.id };
      try {
        await db.from("agencies").upsert(agency);
      } catch {
        /* best-effort */
      }
    }

    if (!agency) {
      res.json({
        profileIncomplete: true,
        agency: {
          id: "",
          name: String(user.user_metadata?.name || ""),
          phone: normalizePhone(user.phone),
          email: user.email || "",
          categories: [],
          service_locations: [],
          team_size_band: "2-5",
          logo_url: null,
          location: "",
          description: "",
          verified: false,
          agency_code: "",
        },
        workers: [],
        stats: { linkedWorkers: 0, whatsappClicks7d: 0, callbacks7d: 0 },
        callbacks: [],
      });
      return;
    }

    if (!/^AGN-[A-Z0-9]{4,6}$/i.test(String(agency.agency_code ?? ""))) {
      const code = newAgencyCode();
      const now = new Date().toISOString();
      await db
        .from("agencies")
        .update({ agency_code: code, regenerated_at: now, updated_at: now })
        .eq("id", agency.id);
      agency.agency_code = code;
    }
    agency.categories = ensureArray(agency.categories);
    agency.service_locations = ensureArray(
      agency.service_locations || agency.location,
    );

    const keys = new Set<string>();
    for (const value of [agency.id, agency.agency_code, agency.user_id]) {
      if (!value) continue;
      const s = String(value).trim();
      const stripped = stripPrefix(s);
      for (const v of [s, s.toLowerCase(), s.toUpperCase(), stripped, stripped.toUpperCase()]) {
        if (v) keys.add(v);
      }
    }

    const workers = new Map<string, Row>();
    if (keys.size > 0) {
      const { data } = await db
        .from("workers")
        .select("*")
        .in("agency_id", Array.from(keys));
      for (const w of Array.isArray(data) ? data : []) {
        if (w?.id && matchesAgency(w.agency_id, agency)) {
          workers.set(String(w.id), w);
        }
      }
    }
    for (const w of (await readRegisteredWorkers()) as Row[]) {
      if (w?.id && !workers.has(String(w.id)) && matchesAgency(w.agency_id, agency)) {
        workers.set(String(w.id), w);
      }
    }
    const workersList = Array.from(workers.values()).filter(
      (w) => !isDummyProfile(w.name, w.phone),
    );

    let callbacks: Row[] = [];
    const workerIds = workersList.map((w) => w.id);
    if (workerIds.length > 0) {
      const { data } = await db
        .from("callback_requests")
        .select(
          "id,worker_id,client_name,client_phone,service_needed,preferred_time,notes,created_at,status",
        )
        .in("worker_id", workerIds)
        .order("created_at", { ascending: false })
        .limit(50);
      callbacks = Array.isArray(data) ? data : [];
    }

    res.json({
      agency,
      workers: workersList,
      stats: {
        linkedWorkers: workersList.length,
        whatsappClicks7d: workersList.reduce(
          (sum, w) => sum + (Number(w.contact_events_count) || 0),
          0,
        ),
        callbacks7d: callbacks.length,
      },
      callbacks,
    });
  } catch (error) {
    sendError(res, error, "dashboard");
  }
};

// PATCH /api/agencies/callbacks/:id  (only leads of this agency's workers)
export const handleUpdateAgencyCallbackStatus: RequestHandler = async (req, res) => {
  try {
    const { agency } = await agencyScope(req);
    const id = String(req.params.id || "");
    const parsed = z
      .object({ status: z.enum(["new", "contacted", "closed"]) })
      .safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ message: "Invalid callback update." });
      return;
    }
    const { data: callback } = await db
      .from("callback_requests")
      .select("id,worker_id")
      .eq("id", id)
      .maybeSingle();
    const worker = callback ? await findWorkerById(String(callback.worker_id)) : null;
    if (!callback || !worker || !matchesAgency(worker.agency_id, agency)) {
      res.status(404).json({ message: "Callback request not found." });
      return;
    }
    const { data, error } = await db
      .from("callback_requests")
      .update({ status: parsed.data.status })
      .eq("id", id)
      .select("id,status")
      .single();
    if (error) throw error;
    res.json({ callback: data });
  } catch (error) {
    sendError(res, error, "callback-status");
  }
};

/* -------------------------------- projects -------------------------------- */
// In-memory store, as before, but scoped per agency, authenticated, no demo seed data.

type ProjectStatus = "active" | "in_progress" | "completed" | "cancelled";
type Project = {
  id: string;
  agency_id: string;
  worker_id: string;
  worker_name: string;
  title: string;
  client_name: string;
  client_phone: string;
  service: string;
  location: string;
  deadline?: string;
  status: ProjectStatus;
  created_at: string;
};

const MAX_PROJECTS = 500;
const PROJECT_STATUSES: ProjectStatus[] = [
  "active",
  "in_progress",
  "completed",
  "cancelled",
];
let projects: Project[] = [];

const projectSchema = z.object({
  title: z.string().trim().min(1).max(160),
  client_name: z.string().trim().min(1).max(120),
  client_phone: z.string().trim().max(20).optional().default(""),
  worker_id: z.string().trim().min(1).max(100),
  worker_name: z.string().trim().max(120).optional().default("Specialist"),
  service: z.string().trim().max(80).optional().default("General Service"),
  location: z.string().trim().max(160).optional().default("Local area"),
  deadline: z.string().trim().max(40).optional(),
});

const rosterWorker = async (agency: Row, workerId: string): Promise<Row | null> => {
  const dbWorker = await findWorkerById(workerId);
  if (dbWorker && matchesAgency(dbWorker.agency_id, agency)) return dbWorker;
  for (const w of (await readRegisteredWorkers()) as Row[]) {
    if (String(w?.id) === workerId && matchesAgency(w.agency_id, agency)) return w;
  }
  return null;
};

const workerIdentitySet = async (req: Request) => {
  const user = await requireUser(req);
  const ids = new Set<string>([user.id.toLowerCase()]);
  const phone = phoneForUser(user);
  if (phone) {
    ids.add(phone);
    const worker = await findWorkerByPhone(phone);
    if (worker) ids.add(String(worker.id).toLowerCase());
  }
  return ids;
};

// GET /api/agencies/projects
export const handleGetAgencyProjects: RequestHandler = async (req, res) => {
  try {
    const { agency } = await agencyScope(req);
    res.json({
      projects: projects.filter((p) => p.agency_id === String(agency.id)),
    });
  } catch (error) {
    sendError(res, error, "projects:list");
  }
};

// POST /api/agencies/projects
export const handleCreateAgencyProject: RequestHandler = async (req, res) => {
  try {
    const { agency } = await agencyScope(req);
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: "Project title, client name, and assigned worker are required.",
      });
      return;
    }
    const input = parsed.data;
    const worker = await rosterWorker(agency, input.worker_id);
    if (!worker) {
      res.status(400).json({ message: "Choose a worker from your team." });
      return;
    }
    const project: Project = {
      id: `proj-${Date.now()}-${randomInt(1000, 9999)}`,
      agency_id: String(agency.id),
      worker_id: String(worker.id),
      worker_name: String(worker.name || input.worker_name),
      title: input.title,
      client_name: input.client_name,
      client_phone: input.client_phone,
      service: input.service,
      location: input.location,
      deadline: input.deadline || undefined,
      status: "active",
      created_at: new Date().toISOString(),
    };
    projects.unshift(project);
    if (projects.length > MAX_PROJECTS) projects = projects.slice(0, MAX_PROJECTS);
    res.status(201).json({ success: true, project });
  } catch (error) {
    sendError(res, error, "projects:create");
  }
};

// DELETE /api/agencies/projects/:id
export const handleDeleteAgencyProject: RequestHandler = async (req, res) => {
  try {
    const { agency } = await agencyScope(req);
    const id = String(req.params.id || "");
    if (!id) {
      res.status(400).json({ message: "Project ID is required." });
      return;
    }
    const before = projects.length;
    projects = projects.filter(
      (p) => !(p.id === id && p.agency_id === String(agency.id)),
    );
    res.json({
      success: true,
      message: "Project assignment deleted successfully.",
      deleted: before !== projects.length,
    });
  } catch (error) {
    sendError(res, error, "projects:delete");
  }
};

// GET /api/workers/projects  (the signed-in worker's own assignments)
export const handleGetWorkerProjects: RequestHandler = async (req, res) => {
  try {
    const ids = await workerIdentitySet(req);
    res.json({
      projects: projects.filter((p) => ids.has(p.worker_id.toLowerCase())),
    });
  } catch (error) {
    sendError(res, error, "worker-projects");
  }
};

// PATCH /api/workers/projects/:id/status  (assigned worker only)
export const handleUpdateWorkerProjectStatus: RequestHandler = async (req, res) => {
  try {
    const ids = await workerIdentitySet(req);
    const id = String(req.params.id || "");
    const status = req.body?.status as ProjectStatus;
    if (!id) {
      res.status(400).json({ message: "Project ID is required." });
      return;
    }
    if (!PROJECT_STATUSES.includes(status)) {
      res.status(400).json({
        message:
          "Valid status ('active', 'in_progress', 'completed', 'cancelled') is required.",
      });
      return;
    }
    const project = projects.find(
      (p) => p.id === id && ids.has(p.worker_id.toLowerCase()),
    );
    if (!project) {
      res.status(404).json({ message: "Project assignment not found." });
      return;
    }
    project.status = status;
    res.json({
      success: true,
      message: `Project status updated to ${status}.`,
      project,
    });
  } catch (error) {
    sendError(res, error, "worker-project-status");
  }
};
