# OpenAnalyst — Agent Handoff Document (For OpenCode)

**Project Directory:** `C:\Users\Sahan Das\.gemini\antigravity\scratch\open-analyst`  
**Owner Background:** Data / Business / MIS Analyst ("vibe coder"). Wants a flagship, portfolio-grade, **100% free & open-source** application (zero paid API tokens) that automates his real analytics workflow and helps small businesses.

---

## 1. Environment & Constraints (Verified)
* **OS & Hardware:** Windows, **16 GB RAM**, **AMD Radeon graphics**, **300 GB free storage**.
* **Runtimes Installed:** Python `3.12.10` (`.venv` already created and populated), Node `v26.13.1`, Git `2.56.1`, `ollama.exe` (`C:\Users\Sahan Das\AppData\Local\Programs\Ollama\ollama.exe`). `docker` and `uv` are NOT installed.
* **Strict Constraints:**
  1. **$0 / No Paid API Tokens:** Core analytics MUST work deterministically with zero LLM. Natural-language Text-to-SQL uses **free local Ollama** (`qwen2.5-coder:3b` default, `qwen2.5-coder:7b` optional) with deterministic fallback.
  2. **Windows-Native First:** Use prebuilt Python 3.12 wheels only (no C++ compilation or Docker required for v1).
  3. **Work Stack Priority:** Excel/CSV + **Microsoft SQL Server** (`pyodbc` / `SQLAlchemy`) + **Power BI** (Star Schema Parquet/CSV export, avoiding fragile binary `.pbit` generation).

---

## 2. Work Already Completed & Verified (Milestones 1–3 Core)

Git has been initialized (`git init`), **no commits have been made yet**. All packages in `requirements.txt` are installed in `.venv` (`streamlit==1.68.0`, `duckdb==2.0.1`, `polars==2.2.0`, `pandas==3.1.2`, `pyarrow==26.0.1`, `openpyxl==3.1.5`, `streamlit-echarts==0.7.0`, `sqlglot==30.37.0`, `statsmodels==0.15.0`, `pyyaml==6.0.4`, `sqlalchemy==2.1.9`, `pyodbc==5.5.0`, `requests==2.34.2`, `pytest==9.2.0`).

### Existing Files
* `pyproject.toml`, `requirements.txt`, `.env.example`, `.gitignore`, `README.md`
* `sample_data/generate_demo.py` — Generates `sample_data/company_sales_demo.xlsx` (3 sheets: `Sales Orders`, `Regional Targets`, `Product Catalog`, 23 months Jan 2025–Nov 2026, deliberate West region drop + high discounting in Nov 2026, mixed date formats, messy headers, currency strings, duplicate rows).
* `src/core/config.py` — `AppConfig`, `.env` loader, directory setup (`data/`, `sample_data/`, `exports/`).
* `src/core/cleaner.py` — `load_file_tables()`, `clean_dataframe()` (Polars header normalization, whitespace/null cleanup, currency/accounting negative parsing, mixed-format date coalescing, exact deduplication, cleaning audit log, column profile).
* `src/core/sql_guard.py` — `validate_readonly_sql()` (`sqlglot` AST firewall allowing single `SELECT`/`WITH` queries and blocking mutating SQL).
* `src/core/warehouse.py` — `WarehouseManager` (DuckDB persistence, `_oa_table_metadata`, safe query execution, auto-generated `data/semantic_layer.yaml`).
* `src/core/rca_engine.py` — `run_root_cause_analysis()` (period-over-period variance attribution across dimensions, exact Volume vs. Price/Mix decomposition, discount alert, management recommendations).
* `src/core/forecaster.py` — `run_forecast()` (`statsmodels` Holt-Winters / Damped Exponential Smoothing with 95% confidence bounds and linear fallback).
* `src/core/sql_server.py` — `list_odbc_drivers()`, `test_sql_server_connection()`, `list_sql_server_tables()`, `extract_sql_server_table()` (Windows Integrated & SQL Login).
* `src/core/ai_analyst.py` — `check_ollama_status()`, `answer_question()` (Ollama REST `/api/chat` Text-to-SQL with 1 retry on SQL error, `sqlglot` AST check, numeric prose check, and `_deterministic_fallback_answer()` when Ollama is offline).
* `src/core/charts.py` — Apache ECharts option builders (`build_time_series_option`, `build_bar_option`, `build_variance_driver_option`, `build_forecast_option`).
* `src/core/exporter.py` — `export_clean_excel_bytes()` (styled multi-sheet Excel) & `build_star_schema_tables()` / `export_star_schema_files()` (Power BI `fact_analytics`, `dim_date`, `dim_*` Parquet/CSV + ZIP).
* `src/app/main.py` — 6-tab Streamlit + ECharts workspace (Data Sources & Cleaning, KPI Dashboard, Root Cause Analysis, Forecasting, AI SQL Copilot, Power BI & Excel Export). Note: `data/open_analyst.duckdb` and `data/semantic_layer.yaml` currently contain demo data from smoke testing.
* `docs/powerbi_guide.md` — Power BI Desktop Star Schema connection & starter DAX measures.
* `tests/test_core.py` — 4 automated unit/integration tests.

### Verification Results Observed Before Handoff
* `.\.venv\Scripts\pytest.exe -v` → **`4 passed in 14.78s`** (Ollama and SQL Server extraction were mocked/URL-tested; not yet tested against live external SQL Server or live Ollama daemon).
* `streamlit.testing.v1.AppTest` clicking `"Load 1-Click Sample Business Data"` → **`UI OK - Metrics: 8 Exceptions: 0`** (no deprecation warnings).

---

## 3. Exact Next Tasks for OpenCode (In Order)

### Immediate Validation & Polish (Do This First)
1. **Live Browser Check (`streamlit run src/app/main.py`):**
   * Launch the app in a real browser and verify `streamlit-echarts` (`0.7.0`) renders all 4 chart types cleanly on `streamlit==1.68.0`. If `streamlit-echarts` has any frontend rendering issue in `1.68.0`, add a clean fallback or native HTML ECharts component in `render_chart()`.
   * Test uploading a real `.xlsx`/`.csv` file and downloading both the `.xlsx` workbook and Power BI `.zip` in Tab 6.
2. **Live Ollama Integration Test & Prompt Tuning:**
   * Check `ollama list` / pull `qwen2.5-coder:3b` (and optionally `qwen2.5-coder:7b`).
   * Test real NL questions in Tab 5 (including **cross-table joins** between `sales_orders` and `regional_targets`, e.g., *"Which regions missed their revenue target in 2026-11?"*).
   * Improve `src/core/ai_analyst.py` prompt + `semantic_layer.yaml` join hints (`relationships` section) so small 3B/7B models generate accurate DuckDB joins reliably.
3. **Live SQL Server & Power BI Verification:**
   * Verify local Windows SQL Server ODBC driver availability (`pyodbc.drivers()`) and test against a real SQL Server instance if the user provides credentials, or guide driver installation (`ODBC Driver 18 for SQL Server`).
   * Verify exported `exports/powerbi_star_schema/*.parquet` loads cleanly into Power BI Desktop (`docs/powerbi_guide.md`).
4. **High-Value MVP UX Enhancements (Keep Lightweight):**
   * Add a **Target vs. Actual Attainment** card/chart when both sales and targets tables exist.
   * Allow **Pinning AI Copilot results/charts** to Tab 2 (Executive KPI Dashboard) via session state / JSON config.
   * Add a simple **What-If Scenario Slider** in Tab 4 (Forecasting) to simulate price/volume/discount recovery levers.

### GitHub Release Prep
5. Add `.github/workflows/ci.yml` (`pytest`), add app screenshots/GIFs to `README.md`, remove temporary `data/*.duckdb` test state before initial `git commit`, and help publish to GitHub.

### Deferred Future Phases (Only After Above Is Complete)
6. MySQL / PostgreSQL connectors (`dlt` or `pymysql`/`psycopg`), `PyGWalker` self-serve tab, `FastAPI` + `FastMCP` server mode, and optional free-tier cloud LLM provider toggle.
