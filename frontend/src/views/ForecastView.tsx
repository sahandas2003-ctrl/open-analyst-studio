import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  RotateCcw,
  Sliders,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { api, formatNumber } from "../lib/api";
import { buildForecastChartOption } from "../lib/charts";
import { useTheme } from "../lib/theme";
import type { ForecastPoint, ForecastResponse, TableMeta } from "../types/api";
import { AnimatedNumber } from "../components/AnimatedNumber";
import { EChartBox } from "../components/EChartBox";
import { SpotlightCard } from "../components/SpotlightCard";

interface ForecastViewProps {
  tables: TableMeta[];
  activeTable: string;
  onError: (msg: string) => void;
}

export function ForecastView({ tables, activeTable, onError }: ForecastViewProps) {
  const { isDark } = useTheme();
  const meta = tables.find((t) => t.table_name === activeTable) || tables[0];
  const hints = meta?.column_hints;

  const [dateCol, setDateCol] = useState("");
  const [metricCol, setMetricCol] = useState("");
  const [frequency, setFrequency] = useState<"M" | "W">("M");
  const [horizon, setHorizon] = useState(3);
  const [filterCol, setFilterCol] = useState("All");
  const [filterVal, setFilterVal] = useState("All");

  // What-if sliders
  const [priceRec, setPriceRec] = useState(0);
  const [volRec, setVolRec] = useState(0);
  const [discRed, setDiscRed] = useState(0);

  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!meta) return;
    setDateCol(meta.column_hints.default_date || "");
    setMetricCol(meta.column_hints.default_metric || "");
    setFilterCol("All");
    setFilterVal("All");
  }, [meta?.table_name]);

  useEffect(() => {
    if (!meta || !dateCol || !metricCol) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .runForecast({
        table_name: meta.table_name,
        date_col: dateCol,
        metric_col: metricCol,
        horizon,
        frequency,
        filter_col: filterCol,
        filter_val: filterVal,
        price_recovery: 0,
        volume_recovery: 0,
        discount_reduction: 0,
      })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          onError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [meta?.table_name, dateCol, metricCol, horizon, frequency, filterCol, filterVal]);

  // Real-time 60fps What-If scenario curve scaling
  const scenario = useMemo(() => {
    if (!data) return null;
    const factor =
      (1 + priceRec / 100) * (1 + volRec / 100) * (1 - (discRed / 100) * 0.5);
    const adjusted: ForecastPoint[] = data.forecast.map((pt) => ({
      period: pt.period,
      forecast: Math.round(pt.forecast * factor * 100) / 100,
      lower_95: Math.round(pt.lower_95 * factor * 100) / 100,
      upper_95: Math.round(pt.upper_95 * factor * 100) / 100,
    }));
    const adjAvg =
      adjusted.length > 0
        ? adjusted.reduce((acc, p) => acc + p.forecast, 0) / adjusted.length
        : 0;
    const liftPct = data.base_avg ? ((adjAvg - data.base_avg) / data.base_avg) * 100 : 0;
    const hasAdj = priceRec !== 0 || volRec !== 0 || discRed !== 0;

    return { factor, adjusted, adjAvg, liftPct, hasAdj };
  }, [data, priceRec, volRec, discRed]);

  if (!meta) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
        Load a time-series dataset first to generate Holt-Winters forecasts.
      </div>
    );
  }

  if (!hints?.date_cols?.length || !hints?.num_cols?.length) {
    return (
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-10 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-500 dark:text-amber-400" />
        <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
          Date &amp; Numeric Columns Required
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Table <span className="font-mono">{meta.table_name}</span> needs a Date column and Numeric metric.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/20 bg-blue-600/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:border-sky-400/25 dark:bg-sky-500/10 dark:text-sky-300">
          <TrendingUp className="h-3.5 w-3.5" /> Holt-Winters ETS + What-If Studio
        </div>
        <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Forecasting Lab
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Statistical time-series projections with 95% confidence bounds and real-time recovery mixer sliders.
        </p>
      </motion.div>

      {/* Controls */}
      <SpotlightCard className="p-4" accentColor="rgba(56, 189, 248, 0.14)">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Date Column</span>
            <select
              value={dateCol}
              onChange={(e) => setDateCol(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              {hints.date_cols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Metric</span>
            <select
              value={metricCol}
              onChange={(e) => setMetricCol(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              {hints.num_cols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Frequency</span>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as "M" | "W")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              <option value="M">Monthly</option>
              <option value="W">Weekly</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Segment Filter</span>
            <select
              value={filterCol}
              onChange={(e) => {
                setFilterCol(e.target.value);
                setFilterVal("All");
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              <option value="All">All Segments</option>
              {hints.dim_cols.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Horizon</span>
              <span className="font-mono font-bold text-blue-700 dark:text-sky-300">
                {horizon} periods
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={12}
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>
        </div>

        {filterCol !== "All" && (data?.filter_options?.length ?? 0) > 0 && (
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              Filter {filterCol}:
            </span>
            <select
              value={filterVal}
              onChange={(e) => setFilterVal(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              <option value="All">All</option>
              {data?.filter_options.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        )}
      </SpotlightCard>

      {loading && !data ? (
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.04]" />
      ) : (
        data &&
        scenario && (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <SpotlightCard className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Baseline Forecast Avg
                </span>
                <div className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
                  <AnimatedNumber value={data.base_avg} decimals={2} />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {data.expected_change_pct >= 0 ? "+" : ""}
                  {data.expected_change_pct}% vs recent avg
                </p>
              </SpotlightCard>

              <SpotlightCard className="p-5" accentColor="rgba(16, 185, 129, 0.2)">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Scenario Adjusted Avg
                </span>
                <div className="mt-2 font-mono text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  <AnimatedNumber value={scenario.adjAvg} decimals={2} />
                </div>
                <p className="mt-1 font-mono text-xs text-emerald-700 dark:text-emerald-300">
                  {scenario.liftPct >= 0 ? "+" : ""}
                  {scenario.liftPct.toFixed(1)}% scenario lift
                </p>
              </SpotlightCard>

              <SpotlightCard className="p-5" accentColor="rgba(56, 189, 248, 0.16)">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Combined Lever Factor
                </span>
                <div className="mt-2 font-mono text-2xl font-extrabold text-blue-700 dark:text-sky-300">
                  {scenario.factor.toFixed(2)}x
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Multiplicative impact
                </p>
              </SpotlightCard>

              <SpotlightCard className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Statistical Engine
                </span>
                <div
                  className="mt-2 truncate text-sm font-bold text-slate-900 dark:text-white"
                  title={data.model_used}
                >
                  {data.model_used}
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  95% prediction interval
                </p>
              </SpotlightCard>
            </div>

            {/* Narrative banner */}
            <div
              className="rounded-2xl border border-blue-600/20 bg-blue-600/[0.06] px-5 py-3.5 text-xs leading-relaxed text-slate-700 dark:border-sky-500/25 dark:bg-sky-500/[0.08] dark:text-slate-200"
              dangerouslySetInnerHTML={{
                __html: data.narrative.replace(
                  /\*\*(.*?)\*\*/g,
                  "<strong class='text-slate-900 dark:text-white'>$1</strong>"
                ),
              }}
            />

            {/* Main Forecast Chart + What-If Equalizer Console */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SpotlightCard className="p-5 lg:col-span-8">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Actual vs. Forecast &amp; What-If Trajectory
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Dotted envelopes represent 95% statistical confidence bounds
                    </p>
                  </div>
                </div>
                <EChartBox
                  height={350}
                  option={buildForecastChartOption(
                    data.history,
                    data.forecast,
                    scenario.adjusted,
                    scenario.hasAdj,
                    isDark
                  )}
                />
              </SpotlightCard>

              {/* What-If Mixer Console */}
              <SpotlightCard
                className="flex flex-col justify-between p-5 lg:col-span-4"
                accentColor="rgba(37, 99, 235, 0.16)"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        What-If Studio Mixer
                      </h3>
                    </div>
                    <button
                      onClick={() => {
                        setPriceRec(0);
                        setVolRec(0);
                        setDiscRed(0);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Simulate recovery levers on future revenue
                  </p>

                  <div className="mt-5 space-y-5">
                    <div>
                      <div className="mb-2 flex justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Price Realization
                        </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {priceRec >= 0 ? "+" : ""}
                          {priceRec}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-20}
                        max={50}
                        value={priceRec}
                        onChange={(e) => setPriceRec(Number(e.target.value))}
                        className="studio-slider w-full"
                      />
                    </div>

                    <div>
                      <div className="mb-2 flex justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Volume Recovery
                        </span>
                        <span className="font-mono font-bold text-blue-600 dark:text-sky-300">
                          {volRec >= 0 ? "+" : ""}
                          {volRec}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-20}
                        max={50}
                        value={volRec}
                        onChange={(e) => setVolRec(Number(e.target.value))}
                        className="studio-slider w-full"
                      />
                    </div>

                    <div>
                      <div className="mb-2 flex justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Discount Reduction
                        </span>
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-300">
                          {discRed >= 0 ? "+" : ""}
                          {discRed}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-20}
                        max={50}
                        value={discRed}
                        onChange={(e) => setDiscRed(Number(e.target.value))}
                        className="studio-slider w-full"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 space-y-2 border-t border-slate-200 pt-4 dark:border-white/10">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Quick Presets
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setPriceRec(4);
                        setVolRec(6);
                        setDiscRed(5);
                      }}
                      className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      Steady Recovery
                    </button>
                    <button
                      onClick={() => {
                        setPriceRec(10);
                        setVolRec(15);
                        setDiscRed(12);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-blue-600/25 bg-blue-600/10 px-3 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-600/20 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
                    >
                      <Sparkles className="h-3 w-3" /> Aggressive Turnaround
                    </button>
                  </div>
                </div>
              </SpotlightCard>
            </div>

            {/* Forecast Schedule Table */}
            <SpotlightCard className="p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Projected Period Schedule
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/[0.06]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-[#141722] dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5">Period</th>
                      <th className="px-3 py-2.5 text-right">Baseline Forecast</th>
                      <th className="px-3 py-2.5 text-right">Scenario Adjusted</th>
                      <th className="px-3 py-2.5 text-right">Lower 95%</th>
                      <th className="px-3 py-2.5 text-right">Upper 95%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                    {data.forecast.map((pt, i) => {
                      const adj = scenario.adjusted[i];
                      return (
                        <tr
                          key={pt.period}
                          className="hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-200">
                            {pt.period.slice(0, 10)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-600 dark:text-slate-300">
                            {formatNumber(pt.forecast, 2)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {formatNumber(adj?.forecast ?? pt.forecast, 2)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-500 dark:text-slate-400">
                            {formatNumber(adj?.lower_95 ?? pt.lower_95, 2)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-500 dark:text-slate-400">
                            {formatNumber(adj?.upper_95 ?? pt.upper_95, 2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SpotlightCard>
          </>
        )
      )}
    </div>
  );
}
