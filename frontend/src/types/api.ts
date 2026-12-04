export type WorkspaceView =
  | "dashboard"
  | "data"
  | "rca"
  | "forecast"
  | "copilot"
  | "export";

export interface ColumnDef {
  name: string;
  type: string;
}

export interface ColumnProfile {
  column: string;
  dtype: string;
  null_count: number;
  null_pct: number;
  unique_count: number;
  samples: string;
}

export interface ColumnHints {
  date_cols: string[];
  num_cols: string[];
  dim_cols: string[];
  default_date: string | null;
  default_metric: string | null;
  default_qty: string | null;
  default_disc: string | null;
}

export interface TableMeta {
  table_name: string;
  row_count: number;
  columns: ColumnDef[];
  source_label: string;
  rows_in: number;
  actions: string[];
  profile: ColumnProfile[];
  updated_at: string;
  health_pct: number;
  column_hints: ColumnHints;
}

export interface HealthResponse {
  status: string;
  app: string;
  ollama: {
    online: boolean;
    models: string[];
    default_model: string;
    base_url: string;
    message: string;
  };
  mssql: {
    drivers: string[];
    default_driver: string;
    default_server: string;
    default_database: string;
    default_trusted: boolean;
  };
  workspace: {
    table_count: number;
    total_rows: number;
    avg_health: number;
  };
}

export interface DashboardResponse {
  table_name: string;
  source_label: string;
  column_hints: ColumnHints;
  active_metric: string | null;
  active_dim: string | null;
  secondary_dim: string | null;
  kpis: {
    total_value: number;
    avg_value: number;
    median_value: number;
    clean_records: number;
    column_count: number;
    health_pct: number;
    mom_delta_pct: number | null;
    avg_delta_pct: number | null;
    top_segment: {
      name: string;
      value: number;
      share_pct: number;
    };
  };
  trend: Array<{ period: string; value: number }>;
  dimension_breakdown: Array<{ name: string; value: number; share_pct: number }>;
  secondary_breakdown: Array<{ name: string; value: number }>;
  correlation: {
    columns: string[];
    points: Array<[number, number, number | null]>;
  } | null;
  attainment: {
    period: string;
    total_actual: number;
    total_target: number;
    overall_pct: number;
    regions: Array<{
      region_name: string;
      net_revenue: number;
      revenue_target: number;
      attainment_pct: number | null;
      variance: number;
    }>;
  } | null;
}

export interface RCADriver {
  dimension: string;
  segment: string;
  base_val: number;
  curr_val: number;
  net_change: number;
  pct_change: number;
  impact_share_pct: number;
}

export interface RCAResponse {
  periods: string[];
  filter_options: string[];
  metric_col: string;
  date_col: string;
  granularity: string;
  base_period: string;
  curr_period: string;
  base_total: number;
  curr_total: number;
  net_change: number;
  pct_change: number;
  drivers: RCADriver[];
  volume_price_breakdown: {
    base_qty: number;
    curr_qty: number;
    base_unit_rate: number;
    curr_unit_rate: number;
    volume_effect: number;
    price_mix_effect: number;
  } | null;
  summary_bullets: string[];
  recommendations: string[];
}

export interface ForecastPoint {
  period: string;
  forecast: number;
  lower_95: number;
  upper_95: number;
}

export interface ForecastResponse {
  metric_col: string;
  date_col: string;
  model_used: string;
  frequency: string;
  expected_change_pct: number;
  narrative: string;
  base_avg: number;
  adj_avg: number;
  adj_factor: number;
  lift_pct: number;
  filter_options: string[];
  history: Array<{ period: string; actual: number }>;
  forecast: ForecastPoint[];
  adjusted_forecast: ForecastPoint[];
}

export interface CopilotResponse {
  question: string;
  mode: string;
  answer_text: string;
  sql_used: string | null;
  chart_type: "bar" | "line" | "table";
  x_col: string | null;
  y_col: string | null;
  verification_note: string;
  warnings: string[];
  columns: string[];
  rows: Array<Record<string, unknown>>;
  row_count: number;
}

export interface PinnedInsight {
  id: string;
  label: string;
  mode: string;
  answer_text: string;
  sql_used: string | null;
  chart_type: "bar" | "line" | "table";
  x_col: string | null;
  y_col: string | null;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  created_at: string;
}

export interface StarTableSummary {
  name: string;
  role: "fact" | "dimension";
  rows: number;
  columns: string[];
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "error" | "info" | "warning";
}
