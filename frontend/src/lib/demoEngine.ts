import type {
  ColumnHints,
  ColumnProfile,
  CopilotResponse,
  DashboardResponse,
  ForecastResponse,
  HealthResponse,
  PinnedInsight,
  RCADriver,
  RCAResponse,
  StarTableSummary,
  TableMeta,
} from "../types/api";

type Row = Record<string, string | number | null>;

interface InMemoryTable {
  meta: TableMeta;
  rows: Row[];
}

const DEMO_PINS_KEY = "open_analyst_demo_pins_v1";

// Deterministic PRNG so demo numbers are consistent every load
function makeRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sanitizeIdentifier(raw: string, fallback = "col"): string {
  let text = raw
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  if (!text) text = fallback;
  if (/^\d/.test(text)) text = `t_${text}`;
  return text;
}

function buildDemoTables(): Record<string, InMemoryTable> {
  const rng = makeRng(42);
  const regions = ["North", "South", "East", "West"];
  const channels = ["Direct Web", "Retail Partners", "Distributor"];
  const products: Array<[string, string, string, number, number]> = [
    ["SKU-101", "ProBook Laptop 14", "Electronics", 850, 560],
    ["SKU-102", "UltraTab Slate", "Electronics", 480, 305],
    ["SKU-201", "SmartAir Purifier", "Home Appliances", 260, 145],
    ["SKU-202", "EcoBrew Espresso", "Home Appliances", 340, 190],
    ["SKU-301", "ErgoDock Hub", "Accessories", 95, 42],
    ["SKU-302", "NoiseCancel Buds", "Accessories", 130, 58],
    ["SKU-401", "LaserJet Pro M4", "Office Tech", 410, 250],
  ];
  const reps: Record<string, string[]> = {
    North: ["Aarav Mehta", "Priya Nair"],
    South: ["Karthik Rao", "Divya Menon"],
    East: ["Rohan Sen", "Ananya Das"],
    West: ["Vikram Joshi", "Neha Kulkarni"],
  };

  const months: Array<{ y: number; m: number; label: string }> = [];
  for (let y = 2025; y <= 2026; y++) {
    const maxM = y === 2026 ? 11 : 12;
    for (let m = 1; m <= maxM; m++) {
      months.push({ y, m, label: `${y}-${String(m).padStart(2, "0")}-01` });
    }
  }

  const baseTargets: Record<string, number> = {
    North: 46000,
    South: 42000,
    East: 38000,
    West: 48000,
  };

  const orderRows: Row[] = [];
  const targetRows: Row[] = [];
  let seq = 10001;

  months.forEach((mo, mIdx) => {
    const isLatest = mIdx === months.length - 1; // 2026-11
    const seasonal = mo.m >= 10 ? 1.12 : 1.0;
    const growth = 1.0 + mIdx * 0.015;

    for (const region of regions) {
      targetRows.push({
        target_month: mo.label,
        region_name: region,
        revenue_target: Math.round(baseTargets[region] * growth * seasonal * 100) / 100,
        target_margin: 34,
      });

      for (let i = 0; i < 40; i++) {
        const [, pname, category, listPrice, unitCost] =
          products[Math.floor(rng() * products.length)];
        const channel = channels[Math.floor(rng() * channels.length)];
        const repList = reps[region];
        const rep = repList[Math.floor(rng() * repList.length)];
        const day = 1 + Math.floor(rng() * 28);
        const orderDate = `${mo.y}-${String(mo.m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        let qty = 2 + Math.floor(rng() * 4);
        const discChoices = [0, 5, 8, 10];
        let disc = discChoices[Math.floor(rng() * discChoices.length)];

        if (isLatest && region === "West") {
          qty = 1;
          if (category === "Electronics" || channel === "Retail Partners") {
            disc = [20, 25, 30][Math.floor(rng() * 3)];
          } else {
            disc = 15;
          }
        } else if (isLatest && region === "North" && channel === "Direct Web") {
          qty += 2;
          disc = 2;
        }

        const variance = 0.97 + rng() * 0.08;
        const gross = Math.round(qty * listPrice * variance * 100) / 100;
        const netRev = Math.round(gross * (1 - disc / 100) * 100) / 100;
        const totCost = Math.round(qty * unitCost * 100) / 100;

        orderRows.push({
          order_id: `ORD-${seq++}`,
          order_date: orderDate,
          region_name: region,
          sales_channel: channel,
          category,
          product_name: pname,
          sales_rep: rep,
          quantity: qty,
          discount: disc,
          net_revenue: netRev,
          total_cost: totCost,
        });
      }
    }
  });

  const catalogRows: Row[] = products.map(([sku, pname, cat, price, cost]) => ({
    sku_code: sku,
    product_name: pname,
    category: cat,
    unit_list_price: price,
    unit_cost: cost,
  }));

  return {
    sales_orders: buildTableEntry(
      "sales_orders",
      orderRows,
      "demo:company_sales_demo.xlsx",
      orderRows.length + 5,
      [
        "Normalized 11 column header(s) to snake_case.",
        "Trimmed whitespace and standardized null tokens across 6 text column(s).",
        "Parsed numeric/currency values in: quantity, discount, net_revenue, total_cost.",
        "Standardized date format in: order_date.",
        "Removed 5 exact duplicate row(s) and 1 blank row.",
      ]
    ),
    regional_targets: buildTableEntry(
      "regional_targets",
      targetRows,
      "demo:company_sales_demo.xlsx",
      targetRows.length,
      [
        "Normalized 4 column header(s) to snake_case.",
        "Parsed numeric/currency values in: revenue_target, target_margin.",
        "Standardized date format in: target_month.",
      ]
    ),
    product_catalog: buildTableEntry(
      "product_catalog",
      catalogRows,
      "demo:company_sales_demo.xlsx",
      catalogRows.length,
      ["Normalized 5 column header(s) to snake_case."]
    ),
  };
}

function inferColType(rows: Row[], col: string): "DATE" | "DOUBLE" | "BIGINT" | "VARCHAR" {
  const nonNull = rows.map((r) => r[col]).filter((v) => v !== null && v !== undefined && v !== "");
  if (nonNull.length === 0) return "VARCHAR";

  const allNumeric = nonNull.every((v) => typeof v === "number" && Number.isFinite(v));
  if (allNumeric) {
    const allInts = nonNull.every((v) => Number.isInteger(v as number));
    return allInts ? "BIGINT" : "DOUBLE";
  }

  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (
    col.toLowerCase().includes("date") ||
    col.toLowerCase().includes("month") ||
    nonNull.every((v) => typeof v === "string" && dateRe.test(v))
  ) {
    if (nonNull.filter((v) => !Number.isNaN(Date.parse(String(v)))).length / nonNull.length >= 0.8) {
      return "DATE";
    }
  }
  return "VARCHAR";
}

function buildHints(columns: Array<{ name: string; type: string }>, rows: Row[]): ColumnHints {
  const date_cols = columns
    .filter((c) => c.type === "DATE")
    .map((c) => c.name);
  const num_cols = columns
    .filter((c) => c.type === "DOUBLE" || c.type === "BIGINT")
    .map((c) => c.name);
  const rawDims = columns
    .filter(
      (c) =>
        !date_cols.includes(c.name) &&
        !num_cols.includes(c.name) &&
        !c.name.endsWith("_id")
    )
    .map((c) => c.name);

  const priority = ["region", "category", "channel", "segment", "type", "location", "product"];
  const dim_cols = [...rawDims].sort((a, b) => {
    const sa = priority.some((p) => a.includes(p)) ? 0 : 1;
    const sb = priority.some((p) => b.includes(p)) ? 0 : 1;
    if (sa !== sb) return sa - sb;
    const ua = new Set(rows.slice(0, 200).map((r) => r[a])).size;
    const ub = new Set(rows.slice(0, 200).map((r) => r[b])).size;
    return (ua > 80 ? 1 : 0) - (ub > 80 ? 1 : 0) || a.localeCompare(b);
  });

  const default_metric =
    num_cols.find((c) =>
      ["revenue", "sales", "amount", "profit", "price", "cost"].some((k) => c.includes(k))
    ) ||
    num_cols[0] ||
    null;

  const default_qty =
    num_cols.find((c) => ["qty", "quantity", "units", "sold"].some((k) => c.includes(k))) || null;
  const default_disc = num_cols.find((c) => c.includes("discount")) || null;

  return {
    date_cols,
    num_cols,
    dim_cols,
    default_date: date_cols[0] || null,
    default_metric,
    default_qty,
    default_disc,
  };
}

function buildTableEntry(
  tableName: string,
  rows: Row[],
  sourceLabel: string,
  rowsIn: number,
  actions: string[]
): InMemoryTable {
  const keys = rows.length > 0 ? Object.keys(rows[0]) : [];
  const columns = keys.map((name) => ({ name, type: inferColType(rows, name) }));
  const total = Math.max(rows.length, 1);

  const profile: ColumnProfile[] = columns.map((c) => {
    const vals = rows.map((r) => r[c.name]);
    const nonNull = vals.filter((v) => v !== null && v !== undefined && v !== "");
    const nullCount = rows.length - nonNull.length;
    const uniqueCount = new Set(nonNull.map((v) => String(v))).size;
    return {
      column: c.name,
      dtype: c.type,
      null_count: nullCount,
      null_pct: Math.round((nullCount / total) * 1000) / 10,
      unique_count: uniqueCount,
      samples: nonNull.slice(0, 3).map(String).join(", ") || "-",
    };
  });

  const avgNull =
    profile.length > 0
      ? profile.reduce((a, p) => a + p.null_pct, 0) / profile.length
      : 0;

  return {
    meta: {
      table_name: tableName,
      row_count: rows.length,
      columns,
      source_label: sourceLabel,
      rows_in: rowsIn,
      actions,
      profile,
      updated_at: new Date().toISOString().slice(0, 19),
      health_pct: Math.round(Math.max(0, Math.min(100, 100 - avgNull)) * 10) / 10,
      column_hints: buildHints(columns, rows),
    },
    rows,
  };
}

function normalizeDateValue(raw: string): string | null {
  const s = raw.trim();
  if (!s || /^\d+$/.test(s)) return null;

  // YYYY-MM-DD or YYYY/MM/DD (with optional time)
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (m) {
    const [, y, mo, d] = m;
    const dt = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
    if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  }

  // DD/MM/YYYY or MM/DD/YYYY or MM-DD-YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})(?:\s.*)?$/);
  if (m) {
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    const month = p1 > 12 ? p2 : p1;
    const day = p1 > 12 ? p1 : p2;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dt = new Date(Date.UTC(y, month - 1, day));
      if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
    }
  }

  // Month-name formats e.g. "Jan 15, 2026" or "15-Jan-2026"
  if (/[a-zA-Z]{3}/.test(s)) {
    const parsed = Date.parse(s);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString().slice(0, 10);
    }
  }
  return null;
}

const NULL_TOKENS = new Set(["", "null", "none", "nan", "na", "n/a", "-", "--"]);

function cleanMatrixToTable(
  rawHeaders: unknown[],
  rawBody: unknown[][],
  tableName: string,
  sourceLabel: string
): InMemoryTable {
  const seen: Record<string, number> = {};
  const headers = rawHeaders.map((h, idx) => {
    const base = sanitizeIdentifier(String(h ?? ""), `col_${idx + 1}`);
    seen[base] = (seen[base] || 0) + 1;
    return seen[base] === 1 ? base : `${base}_${seen[base]}`;
  });

  const numColsSet = new Set<string>();
  const dateColsSet = new Set<string>();

  headers.forEach((h, cIdx) => {
    const sampleVals = rawBody
      .map((r) => (r[cIdx] === null || r[cIdx] === undefined ? "" : String(r[cIdx]).trim()))
      .filter((s) => !NULL_TOKENS.has(s.toLowerCase()));
    if (sampleVals.length === 0) return;

    const numValid = sampleVals.filter((s) => {
      const norm = s.replace(/^\((.+)\)$/, "-$1").replace(/[$€£₹,% ]+/g, "");
      return norm !== "" && !Number.isNaN(Number(norm));
    }).length;
    if (numValid / sampleVals.length >= 0.75) {
      numColsSet.add(h);
      return;
    }

    const dateValid = sampleVals.filter((s) => normalizeDateValue(s) !== null).length;
    if (dateValid / sampleVals.length >= 0.7) {
      dateColsSet.add(h);
    }
  });

  const cleanedRows: Row[] = [];
  const seenSignatures = new Set<string>();

  for (const r of rawBody) {
    const obj: Row = {};
    let hasValue = false;
    headers.forEach((h, idx) => {
      const cell = r[idx];
      const raw = cell === null || cell === undefined ? "" : String(cell).trim();
      if (NULL_TOKENS.has(raw.toLowerCase())) {
        obj[h] = null;
      } else if (numColsSet.has(h)) {
        const norm = raw.replace(/^\((.+)\)$/, "-$1").replace(/[$€£₹,% ]+/g, "");
        const num = Number(norm);
        obj[h] = Number.isFinite(num) ? num : null;
        if (obj[h] !== null) hasValue = true;
      } else if (dateColsSet.has(h)) {
        const normDate = normalizeDateValue(raw);
        obj[h] = normDate ?? raw;
        hasValue = true;
      } else {
        obj[h] = raw;
        hasValue = true;
      }
    });
    if (!hasValue) continue;
    const sig = JSON.stringify(obj);
    if (!seenSignatures.has(sig)) {
      seenSignatures.add(sig);
      cleanedRows.push(obj);
    }
  }

  const actions = [
    `Normalized ${headers.length} column header(s) to snake_case.`,
    `Trimmed whitespace & standardized null tokens.`,
  ];
  if (numColsSet.size > 0) {
    actions.push(`Parsed numeric/currency values in: ${Array.from(numColsSet).join(", ")}.`);
  }
  if (dateColsSet.size > 0) {
    actions.push(`Standardized date format in: ${Array.from(dateColsSet).join(", ")}.`);
  }
  const dups = rawBody.length - cleanedRows.length;
  if (dups > 0) actions.push(`Removed ${dups} blank or duplicate row(s).`);

  return buildTableEntry(tableName, cleanedRows, sourceLabel, rawBody.length, actions);
}

// Parse CSV text cleanly and apply Polars-style auto-cleaning
function parseCsvAndClean(csvText: string, filename: string): InMemoryTable {
  const lines: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && csvText[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((c) => c.trim() !== "")) lines.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== "")) lines.push(row);
  }

  if (lines.length < 2) {
    throw new Error(`CSV file '${filename}' has no data rows.`);
  }

  const stem = filename.replace(/\.[^.]+$/, "");
  const tableName = sanitizeIdentifier(stem, "dataset");
  return cleanMatrixToTable(lines[0], lines.slice(1), tableName, `browser:${filename}`);
}

async function parseExcelAndClean(file: File): Promise<InMemoryTable[]> {
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const stem = file.name.replace(/\.[^.]+$/, "");
  const tables: InMemoryTable[] = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      dateNF: "yyyy-mm-dd",
      defval: null,
    });
    const nonEmpty = matrix.filter((r) =>
      Array.isArray(r) && r.some((cell) => cell !== null && String(cell).trim() !== "")
    );
    if (nonEmpty.length < 2) continue;

    const targetName =
      wb.SheetNames.length === 1
        ? sanitizeIdentifier(stem, "dataset")
        : sanitizeIdentifier(sheetName, "sheet");

    tables.push(
      cleanMatrixToTable(nonEmpty[0], nonEmpty.slice(1), targetName, `browser:${file.name}`)
    );
  }

  if (tables.length === 0) {
    throw new Error(`Workbook '${file.name}' had no non-empty sheets with data rows.`);
  }
  return tables;
}

// Pure TS ZIP builder (STORE mode) so Power BI Star Schema downloads work offline in browser
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(files: Array<{ name: string; content: string }>): Blob {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = enc.encode(file.name);
    const data = enc.encode(file.content);
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...localParts, ...centralParts, eocd] as BlobPart[], {
    type: "application/zip",
  });
}

function rowsToCsv(rows: Row[], columns?: string[]): string {
  const cols = columns || (rows.length > 0 ? Object.keys(rows[0]) : []);
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    cols.map(esc).join(","),
    ...rows.map((r) => cols.map((c) => esc(r[c])).join(",")),
  ].join("\n");
}

function formatPeriod(raw: unknown, gran: string): string | null {
  if (!raw) return null;
  const s = String(raw).slice(0, 10);
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  if (gran === "quarter") {
    return `${y}Q${Math.ceil(m / 3)}`;
  }
  if (gran === "week") {
    const day = d.getUTCDay() || 7;
    const monday = new Date(d.getTime());
    monday.setUTCDate(d.getUTCDate() - day + 1);
    return monday.toISOString().slice(0, 10);
  }
  return `${y}-${String(m).padStart(2, "0")}`;
}

class BrowserDemoStore {
  private tables: Record<string, InMemoryTable> = buildDemoTables();
  private semanticKpis: Record<string, string> = {
    "Total Revenue": "SUM(net_revenue)",
    "Gross Profit": "SUM(net_revenue - total_cost)",
    "Gross Margin %": "(SUM(net_revenue - total_cost) / NULLIF(SUM(net_revenue), 0)) * 100",
    "Target Attainment %":
      "(SUM(sales_orders.net_revenue) / NULLIF(SUM(regional_targets.revenue_target), 0)) * 100",
  };

  health(): HealthResponse {
    const list = Object.values(this.tables).map((t) => t.meta);
    const totalRows = list.reduce((s, t) => s + t.row_count, 0);
    const avgHealth =
      list.length > 0
        ? Math.round((list.reduce((s, t) => s + t.health_pct, 0) / list.length) * 10) / 10
        : 100;
    return {
      status: "ok",
      app: "OpenAnalyst Studio (Browser Demo)",
      ollama: {
        online: false,
        models: [],
        default_model: "deterministic-browser",
        base_url: "",
        message: "Browser Demo Mode — deterministic analytics active (run locally for Ollama AI).",
      },
      mssql: {
        drivers: ["Local Windows Only"],
        default_driver: "SQL Server",
        default_server: "localhost",
        default_database: "",
        default_trusted: true,
      },
      workspace: {
        table_count: list.length,
        total_rows: totalRows,
        avg_health: avgHealth,
      },
    };
  }

  listTables() {
    return {
      tables: Object.values(this.tables)
        .map((t) => t.meta)
        .sort((a, b) => a.table_name.localeCompare(b.table_name)),
    };
  }

  tablePreview(tableName: string, limit = 50) {
    const entry = this.tables[tableName];
    if (!entry) throw new Error(`Table '${tableName}' not found.`);
    return {
      table: entry.meta,
      columns: entry.meta.columns.map((c) => c.name),
      rows: entry.rows.slice(0, limit),
    };
  }

  deleteTable(tableName: string) {
    delete this.tables[tableName];
    return { deleted: tableName };
  }

  loadDemo() {
    const fresh = buildDemoTables();
    Object.assign(this.tables, fresh);
    return {
      loaded: Object.values(fresh).map((t) => ({
        table_name: t.meta.table_name,
        rows_in: t.meta.rows_in,
        rows_out: t.meta.row_count,
        cols_out: t.meta.columns.length,
        actions: t.meta.actions,
      })),
      message: "Loaded 3 interactive demo tables in browser.",
    };
  }

  async uploadFiles(files: File[]) {
    const ingested: Array<{
      filename: string;
      table_name: string;
      rows_in: number;
      rows_out: number;
      cols_out: number;
      actions: string[];
    }> = [];
    const errors: Array<{ filename: string; error: string }> = [];

    for (const f of files) {
      const lower = f.name.toLowerCase();
      try {
        if (lower.endsWith(".csv")) {
          const text = await f.text();
          const entry = parseCsvAndClean(text, f.name);
          this.tables[entry.meta.table_name] = entry;
          ingested.push({
            filename: f.name,
            table_name: entry.meta.table_name,
            rows_in: entry.meta.rows_in,
            rows_out: entry.meta.row_count,
            cols_out: entry.meta.columns.length,
            actions: entry.meta.actions,
          });
        } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
          const entries = await parseExcelAndClean(f);
          for (const entry of entries) {
            this.tables[entry.meta.table_name] = entry;
            ingested.push({
              filename: f.name,
              table_name: entry.meta.table_name,
              rows_in: entry.meta.rows_in,
              rows_out: entry.meta.row_count,
              cols_out: entry.meta.columns.length,
              actions: entry.meta.actions,
            });
          }
        } else {
          errors.push({
            filename: f.name,
            error: "Unsupported file format. Please upload .xlsx, .xls, or .csv.",
          });
        }
      } catch (err) {
        errors.push({ filename: f.name, error: (err as Error).message });
      }
    }
    return { ingested, errors };
  }

  getSemantic() {
    return { kpis: { ...this.semanticKpis } };
  }

  saveSemantic(kpis: Record<string, string>) {
    this.semanticKpis = { ...kpis };
    return { kpis: { ...this.semanticKpis } };
  }

  dashboard(tableName: string, reqMetric?: string | null, reqDim?: string | null): DashboardResponse {
    const entry = this.tables[tableName];
    if (!entry) throw new Error(`Table '${tableName}' not found.`);
    const { meta, rows } = entry;
    const hints = meta.column_hints;

    const metricCol =
      reqMetric && hints.num_cols.includes(reqMetric) ? reqMetric : hints.default_metric;
    const dimCol =
      reqDim && hints.dim_cols.includes(reqDim) ? reqDim : hints.dim_cols[0] || null;
    const secondaryDim = hints.dim_cols.find((d) => d !== dimCol) || null;
    const dateCol = hints.default_date;

    let totalVal = 0;
    let avgVal = 0;
    let medianVal = 0;
    let momDelta: number | null = null;
    let avgDelta: number | null = null;
    const trend: Array<{ period: string; value: number }> = [];

    if (metricCol) {
      const nums = rows
        .map((r) => Number(r[metricCol]))
        .filter((n) => Number.isFinite(n))
        .sort((a, b) => a - b);
      if (nums.length > 0) {
        totalVal = Math.round(nums.reduce((s, n) => s + n, 0) * 100) / 100;
        avgVal = Math.round((totalVal / nums.length) * 100) / 100;
        const mid = Math.floor(nums.length / 2);
        medianVal =
          nums.length % 2 === 0
            ? Math.round(((nums[mid - 1] + nums[mid]) / 2) * 100) / 100
            : Math.round(nums[mid] * 100) / 100;
      }

      if (dateCol) {
        const monthly = new Map<string, number>();
        for (const r of rows) {
          const p = formatPeriod(r[dateCol], "month");
          const v = Number(r[metricCol]);
          if (p && Number.isFinite(v)) {
            monthly.set(p, (monthly.get(p) || 0) + v);
          }
        }
        const sortedPeriods = Array.from(monthly.keys()).sort();
        for (const p of sortedPeriods) {
          trend.push({ period: p, value: Math.round((monthly.get(p) || 0) * 100) / 100 });
        }
        if (trend.length >= 2) {
          const prev = trend[trend.length - 2].value;
          const curr = trend[trend.length - 1].value;
          if (prev !== 0) momDelta = Math.round(((curr - prev) / Math.abs(prev)) * 1000) / 10;
          const mean = trend.reduce((s, x) => s + x.value, 0) / trend.length;
          if (mean !== 0) avgDelta = Math.round(((curr - mean) / Math.abs(mean)) * 1000) / 10;
        }
      }
    }

    const aggregateDim = (col: string | null) => {
      if (!col) return [];
      const map = new Map<string, number>();
      for (const r of rows) {
        const key = String(r[col] ?? "Unknown");
        const val = metricCol ? Number(r[metricCol]) || 0 : 1;
        map.set(key, (map.get(key) || 0) + val);
      }
      return Array.from(map.entries())
        .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
        .sort((a, b) => b.value - a.value);
    };

    const dimList = aggregateDim(dimCol);
    const dimSum = dimList.reduce((s, x) => s + x.value, 0) || 1;
    const dimension_breakdown = dimList.slice(0, 12).map((d) => ({
      ...d,
      share_pct: Math.round((d.value / dimSum) * 1000) / 10,
    }));
    const top_segment = dimension_breakdown[0] || { name: "-", value: 0, share_pct: 0 };
    const secondary_breakdown = aggregateDim(secondaryDim).slice(0, 10);

    // Pearson correlation matrix
    let correlation: DashboardResponse["correlation"] = null;
    if (hints.num_cols.length >= 2) {
      const cols = hints.num_cols.slice(0, 8);
      const points: Array<[number, number, number | null]> = [];
      for (let i = 0; i < cols.length; i++) {
        for (let j = 0; j < cols.length; j++) {
          const xs = rows.map((r) => Number(r[cols[i]]));
          const ys = rows.map((r) => Number(r[cols[j]]));
          const pairs = xs
            .map((x, idx) => [x, ys[idx]])
            .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
          let corr = 0;
          if (pairs.length > 1) {
            const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
            const my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
            let num = 0;
            let dx = 0;
            let dy = 0;
            for (const [x, y] of pairs) {
              num += (x - mx) * (y - my);
              dx += (x - mx) ** 2;
              dy += (y - my) ** 2;
            }
            corr = dx && dy ? Math.round((num / Math.sqrt(dx * dy)) * 100) / 100 : 0;
          }
          points.push([j, i, corr]);
        }
      }
      correlation = { columns: cols, points };
    }

    // Target attainment when sales_orders & regional_targets exist
    let attainment: DashboardResponse["attainment"] = null;
    if (this.tables.sales_orders && this.tables.regional_targets) {
      const sRows = this.tables.sales_orders.rows;
      const tRows = this.tables.regional_targets.rows;
      const latestPeriod = sRows
        .map((r) => formatPeriod(r.order_date, "month"))
        .filter((p): p is string => Boolean(p))
        .sort()
        .pop();

      if (latestPeriod) {
        const regMap = new Map<string, { actual: number; target: number }>();
        for (const r of sRows) {
          if (formatPeriod(r.order_date, "month") === latestPeriod) {
            const reg = String(r.region_name ?? "Unknown");
            const cur = regMap.get(reg) || { actual: 0, target: 0 };
            cur.actual += Number(r.net_revenue) || 0;
            regMap.set(reg, cur);
          }
        }
        for (const r of tRows) {
          if (formatPeriod(r.target_month, "month") === latestPeriod) {
            const reg = String(r.region_name ?? "Unknown");
            const cur = regMap.get(reg) || { actual: 0, target: 0 };
            cur.target += Number(r.revenue_target) || 0;
            regMap.set(reg, cur);
          }
        }
        const regions = Array.from(regMap.entries())
          .map(([region_name, v]) => ({
            region_name,
            net_revenue: Math.round(v.actual * 100) / 100,
            revenue_target: Math.round(v.target * 100) / 100,
            attainment_pct: v.target ? Math.round((v.actual / v.target) * 1000) / 10 : null,
            variance: Math.round((v.actual - v.target) * 100) / 100,
          }))
          .sort((a, b) => b.net_revenue - a.net_revenue);
        const total_actual = Math.round(regions.reduce((s, r) => s + r.net_revenue, 0) * 100) / 100;
        const total_target = Math.round(regions.reduce((s, r) => s + r.revenue_target, 0) * 100) / 100;
        attainment = {
          period: latestPeriod,
          total_actual,
          total_target,
          overall_pct: total_target ? Math.round((total_actual / total_target) * 1000) / 10 : 0,
          regions,
        };
      }
    }

    return {
      table_name: tableName,
      source_label: meta.source_label,
      column_hints: hints,
      active_metric: metricCol,
      active_dim: dimCol,
      secondary_dim: secondaryDim,
      kpis: {
        total_value: totalVal,
        avg_value: avgVal,
        median_value: medianVal,
        clean_records: meta.row_count,
        column_count: meta.columns.length,
        health_pct: meta.health_pct,
        mom_delta_pct: momDelta,
        avg_delta_pct: avgDelta,
        top_segment,
      },
      trend,
      dimension_breakdown,
      secondary_breakdown,
      correlation,
      attainment,
    };
  }

  runRca(payload: {
    table_name: string;
    date_col?: string | null;
    metric_col?: string | null;
    granularity: string;
    base_period?: string | null;
    curr_period?: string | null;
    filter_col?: string | null;
    filter_val?: string | null;
  }): RCAResponse {
    const entry = this.tables[payload.table_name];
    if (!entry) throw new Error(`Table '${payload.table_name}' not found.`);
    const hints = entry.meta.column_hints;
    const dateCol = payload.date_col || hints.default_date;
    const metricCol = payload.metric_col || hints.default_metric;
    if (!dateCol || !metricCol) {
      throw new Error("Root Cause Analysis requires a Date column and a Numeric metric.");
    }

    let rows = entry.rows;
    let filter_options: string[] = [];
    if (payload.filter_col && payload.filter_col !== "All") {
      filter_options = Array.from(
        new Set(rows.map((r) => r[payload.filter_col!]).filter(Boolean).map(String))
      ).sort();
      if (payload.filter_val && payload.filter_val !== "All") {
        rows = rows.filter((r) => String(r[payload.filter_col!]) === payload.filter_val);
      }
    }

    const withPeriod = rows
      .map((r) => ({ row: r, period: formatPeriod(r[dateCol], payload.granularity) }))
      .filter((x): x is { row: Row; period: string } => Boolean(x.period));
    const periods = Array.from(new Set(withPeriod.map((x) => x.period))).sort();
    if (periods.length < 2) {
      throw new Error("At least 2 time periods are needed for variance comparison.");
    }

    const curr_p =
      payload.curr_period && periods.includes(payload.curr_period)
        ? payload.curr_period
        : periods[periods.length - 1];
    const currIdx = periods.indexOf(curr_p);
    let base_p =
      payload.base_period && periods.includes(payload.base_period) && payload.base_period !== curr_p
        ? payload.base_period
        : periods[Math.max(currIdx - 1, 0)];
    if (base_p === curr_p) {
      base_p = periods[periods.length - 2];
    }

    const baseRows = withPeriod.filter((x) => x.period === base_p).map((x) => x.row);
    const currRows = withPeriod.filter((x) => x.period === curr_p).map((x) => x.row);

    const sumMetric = (rs: Row[], col: string) =>
      rs.reduce((s, r) => s + (Number(r[col]) || 0), 0);
    const baseTotal = Math.round(sumMetric(baseRows, metricCol) * 100) / 100;
    const currTotal = Math.round(sumMetric(currRows, metricCol) * 100) / 100;
    const netChange = Math.round((currTotal - baseTotal) * 100) / 100;
    const pctChange = baseTotal ? Math.round((netChange / baseTotal) * 10000) / 100 : 0;

    const denom = Math.abs(netChange) || 1;
    const drivers: RCADriver[] = [];
    for (const dim of hints.dim_cols) {
      if (payload.filter_col === dim && payload.filter_val && payload.filter_val !== "All") {
        continue;
      }
      const bMap = new Map<string, number>();
      const cMap = new Map<string, number>();
      baseRows.forEach((r) => {
        const k = String(r[dim] ?? "Unknown");
        bMap.set(k, (bMap.get(k) || 0) + (Number(r[metricCol]) || 0));
      });
      currRows.forEach((r) => {
        const k = String(r[dim] ?? "Unknown");
        cMap.set(k, (cMap.get(k) || 0) + (Number(r[metricCol]) || 0));
      });
      const segs = new Set([...bMap.keys(), ...cMap.keys()]);
      for (const seg of segs) {
        const bv = bMap.get(seg) || 0;
        const cv = cMap.get(seg) || 0;
        const diff = cv - bv;
        drivers.push({
          dimension: dim,
          segment: seg,
          base_val: Math.round(bv * 100) / 100,
          curr_val: Math.round(cv * 100) / 100,
          net_change: Math.round(diff * 100) / 100,
          pct_change: bv ? Math.round((diff / bv) * 10000) / 100 : cv > 0 ? 100 : 0,
          impact_share_pct: Math.round((diff / denom) * 1000) / 10,
        });
      }
    }
    drivers.sort((a, b) => Math.abs(b.net_change) - Math.abs(a.net_change));
    const topDrivers = drivers.slice(0, 20);

    let vp: RCAResponse["volume_price_breakdown"] = null;
    if (hints.default_qty) {
      const q0 = sumMetric(baseRows, hints.default_qty);
      const q1 = sumMetric(currRows, hints.default_qty);
      if (q0 > 0 && q1 > 0) {
        const p0 = baseTotal / q0;
        const p1 = currTotal / q1;
        vp = {
          base_qty: Math.round(q0 * 100) / 100,
          curr_qty: Math.round(q1 * 100) / 100,
          base_unit_rate: Math.round(p0 * 100) / 100,
          curr_unit_rate: Math.round(p1 * 100) / 100,
          volume_effect: Math.round((q1 - q0) * p0 * 100) / 100,
          price_mix_effect: Math.round(q1 * (p1 - p0) * 100) / 100,
        };
      }
    }

    const dir = netChange < 0 ? "dropped" : "grew";
    const summary_bullets = [
      `**Overall ${metricCol}** ${dir} by **${netChange >= 0 ? "+" : ""}${netChange.toLocaleString()}** (${pctChange >= 0 ? "+" : ""}${pctChange}%) from **${base_p}** to **${curr_p}**.`,
    ];
    const recommendations: string[] = [];
    const neg = topDrivers.filter((d) => d.net_change < 0).sort((a, b) => a.net_change - b.net_change)[0];
    const pos = topDrivers.filter((d) => d.net_change > 0).sort((a, b) => b.net_change - a.net_change)[0];

    if (neg) {
      summary_bullets.push(
        `Largest drag: **${neg.dimension} = ${neg.segment}** (${neg.net_change.toLocaleString()}, ${neg.pct_change}%).`
      );
      recommendations.push(
        `Audit **${neg.segment}** (${neg.dimension}) immediately — inspect order volume, discounting, or channel stockouts.`
      );
    }
    if (pos) {
      summary_bullets.push(
        `Bright spot: **${pos.dimension} = ${pos.segment}** grew by **+${pos.net_change.toLocaleString()}** (+${pos.pct_change}%).`
      );
      recommendations.push(
        `Replicate winning playbooks from **${pos.segment}** (${pos.dimension}) across underperforming territories.`
      );
    }
    if (vp) {
      summary_bullets.push(
        `Decomposition: **Volume impact = ${vp.volume_effect >= 0 ? "+" : ""}${vp.volume_effect.toLocaleString()}**, **Price/Mix impact = ${vp.price_mix_effect >= 0 ? "+" : ""}${vp.price_mix_effect.toLocaleString()}**.`
      );
    }

    return {
      periods,
      filter_options,
      metric_col: metricCol,
      date_col: dateCol,
      granularity: payload.granularity,
      base_period: base_p,
      curr_period: curr_p,
      base_total: baseTotal,
      curr_total: currTotal,
      net_change: netChange,
      pct_change: pctChange,
      drivers: topDrivers,
      volume_price_breakdown: vp,
      summary_bullets,
      recommendations,
    };
  }

  runForecast(payload: {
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
  }): ForecastResponse {
    const entry = this.tables[payload.table_name];
    if (!entry) throw new Error(`Table '${payload.table_name}' not found.`);
    const hints = entry.meta.column_hints;
    const dateCol = payload.date_col || hints.default_date;
    const metricCol = payload.metric_col || hints.default_metric;
    if (!dateCol || !metricCol) {
      throw new Error("Forecasting requires a Date column and a Numeric metric.");
    }

    let rows = entry.rows;
    let filter_options: string[] = [];
    if (payload.filter_col && payload.filter_col !== "All") {
      filter_options = Array.from(
        new Set(rows.map((r) => r[payload.filter_col!]).filter(Boolean).map(String))
      ).sort();
      if (payload.filter_val && payload.filter_val !== "All") {
        rows = rows.filter((r) => String(r[payload.filter_col!]) === payload.filter_val);
      }
    }

    const gran = payload.frequency === "W" ? "week" : "month";
    const seriesMap = new Map<string, number>();
    for (const r of rows) {
      const p = formatPeriod(r[dateCol], gran);
      const v = Number(r[metricCol]);
      if (p && Number.isFinite(v)) seriesMap.set(p, (seriesMap.get(p) || 0) + v);
    }
    const keys = Array.from(seriesMap.keys()).sort();
    if (keys.length < 3) throw new Error("At least 3 periods required to forecast.");

    const history = keys.map((k) => ({
      period: gran === "month" ? `${k}-01` : k,
      actual: Math.round((seriesMap.get(k) || 0) * 100) / 100,
    }));

    const ys = history.map((h) => h.actual);
    const n = ys.length;
    const meanY = ys.reduce((s, v) => s + v, 0) / n;
    // Damped trend + seasonal index in browser
    let num = 0;
    let den = 0;
    const mx = (n - 1) / 2;
    ys.forEach((y, i) => {
      num += (i - mx) * (y - meanY);
      den += (i - mx) ** 2;
    });
    const slope = den ? (num / den) * 0.75 : 0;
    const residStd = Math.sqrt(
      ys.reduce((s, y, i) => s + (y - (meanY + slope * (i - mx))) ** 2, 0) / Math.max(n - 2, 1)
    );
    const lastVal = ys[n - 1];
    const anchor = ys.slice(-3).reduce((s, v) => s + v, 0) / Math.min(3, n);

    const lastDate = new Date(`${history[n - 1].period}T00:00:00Z`);
    const forecast = [];
    for (let step = 1; step <= payload.horizon; step++) {
      const d = new Date(lastDate.getTime());
      if (gran === "month") d.setUTCMonth(d.getUTCMonth() + step);
      else d.setUTCDate(d.getUTCDate() + step * 7);

      const damped = anchor * 0.55 + lastVal * 0.45 + slope * step * Math.pow(0.9, step);
      const fVal = Math.max(0, Math.round(damped * 100) / 100);
      const margin = 1.96 * residStd * Math.sqrt(step);
      forecast.push({
        period: d.toISOString().slice(0, 10),
        forecast: fVal,
        lower_95: Math.max(0, Math.round((fVal - margin) * 100) / 100),
        upper_95: Math.round((fVal + margin) * 100) / 100,
      });
    }

    const base_avg = Math.round((forecast.reduce((s, f) => s + f.forecast, 0) / forecast.length) * 100) / 100;
    const recentAvg = ys.slice(-3).reduce((s, v) => s + v, 0) / Math.min(3, n);
    const expected_change_pct = recentAvg
      ? Math.round(((base_avg - recentAvg) / recentAvg) * 10000) / 100
      : 0;

    return {
      metric_col: metricCol,
      date_col: dateCol,
      model_used: "Browser Damped Trend ETS (Demo)",
      frequency: payload.frequency,
      expected_change_pct,
      narrative: `Projected average **${metricCol}** over the next **${payload.horizon}** period(s) is **${base_avg.toLocaleString()}** (${expected_change_pct >= 0 ? "+" : ""}${expected_change_pct}% vs recent 3-period average).`,
      base_avg,
      adj_avg: base_avg,
      adj_factor: 1,
      lift_pct: 0,
      filter_options,
      history,
      forecast,
      adjusted_forecast: forecast,
    };
  }

  askCopilot(question: string): CopilotResponse {
    const q = question.toLowerCase();

    // 1. Target miss query (cross-table join)
    if (
      (q.includes("target") || q.includes("miss")) &&
      this.tables.sales_orders &&
      this.tables.regional_targets
    ) {
      const dash = this.dashboard("sales_orders");
      const regions = dash.attainment?.regions || [];
      const missed = regions
        .filter((r) => r.net_revenue < r.revenue_target)
        .map((r) => ({
          region_name: r.region_name,
          actual_revenue: r.net_revenue,
          revenue_target: r.revenue_target,
          attainment_pct: r.attainment_pct,
          shortfall: r.variance,
        }));
      const rows = missed.length > 0 ? missed : regions;
      return {
        question,
        mode: "browser_deterministic",
        answer_text:
          missed.length > 0
            ? `In **2026-11**, **${missed.length} region(s)** missed their revenue target — led by **${missed[missed.length - 1]?.region_name}** (${missed[missed.length - 1]?.attainment_pct}% attainment).`
            : "All regions met their targets in the latest month.",
        sql_used:
          "WITH monthly AS (SELECT so.region_name, DATE_TRUNC('month', CAST(so.order_date AS DATE)) AS month, ROUND(SUM(so.net_revenue), 2) AS actual_revenue FROM sales_orders so GROUP BY 1,2) SELECT m.region_name, m.actual_revenue, rt.revenue_target, ROUND(m.actual_revenue / rt.revenue_target * 100, 1) AS attainment_pct FROM monthly m LEFT JOIN regional_targets rt ON m.region_name = rt.region_name AND m.month = rt.target_month WHERE m.month = DATE '2026-11-01' AND m.actual_revenue < rt.revenue_target ORDER BY attainment_pct ASC",
        chart_type: "bar",
        x_col: "region_name",
        y_col: "actual_revenue",
        verification_note: "Computed in browser from verified demo tables.",
        warnings: [],
        columns: rows.length > 0 ? Object.keys(rows[0]) : [],
        rows,
        row_count: rows.length,
      };
    }

    // Pick primary table
    const primary =
      this.tables.sales_orders ||
      Object.values(this.tables).sort((a, b) => b.meta.row_count - a.meta.row_count)[0];
    if (!primary) {
      return {
        question,
        mode: "browser_deterministic",
        answer_text: "Please load the sample dataset or upload a CSV file first.",
        sql_used: null,
        chart_type: "table",
        x_col: null,
        y_col: null,
        verification_note: "",
        warnings: [],
        columns: [],
        rows: [],
        row_count: 0,
      };
    }

    const hints = primary.meta.column_hints;
    const metric = hints.default_metric || hints.num_cols[0];

    // 2. Trend query
    if (
      metric &&
      hints.default_date &&
      (q.includes("trend") || q.includes("month") || q.includes("time") || q.includes("over"))
    ) {
      const dash = this.dashboard(primary.meta.table_name, metric);
      const rows = dash.trend.map((t) => ({ month: `${t.period}-01`, total_revenue: t.value }));
      return {
        question,
        mode: "browser_deterministic",
        answer_text: `Showing monthly **${metric}** trajectory across **${rows.length} months** from \`${primary.meta.table_name}\`.`,
        sql_used: `SELECT DATE_TRUNC('month', CAST("${hints.default_date}" AS DATE)) AS month, ROUND(SUM("${metric}"), 2) AS total_revenue FROM "${primary.meta.table_name}" GROUP BY 1 ORDER BY 1 ASC`,
        chart_type: "line",
        x_col: "month",
        y_col: "total_revenue",
        verification_note: "Computed deterministically in browser.",
        warnings: [],
        columns: ["month", "total_revenue"],
        rows,
        row_count: rows.length,
      };
    }

    // 3. Top products / dimension match
    let chosenDim =
      hints.dim_cols.find((d) => q.includes(d.replace(/_/g, " ")) || q.includes(d.split("_")[0])) ||
      (q.includes("product") && hints.dim_cols.find((d) => d.includes("product"))) ||
      hints.dim_cols[0];

    if (chosenDim && metric) {
      const dash = this.dashboard(primary.meta.table_name, metric, chosenDim);
      const limit = q.includes("top 5") ? 5 : 15;
      const rows = dash.dimension_breakdown.slice(0, limit).map((d) => ({
        [chosenDim!]: d.name,
        [`total_${metric}`]: d.value,
        share_pct: d.share_pct,
      }));
      return {
        question,
        mode: "browser_deterministic",
        answer_text: `Top **${chosenDim.replace(/_/g, " ")}** leader is **${rows[0]?.[chosenDim]}** (${rows[0]?.[`total_${metric}`]?.toLocaleString()} · ${rows[0]?.share_pct}% share).`,
        sql_used: `SELECT "${chosenDim}", ROUND(SUM("${metric}"), 2) AS total_${metric} FROM "${primary.meta.table_name}" GROUP BY 1 ORDER BY 2 DESC LIMIT ${limit}`,
        chart_type: "bar",
        x_col: chosenDim,
        y_col: `total_${metric}`,
        verification_note: "Computed deterministically in browser.",
        warnings: [],
        columns: rows.length > 0 ? Object.keys(rows[0]) : [],
        rows,
        row_count: rows.length,
      };
    }

    return {
      question,
      mode: "browser_deterministic",
      answer_text: `Showing preview of \`${primary.meta.table_name}\` (${primary.meta.row_count} rows).`,
      sql_used: `SELECT * FROM "${primary.meta.table_name}" LIMIT 25`,
      chart_type: "table",
      x_col: null,
      y_col: null,
      verification_note: "Browser preview.",
      warnings: [],
      columns: primary.meta.columns.map((c) => c.name),
      rows: primary.rows.slice(0, 25),
      row_count: Math.min(25, primary.rows.length),
    };
  }

  listPins(): PinnedInsight[] {
    try {
      const raw = localStorage.getItem(DEMO_PINS_KEY);
      return raw ? (JSON.parse(raw) as PinnedInsight[]) : [];
    } catch {
      return [];
    }
  }

  createPin(pin: Omit<PinnedInsight, "id" | "created_at">): {
    pin: PinnedInsight;
    pins: PinnedInsight[];
  } {
    const item: PinnedInsight = {
      ...pin,
      id: Math.random().toString(36).slice(2, 10),
      created_at: new Date().toISOString().slice(0, 19),
    };
    const next = [item, ...this.listPins()].slice(0, 20);
    try {
      localStorage.setItem(DEMO_PINS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    return { pin: item, pins: next };
  }

  deletePin(id: string): PinnedInsight[] {
    const next = this.listPins().filter((p) => p.id !== id);
    try {
      localStorage.setItem(DEMO_PINS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    return next;
  }

  buildStarSchema(tableName: string, dateCol?: string | null): {
    files: Array<{ name: string; content: string }>;
    star_tables: StarTableSummary[];
  } {
    const entry = this.tables[tableName];
    if (!entry) throw new Error(`Table '${tableName}' not found.`);
    const hints = entry.meta.column_hints;
    const files: Array<{ name: string; content: string }> = [];
    const star_tables: StarTableSummary[] = [];

    const factRows: Row[] = entry.rows.map((r) => ({ ...r }));
    const factCols: string[] = [];

    if (dateCol && dateCol !== "None") {
      const seenDates = new Set<string>();
      const dimDateRows: Row[] = [];
      for (const r of factRows) {
        const ds = String(r[dateCol] ?? "").slice(0, 10);
        if (ds && !seenDates.has(ds)) {
          seenDates.add(ds);
          const d = new Date(`${ds}T00:00:00Z`);
          if (!Number.isNaN(d.getTime())) {
            dimDateRows.push({
              date_key: Number(ds.replace(/-/g, "")),
              full_date: ds,
              year: d.getUTCFullYear(),
              quarter: `Q${Math.ceil((d.getUTCMonth() + 1) / 3)}`,
              month_num: d.getUTCMonth() + 1,
              year_month: ds.slice(0, 7),
            });
          }
        }
        r.date_key = ds ? Number(ds.replace(/-/g, "")) : 0;
      }
      dimDateRows.sort((a, b) => Number(a.date_key) - Number(b.date_key));
      const dCols = ["date_key", "full_date", "year", "quarter", "month_num", "year_month"];
      star_tables.push({ name: "dim_date", role: "dimension", rows: dimDateRows.length, columns: dCols });
      files.push({ name: "dim_date.csv", content: rowsToCsv(dimDateRows, dCols) });
      factCols.push("date_key");
    }

    for (const dim of hints.dim_cols) {
      const uniq = Array.from(new Set(factRows.map((r) => String(r[dim] ?? "Unknown")))).sort();
      const keyCol = `${dim}_key`;
      const map = new Map<string, number>();
      const dimRows: Row[] = uniq.map((val, i) => {
        map.set(val, i + 1);
        return { [keyCol]: i + 1, [dim]: val };
      });
      factRows.forEach((r) => {
        r[keyCol] = map.get(String(r[dim] ?? "Unknown")) || 0;
      });
      const dimName = `dim_${dim}`;
      star_tables.push({ name: dimName, role: "dimension", rows: dimRows.length, columns: [keyCol, dim] });
      files.push({ name: `${dimName}.csv`, content: rowsToCsv(dimRows, [keyCol, dim]) });
      factCols.push(keyCol);
    }

    const finalFactCols = [...factCols, ...hints.num_cols];
    star_tables.push({
      name: "fact_analytics",
      role: "fact",
      rows: factRows.length,
      columns: finalFactCols,
    });
    files.push({ name: "fact_analytics.csv", content: rowsToCsv(factRows, finalFactCols) });

    return { files, star_tables };
  }

  async exportWorkbookXlsxBlob(): Promise<Blob> {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const summaryRows = [
      { "Executive Summary": "Generated by OpenAnalyst Studio (Browser Engine)" },
      {
        "Executive Summary": `Tables included: ${Object.keys(this.tables).join(", ")}`,
      },
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(summaryRows),
      "Executive Summary"
    );
    for (const t of Object.values(this.tables)) {
      const ws = XLSX.utils.json_to_sheet(t.rows);
      XLSX.utils.book_append_sheet(wb, ws, t.meta.table_name.slice(0, 31));
    }
    const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    return new Blob([out], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  exportWorkbookZipBlob(): Blob {
    const files = Object.values(this.tables).map((t) => ({
      name: `${t.meta.table_name}.csv`,
      content: rowsToCsv(t.rows),
    }));
    return buildZipBlob(files);
  }

  exportStarSchemaZipBlob(tableName: string, dateCol?: string | null): Blob {
    const { files } = this.buildStarSchema(tableName, dateCol);
    return buildZipBlob(files);
  }
}

export const demoStore = new BrowserDemoStore();
