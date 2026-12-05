import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Lightbulb,
  Scale,
} from "lucide-react";
import { api, formatNumber } from "../lib/api";
import { buildRcaDriversOption } from "../lib/charts";
import { useTheme } from "../lib/theme";
import type { RCAResponse, TableMeta } from "../types/api";
import { AnimatedNumber } from "../components/AnimatedNumber";
import { EChartBox } from "../components/EChartBox";
import { SpotlightCard } from "../components/SpotlightCard";

interface RcaViewProps {
  tables: TableMeta[];
  activeTable: string;
  onError: (msg: string) => void;
}

export function RcaView({ tables, activeTable, onError }: RcaViewProps) {
  const { isDark } = useTheme();
  const meta = tables.find((t) => t.table_name === activeTable) || tables[0];
  const hints = meta?.column_hints;

  const [dateCol, setDateCol] = useState("");
  const [metricCol, setMetricCol] = useState("");
  const [granularity, setGranularity] = useState<"month" | "quarter" | "week">("month");
  const [filterCol, setFilterCol] = useState("All");
  const [filterVal, setFilterVal] = useState("All");
  const [basePeriod, setBasePeriod] = useState<string>("");
  const [currPeriod, setCurrPeriod] = useState<string>("");
  const [data, setData] = useState<RCAResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!meta) return;
    setDateCol(meta.column_hints.default_date || "");
    setMetricCol(meta.column_hints.default_metric || "");
    setFilterCol("All");
    setFilterVal("All");
    setBasePeriod("");
    setCurrPeriod("");
  }, [meta?.table_name]);

  useEffect(() => {
    if (!meta || !dateCol || !metricCol) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .runRca({
        table_name: meta.table_name,
        date_col: dateCol,
        metric_col: metricCol,
        granularity,
        base_period: basePeriod || undefined,
        curr_period: currPeriod || undefined,
        filter_col: filterCol,
        filter_val: filterVal,
      })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setBasePeriod(res.base_period);
          setCurrPeriod(res.curr_period);
        }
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
  }, [meta?.table_name, dateCol, metricCol, granularity, filterCol, filterVal, basePeriod, currPeriod]);

  if (!meta) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
        Load a dataset first to inspect period-over-period Root Cause drivers.
      </div>
    );
  }

  if (!hints?.date_cols?.length || !hints?.num_cols?.length) {
    return (
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-10 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" />
        <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
          Date &amp; Numeric Columns Required
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Table <span className="font-mono">{meta.table_name}</span> does not have both a Date and
          Numeric column. Switch to <span className="font-mono">sales_orders</span> or upload a
          time-stamped dataset.
        </p>
      </div>
    );
  }

  const isNegative = (data?.net_change ?? 0) < 0;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-300">
          <GitBranch className="h-3.5 w-3.5" /> Deterministic Variance Attribution
        </div>
        <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Root Cause Analysis (&ldquo;Why?&rdquo;)
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Pinpoints exactly which dimensions, segments, volume shifts, or price/discount leaks
          drove period changes.
        </p>
      </motion.div>

      <SpotlightCard className="p-4" accentColor="rgba(244, 63, 94, 0.12)">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Date Column</span>
            <select
              value={dateCol}
              onChange={(e) => {
                setDateCol(e.target.value);
                setBasePeriod("");
                setCurrPeriod("");
              }}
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
            <span className="font-semibold text-slate-500 dark:text-slate-400">Granularity</span>
            <select
              value={granularity}
              onChange={(e) => {
                setGranularity(e.target.value as "month" | "quarter" | "week");
                setBasePeriod("");
                setCurrPeriod("");
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              <option value="month">Monthly</option>
              <option value="quarter">Quarterly</option>
              <option value="week">Weekly</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              Baseline Period
            </span>
            <select
              value={basePeriod}
              onChange={(e) => setBasePeriod(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              {(data?.periods || []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Target Period</span>
            <select
              value={currPeriod}
              onChange={(e) => setCurrPeriod(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              {(data?.periods || []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              Focus Dimension
            </span>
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
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.04]" />
      ) : (
        data && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <SpotlightCard className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Baseline ({data.base_period})
                </span>
                <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={data.base_total} decimals={2} />
                </div>
                <p className="mt-1 text-xs text-slate-500">Prior period total</p>
              </SpotlightCard>

              <SpotlightCard className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Current ({data.curr_period})
                </span>
                <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={data.curr_total} decimals={2} />
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span>{data.base_period}</span>
                  <ArrowRight className="h-3 w-3" />
                  <span className="text-slate-800 dark:text-slate-200">{data.curr_period}</span>
                </div>
              </SpotlightCard>

              <SpotlightCard
                accentColor={
                  isNegative ? "rgba(244, 63, 94, 0.16)" : "rgba(16, 185, 129, 0.16)"
                }
                className="p-5"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Net Period Variance
                </span>
                <div
                  className={`mt-2 font-display text-2xl font-bold ${
                    isNegative
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  <AnimatedNumber
                    value={data.net_change}
                    decimals={2}
                    prefix={data.net_change >= 0 ? "+" : ""}
                  />
                </div>
                <span
                  className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                    isNegative
                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {data.pct_change > 0 ? "+" : ""}
                  {data.pct_change}%
                </span>
              </SpotlightCard>
            </div>

            {data.volume_price_breakdown && (
              <SpotlightCard className="p-6" accentColor="rgba(245, 158, 11, 0.14)">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-amber-500" />
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Exact Volume vs. Price/Mix Decomposition
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Exact Identity Verified
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Volume Effect
                    </div>
                    <div
                      className={`mt-1.5 font-mono text-xl font-extrabold ${
                        data.volume_price_breakdown.volume_effect >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {data.volume_price_breakdown.volume_effect >= 0 ? "+" : ""}
                      {formatNumber(data.volume_price_breakdown.volume_effect, 2)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Units: {formatNumber(data.volume_price_breakdown.base_qty, 0)} →{" "}
                      {formatNumber(data.volume_price_breakdown.curr_qty, 0)}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Price / Mix Effect
                    </div>
                    <div
                      className={`mt-1.5 font-mono text-xl font-extrabold ${
                        data.volume_price_breakdown.price_mix_effect >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-300"
                      }`}
                    >
                      {data.volume_price_breakdown.price_mix_effect >= 0 ? "+" : ""}
                      {formatNumber(data.volume_price_breakdown.price_mix_effect, 2)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Avg Rate: {formatNumber(data.volume_price_breakdown.base_unit_rate, 2)} →{" "}
                      {formatNumber(data.volume_price_breakdown.curr_unit_rate, 2)}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Combined Net Variance
                    </div>
                    <div className="mt-1.5 font-mono text-xl font-extrabold text-slate-900 dark:text-white">
                      {data.net_change >= 0 ? "+" : ""}
                      {formatNumber(data.net_change, 2)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Volume + Price/Mix = Net Change
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SpotlightCard className="p-5 lg:col-span-7">
                <h3 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                  Top Variance Drivers (Period-over-Period)
                </h3>
                {data.drivers.length > 0 ? (
                  <EChartBox
                    height={360}
                    option={buildRcaDriversOption(data.drivers, isDark)}
                  />
                ) : (
                  <div className="flex h-[340px] items-center justify-center text-sm text-slate-500">
                    No segment drivers found.
                  </div>
                )}
              </SpotlightCard>

              <SpotlightCard className="p-5 lg:col-span-5">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Diagnostic Findings
                </h3>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {data.summary_bullets.map((b, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.03]"
                      dangerouslySetInnerHTML={{
                        __html: b.replace(
                          /\*\*(.*?)\*\*/g,
                          "<strong class='text-slate-950 dark:text-white'>$1</strong>"
                        ),
                      }}
                    />
                  ))}
                </ul>

                {data.recommendations.length > 0 && (
                  <div className="mt-5">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                      <Lightbulb className="h-3.5 w-3.5" /> Recommended Playbooks
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {data.recommendations.map((r, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-blue-500/20 bg-blue-500/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-slate-200"
                          dangerouslySetInnerHTML={{
                            __html: r.replace(
                              /\*\*(.*?)\*\*/g,
                              "<strong class='text-slate-950 dark:text-white'>$1</strong>"
                            ),
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </SpotlightCard>
            </div>

            <SpotlightCard className="p-5">
              <h3 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                Driver Attribution Breakdown
              </h3>
              <div className="max-h-[320px] overflow-auto rounded-xl border border-slate-200/80 dark:border-white/[0.06]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] uppercase tracking-wider text-slate-600 dark:bg-[#141824] dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5">Dimension</th>
                      <th className="px-3 py-2.5">Segment</th>
                      <th className="px-3 py-2.5 text-right">{data.base_period}</th>
                      <th className="px-3 py-2.5 text-right">{data.curr_period}</th>
                      <th className="px-3 py-2.5 text-right">Net Change</th>
                      <th className="px-3 py-2.5 text-right">Change %</th>
                      <th className="px-3 py-2.5 text-right">Impact Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.04]">
                    {data.drivers.map((d, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {d.dimension}
                        </td>
                        <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                          {d.segment}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700 dark:text-slate-300">
                          {formatNumber(d.base_val, 2)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700 dark:text-slate-300">
                          {formatNumber(d.curr_val, 2)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-bold ${
                            d.net_change >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {d.net_change >= 0 ? "+" : ""}
                          {formatNumber(d.net_change, 2)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700 dark:text-slate-300">
                          {d.pct_change > 0 ? "+" : ""}
                          {d.pct_change}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-500 dark:text-slate-400">
                          {d.impact_share_pct}%
                        </td>
                      </tr>
                    ))}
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
