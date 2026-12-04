import type {
  CopilotResponse,
  DashboardResponse,
  ForecastResponse,
  HealthResponse,
  PinnedInsight,
  RCAResponse,
  StarTableSummary,
  TableMeta,
} from "../types/api";
import { demoStore } from "./demoEngine";

let demoRuntime =
  typeof window !== "undefined" &&
  (window.location.hostname.endsWith("github.io") ||
    import.meta.env.VITE_DEMO_ONLY === "true");

export function isDemoRuntime(): boolean {
  return demoRuntime;
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const contentType = res.headers.get("content-type") || "";
  if (!res.ok) {
    if (contentType.includes("application/json")) {
      const err = await res.json();
      throw new Error(err.error || `Request failed (${res.status})`);
    }
    throw new Error(`Request failed (${res.status})`);
  }
  if (!contentType.includes("application/json")) {
    throw new Error("Non-JSON response from static host");
  }
  return (await res.json()) as T;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const api = {
  health: async (): Promise<HealthResponse> => {
    if (demoRuntime) return demoStore.health();
    try {
      return await apiRequest<HealthResponse>("/api/health");
    } catch {
      demoRuntime = true;
      return demoStore.health();
    }
  },

  listTables: async () => {
    if (demoRuntime) return demoStore.listTables();
    return apiRequest<{ tables: TableMeta[] }>("/api/tables");
  },

  tablePreview: async (tableName: string, limit = 50) => {
    if (demoRuntime) return demoStore.tablePreview(tableName, limit);
    return apiRequest<{
      table: TableMeta;
      columns: string[];
      rows: Array<Record<string, unknown>>;
    }>(`/api/tables/${encodeURIComponent(tableName)}/preview?limit=${limit}`);
  },

  deleteTable: async (tableName: string) => {
    if (demoRuntime) return demoStore.deleteTable(tableName);
    return apiRequest<{ deleted: string }>(`/api/tables/${encodeURIComponent(tableName)}`, {
      method: "DELETE",
    });
  },

  loadDemo: async () => {
    if (demoRuntime) return demoStore.loadDemo();
    return apiRequest<{
      loaded: Array<{
        table_name: string;
        rows_in: number;
        rows_out: number;
        cols_out: number;
        actions: string[];
      }>;
      message: string;
    }>("/api/demo/load", { method: "POST" });
  },

  uploadFiles: async (files: File[]) => {
    if (demoRuntime) return demoStore.uploadFiles(files);
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    return apiRequest<{
      ingested: Array<{
        filename: string;
        table_name: string;
        rows_in: number;
        rows_out: number;
        cols_out: number;
        actions: string[];
      }>;
      errors: Array<{ filename: string; error: string }>;
    }>("/api/ingest/upload", { method: "POST", body: fd });
  },

  testSqlServer: async (payload: {
    server: string;
    database: string;
    driver: string;
    trusted_connection: boolean;
    username: string;
    password: string;
  }) => {
    if (demoRuntime) {
      throw new Error(
        "Live SQL Server ODBC connections require running OpenAnalyst Studio locally on Windows."
      );
    }
    return apiRequest<{ ok: boolean; message: string }>("/api/sqlserver/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  listSqlServerTables: async (payload: {
    server: string;
    database: string;
    driver: string;
    trusted_connection: boolean;
    username: string;
    password: string;
  }) => {
    if (demoRuntime) {
      throw new Error("SQL Server requires running OpenAnalyst Studio locally.");
    }
    return apiRequest<{
      tables: Array<{
        schema: string;
        table: string;
        type: string;
        full_name: string;
      }>;
    }>("/api/sqlserver/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  importSqlServerTables: async (payload: {
    server: string;
    database: string;
    driver: string;
    trusted_connection: boolean;
    username: string;
    password: string;
    tables: string[];
    row_limit?: number | null;
  }) => {
    if (demoRuntime) {
      throw new Error("SQL Server requires running OpenAnalyst Studio locally.");
    }
    return apiRequest<{
      imported: Array<{
        table_name: string;
        rows_in: number;
        rows_out: number;
        actions: string[];
      }>;
    }>("/api/sqlserver/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  getSemantic: async () => {
    if (demoRuntime) return demoStore.getSemantic();
    return apiRequest<{
      tables?: Record<string, unknown>;
      kpis?: Record<string, string>;
      relationships?: unknown[];
    }>("/api/semantic");
  },

  saveSemantic: async (kpis: Record<string, string>) => {
    if (demoRuntime) return demoStore.saveSemantic(kpis);
    return apiRequest<{ kpis: Record<string, string> }>("/api/semantic", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kpis }),
    });
  },

  dashboard: async (tableName: string, metricCol?: string | null, dimCol?: string | null) => {
    if (demoRuntime) return demoStore.dashboard(tableName, metricCol, dimCol);
    const params = new URLSearchParams();
    if (metricCol) params.set("metric_col", metricCol);
    if (dimCol) params.set("dim_col", dimCol);
    const qs = params.toString();
    return apiRequest<DashboardResponse>(
      `/api/dashboard/${encodeURIComponent(tableName)}${qs ? `?${qs}` : ""}`
    );
  },

  runRca: async (payload: {
    table_name: string;
    date_col?: string | null;
    metric_col?: string | null;
    granularity: string;
    base_period?: string | null;
    curr_period?: string | null;
    filter_col?: string | null;
    filter_val?: string | null;
  }) => {
    if (demoRuntime) return demoStore.runRca(payload);
    return apiRequest<RCAResponse>("/api/rca", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  runForecast: async (payload: {
    table_name: string;
    date_col?: string | null;
    metric_col?: string | null;
    horizon: number;
    frequency: string;
    filter_col?: string | null;
    filter_val?: string | null;
    price_recovery: number;
    volume_recovery: number;
    discount_reduction: number;
  }) => {
    if (demoRuntime) return demoStore.runForecast(payload);
    return apiRequest<ForecastResponse>("/api/forecast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  askCopilot: async (payload: {
    question: string;
    model?: string;
    use_ollama: boolean;
  }) => {
    if (demoRuntime) return demoStore.askCopilot(payload.question);
    return apiRequest<CopilotResponse>("/api/copilot/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  listPins: async () => {
    if (demoRuntime) return { pins: demoStore.listPins() };
    return apiRequest<{ pins: PinnedInsight[] }>("/api/pins");
  },

  createPin: async (pin: Omit<PinnedInsight, "id" | "created_at">) => {
    if (demoRuntime) return demoStore.createPin(pin);
    return apiRequest<{ pin: PinnedInsight; pins: PinnedInsight[] }>("/api/pins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pin),
    });
  },

  deletePin: async (pinId: string) => {
    if (demoRuntime) return { pins: demoStore.deletePin(pinId) };
    return apiRequest<{ pins: PinnedInsight[] }>(`/api/pins/${encodeURIComponent(pinId)}`, {
      method: "DELETE",
    });
  },

  previewPowerBi: async (payload: {
    table_name: string;
    date_col?: string | null;
    file_format: "parquet" | "csv";
  }) => {
    if (demoRuntime) {
      const built = demoStore.buildStarSchema(payload.table_name, payload.date_col);
      return {
        table_name: payload.table_name,
        file_format: "csv",
        output_dir: "browser-download://powerbi_star_schema_csv.zip",
        star_tables: built.star_tables,
      };
    }
    return apiRequest<{
      table_name: string;
      file_format: string;
      output_dir: string;
      star_tables: StarTableSummary[];
    }>("/api/export/powerbi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },

  downloadWorkbook: async (): Promise<string> => {
    if (demoRuntime) {
      const blob = await demoStore.exportWorkbookXlsxBlob();
      triggerBlobDownload(blob, "open_analyst_clean_report.xlsx");
      return "open_analyst_clean_report.xlsx";
    }
    const a = document.createElement("a");
    a.href = "/api/export/excel";
    a.download = "open_analyst_clean_report.xlsx";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return "open_analyst_clean_report.xlsx";
  },

  downloadPowerBiZip: (
    tableName: string,
    dateCol: string | null,
    fmt: "parquet" | "csv"
  ) => {
    if (demoRuntime) {
      triggerBlobDownload(
        demoStore.exportStarSchemaZipBlob(tableName, dateCol),
        "powerbi_star_schema_csv.zip"
      );
      return "powerbi_star_schema_csv.zip";
    }
    const params = new URLSearchParams({ table_name: tableName, fmt });
    if (dateCol && dateCol !== "None") params.set("date_col", dateCol);
    const a = document.createElement("a");
    a.href = `/api/export/powerbi/download?${params.toString()}`;
    a.download = `powerbi_star_schema_${fmt}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return `powerbi_star_schema_${fmt}.zip`;
  },
};

export function formatNumber(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toLocaleString("en-US", {
    minimumFractionDigits: Math.abs(val) < 100 && decimals > 0 ? decimals : 0,
    maximumFractionDigits: decimals,
  });
}

export function formatCompact(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
