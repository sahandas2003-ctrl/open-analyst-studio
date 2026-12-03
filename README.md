# OpenAnalyst 📊

**100% Free, Local-First AI Data & MIS Analyst for Windows, Excel, SQL Server, and Power BI.**

OpenAnalyst automates the core workflow of a Business / MIS Data Analyst without requiring paid API tokens:
- **Multi-Source Ingestion:** Upload messy multi-sheet **Excel / CSV** files or pull read-only tables from **Microsoft SQL Server** (`pyodbc` / Windows & SQL Auth).
- **Polars Auto-Cleaning + Audit Log:** Normalizes headers, strips currency/percentage formatting, coalesces mixed date formats, removes duplicates, and logs every change.
- **Unified DuckDB Warehouse:** Combines spreadsheets and SQL extracts locally in milliseconds so you can analyze across sources.
- **Root Cause Analysis ("Why did sales drop?"):** Deterministic period-over-period variance attribution ranking negative/positive segment drivers plus exact **Volume vs. Price/Mix decomposition**.
- **Time-Series Forecasting:** `statsmodels` Holt-Winters Exponential Smoothing with 95% confidence bands.
- **Free Local AI Copilot (Ollama):** Natural-language Text-to-SQL powered by local open-source models (`qwen2.5-coder:3b` / `llama3.2:3b`), protected by a **`sqlglot` read-only AST firewall** — plus an automatic **Zero-LLM Deterministic Mode** when Ollama isn't running.
- **Power BI & Executive Excel Export:** Outputs normalized **Star Schema Parquet/CSV tables** (`fact_analytics`, `dim_date`, `dim_*`) ready for 1-click refresh in Power BI Desktop, alongside formatted Excel workbooks.

---

## Quickstart (Windows + Python 3.12)

```powershell
# 1. Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install dependencies
pip install -r requirements.txt

# 3. Launch OpenAnalyst
streamlit run src/app/main.py
```

Click **"Load 1-Click Sample Business Data"** in the sidebar to explore the full workflow immediately (including a built-in November 2026 regional sales drop for Root Cause Analysis).

### Optional: Enable Local AI Text-to-SQL (100% Free & Offline via Ollama)
```powershell
ollama pull qwen2.5-coder:3b
```
*(Recommended for 16 GB RAM / AMD or CPU laptops. For higher SQL accuracy on 16 GB+ RAM, you can also try `qwen2.5-coder:7b`.)*

---

## Power BI Integration
See [docs/powerbi_guide.md](docs/powerbi_guide.md) for connecting Power BI Desktop to the exported Star Schema Parquet/CSV tables and starter DAX measures.

## Run Tests
```powershell
pytest -v
```
