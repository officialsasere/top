"use client";
import { motion } from "framer-motion";
import { Clock } from "lucide-react";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Purely presentational — the caller (a server component) decides whether the
 * increase date has passed and pre-formats it, so this component never needs to
 * read the current time during render.
 */
export default function PriceIncreaseNotice({ formattedDate }: { formattedDate: string | null }) {
  if (!formattedDate) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="rounded-2xl p-4 mb-4 flex items-start gap-3"
      style={{ background: "linear-gradient(135deg, #fffbeb, #fef3c7)", border: "1px solid #fcd34d" }}
    >
      <motion.div
        animate={{ scale: [1, 1.15, 1] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: "#d97706" }}
      >
        <Clock size={16} className="text-white" />
      </motion.div>
      <div>
        <p className="text-sm font-bold" style={{ color: "#92400e" }}>Price Increase Notice</p>
        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "#92400e" }}>
          This price increases on <strong>{formattedDate}</strong>. Lock in today&apos;s rate before then.
        </p>
      </div>
    </motion.div>
  );
}
