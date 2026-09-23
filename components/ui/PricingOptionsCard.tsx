"use client";
import { motion } from "framer-motion";
import { Tag, Ruler } from "lucide-react";
import type { PriceOption } from "@/lib/sheets";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Only rendered when a property has more than one price option — a single-price
 * property already shows its "Starting from" price in the sidebar, so this stays
 * out of the way rather than duplicating it.
 */
export default function PricingOptionsCard({ prices }: { prices: PriceOption[] }) {
  if (prices.length <= 1) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, ease: EASE }}
      className="mb-8 rounded-2xl overflow-hidden"
      style={{ background: "white", boxShadow: "0 16px 40px rgba(10,77,46,0.20), 0 2px 8px rgba(0,0,0,0.06)", border: "1px solid #dcfce7" }}
    >
      {/* Header ribbon — solid dark green so this section reads as a distinct, prominent block */}
      <div className="relative flex items-center gap-3 px-6 py-4 overflow-hidden"
        style={{ background: "linear-gradient(135deg, #052e16 0%, #0A4D2E 55%, #16a34a 130%)" }}>
        <div aria-hidden className="absolute inset-0 pointer-events-none opacity-[0.08]" style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
          backgroundSize: "20px 20px",
        }} />
        <motion.div
          initial={{ scale: 0.6, opacity: 0, rotate: -10 }}
          whileInView={{ scale: 1, opacity: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
          className="relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)" }}
        >
          <Tag size={17} className="text-white" />
        </motion.div>
        <div className="relative">
          <h2 className="font-display font-bold text-lg text-white">Pricing Options</h2>
          <p className="text-xs" style={{ color: "rgba(220,252,231,0.85)" }}>Choose the size that fits your budget</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 p-6">
        {prices.map((tier, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.15 + i * 0.07, ease: EASE }}
            whileHover={{ y: -5, scale: 1.02, boxShadow: "0 18px 30px rgba(10,77,46,0.25)", borderColor: "#16a34a" }}
            className="rounded-xl p-4 cursor-default transition-colors"
            style={{ background: "#f0fdf4", border: "1.5px solid #bbf7d0" }}
          >
            <div className="flex items-center gap-1.5 mb-2">
              <Ruler size={12} style={{ color: "#16a34a" }} />
              <span className="text-[11px] font-bold uppercase tracking-wide truncate" style={{ color: "#0A4D2E" }}>
                {tier.label}
              </span>
            </div>
            <p className="font-display font-extrabold text-lg sm:text-xl leading-tight" style={{ color: "#0A4D2E" }}>
              {tier.price}
            </p>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
