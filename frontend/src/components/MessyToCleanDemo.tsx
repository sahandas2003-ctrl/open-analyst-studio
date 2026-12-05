import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, CheckCircle2, Sparkles, Wand2 } from "lucide-react";

const RAW_ROWS = [
  {
    id: "1",
    date: "2026-10-01",
    region: '" West "',
    revenue: '"$1,250.50"',
    note: "messy currency & spaces",
  },
  {
    id: "2",
    date: "11/15/2026",
    region: '"East"',
    revenue: '" (200.00) "',
    note: "mixed date & accounting negative",
  },
  {
    id: "3",
    date: "11/15/2026",
    region: '"East"',
    revenue: '" (200.00) "',
    note: "exact duplicate row",
  },
];

const CLEAN_ROWS = [
  {
    id: "1",
    order_date: "2026-10-01",
    region_name: "West",
    net_revenue: "1250.5",
    dtype: "DATE · DOUBLE",
  },
  {
    id: "2",
    order_date: "2026-11-15",
    region_name: "East",
    net_revenue: "-200.0",
    dtype: "0 duplicates",
  },
];

export function MessyToCleanDemo() {
  const [stage, setStage] = useState<"raw" | "clean">("clean");

  useEffect(() => {
    const timer = setInterval(() => {
      setStage((s) => (s === "raw" ? "clean" : "raw"));
    }, 3800);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-5 shadow-card backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#10131c]/90 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/[0.07]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-sky-500/15 dark:text-sky-400">
            <Wand2 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Automated Spreadsheet Normalizer
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Watch raw inconsistent rows transform into typed analytical schema
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-black/40">
          {(["raw", "clean"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStage(tab)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                stage === tab
                  ? tab === "clean"
                    ? "bg-blue-600 text-white shadow-sm dark:bg-sky-500 dark:text-slate-950"
                    : "bg-amber-500 text-slate-950 shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {tab === "raw" ? "Raw Excel Input" : "Auto-Cleaned Output"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 items-center gap-4 lg:grid-cols-11">
        {/* Left: Raw Table */}
        <div
          className={`rounded-2xl border p-4 transition-all duration-300 lg:col-span-5 ${
            stage === "raw"
              ? "border-amber-500/50 bg-amber-50/70 ring-2 ring-amber-500/20 dark:bg-amber-500/[0.07]"
              : "border-slate-200/80 bg-slate-50/70 opacity-75 dark:border-white/[0.06] dark:bg-white/[0.02]"
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <span>Raw Workbook Sheet</span>
            <span className="font-mono">3 rows · messy</span>
          </div>
          <div className="space-y-2 font-mono text-[11px]">
            {RAW_ROWS.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white/80 px-3 py-2 text-slate-700 dark:border-white/[0.06] dark:bg-black/35 dark:text-slate-300"
              >
                <span className="truncate">
                  {r.date} · {r.region} ·{" "}
                  <span className="text-amber-600 dark:text-amber-300">{r.revenue}</span>
                </span>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                  {r.note}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Center Beam */}
        <div className="flex flex-col items-center justify-center gap-1.5 py-2 lg:col-span-1">
          <motion.div
            animate={{ x: [0, 5, 0] }}
            transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow-brand dark:bg-sky-500 dark:text-slate-950"
          >
            <ArrowRight className="h-4 w-4 rotate-90 lg:rotate-0" />
          </motion.div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Clean
          </span>
        </div>

        {/* Right: Clean Typed Output */}
        <div
          className={`rounded-2xl border p-4 transition-all duration-300 lg:col-span-5 ${
            stage === "clean"
              ? "border-emerald-500/50 bg-emerald-50/60 ring-2 ring-emerald-500/20 dark:bg-emerald-500/[0.07]"
              : "border-slate-200/80 bg-slate-50/70 opacity-75 dark:border-white/[0.06] dark:bg-white/[0.02]"
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Clean Warehouse Table
            </span>
            <span className="font-mono">2 rows · 100% typed</span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={stage}
              initial={{ opacity: 0.5, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-2 font-mono text-[11px]"
            >
              {CLEAN_ROWS.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-white/90 px-3 py-2 text-slate-800 dark:bg-black/45 dark:text-slate-100"
                >
                  <span>
                    {r.order_date} · {r.region_name} ·{" "}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {r.net_revenue}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-2.5 w-2.5" /> {r.dtype}
                  </span>
                </div>
              ))}
              <div className="rounded-xl border border-dashed border-emerald-500/30 px-3 py-1.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                ✓ 4 snake_case headers · accounting negatives parsed · 1 duplicate dropped
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
