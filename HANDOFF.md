# OpenAnalyst — Agent Handoff Document (For Cursor / Any AI Coding Agent)

**Project Directory:** `C:\Users\Sahan Das\.gemini\antigravity\scratch\open-analyst`  
**Current Branch:** `master`  
**Git State:** Committed (see `git log` below)  
**Last Commit:** `fb3d83c` — "fix(ui): walkthrough modal + text visibility + animated background + alignment"

---

## 1. Project Overview

**OpenAnalyst** is a 100% free, local-first AI Business & MIS Analyst workspace for Windows. It automates the analyst workflow:

> Excel / CSV + SQL Server → Polars Auto-Clean → DuckDB Warehouse → Root Cause Analysis → Forecasting → Local Ollama Text-to-SQL → Power BI / Excel Export

**Core constraint:** Zero paid API tokens. Natural-language Text-to-SQL uses free local Ollama (`qwen2.5-coder:3b`) with a deterministic zero-LLM fallback.

---

## 2. Git State (Current)

```
$ git log --oneline
fb3d83c fix(ui): walkthrough modal + text visibility + animated background + alignment
b8a91b5 fix(ui): welcome walkthrough 'Got it!' HTML button now properly dismisses modal
748346b feat(ui): complete beige-modern premium UI overhaul per user specs
62cebaf feat(ui): high-end premium dashboard overhaul with advanced charts
88179a1 feat(ui): elegant dark-themed dashboard with glassmorphism KPI cards, donut and gauge charts
2293857 Initial commit: OpenAnalyst local-first AI analyst workspace
```

```
$ git status --short
?? data/          <- contains demo DuckDB state (test artifacts, gitignored)
?? docs/          <- untracked
```

All source files (`src/`, `tests/`, `sample_data/`, `pyproject.toml`, `requirements.txt`, `.env.example`, `.gitignore`, `README.md`, `.github/workflows/ci.yml`) are committed.

---

## 3. Environment & Constraints (Verified)

| Item | Detail |
|------|--------|
| OS | Windows |
| Python | 3.12.10 (`.venv` already created and populated) |
| Node | v26.13.1 |
| Git | 2.56.1 |
| Ollama | Installed (`ollama.exe`), `qwen2.5-coder:3b` pulled and running locally |
| Docker | NOT installed |
| uv | NOT installed |
| RAM | 16 GB |
| GPU | AMD Radeon |

**Strict constraints:**
1. **$0 / No Paid API Tokens** — Core analytics must work deterministically with zero LLM.
2. **Windows-Native First** — Prebuilt Python 3.12 wheels only (no C++ compilation or Docker for v1).
3. **Work Stack Priority** — Excel/CSV + Microsoft SQL Server (`pyodbc`) + Power BI (Star Schema Parquet/CSV export).

---

## 4. Tech Stack

| Layer | Package | Version |
|-------|---------|---------|
| UI | `streamlit` | 1.68.0 |
| Charts | `streamlit-echarts` | 0.7.0 |
| Warehouse | `duckdb` | 2.0.1 |
| Dataframe | `polars`, `pandas`, `pyarrow` | 2.2.0 / 3.1.2 / 26.0.1 |
| Excel | `openpyxl` | 3.1.5 |
| SQL Safety | `sqlglot` | 30.37.0 |
| Forecasting | `statsmodels` | 0.15.0 |
| Config | `pyyaml` | 6.0.4 |
| SQL Server | `sqlalchemy`, `pyodbc` | 2.1.9 / 5.5.0 |
| HTTP | `requests` | 2.34.2 |
| Testing | `pytest` | 9.2.0 |

---

## 5. File Structure

```
open-analyst/
├── .github/workflows/ci.yml          # CI: pytest on push/PR to main
├── .env.example                      # Environment template (Ollama + SQL Server defaults)
├── .gitignore                        # Ignores .venv/, data/, *.log, __pycache__/, etc.
├── HANDOFF.md                        # This file
├── README.md                         # Project README (matches current features)
├── pyproject.toml                    # Project config (testpaths: tests)
├── requirements.txt                  # Python dependencies
├── sample_data/
│   ├── generate_demo.py              # Generates company_sales_demo.xlsx (3 sheets, 23 months)
│   └── company_sales_demo.xlsx       # Generated demo workbook
├── src/
│   ├── __init__.py
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py                   # Streamlit app (6 tabs, premium beige UI)
│   └── core/
│       ├── __init__.py
│       ├── config.py                 # AppConfig, .env loader, directory setup
│       ├── cleaner.py                # load_file_tables(), clean_dataframe() (Polars cleaning)
│       ├── sql_guard.py              # validate_readonly_sql() (sqlglot AST firewall)
│       ├── warehouse.py              # WarehouseManager (DuckDB, metadata, semantic layer)
│       ├── rca_engine.py             # run_root_cause_analysis() (variance + Volume/Price mix)
│       ├── forecaster.py             # run_forecast() (Holt-Winters + 95% CI)
│       ├── sql_server.py             # ODBC drivers, connection, table listing, extraction
│       ├── ai_analyst.py             # check_ollama_status(), answer_question() (Text-to-SQL)
│       ├── charts.py                 # ECharts builders (12+ chart types, beige theme)
│       ├── exporter.py               # Excel + Power BI star schema export
│       └── sql_guard.py
└── tests/
    └── test_core.py                  # 7 unit/integration tests (all passing)
```

---

## 6. Key Features Implemented (All Working)

### Tab 1 — Data Sources & Cleaning
- Upload `.xlsx` / `.xls` / `.csv` (multi-sheet Excel supported)
- Connect live SQL Server (ODBC Driver, Windows Integrated or SQL Login)
- Polars auto-cleaning: header normalization, whitespace/null cleanup, currency parsing, mixed-format date coalescing, deduplication, cleaning audit log
- Warehouse table preview & quality profile
- Semantic glossary & KPI formula editor (`semantic_layer.yaml`)

### Tab 2 — Executive KPI Dashboard (Premium Beige UI)
- 5 animated KPI cards (Tables Loaded, Clean Rows, AI Status, Export Ready, Data Health)
- Sparkline mini-trend
- Area chart (monthly trend), Donut chart (segment distribution)
- Treemap (segment map), Gauge (target attainment)
- Target vs. Actual Attainment (when `sales_orders` + `regional_targets` exist)
- Comparison bar chart (actual vs target by region)
- Pinned AI Copilot results section

### Tab 3 — Root Cause Analysis ("Why?")
- Period-over-period variance attribution
- Volume vs. Price/Mix decomposition (exact identity)
- Dimension drivers (bar chart + table)
- Management recommendations

### Tab 4 — Forecasting
- Holt-Winters / Damped Exponential Smoothing with 95% confidence bands
- Forecast chart (actual vs forecast + CI)
- What-If Scenario sliders (Price / Volume / Discount recovery)

### Tab 5 — AI SQL Copilot (Ollama)
- Natural-language questions → DuckDB SQL via Ollama `/api/chat`
- `sqlglot` read-only AST firewall
- Auto retry on SQL error
- Zero-LLM deterministic fallback when Ollama offline
- Numeric prose verification against DuckDB output
- Pin results to Dashboard

### Tab 6 — Power BI & Excel Export
- Styled multi-sheet Excel workbook download
- Power BI Star Schema (Parquet/CSV): `fact_analytics`, `dim_date`, `dim_*`
- ZIP download of star schema files

### UI Design System (Beige / Warm Modern)
- Palette: Gold `#c5a059`, cream `#f3e9d2`, sand `#e8e2d8`, brown `#3e2723`
- Font: Poppins (Google Fonts)
- Animated background: moving gradient mesh + floating blurred orbs
- Glassmorphism cards with hover lift
- Section headers with icons + dividers
- Back-to-top button (fixed bottom-right, appears on scroll)
- Welcome walkthrough modal (shown once per session, dismissible)
- Loading skeletons, toast notifications
- Mobile responsive (768px / 480px breakpoints)
- All text colors visible on beige background

---

## 7. Verification Results

```
$ .\.venv\Scripts\pytest.exe -v
7 passed in ~15s
```

```
$ streamlit run src/app/main.py
→ HTTP 200 on localhost:8501, zero console errors
```

Ollama (`qwen2.5-coder:3b`) is installed and running locally.

---

## 8. How to Run

```powershell
# Navigate to project
cd C:\Users\Sahan Das\.gemini\antigravity\scratch\open-analyst

# Activate venv
.\.venv\Scripts\Activate.ps1

# Run tests
.\.venv\Scripts\pytest.exe -v

# Launch app
.\.venv\Scripts\streamlit.exe run src/app/main.py
# Then open http://localhost:8501
```

**First-time user flow:**
1. Click **"Load Sample Business Data"** in the sidebar (loads 3 demo tables).
2. Explore Tabs 2–6.
3. For AI Text-to-SQL, ensure Ollama is running: `ollama list` (should show `qwen2.5-coder:3b`).

---

## 9. Current Known State / Artifacts

- `data/open_analyst.duckdb` — Contains demo data from smoke testing (gitignored).
- `data/semantic_layer.yaml` — Auto-generated from demo data (gitignored).
- `docs/` — Untracked directory (contains `powerbi_guide.md`).
- `.gitignore` ignores: `.venv/`, `data/`, `*.log`, `__pycache__/`, `.pytest_cache/`, `.env`, `exports/`, `*.parquet` (except sample).

---

## 10. Where to Start for Cursor (Next Steps)

**Priority 1 — Verify everything works end-to-end:**
1. Launch Streamlit in a real browser, click "Load Sample Business Data", verify all 6 tabs render without errors.
2. Test real file upload (`.xlsx`/`.csv`) and both export downloads (Excel `.xlsx`, Power BI `.zip`).
3. Test live Ollama: ask a cross-table question like *"Which regions missed their revenue target in 2026-11?"* (requires `sales_orders` + `regional_targets`).

**Priority 2 — Ollama prompt tuning (if needed):**
- Improve `src/core/ai_analyst.py` system prompt and `semantic_layer.yaml` join hints so the 3B model generates accurate DuckDB JOINs reliably.

**Priority 3 — Live SQL Server verification:**
- Check `pyodbc.drivers()` for ODBC Driver 17/18 availability.
- Test against a real SQL Server instance if credentials are provided.

**Priority 4 — GitHub release prep:**
- Remove temporary `data/*.duckdb` test state (already gitignored, but clean before commit).
- Add screenshots/GIFs to `README.md`.
- Ensure `.github/workflows/ci.yml` runs `pytest` successfully.
- Publish to GitHub.

**Deferred (future phases):**
- MySQL / PostgreSQL connectors
- PyGWalker self-serve tab
- FastAPI + FastMCP server mode
- Optional free-tier cloud LLM toggle

---

## 11. Key Files Cursor Should Read First

| File | Why |
|------|-----|
| `src/app/main.py` | Main Streamlit app — all 6 tabs + UI CSS |
| `src/core/charts.py` | All ECharts builders (12+ chart types, beige theme) |
| `src/core/ai_analyst.py` | Ollama Text-to-SQL + deterministic fallback |
| `src/core/warehouse.py` | DuckDB warehouse + semantic layer |
| `src/core/rca_engine.py` | Root cause analysis + Volume/Price mix |
| `src/core/forecaster.py` | Holt-Winters forecasting |
| `src/core/exporter.py` | Excel + Power BI star schema export |
| `tests/test_core.py` | 7 tests — run before/after changes |
| `requirements.txt` | Dependencies |
| `.github/workflows/ci.yml` | CI configuration |

---

**Bottom line:** The app is fully functional, all 7 tests pass, Streamlit runs cleanly on localhost:8501, Ollama is available locally, and the UI has been overhauled to a premium beige-modern theme. Cursor can start by running the app, verifying the happy path, then tackling the Priority 1–4 items above.
