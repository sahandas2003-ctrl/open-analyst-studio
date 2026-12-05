# OpenAnalyst Studio

**100% free, local-first AI Business & MIS Data Analyst workspace featuring an Architectural Obsidian & Editorial Ivory React UI (Dark/Light toggle), interactive Product Homepage with drag-and-drop Excel/CSV upload, DuckDB warehouse, automated Root Cause Analysis, Holt-Winters Forecasting, local Ollama Text-to-SQL, and Power BI Star Schema export.**

> **Live Interactive Browser Demo:** https://sahandas2003-ctrl.github.io/open-analyst-studio/  
> *(Runs deterministically in your browser on GitHub Pages with full `.xlsx` / `.xls` / `.csv` upload, charts, RCA, What-If forecasting, and `.xlsx`/Power BI export. Clone & run locally for DuckDB, Polars, SQL Server ODBC, and local Ollama AI support.)*

---

## Purpose

Business and MIS analysts often spend hours manually cleaning messy Excel/CSV exports, reconciling numbers across sheets, writing SQL, explaining sudden KPI drops to management, building forecasts, and preparing Power BI data models. **OpenAnalyst Studio** automates that full workflow locally with **$0 paid API tokens** and **zero cloud data lock-in**.

---

## Screenshots

![OpenAnalyst Studio Product Homepage](docs/screenshots/homepage.png)

![OpenAnalyst Studio Executive Pulse](docs/screenshots/executive_pulse.png)

---

## Key Capabilities

- **Executive Pulse:** Bento KPI cards with animated counters, MoM deltas, ECharts trend trajectories, segment donuts, treemaps, correlation heatmaps, and regional Target vs. Actual attainment.
- **Data Studio & Polars Auto-Cleaning:** Drag-and-drop multi-sheet `.xlsx` / `.csv` files or extract read-only tables from **Microsoft SQL Server** (`pyodbc`); normalizes headers, parses currency strings, coalesces mixed date formats, removes duplicates, and writes an audit log.
- **Root Cause Analysis ("Why?"):** Period-over-period variance attribution ranking segment drivers alongside exact **Volume vs. Price/Mix decomposition** and management recommendations.
- **Forecasting Lab & What-If Studio:** `statsmodels` Holt-Winters Exponential Smoothing with 95% confidence bounds and real-time Price / Volume / Discount recovery sliders.
- **AI SQL Copilot:** Natural-language Text-to-SQL powered by local **Ollama** (`qwen2.5-coder:3b`) protected by a `sqlglot` read-only AST firewall, plus automatic Zero-LLM deterministic mode.
- **Export Studio:** One-click formatted multi-sheet Excel workbooks and normalized Power BI Star Schema tables (`fact_analytics`, `dim_date`, `dim_*`).

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Apache ECharts, Lucide Icons
- **Backend API:** Python 3.12, Starlette, Uvicorn
- **Analytics & AI Core:** DuckDB, Polars, Pandas, statsmodels, sqlglot, Ollama (`qwen2.5-coder:3b`)
- **Connectors & Exports:** SQLAlchemy, pyodbc (SQL Server), OpenPyXL, PyArrow (Parquet/CSV)

---

## How to Run Locally

1. **Clone this repository:**
   ```bash
   git clone https://github.com/sahandas2003-ctrl/open-analyst-studio.git
   cd open-analyst-studio
   ```

2. **Set up Python & install backend dependencies:**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

3. **Install & build the frontend web UI:**
   ```powershell
   cd frontend
   npm install
   npm run build
   cd ..
   ```

4. **Launch OpenAnalyst Studio:**
   ```powershell
   python src/api/server.py
   ```
   Open `http://127.0.0.1:8000` in your browser (or use `.\launch_studio.ps1` on Windows).

### Optional Configuration (`.env`)
Copy `.env.example` to `.env` if you want to customize local Ollama (`OLLAMA_BASE_URL`, `OLLAMA_MODEL`) or SQL Server defaults (`MSSQL_DRIVER`, `MSSQL_SERVER`, `MSSQL_DATABASE`, `MSSQL_TRUSTED_CONNECTION`). Never commit `.env` or real credentials.

### Optional: Enable Local AI Text-to-SQL (Free & Offline via Ollama)
```powershell
ollama pull qwen2.5-coder:3b
```

### Run Tests
```powershell
pytest -v
```

### Power BI Integration
See [docs/powerbi_guide.md](docs/powerbi_guide.md) for connecting Power BI Desktop to exported Star Schema Parquet/CSV files and starter DAX measures.

---

## License

None for now
