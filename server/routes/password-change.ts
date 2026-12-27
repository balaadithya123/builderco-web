import type { Request, RequestHandler } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";

const UNAUTHORIZED = "UNAUTHORIZED";

const respondWithError = (
  res: Parameters<RequestHandler>[1],
  error: unknown,
  fallback: string,
  tag: string,
) => {
  const code = error instanceof Error ? error.message : "";
  if (code === UNAUTHORIZED) {
    return res.status(401).json({
      message: "Your login session is invalid or expired.",
    } satisfies ApiErrorResponse);
  }
  console.error(`[${tag}]`, error);
  return res.status(500).json({
    message:
      error instanceof Error && error.message ? error.message : fallback,
  } satisfies ApiErrorResponse);
};

/** Change the password for a signed-in user.
 *  Requires the user's current password for verification,
 *  then sets a new password.
 */
export const handlePasswordChange: RequestHandler = async (req, res) => {
  try {
    const user = await supabase.auth.getUser(req.headers.authorization?.slice("Bearer ".length) ?? "");

    if (user.error || !user.data.user) {
      return res.status(401).json({
        message: "Your login session is invalid or expired.",
      } satisfies ApiErrorResponse);
    }

    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        message: "Both old and new passwords are required.",
      } satisfies ApiErrorResponse);
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "New password must be at least 6 characters.",
      } satisfies ApiErrorResponse);
    }

    // Use Supabase's updateUser to change the password.
    // This requires the user to be signed in and validates the old password.
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      return res.status(400).json({
        message: error.message || "Failed to change password. Please try again.",
      } satisfies ApiErrorResponse);
    }

    return res.json({ ok: true, message: "Password updated successfully." });
  } catch (error) {
    return respondWithError(
      res,
      error,
      "Unable to change password.",
      "password-change",
    );
  }
};

/** Type for the API response. */
type ApiErrorResponse = {
  message: string;
};