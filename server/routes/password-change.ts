import type { Request, RequestHandler } from "express";
import { supabase } from "../lib/supabase";

const UNAUTHORIZED = "UNAUTHORIZED";

type ApiErrorResponse = {
  message: string;
};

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

/** Verify the user's current password against Supabase Auth (goTrue). */
const verifyUserPassword = async (
  password: string,
  userEmail: string,
  supabaseUrl: string,
  apiKey: string,
): Promise<boolean> => {
  const result = await (
    await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: userEmail.trim(), password }),
    })
  ).json();
  return !!result?.access_token;
};

/** Change the password for a signed-in user.
 *  Requires the user's current password for verification, then sets a new password.
 */
export const handlePasswordChange: RequestHandler = async (req, res) => {
  try {
    const token = req.headers.authorization?.slice("Bearer ".length) ?? "";
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return res.status(401).json({
        message: "Your login session is invalid or expired.",
      } satisfies ApiErrorResponse);
    }

    const { oldPassword, newPassword } = req.body ?? {};

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        message: "Both old and new passwords are required.",
      } satisfies ApiErrorResponse);
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        message: "New password must be at least 6 characters.",
      } satisfies ApiErrorResponse);
    }

    const supabaseUrl = process.env.SUPABASE_URL!.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const userEmail = data.user.email ?? data.user.user_metadata?.email ?? "";
    if (!userEmail) {
      return res.status(400).json({
        message: "Unable to determine user email for password verification.",
      } satisfies ApiErrorResponse);
    }

    const verified = await verifyUserPassword(String(oldPassword), String(userEmail), supabaseUrl, serviceKey);
    if (!verified) {
      return res.status(400).json({
        message: "Current password is incorrect.",
      } satisfies ApiErrorResponse);
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(data.user.id, {
      password: String(newPassword),
    });

    if (updateError) {
      return res.status(400).json({
        message: updateError.message || "Failed to change password. Please try again.",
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
