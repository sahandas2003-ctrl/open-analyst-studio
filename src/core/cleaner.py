"""Polars-powered automatic data ingestion, cleaning, and profiling."""

from __future__ import annotations

import io
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import BinaryIO

import pandas as pd
import polars as pl

_NULL_TOKENS = {"", "null", "none", "nan", "na", "n/a", "-", "--"}
_DATE_FORMATS = (
    "%Y-%m-%d",
    "%Y/%m/%d",
    "%d-%m-%Y",
    "%m/%d/%Y",
    "%d/%m/%Y",
    "%Y-%m-%d %H:%M:%S",
    "%m/%d/%Y %H:%M:%S",
    "%d-%b-%Y",
    "%b %d, %Y",
)


@dataclass
class CleanResult:
    """Cleaned Polars DataFrame paired with a transparent cleaning audit log and column profile."""

    table_name: str
    df: pl.DataFrame
    rows_in: int
    rows_out: int
    cols_in: int
    cols_out: int
    column_renames: dict[str, str] = field(default_factory=dict)
    actions: list[str] = field(default_factory=list)
    profile: list[dict] = field(default_factory=list)


def sanitize_identifier(name: str, fallback: str = "col") -> str:
    """Convert raw sheet/column names into clean snake_case SQL-safe identifiers."""
    text = re.sub(r"[^a-zA-Z0-9]+", "_", str(name).strip()).strip("_").lower()
    if not text:
        text = fallback
    if text[0].isdigit():
        text = f"t_{text}"
    return text


def _deduplicate_names(raw_names: list[str]) -> tuple[list[str], dict[str, str]]:
    """Normalize names to snake_case while guaranteeing uniqueness."""
    seen: dict[str, int] = {}
    new_names: list[str] = []
    renames: dict[str, str] = {}
    for idx, orig in enumerate(raw_names):
        base = sanitize_identifier(orig, fallback=f"col_{idx + 1}")
        count = seen.get(base, 0) + 1
        seen[base] = count
        final = base if count == 1 else f"{base}_{count}"
        new_names.append(final)
        if final != str(orig):
            renames[str(orig)] = final
    return new_names, renames


def _try_parse_numeric(series: pl.Series) -> pl.Series | None:
    """Attempt to convert messy currency/percentage/comma numeric strings into Int64 or Float64."""
    non_null = series.drop_nulls()
    if non_null.len() == 0:
        return None

    # Handle accounting negatives "(123.45)" -> "-123.45" and strip currency/commas/percent
    cleaned = (
        series.cast(pl.Utf8)
        .str.strip_chars()
        .str.replace_all(r"^\((.+)\)$", "-$1")
        .str.replace_all(r"[\$€£₹,% ]+", "")
    )
    parsed = cleaned.cast(pl.Float64, strict=False)
    valid_ratio = parsed.drop_nulls().len() / non_null.len()
    if valid_ratio < 0.75:
        return None

    # Downcast to Int64 when all parsed values are exact integers
    valid_vals = parsed.drop_nulls()
    if valid_vals.len() > 0 and (valid_vals == valid_vals.floor()).all():
        return parsed.cast(pl.Int64, strict=False)
    return parsed


def _try_parse_date(series: pl.Series, col_name: str) -> pl.Series | None:
    """Attempt to parse string date columns, supporting mixed formats via coalesce."""
    non_null = series.drop_nulls()
    if non_null.len() == 0:
        return None

    # Avoid misinterpreting pure numeric IDs as dates unless column name hints at date
    sample_str = str(non_null[0])
    if sample_str.isdigit() and "date" not in col_name and "time" not in col_name:
        return None

    matching_series: list[tuple[int, pl.Series]] = []
    for fmt in _DATE_FORMATS:
        parsed = series.str.strptime(pl.Date, format=fmt, strict=False)
        valid_count = parsed.drop_nulls().len()
        if valid_count > 0:
            matching_series.append((valid_count, parsed))
        if valid_count == non_null.len():
            return parsed

    if not matching_series:
        return None

    # Sort by highest match count first, then coalesce remaining values from fallback formats
    matching_series.sort(key=lambda item: item[0], reverse=True)
    if (matching_series[0][0] / non_null.len()) < 0.40 and "date" not in col_name:
        return None

    tmp_df = pl.DataFrame({f"f_{i}": s for i, (_, s) in enumerate(matching_series)})
    combined = tmp_df.select(pl.coalesce([pl.col(c) for c in tmp_df.columns]).alias(col_name))[
        col_name
    ]
    if (combined.drop_nulls().len() / non_null.len()) >= 0.75:
        return combined
    return None


def _build_profile(df: pl.DataFrame) -> list[dict]:
    """Generate per-column quality and summary metrics."""
    total_rows = max(df.height, 1)
    profile: list[dict] = []
    for col in df.columns:
        s = df[col]
        null_count = int(s.null_count())
        unique_count = int(s.n_unique())
        samples = [str(v) for v in s.drop_nulls().head(3).to_list()]
        profile.append(
            {
                "column": col,
                "dtype": str(s.dtype),
                "null_count": null_count,
                "null_pct": round((null_count / total_rows) * 100, 1),
                "unique_count": unique_count,
                "samples": ", ".join(samples) if samples else "-",
            }
        )
    return profile


def clean_dataframe(df: pl.DataFrame, table_name: str) -> CleanResult:
    """Clean a raw Polars DataFrame and return the cleaned table plus audit log."""
    safe_table = sanitize_identifier(table_name, fallback="dataset")
    rows_in, cols_in = df.height, df.width
    actions: list[str] = []

    if rows_in == 0 or cols_in == 0:
        return CleanResult(
            table_name=safe_table,
            df=df,
            rows_in=rows_in,
            rows_out=rows_in,
            cols_in=cols_in,
            cols_out=cols_in,
            actions=["Table was empty; no cleaning applied."],
        )

    # 1. Normalize column headers
    new_cols, renames = _deduplicate_names(df.columns)
    working = df.rename(dict(zip(df.columns, new_cols)))
    if renames:
        actions.append(f"Normalized {len(renames)} column header(s) to snake_case.")

    # 2. Trim strings & standardize empty/NA tokens to null
    string_cols = [c for c, dt in zip(working.columns, working.dtypes) if dt in (pl.Utf8, pl.String)]
    if string_cols:
        working = working.with_columns(
            [
                pl.when(
                    pl.col(c).str.strip_chars().str.to_lowercase().is_in(list(_NULL_TOKENS))
                )
                .then(None)
                .otherwise(pl.col(c).str.strip_chars())
                .alias(c)
                for c in string_cols
            ]
        )
        actions.append(f"Trimmed whitespace and standardized null tokens across {len(string_cols)} text column(s).")

    # 3. Drop completely empty columns and completely empty rows
    non_empty_cols = [c for c in working.columns if working[c].null_count() < working.height]
    dropped_cols = len(working.columns) - len(non_empty_cols)
    if dropped_cols > 0:
        working = working.select(non_empty_cols)
        actions.append(f"Dropped {dropped_cols} completely empty column(s).")

    before_empty_rows = working.height
    working = working.filter(~pl.all_horizontal(pl.all().is_null()))
    dropped_empty_rows = before_empty_rows - working.height
    if dropped_empty_rows > 0:
        actions.append(f"Removed {dropped_empty_rows} completely blank row(s).")

    # 4. Smart numeric & date inference on remaining string columns
    converted_num: list[str] = []
    converted_date: list[str] = []
    new_series: list[pl.Series] = []
    for col, dtype in zip(working.columns, working.dtypes):
        if dtype not in (pl.Utf8, pl.String):
            continue
        series = working[col]
        parsed_num = _try_parse_numeric(series)
        if parsed_num is not None:
            new_series.append(parsed_num.alias(col))
            converted_num.append(col)
            continue
        parsed_date = _try_parse_date(series, col)
        if parsed_date is not None:
            new_series.append(parsed_date.alias(col))
            converted_date.append(col)

    if new_series:
        working = working.with_columns(new_series)
    if converted_num:
        actions.append(f"Parsed numeric/currency values in: {', '.join(converted_num)}.")
    if converted_date:
        actions.append(f"Standardized date format in: {', '.join(converted_date)}.")

    # 5. Cast Datetime columns with midnight-only timestamps to Date for cleaner BI grouping
    dt_cols = [c for c, dt in zip(working.columns, working.dtypes) if isinstance(dt, pl.Datetime)]
    if dt_cols:
        working = working.with_columns([pl.col(c).cast(pl.Date).alias(c) for c in dt_cols])
        actions.append(f"Converted datetime column(s) to Date: {', '.join(dt_cols)}.")

    # 6. Drop exact duplicate rows
    before_dedup = working.height
    working = working.unique(maintain_order=True)
    dups_removed = before_dedup - working.height
    if dups_removed > 0:
        actions.append(f"Removed {dups_removed} exact duplicate row(s).")

    if not actions:
        actions.append("Data was already clean; no structural changes required.")

    return CleanResult(
        table_name=safe_table,
        df=working,
        rows_in=rows_in,
        rows_out=working.height,
        cols_in=cols_in,
        cols_out=working.width,
        column_renames=renames,
        actions=actions,
        profile=_build_profile(working),
    )


def load_file_tables(source: Path | bytes | BinaryIO, filename: str) -> dict[str, pl.DataFrame]:
    """Read CSV or multi-sheet Excel files into a dictionary of {table_name: Polars DataFrame}."""
    lower = filename.lower()
    stem = Path(filename).stem

    if isinstance(source, Path):
        raw_bytes = source.read_bytes()
    elif isinstance(source, (bytes, bytearray)):
        raw_bytes = bytes(source)
    else:
        raw_bytes = source.read()

    if lower.endswith(".csv"):
        df = pl.read_csv(io.BytesIO(raw_bytes), ignore_errors=True, infer_schema_length=1000)
        return {sanitize_identifier(stem): df}

    if lower.endswith((".xlsx", ".xls")):
        sheets: dict[str, pd.DataFrame] = pd.read_excel(
            io.BytesIO(raw_bytes), sheet_name=None, dtype=object
        )
        tables: dict[str, pl.DataFrame] = {}
        for sheet_name, pdf in sheets.items():
            if pdf.empty:
                continue
            # Convert mixed object cells cleanly to strings so Polars cleaner infers uniform types
            pdf_clean = pdf.where(pd.notna(pdf), None)
            for col in pdf_clean.columns:
                pdf_clean[col] = pdf_clean[col].map(lambda v: None if v is None else str(v))
            pl_df = pl.from_pandas(pdf_clean)
            table_key = (
                sanitize_identifier(stem)
                if len(sheets) == 1
                else sanitize_identifier(sheet_name)
            )
            tables[table_key] = pl_df
        return tables

    raise ValueError(f"Unsupported file type for '{filename}'. Please upload .csv, .xlsx, or .xls.")
