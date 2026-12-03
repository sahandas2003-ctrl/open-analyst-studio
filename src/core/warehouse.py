"""DuckDB unified local warehouse, schema introspection, and semantic glossary."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import duckdb
import pandas as pd
import yaml

from src.core.cleaner import CleanResult, sanitize_identifier
from src.core.config import DEFAULT_DB_PATH, DEFAULT_SEMANTIC_PATH
from src.core.sql_guard import validate_readonly_sql

_META_TABLE = "_oa_table_metadata"


class WarehouseManager:
    """Manages local DuckDB storage, metadata persistence, and safe read queries."""

    def __init__(
        self,
        db_path: Path | str = DEFAULT_DB_PATH,
        semantic_path: Path | str = DEFAULT_SEMANTIC_PATH,
    ) -> None:
        self.db_path = Path(db_path)
        self.semantic_path = Path(semantic_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._ensure_meta_table()

    def _connect(self, read_only: bool = False) -> duckdb.DuckDBPyConnection:
        return duckdb.connect(str(self.db_path), read_only=read_only)

    def _ensure_meta_table(self) -> None:
        with self._connect() as con:
            con.execute(
                f"""
                CREATE TABLE IF NOT EXISTS {_META_TABLE} (
                    table_name VARCHAR PRIMARY KEY,
                    source_label VARCHAR,
                    rows_in INTEGER,
                    rows_out INTEGER,
                    cols_in INTEGER,
                    cols_out INTEGER,
                    actions_json VARCHAR,
                    profile_json VARCHAR,
                    updated_at VARCHAR
                )
                """
            )

    def save_cleaned_table(self, result: CleanResult, source_label: str) -> str:
        """Persist a cleaned Polars DataFrame as a DuckDB table and record cleaning metadata."""
        table = sanitize_identifier(result.table_name)
        arrow_tbl = result.df.to_arrow()
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")

        with self._connect() as con:
            con.register("_tmp_arrow_tbl", arrow_tbl)
            con.execute(f'CREATE OR REPLACE TABLE "{table}" AS SELECT * FROM _tmp_arrow_tbl')
            con.unregister("_tmp_arrow_tbl")

            con.execute(
                f"""
                INSERT OR REPLACE INTO {_META_TABLE}
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    table,
                    source_label,
                    result.rows_in,
                    result.rows_out,
                    result.cols_in,
                    result.cols_out,
                    json.dumps(result.actions),
                    json.dumps(result.profile),
                    now,
                ],
            )

        self.refresh_semantic_layer()
        return table

    def drop_table(self, table_name: str) -> None:
        """Remove a user table and its metadata entry."""
        table = sanitize_identifier(table_name)
        with self._connect() as con:
            con.execute(f'DROP TABLE IF EXISTS "{table}"')
            con.execute(f"DELETE FROM {_META_TABLE} WHERE table_name = ?", [table])
        self.refresh_semantic_layer()

    def list_tables(self) -> list[dict[str, Any]]:
        """Return metadata, columns, and types for all user tables in DuckDB."""
        with self._connect() as con:
            raw_tables = con.execute(
                """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'main'
                  AND table_name NOT LIKE '_oa_%'
                ORDER BY table_name
                """
            ).fetchall()

            meta_rows = con.execute(f"SELECT * FROM {_META_TABLE}").fetchall()
            meta_map = {
                row[0]: {
                    "source_label": row[1],
                    "rows_in": row[2],
                    "rows_out": row[3],
                    "cols_in": row[4],
                    "cols_out": row[5],
                    "actions": json.loads(row[6] or "[]"),
                    "profile": json.loads(row[7] or "[]"),
                    "updated_at": row[8],
                }
                for row in meta_rows
            }

            tables: list[dict[str, Any]] = []
            for (tname,) in raw_tables:
                col_rows = con.execute(f'DESCRIBE "{tname}"').fetchall()
                row_count = con.execute(f'SELECT COUNT(*) FROM "{tname}"').fetchone()[0]
                meta = meta_map.get(tname, {})
                tables.append(
                    {
                        "table_name": tname,
                        "row_count": int(row_count),
                        "columns": [{"name": c[0], "type": c[1]} for c in col_rows],
                        "source_label": meta.get("source_label", "unknown"),
                        "rows_in": meta.get("rows_in", int(row_count)),
                        "actions": meta.get("actions", []),
                        "profile": meta.get("profile", []),
                        "updated_at": meta.get("updated_at", ""),
                    }
                )
            return tables

    def get_table_preview(self, table_name: str, limit: int = 100) -> pd.DataFrame:
        """Return a safe preview DataFrame for the requested table."""
        table = sanitize_identifier(table_name)
        return self.execute_readonly_query(f'SELECT * FROM "{table}" LIMIT {int(limit)}')

    def get_full_table(self, table_name: str) -> pd.DataFrame:
        """Load an entire warehouse table into a pandas DataFrame for deterministic analytics."""
        table = sanitize_identifier(table_name)
        with self._connect(read_only=True) as con:
            return con.execute(f'SELECT * FROM "{table}"').fetchdf()

    def execute_readonly_query(self, sql: str, default_limit: int = 1000) -> pd.DataFrame:
        """Validate SQL as strictly read-only via sqlglot and execute in DuckDB."""
        safe_sql = validate_readonly_sql(sql, dialect="duckdb", default_limit=default_limit)
        with self._connect(read_only=True) as con:
            return con.execute(safe_sql).fetchdf()

    def get_schema_prompt_context(self) -> str:
        """Format compact table schemas + semantic glossary + join hints for AI Text-to-SQL prompts."""
        tables = self.list_tables()
        if not tables:
            return "No tables loaded yet."

        lines: list[str] = ["DuckDB Warehouse Tables:"]
        for tbl in tables:
            cols = ", ".join(f"{c['name']} ({c['type']})" for c in tbl["columns"])
            lines.append(f"- {tbl['table_name']} [{tbl['row_count']} rows]: {cols}")

        semantic = self.load_semantic_layer()
        if semantic.get("kpis"):
            lines.append("\nBusiness KPI Definitions:")
            for kpi_name, kpi_def in semantic["kpis"].items():
                lines.append(f"- {kpi_name}: {kpi_def}")

        relationships = semantic.get("relationships", [])
        if relationships:
            lines.append("\nTable Relationships (use for JOINs):")
            for rel in relationships:
                lines.append(
                    f"- {rel['name']}: {rel['left_table']}.{rel['left_column']} "
                    f"{rel.get('join_type', 'JOIN')} {rel['right_table']}.{rel['right_column']}"
                    + (f" AND {rel['date_condition']}" if rel.get("date_condition") else "")
                    + f" — {rel['description']}"
                )
            lines.append("\nJOIN Hints:")
            lines.append('- To compare actual vs target by region/month: JOIN sales_orders.region_name = regional_targets.region_name')
            lines.append("- AND DATE_TRUNC('month', sales_orders.order_date) = regional_targets.target_month")
            lines.append("- Always qualify columns with table alias when joining (e.g., so.net_revenue, rt.revenue_target).")
            lines.append("- Use LEFT JOIN so regions with sales but no target still appear.")

        return "\n".join(lines)

    def load_semantic_layer(self) -> dict[str, Any]:
        """Load semantic_layer.yaml if present."""
        if not self.semantic_path.exists():
            return {"tables": {}, "kpis": {}}
        data = yaml.safe_load(self.semantic_path.read_text(encoding="utf-8")) or {}
        return data

    def save_semantic_layer(self, data: dict[str, Any]) -> None:
        """Persist edited semantic_layer.yaml."""
        self.semantic_path.parent.mkdir(parents=True, exist_ok=True)
        self.semantic_path.write_text(yaml.safe_dump(data, sort_keys=False), encoding="utf-8")

    def refresh_semantic_layer(self) -> dict[str, Any]:
        """Auto-generate or update semantic_layer.yaml while preserving manual KPI edits."""
        existing = self.load_semantic_layer()
        tables = self.list_tables()

        semantic: dict[str, Any] = {
            "tables": existing.get("tables", {}),
            "kpis": existing.get("kpis", {}),
        }

        active_names = {t["table_name"] for t in tables}
        semantic["tables"] = {k: v for k, v in semantic["tables"].items() if k in active_names}

        for tbl in tables:
            tname = tbl["table_name"]
            prev_tbl = semantic["tables"].get(tname, {})
            prev_cols = prev_tbl.get("columns", {})
            col_roles: dict[str, dict[str, str]] = {}
            for col in tbl["columns"]:
                cname = col["name"]
                ctype = col["type"].upper()
                if cname in prev_cols:
                    col_roles[cname] = prev_cols[cname]
                    continue
                if "DATE" in ctype or "TIME" in ctype:
                    role = "date"
                elif cname.endswith("_id") or cname == "id":
                    role = "identifier"
                elif any(num in ctype for num in ("INT", "DOUBLE", "FLOAT", "DECIMAL", "BIGINT")):
                    role = "metric"
                else:
                    role = "dimension"
                col_roles[cname] = {"type": col["type"], "role": role, "description": ""}

            semantic["tables"][tname] = {"columns": col_roles}

        if not semantic["kpis"] and tables:
            semantic["kpis"] = {
                "Total Revenue": "SUM(net_revenue)",
                "Gross Profit": "SUM(net_revenue - total_cost)",
                "Gross Margin %": "(SUM(net_revenue - total_cost) / NULLIF(SUM(net_revenue), 0)) * 100",
            }

        self.save_semantic_layer(semantic)
        return semantic
