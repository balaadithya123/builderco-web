import "dotenv/config";
import path from "path";
import express from "express";
import cors from "cors";
import { supabase } from "./lib/supabase";
import {
  handleGetWorkers,
  handleRegisterWorker,
  handleUpdateWorkerAvailability,
  handleUpdateWorkerPhoto,
  handleUpdateWorkerProfile,
} from "./routes/workers";
import {
  handleGetNotifications,
  handleMarkNotificationRead,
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
} from "./routes/agencies";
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
  handleDeletePortfolioPhoto,
  handleGetAdminWorkersWithFlags,
  handleResolveWorkerFlags,
  handleToggleWorkerVerification,
} from "./routes/portfolio";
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
  handlePasswordResetRequest,
  handlePasswordResetSetNew,
  handlePasswordResetVerify,
  handlePasswordChange,
  handleDeleteAccountVerify,
  handleSignOutAll,
} from "./routes/profile";

// Production runtime: Supabase credentials are supplied through Vercel environment variables; Gemini remains optional.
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

export function createServer() {
  const app = express();

  // Restrict CORS to trusted origins only (CWE-264/CWE-801)
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",")
    : [];
  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : false,
      credentials: true,
    })
  );

  // Rate limiting: per-IP per-path using Supabase for persistence (serverless-compatible).
  // Skips gracefully if the database table is absent, so existing deployments are not broken.
  // Uses the shared Supabase client from server/lib/supabase.
  app.use(async (req, res, next) => {
    try {
      const ip = req.ip || 'unknown';
      const path = req.path;
      const now = Date.now();
      const windowMs = 15 * 60 * 1000;
      const limit = 100;
      const { data, error } = await supabase.from('rate_limits').select('count, reset_at').eq('ip', ip).eq('path', path).single();
      if (error && error.code !== 'PGRST116') {
        return next(); // table absent or transient error: allow
      }
      if (data) {
        if (now > (data.reset_at || 0)) {
          // Reset counter for new window
          const newCount = 1;
          await supabase.from('rate_limits').update({ count: newCount, reset_at: now + windowMs }).eq('ip', ip).eq('path', path);
          return next();
        }
        // Calculate new count manually (no increment method available)
        const newCount = (data.count || 0) + 1;
        if (newCount >= limit) {
          res.status(429).json({ message: 'Too many requests. Please try again later.' });
          return;
        }
        await supabase.from('rate_limits').update({ count: newCount }).eq('ip', ip).eq('path', path);
        return next();
      }
      // Create new entry
      await supabase.from('rate_limits').insert({ ip, path, count: 1, reset_at: now + windowMs });
    } catch (_) {
      // transient DB issue: allow the request through
    }
    next();
  });

  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true, limit: "5mb" }));
  app.get("/api/ping", (_req, res) =>
    res.json({ message: process.env.PING_MESSAGE ?? "ping" }),
  );
  app.get("/api/maps/geocode", handleGeocode);
  app.get("/api/maps/reverse-geocode", handleReverseGeocode);
  app.post("/api/chat", handleServiceChat);
  app.post("/api/voice-onboarding", handleVoiceOnboarding);
  app.post("/api/voice-assistant/turn", handleVoiceAssistantTurn);
  app.post("/api/voice-assistant/tts", handleVoiceTts);
  app.post("/api/portfolio/screen", handleScreenPortfolio);
  app.post("/api/ranking/evaluate", handleEvaluateRanking);
  app.get("/api/workers", handleGetWorkers);
  app.post("/api/workers/register", handleRegisterWorker);
  app.post("/api/workers/profile", handleUpdateWorkerProfile);
  app.post("/api/workers/photo", handleUpdateWorkerPhoto);
  app.post("/api/workers/availability", handleUpdateWorkerAvailability);
  app.post("/api/phone-verification/complete", handleCompletePhoneVerification);
  app.get("/api/callback-requests", handleGetWorkerCallbackRequests);
  app.delete("/api/callback-requests/:id", handleDeleteWorkerCallbackRequest);
  app.patch("/api/callback-requests/:id", handleUpdateWorkerCallbackStatus);
  app.get("/api/worker-stats", handleGetWorkerStats);
  app.post("/api/worker-referral", handleRecordWorkerReferral);
  app.post("/api/notifications/watch", handleWatchWorker);
  app.get("/api/notifications", handleGetNotifications);
  app.post("/api/agencies/register", handleRegisterAgency);
  app.get("/api/agencies/me", handleGetMyAgency);
  app.get("/api/agencies/dashboard", handleGetAgencyDashboard);
  app.patch("/api/agencies/callbacks/:id", handleUpdateAgencyCallbackStatus);
  app.post("/api/agencies/regenerate-code", handleRegenerateAgencyCode);
  app.post("/api/agencies/join", handleJoinAgency);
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
  app.post("/api/password-reset/request", handlePasswordResetRequest);
  app.post("/api/password-reset/set-new", handlePasswordResetSetNew);
  app.post("/api/password-reset/verify", handlePasswordResetVerify);
  app.post("/api/password-change", handlePasswordChange);
  app.post("/api/delete-account/verify", handleDeleteAccountVerify);
  app.post("/api/sign-out-all", handleSignOutAll);

  app.get("/api/workers/portfolio/my", handleGetMyPortfolio);
  app.get("/api/workers/:id/portfolio", handleGetWorkerPortfolio);
  app.post("/api/workers/portfolio", handleUploadPortfolio);
  app.delete("/api/workers/portfolio/:photoId", handleDeletePortfolioPhoto);
  app.get("/api/admin/workers", handleGetAdminWorkersWithFlags);
  app.post(
    "/api/admin/workers/:workerId/resolve-flags",
    handleResolveWorkerFlags,
  );
  app.post(
    "/api/admin/workers/:workerId/toggle-verify",
    handleToggleWorkerVerification,
  );
  app.post("/api/workers/post-a-need", handlePostANeed);
  app.post("/api/workers/:id/lead", handleRecordLead);
  app.post("/api/passbook/jobs", handleCreateJobSlip);
  app.get("/api/passbook/mine", handleGetMyPassbook);
  app.post("/api/passbook/jobs/:id/cancel", handleCancelJobSlip);
  app.get("/api/passbook/slips/:token", handlePreviewJobSlip);
  app.post("/api/passbook/slips/:token/respond", handleRespondJobSlip);
  app.put("/api/passbook/rates", handlePutWorkerRates);
  app.get("/api/passbook/workers/:id", handleGetPublicPassbook);
  app.get("/api/rate-guide", handleGetRateGuide);
  app.post("/api/track-record", handleCreateTrackRecord);
  app.get("/api/workers/:id/track-record", handleGetWorkerTrackRecord);
  app.get("/api/download-zip", (_req, res) => {
    const file = path.join(process.cwd(), "public", "project-source.zip");
    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="project-source.zip"',
    );
    res.download(file, "project-source.zip", (err) => {
      if (err && !res.headersSent) {
        res
          .status(500)
          .json({ error: "Failed to download zip", details: String(err) });
      }
    });
  });

  // Global error handler: return JSON error messages instead of crashing
  app.use((err, _req, res, _next) => {
    console.error("Server error:", err);
    const status = err.statusCode || 500;
    res.status(status).json({
      code: err.code || "error",
      message: err.message || "An unexpected error occurred. Please try again.",
    });
  });

  return app;
}
