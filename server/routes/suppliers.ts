import type { Request, RequestHandler } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";

/**
 * Supplier accounts and workspace.
 *
 * The browser never writes supplier tables directly any more: every write below
 * runs with the service role after the bearer token has been verified, which is
 * what lets us guarantee one supplier per owner and keep unverified rows private.
 */

// The supplier tables predate the generated Supabase types.
const db = supabase as any;

const UNAUTHORIZED = "UNAUTHORIZED";

const bearerToken = (req: Request): string => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) throw new Error(UNAUTHORIZED);
  return header.slice("Bearer ".length);
};

const requireUser = async (req: Request) => {
  const token = bearerToken(req);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new Error(UNAUTHORIZED);
  return data.user;
};

const fail = (res: any, code: number, error: string) =>
  res.status(code).json({ error });

const today = () => new Date().toISOString().slice(0, 10);

const numberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * PostgREST reports a column or relation that does not exist yet. That means the
 * supplier-accounts migration has not been applied to this database, which is a
 * deploy step, not a bug in the request. Say so instead of "something went wrong".
 */
const isMissingSchema = (error: any) =>
  error?.code === "42703" ||
  error?.code === "42P01" ||
  error?.code === "PGRST204" ||
  /column .* does not exist|relation .* does not exist|schema cache/i.test(
    String(error?.message || ""),
  );

const MIGRATION_HINT =
  "Supplier accounts are not enabled on this database yet. Apply supabase/migrations/20261216_supplier_accounts.sql in the Supabase SQL editor, then retry.";

/** One place for the auth / schema / unknown split every handler needs. */
const respondWithError = (res: any, error: any, fallback: string, tag: string) => {
  if (error?.message === UNAUTHORIZED) return fail(res, 401, "Sign in to continue.");
  if (isMissingSchema(error)) return fail(res, 503, MIGRATION_HINT);
  console.error(`[${tag}]`, error?.message || error);
  return fail(res, 500, fallback);
};

const registerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().max(2000).optional().default(""),
  addressLine1: z.string().trim().min(1).max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  area: z.string().trim().max(120).optional().default(""),
  city: z.string().trim().min(1).max(120),
  state: z.string().trim().min(1).max(120),
  postalPincode: z.string().trim().regex(/^\d{6}$/, "Pincode must be 6 digits"),
  servicePincodes: z
    .array(z.string().trim().regex(/^\d{6}$/))
    .max(50)
    .optional()
    .default([]),
  deliveryRadiusKm: z.number().int().min(0).max(1000).nullable().optional(),
  contactName: z.string().trim().min(1).max(120),
  whatsapp: z.string().trim().regex(/^\d{10}$/, "WhatsApp number must be 10 digits"),
  products: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        unit: z.string().trim().max(40).optional().default(""),
        indicativePrice: z.number().nonnegative().nullable().optional(),
      }),
    )
    .min(1, "Add at least one product")
    .max(100),
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  address: z.string().trim().max(200).optional(),
  addressLine2: z.string().trim().max(200).optional(),
  area: z.string().trim().max(120).optional(),
  city: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  pincode: z.string().trim().regex(/^\d{6}$/).optional(),
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().trim().regex(/^\d{10}$/).optional(),
  servicePincodes: z.array(z.string().trim().regex(/^\d{6}$/)).max(50).optional(),
  deliveryRadiusKm: z.number().int().min(0).max(1000).nullable().optional(),
  categories: z.array(z.string().trim().min(1)).max(10).optional(),
});

const productSchema = z.object({
  name: z.string().trim().min(1).max(160),
  unit: z.string().trim().max(40).optional().default(""),
  price: z.number().nonnegative().nullable().optional(),
});

const ownedSupplier = async (userId: string) => {
  const { data, error } = await db
    .from("suppliers")
    .select("*")
    .eq("owner_user_id", userId)
    .maybeSingle();
  // Rethrow the original so a missing column surfaces as "apply the migration"
  // rather than a generic lookup failure.
  if (error) throw error;
  return data as Record<string, any> | null;
};

const ownedContact = async (supplierId: string) => {
  const { data } = await db
    .from("supplier_contacts")
    .select("id, person_name, role, whatsapp")
    .eq("supplier_id", supplierId)
    .limit(1);
  const rows = Array.isArray(data) ? data : [];
  return rows[0] ?? null;
};

/** Shape the client profile editor expects. */
const toProfile = (row: Record<string, any>, contact: any) => ({
  id: row.id,
  name: row.name,
  business_name: row.name,
  description: row.description ?? "",
  address: row.address_line1 ?? "",
  address_line2: row.address_line2 ?? "",
  area: row.area ?? "",
  city: row.city ?? "",
  state: row.state ?? "",
  pincode: row.postal_pincode ?? "",
  phone: contact?.whatsapp ?? "",
  email: row.email ?? "",
  website: "",
  categories: [row.category].filter(Boolean),
  logo_url: null,
  banner_url: null,
  is_verified: row.is_verified === true,
});

/** Shape the catalogue table expects. */
const toCatalogueProduct = (
  product: Record<string, any>,
  category: string,
) => ({
  id: product.id,
  name: product.name,
  category,
  price: numberOrNull(product.indicative_price) ?? 0,
  unit: product.unit ?? "",
  stock: 0,
  is_active: true,
  image_url: null,
});

const publicProduct = (product: Record<string, any>) => ({
  id: product.id,
  name: product.name,
  unit: product.unit ?? null,
  indicative_price: numberOrNull(product.indicative_price),
  price_updated_at: product.price_updated_at ?? null,
});

export const handleRegisterSupplier: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    if (!user.email_confirmed_at) {
      return fail(res, 403, "Confirm your email address before registering your depot.");
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid registration details",
        issues: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })),
      });
    }
    const input = parsed.data;

    const existing = await ownedSupplier(user.id);
    const row = {
      name: input.name,
      category: input.category,
      description: input.description || null,
      area: input.area || null,
      city: input.city,
      state: input.state,
      postal_pincode: input.postalPincode,
      address_line1: input.addressLine1,
      address_line2: input.addressLine2 || null,
      email: user.email ?? null,
      delivery_radius_km: input.deliveryRadiusKm ?? null,
      service_pincodes: input.servicePincodes ?? [],
      is_verified: true,
      owner_user_id: user.id,
    };

    let supplierId: string;
    if (existing) {
      const { data, error } = await db
        .from("suppliers")
        .update(row)
        .eq("id", existing.id)
        .select("id")
        .single();
      if (error) throw error;
      supplierId = data.id;
    } else {
      const { data, error } = await db
        .from("suppliers")
        .insert(row)
        .select("id")
        .single();
      if (error) throw error;
      supplierId = data.id;
    }

    await db.from("supplier_contacts").delete().eq("supplier_id", supplierId);
    const { error: contactError } = await db.from("supplier_contacts").insert({
      supplier_id: supplierId,
      person_name: input.contactName,
      role: "Owner",
      whatsapp: input.whatsapp,
    });
    if (contactError) throw contactError;

    await db.from("supplier_products").delete().eq("supplier_id", supplierId);
    const products = input.products
      .filter((p) => p.name.trim())
      .map((p) => {
        const price = p.indicativePrice ?? null;
        return {
          supplier_id: supplierId,
          name: p.name.trim(),
          unit: p.unit?.trim() || null,
          indicative_price: price,
          price_updated_at: price === null ? null : today(),
        };
      });
    const { error: productError } = await db
      .from("supplier_products")
      .insert(products);
    if (productError) throw productError;

    return res.json({ supplierId });
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't register your depot.", "suppliers/register");
  }
};

export const handleGetSupplierDashboard: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");

    const contact = await ownedContact(supplier.id);
    const { data } = await db
      .from("supplier_products")
      .select("id, name, unit, indicative_price, price_updated_at")
      .eq("supplier_id", supplier.id)
      .order("created_at", { ascending: false });
    const products = Array.isArray(data) ? data : [];

    return res.json({
      supplier: toProfile(supplier, contact),
      products: products.map(publicProduct),
      quotes: [],
      stats: {
        products: products.length,
        active_quotes: 0,
        total_enquiries: 0,
        catalogue_views: 0,
      },
      recent_enquiries: [],
    });
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't load your workspace.", "supplier/dashboard");
  }
};

export const handleGetSupplierProfile: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");
    const contact = await ownedContact(supplier.id);
    return res.json(toProfile(supplier, contact));
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't load your profile.", "supplier/profile:get");
  }
};

export const handleUpdateSupplierProfile: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");

    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid profile details",
      });
    }
    const input = parsed.data;

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description || null;
    if (input.address !== undefined) patch.address_line1 = input.address || null;
    if (input.addressLine2 !== undefined) patch.address_line2 = input.addressLine2 || null;
    if (input.area !== undefined) patch.area = input.area || null;
    if (input.city !== undefined) patch.city = input.city || null;
    if (input.state !== undefined) patch.state = input.state || null;
    if (input.pincode !== undefined) patch.postal_pincode = input.pincode;
    if (input.email !== undefined) patch.email = input.email;
    if (input.deliveryRadiusKm !== undefined) patch.delivery_radius_km = input.deliveryRadiusKm;
    if (input.servicePincodes !== undefined) patch.service_pincodes = input.servicePincodes;
    if (input.categories?.length) patch.category = input.categories[0];

    if (Object.keys(patch).length) {
      const { error } = await db
        .from("suppliers")
        .update(patch)
        .eq("id", supplier.id);
      if (error) throw error;
    }

    if (input.phone) {
      const contact = await ownedContact(supplier.id);
      if (contact) {
        await db
          .from("supplier_contacts")
          .update({ whatsapp: input.phone })
          .eq("id", contact.id);
      } else {
        await db.from("supplier_contacts").insert({
          supplier_id: supplier.id,
          person_name: input.name || supplier.name,
          role: "Owner",
          whatsapp: input.phone,
        });
      }
    }

    const updated = await ownedSupplier(user.id);
    const contact = await ownedContact(supplier.id);
    return res.json(toProfile(updated ?? supplier, contact));
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't save your profile.", "supplier/profile");
  }
};

export const handleGetSupplierProducts: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");

    const { data } = await db
      .from("supplier_products")
      .select("id, name, unit, indicative_price, price_updated_at")
      .eq("supplier_id", supplier.id)
      .order("created_at", { ascending: false });

    return res.json((Array.isArray(data) ? data : []).map((p) => toCatalogueProduct(p, supplier.category)));
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't load your catalogue.", "supplier/products:get");
  }
};

export const handleCreateSupplierProduct: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");

    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 400, "Give the product a name.");
    const input = parsed.data;

    const { data, error } = await db
      .from("supplier_products")
      .insert({
        supplier_id: supplier.id,
        name: input.name,
        unit: input.unit || null,
        indicative_price: input.price ?? null,
        price_updated_at: input.price === null || input.price === undefined ? null : today(),
      })
      .select("id, name, unit, indicative_price, price_updated_at")
      .single();
    if (error) throw error;

    return res.json(toCatalogueProduct(data, supplier.category));
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't add that product.", "supplier/products:create");
  }
};

export const handleUpdateSupplierProduct: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");

    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) return fail(res, 400, "Invalid product details.");
    const input = parsed.data;

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.unit !== undefined) patch.unit = input.unit || null;
    if (input.price !== undefined) {
      patch.indicative_price = input.price ?? null;
      patch.price_updated_at = input.price === null ? null : today();
    }

    const { data, error } = await db
      .from("supplier_products")
      .update(patch)
      .eq("id", req.params.id)
      .eq("supplier_id", supplier.id)
      .select("id, name, unit, indicative_price, price_updated_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) return fail(res, 404, "Product not found.");

    return res.json(toCatalogueProduct(data, supplier.category));
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't update that product.", "supplier/products:update");
  }
};

export const handleDeleteSupplierProduct: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");

    const { error } = await db
      .from("supplier_products")
      .delete()
      .eq("id", req.params.id)
      .eq("supplier_id", supplier.id);
    if (error) throw error;

    return res.json({ ok: true });
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't remove that product.", "supplier/products:delete");
  }
};

export const handleGetSupplierQuotes: RequestHandler = async (req, res) => {
  try {
    const user = await requireUser(req);
    const supplier = await ownedSupplier(user.id);
    if (!supplier) return fail(res, 404, "No supplier account for this login.");
    return res.json([]);
  } catch (error: any) {
    return respondWithError(res, error, "Couldn't load your quotes.", "supplier/quotes");
  }
};

/**
 * Public directory. Verified rows only, and never the owner's email or phone:
 * the WhatsApp button in the directory uses the verified contact channel, so the
 * contact rows are deliberately excluded from this payload.
 */
export const handleGetPublicSuppliers: RequestHandler = async (_req, res) => {
  try {
    const { data, error } = await db
      .from("suppliers")
      .select(
        "id, name, category, description, area, city, delivery_radius_km, service_pincodes, is_verified",
      )
      .eq("is_verified", true)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const suppliers = Array.isArray(data) ? data : [];
    if (!suppliers.length) return res.json([]);

    const ids = suppliers.map((s: any) => s.id);
    const { data: products } = await db
      .from("supplier_products")
      .select("id, supplier_id, name, unit, indicative_price, price_updated_at")
      .in("supplier_id", ids);

    const bySupplier = new Map<string, any[]>();
    for (const product of Array.isArray(products) ? products : []) {
      const list = bySupplier.get(product.supplier_id) ?? [];
      list.push(publicProduct(product));
      bySupplier.set(product.supplier_id, list);
    }

    return res.json(
      suppliers.map((supplier: any) => ({
        id: supplier.id,
        name: supplier.name,
        category: supplier.category,
        description: supplier.description ?? null,
        area: supplier.area ?? null,
        city: supplier.city ?? null,
        delivery_radius_km: supplier.delivery_radius_km ?? null,
        service_pincodes: supplier.service_pincodes ?? [],
        supplier_contacts: [],
        supplier_products: bySupplier.get(supplier.id) ?? [],
      })),
    );
  } catch (error: any) {
    console.error("[suppliers/public]", error?.message || error);
    return fail(res, 500, "Couldn't load suppliers.");
  }
};
