import { describe, expect, it } from "vitest";
import {
  DUMMY_PHONE,
  dialProfile,
  getWorkerContactHref,
  getWorkerWhatsAppHref,
  isDummyPhone,
  showDummyProfileNotice,
  whatsappProfile,
} from "./contact";

describe("worker contact actions", () => {
  it("uses the selected worker's phone number for a tel action", () => {
    const worker = {
      id: "ravi-kumar",
      phone: "+1-555-0101",
      name: "Ravi Kumar",
      category: "Electrician",
      locality: "Villupuram",
      experience: "6 years",
      initials: "RK",
      tone: "bg-[#f5f6f4]",
      about: "Electrician",
      services: ["House wiring"],
    };

    expect(worker).toBeDefined();
    expect(worker.phone).toBe("+1-555-0101");
    expect(getWorkerContactHref(worker)).toBe("tel:+15550101");
  });

  it("strips phone formatting before creating the tel href", () => {
    expect(getWorkerContactHref({ phone: " +1 (555) 0101 " })).toBe(
      "tel:+15550101",
    );
  });

  it("blocks call and WhatsApp for dummy profiles with a notice", () => {
    expect(isDummyPhone(DUMMY_PHONE)).toBe(true);
    expect(dialProfile(DUMMY_PHONE)).toBeNull();
    expect(whatsappProfile(DUMMY_PHONE, "Hi")).toBeNull();
    expect(getWorkerContactHref({ phone: DUMMY_PHONE })).toBeNull();
    expect(getWorkerWhatsAppHref({ phone: DUMMY_PHONE, category: "Electrician" })).toBeNull();
    expect(showDummyProfileNotice(DUMMY_PHONE)).toBe(
      "This is a demo profile — calling and WhatsApp are disabled",
    );
    expect(showDummyProfileNotice("9876543210")).toBeNull();
  });

  it("adds the 91 country code to 10-digit Indian numbers for WhatsApp", () => {
    expect(whatsappProfile("9876543210", "Hi")).toBe(
      "https://wa.me/919876543210?text=Hi",
    );
    expect(whatsappProfile("09876543210", "Hi")).toBe(
      "https://wa.me/919876543210?text=Hi",
    );
    expect(whatsappProfile("+91 98765 43210", "Hi")).toBe(
      "https://wa.me/919876543210?text=Hi",
    );
    expect(
      getWorkerWhatsAppHref({ phone: "9876543210", category: "Electrician" }),
    ).toBe(
      "https://wa.me/919876543210?text=Hi%2C%20I%20found%20you%20on%20Builderco.%20Are%20you%20available%20for%20Electrician%3F",
    );
  });
});
