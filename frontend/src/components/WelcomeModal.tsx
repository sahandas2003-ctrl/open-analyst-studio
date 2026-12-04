import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Database,
  Download,
  GitBranch,
  Sparkles,
  TrendingUp,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";

interface WelcomeModalProps {
  open: boolean;
  hasTables: boolean;
  onClose: () => void;
  onOpenUpload: () => void;
  onLoadDemoAndStart: () => void;
}

const STEPS = [
  {
    icon: Database,
    title: "1. Data Studio",
    desc: "Drop messy Excel/CSV sheets or query SQL Server. Polars normalizes headers, currency, dates & duplicates.",
    accent: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  },
  {
    icon: BarChart3,
    title: "2. Executive Pulse",
    desc: "Live KPI bento cards, interactive ECharts trends, correlations & regional target attainment.",
    accent: "text-[#1ED760] bg-[#1DB954]/10 border-[#1DB954]/20",
  },
  {
    icon: GitBranch,
    title: "3. Root Cause (Why?)",
    desc: "Automatic period-over-period variance drivers with exact Volume vs. Price/Mix decomposition.",
    accent: "text-rose-400 bg-rose-500/10 border-rose-500/20",
  },
  {
    icon: TrendingUp,
    title: "4. Forecasting Lab",
    desc: "Holt-Winters ETS projections with 95% confidence bands and live What-If recovery faders.",
    accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
  {
    icon: Sparkles,
    title: "5. Local AI Copilot",
    desc: "Ask plain-English questions via local Ollama + sqlglot read-only firewall & pin charts.",
    accent: "text-violet-400 bg-violet-500/10 border-violet-500/20",
  },
  {
    icon: Download,
    title: "6. Power BI & Excel",
    desc: "1-click Star Schema Parquet/CSV export & styled executive multi-sheet Excel reports.",
    accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
];

export function WelcomeModal({
  open,
  hasTables,
  onClose,
  onOpenUpload,
  onLoadDemoAndStart,
}: WelcomeModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Welcome to OpenAnalyst Studio"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-white/10 bg-[#101015] p-7 shadow-2xl"
          >
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#1DB954]/20 blur-[90px]" />
            <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-[90px]" />

            <button
              onClick={onClose}
              className="absolute right-5 top-5 z-20 rounded-full bg-white/5 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close walkthrough"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#1DB954]/30 bg-[#1DB954]/10 px-3 py-1 text-xs font-semibold text-[#1ED760]">
                <Zap className="h-3.5 w-3.5" /> 100% Local-First · Zero Paid Tokens
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Welcome to OpenAnalyst Studio
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
                Your autonomous Business &amp; MIS Intelligence workspace — from raw messy sheets
                to DuckDB, Root Cause Diagnostics, Holt-Winters Forecasting, and Power BI Star Schemas.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {STEPS.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div
                      key={s.title}
                      className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 transition hover:border-white/15 hover:bg-white/[0.05]"
                    >
                      <div
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${s.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-zinc-100">{s.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400">{s.desc}</p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                <span className="text-xs text-zinc-500">
                  Tip: Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-zinc-300">Ctrl+K</kbd> anytime to search tables or run commands.
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={onClose}
                    className="rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/10"
                  >
                    {hasTables ? "Explore Workspace" : "Skip for now"}
                  </button>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenUpload();
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-[#1DB954]/40 bg-[#1DB954]/15 px-5 py-2.5 text-sm font-bold text-[#1ED760] transition hover:bg-[#1DB954] hover:text-black"
                  >
                    <UploadCloud className="h-4 w-4" />
                    Upload Excel / CSV
                  </button>
                  {!hasTables && (
                    <button
                      onClick={onLoadDemoAndStart}
                      className="inline-flex items-center gap-2 rounded-full bg-[#1DB954] px-6 py-2.5 text-sm font-bold text-black shadow-glow transition hover:scale-[1.02] hover:bg-[#1ED760]"
                    >
                      Load Sample Business Data
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
