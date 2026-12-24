import type { Worker } from "@/data/workers";

/** All dummy phone numbers in seed/demo data are replaced with this token. */
export const DUMMY_PHONE = "demo-profile";

/** Returns true when the phone value is a dummy/placeholder. */
export const isDummyPhone = (p?: string): p is "demo-profile" =>
  p === DUMMY_PHONE;

/**
 * Show a notice for dummy profiles. Returned string can be rendered in a
 * modal/dialog; consumers that just need to block navigation can check the
 * return value.
 */
export const showDummyProfileNotice = (phone: string) =>
  isDummyPhone(phone) ? "This is a demo profile — calling and WhatsApp are disabled" : null;

/**
 * Attempt to dial a worker/agency/supplier phone number.
 * If the phone is a dummy placeholder, return null (caller should show notice
 * instead of navigating). Otherwise return a tel: URI.
 */
export const dialProfile = (phone: string): string | null => {
  if (isDummyPhone(phone)) return null;
  const dialablePhone = phone.replace(/[^+\d]/g, "");
  return `tel:${dialablePhone}`;
};

/**
 * India numbers are stored as 10 digits; wa.me requires the 91 country code.
 * Numbers that already carry a country code are kept as-is.
 */
function toWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

/**
 * Attempt to open a WhatsApp link for a phone number.
 * If the phone is a dummy placeholder, return null. Otherwise return a
 * wa.me URI.
 */
export const whatsappProfile = (
  phone: string,
  message?: string
): string | null => {
  if (isDummyPhone(phone)) return null;
  const digits = toWhatsAppDigits(phone);
  const msg = encodeURIComponent(message || "");
  return `https://wa.me/${digits}?text=${msg}`;
};

/**
 * Given a Worker, return a tel: href suitable for window.location.href or an
 * <a href>, or null if the worker's phone is a dummy placeholder.
 */
export const getWorkerContactHref = (worker: Pick<Worker, "phone">) => {
  const phone = worker.phone.trim();
  if (isDummyPhone(phone)) return null;
  const dialablePhone = phone.replace(/[^+\d]/g, "");
  return `tel:${dialablePhone}`;
};

/**
 * Given a Worker, return a wa.me href suitable for window.open or an <a href>,
 * or null if the worker's phone is a dummy placeholder.
 */
export const getWorkerWhatsAppHref = (
  worker: Pick<Worker, "phone" | "category">
) => {
  const phone = worker.phone;
  if (isDummyPhone(phone)) return null;
  const digits = toWhatsAppDigits(phone);
  const message = encodeURIComponent(
    `Hi, I found you on Builderco. Are you available for ${worker.category}?`,
  );
  return `https://wa.me/${digits}?text=${message}`;
};