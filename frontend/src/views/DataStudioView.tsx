import { useEffect, useRef, useState, type DragEvent } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FolderUp,
  Plus,
  Save,
  Server,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { api } from "../lib/api";
import type { HealthResponse, TableMeta } from "../types/api";
import { SpotlightCard } from "../components/SpotlightCard";

interface DataStudioViewProps {
  tables: TableMeta[];
  activeTable: string;
  health: HealthResponse | null;
  onSelectTable: (name: string) => void;
  onRefreshWorkspace: () => Promise<void>;
  onToast: (
    title: string,
    description?: string,
    variant?: "success" | "error" | "info" | "warning"
  ) => void;
}

export function DataStudioView({
  tables,
  activeTable,
  health,
  onSelectTable,
  onRefreshWorkspace,
  onToast,
}: DataStudioViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [previewCols, setPreviewCols] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Array<Record<string, unknown>>>([]);
  const [inspectMeta, setInspectMeta] = useState<TableMeta | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"preview" | "profile" | "audit">(
    "preview"
  );

  const [mssqlOpen, setMssqlOpen] = useState(false);
  const [driver, setDriver] = useState(health?.mssql?.default_driver || "SQL Server");
  const [server, setServer] = useState(health?.mssql?.default_server || "localhost");
  const [database, setDatabase] = useState(health?.mssql?.default_database || "");
  const [trusted, setTrusted] = useState(health?.mssql?.default_trusted ?? true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rowLimit, setRowLimit] = useState(50000);
  const [mssqlTables, setMssqlTables] = useState<
    Array<{ schema: string; table: string; type: string; full_name: string }>
  >([]);
  const [selectedMssql, setSelectedMssql] = useState<string[]>([]);
  const [mssqlBusy, setMssqlBusy] = useState(false);

  const [kpiEntries, setKpiEntries] = useState<Array<{ name: string; expr: string }>>([]);
  const [savingKpis, setSavingKpis] = useState(false);

  useEffect(() => {
    api
      .getSemantic()
      .then((res) => {
        const entries = Object.entries(res.kpis || {}).map(([name, expr]) => ({
          name,
          expr,
        }));
        setKpiEntries(entries);
      })
      .catch(() => {});
  }, [tables.length]);

  useEffect(() => {
    const target = activeTable || tables[0]?.table_name;
    if (!target) {
      setInspectMeta(null);
      setPreviewRows([]);
      setPreviewCols([]);
      return;
    }
    api
      .tablePreview(target, 50)
      .then((res) => {
        setInspectMeta(res.table);
        setPreviewCols(res.columns);
        setPreviewRows(res.rows);
      })
      .catch(() => {});
  }, [activeTable, tables]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setUploading(true);
    try {
      const res = await api.uploadFiles(files);
      if (res.ingested.length > 0) {
        const first = res.ingested[0];
        onToast(
          `Ingested ${res.ingested.length} table(s)`,
          res.ingested
            .map((i) => `${i.table_name}: ${i.rows_in} → ${i.rows_out} rows`)
            .join(" · "),
          "success"
        );
        await onRefreshWorkspace();
        onSelectTable(first.table_name);
      }
      if (res.errors.length > 0) {
        onToast(
          "Some files failed",
          res.errors.map((e) => `${e.filename}: ${e.error}`).join("; "),
          "error"
        );
      }
    } catch (err) {
      onToast("Upload failed", (err as Error).message, "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDropTable = async (tname: string) => {
    try {
      await api.deleteTable(tname);
      onToast(`Removed table "${tname}"`, "Warehouse and semantic glossary updated.", "info");
      await onRefreshWorkspace();
    } catch (err) {
      onToast("Delete failed", (err as Error).message, "error");
    }
  };

  const handleSaveKpis = async () => {
    setSavingKpis(true);
    try {
      const map: Record<string, string> = {};
      kpiEntries.forEach((k) => {
        if (k.name.trim() && k.expr.trim()) {
          map[k.name.trim()] = k.expr.trim();
        }
      });
      await api.saveSemantic(map);
      onToast("Semantic KPIs saved", "Saved to data/semantic_layer.yaml", "success");
    } catch (err) {
      onToast("Failed to save KPIs", (err as Error).message, "error");
    } finally {
      setSavingKpis(false);
    }
  };

  const mssqlPayload = {
    server,
    database,
    driver,
    trusted_connection: trusted,
    username,
    password,
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/25 bg-blue-600/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-300">
          <Database className="h-3.5 w-3.5" /> Auto-Cleaning &amp; Warehouse Ingestion
        </div>
        <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Data Studio
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Drop raw Excel/CSV files or connect Microsoft SQL Server. Every sheet is normalized,
          deduplicated, typed, and audited automatically.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SpotlightCard className="p-6 lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-sky-500/15 dark:text-sky-400">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Upload Excel &amp; CSV Files
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Multi-sheet .xlsx, .xls, and .csv supported
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative mt-4 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed p-9 text-center transition-all ${
              dragging
                ? "scale-[1.01] border-blue-500 bg-blue-500/10 dark:border-sky-400"
                : "border-slate-300 bg-slate-50 hover:border-blue-500/50 dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-sky-400/50"
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-white/5 dark:text-sky-400">
              {uploading ? (
                <Sparkles className="h-6 w-6 animate-spin" />
              ) : (
                <UploadCloud className="h-6 w-6" />
              )}
            </div>
            <p className="mt-3 text-sm font-bold text-slate-900 dark:text-slate-100">
              {uploading
                ? "Cleaning & loading into warehouse..."
                : "Drop spreadsheets here or click to browse"}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Auto-strips currency symbols, normalizes headers, coalesces dates &amp; drops exact
              duplicates
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white dark:bg-white/10 dark:text-slate-200">
              <FolderUp className="h-3.5 w-3.5" /> Select Files
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                <Server className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Microsoft SQL Server
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Windows-native pyodbc connector
                </p>
              </div>
            </div>
            <button
              onClick={() => setMssqlOpen((o) => !o)}
              className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              {mssqlOpen ? "Hide" : "Configure"}
            </button>
          </div>

          {!mssqlOpen ? (
            <div className="mt-4 space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs text-slate-600 dark:border-white/[0.07] dark:bg-white/[0.02] dark:text-slate-400">
              <p>
                Extract read-only tables directly from local or on-prem SQL Server instances via{" "}
                <span className="font-mono text-slate-900 dark:text-slate-200">pyodbc</span> +{" "}
                <span className="font-mono text-slate-900 dark:text-slate-200">SQLAlchemy</span>.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(health?.mssql?.drivers || ["SQL Server"]).map((d) => (
                  <span
                    key={d}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-700 dark:border-white/10 dark:bg-black/40 dark:text-slate-300"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={server}
                  onChange={(e) => setServer(e.target.value)}
                  placeholder="Server (e.g. localhost)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-black/40 dark:text-slate-100 dark:focus:border-sky-400"
                />
                <input
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  placeholder="Database Name"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-black/40 dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={driver}
                  onChange={(e) => setDriver(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
                >
                  {(health?.mssql?.drivers?.length ? health.mssql.drivers : [driver]).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={rowLimit}
                  onChange={(e) => setRowLimit(Number(e.target.value))}
                  placeholder="Row limit"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100"
                />
              </div>

              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={trusted}
                  onChange={(e) => setTrusted(e.target.checked)}
                  className="accent-blue-600"
                />
                Windows Integrated Auth
              </label>

              {!trusted && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="SQL Username"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="SQL Password"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-white/10 dark:bg-black/40 dark:text-slate-100"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  disabled={mssqlBusy}
                  onClick={async () => {
                    setMssqlBusy(true);
                    try {
                      const r = await api.testSqlServer(mssqlPayload);
                      onToast("SQL Server", r.message, "success");
                    } catch (e) {
                      onToast("Connection failed", (e as Error).message, "error");
                    } finally {
                      setMssqlBusy(false);
                    }
                  }}
                  className="flex-1 rounded-xl border border-slate-300 bg-slate-100 py-2 font-semibold text-slate-800 hover:bg-slate-200 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  Test Connection
                </button>
                <button
                  disabled={mssqlBusy}
                  onClick={async () => {
                    setMssqlBusy(true);
                    try {
                      const r = await api.listSqlServerTables(mssqlPayload);
                      setMssqlTables(r.tables);
                      onToast("Fetched SQL tables", `${r.tables.length} tables found`, "info");
                    } catch (e) {
                      onToast("Fetch failed", (e as Error).message, "error");
                    } finally {
                      setMssqlBusy(false);
                    }
                  }}
                  className="flex-1 rounded-xl bg-blue-600 py-2 font-bold text-white hover:bg-blue-700 dark:bg-sky-500 dark:text-slate-950"
                >
                  Fetch Tables
                </button>
              </div>

              {mssqlTables.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-white/10 dark:bg-black/40">
                    {mssqlTables.map((t) => (
                      <label
                        key={t.full_name}
                        className="flex items-center gap-2 text-slate-800 dark:text-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={selectedMssql.includes(t.full_name)}
                          onChange={(e) =>
                            setSelectedMssql((prev) =>
                              e.target.checked
                                ? [...prev, t.full_name]
                                : prev.filter((x) => x !== t.full_name)
                            )
                          }
                          className="accent-blue-600"
                        />
                        <span className="truncate font-mono text-[11px]">{t.full_name}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    disabled={mssqlBusy || selectedMssql.length === 0}
                    onClick={async () => {
                      setMssqlBusy(true);
                      try {
                        const r = await api.importSqlServerTables({
                          ...mssqlPayload,
                          tables: selectedMssql,
                          row_limit: rowLimit || null,
                        });
                        onToast("Imported SQL tables", `${r.imported.length} table(s) loaded`, "success");
                        await onRefreshWorkspace();
                      } catch (e) {
                        onToast("Import failed", (e as Error).message, "error");
                      } finally {
                        setMssqlBusy(false);
                      }
                    }}
                    className="w-full rounded-xl bg-blue-600 py-2 font-bold text-white dark:bg-sky-500 dark:text-slate-950"
                  >
                    Import {selectedMssql.length} Table(s)
                  </button>
                </div>
              )}
            </div>
          )}
        </SpotlightCard>
      </div>

      {tables.length > 0 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SpotlightCard className="p-5 lg:col-span-4">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Warehouse Tables ({tables.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Select a table to inspect cleaning audit &amp; schema
            </p>

            <div className="mt-4 space-y-2">
              {tables.map((t) => {
                const selected = t.table_name === (inspectMeta?.table_name || activeTable);
                return (
                  <div
                    key={t.table_name}
                    onClick={() => onSelectTable(t.table_name)}
                    className={`group flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                      selected
                        ? "border-blue-600/35 bg-blue-600/10 dark:border-sky-400/40 dark:bg-sky-500/10"
                        : "border-slate-200/80 bg-slate-50/80 hover:bg-slate-100 dark:border-white/[0.06] dark:bg-white/[0.02] dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {t.table_name}
                        </span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {t.health_pct}%
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {t.row_count.toLocaleString()} rows · {t.columns.length} cols ·{" "}
                        {t.source_label}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDropTable(t.table_name);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-500 group-hover:opacity-100"
                      title={`Drop ${t.table_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-5 lg:col-span-8">
            {inspectMeta && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/[0.07]">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {inspectMeta.table_name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {inspectMeta.rows_in.toLocaleString()} raw →{" "}
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {inspectMeta.row_count.toLocaleString()} clean rows
                      </span>
                    </p>
                  </div>

                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-black/40">
                    {(
                      [
                        { id: "preview", label: "Data Preview" },
                        { id: "profile", label: "Column Profile" },
                        { id: "audit", label: "Cleaning Audit" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setInspectorTab(tab.id)}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                          inspectorTab === tab.id
                            ? "bg-blue-600 text-white dark:bg-sky-500 dark:text-slate-950"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {inspectorTab === "preview" && (
                  <div className="mt-4 max-h-[380px] overflow-auto rounded-xl border border-slate-200/80 dark:border-white/[0.06]">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-100 text-[11px] uppercase tracking-wider text-slate-600 dark:bg-[#141824] dark:text-slate-400">
                        <tr>
                          {previewCols.map((c) => (
                            <th key={c} className="whitespace-nowrap px-3 py-2.5">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.04]">
                        {previewRows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                          >
                            {previewCols.map((c) => (
                              <td
                                key={c}
                                className="max-w-[220px] truncate whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                              >
                                {row[c] === null || row[c] === undefined ? "—" : String(row[c])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {inspectorTab === "profile" && (
                  <div className="mt-4 max-h-[380px] overflow-auto rounded-xl border border-slate-200/80 dark:border-white/[0.06]">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-100 text-[11px] uppercase tracking-wider text-slate-600 dark:bg-[#141824] dark:text-slate-400">
                        <tr>
                          <th className="px-3 py-2.5">Column</th>
                          <th className="px-3 py-2.5">Type</th>
                          <th className="px-3 py-2.5">Null %</th>
                          <th className="px-3 py-2.5">Unique</th>
                          <th className="px-3 py-2.5">Samples</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.04]">
                        {inspectMeta.profile.map((p) => (
                          <tr
                            key={p.column}
                            className="hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                          >
                            <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                              {p.column}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-blue-600 dark:text-sky-300">
                              {p.dtype}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                              {p.null_pct}%
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                              {p.unique_count}
                            </td>
                            <td className="max-w-[240px] truncate px-3 py-2.5 text-slate-500 dark:text-slate-400">
                              {p.samples}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {inspectorTab === "audit" && (
                  <div className="mt-4 space-y-2.5">
                    {inspectMeta.actions.map((act, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-3 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{act}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </SpotlightCard>
        </div>
      )}

      {tables.length > 0 && (
        <SpotlightCard className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Semantic KPI Glossary
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Shared SQL metric definitions used by AI Copilot (`data/semantic_layer.yaml`)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setKpiEntries((prev) => [...prev, { name: "", expr: "" }])}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" /> Add KPI
              </button>
              <button
                onClick={handleSaveKpis}
                disabled={savingKpis}
                className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700 dark:bg-sky-500 dark:text-slate-950"
              >
                <Save className="h-3.5 w-3.5" />
                {savingKpis ? "Saving..." : "Save KPIs"}
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {kpiEntries.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-white/[0.08] dark:bg-black/35"
              >
                <input
                  value={item.name}
                  onChange={(e) =>
                    setKpiEntries((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                    )
                  }
                  placeholder="KPI Name"
                  className="w-40 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 dark:bg-white/5 dark:text-white"
                />
                <input
                  value={item.expr}
                  onChange={(e) =>
                    setKpiEntries((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, expr: e.target.value } : row))
                    )
                  }
                  placeholder="SQL Expression (e.g. SUM(net_revenue))"
                  className="min-w-0 flex-1 rounded-lg bg-white px-2.5 py-1.5 font-mono text-xs text-emerald-700 outline-none focus:ring-1 focus:ring-blue-500 dark:bg-white/5 dark:text-emerald-300"
                />
                <button
                  onClick={() => setKpiEntries((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </SpotlightCard>
      )}
    </div>
  );
}
