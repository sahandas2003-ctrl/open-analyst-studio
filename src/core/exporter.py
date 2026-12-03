"""Export cleaned datasets, formatted Excel executive briefs, and Power BI Star Schemas."""

from __future__ import annotations

import io
import zipfile
from pathlib import Path

import pandas as pd
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

from src.core.cleaner import sanitize_identifier


def export_clean_excel_bytes(
    tables: dict[str, pd.DataFrame],
    summary_notes: list[str] | None = None,
) -> bytes:
    """Create a multi-sheet formatted Excel workbook in memory."""
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        if summary_notes:
            summary_df = pd.DataFrame({"Executive Summary & Insights": summary_notes})
            summary_df.to_excel(writer, sheet_name="Executive Summary", index=False)

        for raw_name, df in tables.items():
            sheet_name = sanitize_identifier(raw_name)[:31] or "data"
            df.to_excel(writer, sheet_name=sheet_name, index=False)

        header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)

        for ws in writer.book.worksheets:
            for col_idx, col_cells in enumerate(ws.columns, start=1):
                header_cell = col_cells[0]
                header_cell.fill = header_fill
                header_cell.font = header_font
                max_len = max(
                    len(str(cell.value)) if cell.value is not None else 0
                    for cell in col_cells[:200]
                )
                ws.column_dimensions[get_column_letter(col_idx)].width = min(max(max_len + 4, 12), 45)

    return buf.getvalue()


def build_star_schema_tables(
    df: pd.DataFrame,
    date_col: str | None = None,
    dimension_cols: list[str] | None = None,
    metric_cols: list[str] | None = None,
) -> dict[str, pd.DataFrame]:
    """Normalize a flat analytical table into Power BI-ready Star Schema tables."""
    if df.empty:
        return {"fact_analytics": df.copy()}

    work = df.copy()
    star_tables: dict[str, pd.DataFrame] = {}

    # 1. Date Dimension
    if date_col and date_col in work.columns:
        parsed_dates = pd.to_datetime(work[date_col], errors="coerce")
        valid_dates = parsed_dates.dropna().dt.normalize().drop_duplicates().sort_values()
        dim_date = pd.DataFrame({"full_date": valid_dates})
        dim_date["date_key"] = dim_date["full_date"].dt.strftime("%Y%m%d").astype(int)
        dim_date["year"] = dim_date["full_date"].dt.year
        dim_date["quarter"] = "Q" + dim_date["full_date"].dt.quarter.astype(str)
        dim_date["month_num"] = dim_date["full_date"].dt.month
        dim_date["month_name"] = dim_date["full_date"].dt.strftime("%b")
        dim_date["year_month"] = dim_date["full_date"].dt.strftime("%Y-%m")
        dim_date = dim_date[
            ["date_key", "full_date", "year", "quarter", "month_num", "month_name", "year_month"]
        ]
        star_tables["dim_date"] = dim_date
        work["date_key"] = parsed_dates.dt.strftime("%Y%m%d").fillna("0").astype(int)

    # 2. Categorical Dimension Tables
    if dimension_cols is None:
        dimension_cols = [
            c
            for c in work.columns
            if c != date_col
            and not pd.api.types.is_numeric_dtype(work[c])
            and 1 < work[c].nunique(dropna=True) <= 200
        ]

    fact_cols: list[str] = ["date_key"] if "date_key" in work.columns else []
    for dim_col in dimension_cols:
        if dim_col not in work.columns:
            continue
        unique_vals = (
            work[dim_col].fillna("Unknown").astype(str).drop_duplicates().sort_values().tolist()
        )
        key_col = f"{dim_col}_key"
        dim_df = pd.DataFrame({key_col: range(1, len(unique_vals) + 1), dim_col: unique_vals})
        star_tables[f"dim_{sanitize_identifier(dim_col)}"] = dim_df

        mapping = dict(zip(dim_df[dim_col], dim_df[key_col]))
        work[key_col] = work[dim_col].fillna("Unknown").astype(str).map(mapping)
        fact_cols.append(key_col)

    # 3. Fact Table (keys + IDs + numeric metrics)
    if metric_cols is None:
        metric_cols = [
            c
            for c in work.columns
            if pd.api.types.is_numeric_dtype(work[c]) and not c.endswith("_key")
        ]

    id_cols = [
        c
        for c in work.columns
        if c not in dimension_cols
        and c not in metric_cols
        and c != date_col
        and not c.endswith("_key")
    ]
    selected_fact_cols = list(dict.fromkeys(fact_cols + id_cols + metric_cols))
    star_tables["fact_analytics"] = work[selected_fact_cols]
    return star_tables


def export_star_schema_files(
    star_tables: dict[str, pd.DataFrame],
    output_dir: Path,
    file_format: str = "parquet",
) -> tuple[dict[str, Path], bytes]:
    """Write Star Schema tables to disk and also return an in-memory ZIP archive for download."""
    output_dir.mkdir(parents=True, exist_ok=True)
    written: dict[str, Path] = {}
    zip_buf = io.BytesIO()

    with zipfile.ZipFile(zip_buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for name, tbl_df in star_tables.items():
            ext = "parquet" if file_format == "parquet" else "csv"
            out_path = output_dir / f"{name}.{ext}"
            if file_format == "parquet":
                tbl_df.to_parquet(out_path, index=False)
                inner_buf = io.BytesIO()
                tbl_df.to_parquet(inner_buf, index=False)
                zf.writestr(f"{name}.parquet", inner_buf.getvalue())
            else:
                tbl_df.to_csv(out_path, index=False)
                zf.writestr(f"{name}.csv", tbl_df.to_csv(index=False))
            written[name] = out_path

    return written, zip_buf.getvalue()
