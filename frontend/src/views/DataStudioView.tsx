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

  // Selected table inspector
  const [previewCols, setPreviewCols] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Array<Record<string, unknown>>>([]);
  const [inspectMeta, setInspectMeta] = useState<TableMeta | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"preview" | "profile" | "audit">(
    "preview"
  );

  // SQL Server state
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

  // Semantic KPI editor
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
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
          <Database className="h-3.5 w-3.5" /> Polars Auto-Cleaning &amp; DuckDB Ingestion
        </div>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Data Studio
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Drop raw Excel/CSV files or pull live SQL Server tables. Every sheet is normalized,
          deduplicated, typed, and audited automatically.
        </p>
      </motion.div>

      {/* Ingestion Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Dropzone */}
        <SpotlightCard
          className="p-6 lg:col-span-7"
          accentColor="rgba(6, 182, 212, 0.16)"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Upload Excel &amp; CSV Files</h2>
                <p className="text-xs text-zinc-400">
                  Multi-sheet .xlsx, .xls, and .csv supported
                </p>
              </div>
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
                ? "border-[#1ED760] bg-[#1DB954]/10 scale-[1.01]"
                : "border-white/15 bg-white/[0.02] hover:border-cyan-400/50 hover:bg-white/[0.04]"
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-cyan-300">
              {uploading ? (
                <Sparkles className="h-6 w-6 animate-spin text-[#1ED760]" />
              ) : (
                <UploadCloud className="h-6 w-6" />
              )}
            </div>
            <p className="mt-3 text-sm font-bold text-zinc-100">
              {uploading
                ? "Cleaning & loading into DuckDB..."
                : "Drop spreadsheets here or click to browse"}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Auto-strips currency symbols, normalizes headers, coalesces dates &amp; drops exact duplicates
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-zinc-200">
              <FolderUp className="h-3.5 w-3.5" /> Select Files
            </div>
          </div>
        </SpotlightCard>

        {/* Live SQL Server Connector */}
        <SpotlightCard
          className="p-6 lg:col-span-5"
          accentColor="rgba(59, 130, 246, 0.16)"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
                <Server className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Microsoft SQL Server</h2>
                <p className="text-xs text-zinc-400">Windows-native pyodbc connector</p>
              </div>
            </div>
            <button
              onClick={() => setMssqlOpen((o) => !o)}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-300 hover:bg-white/10"
            >
              {mssqlOpen ? "Hide" : "Configure"}
            </button>
          </div>

          {!mssqlOpen ? (
            <div className="mt-4 space-y-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-xs text-zinc-400">
              <p>
                Extract read-only tables directly from on-prem or local SQL Server instances via{" "}
                <span className="font-mono text-zinc-200">pyodbc</span> +{" "}
                <span className="font-mono text-zinc-200">SQLAlchemy</span>.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(health?.mssql?.drivers || ["SQL Server"]).map((d) => (
                  <span
                    key={d}
                    className="rounded-md border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[10px] text-zinc-300"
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
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none focus:border-cyan-400"
                />
                <input
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  placeholder="Database Name"
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none focus:border-cyan-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={driver}
                  onChange={(e) => setDriver(e.target.value)}
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none [&>option]:bg-[#141419]"
                >
                  {(health?.mssql?.drivers?.length
                    ? health.mssql.drivers
                    : [driver]
                  ).map((d) => (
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
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={trusted}
                  onChange={(e) => setTrusted(e.target.checked)}
                  className="accent-[#1DB954]"
                />
                Windows Integrated Auth
              </label>

              {!trusted && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="SQL Username"
                    className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="SQL Password"
                    className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-100 outline-none"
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
                  className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2 font-semibold text-zinc-200 hover:bg-white/10"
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
                  className="flex-1 rounded-xl bg-cyan-500 py-2 font-bold text-black hover:bg-cyan-400"
                >
                  Fetch Tables
                </button>
              </div>

              {mssqlTables.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/40 p-2">
                    {mssqlTables.map((t) => (
                      <label key={t.full_name} className="flex items-center gap-2 text-zinc-200">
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
                          className="accent-[#1DB954]"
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
                    className="w-full rounded-xl bg-[#1DB954] py-2 font-bold text-black hover:bg-[#1ED760]"
                  >
                    Import {selectedMssql.length} Table(s)
                  </button>
                </div>
              )}
            </div>
          )}
        </SpotlightCard>
      </div>

      {/* Warehouse Library & Deep Inspector */}
      {tables.length > 0 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Table List */}
          <SpotlightCard className="p-5 lg:col-span-4">
            <h3 className="text-sm font-bold text-white">Warehouse Tables ({tables.length})</h3>
            <p className="mt-0.5 text-xs text-zinc-400">Select a table to inspect cleaning audit &amp; schema</p>

            <div className="mt-4 space-y-2">
              {tables.map((t) => {
                const selected = t.table_name === (inspectMeta?.table_name || activeTable);
                return (
                  <div
                    key={t.table_name}
                    onClick={() => onSelectTable(t.table_name)}
                    className={`group flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                      selected
                        ? "border-[#1DB954]/40 bg-[#1DB954]/10"
                        : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-white">
                          {t.table_name}
                        </span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-[#1ED760]">
                          {t.health_pct}%
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-zinc-400">
                        {t.row_count.toLocaleString()} rows · {t.columns.length} cols · {t.source_label}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDropTable(t.table_name);
                      }}
                      className="rounded-lg p-1.5 text-zinc-500 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100"
                      title={`Drop ${t.table_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>

          {/* Inspector Panel */}
          <SpotlightCard className="p-5 lg:col-span-8">
            {inspectMeta && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      {inspectMeta.table_name}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {inspectMeta.rows_in.toLocaleString()} raw →{" "}
                      <span className="font-semibold text-[#1ED760]">
                        {inspectMeta.row_count.toLocaleString()} clean rows
                      </span>
                    </p>
                  </div>

                  <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1">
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
                            ? "bg-white text-black"
                            : "text-zinc-400 hover:text-zinc-100"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {inspectorTab === "preview" && (
                  <div className="mt-4 max-h-[380px] overflow-auto rounded-xl border border-white/[0.06]">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-[#14141b] text-[11px] uppercase tracking-wider text-zinc-400">
                        <tr>
                          {previewCols.map((c) => (
                            <th key={c} className="whitespace-nowrap px-3 py-2.5">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.04]">
                        {previewRows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-white/[0.03]">
                            {previewCols.map((c) => (
                              <td
                                key={c}
                                className="max-w-[220px] truncate whitespace-nowrap px-3 py-2 font-mono text-[11px] text-zinc-200"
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
                  <div className="mt-4 max-h-[380px] overflow-auto rounded-xl border border-white/[0.06]">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-[#14141b] text-[11px] uppercase tracking-wider text-zinc-400">
                        <tr>
                          <th className="px-3 py-2.5">Column</th>
                          <th className="px-3 py-2.5">Type</th>
                          <th className="px-3 py-2.5">Null %</th>
                          <th className="px-3 py-2.5">Unique</th>
                          <th className="px-3 py-2.5">Samples</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.04]">
                        {inspectMeta.profile.map((p) => (
                          <tr key={p.column} className="hover:bg-white/[0.03]">
                            <td className="px-3 py-2.5 font-semibold text-zinc-100">{p.column}</td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-cyan-300">
                              {p.dtype}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-300">
                              {p.null_pct}%
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-300">
                              {p.unique_count}
                            </td>
                            <td className="max-w-[240px] truncate px-3 py-2.5 text-zinc-400">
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
                        className="flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3 text-xs text-zinc-200"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1ED760]" />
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

      {/* Semantic KPI Definitions */}
      {tables.length > 0 && (
        <SpotlightCard className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">Semantic KPI Glossary</h3>
              <p className="text-xs text-zinc-400">
                Shared SQL metric definitions used by AI Copilot (`data/semantic_layer.yaml`)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setKpiEntries((prev) => [...prev, { name: "", expr: "" }])
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" /> Add KPI
              </button>
              <button
                onClick={handleSaveKpis}
                disabled={savingKpis}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1DB954] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#1ED760]"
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
                className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/35 p-2.5"
              >
                <input
                  value={item.name}
                  onChange={(e) =>
                    setKpiEntries((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, name: e.target.value } : row
                      )
                    )
                  }
                  placeholder="KPI Name"
                  className="w-40 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white outline-none focus:ring-1 focus:ring-[#1DB954]"
                />
                <input
                  value={item.expr}
                  onChange={(e) =>
                    setKpiEntries((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, expr: e.target.value } : row
                      )
                    )
                  }
                  placeholder="SQL Expression (e.g. SUM(net_revenue))"
                  className="min-w-0 flex-1 rounded-lg bg-white/5 px-2.5 py-1.5 font-mono text-xs text-emerald-300 outline-none focus:ring-1 focus:ring-[#1DB954]"
                />
                <button
                  onClick={() =>
                    setKpiEntries((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-300"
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
