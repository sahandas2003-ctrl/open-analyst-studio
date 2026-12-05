import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Code2,
  Database,
  Layers,
  Pin,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  UploadCloud,
  Zap,
} from "lucide-react";
import { api, formatCompact, formatNumber } from "../lib/api";
import {
  buildComparisonBarOption,
  buildCopilotChartOption,
  buildDonutOption,
  buildHeatmapOption,
  buildHorizontalBarOption,
  buildTreemapOption,
  buildTrendAreaOption,
} from "../lib/charts";
import { useTheme } from "../lib/theme";
import type {
  DashboardResponse,
  PinnedInsight,
  TableMeta,
  WorkspaceView,
} from "../types/api";
import { AnimatedNumber } from "../components/AnimatedNumber";
import { EChartBox } from "../components/EChartBox";
import { SpotlightCard } from "../components/SpotlightCard";

interface DashboardViewProps {
  tables: TableMeta[];
  activeTable: string;
  pins: PinnedInsight[];
  onDeletePin: (id: string) => void;
  onOpenUpload: () => void;
  onLoadDemo: () => void;
  loadingDemo: boolean;
  onNavigate: (view: WorkspaceView) => void;
  onAskCopilot: (question: string) => void;
  onError: (msg: string) => void;
}

export function DashboardView({
  tables,
  activeTable,
  pins,
  onDeletePin,
  onOpenUpload,
  onLoadDemo,
  loadingDemo,
  onNavigate,
  onAskCopilot,
  onError,
}: DashboardViewProps) {
  const { isDark } = useTheme();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [metricCol, setMetricCol] = useState<string>("");
  const [dimCol, setDimCol] = useState<string>("");
  const [segMode, setSegMode] = useState<"treemap" | "bar">("treemap");
  const [expandedSqlId, setExpandedSqlId] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");

  useEffect(() => {
    setMetricCol("");
    setDimCol("");
  }, [activeTable]);

  useEffect(() => {
    if (!activeTable) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .dashboard(activeTable, metricCol || undefined, dimCol || undefined)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          if (!metricCol && res.active_metric) setMetricCol(res.active_metric);
          if (!dimCol && res.active_dim) setDimCol(res.active_dim);
        }
      })
      .catch((err) => {
        if (!cancelled) onError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTable, metricCol, dimCol]);

  const handleInlineAsk = (e: FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    const q = aiPrompt.trim();
    setAiPrompt("");
    onAskCopilot(q);
  };

  if (tables.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex min-h-[62vh] flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-white/10 dark:bg-white/[0.02]"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-brand">
          <TrendingUp className="h-8 w-8" />
        </div>
        <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Your Executive Pulse Awaits Data
        </h2>
        <p className="mt-2 max-w-lg text-sm text-slate-500 dark:text-slate-400">
          Upload your own Excel or CSV workbook, or load the built-in 23-month retail business
          dataset to explore KPIs, Root Cause drivers, and Forecasts.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-brand transition hover:bg-blue-700 dark:bg-sky-500 dark:text-slate-950"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Excel / CSV
          </button>
          <button
            onClick={onLoadDemo}
            disabled={loadingDemo}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <Zap className="h-4 w-4" />
            {loadingDemo ? "Loading Demo..." : "Load Sample Data"}
          </button>
          <button
            onClick={() => onNavigate("data")}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <Database className="h-4 w-4" />
            Open Data Studio
          </button>
        </div>
      </motion.div>
    );
  }

  const kpis = data?.kpis;
  const hints = data?.column_hints;
  const mom: number | null = kpis?.mom_delta_pct ?? null;

  return (
    <div className="space-y-6">
      {/* Quiet-Chrome Header Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-card dark:border-white/[0.08] dark:bg-[#10131c]/90 lg:flex-row lg:items-center"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/20 bg-blue-600/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:border-sky-400/25 dark:bg-sky-500/10 dark:text-sky-300">
            <Activity className="h-3 w-3" /> Executive Pulse · {data?.table_name || activeTable}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Executive Pulse
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Real-time aggregations, segment distribution &amp; data health from{" "}
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {data?.source_label || "warehouse"}
            </span>
          </p>
        </div>

        {/* Metric & Dimension Selectors */}
        <div className="flex flex-wrap items-center gap-2.5">
          {hints && hints.num_cols.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-black/40">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Metric
              </span>
              <select
                value={data?.active_metric || metricCol}
                onChange={(e) => setMetricCol(e.target.value)}
                className="bg-transparent text-xs font-bold text-blue-700 outline-none dark:text-sky-400 [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-[#11141d] dark:[&>option]:text-white"
              >
                {hints.num_cols.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          {hints && hints.dim_cols.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-black/40">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Dimension
              </span>
              <select
                value={data?.active_dim || dimCol}
                onChange={(e) => setDimCol(e.target.value)}
                className="bg-transparent text-xs font-bold text-emerald-700 outline-none dark:text-emerald-400 [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-[#11141d] dark:[&>option]:text-white"
              >
                {hints.dim_cols.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </motion.div>

      {/* AI-Native Inline Prompt Surface */}
      <form
        onSubmit={handleInlineAsk}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/90 p-2 pl-4 shadow-sm dark:border-white/[0.08] dark:bg-[#10131c]/90"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-blue-600 dark:text-sky-400" />
        <input
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          placeholder={`Ask AI Copilot anything about ${activeTable} (e.g. "Which regions missed target?")...`}
          className="min-w-[200px] flex-1 bg-transparent py-1.5 text-xs text-slate-900 placeholder-slate-400 outline-none dark:text-white sm:text-sm"
        />
        <button
          type="submit"
          disabled={!aiPrompt.trim()}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-40 ${
            isDark
              ? "bg-white text-slate-950 hover:bg-sky-400"
              : "bg-slate-900 text-white hover:bg-blue-600"
          }`}
        >
          <span>Ask AI</span>
          <Send className="h-3 w-3" />
        </button>
      </form>

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.04]"
            />
          ))}
        </div>
      ) : (
        data &&
        kpis && (
          <>
            {/* 5-Card Bento KPI Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <SpotlightCard delay={0.02} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total {data.active_metric?.replace(/_/g, " ") || "Metric"}
                  </span>
                  <TrendingUp className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  <AnimatedNumber value={kpis.total_value} compact />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {mom !== null ? (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        mom >= 0
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                      }`}
                    >
                      {mom >= 0 ? (
                        <ArrowUpRight className="h-3 w-3" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3" />
                      )}
                      {mom > 0 ? "+" : ""}
                      {mom}% MoM
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Aggregate sum
                    </span>
                  )}
                </div>
              </SpotlightCard>

              <SpotlightCard delay={0.05} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Row Average
                  </span>
                  <Activity className="h-4 w-4 text-indigo-500" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  <AnimatedNumber value={kpis.avg_value} decimals={2} />
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Median:{" "}
                  <span className="font-mono text-slate-700 dark:text-slate-200">
                    {formatNumber(kpis.median_value, 2)}
                  </span>
                </p>
              </SpotlightCard>

              <SpotlightCard delay={0.08} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Clean Records
                  </span>
                  <Layers className="h-4 w-4 text-sky-500" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  <AnimatedNumber value={kpis.clean_records} />
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Across{" "}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {kpis.column_count}
                  </span>{" "}
                  typed columns
                </p>
              </SpotlightCard>

              <SpotlightCard delay={0.11} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Top {data.active_dim?.replace(/_/g, " ") || "Segment"}
                  </span>
                  <Award className="h-4 w-4 text-amber-500" />
                </div>
                <div
                  className="mt-3 truncate font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
                  title={kpis.top_segment.name}
                >
                  {kpis.top_segment.name}
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-amber-600 dark:text-amber-300">
                    {kpis.top_segment.share_pct}%
                  </span>{" "}
                  share ({formatCompact(kpis.top_segment.value)})
                </p>
              </SpotlightCard>

              <SpotlightCard delay={0.14} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Data Health
                  </span>
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                  <AnimatedNumber value={kpis.health_pct} decimals={1} suffix="%" />
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${kpis.health_pct}%` }}
                  />
                </div>
              </SpotlightCard>
            </div>

            {/* Chart Row 1 */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SpotlightCard className="p-5 lg:col-span-7" delay={0.08}>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {data.trend.length > 0
                        ? `Monthly ${(data.active_metric || "").replace(/_/g, " ")} Trajectory`
                        : `${(data.active_dim || "Segment").replace(/_/g, " ")} Leaderboard`}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {data.trend.length > 0
                        ? "Period-over-period revenue aggregation"
                        : "Top segments ranked by active metric"}
                    </p>
                  </div>
                  {mom !== null && mom < 0 && (
                    <button
                      onClick={() => onNavigate("rca")}
                      className="rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                    >
                      Diagnose Drop →
                    </button>
                  )}
                </div>

                {data.trend.length > 0 ? (
                  <EChartBox
                    height={310}
                    option={buildTrendAreaOption(
                      data.trend,
                      data.active_metric || "Value",
                      isDark
                    )}
                  />
                ) : data.dimension_breakdown.length > 0 ? (
                  <EChartBox
                    height={310}
                    option={buildHorizontalBarOption(
                      data.dimension_breakdown,
                      data.active_metric || "Value",
                      isDark ? "#38BDF8" : "#2563EB",
                      isDark
                    )}
                  />
                ) : (
                  <div className="flex h-[310px] items-center justify-center text-sm text-slate-500">
                    No time-series or categorical columns detected in this table.
                  </div>
                )}
              </SpotlightCard>

              <SpotlightCard className="p-5 lg:col-span-5" delay={0.12}>
                <div className="mb-3">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Share by {(data.active_dim || "Dimension").replace(/_/g, " ")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Top 8 contributing segments
                  </p>
                </div>
                {data.dimension_breakdown.length > 0 ? (
                  <EChartBox
                    height={310}
                    option={buildDonutOption(
                      data.dimension_breakdown,
                      data.active_metric || "Metric",
                      isDark
                    )}
                  />
                ) : (
                  <div className="flex h-[310px] items-center justify-center text-sm text-slate-500">
                    No categorical dimension available.
                  </div>
                )}
              </SpotlightCard>
            </div>

            {/* Chart Row 2 */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SpotlightCard className="p-5 lg:col-span-6" delay={0.14}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Segment Mix Map
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Proportional weight across {data.active_dim || "segments"}
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-black/40">
                    {(["treemap", "bar"] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => setSegMode(mode)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                          segMode === mode
                            ? "bg-blue-600 text-white dark:bg-sky-500 dark:text-slate-950"
                            : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
                {data.dimension_breakdown.length > 0 ? (
                  <EChartBox
                    height={300}
                    option={
                      segMode === "treemap"
                        ? buildTreemapOption(data.dimension_breakdown, isDark)
                        : buildHorizontalBarOption(
                            data.dimension_breakdown,
                            data.active_metric || "Value",
                            isDark ? "#38BDF8" : "#2563EB",
                            isDark
                          )
                    }
                  />
                ) : (
                  <div className="flex h-[300px] items-center justify-center text-sm text-slate-500">
                    Not enough segments to plot.
                  </div>
                )}
              </SpotlightCard>

              <SpotlightCard className="p-5 lg:col-span-6" delay={0.18}>
                <div className="mb-3">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {data.correlation
                      ? "Numeric Correlation Matrix"
                      : `Secondary Cut: ${(data.secondary_dim || "Channel").replace(/_/g, " ")}`}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {data.correlation
                      ? "Pearson correlation across quantitative columns"
                      : "Cross-dimensional distribution"}
                  </p>
                </div>
                {data.correlation ? (
                  <EChartBox
                    height={300}
                    option={buildHeatmapOption(
                      data.correlation.columns,
                      data.correlation.points,
                      isDark
                    )}
                  />
                ) : data.secondary_breakdown.length > 0 ? (
                  <EChartBox
                    height={300}
                    option={buildHorizontalBarOption(
                      data.secondary_breakdown,
                      data.active_metric || "Value",
                      "#6366F1",
                      isDark
                    )}
                  />
                ) : (
                  <div className="flex h-[300px] items-center justify-center text-sm text-slate-500">
                    Add more numeric or categorical columns for cross-analysis.
                  </div>
                )}
              </SpotlightCard>
            </div>

            {/* Regional Target vs Actual Attainment */}
            {data.attainment && (
              <SpotlightCard className="p-6" delay={0.2}>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      <Target className="h-3.5 w-3.5" /> Target Attainment (
                      {data.attainment.period})
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                      Regional Actual vs. Revenue Target
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Actual
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {formatNumber(data.attainment.total_actual, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Target
                      </div>
                      <div className="font-mono text-sm font-bold text-blue-600 dark:text-sky-400">
                        {formatNumber(data.attainment.total_target, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Overall
                      </div>
                      <div
                        className={`font-mono text-sm font-bold ${
                          data.attainment.overall_pct >= 100
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-300"
                        }`}
                      >
                        {data.attainment.overall_pct}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <EChartBox
                      height={290}
                      option={buildComparisonBarOption(data.attainment.regions, isDark)}
                    />
                  </div>
                  <div className="overflow-x-auto lg:col-span-5">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-slate-400">
                          <th className="py-2.5 pr-3">Region</th>
                          <th className="py-2.5 pr-3 text-right">Actual</th>
                          <th className="py-2.5 pr-3 text-right">Target</th>
                          <th className="py-2.5 text-right">Attainment</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                        {data.attainment.regions.map((r) => {
                          const pct = r.attainment_pct ?? 0;
                          return (
                            <tr
                              key={r.region_name}
                              className="hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                            >
                              <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                                {r.region_name}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono text-slate-700 dark:text-slate-200">
                                {formatNumber(r.net_revenue, 0)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono text-slate-500 dark:text-slate-400">
                                {formatNumber(r.revenue_target, 0)}
                              </td>
                              <td className="py-2.5 text-right">
                                <span
                                  className={`inline-block rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                                    pct >= 100
                                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                      : pct >= 85
                                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                      : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </SpotlightCard>
            )}

            {/* Pinned AI Insights */}
            {pins.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Pin className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Pinned AI Copilot Insights
                    </h2>
                  </div>
                  <button
                    onClick={() => onNavigate("copilot")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Ask another question →
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {pins.map((pin) => (
                    <SpotlightCard key={pin.id} className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="rounded-full bg-blue-600/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-blue-700 dark:bg-sky-500/15 dark:text-sky-300">
                            {pin.mode}
                          </span>
                          <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                            {pin.label}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {pin.sql_used && (
                            <button
                              onClick={() =>
                                setExpandedSqlId((cur) => (cur === pin.id ? null : pin.id))
                              }
                              className="rounded-lg bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10"
                              title="Toggle verified SQL"
                            >
                              <Code2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onDeletePin(pin.id)}
                            className="rounded-lg bg-slate-100 p-1.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-500 dark:bg-white/5 dark:text-slate-400"
                            title="Unpin insight"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {pin.answer_text}
                      </p>

                      {expandedSqlId === pin.id && pin.sql_used && (
                        <pre className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] text-emerald-300 dark:border-white/10 dark:bg-black/50">
                          {pin.sql_used}
                        </pre>
                      )}

                      {pin.rows.length > 0 &&
                        (pin.chart_type === "bar" || pin.chart_type === "line") &&
                        pin.x_col &&
                        pin.y_col && (
                          <div className="mt-3">
                            <EChartBox
                              height={200}
                              option={buildCopilotChartOption(
                                pin.rows,
                                pin.chart_type,
                                pin.x_col,
                                pin.y_col,
                                isDark
                              )}
                            />
                          </div>
                        )}
                    </SpotlightCard>
                  ))}
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
