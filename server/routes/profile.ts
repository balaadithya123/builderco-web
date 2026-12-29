import type { Request, RequestHandler } from "express";
import { z } from "zod";
import type { ApiErrorResponse } from "../../shared/api";
import { supabase } from "../lib/supabase";

const UNAUTHORIZED = "UNAUTHORIZED";
const db = supabase as any;

export type UserProfile = {
  id: string;
  fullName: string;
  phone: string;
  contactEmail: string;
  addressLine1: string;
  addressLine2: string;
  area: string;
  city: string;
  state: string;
  postalPincode: string;
  phoneVerified: boolean;
  phoneVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type UserProfileFields = {
  full_name?: string;
  phone?: string;
  contact_email?: string;
  address_line1?: string;
  address_line2?: string;
  area?: string;
  city?: string;
  state?: string;
  postal_pincode?: string;
};

// Optional until SMS/OTP delivery is switched on; read from the server env only.
export const isPhoneOtpRequired = () =>
  String(process.env.REQUIRE_PHONE_OTP ?? "false").trim().toLowerCase() === "true";

// Mirrors the Android client's ContactValidation.normalizeMobile so both sides
// agree on +91 and 0 prefixes before any comparison or storage.
export const normalizePhone = (value: string): string => {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
};

const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine(
    (value) => /^[6-9]\d{9}$/.test(value),
    "Phone number must be 10 digits starting with 6-9",
  );

const emailSchema = z
  .string()
  .trim()
  .max(200)
  .refine(
    (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    "Enter a valid email address",
  );

const profileUpdateSchema = z.object({
  fullName: z.string().trim().max(120).default(""),
  contactEmail: emailSchema,
  addressLine1: z
    .string()
    .trim()
    .min(8, "Address line 1 must be at least 8 characters")
    .max(200),
  addressLine2: z.string().trim().max(200).default(""),
  area: z.string().trim().max(120).default(""),
  city: z.string().trim().max(120).default(""),
  state: z.string().trim().min(1, "State is required").max(120),
  postalPincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Pincode must be 6 digits"),
  phone: phoneSchema,
});

const toUserProfile = (row: any): UserProfile => ({
  id: String(row.id ?? ""),
  fullName: String(row.full_name ?? ""),
  phone: String(row.phone ?? ""),
  contactEmail: String(row.contact_email ?? ""),
  addressLine1: String(row.address_line1 ?? ""),
  addressLine2: String(row.address_line2 ?? ""),
  area: String(row.area ?? ""),
  city: String(row.city ?? ""),
  state: String(row.state ?? ""),
  postalPincode: String(row.postal_pincode ?? ""),
  phoneVerified: row.phone_verified === true,
  phoneVerifiedAt: row.phone_verified_at ?? null,
  createdAt: String(row.created_at ?? ""),
  updatedAt: String(row.updated_at ?? ""),
});

const requireUser = async (req: Request) => {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) throw new Error(UNAUTHORIZED);
  const token = authorization.slice("Bearer ".length);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new Error(UNAUTHORIZED);
  return data.user;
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

/**
 * Upsert only the supplied fields into the shared account row. Absent fields
 * are omitted from the payload so they never overwrite existing values.
 */
export const upsertUserProfileFields = async (
  userId: string,
  fields: UserProfileFields,
) => {
  const patch: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    const trimmed = value.trim();
    // An empty string from an optional request field must never null out an
    // existing non-empty value on the profile row.
    if (!trimmed) continue;
    patch[key] = trimmed;
  }
  if (Object.keys(patch).length === 0) return;
  const { error } = await db.from("user_profiles").upsert(
    {
      id: userId,
      ...patch,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) throw error;
};

export const handleGetProfile: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const { data: existing, error } = await db
      .from("user_profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (existing) return res.json({ profile: toUserProfile(existing) });

    const row = {
      id: user.id,
      full_name: String(
        user.user_metadata?.name ?? user.user_metadata?.fullName ?? "",
      ).trim(),
      phone: normalizePhone(
        String(user.phone ?? user.user_metadata?.phone ?? ""),
      ),
      contact_email: String(user.email ?? "").trim(),
    };
    const { data: created, error: createError } = await db
      .from("user_profiles")
      .insert(row)
      .select("*")
      .single();
    if (createError) {
      if (createError.code === "23505") {
        const { data: retry, error: retryError } = await db
          .from("user_profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (retryError) throw retryError;
        if (retry) return res.json({ profile: toUserProfile(retry) });
      }
      throw createError;
    }
    return res.json({ profile: toUserProfile(created) });
  } catch (error) {
    return respondWithError(res, error, "Unable to load profile.", "profile");
  }
};

export const handlePutProfile: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message:
          parsed.error.issues[0]?.message ??
          "Please check the profile details and try again.",
      } satisfies ApiErrorResponse);
    }
    const input = parsed.data;

    const { data: existing, error: existingError } = await db
      .from("user_profiles")
      .select("phone")
      .eq("id", user.id)
      .maybeSingle();
    if (existingError) throw existingError;

    const now = new Date().toISOString();
    const phoneChanged =
      Boolean(existing?.phone) && String(existing.phone) !== input.phone;
    const { data, error } = await db
      .from("user_profiles")
      .upsert(
        {
          id: user.id,
          full_name: input.fullName,
          phone: input.phone,
          contact_email: input.contactEmail,
          address_line1: input.addressLine1,
          address_line2: input.addressLine2,
          area: input.area,
          city: input.city,
          state: input.state,
          postal_pincode: input.postalPincode,
          updated_at: now,
          ...(phoneChanged
            ? { phone_verified: false, phone_verified_at: null }
            : {}),
        },
        { onConflict: "id" },
      )
      .select("*")
      .single();
    if (error) throw error;
    return res.json({ profile: toUserProfile(data) });
  } catch (error) {
    return respondWithError(res, error, "Unable to save profile.", "profile");
  }
};

export const handleMarkPhoneVerified: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const parsed = z
      .object({ phone: phoneSchema })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message:
          parsed.error.issues[0]?.message ?? "Enter a valid phone number.",
      } satisfies ApiErrorResponse);
    }

    const { data: adminData, error: adminError } =
      await supabase.auth.admin.getUserById(user.id);
    const authPhone = normalizePhone(String(adminData?.user?.phone ?? ""));
    if (adminError || !authPhone || authPhone !== parsed.data.phone) {
      return res.status(400).json({
        message: "Phone number does not match the verified account phone.",
      } satisfies ApiErrorResponse);
    }

    const now = new Date().toISOString();
    const { error } = await db.from("user_profiles").upsert(
      {
        id: user.id,
        phone_verified: true,
        phone_verified_at: now,
        updated_at: now,
      },
      { onConflict: "id" },
    );
    if (error) throw error;
    return res.json({ ok: true });
  } catch (error) {
    return respondWithError(
      res,
      error,
      "Unable to save phone verification.",
      "profile",
    );
  }
};

/** Request a one-time password reset email. */
export const handlePasswordResetRequest: RequestHandler = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        message: "Email is required for password reset request.",
      } satisfies ApiErrorResponse);
    }
    const supabaseUrl = process.env.SUPABASE_URL!.replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const { error } = await (
      await fetch(`${supabaseUrl}/auth/v1/recovery`, {
        method: "POST",
        headers: {
          "apikey": serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      })
    ).json();
    if (error) throw error;
    return res.json({ ok: true, message: "Password reset email sent." });
  } catch (error) {
    return respondWithError(res, error, "Unable to send password reset email.", "profile");
  }
};

/** Set a new password using a reset token. */
export const handlePasswordResetSetNew: RequestHandler = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({
        message: "Reset token and new password are required.",
      } satisfies ApiErrorResponse);
    }
    const supabaseUrl = process.env.SUPABASE_URL!.replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const { error } = await (
      await fetch(`${supabaseUrl}/auth/v1/token?grant_type=reset_password`, {
        method: "POST",
        headers: {
          "apikey": serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token, password }),
      })
    ).json();
    if (error) throw error;
    return res.json({ ok: true, message: "Password reset complete." });
  } catch (error) {
    return respondWithError(res, error, "Unable to set new password.", "profile");
  }
};

/** Verify the reset token for password reset. */
export const handlePasswordResetVerify: RequestHandler = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({
        message: "Reset token is required.",
      } satisfies ApiErrorResponse);
    }
    const supabaseUrl = process.env.SUPABASE_URL!.replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const { error } = await (
      await fetch(`${supabaseUrl}/auth/v1/token?grant_type=reset_password_verify`, {
        method: "POST",
        headers: {
          "apikey": serviceKey,
        },
        body: JSON.stringify({ token }),
      })
    ).json();
    if (error) throw error;
    return res.json({ ok: true });
  } catch (error) {
    return respondWithError(res, error, "Unable to verify reset token.", "profile");
  }
};

/** Change the user's password (authenticated). */
export const handlePasswordChange: RequestHandler = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        message: "Old and new passwords are required.",
      } satisfies ApiErrorResponse);
    }
    const supabaseUrl = process.env.SUPABASE_URL!.replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const user = await requireUser(req);
    const userEmail = user.user_metadata?.email ?? user.email ?? "";
    if (!userEmail) {
      return res.status(400).json({
        message: "Unable to determine user email.",
      } satisfies ApiErrorResponse);
    }
    const { error: oldError } = await (
      await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          "apikey": serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: userEmail, password: oldPassword }),
      })
    ).json();
    if (oldError?.message?.includes("invalid_grant")) throw oldError;
    const { error: newError } = await (
      await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          "apikey": serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: userEmail, password: newPassword }),
      })
    ).json();
    if (newError) throw newError;
    return res.json({ ok: true, message: "Password changed successfully." });
  } catch (error) {
    return respondWithError(res, error, "Unable to change password.", "profile");
  }
};

/** Verify the user's identity before delete account. */
export const handleDeleteAccountVerify: RequestHandler = async (req, res) => {
  try {
    const { password, type, idToken } = req.body;
    const supabaseUrl = process.env.SUPABASE_URL!.replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    let verified = false;

    if (type === "google") {
      if (!idToken) {
        return res.status(400).json({
          message: "Google ID token required for Google sign-in verification.",
        } satisfies ApiErrorResponse);
      }
      try {
        const result = await (
          await fetch(`${supabaseUrl}/auth/v1/token?grant_type=id_token`, {
            method: "POST",
            headers: {
              "apikey": serviceKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ id_token: idToken, provider: "google" }),
          })
        ).json();
        verified = !!result.session?.access_token;
      } catch (e) {
        verified = false;
      }
    } else if (password) {
      const user = await requireUser(req);
      const userEmail = user.user_metadata?.email ?? user.email ?? "";
      if (!userEmail) {
        return res.status(400).json({
          message: "Unable to determine user email for password verification.",
        } satisfies ApiErrorResponse);
      }
      try {
        const result = await (
          await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
            method: "POST",
            headers: {
              "apikey": serviceKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ email: userEmail.trim(), password }),
          })
        ).json();
        verified = !!result?.session?.access_token;
      } catch (e) {
        verified = false;
      }
    } else {
      return res.status(400).json({
        message: "Enter your password to verify identity, or use Google sign-in verification.",
      } satisfies ApiErrorResponse);
    }

    if (!verified) {
      return res.status(400).json({
        message: "Verification failed. Please check your password or Google sign-in, and try again.",
      } satisfies ApiErrorResponse);
    }

    return res.json({ ok: true, message: "Verification successful." });
  } catch (error) {
    return respondWithError(
      res,
      error,
      "Unable to process delete account verification request.",
      "profile",
    );
  }
};

/** Sign out the user from all other devices/sessions. */
export const handleSignOutAll: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
     // @ts-ignore
    const { error } = await supabase.auth.admin.revokeRefreshTokens(user.id);
    if (error) {
      return res.status(400).json({
        message: error.message || "Unable to sign out from other devices.",
      } satisfies ApiErrorResponse);
    }
    res.clearCookie("sb", { path: "/" });
    res.clearCookie("sb:exp", { path: "/" });
    return res.json({ ok: true, message: "Signed out from all other devices." });
  } catch (error) {
    return respondWithError(
      res,
      error,
      "Unable to sign out from all devices.",
      "profile",
    );
  }
};
