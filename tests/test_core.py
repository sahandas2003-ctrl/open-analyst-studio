"""Automated unit tests for OpenAnalyst core deterministic and AI-safety modules."""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import polars as pl
import pytest
import requests

from sample_data.generate_demo import generate_demo_workbook
from src.core.ai_analyst import _extract_json_payload, answer_question, check_ollama_status
from src.core.charts import build_forecast_option, scenario_forecast_frame
from src.core.cleaner import clean_dataframe, load_file_tables
from src.core.config import AppConfig
from src.core.exporter import (
    build_star_schema_tables,
    export_clean_excel_bytes,
    export_star_schema_files,
)
from src.core.forecaster import run_forecast
from src.core.rca_engine import run_root_cause_analysis
from src.core.sql_guard import UnsafeSQLError, validate_readonly_sql
from src.core.sql_server import SQLServerConfig, build_connection_url
from src.core.warehouse import WarehouseManager


def test_cleaner_handles_messy_headers_currency_dates_and_duplicates() -> None:
    raw = pl.DataFrame(
        {
            "Order ID ": ["1", "2", "2", None],
            "Order Date": ["2026-10-01", "11/15/2026", "11/15/2026", None],
            "Net Revenue ($)": ["$1,250.50", " (200.00) ", " (200.00) ", None],
            "Region Name": [" West ", "East", "East", None],
            "Empty Col": [None, None, None, None],
        }
    )
    res = clean_dataframe(raw, "Messy Sales")
    assert res.table_name == "messy_sales"
    assert "empty_col" not in res.df.columns
    assert res.rows_out == 2  # Blank row and exact duplicate removed
    assert res.df["net_revenue"].dtype == pl.Float64
    assert res.df["order_date"].dtype == pl.Date
    assert res.df["net_revenue"].to_list() == [1250.5, -200.0]
    assert res.df["region_name"].to_list() == ["West", "East"]


def test_what_if_forecast_chart_scales_without_duplicate_columns() -> None:
    """What-if charts must keep unique series names so float() is not fed the label 'forecast'."""
    history = pd.DataFrame(
        {
            "period": pd.date_range("2026-01-01", periods=4, freq="MS"),
            "actual": [10.0, 12.0, 11.0, 13.0],
        }
    )
    forecast = pd.DataFrame(
        {
            "period": pd.date_range("2026-05-01", periods=2, freq="MS"),
            "forecast": [14.0, 15.0],
            "lower_95": [12.0, 13.0],
            "upper_95": [16.0, 17.0],
        }
    )
    adjusted = scenario_forecast_frame(forecast, 1.1)
    assert list(adjusted.columns) == ["period", "forecast", "lower_95", "upper_95"]
    assert adjusted.columns.is_unique

    option = build_forecast_option(history, adjusted, "Adjusted")
    forecast_series = next(series for series in option["series"] if series["name"] == "Forecast")
    numeric = [value for value in forecast_series["data"] if value is not None]
    assert numeric[-2:] == [15.4, 16.5]


def test_sql_guard_allows_select_and_blocks_mutations() -> None:
    safe = validate_readonly_sql("WITH m AS (SELECT 1 AS a) SELECT * FROM m")
    assert "SELECT" in safe.upper()

    for bad_sql in [
        "DROP TABLE sales_orders",
        "DELETE FROM sales_orders WHERE 1=1",
        "SELECT 1; DROP TABLE sales_orders",
        "INSERT INTO sales_orders VALUES (1)",
        "",
    ]:
        with pytest.raises(UnsafeSQLError):
            validate_readonly_sql(bad_sql)


def test_end_to_end_demo_warehouse_rca_forecast_and_export(tmp_path: Path) -> None:
    demo_xlsx = generate_demo_workbook(tmp_path / "demo.xlsx")
    sheets = load_file_tables(demo_xlsx, demo_xlsx.name)
    assert set(sheets.keys()) == {"sales_orders", "regional_targets", "product_catalog"}

    wh = WarehouseManager(
        db_path=tmp_path / "test.duckdb",
        semantic_path=tmp_path / "semantic.yaml",
    )
    for name, raw_df in sheets.items():
        cleaned = clean_dataframe(raw_df, name)
        wh.save_cleaned_table(cleaned, source_label="test_demo")

    tables = wh.list_tables()
    assert len(tables) == 3

    sales_df = wh.get_full_table("sales_orders")
    # Latest month (2026-11) has deliberate West region drop vs 2026-10
    rca = run_root_cause_analysis(
        sales_df,
        date_col="order_date",
        metric_col="net_revenue",
        quantity_col="quantity",
        discount_col="discount",
    )
    assert rca.base_period == "2026-10"
    assert rca.curr_period == "2026-11"
    assert not rca.drivers_df.empty
    west_rows = rca.drivers_df[
        (rca.drivers_df["dimension"] == "region_name") & (rca.drivers_df["segment"] == "West")
    ]
    assert not west_rows.empty
    assert float(west_rows.iloc[0]["net_change"]) < 0

    # Volume vs Price identity holds exactly
    vp = rca.volume_price_breakdown
    assert vp is not None
    assert pytest.approx(vp["volume_effect"] + vp["price_mix_effect"], abs=0.1) == rca.net_change

    # Forecast produces non-negative future periods
    fc = run_forecast(sales_df, date_col="order_date", metric_col="net_revenue", horizon=3)
    assert len(fc.forecast_df) == 3
    assert (fc.forecast_df["forecast"] >= 0).all()
    assert (fc.forecast_df["upper_95"] >= fc.forecast_df["forecast"]).all()

    # Deterministic fallback copilot works with zero LLM
    ans = answer_question("Why did revenue drop over time?", wh, use_ollama=False)
    assert ans.mode == "deterministic_fallback"
    assert ans.data_df is not None and not ans.data_df.empty

    # Excel + Power BI Star Schema export
    xl_bytes = export_clean_excel_bytes({"sales_orders": sales_df}, summary_notes=["Test summary"])
    assert len(xl_bytes) > 1000

    star = build_star_schema_tables(sales_df, date_col="order_date")
    assert "fact_analytics" in star and "dim_date" in star
    written, zip_bytes = export_star_schema_files(star, tmp_path / "pbi", file_format="parquet")
    assert (tmp_path / "pbi" / "fact_analytics.parquet").exists()
    assert len(written) >= 2 and len(zip_bytes) > 500


def test_sql_server_url_builder_and_ollama_json_parsing(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    cfg = SQLServerConfig(server="localhost\\SQLEXPRESS", database="SalesDB", trusted_connection=True)
    url = build_connection_url(cfg)
    assert url.startswith("mssql+pyodbc:///?odbc_connect=")
    assert "Trusted_Connection%3Dyes" in url

    parsed = _extract_json_payload('```json\n{"sql": "SELECT 1", "chart_type": "table"}\n```')
    assert parsed["sql"] == "SELECT 1"

    # Mocked Ollama end-to-end Text-to-SQL flow
    demo_xlsx = generate_demo_workbook(tmp_path / "demo.xlsx")
    sheets = load_file_tables(demo_xlsx, demo_xlsx.name)
    wh = WarehouseManager(db_path=tmp_path / "mock.duckdb", semantic_path=tmp_path / "sem.yaml")
    wh.save_cleaned_table(clean_dataframe(sheets["sales_orders"], "sales_orders"), "demo")

    monkeypatch.setattr(
        "src.core.ai_analyst.check_ollama_status",
        lambda base_url: (True, ["qwen2.5-coder:3b"], "OK"),
    )
    replies = iter(
        [
            '{"sql": "SELECT region_name, ROUND(SUM(net_revenue), 2) AS rev FROM sales_orders GROUP BY 1 ORDER BY 2 DESC", "chart_type": "bar", "x_col": "region_name", "y_col": "rev"}',
            "West and North lead regional sales performance based on DuckDB totals.",
        ]
    )
    monkeypatch.setattr("src.core.ai_analyst._call_ollama_chat", lambda *args, **kwargs: next(replies))

    ans = answer_question("Compare revenue by region", wh, model="qwen2.5-coder:3b", use_ollama=True)
    assert ans.mode == "ollama:qwen2.5-coder:3b"
    assert ans.data_df is not None and len(ans.data_df) == 4
    assert ans.chart_type == "bar"


def test_app_config_defaults_and_mssql_fields(monkeypatch: pytest.MonkeyPatch) -> None:
    """AppConfig loads local-first defaults and MSSQL fields from env without secrets."""
    monkeypatch.setenv("OLLAMA_MODEL", "qwen2.5-coder:3b")
    monkeypatch.setenv("MSSQL_SERVER", "localhost")
    monkeypatch.setenv("MSSQL_DATABASE", "SalesDB")
    monkeypatch.setenv("MSSQL_TRUSTED_CONNECTION", "yes")

    cfg = AppConfig.load()

    assert cfg.ollama_model == "qwen2.5-coder:3b"
    assert cfg.mssql_server == "localhost"
    assert cfg.mssql_database == "SalesDB"
    assert cfg.mssql_trusted_connection is True
    assert cfg.db_path.name == "open_analyst.duckdb"


def test_check_ollama_status_offline(monkeypatch: pytest.MonkeyPatch) -> None:
    """check_ollama_status reports offline gracefully when Ollama is not running."""

    def boom(url: str, timeout: float = 2.5):
        raise requests.RequestException("connection refused")

    monkeypatch.setattr("src.core.ai_analyst.requests.get", boom)
    online, models, msg = check_ollama_status()

    assert online is False
    assert models == []
    assert "Ollama is offline" in msg


def test_check_ollama_status_online_no_models(monkeypatch: pytest.MonkeyPatch) -> None:
    """check_ollama_status reports online-but-no-models when the server responds with none."""

    class _Resp:
        def raise_for_status(self) -> None:
            pass

        def json(self) -> dict:
            return {"models": []}

    monkeypatch.setattr("src.core.ai_analyst.requests.get", lambda url, timeout=2.5: _Resp())
    online, models, msg = check_ollama_status()

    assert online is True
    assert models == []
    assert "no models are installed" in msg
