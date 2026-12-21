import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import cors from "cors";
import {
  handleGetWorkers,
  handleRegisterWorker,
  handleUpdateWorkerAvailability,
  handleUpdateWorkerPhoto,
  handleUpdateWorkerProfile,
} from "./routes/workers";
import {
  handleGetNotifications,
  handleWatchWorker,
} from "./routes/notifications";
import {
  handleGetWorkerCallbackRequests,
  handleDeleteWorkerCallbackRequest,
  handleUpdateWorkerCallbackStatus,
} from "./routes/callback-requests";
import {
  handleGetWorkerStats,
  handleRecordWorkerReferral,
} from "./routes/growth";
import {
  handleGetAgencies,
  handleGetAgencyTeam,
  handleGetMyAgency,
  handleRegisterAgency,
  handleRegenerateAgencyCode,
} from "./routes/agencies";
import {
  handleJoinAgency,
  handleGetWorkerAffiliation,
  handleLeaveAgency,
  handleGetAgencyDashboard,
  handleUpdateAgencyCallbackStatus,
  handleRemoveWorkerFromAgency,
  handleGetAgencyProjects,
  handleCreateAgencyProject,
  handleDeleteAgencyProject,
  handleGetWorkerProjects,
  handleUpdateWorkerProjectStatus,
} from "./routes/agencies-secure";
import { handleCompletePhoneVerification } from "./routes/phone-verification";
import { handleGeocode, handleReverseGeocode } from "./routes/maps";
import { handleServiceChat } from "./routes/chat";
import { handleVoiceOnboarding } from "./routes/voice-onboarding";
import {
  handleVoiceAssistantTurn,
  handleVoiceTts,
} from "./routes/voice-assistant";
import { handleScreenPortfolio } from "./routes/portfolio-screen";
import { handleEvaluateRanking } from "./routes/ranking";
import {
  handleGetWorkerPortfolio,
  handleGetMyPortfolio,
  handleUploadPortfolio,
  handleGetAdminWorkersWithFlags,
  handleResolveWorkerFlags,
  handleToggleWorkerVerification,
} from "./routes/portfolio";
import { handleDeletePortfolioPhoto } from "./routes/portfolio-delete";
import { handlePostANeed, handleRecordLead } from "./routes/post-a-need";
import {
  handleCreateSupplierProduct,
  handleDeleteSupplierProduct,
  handleGetPublicSuppliers,
  handleGetSupplierDashboard,
  handleGetSupplierProducts,
  handleGetSupplierProfile,
  handleGetSupplierQuotes,
  handleRegisterSupplier,
  handleUpdateSupplierProduct,
  handleUpdateSupplierProfile as handlePutSupplierProfile,
} from "./routes/suppliers";
import {
  handleCreateTrackRecord,
  handleGetWorkerTrackRecord,
} from "./routes/track-record";
import {
  handleGetProfile,
  handleMarkPhoneVerified,
  handlePutProfile,
} from "./routes/profile";
import {
  handleCreateJobSlip,
  handleGetMyPassbook,
  handleCancelJobSlip,
  handlePreviewJobSlip,
  handleRespondJobSlip,
  handlePutWorkerRates,
  handleGetPublicPassbook,
  handleGetRateGuide,
} from "./routes/passbook";
import {
  corsOptions,
  rateLimit,
  requireLinkedPhone,
  requirePublicPhotoUrls,
  requireSignedIn,
  safeParam,
  sanitizeChatBody,
  sanitizeTtsBody,
  sanitizeVoiceBody,
  securityHeaders,
} from "./lib/security";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Routes that legitimately carry images or audio keep the large body limit.
const LARGE_BODY_PATHS = [
  /^\/api\/workers\/(?:portfolio|photo|register|profile)$/,
  /^\/api\/voice-/,
  /^\/api\/portfolio\/screen$/,
];

export function createServer() {
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use(cors(corsOptions));

  const largeJson = express.json({ limit: "15mb" });
  const smallJson = express.json({ limit: "1mb" });
  app.use((req, res, next) =>
    (LARGE_BODY_PATHS.some((re) => re.test(req.path)) ? largeJson : smallJson)(
      req,
      res,
      next,
    ),
  );
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // Ids from the URL end up in database filters: refuse anything odd.
  for (const name of ["id", "workerId", "photoId"]) app.param(name, safeParam);

  app.use("/api", rateLimit("api", 1500, 10 * MINUTE));
  const aiLimit = rateLimit("ai", 60, 10 * MINUTE);

  app.get("/api/ping", (_req, res) =>
    res.json({ message: process.env.PING_MESSAGE ?? "ping" }),
  );
  app.get("/api/maps/geocode", rateLimit("maps", 120, 10 * MINUTE), handleGeocode);
  app.get(
    "/api/maps/reverse-geocode",
    rateLimit("maps", 120, 10 * MINUTE),
    handleReverseGeocode,
  );

  // AI endpoints: rate limited, inputs capped before they reach Gemini.
  app.post("/api/chat", aiLimit, sanitizeChatBody, handleServiceChat);
  app.post("/api/voice-onboarding", aiLimit, handleVoiceOnboarding);
  app.post(
    "/api/voice-assistant/turn",
    aiLimit,
    sanitizeVoiceBody,
    handleVoiceAssistantTurn,
  );
  app.post("/api/voice-assistant/tts", aiLimit, sanitizeTtsBody, handleVoiceTts);
  app.post("/api/portfolio/screen", aiLimit, handleScreenPortfolio);
  app.post("/api/ranking/evaluate", aiLimit, handleEvaluateRanking);

  app.get("/api/workers", handleGetWorkers);
  app.post(
    "/api/workers/register",
    rateLimit("register", 15, HOUR),
    requirePublicPhotoUrls("photoUrl"),
    handleRegisterWorker,
  );
  app.post(
    "/api/workers/profile",
    requireLinkedPhone,
    requirePublicPhotoUrls("photo_url"),
    handleUpdateWorkerProfile,
  );
  app.post(
    "/api/workers/photo",
    requireLinkedPhone,
    requirePublicPhotoUrls("photoUrl"),
    handleUpdateWorkerPhoto,
  );
  app.post(
    "/api/workers/availability",
    requireLinkedPhone,
    handleUpdateWorkerAvailability,
  );
  app.post(
    "/api/phone-verification/complete",
    rateLimit("otp", 30, HOUR),
    handleCompletePhoneVerification,
  );
  app.get("/api/callback-requests", handleGetWorkerCallbackRequests);
  app.delete("/api/callback-requests/:id", handleDeleteWorkerCallbackRequest);
  app.patch("/api/callback-requests/:id", handleUpdateWorkerCallbackStatus);
  app.get("/api/worker-stats", handleGetWorkerStats);
  app.post(
    "/api/worker-referral",
    rateLimit("referral", 30, HOUR),
    handleRecordWorkerReferral,
  );
  app.post("/api/notifications/watch", handleWatchWorker);
  app.get("/api/notifications", handleGetNotifications);

  app.post("/api/agencies/register", handleRegisterAgency);
  app.get("/api/agencies/me", handleGetMyAgency);
  app.get("/api/agencies/dashboard", handleGetAgencyDashboard);
  app.patch("/api/agencies/callbacks/:id", handleUpdateAgencyCallbackStatus);
  app.post("/api/agencies/regenerate-code", handleRegenerateAgencyCode);
  app.post("/api/agencies/join", rateLimit("join", 30, HOUR), handleJoinAgency);
  app.post("/api/agencies/leave", handleLeaveAgency);
  app.post("/api/agencies/remove-worker", handleRemoveWorkerFromAgency);
  app.get("/api/agencies/projects", handleGetAgencyProjects);
  app.post("/api/agencies/projects", handleCreateAgencyProject);
  app.delete("/api/agencies/projects/:id", handleDeleteAgencyProject);
  app.get("/api/agencies/worker-affiliation", handleGetWorkerAffiliation);
  app.get("/api/agencies", handleGetAgencies);
  app.get("/api/workers/projects", handleGetWorkerProjects);
  app.patch(
    "/api/workers/projects/:id/status",
    handleUpdateWorkerProjectStatus,
  );
  app.get("/api/agencies/:id", handleGetAgencyTeam);

  // Supplier accounts and workspace (bearer-authenticated, service-role writes).
  app.post("/api/suppliers/register", handleRegisterSupplier);
  app.get("/api/suppliers", handleGetPublicSuppliers);
  app.get("/api/supplier/dashboard", handleGetSupplierDashboard);
  app.get("/api/supplier/profile", handleGetSupplierProfile);
  app.put("/api/supplier/profile", handlePutSupplierProfile);
  app.get("/api/supplier/products", handleGetSupplierProducts);
  app.post("/api/supplier/products", handleCreateSupplierProduct);
  app.patch("/api/supplier/products/:id", handleUpdateSupplierProduct);
  app.delete("/api/supplier/products/:id", handleDeleteSupplierProduct);
  app.get("/api/supplier/quotes", handleGetSupplierQuotes);

  // Shared account profile (bearer-authenticated).
  app.get("/api/profile", handleGetProfile);
  app.put("/api/profile", handlePutProfile);
  app.post("/api/profile/phone-verified", handleMarkPhoneVerified);

  app.get("/api/workers/portfolio/my", requireLinkedPhone, handleGetMyPortfolio);
  app.get("/api/workers/:id/portfolio", handleGetWorkerPortfolio);
  app.post("/api/workers/portfolio", requireLinkedPhone, handleUploadPortfolio);
  app.delete("/api/workers/portfolio/:photoId", handleDeletePortfolioPhoto);
  const adminLimit = rateLimit("admin", 120, 10 * MINUTE);
  app.get("/api/admin/workers", adminLimit, handleGetAdminWorkersWithFlags);
  app.post(
    "/api/admin/workers/:workerId/resolve-flags",
    adminLimit,
    handleResolveWorkerFlags,
  );
  app.post(
    "/api/admin/workers/:workerId/toggle-verify",
    adminLimit,
    handleToggleWorkerVerification,
  );
  app.post(
    "/api/workers/post-a-need",
    rateLimit("need", 30, 10 * MINUTE),
    handlePostANeed,
  );
  app.post(
    "/api/workers/:id/lead",
    rateLimit("lead", 60, 10 * MINUTE),
    handleRecordLead,
  );
  app.post("/api/passbook/jobs", handleCreateJobSlip);
  app.get("/api/passbook/mine", handleGetMyPassbook);
  app.post("/api/passbook/jobs/:id/cancel", handleCancelJobSlip);
  app.get("/api/passbook/slips/:token", handlePreviewJobSlip);
  app.post("/api/passbook/slips/:token/respond", handleRespondJobSlip);
  app.put("/api/passbook/rates", handlePutWorkerRates);
  app.get("/api/passbook/workers/:id", handleGetPublicPassbook);
  app.get("/api/rate-guide", handleGetRateGuide);
  app.post(
    "/api/track-record",
    requireSignedIn,
    rateLimit("track", 30, HOUR),
    requirePublicPhotoUrls("photo_url"),
    handleCreateTrackRecord,
  );
  app.get("/api/workers/:id/track-record", handleGetWorkerTrackRecord);

  // (Removed) /api/download-zip served project-source.zip to anyone.

  // Never leak stack traces or internal messages for unhandled errors.
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = Number(err?.status ?? err?.statusCode);
    if (status === 413) {
      res.status(413).json({ message: "That upload is too large." });
      return;
    }
    if (status >= 400 && status < 500) {
      res.status(status).json({ message: "Invalid request." });
      return;
    }
    console.error("[server] unhandled error:", err);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  });

  return app;
}
