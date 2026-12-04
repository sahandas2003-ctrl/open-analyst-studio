import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  GitFork,
  Layers,
  Sparkles,
} from "lucide-react";
import { api, isDemoRuntime } from "../lib/api";
import type { StarTableSummary, TableMeta } from "../types/api";
import { SpotlightCard } from "../components/SpotlightCard";

interface ExportViewProps {
  tables: TableMeta[];
  activeTable: string;
  onToast: (
    title: string,
    description?: string,
    variant?: "success" | "error" | "info" | "warning"
  ) => void;
}

export function ExportView({ tables, activeTable, onToast }: ExportViewProps) {
  const [selectedTable, setSelectedTable] = useState(activeTable || tables[0]?.table_name || "");
  const [dateCol, setDateCol] = useState<string>("None");
  const [fileFormat, setFileFormat] = useState<"parquet" | "csv">("parquet");
  const [building, setBuilding] = useState(false);
  const [starResult, setStarResult] = useState<{
    output_dir: string;
    file_format: string;
    star_tables: StarTableSummary[];
  } | null>(null);

  useEffect(() => {
    const target = activeTable || tables[0]?.table_name || "";
    setSelectedTable(target);
  }, [activeTable, tables]);

  const meta = tables.find((t) => t.table_name === selectedTable) || tables[0];

  useEffect(() => {
    if (!meta) return;
    setDateCol(meta.column_hints.default_date || "None");
    setStarResult(null);
  }, [meta?.table_name]);

  const handleBuildStarSchema = async () => {
    if (!meta) return;
    setBuilding(true);
    try {
      const res = await api.previewPowerBi({
        table_name: meta.table_name,
        date_col: dateCol === "None" ? null : dateCol,
        file_format: fileFormat,
      });
      setStarResult({
        output_dir: res.output_dir,
        file_format: res.file_format,
        star_tables: res.star_tables,
      });
      onToast(
        "Power BI Star Schema Ready",
        `Generated ${res.star_tables.length} normalized tables (${res.file_format.toUpperCase()})`,
        "success"
      );
    } catch (err) {
      onToast("Star schema failed", (err as Error).message, "error");
    } finally {
      setBuilding(false);
    }
  };

  if (tables.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-white/10 p-12 text-center text-sm text-zinc-400">
        Load a dataset first to generate Executive Excel workbooks and Power BI Star Schemas.
      </div>
    );
  }

  const factTable = starResult?.star_tables.find((t) => t.role === "fact");
  const dimTables = starResult?.star_tables.filter((t) => t.role === "dimension") || [];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
          <Download className="h-3.5 w-3.5" /> Executive Reporting &amp; BI Delivery
        </div>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Export Studio
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Export clean styled multi-sheet Excel workbooks or normalize flat tables into Power BI Star Schemas.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Card 1: Multi-sheet Excel */}
        <SpotlightCard
          className="flex flex-col justify-between p-6 lg:col-span-5"
          accentColor="rgba(29, 185, 84, 0.16)"
        >
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1DB954]/15 text-[#1ED760]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-white">
              Executive Clean Excel Workbook
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Bundles all {tables.length} warehouse table(s) into a formatted{" "}
              <span className="font-mono text-zinc-200">.xlsx</span> workbook with styled headers,
              auto-fitted column widths, and an Executive Summary sheet.
            </p>

            <div className="mt-5 space-y-2">
              {tables.map((t) => (
                <div
                  key={t.table_name}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-zinc-200">{t.table_name}</span>
                  <span className="font-mono text-zinc-400">
                    {t.row_count.toLocaleString()} rows
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const fname = api.downloadWorkbook();
              onToast("Downloading Clean Report", fname, "success");
            }}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1DB954] px-5 py-3 text-sm font-bold text-black shadow-glow transition hover:scale-[1.01] hover:bg-[#1ED760]"
          >
            <Download className="h-4 w-4" />
            {isDemoRuntime()
              ? "Download Clean Tables (.zip)"
              : "Download Excel Workbook (.xlsx)"}
          </button>
        </SpotlightCard>

        {/* Card 2: Power BI Star Schema Builder */}
        <SpotlightCard
          className="p-6 lg:col-span-7"
          accentColor="rgba(245, 158, 11, 0.18)"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
              <GitFork className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Power BI Ready Star Schema
              </h2>
              <p className="text-xs text-zinc-400">
                Normalized <span className="font-mono">fact_analytics</span> +{" "}
                <span className="font-mono">dim_date</span> +{" "}
                <span className="font-mono">dim_*</span> dimension tables
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-zinc-400">Primary Fact Table</span>
              <select
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none [&>option]:bg-[#141419]"
              >
                {tables.map((t) => (
                  <option key={t.table_name} value={t.table_name}>
                    {t.table_name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-semibold text-zinc-400">Date Dimension</span>
              <select
                value={dateCol}
                onChange={(e) => setDateCol(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none [&>option]:bg-[#141419]"
              >
                <option value="None">None</option>
                {(meta?.column_hints.date_cols || []).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1 text-xs">
              <span className="font-semibold text-zinc-400">Export Format</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1">
                {(["parquet", "csv"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFileFormat(fmt)}
                    className={`rounded-lg py-1.5 text-xs font-bold uppercase transition ${
                      fileFormat === fmt
                        ? "bg-amber-400 text-black"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={handleBuildStarSchema}
              disabled={building}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-amber-400 px-5 py-3 text-sm font-bold text-black transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Sparkles className={`h-4 w-4 ${building ? "animate-spin" : ""}`} />
              {building ? "Generating Star Schema..." : "Build & Save Star Schema"}
            </button>

            {starResult && meta && (
              <button
                type="button"
                onClick={() => {
                  const fname = api.downloadPowerBiZip(
                    meta.table_name,
                    dateCol === "None" ? null : dateCol,
                    starResult.file_format as "parquet" | "csv"
                  );
                  onToast("Downloading Star Schema", fname, "success");
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#1DB954]/40 bg-[#1DB954]/15 px-5 py-3 text-sm font-bold text-[#1ED760] transition hover:bg-[#1DB954] hover:text-black"
              >
                <Download className="h-4 w-4" />
                Download ZIP
              </button>
            )}
          </div>

          {starResult && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1ED760]" />
              <span className="truncate">
                Saved locally for Power BI Desktop refresh:{" "}
                <code className="font-mono text-white">{starResult.output_dir}</code>
              </span>
            </div>
          )}
        </SpotlightCard>
      </div>

      {/* Visual Star Schema Architecture Diagram */}
      {starResult && factTable && (
        <SpotlightCard className="p-6" accentColor="rgba(245, 158, 11, 0.14)">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">
                Generated Star Schema Topology ({starResult.star_tables.length} tables)
              </h3>
              <p className="text-xs text-zinc-400">
                1-to-Many relationships ready for Power BI Model View auto-detection
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Dimension Nodes */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              {dimTables.map((dim, idx) => (
                <motion.div
                  key={dim.name}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="rounded-2xl border border-sky-500/25 bg-sky-500/[0.06] p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-sky-300" />
                      <span className="font-mono text-xs font-bold text-white">
                        {dim.name}
                      </span>
                    </div>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                      1 → *
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-400">
                    {dim.rows.toLocaleString()} dimension rows
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {dim.columns.slice(0, 4).map((c) => (
                      <span
                        key={c}
                        className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Central Fact Table */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-500/15 to-emerald-500/10 p-6 shadow-2xl lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Database className="h-5 w-5 text-amber-300" />
                  <span className="font-mono text-base font-extrabold text-white">
                    {factTable.name}
                  </span>
                </div>
                <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase text-black">
                  Fact Table
                </span>
              </div>
              <p className="mt-2 text-xs text-zinc-300">
                {factTable.rows.toLocaleString()} transactional records · {factTable.columns.length}{" "}
                columns
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {factTable.columns.map((c) => (
                  <span
                    key={c}
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] ${
                      c.endsWith("_key")
                        ? "border border-sky-400/30 bg-sky-500/10 text-sky-300"
                        : "bg-black/40 text-zinc-200"
                    }`}
                  >
                    {c}
                  </span>
                ))}
              </div>
            </motion.div>
          </div>
        </SpotlightCard>
      )}
    </div>
  );
}
