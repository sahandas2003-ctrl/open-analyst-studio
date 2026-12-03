"""Configuration management for OpenAnalyst (100% local-first, zero paid API keys required)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"
SAMPLE_DIR = BASE_DIR / "sample_data"
EXPORTS_DIR = BASE_DIR / "exports"
DEFAULT_DB_PATH = DATA_DIR / "open_analyst.duckdb"
DEFAULT_SEMANTIC_PATH = DATA_DIR / "semantic_layer.yaml"


def load_env_file(env_path: Path | None = None) -> dict[str, str]:
    """Read key=value pairs from a .env file without requiring third-party packages."""
    target = env_path or (BASE_DIR / ".env")
    values: dict[str, str] = {}
    if not target.exists():
        return values
    for raw_line in target.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        values[key] = val
        os.environ.setdefault(key, val)
    return values


def ensure_directories() -> None:
    """Create runtime directories if they do not exist."""
    for directory in (DATA_DIR, SAMPLE_DIR, EXPORTS_DIR):
        directory.mkdir(parents=True, exist_ok=True)


def _default_mssql_driver() -> str:
    """Pick the best available SQL Server ODBC driver, falling back gracefully on Windows."""
    try:
        import pyodbc  # type: ignore
    except Exception:
        return "SQL Server"
    drivers = pyodbc.drivers()
    for preferred in ("ODBC Driver 18 for SQL Server", "ODBC Driver 17 for SQL Server", "SQL Server"):
        if preferred in drivers:
            return preferred
    sql_drivers = [d for d in drivers if "sql server" in d.lower()]
    return sql_drivers[0] if sql_drivers else "SQL Server"


@dataclass
class AppConfig:
    """Application settings loaded from environment variables."""

    db_path: Path = DEFAULT_DB_PATH
    semantic_path: Path = DEFAULT_SEMANTIC_PATH
    exports_dir: Path = EXPORTS_DIR
    ollama_base_url: str = field(
        default_factory=lambda: os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
    )
    ollama_model: str = field(
        default_factory=lambda: os.environ.get("OLLAMA_MODEL", "qwen2.5-coder:3b")
    )
    mssql_driver: str = field(default_factory=_default_mssql_driver)
    mssql_server: str = field(default_factory=lambda: os.environ.get("MSSQL_SERVER", "localhost"))
    mssql_database: str = field(default_factory=lambda: os.environ.get("MSSQL_DATABASE", ""))
    mssql_trusted_connection: bool = field(
        default_factory=lambda: os.environ.get("MSSQL_TRUSTED_CONNECTION", "yes").lower()
        in {"1", "true", "yes"}
    )
    mssql_username: str = field(default_factory=lambda: os.environ.get("MSSQL_USERNAME", ""))
    mssql_password: str = field(default_factory=lambda: os.environ.get("MSSQL_PASSWORD", ""))

    @classmethod
    def load(cls) -> "AppConfig":
        """Ensure directories, read .env if present, and instantiate AppConfig."""
        ensure_directories()
        load_env_file()
        return cls()
