"""Free local Ollama Text-to-SQL copilot with sqlglot safety guard and zero-LLM fallback."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any

import pandas as pd
import requests

from src.core.sql_guard import UnsafeSQLError, validate_readonly_sql
from src.core.warehouse import WarehouseManager


@dataclass
class AnalystAnswer:
    """Structured answer returned to the chat UI."""

    mode: str  # "ollama" or "deterministic_fallback"
    answer_text: str
    sql_used: str | None = None
    data_df: pd.DataFrame | None = None
    chart_type: str = "table"
    x_col: str | None = None
    y_col: str | None = None
    verification_note: str = ""
    warnings: list[str] = field(default_factory=list)


def check_ollama_status(base_url: str = "http://localhost:11434") -> tuple[bool, list[str], str]:
    """Check whether local Ollama is running and list installed models."""
    url = f"{base_url.rstrip('/')}/api/tags"
    try:
        resp = requests.get(url, timeout=2.5)
        resp.raise_for_status()
        models = [m.get("name", "") for m in resp.json().get("models", []) if m.get("name")]
        if not models:
            return (
                True,
                [],
                "Ollama is running, but no models are installed yet. Run: ollama pull qwen2.5-coder:3b",
            )
        return True, models, f"Ollama online ({len(models)} model(s) ready)."
    except requests.RequestException:
        return (
            False,
            [],
            "Ollama is offline. Start Ollama or use built-in Zero-LLM Deterministic Mode.",
        )


def _extract_json_payload(raw_text: str) -> dict[str, Any]:
    """Extract a JSON object from LLM output, handling markdown code fences."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        brace_match = re.search(r"(\{.*\})", cleaned, flags=re.DOTALL)
        if brace_match:
            cleaned = brace_match.group(1)
    return json.loads(cleaned)


def _call_ollama_chat(
    base_url: str,
    model: str,
    system_prompt: str,
    user_prompt: str,
    timeout: int = 90,
) -> str:
    """Call local Ollama /api/chat endpoint with deterministic temperature."""
    resp = requests.post(
        f"{base_url.rstrip('/')}/api/chat",
        json={
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "stream": False,
            "options": {"temperature": 0.1},
        },
        timeout=timeout,
    )
    resp.raise_for_status()
    return str(resp.json()["message"]["content"])


def _verify_numbers_against_result(text: str, df: pd.DataFrame) -> str:
    """Compare large numeric tokens cited in prose against actual DuckDB result values."""
    if df.empty:
        return "Empty result set."
    numeric_vals: set[int] = set()
    for col in df.select_dtypes(include="number").columns:
        for val in df[col].dropna().tolist():
            numeric_vals.add(int(round(float(val))))

    cited_nums = [
        int(float(m.replace(",", "")))
        for m in re.findall(r"\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b", text)
    ]
    if not cited_nums:
        return "Verified against DuckDB query output."
    unmatched = [n for n in cited_nums if n not in numeric_vals and abs(n) > 100]
    if unmatched:
        return (
            f"Note: verify prose figure(s) {unmatched[:3]} against the exact DuckDB table below."
        )
    return "All cited large figures match DuckDB output."


def _deterministic_fallback_answer(question: str, warehouse: WarehouseManager) -> AnalystAnswer:
    """Answer common business questions safely without any LLM running."""
    tables = warehouse.list_tables()
    if not tables:
        return AnalystAnswer(
            mode="deterministic_fallback",
            answer_text="Please load the demo dataset, upload an Excel/CSV file, or connect SQL Server first.",
        )

    # Pick the largest table as primary analytical table
    primary = max(tables, key=lambda t: t["row_count"])
    tname = primary["table_name"]
    cols = {c["name"]: c["type"].upper() for c in primary["columns"]}

    date_col = next((c for c, t in cols.items() if "DATE" in t or "TIME" in t), None)
    metric_col = next(
        (
            c
            for c, t in cols.items()
            if any(k in c for k in ("revenue", "sales", "amount", "profit", "total"))
            and any(n in t for n in ("INT", "DOUBLE", "FLOAT", "DECIMAL"))
        ),
        next(
            (c for c, t in cols.items() if any(n in t for n in ("INT", "DOUBLE", "FLOAT", "DECIMAL"))),
            None,
        ),
    )
    dim_col = next(
        (
            c
            for c, t in cols.items()
            if any(k in c for k in ("region", "category", "channel", "product", "segment"))
            and "VARCHAR" in t
        ),
        next((c for c, t in cols.items() if "VARCHAR" in t and not c.endswith("_id")), None),
    )

    q_lower = question.lower()
    if metric_col and date_col and any(w in q_lower for w in ("trend", "month", "time", "over", "drop", "why")):
        sql = (
            f'SELECT DATE_TRUNC(\'month\', "{date_col}") AS month, '
            f'ROUND(SUM("{metric_col}"), 2) AS total_{metric_col} '
            f'FROM "{tname}" GROUP BY 1 ORDER BY 1'
        )
        df = warehouse.execute_readonly_query(sql)
        return AnalystAnswer(
            mode="deterministic_fallback",
            answer_text=(
                f"Showing monthly **{metric_col}** trend from `{tname}` (Zero-LLM Deterministic Mode). "
                f"For deep 'Why did it drop?' driver attribution, check the **Root Cause Analysis** tab."
            ),
            sql_used=sql,
            data_df=df,
            chart_type="line",
            x_col="month",
            y_col=f"total_{metric_col}",
            verification_note="Computed directly via DuckDB.",
        )

    if metric_col and dim_col:
        sql = (
            f'SELECT "{dim_col}", ROUND(SUM("{metric_col}"), 2) AS total_{metric_col} '
            f'FROM "{tname}" GROUP BY 1 ORDER BY 2 DESC LIMIT 15'
        )
        df = warehouse.execute_readonly_query(sql)
        return AnalystAnswer(
            mode="deterministic_fallback",
            answer_text=(
                f"Showing **{metric_col}** grouped by **{dim_col}** from `{tname}` "
                f"(Zero-LLM Deterministic Mode)."
            ),
            sql_used=sql,
            data_df=df,
            chart_type="bar",
            x_col=dim_col,
            y_col=f"total_{metric_col}",
            verification_note="Computed directly via DuckDB.",
        )

    df = warehouse.get_table_preview(tname, limit=50)
    return AnalystAnswer(
        mode="deterministic_fallback",
        answer_text=f"Showing preview of `{tname}` ({primary['row_count']} rows).",
        sql_used=f'SELECT * FROM "{tname}" LIMIT 50',
        data_df=df,
        chart_type="table",
        verification_note="Computed directly via DuckDB.",
    )


def answer_question(
    question: str,
    warehouse: WarehouseManager,
    model: str = "qwen2.5-coder:3b",
    base_url: str = "http://localhost:11434",
    use_ollama: bool = True,
) -> AnalystAnswer:
    """Answer a natural-language business question using Ollama Text-to-SQL or deterministic fallback."""
    if not question.strip():
        raise ValueError("Please enter a question.")

    if not use_ollama:
        return _deterministic_fallback_answer(question, warehouse)

    online, models, status_msg = check_ollama_status(base_url)
    if not online or not models:
        ans = _deterministic_fallback_answer(question, warehouse)
        ans.warnings.append(status_msg)
        return ans

    chosen_model = model if model in models else models[0]
    schema_context = warehouse.get_schema_prompt_context()

    system_prompt = (
        "You are a senior Business Data Analyst writing DuckDB SQL.\n"
        "Respond ONLY with a single valid JSON object with keys:\n"
        '{"sql": "<single DuckDB SELECT query>", "chart_type": "bar|line|table", '
        '"x_col": "<column name or null>", "y_col": "<numeric column name or null>"}\n'
        "Rules:\n"
        "- ONLY use DuckDB SELECT or WITH ... SELECT statements (read-only, single statement).\n"
        "- Never invent table or column names outside the provided schema.\n"
        "- Quote column names with double quotes if unsure.\n"
        "- Use DATE_TRUNC('month', date_col) for monthly grouping.\n"
        "- When comparing actuals to targets, JOIN sales_orders to regional_targets on region_name "
        "AND DATE_TRUNC('month', CAST(sales_orders.order_date AS DATE)) = CAST(regional_targets.target_month AS DATE).\n"
        "- Always cast date columns to DATE before DATE_TRUNC: DATE_TRUNC('month', CAST(col AS DATE)).\n"
        "- Always qualify columns with table aliases when joining (e.g., so.net_revenue, rt.revenue_target).\n"
        "- Prefer LEFT JOIN so regions with sales but no target still appear.\n"
        "- Aggregate with GROUP BY and ORDER BY; limit results to top 20 rows unless asked otherwise.\n"
        "- For 'which regions missed target' questions, compute SUM(net_revenue) per region/month "
        "and compare to SUM(revenue_target), then filter where actual < target.\n"
        "Examples:\n"
        "  'revenue by region': SELECT so.region_name, ROUND(SUM(so.net_revenue),2) AS total_revenue "
        "FROM sales_orders so GROUP BY 1 ORDER BY 2 DESC\n"
        "  'regions missing target in 2026-11': WITH monthly AS ("
        "SELECT so.region_name AS region_name, DATE_TRUNC('month', CAST(so.order_date AS DATE)) AS month, "
        "SUM(so.net_revenue) AS actual FROM sales_orders so GROUP BY 1,2), "
        "tgts AS (SELECT region_name, CAST(target_month AS DATE) AS target_month, "
        "SUM(revenue_target) AS target FROM regional_targets GROUP BY 1,2) "
        "SELECT monthly.region_name, monthly.actual, tgts.target "
        "FROM monthly LEFT JOIN tgts ON monthly.region_name=tgts.region_name "
        "AND monthly.month=tgts.target_month WHERE monthly.actual < tgts.target "
        "ORDER BY monthly.actual ASC\n"
    )
    user_prompt = f"{schema_context}\n\nBusiness Question: {question}"

    last_error = ""
    sql_query = ""
    parsed_meta: dict[str, Any] = {}
    result_df: pd.DataFrame | None = None

    for attempt in range(2):
        prompt = (
            user_prompt
            if attempt == 0
            else f"{user_prompt}\n\nPrevious SQL failed with error: {last_error}\n"
            "Fix the SQL. If the error is a DATE_TRUNC / date type binder error, cast date columns "
            "explicitly: DATE_TRUNC('month', CAST(order_date AS DATE)) and compare date literals as "
            "CAST('2026-11-01' AS DATE). Use only columns from the schema. Return corrected SQL."
        )
        try:
            raw_reply = _call_ollama_chat(base_url, chosen_model, system_prompt, prompt)
            parsed_meta = _extract_json_payload(raw_reply)
            sql_query = str(parsed_meta.get("sql", "")).strip()
            safe_sql = validate_readonly_sql(sql_query, dialect="duckdb")
            result_df = warehouse.execute_readonly_query(safe_sql)
            sql_query = safe_sql
            break
        except UnsafeSQLError as exc:
            last_error = f"Security guard rejected SQL: {exc}"
        except Exception as exc:
            last_error = str(exc)

    if result_df is None:
        fallback = _deterministic_fallback_answer(question, warehouse)
        fallback.warnings.append(
            f"Ollama SQL generation failed ({last_error}); showed deterministic summary instead."
        )
        return fallback

    # Ask Ollama to narrate strictly from the verified DuckDB result table
    preview_csv = result_df.head(25).to_csv(index=False)
    summary_prompt = (
        f"Question: {question}\n\nVerified DuckDB Output (first 25 rows):\n{preview_csv}\n\n"
        "Write a concise 2-4 sentence management answer quoting ONLY exact values from the table above."
    )
    try:
        narrative = _call_ollama_chat(
            base_url,
            chosen_model,
            "You are an accurate executive data analyst. Never invent numbers not in the table.",
            summary_prompt,
        )
    except Exception:
        narrative = f"Query returned {len(result_df)} row(s) from DuckDB."

    verification = _verify_numbers_against_result(narrative, result_df)

    x_col = parsed_meta.get("x_col")
    y_col = parsed_meta.get("y_col")
    if x_col not in result_df.columns:
        x_col = result_df.columns[0] if len(result_df.columns) >= 1 else None
    if y_col not in result_df.columns:
        num_cols = result_df.select_dtypes(include="number").columns.tolist()
        y_col = num_cols[0] if num_cols else None

    chart_type = str(parsed_meta.get("chart_type", "table")).lower()
    if chart_type not in {"bar", "line", "table"} or not x_col or not y_col:
        chart_type = "table"

    return AnalystAnswer(
        mode=f"ollama:{chosen_model}",
        answer_text=narrative,
        sql_used=sql_query,
        data_df=result_df,
        chart_type=chart_type,
        x_col=x_col,
        y_col=y_col,
        verification_note=verification,
    )
