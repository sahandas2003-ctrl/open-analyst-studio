"""End-to-end HTTP integration tests for the OpenAnalyst Studio Starlette API."""

from __future__ import annotations

import io
import socket
import threading
import time
from pathlib import Path

import pandas as pd
import pytest
import requests
import uvicorn

from src.api.server import create_app
from src.core.config import AppConfig


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


@pytest.fixture()
def api_url(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Boot a real isolated Uvicorn server backed by a temporary DuckDB workspace."""
    monkeypatch.setattr(
        "src.api.server.check_ollama_status",
        lambda base_url: (False, [], "Ollama offline in test."),
    )
    cfg = AppConfig(
        db_path=tmp_path / "test_studio.duckdb",
        semantic_path=tmp_path / "semantic_layer.yaml",
        exports_dir=tmp_path / "exports",
    )
    app = create_app(cfg)
    port = _free_port()
    config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    base_url = f"http://127.0.0.1:{port}"
    for _ in range(50):
        try:
            r = requests.get(f"{base_url}/api/health", timeout=0.5)
            if r.status_code == 200:
                break
        except requests.RequestException:
            time.sleep(0.05)

    yield base_url

    server.should_exit = True
    thread.join(timeout=3)


def test_studio_api_full_workflow(api_url: str) -> None:
    # 1. Health & empty tables
    h = requests.get(f"{api_url}/api/health", timeout=5)
    assert h.status_code == 200
    assert h.json()["workspace"]["table_count"] == 0

    # 2. Load 1-click demo data
    demo = requests.post(f"{api_url}/api/demo/load", timeout=15)
    assert demo.status_code == 200
    assert len(demo.json()["loaded"]) == 3

    # 3. Tables listing & preview
    tbls = requests.get(f"{api_url}/api/tables", timeout=5).json()["tables"]
    names = {t["table_name"] for t in tbls}
    assert {"sales_orders", "regional_targets", "product_catalog"} <= names

    prev = requests.get(f"{api_url}/api/tables/sales_orders/preview?limit=10", timeout=5)
    assert prev.status_code == 200
    assert len(prev.json()["rows"]) == 10

    # 4. Executive Dashboard payload
    dash = requests.get(f"{api_url}/api/dashboard/sales_orders", timeout=10)
    assert dash.status_code == 200
    djson = dash.json()
    assert djson["kpis"]["clean_records"] > 0
    assert djson["attainment"] is not None
    assert len(djson["trend"]) > 0

    # 5. Root Cause Analysis
    rca = requests.post(
        f"{api_url}/api/rca",
        json={"table_name": "sales_orders", "granularity": "month"},
        timeout=10,
    )
    assert rca.status_code == 200
    rjson = rca.json()
    assert rjson["base_period"] == "2026-10"
    assert rjson["curr_period"] == "2026-11"
    assert rjson["volume_price_breakdown"] is not None

    # 6. Forecasting
    fc = requests.post(
        f"{api_url}/api/forecast",
        json={
            "table_name": "sales_orders",
            "horizon": 3,
            "frequency": "M",
            "price_recovery": 10,
            "volume_recovery": 5,
            "discount_reduction": 0,
        },
        timeout=15,
    )
    assert fc.status_code == 200
    fjson = fc.json()
    assert len(fjson["forecast"]) == 3
    assert fjson["adj_avg"] > fjson["base_avg"]

    # 7. AI Copilot deterministic fallback + Pin CRUD
    ask = requests.post(
        f"{api_url}/api/copilot/ask",
        json={"question": "Show monthly net revenue trend", "use_ollama": False},
        timeout=10,
    )
    assert ask.status_code == 200
    ajson = ask.json()
    assert ajson["mode"] == "deterministic_fallback"
    assert len(ajson["rows"]) > 0

    pin_res = requests.post(
        f"{api_url}/api/pins",
        json={
            "label": "Test Trend Pin",
            "mode": ajson["mode"],
            "answer_text": ajson["answer_text"],
            "sql_used": ajson["sql_used"],
            "chart_type": ajson["chart_type"],
            "x_col": ajson["x_col"],
            "y_col": ajson["y_col"],
            "columns": ajson["columns"],
            "rows": ajson["rows"],
        },
        timeout=5,
    )
    assert pin_res.status_code == 201
    pin_id = pin_res.json()["pin"]["id"]

    del_pin = requests.delete(f"{api_url}/api/pins/{pin_id}", timeout=5)
    assert del_pin.status_code == 200
    assert del_pin.json()["pins"] == []

    # 8. Upload CSV + drop table
    csv_buf = io.StringIO()
    pd.DataFrame({"Dept ": ["Sales", "Ops"], "Spend ($)": ["$1,000", "$2,500"]}).to_csv(
        csv_buf, index=False
    )
    up = requests.post(
        f"{api_url}/api/ingest/upload",
        files={"files": ("dept_spend.csv", csv_buf.getvalue().encode("utf-8"), "text/csv")},
        timeout=10,
    )
    assert up.status_code == 200
    assert up.json()["ingested"][0]["table_name"] == "dept_spend"

    drop = requests.delete(f"{api_url}/api/tables/dept_spend", timeout=5)
    assert drop.status_code == 200

    # 9. Semantic KPIs update
    sem_put = requests.put(
        f"{api_url}/api/semantic",
        json={"kpis": {"Total Revenue": "SUM(net_revenue)"}},
        timeout=5,
    )
    assert sem_put.status_code == 200
    assert "Total Revenue" in sem_put.json()["kpis"]

    # 10. Excel & Power BI Star Schema Exports
    xl = requests.get(f"{api_url}/api/export/excel", timeout=15)
    assert xl.status_code == 200
    assert len(xl.content) > 1000

    pbi = requests.post(
        f"{api_url}/api/export/powerbi",
        json={"table_name": "sales_orders", "date_col": "order_date", "file_format": "parquet"},
        timeout=15,
    )
    assert pbi.status_code == 200
    assert any(t["name"] == "fact_analytics" for t in pbi.json()["star_tables"])

    pbi_zip = requests.get(
        f"{api_url}/api/export/powerbi/download?table_name=sales_orders&date_col=order_date&fmt=parquet",
        timeout=15,
    )
    assert pbi_zip.status_code == 200
    assert len(pbi_zip.content) > 500
