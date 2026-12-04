import { useEffect, useState } from "react";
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
  onError,
}: DashboardViewProps) {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [metricCol, setMetricCol] = useState<string>("");
  const [dimCol, setDimCol] = useState<string>("");
  const [segMode, setSegMode] = useState<"treemap" | "bar">("treemap");
  const [expandedSqlId, setExpandedSqlId] = useState<string | null>(null);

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

  if (tables.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex min-h-[65vh] flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-10 text-center"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1ED760] to-teal-500 text-black shadow-glow">
          <TrendingUp className="h-8 w-8" />
        </div>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-white">
          Your Executive Pulse Awaits Data
        </h2>
        <p className="mt-2 max-w-lg text-sm text-zinc-400">
          Load the built-in 23-month retail business dataset with a deliberate regional anomaly,
          or drop your own messy Excel/CSV spreadsheets in Data Studio.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-full bg-[#1DB954] px-6 py-3 text-sm font-bold text-black shadow-glow transition hover:scale-105 hover:bg-[#1ED760]"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Excel / CSV
          </button>
          <button
            onClick={onLoadDemo}
            disabled={loadingDemo}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            <Zap className="h-4 w-4" />
            {loadingDemo ? "Loading Demo..." : "Load Sample Business Data"}
          </button>
          <button
            onClick={() => onNavigate("data")}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-white/10"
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
      {/* Spotify-inspired Header Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1DB954]/20 via-[#14141b] to-[#111116] p-6 sm:p-7"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#1ED760]/15 blur-[70px]" />
        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#1ED760]">
              <Activity className="h-3.5 w-3.5" /> Executive Telemetry ·{" "}
              {data?.table_name || activeTable}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Executive Pulse
            </h1>
            <p className="mt-1 text-sm text-zinc-300">
              Real-time DuckDB aggregations, segment attribution &amp; quality health from{" "}
              <span className="font-mono text-zinc-200">{data?.source_label || "warehouse"}</span>
            </p>
          </div>

          {/* Interactive Metric & Dimension Pill Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1DB954] px-4 py-2 text-xs font-bold text-black shadow-glow transition hover:bg-[#1ED760]"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Excel / CSV
            </button>

            {hints && hints.num_cols.length > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Metric
                </span>
                <select
                  value={data?.active_metric || metricCol}
                  onChange={(e) => setMetricCol(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#1ED760] outline-none [&>option]:bg-[#141419]"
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
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Dimension
                </span>
                <select
                  value={data?.active_dim || dimCol}
                  onChange={(e) => setDimCol(e.target.value)}
                  className="bg-transparent text-xs font-bold text-sky-400 outline-none [&>option]:bg-[#141419]"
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
        </div>
      </motion.div>

      {/* Loading skeleton shimmer */}
      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white/[0.04]" />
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
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Total {data.active_metric?.replace(/_/g, " ") || "Metric"}
                  </span>
                  <TrendingUp className="h-4 w-4 text-[#1ED760]" />
                </div>
                <div className="mt-3 text-2xl font-extrabold tracking-tight text-white">
                  <AnimatedNumber value={kpis.total_value} compact />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {mom !== null ? (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        mom >= 0
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-rose-500/15 text-rose-400"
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
                    <span className="text-xs text-zinc-500">Aggregate sum</span>
                  )}
                </div>
              </SpotlightCard>

              <SpotlightCard
                delay={0.06}
                accentColor="rgba(56, 189, 248, 0.16)"
                className="p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Row Average
                  </span>
                  <Activity className="h-4 w-4 text-sky-400" />
                </div>
                <div className="mt-3 text-2xl font-extrabold tracking-tight text-white">
                  <AnimatedNumber value={kpis.avg_value} decimals={2} />
                </div>
                <p className="mt-2 text-xs text-zinc-400">
                  Median:{" "}
                  <span className="font-mono text-zinc-200">
                    {formatNumber(kpis.median_value, 2)}
                  </span>
                </p>
              </SpotlightCard>

              <SpotlightCard
                delay={0.1}
                accentColor="rgba(129, 140, 248, 0.16)"
                className="p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Clean Records
                  </span>
                  <Layers className="h-4 w-4 text-indigo-400" />
                </div>
                <div className="mt-3 text-2xl font-extrabold tracking-tight text-white">
                  <AnimatedNumber value={kpis.clean_records} />
                </div>
                <p className="mt-2 text-xs text-zinc-400">
                  Across <span className="font-semibold text-zinc-200">{kpis.column_count}</span>{" "}
                  typed columns
                </p>
              </SpotlightCard>

              <SpotlightCard
                delay={0.14}
                accentColor="rgba(245, 158, 11, 0.16)"
                className="p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Top {data.active_dim?.replace(/_/g, " ") || "Segment"}
                  </span>
                  <Award className="h-4 w-4 text-amber-400" />
                </div>
                <div
                  className="mt-3 truncate text-xl font-extrabold tracking-tight text-white"
                  title={kpis.top_segment.name}
                >
                  {kpis.top_segment.name}
                </div>
                <p className="mt-2 text-xs text-zinc-400">
                  <span className="font-semibold text-amber-300">
                    {kpis.top_segment.share_pct}%
                  </span>{" "}
                  share ({formatCompact(kpis.top_segment.value)})
                </p>
              </SpotlightCard>

              <SpotlightCard delay={0.18} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Data Health
                  </span>
                  <ShieldCheck className="h-4 w-4 text-[#1ED760]" />
                </div>
                <div className="mt-3 text-2xl font-extrabold tracking-tight text-[#1ED760]">
                  <AnimatedNumber value={kpis.health_pct} decimals={1} suffix="%" />
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#1DB954] to-[#1ED760]"
                    style={{ width: `${kpis.health_pct}%` }}
                  />
                </div>
              </SpotlightCard>
            </div>

            {/* Chart Row 1: Trend + Segment Distribution */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SpotlightCard className="p-5 lg:col-span-7" delay={0.08}>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {data.trend.length > 0
                        ? `Monthly ${(data.active_metric || "").replace(/_/g, " ")} Trajectory`
                        : `${(data.active_dim || "Segment").replace(/_/g, " ")} Leaderboard`}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {data.trend.length > 0
                        ? "Smooth DuckDB period aggregation"
                        : "Top segments ranked by active metric"}
                    </p>
                  </div>
                  {mom !== null && mom < 0 && (
                    <button
                      onClick={() => onNavigate("rca")}
                      className="rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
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
                      data.active_metric || "Value"
                    )}
                  />
                ) : data.dimension_breakdown.length > 0 ? (
                  <EChartBox
                    height={310}
                    option={buildHorizontalBarOption(
                      data.dimension_breakdown,
                      data.active_metric || "Value"
                    )}
                  />
                ) : (
                  <div className="flex h-[310px] items-center justify-center text-sm text-zinc-500">
                    No time-series or categorical columns detected in this table.
                  </div>
                )}
              </SpotlightCard>

              <SpotlightCard
                className="p-5 lg:col-span-5"
                accentColor="rgba(56, 189, 248, 0.15)"
                delay={0.12}
              >
                <div className="mb-3">
                  <h3 className="text-sm font-bold text-white">
                    Share by {(data.active_dim || "Dimension").replace(/_/g, " ")}
                  </h3>
                  <p className="text-xs text-zinc-400">Top 8 contributing segments</p>
                </div>
                {data.dimension_breakdown.length > 0 ? (
                  <EChartBox
                    height={310}
                    option={buildDonutOption(
                      data.dimension_breakdown,
                      data.active_metric || "Metric"
                    )}
                  />
                ) : (
                  <div className="flex h-[310px] items-center justify-center text-sm text-zinc-500">
                    No categorical dimension available.
                  </div>
                )}
              </SpotlightCard>
            </div>

            {/* Chart Row 2: Segment Map (Treemap/Bar toggle) + Correlation or Secondary Cut */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SpotlightCard className="p-5 lg:col-span-6" delay={0.14}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Segment Mix Map</h3>
                    <p className="text-xs text-zinc-400">
                      Proportional weight across {data.active_dim || "segments"}
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1">
                    {(["treemap", "bar"] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => setSegMode(mode)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                          segMode === mode
                            ? "bg-[#1DB954] text-black"
                            : "text-zinc-400 hover:text-zinc-200"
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
                        ? buildTreemapOption(data.dimension_breakdown)
                        : buildHorizontalBarOption(
                            data.dimension_breakdown,
                            data.active_metric || "Value",
                            "#1ED760"
                          )
                    }
                  />
                ) : (
                  <div className="flex h-[300px] items-center justify-center text-sm text-zinc-500">
                    Not enough segments to plot.
                  </div>
                )}
              </SpotlightCard>

              <SpotlightCard
                className="p-5 lg:col-span-6"
                accentColor="rgba(129, 140, 248, 0.16)"
                delay={0.18}
              >
                <div className="mb-3">
                  <h3 className="text-sm font-bold text-white">
                    {data.correlation
                      ? "Numeric Correlation Matrix"
                      : `Secondary Cut: ${(data.secondary_dim || "Channel").replace(/_/g, " ")}`}
                  </h3>
                  <p className="text-xs text-zinc-400">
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
                      data.correlation.points
                    )}
                  />
                ) : data.secondary_breakdown.length > 0 ? (
                  <EChartBox
                    height={300}
                    option={buildHorizontalBarOption(
                      data.secondary_breakdown,
                      data.active_metric || "Value",
                      "#818CF8"
                    )}
                  />
                ) : (
                  <div className="flex h-[300px] items-center justify-center text-sm text-zinc-500">
                    Add more numeric or categorical columns for cross-analysis.
                  </div>
                )}
              </SpotlightCard>
            </div>

            {/* Target vs Actual Attainment (when sales_orders + regional_targets exist) */}
            {data.attainment && (
              <SpotlightCard className="p-6" delay={0.2}>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                      <Target className="h-3.5 w-3.5" /> Target Attainment (
                      {data.attainment.period})
                    </div>
                    <h3 className="mt-1 text-lg font-extrabold text-white">
                      Regional Actual vs. Revenue Target
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Actual
                      </div>
                      <div className="font-mono text-sm font-bold text-white">
                        {formatNumber(data.attainment.total_actual, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Target
                      </div>
                      <div className="font-mono text-sm font-bold text-indigo-300">
                        {formatNumber(data.attainment.total_target, 2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Overall
                      </div>
                      <div
                        className={`font-mono text-sm font-bold ${
                          data.attainment.overall_pct >= 100
                            ? "text-[#1ED760]"
                            : "text-amber-300"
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
                      option={buildComparisonBarOption(data.attainment.regions)}
                    />
                  </div>
                  <div className="overflow-x-auto lg:col-span-5">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                          <th className="py-2.5 pr-3">Region</th>
                          <th className="py-2.5 pr-3 text-right">Actual</th>
                          <th className="py-2.5 pr-3 text-right">Target</th>
                          <th className="py-2.5 text-right">Attainment</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {data.attainment.regions.map((r) => {
                          const pct = r.attainment_pct ?? 0;
                          return (
                            <tr key={r.region_name} className="hover:bg-white/[0.03]">
                              <td className="py-2.5 pr-3 font-semibold text-zinc-100">
                                {r.region_name}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono text-zinc-200">
                                {formatNumber(r.net_revenue, 0)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono text-zinc-400">
                                {formatNumber(r.revenue_target, 0)}
                              </td>
                              <td className="py-2.5 text-right">
                                <span
                                  className={`inline-block rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                                    pct >= 100
                                      ? "bg-emerald-500/15 text-emerald-400"
                                      : pct >= 85
                                      ? "bg-amber-500/15 text-amber-300"
                                      : "bg-rose-500/15 text-rose-400"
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
                    <Pin className="h-4 w-4 text-violet-400" />
                    <h2 className="text-base font-bold text-white">
                      Pinned AI Copilot Insights
                    </h2>
                  </div>
                  <button
                    onClick={() => onNavigate("copilot")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Ask another question →
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {pins.map((pin) => (
                    <SpotlightCard
                      key={pin.id}
                      accentColor="rgba(139, 92, 246, 0.16)"
                      className="p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                            {pin.mode}
                          </span>
                          <h4 className="mt-2 text-sm font-bold text-white">{pin.label}</h4>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {pin.sql_used && (
                            <button
                              onClick={() =>
                                setExpandedSqlId((cur) =>
                                  cur === pin.id ? null : pin.id
                                )
                              }
                              className="rounded-lg bg-white/5 p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                              title="Toggle verified SQL"
                            >
                              <Code2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onDeletePin(pin.id)}
                            className="rounded-lg bg-white/5 p-1.5 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
                            title="Unpin insight"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">
                        {pin.answer_text}
                      </p>

                      {expandedSqlId === pin.id && pin.sql_used && (
                        <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-black/50 p-3 font-mono text-[11px] text-emerald-300">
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
                                pin.y_col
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
