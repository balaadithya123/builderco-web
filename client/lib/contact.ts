import type { Worker } from "@/data/workers";

export const getWorkerContactHref = (worker: Pick<Worker, "phone">) => {
  const phone = worker.phone.trim();
  const dialablePhone = phone.replace(/[^+\d]/g, "");
  return `tel:${dialablePhone}`;
};

export const getWorkerWhatsAppHref = (
  worker: Pick<Worker, "phone" | "category">,
) => {
  const digits = worker.phone.replace(/\D/g, "");
  const message = encodeURIComponent(
    `Hi, I found you on Builderco. Are you available for ${worker.category}?`,
  );
  return `https://wa.me/${digits}?text=${message}`;
};
