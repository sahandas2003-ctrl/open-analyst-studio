import { useState, type DragEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  GitBranch,
  GitFork,
  Layers,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  TrendingUp,
  UploadCloud,
} from "lucide-react";
import { useTheme } from "../lib/theme";
import { MessyToCleanDemo } from "../components/MessyToCleanDemo";
import type { WorkspaceView } from "../types/api";

interface HomeViewProps {
  tableCount: number;
  isDemoMode: boolean;
  onEnterStudio: (view?: WorkspaceView) => void;
  onOpenUpload: () => void;
  onQuickDropFiles: (files: File[]) => Promise<void>;
  onLoadDemoAndOpen: () => Promise<void>;
}

const USE_CASES = [
  {
    id: "sales",
    label: "Retail & Sales MIS",
    headline: "Catch regional shortfalls before monthly close",
    summary:
      "Compare actual order revenue against regional monthly targets, surface heavy discounting drag, and decompose drops into Volume vs. Price/Mix.",
    metrics: ["Net Revenue", "Target Attainment %", "Discount Leakage", "Category Mix"],
    sampleQuestion: "Which regions missed their revenue target in 2026-11?",
  },
  {
    id: "supply",
    label: "Supply Chain & Ops",
    headline: "Spot stockout risks, lead-time spikes & defect drivers",
    summary:
      "Combine inventory sheets and carrier logs automatically, correlate shipping costs vs. defect rates, and export clean Star Schemas to Power BI.",
    metrics: ["Defect Rate %", "Lead Time Days", "Unit Cost", "Carrier Share"],
    sampleQuestion: "Compare total shipping costs by carrier and location",
  },
  {
    id: "finance",
    label: "Finance & Forecasting",
    headline: "Model recovery scenarios with 95% confidence bands",
    summary:
      "Run damped Holt-Winters time-series projections and test how a +5% price or volume recovery shifts next-quarter cashflow live.",
    metrics: ["Gross Margin %", "Forecast Horizon", "95% Upper / Lower CI", "Lever Lift"],
    sampleQuestion: "Show monthly net revenue trajectory over time",
  },
];

export function HomeView({
  tableCount,
  isDemoMode,
  onEnterStudio,
  onOpenUpload,
  onQuickDropFiles,
  onLoadDemoAndOpen,
}: HomeViewProps) {
  const { isDark, toggleTheme } = useTheme();
  const [heroDrag, setHeroDrag] = useState(false);
  const [heroBusy, setHeroBusy] = useState(false);
  const [activeUseCase, setActiveUseCase] = useState(USE_CASES[0].id);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const selectedCase = USE_CASES.find((u) => u.id === activeUseCase) || USE_CASES[0];

  const handleHeroDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setHeroDrag(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;
    setHeroBusy(true);
    try {
      await onQuickDropFiles(files);
    } finally {
      setHeroBusy(false);
    }
  };

  const quickCmd =
    "git clone https://github.com/sahandas2003-ctrl/open-analyst-studio.git\ncd open-analyst-studio && python src/api/server.py";

  return (
    <div className="relative min-h-screen bg-[var(--oa-bg)] text-[var(--oa-text)] architectural-grid">
      {/* Ambient executive radial gradients */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[560px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-15%,rgba(37,99,235,0.22),transparent_70%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_-15%,rgba(56,189,248,0.18),transparent_70%)]" />

      {/* 1. Minimal Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#08090d]/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-3.5 lg:px-8">
          <a href="#top" className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-sky-500 to-emerald-500 text-white shadow-brand sm:h-9 sm:w-9">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
                  OpenAnalyst
                </span>
                <span className="hidden rounded-md bg-blue-600/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:bg-sky-500/15 dark:text-sky-300 sm:inline-block">
                  Studio
                </span>
              </div>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            <a href="#pipeline" className="transition hover:text-blue-600 dark:hover:text-sky-400">
              How It Works
            </a>
            <a href="#capabilities" className="transition hover:text-blue-600 dark:hover:text-sky-400">
              Capabilities
            </a>
            <a href="#use-cases" className="transition hover:text-blue-600 dark:hover:text-sky-400">
              Use Cases
            </a>
            <a href="#local-mode" className="transition hover:text-blue-600 dark:hover:text-sky-400">
              Run Locally
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/10"
              title={isDark ? "Light Mode" : "Dark Mode"}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <a
              href="https://github.com/sahandas2003-ctrl/open-analyst-studio"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/10 sm:inline-flex"
            >
              GitHub
            </a>

            <button
              type="button"
              onClick={() => onEnterStudio("dashboard")}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold shadow-brand transition sm:px-5 sm:py-2 ${
                isDark
                  ? "bg-sky-400 text-slate-950 hover:bg-sky-300"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              <span>Open Studio</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10">
        {/* 2. Above-the-Fold Split Hero (5-Second Hook + Product-Forward Interactive Preview) */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Hero Left Copy */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/20 bg-blue-600/10 px-3.5 py-1 text-xs font-semibold text-blue-700 dark:border-sky-400/25 dark:bg-sky-500/10 dark:text-sky-300">
                <Lock className="h-3.5 w-3.5" />
                100% Free &amp; Private · Zero Paid API Tokens
              </div>

              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 dark:text-white sm:text-5xl lg:text-[3.35rem]">
                Turn Messy Spreadsheets Into{" "}
                <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500 bg-clip-text text-transparent dark:from-sky-400 dark:via-blue-400 dark:to-emerald-400">
                  Executive Answers
                </span>{" "}
                in Seconds.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                Drop any multi-sheet Excel or CSV file. OpenAnalyst cleans it automatically,
                pinpoints why metrics changed, forecasts trends with 95% confidence bounds, and
                builds Power BI Star Schemas.
              </p>

              {/* Clean CTA Pair */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-brand transition hover:-translate-y-0.5 hover:bg-blue-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  <UploadCloud className="h-4 w-4" />
                  Upload Excel / CSV
                </button>

                <button
                  type="button"
                  onClick={() => onEnterStudio("dashboard")}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:hover:bg-white/10"
                >
                  <span>Explore Live Demo</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Trust / Capability Strip */}
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Multi-Sheet .xlsx / .csv
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Volume vs. Price/Mix RCA
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Power BI Star Schema
                </span>
              </div>
            </motion.div>

            {/* Hero Right: Product-Forward Interactive Preview Card */}
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-card backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#10131d]/95 sm:p-6">
                {/* Window Chrome */}
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-white/[0.07]">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    <span className="ml-2 font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      studio · {tableCount > 0 ? `${tableCount} tables ready` : "instant workspace"}
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    {isDemoMode ? "In-Browser Engine" : "Local DuckDB"}
                  </span>
                </div>

                {/* Live Mini KPIs */}
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/[0.06] dark:bg-white/[0.03]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Net Revenue
                    </div>
                    <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                      $4.51M
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      23 months
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/[0.06] dark:bg-white/[0.03]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      RCA Alert
                    </div>
                    <div className="mt-1 font-display text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      -18.5%
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      West Region
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/[0.06] dark:bg-white/[0.03]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Data Health
                    </div>
                    <div className="mt-1 font-display text-lg font-bold tabular-nums text-blue-600 dark:text-sky-400">
                      100.0%
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      0 duplicates
                    </span>
                  </div>
                </div>

                {/* Live Trajectory SVG Preview */}
                <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/[0.06] dark:bg-black/35">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Revenue Trajectory &amp; Holt-Winters CI
                    </span>
                    <span className="font-mono text-[10px] text-blue-600 dark:text-sky-400">
                      +7.5% What-If Lift
                    </span>
                  </div>
                  <svg viewBox="0 0 420 96" className="h-24 w-full overflow-visible">
                    <defs>
                      <linearGradient id="heroArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0,62 C40,56 75,44 115,52 C155,60 190,34 230,40 C270,46 300,26 335,54 L335,96 L0,96 Z"
                      fill="url(#heroArea)"
                    />
                    <path
                      d="M0,62 C40,56 75,44 115,52 C155,60 190,34 230,40 C270,46 300,26 335,54"
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M335,54 C362,42 390,28 418,18"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="3"
                      strokeDasharray="6 5"
                      strokeLinecap="round"
                    />
                    <circle cx="335" cy="54" r="4.5" fill="#F43F5E" />
                    <circle cx="418" cy="18" r="4.5" fill="#10B981" />
                  </svg>
                </div>

                {/* Direct Dropzone Strip inside Hero Preview */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHeroDrag(true);
                  }}
                  onDragLeave={() => setHeroDrag(false)}
                  onDrop={handleHeroDrop}
                  onClick={onOpenUpload}
                  className={`mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-dashed p-3.5 transition ${
                    heroDrag
                      ? "border-blue-500 bg-blue-500/10 dark:border-sky-400"
                      : "border-slate-300 bg-slate-50 hover:border-blue-500/60 dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-sky-400/50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-sky-500/15 dark:text-sky-400">
                      <FileSpreadsheet className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {heroBusy
                          ? "Cleaning spreadsheet & opening Studio..."
                          : "Drop .xlsx, .xls, or .csv right here"}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Instant client-side cleaning · Opens directly in Executive Pulse
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white dark:bg-white dark:text-slate-950">
                    Browse
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 3. Animated "How It Works" Pipeline */}
        <section id="pipeline" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-2xl">
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
              How It Works
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              From messy sheets to board-ready clarity in 4 steps
            </h2>
          </div>

          <MessyToCleanDemo />

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Upload & Clean",
                desc: "Drop multi-sheet Excel or CSV files. Headers, currencies, dates & duplicates auto-clean.",
                view: "data" as WorkspaceView,
              },
              {
                step: "02",
                title: "Executive Pulse",
                desc: "Explore live KPIs, monthly trajectories, segment mix, and regional target attainment.",
                view: "dashboard" as WorkspaceView,
              },
              {
                step: "03",
                title: "Root Cause (Why?)",
                desc: "Rank negative/positive drivers with exact Volume vs. Price/Mix math.",
                view: "rca" as WorkspaceView,
              },
              {
                step: "04",
                title: "Forecast & Export",
                desc: "Test What-If recovery levers and download Excel + Power BI Star Schemas.",
                view: "export" as WorkspaceView,
              },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => onEnterStudio(item.view)}
                className="group rounded-2xl border border-slate-200/80 bg-white/85 p-5 text-left transition hover:-translate-y-0.5 hover:border-blue-500/40 dark:border-white/[0.07] dark:bg-[#10131c]/85 dark:hover:border-sky-400/40"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400">
                    STEP {item.step}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-600 dark:group-hover:text-sky-400" />
                </div>
                <h3 className="mt-2.5 font-display text-base font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* 4. Bento Capabilities Grid */}
        <section id="capabilities" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                Capabilities
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Everything a Business &amp; MIS Analyst needs in one studio
              </h2>
            </div>
            <button
              type="button"
              onClick={onLoadDemoAndOpen}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline dark:text-sky-400"
            >
              Launch Interactive Demo <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
            {/* Bento Card 1 */}
            <button
              type="button"
              onClick={() => onEnterStudio("rca")}
              className="group flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white/90 p-6 text-left transition hover:-translate-y-0.5 hover:border-rose-500/40 dark:border-white/[0.08] dark:bg-[#10131c]/90 md:col-span-3"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    <GitBranch className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-400 group-hover:text-rose-500">
                    Open Module →
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
                  Automated Root Cause (&ldquo;Why?&rdquo;)
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Instantly pinpoint which region, product, or sales channel caused a period drop,
                  with exact Volume vs. Price/Mix decomposition.
                </p>
              </div>
              <div className="mt-5 space-y-2 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 font-mono text-[11px] dark:border-white/[0.06] dark:bg-black/35">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">region: West</span>
                  <span className="font-bold text-rose-500">-40,355 (-64%)</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10">
                  <div className="h-full w-3/4 rounded-full bg-rose-500" />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-600 dark:text-slate-300">channel: Direct Web</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+14,820</span>
                </div>
              </div>
            </button>

            {/* Bento Card 2 */}
            <button
              type="button"
              onClick={() => onEnterStudio("forecast")}
              className="group flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white/90 p-6 text-left transition hover:-translate-y-0.5 hover:border-blue-500/40 dark:border-white/[0.08] dark:bg-[#10131c]/90 md:col-span-3"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-sky-500/15 dark:text-sky-400">
                    <TrendingUp className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-400 group-hover:text-sky-400">
                    Open Module →
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
                  Forecasting Lab &amp; What-If Mixer
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Holt-Winters Exponential Smoothing with 95% confidence envelopes and live Price,
                  Volume, and Discount recovery sliders.
                </p>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-center font-mono text-[11px] dark:border-white/[0.06] dark:bg-black/35">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Price</div>
                  <div className="mt-1 font-bold text-blue-600 dark:text-sky-400">+4%</div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Volume</div>
                  <div className="mt-1 font-bold text-emerald-600 dark:text-emerald-400">+6%</div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Proj Lift</div>
                  <div className="mt-1 font-bold text-amber-600 dark:text-amber-400">+7.5%</div>
                </div>
              </div>
            </button>

            {/* Bento Card 3 */}
            <button
              type="button"
              onClick={() => onEnterStudio("copilot")}
              className="group rounded-3xl border border-slate-200/80 bg-white/90 p-6 text-left transition hover:-translate-y-0.5 hover:border-indigo-500/40 dark:border-white/[0.08] dark:bg-[#10131c]/90 md:col-span-2"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
                AI SQL Copilot
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Ask plain-English questions backed by a <span className="font-mono">sqlglot</span>{" "}
                read-only SQL firewall &amp; exact number verification.
              </p>
            </button>

            {/* Bento Card 4 */}
            <button
              type="button"
              onClick={() => onEnterStudio("export")}
              className="group rounded-3xl border border-slate-200/80 bg-white/90 p-6 text-left transition hover:-translate-y-0.5 hover:border-amber-500/40 dark:border-white/[0.08] dark:bg-[#10131c]/90 md:col-span-2"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <GitFork className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
                Power BI Star Schema
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Auto-normalizes flat tables into <span className="font-mono">fact_analytics</span>,{" "}
                <span className="font-mono">dim_date</span>, and <span className="font-mono">dim_*</span>{" "}
                ZIP exports plus clean <span className="font-mono">.xlsx</span>.
              </p>
            </button>

            {/* Bento Card 5 */}
            <button
              type="button"
              onClick={() => onEnterStudio("data")}
              className="group rounded-3xl border border-slate-200/80 bg-white/90 p-6 text-left transition hover:-translate-y-0.5 hover:border-emerald-500/40 dark:border-white/[0.08] dark:bg-[#10131c]/90 md:col-span-2"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
                Quality Profile &amp; Audit
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Every column is profiled for null %, cardinality, and type safety with a full audit
                log of every cleaning action.
              </p>
            </button>
          </div>
        </section>

        {/* 5. Analyst Use-Case Switcher */}
        <section id="use-cases" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-card dark:border-white/[0.08] dark:bg-[#10131c]/90 sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                  Built For Analysts
                </span>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Tailored for real MIS &amp; operational workflows
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-black/40">
                {USE_CASES.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setActiveUseCase(u.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      activeUseCase === u.id
                        ? "bg-blue-600 text-white shadow-sm dark:bg-sky-500 dark:text-slate-950"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {selectedCase.headline}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {selectedCase.summary}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {selectedCase.metrics.map((m) => (
                    <span
                      key={m}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[11px] font-medium text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-5 dark:border-white/[0.08] dark:bg-black/40 lg:col-span-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Sample Copilot Query
                </div>
                <p className="mt-2 font-mono text-xs text-slate-800 dark:text-sky-300">
                  &ldquo;{selectedCase.sampleQuestion}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={onLoadDemoAndOpen}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-600 dark:bg-white dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  Try with Sample Dataset <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Browser Mode vs Local Engine + Quickstart */}
        <section id="local-mode" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-6 dark:border-white/[0.08] dark:bg-[#10131c]/90 lg:col-span-7">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                Two Ways To Run
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
                Instant in Browser. Unlimited Locally.
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Layers className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                    Browser Mode (GitHub Pages)
                  </div>
                  <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <li>• Upload multi-sheet .xlsx, .xls &amp; .csv</li>
                    <li>• Interactive ECharts &amp; RCA Engine</li>
                    <li>• What-If Forecast &amp; Copilot Demo</li>
                    <li>• Export .xlsx &amp; Star Schema ZIP</li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-blue-500/30 bg-blue-50/50 p-4 dark:border-sky-500/30 dark:bg-sky-500/[0.06]">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Database className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Full Local Windows Studio
                  </div>
                  <ul className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-200">
                    <li>• Persistent DuckDB + Polars engine</li>
                    <li>• Live Microsoft SQL Server (pyodbc)</li>
                    <li>• Local Ollama AI (qwen2.5-coder:3b)</li>
                    <li>• Power BI Parquet Star Schema export</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-slate-900 p-6 text-white dark:border-white/[0.08] dark:bg-[#0d1018] lg:col-span-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-sky-400">
                    <Terminal className="h-4 w-4" /> Local Quickstart
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(quickCmd);
                      setCopiedCmd(true);
                      setTimeout(() => setCopiedCmd(false), 1600);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20"
                  >
                    {copiedCmd ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-black/50 p-4 font-mono text-xs leading-relaxed text-emerald-300">
                  {quickCmd}
                </pre>
              </div>
              <p className="mt-4 text-xs text-slate-400">
                Requires Python 3.11+ &amp; Node.js. Runs completely offline on Windows with zero API
                fees.
              </p>
            </div>
          </div>
        </section>

        {/* 7. Final CTA Banner */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-600 p-8 text-center text-white shadow-brand sm:p-12">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">
              Ready to analyze your next spreadsheet?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-blue-100 sm:text-base">
              Upload your own Excel or CSV file right now, or launch the interactive 23-month demo
              workspace.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:scale-[1.02]"
              >
                <UploadCloud className="h-4 w-4" />
                <span>Upload Your Data</span>
              </button>
              <button
                type="button"
                onClick={() => onEnterStudio("dashboard")}
                className="inline-flex items-center gap-2 rounded-full border-2 border-white/80 bg-slate-950/35 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-slate-950/55"
              >
                <Download className="h-4 w-4" />
                <span>Open Live Studio</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 8. Creator Footer (with Option 2 attribution: Sahan Das) */}
      <footer className="border-t border-slate-200/80 bg-white/70 py-10 backdrop-blur dark:border-white/[0.07] dark:bg-[#08090d]/90">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row lg:px-8">
          <div className="max-w-sm">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white dark:bg-sky-500 dark:text-slate-950">
                <BarChart3 className="h-4 w-4" />
              </div>
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                OpenAnalyst Studio
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Free, local-first AI Business &amp; MIS Data Analyst workspace for Excel, CSV, SQL
              Server, DuckDB, and Power BI.
            </p>
            <p className="mt-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
              Designed &amp; Built by{" "}
              <a
                href="https://github.com/sahandas2003-ctrl"
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline dark:text-sky-400"
              >
                Sahan Das
              </a>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-3">
            <div>
              <div className="font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Workspaces
              </div>
              <ul className="mt-3 space-y-2 text-slate-500 dark:text-slate-400">
                <li>
                  <button onClick={() => onEnterStudio("dashboard")} className="hover:text-blue-600 dark:hover:text-sky-400">
                    Executive Pulse
                  </button>
                </li>
                <li>
                  <button onClick={() => onEnterStudio("data")} className="hover:text-blue-600 dark:hover:text-sky-400">
                    Data Studio
                  </button>
                </li>
                <li>
                  <button onClick={() => onEnterStudio("rca")} className="hover:text-blue-600 dark:hover:text-sky-400">
                    Root Cause Analysis
                  </button>
                </li>
                <li>
                  <button onClick={() => onEnterStudio("forecast")} className="hover:text-blue-600 dark:hover:text-sky-400">
                    Forecasting Lab
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Intelligence
              </div>
              <ul className="mt-3 space-y-2 text-slate-500 dark:text-slate-400">
                <li>
                  <button onClick={() => onEnterStudio("copilot")} className="hover:text-blue-600 dark:hover:text-sky-400">
                    AI SQL Copilot
                  </button>
                </li>
                <li>
                  <button onClick={() => onEnterStudio("export")} className="hover:text-blue-600 dark:hover:text-sky-400">
                    Export Studio
                  </button>
                </li>
                <li>
                  <button onClick={onOpenUpload} className="hover:text-blue-600 dark:hover:text-sky-400">
                    Upload Dataset
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Project
              </div>
              <ul className="mt-3 space-y-2 text-slate-500 dark:text-slate-400">
                <li>
                  <a
                    href="https://github.com/sahandas2003-ctrl/open-analyst-studio"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-blue-600 dark:hover:text-sky-400"
                  >
                    GitHub Repository
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/sahandas2003-ctrl/open-analyst-studio/blob/main/docs/powerbi_guide.md"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-blue-600 dark:hover:text-sky-400"
                  >
                    Power BI Guide
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/sahandas2003-ctrl"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-blue-600 dark:hover:text-sky-400"
                  >
                    @sahandas2003-ctrl
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
