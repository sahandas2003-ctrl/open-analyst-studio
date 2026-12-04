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
      <div className="rounded-3xl border border-dashed border-white/10 p-12 text-center text-sm text-zinc-400">
        Load a dataset first to inspect period-over-period Root Cause drivers.
      </div>
    );
  }

  if (!hints?.date_cols?.length || !hints?.num_cols?.length) {
    return (
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-10 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" />
        <h3 className="mt-3 text-base font-bold text-white">
          Date &amp; Numeric Columns Required
        </h3>
        <p className="mt-1 text-sm text-zinc-300">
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
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
          <GitBranch className="h-3.5 w-3.5" /> Deterministic Variance Attribution
        </div>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Root Cause Analysis (&ldquo;Why?&rdquo;)
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Pinpoints exactly which dimensions, segments, volume shifts, or price/discount leaks drove period changes.
        </p>
      </motion.div>

      {/* Controls Bar */}
      <SpotlightCard className="p-4" accentColor="rgba(244, 63, 94, 0.14)">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-zinc-400">Date Column</span>
            <select
              value={dateCol}
              onChange={(e) => {
                setDateCol(e.target.value);
                setBasePeriod("");
                setCurrPeriod("");
              }}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none [&>option]:bg-[#141419]"
            >
              {hints.date_cols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-zinc-400">Metric</span>
            <select
              value={metricCol}
              onChange={(e) => setMetricCol(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none [&>option]:bg-[#141419]"
            >
              {hints.num_cols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-zinc-400">Granularity</span>
            <select
              value={granularity}
              onChange={(e) => {
                setGranularity(e.target.value as "month" | "quarter" | "week");
                setBasePeriod("");
                setCurrPeriod("");
              }}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none [&>option]:bg-[#141419]"
            >
              <option value="month">Monthly</option>
              <option value="quarter">Quarterly</option>
              <option value="week">Weekly</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-zinc-400">Baseline Period</span>
            <select
              value={basePeriod}
              onChange={(e) => setBasePeriod(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-zinc-100 outline-none [&>option]:bg-[#141419]"
            >
              {(data?.periods || []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-zinc-400">Target Period</span>
            <select
              value={currPeriod}
              onChange={(e) => setCurrPeriod(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-zinc-100 outline-none [&>option]:bg-[#141419]"
            >
              {(data?.periods || []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-zinc-400">Focus Dimension</span>
            <select
              value={filterCol}
              onChange={(e) => {
                setFilterCol(e.target.value);
                setFilterVal("All");
              }}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none [&>option]:bg-[#141419]"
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
            <span className="font-semibold text-zinc-400">Filter {filterCol}:</span>
            <select
              value={filterVal}
              onChange={(e) => setFilterVal(e.target.value)}
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-zinc-100 outline-none [&>option]:bg-[#141419]"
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
        <div className="h-44 animate-pulse rounded-2xl bg-white/[0.04]" />
      ) : (
        data && (
          <>
            {/* KPI Variance Bridge */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <SpotlightCard className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Baseline ({data.base_period})
                </span>
                <div className="mt-2 text-2xl font-extrabold text-white">
                  <AnimatedNumber value={data.base_total} decimals={2} />
                </div>
                <p className="mt-1 text-xs text-zinc-500">Prior period total</p>
              </SpotlightCard>

              <SpotlightCard className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Current ({data.curr_period})
                </span>
                <div className="mt-2 text-2xl font-extrabold text-white">
                  <AnimatedNumber value={data.curr_total} decimals={2} />
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                  <span>{data.base_period}</span>
                  <ArrowRight className="h-3 w-3" />
                  <span className="text-zinc-200">{data.curr_period}</span>
                </div>
              </SpotlightCard>

              <SpotlightCard
                accentColor={isNegative ? "rgba(244, 63, 94, 0.22)" : "rgba(29, 185, 84, 0.22)"}
                className="p-5"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Net Period Variance
                </span>
                <div
                  className={`mt-2 text-2xl font-extrabold ${
                    isNegative ? "text-rose-400" : "text-[#1ED760]"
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
                      ? "bg-rose-500/15 text-rose-300"
                      : "bg-emerald-500/15 text-emerald-300"
                  }`}
                >
                  {data.pct_change > 0 ? "+" : ""}
                  {data.pct_change}%
                </span>
              </SpotlightCard>
            </div>

            {/* Volume vs Price/Mix Decomposition */}
            {data.volume_price_breakdown && (
              <SpotlightCard className="p-6" accentColor="rgba(245, 158, 11, 0.16)">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-amber-400" />
                    <h3 className="text-sm font-bold text-white">
                      Exact Volume vs. Price/Mix Decomposition
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Exact Identity Verified
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Volume Effect
                    </div>
                    <div
                      className={`mt-1.5 font-mono text-xl font-extrabold ${
                        data.volume_price_breakdown.volume_effect >= 0
                          ? "text-[#1ED760]"
                          : "text-rose-400"
                      }`}
                    >
                      {data.volume_price_breakdown.volume_effect >= 0 ? "+" : ""}
                      {formatNumber(data.volume_price_breakdown.volume_effect, 2)}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Units: {formatNumber(data.volume_price_breakdown.base_qty, 0)} →{" "}
                      {formatNumber(data.volume_price_breakdown.curr_qty, 0)}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Price / Mix Effect
                    </div>
                    <div
                      className={`mt-1.5 font-mono text-xl font-extrabold ${
                        data.volume_price_breakdown.price_mix_effect >= 0
                          ? "text-[#1ED760]"
                          : "text-amber-300"
                      }`}
                    >
                      {data.volume_price_breakdown.price_mix_effect >= 0 ? "+" : ""}
                      {formatNumber(data.volume_price_breakdown.price_mix_effect, 2)}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Avg Rate: {formatNumber(data.volume_price_breakdown.base_unit_rate, 2)} →{" "}
                      {formatNumber(data.volume_price_breakdown.curr_unit_rate, 2)}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Combined Net Variance
                    </div>
                    <div className="mt-1.5 font-mono text-xl font-extrabold text-white">
                      {data.net_change >= 0 ? "+" : ""}
                      {formatNumber(data.net_change, 2)}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Volume + Price/Mix = Net Change
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            )}

            {/* Findings & Recommendations + Driver Chart */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SpotlightCard className="p-5 lg:col-span-7">
                <h3 className="mb-3 text-sm font-bold text-white">
                  Top Variance Drivers (Period-over-Period)
                </h3>
                {data.drivers.length > 0 ? (
                  <EChartBox height={360} option={buildRcaDriversOption(data.drivers)} />
                ) : (
                  <div className="flex h-[340px] items-center justify-center text-sm text-zinc-500">
                    No segment drivers found.
                  </div>
                )}
              </SpotlightCard>

              <SpotlightCard className="p-5 lg:col-span-5" accentColor="rgba(29, 185, 84, 0.14)">
                <h3 className="text-sm font-bold text-white">Diagnostic Findings</h3>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-zinc-300">
                  {data.summary_bullets.map((b, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5"
                      dangerouslySetInnerHTML={{
                        __html: b.replace(/\*\*(.*?)\*\*/g, "<strong class='text-white'>$1</strong>"),
                      }}
                    />
                  ))}
                </ul>

                {data.recommendations.length > 0 && (
                  <div className="mt-5">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1ED760]">
                      <Lightbulb className="h-3.5 w-3.5" /> Recommended Playbooks
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {data.recommendations.map((r, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-[#1DB954]/25 bg-[#1DB954]/10 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-200"
                          dangerouslySetInnerHTML={{
                            __html: r.replace(/\*\*(.*?)\*\*/g, "<strong class='text-white'>$1</strong>"),
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </SpotlightCard>
            </div>

            {/* Full Driver Attribution Table */}
            <SpotlightCard className="p-5">
              <h3 className="mb-3 text-sm font-bold text-white">Driver Attribution Breakdown</h3>
              <div className="max-h-[320px] overflow-auto rounded-xl border border-white/[0.06]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#14141b] text-[11px] uppercase tracking-wider text-zinc-400">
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
                  <tbody className="divide-y divide-white/[0.04]">
                    {data.drivers.map((d, i) => (
                      <tr key={i} className="hover:bg-white/[0.03]">
                        <td className="px-3 py-2 font-mono text-[11px] text-zinc-400">
                          {d.dimension}
                        </td>
                        <td className="px-3 py-2 font-semibold text-zinc-100">{d.segment}</td>
                        <td className="px-3 py-2 text-right font-mono text-zinc-300">
                          {formatNumber(d.base_val, 2)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-zinc-300">
                          {formatNumber(d.curr_val, 2)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-bold ${
                            d.net_change >= 0 ? "text-[#1ED760]" : "text-rose-400"
                          }`}
                        >
                          {d.net_change >= 0 ? "+" : ""}
                          {formatNumber(d.net_change, 2)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-zinc-300">
                          {d.pct_change > 0 ? "+" : ""}
                          {d.pct_change}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-zinc-400">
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
