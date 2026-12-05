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
    desc: "Drop messy Excel/CSV sheets or query SQL Server. Headers, currency, dates & duplicates auto-clean.",
    accent: "text-blue-600 dark:text-sky-400 bg-blue-500/10 border-blue-500/20",
  },
  {
    icon: BarChart3,
    title: "2. Executive Pulse",
    desc: "Live KPI bento cards, interactive ECharts trends, correlations & regional target attainment.",
    accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  {
    icon: GitBranch,
    title: "3. Root Cause (Why?)",
    desc: "Automatic period-over-period variance drivers with exact Volume vs. Price/Mix decomposition.",
    accent: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
  },
  {
    icon: TrendingUp,
    title: "4. Forecasting Lab",
    desc: "Holt-Winters ETS projections with 95% confidence bands and live What-If recovery sliders.",
    accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
  },
  {
    icon: Sparkles,
    title: "5. AI SQL Copilot",
    desc: "Ask plain-English questions backed by read-only SQL validation & 1-click insight pinning.",
    accent: "text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  },
  {
    icon: Download,
    title: "6. Power BI & Excel",
    desc: "One-click Star Schema ZIP export & clean multi-sheet Excel workbooks.",
    accent: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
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
            className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white p-7 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#10131c] dark:text-slate-100"
          >
            <button
              onClick={onClose}
              className="absolute right-5 top-5 z-20 rounded-full bg-slate-100 p-2 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Close walkthrough"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/25 bg-blue-600/10 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-300">
                <Zap className="h-3.5 w-3.5" /> 100% Free &amp; Local-First Analytics
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                OpenAnalyst Studio Tour
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
                From raw messy spreadsheets to Root Cause Diagnostics, Holt-Winters Forecasting,
                and Power BI Star Schemas.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {STEPS.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div
                      key={s.title}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/[0.07] dark:bg-white/[0.03]"
                    >
                      <div
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${s.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold">{s.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {s.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-white/10">
                <span className="text-xs text-slate-500">
                  Tip: Press{" "}
                  <kbd className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-slate-700 dark:bg-white/10 dark:text-slate-300">
                    Ctrl+K
                  </kbd>{" "}
                  anytime to search tables or jump views.
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={onClose}
                    className="rounded-full border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                  >
                    {hasTables ? "Explore Workspace" : "Skip"}
                  </button>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenUpload();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-blue-600/30 bg-blue-600/10 px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500 dark:hover:text-slate-950"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    Upload Excel / CSV
                  </button>
                  {!hasTables && (
                    <button
                      onClick={onLoadDemoAndStart}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-brand dark:bg-sky-500 dark:text-slate-950"
                    >
                      Load Sample Data
                      <ArrowRight className="h-3.5 w-3.5" />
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
