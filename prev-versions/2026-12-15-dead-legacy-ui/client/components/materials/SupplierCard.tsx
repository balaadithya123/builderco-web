import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { BadgeCheck, ChevronRight, MapPin, Truck } from "lucide-react";
import { getCategoryMeta } from "./categoryMeta";
import {
  formatPrice,
  isPriceStale,
  latestPriceUpdate,
  type Supplier,
} from "@/lib/materials";

const PREVIEW_COUNT = 3;

export default function SupplierCard({ supplier, index }: { supplier: Supplier; index: number }) {
  const { icon: Icon, tone } = getCategoryMeta(supplier.category);
  const products = supplier.supplier_products ?? [];
  const place = [supplier.area, supplier.city].filter(Boolean).join(", ");
  const latest = latestPriceUpdate(products);
  const stale = latest ? isPriceStale(latest) : false;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index, 8) * 0.04 }}
    >
      <Link
        to={`/materials/${supplier.id}`}
        className="group block space-y-3 rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-4 transition-all hover:border-[#C94A25]/40 hover:shadow-md active:scale-[0.99]"
      >
        <div className="flex items-start gap-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
            <Icon size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-base font-bold text-[#17140F] dark:text-[#F7F3EA] group-hover:text-[#C94A25] transition-colors">
                {supplier.name}
              </h3>
              <BadgeCheck size={15} className="shrink-0 text-[#3F6B57] dark:text-[#6E9B82]" aria-label="Verified" />
            </div>
            <p className="text-xs font-medium text-[#5E574C] dark:text-[#A79E91]">{supplier.category}</p>
          </div>
          <ChevronRight size={18} className="mt-1 shrink-0 text-[#7A7265] dark:text-[#8A8175] transition-transform group-hover:translate-x-0.5 group-hover:text-[#C94A25]" />
        </div>

        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#5E574C] dark:text-[#A79E91]">
          {place && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} className="text-[#C94A25]" /> {place}
            </span>
          )}
          {supplier.delivery_radius_km ? (
            <span className="inline-flex items-center gap-1">
              <Truck size={12} /> up to {supplier.delivery_radius_km} km
            </span>
          ) : null}
        </div>

        {products.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {products.slice(0, PREVIEW_COUNT).map((p) => {
              const price = formatPrice(p);
              return (
                <span
                  key={p.id}
                  className="rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#22201C] px-2.5 py-1 text-[11px] font-medium text-[#17140F] dark:text-[#E7E5E4]"
                >
                  {p.name}
                  {price ? ` · ${price}` : ""}
                </span>
              );
            })}
            {products.length > PREVIEW_COUNT && (
              <span className="rounded-full px-2 py-1 text-[11px] font-medium text-[#5E574C] dark:text-[#A79E91]">
                +{products.length - PREVIEW_COUNT} more
              </span>
            )}
          </div>
        )}

        {stale && (
          <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">Prices may be outdated</p>
        )}
      </Link>
    </motion.div>
  );
}
