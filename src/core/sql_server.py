"""Windows-native read-only SQL Server connector via pyodbc and SQLAlchemy."""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import quote_plus

import pandas as pd
import polars as pl
import pyodbc
from sqlalchemy import create_engine, text

from src.core.cleaner import sanitize_identifier


@dataclass
class SQLServerConfig:
    """Connection parameters for Microsoft SQL Server."""

    server: str
    database: str
    driver: str = "ODBC Driver 18 for SQL Server"
    trusted_connection: bool = True
    username: str = ""
    password: str = ""
    trust_server_certificate: bool = True


def list_odbc_drivers() -> list[str]:
    """Return ODBC drivers installed on this Windows machine, prioritizing SQL Server drivers."""
    drivers = list(pyodbc.drivers())
    sql_drivers = [d for d in drivers if "sql server" in d.lower()]
    return sql_drivers or drivers


def build_connection_url(cfg: SQLServerConfig) -> str:
    """Build a safe SQLAlchemy mssql+pyodbc URL."""
    parts = [
        f"DRIVER={{{cfg.driver}}}",
        f"SERVER={cfg.server}",
        f"DATABASE={cfg.database}",
    ]
    if cfg.trusted_connection:
        parts.append("Trusted_Connection=yes")
    else:
        parts.append(f"UID={cfg.username}")
        parts.append(f"PWD={cfg.password}")

    if cfg.trust_server_certificate:
        parts.append("TrustServerCertificate=yes")

    odbc_str = ";".join(parts) + ";"
    return f"mssql+pyodbc:///?odbc_connect={quote_plus(odbc_str)}"


def test_sql_server_connection(cfg: SQLServerConfig) -> tuple[bool, str]:
    """Verify connectivity to SQL Server cleanly."""
    if not cfg.server or not cfg.database:
        return False, "Server and Database name are required."
    try:
        engine = create_engine(build_connection_url(cfg), pool_pre_ping=True)
        with engine.connect() as conn:
            ver = conn.execute(text("SELECT @@VERSION")).scalar()
        short_ver = str(ver).splitlines()[0] if ver else "Connected"
        return True, f"Connected successfully: {short_ver}"
    except Exception as exc:
        return False, f"Connection failed: {exc}"


def list_sql_server_tables(cfg: SQLServerConfig) -> list[dict[str, str]]:
    """List user tables and views available in the target SQL Server database."""
    engine = create_engine(build_connection_url(cfg))
    query = text(
        """
        SELECT TABLE_SCHEMA, TABLE_NAME, TABLE_TYPE
        FROM INFORMATION_SCHEMA.TABLES
        ORDER BY TABLE_SCHEMA, TABLE_NAME
        """
    )
    with engine.connect() as conn:
        rows = conn.execute(query).fetchall()
    return [
        {"schema": r[0], "table": r[1], "type": r[2], "full_name": f"{r[0]}.{r[1]}"}
        for r in rows
    ]


def extract_sql_server_table(
    cfg: SQLServerConfig,
    schema: str,
    table: str,
    row_limit: int | None = None,
) -> tuple[str, pl.DataFrame]:
    """Safely extract a SQL Server table into a Polars DataFrame."""
    safe_schema = schema.replace("]", "")
    safe_table = table.replace("]", "")
    top_clause = f"TOP ({int(row_limit)}) " if row_limit and row_limit > 0 else ""
    sql = f"SELECT {top_clause}* FROM [{safe_schema}].[{safe_table}]"

    engine = create_engine(build_connection_url(cfg))
    with engine.connect() as conn:
        pdf = pd.read_sql(text(sql), conn)

    # Convert object columns safely to uniform strings before Polars cleaning
    pdf = pdf.where(pd.notna(pdf), None)
    for col in pdf.columns:
        if pdf[col].dtype == object:
            pdf[col] = pdf[col].map(lambda v: None if v is None else str(v))

    pl_df = pl.from_pandas(pdf)
    return sanitize_identifier(table), pl_df
