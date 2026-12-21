import { isIP } from "node:net";
import type { CorsOptions } from "cors";
import type { User } from "@supabase/supabase-js";
import type {
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from "express";
import { normalizePhone, requireUser } from "./worker-identity";

/* ---------------------------- headers and CORS ---------------------------- */

export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=(self)",
  );
  next();
};

const BASE_ORIGINS = [
  "https://builderco.vercel.app",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://localhost:8080",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
];

const extraOrigins = () =>
  String(process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

/** Requests with no Origin (native Android client, curl) are unaffected. */
export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (BASE_ORIGINS.includes(origin) || extraOrigins().includes(origin)) {
      return callback(null, true);
    }
    if (/^https:\/\/builderco[a-z0-9-]*\.vercel\.app$/i.test(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  maxAge: 600,
};

/* ------------------------------ rate limiting ----------------------------- */

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export const clientIp = (req: Request): string => {
  const real = req.headers["x-real-ip"];
  if (typeof real === "string" && real.trim()) return real.trim();
  const forwarded = req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    ?.split(",")[0]
    ?.trim();
  return first || req.socket?.remoteAddress || "unknown";
};

/**
 * Fixed-window limiter, per warm serverless instance. It blunts abuse and cost
 * attacks; add a Vercel Firewall rate-limit rule for a hard cap.
 */
export const rateLimit =
  (name: string, max: number, windowMs: number): RequestHandler =>
  (req, res, next) => {
    const now = Date.now();
    if (buckets.size > 10_000) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
      }
    }
    const key = `${name}:${clientIp(req)}`;
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      res.setHeader(
        "Retry-After",
        String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))),
      );
      res.status(429).json({
        message: "Too many requests. Please wait a bit and try again.",
      });
      return;
    }
    next();
  };

/* --------------------------- identity helpers ----------------------------- */

export const requireSignedIn: RequestHandler = async (req, res, next) => {
  try {
    const user = await requireUser(req);
    res.locals.user = user;
    next();
  } catch {
    res.status(401).json({ message: "Please sign in." });
  }
};

/** Phone OTP is optional until SMS delivery is on (REQUIRE_PHONE_OTP=true). */
export const strictPhoneIdentity = () =>
  String(process.env.REQUIRE_PHONE_OTP ?? "false").trim().toLowerCase() ===
  "true";

/**
 * Phone used to link a login to a worker profile. Supabase-verified
 * `user.phone` always wins. `user_metadata.phone` is editable by any signed-in
 * user, so it is accepted only until phone OTP is required.
 */
export const phoneForUser = (user: User): string => {
  const verified = normalizePhone(user.phone);
  if (/^\d{10}$/.test(verified)) return verified;
  if (strictPhoneIdentity()) return "";
  const claimed = normalizePhone(user.user_metadata?.phone);
  return /^\d{10}$/.test(claimed) ? claimed : "";
};

/** With phone OTP required, rejects logins without a verified phone. */
export const requireLinkedPhone: RequestHandler = async (req, res, next) => {
  if (!strictPhoneIdentity()) {
    next();
    return;
  }
  try {
    const user = await requireUser(req);
    if (!/^\d{10}$/.test(normalizePhone(user.phone))) {
      res.status(403).json({ message: "Verify your phone number to continue." });
      return;
    }
    next();
  } catch {
    res.status(401).json({ message: "Please sign in." });
  }
};

/* ---------------------------- input hardening ----------------------------- */

const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export const cleanText = (value: unknown, max: number): string =>
  String(value ?? "")
    .replace(CONTROL_CHARS, "")
    .trim()
    .slice(0, max);

const oneLine = (value: unknown, max: number): string =>
  cleanText(value, max * 2)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** Commas, parentheses, quotes and backslashes break out of PostgREST filters. */
const SAFE_PARAM = /^[\p{L}\p{N} @+._:-]{1,100}$/u;

export const safeParam = (
  _req: Request,
  res: Response,
  next: NextFunction,
  value: unknown,
) => {
  if (!SAFE_PARAM.test(String(value ?? ""))) {
    res.status(400).json({ message: "Invalid identifier." });
    return;
  }
  next();
};

const isPrivateIp = (host: string): boolean => {
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (version === 6) {
    const h = host.toLowerCase();
    return (
      h === "::1" ||
      h === "::" ||
      h.startsWith("fc") ||
      h.startsWith("fd") ||
      h.startsWith("fe80") ||
      h.startsWith("::ffff:")
    );
  }
  return false;
};

/**
 * A photo is an uploaded image (data URL) or a public https link. The server
 * fetches these links for screening, so javascript:, file:, http:, localhost,
 * private ranges and cloud metadata addresses are refused (SSRF).
 * Optional ALLOWED_PHOTO_HOSTS pins links to your storage host.
 */
export const isAllowedPhotoUrl = (value: unknown): boolean => {
  if (typeof value !== "string" || !value) return false;
  if (value.length > 6_000_000) return false;
  if (value.startsWith("data:")) {
    return /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(
      value.slice(0, 40),
    );
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      isPrivateIp(host)
    ) {
      return false;
    }
    const pinned = String(process.env.ALLOWED_PHOTO_HOSTS ?? "")
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean);
    if (
      pinned.length > 0 &&
      !pinned.some((entry) => host === entry || host.endsWith(`.${entry}`))
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

export const requirePublicPhotoUrls =
  (...fields: string[]): RequestHandler =>
  (req, res, next) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    for (const field of fields) {
      const value = body[field];
      if (value === undefined || value === null || value === "") continue;
      if (!isAllowedPhotoUrl(value)) {
        res.status(400).json({
          message: "Photo must be an https link or an uploaded image.",
        });
        return;
      }
    }
    next();
  };

/* ------------------- AI endpoints: cap what reaches Gemini ----------------- */

export const sanitizeChatBody: RequestHandler = (req, res, next) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    res.status(400).json({ message: "A non-empty messages array is required." });
    return;
  }
  const messages = body.messages
    .slice(-12)
    .map((entry: any) => ({
      role: entry?.role === "assistant" ? "assistant" : "user",
      content: cleanText(entry?.content, 1000),
    }))
    .filter((entry) => entry.content);
  while (messages.length > 0 && messages[0].role !== "user") messages.shift();
  if (messages.length === 0) {
    res.status(400).json({ message: "A non-empty messages array is required." });
    return;
  }
  req.body = {
    messages,
    clientLocation: oneLine(body.clientLocation, 80) || undefined,
  };
  next();
};

const VOICE_ROUTES = new Set([
  "/home",
  "/search",
  "/saved",
  "/inbox",
  "/rate-guide",
  "/materials",
  "/worker-dashboard",
  "/worker-passbook",
  "/worker-commitments",
  "/callback-requests",
  "/profile",
  "/voice-onboarding",
]);

export const sanitizeVoiceBody: RequestHandler = (req, res, next) => {
  const body = (req.body ?? {}) as Record<string, any>;
  const audio = typeof body.audioBase64 === "string" ? body.audioBase64 : "";
  if (audio.length > 4_000_000) {
    res.status(413).json({ message: "That recording is too long." });
    return;
  }
  const context = (body.context ?? {}) as Record<string, any>;
  const role = String(context.role ?? "");
  req.body = {
    audioBase64: audio || undefined,
    mimeType:
      typeof body.mimeType === "string" ? body.mimeType.slice(0, 60) : undefined,
    text: typeof body.text === "string" ? cleanText(body.text, 600) : undefined,
    lang: typeof body.lang === "string" ? body.lang.slice(0, 5) : undefined,
    history: Array.isArray(body.history)
      ? body.history.slice(-6).map((entry: any) => ({
          role: entry?.role === "assistant" ? "assistant" : "user",
          content: cleanText(entry?.content, 400),
        }))
      : [],
    context: {
      role: /^[a-z_]{1,20}$/.test(role) ? role : "customer",
      route: oneLine(context.route, 60),
      location: oneLine(context.location, 80),
      availableToday: Boolean(context.availableToday),
    },
  };

  // The model can name any route; only let known app screens through.
  const originalJson = res.json.bind(res);
  res.json = ((payload: any) => {
    if (payload && Array.isArray(payload.actions)) {
      payload.actions = payload.actions.filter(
        (action: any) =>
          action?.type !== "navigate" || VOICE_ROUTES.has(String(action.route)),
      );
    }
    return originalJson(payload);
  }) as typeof res.json;
  next();
};

export const sanitizeTtsBody: RequestHandler = (req, _res, next) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  req.body = {
    text: cleanText(body.text, 600),
    lang: typeof body.lang === "string" ? body.lang.slice(0, 5) : undefined,
  };
  next();
};
