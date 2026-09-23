"use client";
import { useState } from "react";
import Image from "next/image";
// import Link from "next/link"; // only used by the disabled "Forgot password?" link below
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, LogIn, AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function AdminLoginPage() {
  const [form, setForm] = useState({ username: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const busy = loading || success;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const username = form.username.trim();
    const password = form.password;

    if (!username || !password) {
      setError("Please enter both your username and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      let data: { success?: boolean; error?: string } = {};
      try {
        data = await res.json();
      } catch {
        // Server returned something that wasn't valid JSON (e.g. a crash page) — treat as a server error.
        setError("Something went wrong on our end. Please try again in a moment.");
        return;
      }

      if (res.ok && data.success) {
        setSuccess(true);
        // Full navigation (not router.push) so the browser sends the fresh session
        // cookie on a real request instead of a soft client-side transition, which
        // can otherwise reuse a stale cached redirect from before you were signed in.
        window.location.href = "/admin";
        return;
      }

      if (res.status === 401) {
        setError(data.error ?? "Incorrect username or password. Please check your details and try again.");
      } else if (res.status === 400) {
        setError(data.error ?? "Please enter both your username and password.");
      } else {
        setError(data.error ?? "Something went wrong on our end. Please try again in a moment.");
      }
    } catch {
      setError("Unable to reach the server. Please check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden"
      style={{ background: "linear-gradient(135deg, #052e16 0%, #0A4D2E 60%, #166534 100%)" }}
    >
      {/* Dot-grid texture */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Floating ambient blobs */}
      <motion.div
        aria-hidden
        className="absolute rounded-full pointer-events-none"
        style={{ width: 380, height: 380, top: "-8%", left: "-10%", background: "radial-gradient(circle, rgba(22,163,74,0.35), transparent 70%)", filter: "blur(40px)" }}
        animate={{ y: [0, 24, 0], x: [0, 14, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden
        className="absolute rounded-full pointer-events-none"
        style={{ width: 320, height: 320, bottom: "-10%", right: "-8%", background: "radial-gradient(circle, rgba(201,150,58,0.25), transparent 70%)", filter: "blur(40px)" }}
        animate={{ y: [0, -20, 0], x: [0, -16, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
      />

      <div className="relative w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-8">
          <motion.div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg"
            style={{ background: "rgba(255,255,255,0.15)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.2)" }}
            initial={{ opacity: 0, scale: 0.5, rotate: -12 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
          >
            <div className="relative w-9 h-9">
              <Image src="/logowhite.svg" alt="Top Properties Nigeria" fill className="object-contain" priority />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5, ease: EASE }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider text-white uppercase mb-3"
            style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)" }}
          >
            <span className="relative flex w-1.5 h-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping" style={{ background: "#4ade80" }} />
              <span className="relative inline-flex rounded-full w-1.5 h-1.5" style={{ background: "#4ade80" }} />
            </span>
            Secure Admin Access
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.5, ease: EASE }}
            className="font-display font-bold text-2xl text-white"
          >
            Admin Portal
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5, ease: EASE }}
            className="text-sm mt-1"
            style={{ color: "rgba(167,243,208,0.7)" }}
          >
            Top Properties Nigeria · Property Management
          </motion.p>
        </div>

        {/* Card */}
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.25, duration: 0.55, ease: EASE }}
          className="rounded-2xl p-8"
          style={{ background: "white", boxShadow: "0 25px 60px rgba(0,0,0,0.28)" }}
        >
          <h2 className="font-semibold text-lg mb-6" style={{ color: "#0A4D2E" }}>Sign in to continue</h2>

          <AnimatePresence mode="wait" initial={false}>
            {success && (
              <motion.div
                key="success"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: "auto", marginBottom: 20 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-2 p-3 rounded-xl text-sm"
                  style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d" }}>
                  <CheckCircle2 size={16} className="shrink-0" /> Login successful! Taking you to the dashboard...
                </div>
              </motion.div>
            )}

            {error && !success && (
              <motion.div
                key="error"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: "auto", marginBottom: 20, x: [0, -8, 8, -5, 5, 0] }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-2 p-3 rounded-xl text-sm"
                  style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626" }}>
                  <AlertCircle size={16} className="shrink-0" />{error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.32, duration: 0.4, ease: EASE }}
            >
              <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: "#6b7280" }}>
                Username
              </label>
              <input type="text" value={form.username}
                onChange={e => setForm({ ...form, username: e.target.value })}
                required placeholder="admin" disabled={busy}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all disabled:opacity-60"
                style={{ border: "1px solid #e5e7eb", color: "#111827" }}
                onFocus={e => { e.target.style.borderColor = "#0A4D2E"; e.target.style.boxShadow = "0 0 0 4px rgba(10,77,46,0.10)"; }}
                onBlur={e => { e.target.style.borderColor = "#e5e7eb"; e.target.style.boxShadow = "none"; }}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.38, duration: 0.4, ease: EASE }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "#6b7280" }}>
                  Password
                </label>
                {/* Forgot-password disabled for now — admin credentials are set via env vars.
                    Re-enable once login is wired to the Auth-sheet/bcrypt flow (see docs/AUTH_SECURITY.md).
                <Link href="/admin/forgot-password" className="text-xs hover:underline" style={{ color: "#0A4D2E" }}>
                  Forgot password?
                </Link>
                */}
              </div>
              <div className="relative">
                <input type={showPw ? "text" : "password"} value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  required placeholder="••••••••" disabled={busy}
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all pr-11 disabled:opacity-60"
                  style={{ border: "1px solid #e5e7eb", color: "#111827" }}
                  onFocus={e => { e.target.style.borderColor = "#0A4D2E"; e.target.style.boxShadow = "0 0 0 4px rgba(10,77,46,0.10)"; }}
                  onBlur={e => { e.target.style.borderColor = "#e5e7eb"; e.target.style.boxShadow = "none"; }}
                />
                <button type="button" onClick={() => setShowPw(!showPw)} disabled={busy}
                  className="absolute right-3 top-1/2 -translate-y-1/2 disabled:opacity-50" style={{ color: "#9ca3af" }}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={showPw ? "eye-off" : "eye"}
                      initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                      transition={{ duration: 0.15 }}
                      className="flex"
                    >
                      {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                    </motion.span>
                  </AnimatePresence>
                </button>
              </div>
            </motion.div>

            <motion.button
              type="submit" disabled={busy}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.44, duration: 0.4, ease: EASE }}
              whileHover={busy ? undefined : { scale: 1.015, boxShadow: "0 12px 28px rgba(10,77,46,0.35)" }}
              whileTap={busy ? undefined : { scale: 0.98 }}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-white font-semibold text-sm transition-colors disabled:opacity-60 mt-2"
              style={{ background: "linear-gradient(to right, #0A4D2E, #16a34a)" }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {success ? (
                  <motion.span key="done" className="flex items-center gap-2"
                    initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 15 }}>
                    <CheckCircle2 size={18} /> Signed in
                  </motion.span>
                ) : loading ? (
                  <motion.span key="loading"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(255,255,255,0.3)", borderTopColor: "white" }} />
                  </motion.span>
                ) : (
                  <motion.span key="idle" className="flex items-center gap-2"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <LogIn size={18} /> Sign In
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </form>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
          className="flex items-center justify-center gap-1.5 text-center text-xs mt-6"
          style={{ color: "rgba(167,243,208,0.5)" }}
        >
          <ShieldCheck size={13} /> All rights reserved © {new Date().getFullYear()} Top Properties Nigeria
        </motion.p>
      </div>
    </div>
  );
}
