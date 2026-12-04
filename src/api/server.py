"""High-performance Starlette REST API & SPA host for OpenAnalyst Studio.

Exposes 100% of OpenAnalyst's local-first Polars, DuckDB, RCA, Holt-Winters Forecasting,
Ollama Text-to-SQL, SQL Server ODBC, and Power BI/Excel Export capabilities over clean JSON
endpoints while serving the compiled React/Vite web frontend.
"""

from __future__ import annotations

import json
import math
import os
import sys
import threading
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

# Ensure repo root is importable when launched via `python -m src.api.server` or `uvicorn`
REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

import numpy as np
import pandas as pd
import uvicorn
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from sample_data.generate_demo import generate_demo_workbook
from src.core.ai_analyst import answer_question, check_ollama_status
from src.core.charts import scenario_forecast_frame
from src.core.cleaner import clean_dataframe, load_file_tables, sanitize_identifier
from src.core.config import AppConfig
from src.core.exporter import (
    build_star_schema_tables,
    export_clean_excel_bytes,
    export_star_schema_files,
)
from src.core.forecaster import run_forecast
from src.core.rca_engine import list_available_periods, run_root_cause_analysis
from src.core.sql_server import (
    SQLServerConfig,
    extract_sql_server_table,
    list_odbc_drivers,
    list_sql_server_tables,
    test_sql_server_connection,
)
from src.core.warehouse import WarehouseManager

FRONTEND_DIST_DIR = REPO_ROOT / "frontend" / "dist"
_WH_LOCK = threading.RLock()


# ---------------------------------------------------------------------------
# Helpers: JSON sanitization & column heuristics
# ---------------------------------------------------------------------------


def _json_safe(value: Any) -> Any:
    """Recursively convert pandas/numpy/date/NaN values into strict RFC-8259 JSON types."""
    if value is None:
        return None
    if isinstance(value, (bool, np.bool_)):
        return bool(value)
    if isinstance(value, (int, np.integer)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        fval = float(value)
        return None if (math.isnan(fval) or math.isinf(fval)) else fval
    if isinstance(value, (pd.Timestamp, datetime, date)):
        return value.isoformat()[:10] if isinstance(value, date) and not isinstance(value, datetime) else value.isoformat()
    if isinstance(value, dict):
        return {str(k): _json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(v) for v in value]
    try:
        if pd.isna(value):
            return None
    except Exception:
        pass
    return str(value) if not isinstance(value, str) else value


def _df_to_records(df: pd.DataFrame | None, limit: int = 200) -> list[dict[str, Any]]:
    """Convert a DataFrame into JSON-safe row dictionaries."""
    if df is None or df.empty:
        return []
    sliced = df.head(limit)
    records = sliced.to_dict(orient="records")
    return [_json_safe(row) for row in records]


def _safe_json_response(payload: Any, status_code: int = 200) -> JSONResponse:
    """Return a JSONResponse with strict NaN-free serialization."""
    return JSONResponse(_json_safe(payload), status_code=status_code)


def _guess_columns(table_meta: dict[str, Any], df_sample: pd.DataFrame | None = None) -> dict[str, Any]:
    """Identify date, numeric metrics, and useful categorical dimensions."""
    cols = table_meta.get("columns", [])
    date_cols = [c["name"] for c in cols if "DATE" in c["type"].upper() or "TIME" in c["type"].upper()]
    num_cols = [
        c["name"]
        for c in cols
        if any(k in c["type"].upper() for k in ("INT", "DOUBLE", "FLOAT", "DECIMAL", "BIGINT"))
    ]
    raw_dim_cols = [
        c["name"]
        for c in cols
        if c["name"] not in date_cols and c["name"] not in num_cols and not c["name"].endswith("_id")
    ]

    # Prioritize business-friendly dimensions with reasonable cardinality when preview is available
    if df_sample is not None and not df_sample.empty:
        ranked_dims: list[tuple[int, str]] = []
        priority_tokens = ("region", "category", "channel", "segment", "type", "location", "product", "rating")
        for d in raw_dim_cols:
            if d not in df_sample.columns:
                continue
            nunique = int(df_sample[d].nunique(dropna=True))
            if nunique <= 1:
                continue
            score = 0 if any(tok in d.lower() for tok in priority_tokens) else 1
            if nunique > 100:
                score += 2
            ranked_dims.append((score, d))
        ranked_dims.sort(key=lambda item: (item[0], item[1]))
        dim_cols = [d for _, d in ranked_dims] if ranked_dims else raw_dim_cols
    else:
        dim_cols = raw_dim_cols

    default_metric = next(
        (c for c in num_cols if any(k in c.lower() for k in ("revenue", "sales", "amount", "profit", "price", "cost"))),
        num_cols[0] if num_cols else None,
    )
    default_qty = next((c for c in num_cols if any(k in c.lower() for k in ("qty", "quantity", "units", "sold"))), None)
    default_disc = next((c for c in num_cols if "discount" in c.lower()), None)

    return {
        "date_cols": date_cols,
        "num_cols": num_cols,
        "dim_cols": dim_cols,
        "default_date": date_cols[0] if date_cols else None,
        "default_metric": default_metric,
        "default_qty": default_qty,
        "default_disc": default_disc,
    }


def _compute_table_health(table_meta: dict[str, Any]) -> float:
    """Compute real completeness health percentage from column quality profile."""
    profile = table_meta.get("profile") or []
    if not profile:
        return 100.0
    avg_null_pct = sum(float(col.get("null_pct", 0.0)) for col in profile) / len(profile)
    return round(max(0.0, min(100.0, 100.0 - avg_null_pct)), 1)


def _get_runtime(request: Request) -> tuple[AppConfig, WarehouseManager]:
    cfg: AppConfig = request.app.state.config
    wh = WarehouseManager(db_path=cfg.db_path, semantic_path=cfg.semantic_path)
    return cfg, wh


def _pins_path(cfg: AppConfig) -> Path:
    return cfg.db_path.parent / "pinned_items.json"


def _load_pins(cfg: AppConfig) -> list[dict[str, Any]]:
    path = _pins_path(cfg)
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _save_pins(cfg: AppConfig, pins: list[dict[str, Any]]) -> None:
    path = _pins_path(cfg)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(_json_safe(pins), indent=2), encoding="utf-8")


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------


async def api_health(request: Request) -> Response:
    cfg, wh = _get_runtime(request)

    def _collect() -> dict[str, Any]:
        with _WH_LOCK:
            tables = wh.list_tables()
        ollama_online, ollama_models, ollama_msg = check_ollama_status(cfg.ollama_base_url)
        try:
            drivers = list_odbc_drivers()
        except Exception:
            drivers = []

        total_rows = sum(t["row_count"] for t in tables)
        health_scores = [_compute_table_health(t) for t in tables]
        avg_health = round(sum(health_scores) / len(health_scores), 1) if health_scores else 100.0
        return {
            "status": "ok",
            "app": "OpenAnalyst Studio",
            "ollama": {
                "online": ollama_online,
                "models": ollama_models,
                "default_model": cfg.ollama_model,
                "base_url": cfg.ollama_base_url,
                "message": ollama_msg,
            },
            "mssql": {
                "drivers": drivers,
                "default_driver": cfg.mssql_driver,
                "default_server": cfg.mssql_server,
                "default_database": cfg.mssql_database,
                "default_trusted": cfg.mssql_trusted_connection,
            },
            "workspace": {
                "table_count": len(tables),
                "total_rows": total_rows,
                "avg_health": avg_health,
            },
        }

    return _safe_json_response(await run_in_threadpool(_collect))


async def api_list_tables(request: Request) -> Response:
    _, wh = _get_runtime(request)

    def _collect() -> list[dict[str, Any]]:
        with _WH_LOCK:
            tables = wh.list_tables()
            enriched: list[dict[str, Any]] = []
            for t in tables:
                sample = wh.get_table_preview(t["table_name"], limit=200)
                enriched.append(
                    {
                        **t,
                        "health_pct": _compute_table_health(t),
                        "column_hints": _guess_columns(t, sample),
                    }
                )
            return enriched

    return _safe_json_response({"tables": await run_in_threadpool(_collect)})


async def api_table_preview(request: Request) -> Response:
    _, wh = _get_runtime(request)
    table_name = sanitize_identifier(request.path_params["table_name"])
    limit = min(max(int(request.query_params.get("limit", 50)), 1), 500)

    def _collect() -> dict[str, Any]:
        with _WH_LOCK:
            tables = wh.list_tables()
            meta = next((t for t in tables if t["table_name"] == table_name), None)
            if not meta:
                raise KeyError(f"Table '{table_name}' not found.")
            df = wh.get_table_preview(table_name, limit=limit)
        return {
            "table": {
                **meta,
                "health_pct": _compute_table_health(meta),
                "column_hints": _guess_columns(meta, df),
            },
            "columns": list(df.columns),
            "rows": _df_to_records(df, limit=limit),
        }

    try:
        return _safe_json_response(await run_in_threadpool(_collect))
    except KeyError as exc:
        return _safe_json_response({"error": str(exc)}, status_code=404)


async def api_delete_table(request: Request) -> Response:
    _, wh = _get_runtime(request)
    table_name = sanitize_identifier(request.path_params["table_name"])

    def _drop() -> None:
        with _WH_LOCK:
            wh.drop_table(table_name)

    await run_in_threadpool(_drop)
    return _safe_json_response({"deleted": table_name})


async def api_load_demo(request: Request) -> Response:
    _, wh = _get_runtime(request)

    def _load() -> dict[str, Any]:
        demo_path = generate_demo_workbook()
        raw_sheets = load_file_tables(demo_path, demo_path.name)
        results = []
        with _WH_LOCK:
            for sheet_name, pl_df in raw_sheets.items():
                cleaned = clean_dataframe(pl_df, sheet_name)
                saved_name = wh.save_cleaned_table(cleaned, source_label="demo:company_sales_demo.xlsx")
                results.append(
                    {
                        "table_name": saved_name,
                        "rows_in": cleaned.rows_in,
                        "rows_out": cleaned.rows_out,
                        "cols_out": cleaned.cols_out,
                        "actions": cleaned.actions,
                    }
                )
        return {"loaded": results, "message": f"Loaded {len(results)} demo tables."}

    return _safe_json_response(await run_in_threadpool(_load))


async def api_upload_files(request: Request) -> Response:
    _, wh = _get_runtime(request)
    form = await request.form()
    files = form.getlist("files")
    if not files:
        return _safe_json_response({"error": "No files uploaded."}, status_code=400)

    loaded_payload: list[tuple[str, bytes]] = []
    for item in files:
        filename = getattr(item, "filename", None) or "upload.csv"
        raw_bytes = await item.read()
        loaded_payload.append((filename, raw_bytes))

    def _ingest() -> dict[str, Any]:
        ingested: list[dict[str, Any]] = []
        errors: list[dict[str, str]] = []
        with _WH_LOCK:
            for filename, raw_bytes in loaded_payload:
                try:
                    sheet_map = load_file_tables(raw_bytes, filename)
                    for tname, raw_pl in sheet_map.items():
                        cleaned = clean_dataframe(raw_pl, tname)
                        saved_name = wh.save_cleaned_table(cleaned, source_label=f"file:{filename}")
                        ingested.append(
                            {
                                "filename": filename,
                                "table_name": saved_name,
                                "rows_in": cleaned.rows_in,
                                "rows_out": cleaned.rows_out,
                                "cols_out": cleaned.cols_out,
                                "actions": cleaned.actions,
                            }
                        )
                except Exception as exc:
                    errors.append({"filename": filename, "error": str(exc)})
        return {"ingested": ingested, "errors": errors}

    result = await run_in_threadpool(_ingest)
    status = 400 if (not result["ingested"] and result["errors"]) else 200
    return _safe_json_response(result, status_code=status)


async def api_mssql_test(request: Request) -> Response:
    body = await request.json()
    cfg_sql = SQLServerConfig(
        server=str(body.get("server", "")),
        database=str(body.get("database", "")),
        driver=str(body.get("driver", "SQL Server")),
        trusted_connection=bool(body.get("trusted_connection", True)),
        username=str(body.get("username", "")),
        password=str(body.get("password", "")),
    )
    ok, msg = await run_in_threadpool(test_sql_server_connection, cfg_sql)
    return _safe_json_response({"ok": ok, "message": msg}, status_code=200 if ok else 400)


async def api_mssql_tables(request: Request) -> Response:
    body = await request.json()
    cfg_sql = SQLServerConfig(
        server=str(body.get("server", "")),
        database=str(body.get("database", "")),
        driver=str(body.get("driver", "SQL Server")),
        trusted_connection=bool(body.get("trusted_connection", True)),
        username=str(body.get("username", "")),
        password=str(body.get("password", "")),
    )
    try:
        tables = await run_in_threadpool(list_sql_server_tables, cfg_sql)
        return _safe_json_response({"tables": tables})
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def api_mssql_import(request: Request) -> Response:
    _, wh = _get_runtime(request)
    body = await request.json()
    selected = body.get("tables", [])
    if not selected:
        return _safe_json_response({"error": "No tables selected."}, status_code=400)
    row_limit = int(body.get("row_limit") or 0) or None
    cfg_sql = SQLServerConfig(
        server=str(body.get("server", "")),
        database=str(body.get("database", "")),
        driver=str(body.get("driver", "SQL Server")),
        trusted_connection=bool(body.get("trusted_connection", True)),
        username=str(body.get("username", "")),
        password=str(body.get("password", "")),
    )

    def _import() -> list[dict[str, Any]]:
        imported = []
        for full_name in selected:
            sch, tname = str(full_name).split(".", 1)
            clean_name, raw_pl = extract_sql_server_table(cfg_sql, sch, tname, row_limit=row_limit)
            cleaned = clean_dataframe(raw_pl, clean_name)
            with _WH_LOCK:
                saved = wh.save_cleaned_table(cleaned, source_label=f"mssql:{full_name}")
            imported.append(
                {
                    "table_name": saved,
                    "rows_in": cleaned.rows_in,
                    "rows_out": cleaned.rows_out,
                    "actions": cleaned.actions,
                }
            )
        return imported

    try:
        imported = await run_in_threadpool(_import)
        return _safe_json_response({"imported": imported})
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def api_get_semantic(request: Request) -> Response:
    _, wh = _get_runtime(request)
    data = await run_in_threadpool(wh.load_semantic_layer)
    return _safe_json_response(data)


async def api_put_semantic(request: Request) -> Response:
    _, wh = _get_runtime(request)
    body = await request.json()
    kpis = body.get("kpis", {})
    if not isinstance(kpis, dict):
        return _safe_json_response({"error": "kpis must be an object mapping name -> SQL expression"}, status_code=400)

    def _save() -> dict[str, Any]:
        with _WH_LOCK:
            data = wh.load_semantic_layer()
            data["kpis"] = {
                str(k).strip(): str(v).strip()
                for k, v in kpis.items()
                if str(k).strip() and str(v).strip()
            }
            wh.save_semantic_layer(data)
            return data

    return _safe_json_response(await run_in_threadpool(_save))


async def api_dashboard(request: Request) -> Response:
    _, wh = _get_runtime(request)
    table_name = sanitize_identifier(request.path_params["table_name"])
    req_metric = request.query_params.get("metric_col")
    req_dim = request.query_params.get("dim_col")

    def _build() -> dict[str, Any]:
        with _WH_LOCK:
            tables = wh.list_tables()
            meta = next((t for t in tables if t["table_name"] == table_name), None)
            if not meta:
                raise KeyError(f"Table '{table_name}' not found.")
            df = wh.get_full_table(table_name)

        hints = _guess_columns(meta, df.head(200))
        num_cols: list[str] = hints["num_cols"]
        dim_cols: list[str] = hints["dim_cols"]
        date_cols: list[str] = hints["date_cols"]

        metric_col = req_metric if req_metric in num_cols else hints["default_metric"]
        dim_col = req_dim if req_dim in dim_cols else (dim_cols[0] if dim_cols else None)
        secondary_dim = next((d for d in dim_cols if d != dim_col), None)
        date_col = hints["default_date"]

        clean_records = int(len(df))
        health_pct = _compute_table_health(meta)

        total_val = 0.0
        avg_val = 0.0
        median_val = 0.0
        mom_delta_pct: float | None = None
        avg_delta_pct: float | None = None
        trend_series: list[dict[str, Any]] = []

        if metric_col and metric_col in df.columns:
            num_series = pd.to_numeric(df[metric_col], errors="coerce").dropna()
            if not num_series.empty:
                total_val = round(float(num_series.sum()), 2)
                avg_val = round(float(num_series.mean()), 2)
                median_val = round(float(num_series.median()), 2)

            if date_col and date_col in df.columns:
                tmp = df[[date_col, metric_col]].copy()
                tmp[metric_col] = pd.to_numeric(tmp[metric_col], errors="coerce").fillna(0.0)
                tmp["_m"] = pd.to_datetime(tmp[date_col], errors="coerce").dt.to_period("M").dt.start_time
                agg = tmp.dropna(subset=["_m"]).groupby("_m", as_index=False)[metric_col].sum().sort_values("_m")
                if not agg.empty:
                    trend_series = [
                        {"period": row["_m"].strftime("%Y-%m"), "value": round(float(row[metric_col]), 2)}
                        for _, row in agg.iterrows()
                    ]
                    if len(agg) >= 2:
                        prev = float(agg[metric_col].iloc[-2])
                        curr = float(agg[metric_col].iloc[-1])
                        if prev != 0:
                            mom_delta_pct = round(((curr - prev) / abs(prev)) * 100.0, 1)
                    hist_mean = float(agg[metric_col].mean())
                    if hist_mean != 0:
                        avg_delta_pct = round(((float(agg[metric_col].iloc[-1]) - hist_mean) / abs(hist_mean)) * 100.0, 1)

        dim_breakdown: list[dict[str, Any]] = []
        top_segment = {"name": "-", "value": 0.0, "share_pct": 0.0}
        if dim_col and dim_col in df.columns:
            work_dim = df.copy()
            work_dim[dim_col] = work_dim[dim_col].fillna("Unknown").astype(str)
            if metric_col and metric_col in work_dim.columns:
                work_dim["__m"] = pd.to_numeric(work_dim[metric_col], errors="coerce").fillna(0.0)
                grp = work_dim.groupby(dim_col, as_index=False)["__m"].sum().sort_values("__m", ascending=False)
            else:
                grp = work_dim.groupby(dim_col, as_index=False).size().rename(columns={"size": "__m"}).sort_values("__m", ascending=False)
            grp_total = float(grp["__m"].sum()) or 1.0
            for _, row in grp.head(12).iterrows():
                val = round(float(row["__m"]), 2)
                dim_breakdown.append(
                    {
                        "name": str(row[dim_col]),
                        "value": val,
                        "share_pct": round((val / grp_total) * 100.0, 1),
                    }
                )
            if dim_breakdown:
                top_segment = dim_breakdown[0]

        secondary_breakdown: list[dict[str, Any]] = []
        if secondary_dim and secondary_dim in df.columns and metric_col and metric_col in df.columns:
            work_sec = df.copy()
            work_sec[secondary_dim] = work_sec[secondary_dim].fillna("Unknown").astype(str)
            work_sec["__m"] = pd.to_numeric(work_sec[metric_col], errors="coerce").fillna(0.0)
            sgrp = work_sec.groupby(secondary_dim, as_index=False)["__m"].sum().sort_values("__m", ascending=False)
            for _, row in sgrp.head(10).iterrows():
                secondary_breakdown.append(
                    {"name": str(row[secondary_dim]), "value": round(float(row["__m"]), 2)}
                )

        # Numeric correlation matrix when >= 2 numeric columns
        correlation: dict[str, Any] | None = None
        if len(num_cols) >= 2:
            corr_cols = [c for c in num_cols if c in df.columns][:8]
            corr_df = df[corr_cols].apply(pd.to_numeric, errors="coerce").corr().round(2)
            if not corr_df.empty:
                points = []
                for i, rname in enumerate(corr_df.index):
                    for j, cname in enumerate(corr_df.columns):
                        val = corr_df.iloc[i, j]
                        points.append([j, i, None if pd.isna(val) else float(val)])
                correlation = {
                    "columns": [str(c) for c in corr_df.columns],
                    "points": points,
                }

        # Regional Target vs Actual Attainment (when sales_orders & regional_targets are both present)
        attainment: dict[str, Any] | None = None
        table_name_set = {t["table_name"] for t in tables}
        if "sales_orders" in table_name_set and "regional_targets" in table_name_set:
            try:
                with _WH_LOCK:
                    df_sales = wh.get_full_table("sales_orders")
                    df_targets = wh.get_full_table("regional_targets")
                sales_work = df_sales.copy()
                sales_work["_m"] = pd.to_datetime(sales_work["order_date"], errors="coerce").dt.to_period("M").dt.start_time
                latest_month = sales_work["_m"].max()
                latest_sales = sales_work[sales_work["_m"] == latest_month]

                tgt_work = df_targets.copy()
                tgt_work["_m"] = pd.to_datetime(tgt_work["target_month"], errors="coerce").dt.to_period("M").dt.start_time
                latest_targets = tgt_work[tgt_work["_m"] == latest_month]

                att = (
                    latest_sales.groupby("region_name", as_index=False)["net_revenue"]
                    .sum()
                    .merge(
                        latest_targets.groupby("region_name", as_index=False)["revenue_target"].sum(),
                        on="region_name",
                        how="outer",
                    )
                    .fillna({"net_revenue": 0.0, "revenue_target": 0.0})
                )
                att["attainment_pct"] = (att["net_revenue"] / att["revenue_target"].replace(0, pd.NA) * 100).round(1)
                att["variance"] = (att["net_revenue"] - att["revenue_target"]).round(2)
                att = att.sort_values("net_revenue", ascending=False)
                tot_actual = round(float(att["net_revenue"].sum()), 2)
                tot_target = round(float(att["revenue_target"].sum()), 2)
                overall_pct = round((tot_actual / tot_target * 100.0) if tot_target else 0.0, 1)
                attainment = {
                    "period": latest_month.strftime("%Y-%m"),
                    "total_actual": tot_actual,
                    "total_target": tot_target,
                    "overall_pct": overall_pct,
                    "regions": _df_to_records(att, limit=30),
                }
            except Exception:
                attainment = None

        return {
            "table_name": table_name,
            "source_label": meta.get("source_label", "unknown"),
            "column_hints": hints,
            "active_metric": metric_col,
            "active_dim": dim_col,
            "secondary_dim": secondary_dim,
            "kpis": {
                "total_value": total_val,
                "avg_value": avg_val,
                "median_value": median_val,
                "clean_records": clean_records,
                "column_count": len(meta.get("columns", [])),
                "health_pct": health_pct,
                "mom_delta_pct": mom_delta_pct,
                "avg_delta_pct": avg_delta_pct,
                "top_segment": top_segment,
            },
            "trend": trend_series,
            "dimension_breakdown": dim_breakdown,
            "secondary_breakdown": secondary_breakdown,
            "correlation": correlation,
            "attainment": attainment,
        }

    try:
        return _safe_json_response(await run_in_threadpool(_build))
    except KeyError as exc:
        return _safe_json_response({"error": str(exc)}, status_code=404)


async def api_rca(request: Request) -> Response:
    _, wh = _get_runtime(request)
    body = await request.json()
    table_name = sanitize_identifier(str(body.get("table_name", "")))
    granularity = str(body.get("granularity", "month"))
    filter_col = body.get("filter_col")
    filter_val = body.get("filter_val") or "All"

    def _run() -> dict[str, Any]:
        with _WH_LOCK:
            tables = wh.list_tables()
            meta = next((t for t in tables if t["table_name"] == table_name), None)
            if not meta:
                raise KeyError(f"Table '{table_name}' not found.")
            df = wh.get_full_table(table_name)

        hints = _guess_columns(meta, df.head(200))
        date_col = body.get("date_col") or hints["default_date"]
        metric_col = body.get("metric_col") or hints["default_metric"]
        if not date_col or not metric_col:
            raise ValueError("Root Cause Analysis requires at least one Date column and one Numeric column.")

        periods = list_available_periods(df, date_col, granularity)
        if len(periods) < 2:
            raise ValueError("At least 2 distinct time periods are needed for variance comparison.")

        curr_p = body.get("curr_period") if body.get("curr_period") in periods else periods[-1]
        base_default = periods[max(periods.index(curr_p) - 1, 0)]
        base_p = body.get("base_period") if body.get("base_period") in periods else base_default
        if base_p == curr_p:
            base_p = periods[max(periods.index(curr_p) - 1, 0)]
            if base_p == curr_p and len(periods) >= 2:
                base_p = periods[-2]
                curr_p = periods[-1]

        res = run_root_cause_analysis(
            df,
            date_col=date_col,
            metric_col=metric_col,
            granularity=granularity,
            base_period=base_p,
            curr_period=curr_p,
            quantity_col=hints["default_qty"],
            discount_col=hints["default_disc"],
            filter_col=None if not filter_col or filter_col == "All" else filter_col,
            filter_val=filter_val,
        )

        filter_options: list[str] = []
        if filter_col and filter_col != "All" and filter_col in df.columns:
            filter_options = sorted(df[filter_col].dropna().astype(str).unique().tolist())

        return {
            "periods": periods,
            "filter_options": filter_options,
            "metric_col": res.metric_col,
            "date_col": res.date_col,
            "granularity": res.granularity,
            "base_period": res.base_period,
            "curr_period": res.curr_period,
            "base_total": res.base_total,
            "curr_total": res.curr_total,
            "net_change": res.net_change,
            "pct_change": res.pct_change,
            "drivers": _df_to_records(res.drivers_df, limit=50),
            "volume_price_breakdown": res.volume_price_breakdown,
            "summary_bullets": res.summary_bullets,
            "recommendations": res.recommendations,
        }

    try:
        return _safe_json_response(await run_in_threadpool(_run))
    except KeyError as exc:
        return _safe_json_response({"error": str(exc)}, status_code=404)
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def api_forecast(request: Request) -> Response:
    _, wh = _get_runtime(request)
    body = await request.json()
    table_name = sanitize_identifier(str(body.get("table_name", "")))
    frequency = str(body.get("frequency", "M"))
    horizon = max(1, min(int(body.get("horizon", 3)), 24))
    filter_col = body.get("filter_col")
    filter_val = body.get("filter_val") or "All"

    price_recovery = float(body.get("price_recovery", 0.0))
    volume_recovery = float(body.get("volume_recovery", 0.0))
    discount_reduction = float(body.get("discount_reduction", 0.0))

    def _run() -> dict[str, Any]:
        with _WH_LOCK:
            tables = wh.list_tables()
            meta = next((t for t in tables if t["table_name"] == table_name), None)
            if not meta:
                raise KeyError(f"Table '{table_name}' not found.")
            df = wh.get_full_table(table_name)

        hints = _guess_columns(meta, df.head(200))
        date_col = body.get("date_col") or hints["default_date"]
        metric_col = body.get("metric_col") or hints["default_metric"]
        if not date_col or not metric_col:
            raise ValueError("Forecasting requires at least one Date column and one Numeric column.")

        res = run_forecast(
            df,
            date_col=date_col,
            metric_col=metric_col,
            horizon=horizon,
            frequency=frequency,
            filter_col=None if not filter_col or filter_col == "All" else filter_col,
            filter_val=filter_val,
        )

        adj_factor = (1.0 + price_recovery / 100.0) * (1.0 + volume_recovery / 100.0) * (
            1.0 - (discount_reduction / 100.0) * 0.5
        )
        adj_df = scenario_forecast_frame(res.forecast_df, adj_factor)

        base_avg = float(res.forecast_df["forecast"].mean()) if not res.forecast_df.empty else 0.0
        adj_avg = float(adj_df["forecast"].mean()) if not adj_df.empty else 0.0
        lift_pct = ((adj_avg - base_avg) / base_avg * 100.0) if base_avg else 0.0

        filter_options: list[str] = []
        if filter_col and filter_col != "All" and filter_col in df.columns:
            filter_options = sorted(df[filter_col].dropna().astype(str).unique().tolist())

        return {
            "metric_col": res.metric_col,
            "date_col": date_col,
            "model_used": res.model_used,
            "frequency": res.frequency,
            "expected_change_pct": res.expected_change_pct,
            "narrative": res.narrative,
            "base_avg": round(base_avg, 2),
            "adj_avg": round(adj_avg, 2),
            "adj_factor": round(adj_factor, 4),
            "lift_pct": round(lift_pct, 2),
            "filter_options": filter_options,
            "history": _df_to_records(res.history_df, limit=500),
            "forecast": _df_to_records(res.forecast_df, limit=60),
            "adjusted_forecast": _df_to_records(adj_df, limit=60),
        }

    try:
        return _safe_json_response(await run_in_threadpool(_run))
    except KeyError as exc:
        return _safe_json_response({"error": str(exc)}, status_code=404)
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def api_copilot_ask(request: Request) -> Response:
    cfg, wh = _get_runtime(request)
    body = await request.json()
    question = str(body.get("question", "")).strip()
    if not question:
        return _safe_json_response({"error": "Please enter a question."}, status_code=400)
    model = str(body.get("model") or cfg.ollama_model)
    use_ollama = bool(body.get("use_ollama", True))

    def _ask() -> dict[str, Any]:
        with _WH_LOCK:
            ans = answer_question(
                question=question,
                warehouse=wh,
                model=model,
                base_url=cfg.ollama_base_url,
                use_ollama=use_ollama,
            )
        df = ans.data_df
        return {
            "question": question,
            "mode": ans.mode,
            "answer_text": ans.answer_text,
            "sql_used": ans.sql_used,
            "chart_type": ans.chart_type,
            "x_col": ans.x_col,
            "y_col": ans.y_col,
            "verification_note": ans.verification_note,
            "warnings": ans.warnings,
            "columns": list(df.columns) if df is not None else [],
            "rows": _df_to_records(df, limit=100),
            "row_count": int(len(df)) if df is not None else 0,
        }

    try:
        return _safe_json_response(await run_in_threadpool(_ask))
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def api_get_pins(request: Request) -> Response:
    cfg, _ = _get_runtime(request)
    pins = await run_in_threadpool(_load_pins, cfg)
    return _safe_json_response({"pins": pins})


async def api_create_pin(request: Request) -> Response:
    cfg, _ = _get_runtime(request)
    body = await request.json()
    pin = {
        "id": str(uuid.uuid4())[:8],
        "label": str(body.get("label", "Pinned Insight")),
        "mode": str(body.get("mode", "copilot")),
        "answer_text": str(body.get("answer_text", "")),
        "sql_used": body.get("sql_used"),
        "chart_type": str(body.get("chart_type", "table")),
        "x_col": body.get("x_col"),
        "y_col": body.get("y_col"),
        "columns": body.get("columns", []),
        "rows": (body.get("rows") or [])[:30],
        "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }

    def _append() -> list[dict[str, Any]]:
        with _WH_LOCK:
            pins = _load_pins(cfg)
            pins.insert(0, pin)
            _save_pins(cfg, pins[:24])
            return pins[:24]

    pins = await run_in_threadpool(_append)
    return _safe_json_response({"pin": pin, "pins": pins}, status_code=201)


async def api_delete_pin(request: Request) -> Response:
    cfg, _ = _get_runtime(request)
    pin_id = request.path_params["pin_id"]

    def _remove() -> list[dict[str, Any]]:
        with _WH_LOCK:
            pins = [p for p in _load_pins(cfg) if p.get("id") != pin_id]
            _save_pins(cfg, pins)
            return pins

    pins = await run_in_threadpool(_remove)
    return _safe_json_response({"pins": pins})


async def api_export_excel(request: Request) -> Response:
    _, wh = _get_runtime(request)

    def _build() -> bytes:
        with _WH_LOCK:
            tables = wh.list_tables()
            if not tables:
                raise ValueError("No tables loaded in warehouse.")
            all_dfs = {t["table_name"]: wh.get_full_table(t["table_name"]) for t in tables}
        return export_clean_excel_bytes(
            all_dfs,
            summary_notes=[
                "Generated by OpenAnalyst Studio",
                f"Tables included: {', '.join(all_dfs.keys())}",
            ],
        )

    try:
        xl_bytes = await run_in_threadpool(_build)
        return Response(
            content=xl_bytes,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": 'attachment; filename="open_analyst_clean_report.xlsx"'},
        )
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def api_export_powerbi_preview(request: Request) -> Response:
    cfg, wh = _get_runtime(request)
    body = await request.json()
    table_name = sanitize_identifier(str(body.get("table_name", "")))
    date_col = body.get("date_col")
    file_format = "csv" if str(body.get("file_format", "parquet")).lower() == "csv" else "parquet"

    def _build() -> dict[str, Any]:
        with _WH_LOCK:
            tables = wh.list_tables()
            meta = next((t for t in tables if t["table_name"] == table_name), None)
            if not meta:
                raise KeyError(f"Table '{table_name}' not found.")
            df = wh.get_full_table(table_name)
        hints = _guess_columns(meta, df.head(200))
        chosen_date = None if date_col in (None, "", "None") else date_col
        star = build_star_schema_tables(
            df,
            date_col=chosen_date,
            dimension_cols=hints["dim_cols"],
            metric_cols=hints["num_cols"],
        )
        out_dir = cfg.exports_dir / "powerbi_star_schema"
        export_star_schema_files(star, out_dir, file_format=file_format)
        return {
            "table_name": table_name,
            "file_format": file_format,
            "output_dir": str(out_dir),
            "star_tables": [
                {
                    "name": k,
                    "role": "fact" if k == "fact_analytics" else "dimension",
                    "rows": int(len(v)),
                    "columns": list(v.columns),
                }
                for k, v in star.items()
            ],
        }

    try:
        return _safe_json_response(await run_in_threadpool(_build))
    except KeyError as exc:
        return _safe_json_response({"error": str(exc)}, status_code=404)
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def api_export_powerbi_download(request: Request) -> Response:
    cfg, wh = _get_runtime(request)
    table_name = sanitize_identifier(request.query_params.get("table_name", ""))
    date_col = request.query_params.get("date_col")
    file_format = "csv" if request.query_params.get("fmt", "parquet").lower() == "csv" else "parquet"

    def _build_zip() -> bytes:
        with _WH_LOCK:
            tables = wh.list_tables()
            meta = next((t for t in tables if t["table_name"] == table_name), None)
            if not meta:
                raise KeyError(f"Table '{table_name}' not found.")
            df = wh.get_full_table(table_name)
        hints = _guess_columns(meta, df.head(200))
        chosen_date = None if date_col in (None, "", "None") else date_col
        star = build_star_schema_tables(
            df,
            date_col=chosen_date,
            dimension_cols=hints["dim_cols"],
            metric_cols=hints["num_cols"],
        )
        out_dir = cfg.exports_dir / "powerbi_star_schema"
        _, zip_bytes = export_star_schema_files(star, out_dir, file_format=file_format)
        return zip_bytes

    try:
        zip_bytes = await run_in_threadpool(_build_zip)
        return Response(
            content=zip_bytes,
            media_type="application/zip",
            headers={
                "Content-Disposition": f'attachment; filename="powerbi_star_schema_{file_format}.zip"'
            },
        )
    except KeyError as exc:
        return _safe_json_response({"error": str(exc)}, status_code=404)
    except Exception as exc:
        return _safe_json_response({"error": str(exc)}, status_code=400)


async def spa_fallback(request: Request) -> Response:
    """Serve compiled frontend static files or index.html SPA fallback."""
    req_path = request.path_params.get("full_path", "").lstrip("/")
    if req_path and FRONTEND_DIST_DIR.exists():
        candidate = (FRONTEND_DIST_DIR / req_path).resolve()
        dist_root = FRONTEND_DIST_DIR.resolve()
        if str(candidate).startswith(str(dist_root)) and candidate.is_file():
            return FileResponse(candidate)

    index_file = FRONTEND_DIST_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return _safe_json_response(
        {
            "message": "OpenAnalyst Studio API is running. Build frontend (`cd frontend && npm run build`) or run Vite dev server.",
            "api_health": "/api/health",
        }
    )


def create_app(config: AppConfig | None = None) -> Starlette:
    """Construct the configured Starlette ASGI application."""
    cfg = config or AppConfig.load()

    routes: list[Any] = [
        Route("/api/health", api_health, methods=["GET"]),
        Route("/api/tables", api_list_tables, methods=["GET"]),
        Route("/api/tables/{table_name}/preview", api_table_preview, methods=["GET"]),
        Route("/api/tables/{table_name}", api_delete_table, methods=["DELETE"]),
        Route("/api/demo/load", api_load_demo, methods=["POST"]),
        Route("/api/ingest/upload", api_upload_files, methods=["POST"]),
        Route("/api/sqlserver/test", api_mssql_test, methods=["POST"]),
        Route("/api/sqlserver/tables", api_mssql_tables, methods=["POST"]),
        Route("/api/sqlserver/import", api_mssql_import, methods=["POST"]),
        Route("/api/semantic", api_get_semantic, methods=["GET"]),
        Route("/api/semantic", api_put_semantic, methods=["PUT"]),
        Route("/api/dashboard/{table_name}", api_dashboard, methods=["GET"]),
        Route("/api/rca", api_rca, methods=["POST"]),
        Route("/api/forecast", api_forecast, methods=["POST"]),
        Route("/api/copilot/ask", api_copilot_ask, methods=["POST"]),
        Route("/api/pins", api_get_pins, methods=["GET"]),
        Route("/api/pins", api_create_pin, methods=["POST"]),
        Route("/api/pins/{pin_id}", api_delete_pin, methods=["DELETE"]),
        Route("/api/export/excel", api_export_excel, methods=["GET"]),
        Route("/api/export/powerbi", api_export_powerbi_preview, methods=["POST"]),
        Route("/api/export/powerbi/download", api_export_powerbi_download, methods=["GET"]),
    ]

    assets_dir = FRONTEND_DIST_DIR / "assets"
    if assets_dir.exists():
        routes.append(Mount("/assets", app=StaticFiles(directory=str(assets_dir)), name="assets"))

    # Catch-all for static root files (favicon, etc.) or SPA fallback
    routes.append(Route("/{full_path:path}", spa_fallback, methods=["GET"]))
    routes.append(Route("/", spa_fallback, methods=["GET"]))

    app = Starlette(routes=routes)
    app.state.config = cfg
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )
    return app


app = create_app()


def main() -> None:
    """Launch OpenAnalyst Studio API + Frontend server."""
    port = int(os.environ.get("OPEN_ANALYST_PORT", "8000"))
    host = os.environ.get("OPEN_ANALYST_HOST", "127.0.0.1")
    uvicorn.run("src.api.server:app", host=host, port=port, reload=False, log_level="info")


if __name__ == "__main__":
    main()
