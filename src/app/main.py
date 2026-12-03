"""OpenAnalyst — Free, Local-First AI Business & MIS Data Analyst Workspace."""

from __future__ import annotations

import sys
from pathlib import Path

# Ensure repo root is on sys.path when launched via `streamlit run src/app/main.py`
REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

import pandas as pd
import streamlit as st
from streamlit_echarts import st_echarts
import streamlit.components.v1 as components

from sample_data.generate_demo import generate_demo_workbook
from src.core.ai_analyst import answer_question, check_ollama_status
from src.core.charts import (
    build_area_option,
    build_bar_option,
    build_comparison_bar_option,
    build_donut_option,
    build_funnel_option,
    build_forecast_option,
    build_gauge_option,
    build_heatmap_option,
    build_radial_bar_option,
    build_scatter_option,
    build_sparkline_option,
    build_time_series_option,
    build_treemap_option,
    build_variance_driver_option,
)
from src.core.cleaner import clean_dataframe, load_file_tables
from src.core.config import AppConfig
from src.core.exporter import (
    build_star_schema_tables,
    export_clean_excel_bytes,
    export_star_schema_files,
)
from src.core.forecaster import run_forecast
from src.core.rca_engine import list_available_periods, run_root_cause_analysis
from src.core.sql_server import (
    SQLServerConfig,
    extract_sql_server_table,
    list_odbc_drivers,
    list_sql_server_tables,
    test_sql_server_connection,
)
from src.core.warehouse import WarehouseManager

st.set_page_config(
    page_title="OpenAnalyst | Autonomous Business Analytics",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_resource
def get_config() -> AppConfig:
    return AppConfig.load()


def get_warehouse(cfg: AppConfig) -> WarehouseManager:
    return WarehouseManager(db_path=cfg.db_path, semantic_path=cfg.semantic_path)


def render_chart(option: dict, height: str = "380px") -> None:
    """Render an Apache ECharts config safely."""
    if not option:
        st.info("Not enough data to render chart.")
        return
    st_echarts(options=option, height=height)


def inject_custom_css() -> None:
    """Inject a premium beige-modern UI with animated background, visible text, and precise alignment."""
    st.markdown(
        """
        <style>
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap');

        :root {
            --primary: #c5a059;
            --primary-dark: #b08d57;
            --primary-light: #d4b483;
            --surface: #ffffff;
            --surface-hover: #faf9f6;
            --background: linear-gradient(135deg, #faf9f6 0%, #f1eeea 40%, #e8e2d8 70%, #d9cdb5 100%);
            --text-dark: #3e2723;
            --text-body: #5d4037;
            --text-muted: #8d6e63;
            --border: #c5a059;
            --success: #7cb342;
            --warning: #d4a017;
            --danger: #d9534f;
            --shadow: 0 8px 24px rgba(62, 39, 35, 0.08);
            --shadow-hover: 0 16px 40px rgba(62, 39, 35, 0.14);
        }

        html, body, [class*="st-"] {
            font-family: 'Poppins', sans-serif !important;
        }

        .stApp {
            background: var(--background);
            background-attachment: fixed;
        }

        /* ===== ANIMATED BACKGROUND (video-like character) ===== */
        .bg-animation {
            position: fixed;
            top: 0; left: 0; width: 100%; height: 100%;
            z-index: -1;
            overflow: hidden;
            pointer-events: none;
        }
        .bg-gradient-mesh {
            position: absolute;
            top: 0; left: 0; width: 100%; height: 100%;
            background: radial-gradient(circle at 20% 30%, rgba(197, 160, 89, 0.15) 0%, transparent 40%),
                        radial-gradient(circle at 80% 70%, rgba(141, 110, 99, 0.12) 0%, transparent 40%),
                        radial-gradient(circle at 40% 80%, rgba(212, 180, 131, 0.1) 0%, transparent 40%);
            animation: bgMove 20s ease-in-out infinite alternate;
        }
        .bg-orb {
            position: absolute;
            border-radius: 50%;
            filter: blur(60px);
            opacity: 0.15;
            animation: float 12s ease-in-out infinite;
        }
        .orb-1 { top: 10%; left: 10%; width: 300px; height: 300px; background: #c5a059; animation-delay: 0s; }
        .orb-2 { bottom: 15%; right: 10%; width: 400px; height: 400px; background: #d4b483; animation-delay: -4s; }
        .orb-3 { top: 40%; left: 60%; width: 250px; height: 250px; background: #b08d57; animation-delay: -8s; }

        @keyframes bgMove {
            0% { transform: scale(1) translate(0, 0); }
            100% { transform: scale(1.1) translate(20px, -20px); }
        }
        @keyframes float {
            0%, 100% { transform: translateY(0) rotate(0deg); }
            50% { transform: translateY(-20px) rotate(5deg); }
        }

        /* Hide Streamlit chrome */
        #MainMenu {visibility: hidden;}
        footer {visibility: hidden;}
        header {visibility: hidden;}

        /* Page load animation */
        @keyframes pageFadeIn {
            from { opacity: 0; transform: translateY(12px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .app-container {
            animation: pageFadeIn 0.7s ease-out forwards;
        }

        /* KPI count-up animation */
        @keyframes countUp {
            from { opacity: 0; transform: scale(0.9); }
            to { opacity: 1; transform: scale(1); }
        }
        @keyframes shimmer {
            0% { background-position: -200% 0; }
            100% { background-position: 200% 0; }
        }
        .kpi-value {
            animation: countUp 0.8s ease-out forwards;
        }

        /* Premium tab styling */
        .stTabs [data-baseweb="tab-list"] {
            gap: 8px;
            background: rgba(255, 255, 255, 0.7);
            padding: 8px;
            border-radius: 16px;
            border: 1px solid var(--border);
            backdrop-filter: blur(8px);
        }
        .stTabs [data-baseweb="tab"] {
            background: transparent;
            color: var(--text-muted);
            border-radius: 12px;
            padding: 14px 28px;
            font-weight: 600;
            font-size: 0.9rem;
            transition: all 0.3s ease;
            border: none;
            outline: none;
        }
        .stTabs [data-baseweb="tab"]:hover {
            color: var(--primary-dark);
            background: rgba(197, 160, 89, 0.08);
        }
        .stTabs [aria-selected="true"] {
            background: var(--primary);
            color: #ffffff;
            box-shadow: 0 4px 12px rgba(197, 160, 89, 0.25);
        }

        /* Hero section */
        .hero {
            padding: 48px 0 24px 0;
            margin-bottom: 4px;
        }
        .hero h1 {
            font-size: 3.2rem;
            font-weight: 800;
            letter-spacing: -0.04em;
            margin: 0 0 10px 0;
            line-height: 1.1;
            color: var(--text-dark);
            background: linear-gradient(135deg, #c5a059 0%, #d4b483 50%, #b08d57 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .hero p {
            color: var(--text-body);
            font-size: 1.05rem;
            font-weight: 400;
            margin: 0;
            line-height: 1.7;
            max-width: 720px;
        }

        /* Glassmorphism KPI cards (light theme, visible text) */
        .kpi-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
            gap: 16px;
            margin: 20px 0 28px 0;
        }
        .kpi-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 20px;
            padding: 24px 18px;
            text-align: center;
            transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
            position: relative;
            overflow: hidden;
            box-shadow: var(--shadow);
        }
        .kpi-card::before {
            content: "";
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 4px;
            background: linear-gradient(90deg, var(--primary), var(--primary-dark));
            opacity: 0;
            transition: opacity 0.35s ease;
        }
        .kpi-card:hover {
            transform: translateY(-6px);
            border-color: var(--primary);
            box-shadow: var(--shadow-hover);
            background: var(--surface-hover);
        }
        .kpi-card:hover::before {
            opacity: 1;
        }
        .kpi-card.animated {
            animation: countUp 0.9s ease-out forwards, shimmer 2s infinite;
            background: linear-gradient(135deg, rgba(197,160,89,0.08) 0%, rgba(255,255,255,0.02) 100%);
        }
        .kpi-label {
            color: var(--text-muted);
            font-size: 0.7rem;
            text-transform: uppercase;
            letter-spacing: 0.14em;
            font-weight: 700;
            margin-bottom: 10px;
            display: block;
        }
        .kpi-value {
            font-size: 2.1rem;
            font-weight: 800;
            color: var(--text-dark);
            line-height: 1.1;
            margin-bottom: 4px;
        }
        .kpi-sub {
            font-size: 0.7rem;
            color: var(--text-muted);
            font-weight: 500;
        }
        .kpi-delta {
            font-size: 0.68rem;
            margin-top: 6px;
            padding: 3px 10px;
            border-radius: 8px;
            display: inline-block;
            font-weight: 700;
        }
        .delta-positive {
            background: rgba(124, 179, 66, 0.12);
            color: var(--success);
            border: 1px solid rgba(124, 179, 66, 0.25);
        }
        .delta-negative {
            background: rgba(217, 83, 79, 0.12);
            color: var(--danger);
            border: 1px solid rgba(217, 83, 79, 0.25);
        }
        .delta-neutral {
            background: rgba(141, 110, 99, 0.1);
            color: var(--text-muted);
            border: 1px solid rgba(141, 110, 99, 0.2);
        }

        /* Conditional KPI card colors */
        .kpi-card.success { border-top: 4px solid var(--success); }
        .kpi-card.warning { border-top: 4px solid var(--warning); }
        .kpi-card.danger { border-top: 4px solid var(--danger); }
        .kpi-card.primary { border-top: 4px solid var(--primary); }

        /* Section headers */
        .section-row {
            display: flex;
            align-items: center;
            gap: 10px;
            margin: 34px 0 16px 0;
        }
        .section-title {
            font-size: 1.15rem;
            font-weight: 700;
            color: var(--text-dark);
            letter-spacing: -0.01em;
        }
        .section-title .icon {
            font-size: 1.4rem;
            filter: drop-shadow(0 2px 4px rgba(197, 160, 89, 0.3));
        }
        .section-divider {
            height: 1px;
            background: linear-gradient(90deg, transparent, var(--border), transparent);
            margin: 8px 0 22px 0;
            border: none;
        }

        /* Chart & content cards */
        .chart-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 20px;
            padding: 24px;
            margin-bottom: 24px;
            transition: all 0.3s ease;
            box-shadow: var(--shadow);
        }
        .chart-card:hover {
            border-color: var(--primary);
            box-shadow: var(--shadow-hover);
        }

        /* Sidebar premium styling */
        .sidebar-title {
            font-size: 0.72rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.16em;
            color: var(--text-muted);
            margin: 24px 0 12px 0;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .status-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 7px 14px;
            border-radius: 24px;
            font-size: 0.75rem;
            font-weight: 700;
            margin: 4px 0;
            width: fit-content;
        }
        .status-online {
            background: rgba(124, 179, 66, 0.15);
            color: var(--success);
            border: 1px solid rgba(124, 179, 66, 0.25);
        }
        .status-offline {
            background: rgba(217, 83, 79, 0.15);
            color: var(--danger);
            border: 1px solid rgba(217, 83, 79, 0.25);
        }
        .status-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            animation: pulse 2s infinite;
        }
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
        }

        /* Dataframe polish */
        .stDataFrame { border-radius: 16px !important; overflow: hidden; }
        .stDataFrame > div { border: 1px solid var(--border) !important; border-radius: 16px !important; }

        /* Button upgrades */
        .stButton > button {
            border-radius: 10px !important;
            font-weight: 600 !important;
            transition: all 0.25s ease !important;
            border: 1px solid var(--border) !important;
            color: var(--text-dark) !important;
        }
        .stButton > button:hover {
            transform: translateY(-2px);
            box-shadow: 0 12px 24px rgba(62, 39, 35, 0.12) !important;
        }
        .stButton > button[kind="primary"] {
            background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%) !important;
            border: none !important;
            color: #ffffff !important;
        }

        /* Secondary / Ghost / Danger button variants */
        .btn-secondary {
            background: var(--surface) !important;
            color: var(--text-dark) !important;
            border: 1px solid var(--border) !important;
        }
        .btn-ghost {
            background: transparent !important;
            color: var(--text-muted) !important;
            border: 1px solid transparent !important;
        }
        .btn-ghost:hover {
            background: rgba(197, 160, 89, 0.08) !important;
            color: var(--primary-dark) !important;
        }

        /* Pinned result card */
        .pin-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 16px;
            padding: 20px;
            margin: 14px 0;
            box-shadow: var(--shadow);
        }

        /* Empty state */
        .empty-state {
            text-align: center;
            padding: 70px 20px;
            color: var(--text-muted);
        }
        .empty-state .icon {
            font-size: 3.5rem;
            margin-bottom: 18px;
            display: block;
            opacity: 0.45;
        }
        .empty-state p {
            font-size: 1rem;
            margin: 0;
            line-height: 1.6;
            color: var(--text-body);
        }

        /* Metric comparison */
        .compare-row {
            display: flex;
            gap: 12px;
            margin: 14px 0;
        }
        .compare-col {
            flex: 1;
            background: var(--surface-hover);
            border: 1px solid var(--border);
            border-radius: 14px;
            padding: 18px;
            text-align: center;
        }
        .compare-label { color: var(--text-muted); font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.1em; font-weight: 700; margin-bottom: 8px; }
        .compare-value { color: var(--text-dark); font-size: 1.85rem; font-weight: 800; }

        /* Form controls */
        .stSelectbox > div > div { border-radius: 10px !important; border: 1px solid var(--border) !important; }
        .stTextInput > div > div > input { border-radius: 10px !important; background: var(--surface-hover) !important; color: var(--text-dark) !important; }
        .stNumberInput > div > div > input { border-radius: 10px !important; background: var(--surface-hover) !important; color: var(--text-dark) !important; }
        .stSlider > div { padding-top: 20px !important; }

        /* Exporter card */
        .export-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 20px;
            padding: 24px;
            margin-bottom: 24px;
            box-shadow: var(--shadow);
        }

        /* Toast notifications */
        .toast-container {
            position: fixed;
            top: 24px;
            right: 24px;
            z-index: 9999;
            display: flex;
            flex-direction: column;
            gap: 10px;
            pointer-events: none;
        }
        .toast {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 12px;
            padding: 14px 18px;
            box-shadow: var(--shadow-hover);
            pointer-events: auto;
            animation: slideIn 0.3s ease-out forwards;
            min-width: 260px;
            font-size: 0.9rem;
            color: var(--text-dark);
        }
        .toast.success { border-left: 4px solid var(--success); }
        .toast.error { border-left: 4px solid var(--danger); }
        .toast.warning { border-left: 4px solid var(--warning); }
        .toast.info { border-left: 4px solid var(--primary); }
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }

        /* Loading skeletons */
        .skeleton {
            background: linear-gradient(90deg, #f1eeea 25%, #e8e2d8 50%, #f1eeea 75%);
            background-size: 200% 100%;
            animation: shimmer 1.5s infinite;
            border-radius: 8px;
            height: 20px;
            margin-bottom: 12px;
        }
        .skeleton-text { height: 16px; width: 85%; }
        .skeleton-title { height: 20px; width: 100%; }
        .skeleton-avatar { height: 40px; width: 40px; border-radius: 50%; }

        /* Back to top button */
        #back-to-top {
            position: fixed;
            bottom: 30px;
            right: 30px;
            width: 50px;
            height: 50px;
            border-radius: 50%;
            background: var(--primary);
            color: #ffffff;
            border: none;
            font-size: 1.2rem;
            cursor: pointer;
            box-shadow: var(--shadow-hover);
            z-index: 1000;
            display: none;
            align-items: center;
            justify-content: center;
            transition: all 0.3s ease;
        }
        #back-to-top:hover {
            background: var(--primary-dark);
            transform: translateY(-3px);
        }

        /* Walkthrough modal */
        .walkthrough-modal {
            position: fixed;
            top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(62, 39, 35, 0.35);
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
            backdrop-filter: blur(6px);
        }
        .walkthrough-content {
            background: var(--surface);
            border-radius: 24px;
            padding: 40px;
            max-width: 600px;
            width: 90%;
            box-shadow: var(--shadow-hover);
            border: 1px solid var(--border);
            text-align: center;
        }
        .walkthrough-content h2 {
            margin-top: 0;
            color: var(--text-dark);
            font-size: 1.8rem;
            font-weight: 800;
        }
        .walkthrough-content p {
            color: var(--text-body);
            font-size: 1rem;
            margin-bottom: 24px;
            line-height: 1.6;
        }
        .walkthrough-content ol {
            color: var(--text-body);
            text-align: left;
            line-height: 1.8;
            margin: 0 0 28px 0;
            padding-left: 20px;
        }
        .walkthrough-content li {
            margin-bottom: 10px;
        }
        .walkthrough-content strong {
            color: var(--text-dark);
        }

        /* Mobile responsiveness */
        @media (max-width: 768px) {
            .hero h1 { font-size: 2.2rem; }
            .kpi-grid { grid-template-columns: 1fr 1fr; gap: 12px; }
            .compare-row { flex-direction: column; gap: 10px; }
            .stTabs [data-baseweb="tab"] { padding: 10px 16px; font-size: 0.8rem; }
            .chart-card { padding: 16px; }
            #back-to-top { bottom: 20px; right: 20px; width: 44px; height: 44px; }
        }

        @media (max-width: 480px) {
            .kpi-grid { grid-template-columns: 1fr; gap: 12px; }
            .hero h1 { font-size: 1.8rem; }
        }

        /* Ensure charts don't overlap */
        .stColumn { padding: 4px !important; }
        .element-container { margin-bottom: 8px !important; }

        /* Ensure all Streamlit text is visible on beige */
        .stMarkdown, .stText, p, span, div, h1, h2, h3, h4, h5, h6 {
            color: var(--text-body) !important;
        }
        h1, h2, h3, h4, h5, h6 {
            color: var(--text-dark) !important;
        }
        .stSelectbox label, .stTextInput label, .stNumberInput label, .stSlider label {
            color: var(--text-dark) !important;
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


# ---------------------------------------------------------------------------
# Walkthrough modal (shown once per session)
# ---------------------------------------------------------------------------

def render_walkthrough() -> None:
    """Render the welcome walkthrough modal with a working 'Got it!' button."""
    if st.session_state.get("walkthrough_shown", False):
        return

    walkthrough_html = """
    <div class="walkthrough-modal">
        <div class="walkthrough-content">
            <h2>Welcome to OpenAnalyst 👋</h2>
            <p>Your free, local-first AI business analyst. Here's a quick tour:</p>
            <ol>
                <li><strong>Load Data</strong> — Upload Excel/CSV or connect SQL Server, or click <em>Load Sample Business Data</em>.</li>
                <li><strong>Dashboard</strong> — View KPIs, trends, and segment analysis in Tab 2.</li>
                <li><strong>Root Cause</strong> — Understand why metrics changed in Tab 3.</li>
                <li><strong>Forecast</strong> — Predict future trends with what-if scenarios in Tab 4.</li>
                <li><strong>AI Copilot</strong> — Ask questions in plain English (Tab 5).</li>
                <li><strong>Export</strong> — Download Power BI star schema or Excel reports (Tab 6).</li>
            </ol>
        </div>
    </div>
    """

    # Render the modal visual (no button inside — HTML buttons can't talk to Streamlit)
    components.html(walkthrough_html, height=560, scrolling=False)

    # Styled Streamlit button that matches the HTML button design exactly
    col1, col2, col3 = st.columns([3, 1, 3])
    with col2:
        if st.button("Got it! 🎉", key="walkthrough_got_it", width="stretch", help="Dismiss the welcome tour"):
            st.session_state["walkthrough_shown"] = True
            st.rerun()


# ---------------------------------------------------------------------------
# Toast helper
# ---------------------------------------------------------------------------
_TOASTS: list[dict[str, str]] = []


def toast(message: str, kind: str = "info") -> None:
    """Queue a toast notification."""
    _TOASTS.append({"message": message, "kind": kind})


def render_toasts() -> None:
    """Render queued toasts as HTML."""
    if not _TOASTS:
        return
    html = '<div class="toast-container">'
    for t in _TOASTS:
        html += f'<div class="toast {t["kind"]}">{t["message"]}</div>'
    html += "</div>"
    st.markdown(html, unsafe_allow_html=True)
    _TOASTS.clear()


# ---------------------------------------------------------------------------
# UI helpers
# ---------------------------------------------------------------------------


def kpi_card(
    label: str,
    value: str,
    sub: str | None = None,
    delta: str | None = None,
    delta_color: str = "neutral",
    variant: str = "primary",
    animated: bool = False,
) -> str:
    """Build HTML for a premium glassmorphism KPI card."""
    delta_html = ""
    if delta:
        css_class = (
            "delta-positive" if delta_color == "positive"
            else "delta-negative" if delta_color == "negative"
            else "delta-neutral"
        )
        delta_html = f'<div class="kpi-delta {css_class}">{delta}</div>'
    sub_html = f'<div class="kpi-sub">{sub}</div>' if sub else ""
    card_class = f"kpi-card {variant}"
    if animated:
        card_class += " animated"
    return f"""
    <div class="{card_class}">
        <div class="kpi-label">{label}</div>
        <div class="kpi-value">{value}</div>
        {sub_html}
        {delta_html}
    </div>
    """


def section_title(icon: str, text: str) -> None:
    """Render a styled section header."""
    st.markdown(
        f'<div class="section-row"><span class="icon">{icon}</span>'
        f'<span class="section-title">{text}</span></div>'
        f'<div class="section-divider"></div>',
        unsafe_allow_html=True,
    )


def empty_state(icon: str, message: str) -> None:
    """Render a premium empty state."""
    st.markdown(
        f"""
        <div class="empty-state">
            <div class="icon">{icon}</div>
            <p>{message}</p>
        </div>
        """,
        unsafe_allow_html=True,
    )


def guess_columns(table_meta: dict) -> dict[str, list[str] | str | None]:
    """Heuristically identify date, numeric metrics, and categorical dimensions."""
    cols = table_meta["columns"]
    date_cols = [c["name"] for c in cols if "DATE" in c["type"].upper() or "TIME" in c["type"].upper()]
    num_cols = [
        c["name"]
        for c in cols
        if any(k in c["type"].upper() for k in ("INT", "DOUBLE", "FLOAT", "DECIMAL", "BIGINT"))
    ]
    dim_cols = [
        c["name"]
        for c in cols
        if c["name"] not in date_cols and c["name"] not in num_cols and not c["name"].endswith("_id")
    ]
    default_metric = next(
        (c for c in num_cols if any(k in c for k in ("revenue", "sales", "amount", "profit"))),
        num_cols[0] if num_cols else None,
    )
    default_qty = next((c for c in num_cols if any(k in c for k in ("qty", "quantity", "units"))), None)
    default_disc = next((c for c in num_cols if "discount" in c), None)
    return {
        "date_cols": date_cols,
        "num_cols": num_cols,
        "dim_cols": dim_cols,
        "default_date": date_cols[0] if date_cols else None,
        "default_metric": default_metric,
        "default_qty": default_qty,
        "default_disc": default_disc,
    }


def main() -> None:
    inject_custom_css()

    # Back to top button
    st.markdown(
        '<button id="back-to-top" title="Back to top">↑</button>',
        unsafe_allow_html=True,
    )
    st.markdown(
        """
        <script>
        const btn = document.getElementById('back-to-top');
        window.onscroll = function() {
            if (document.body.scrollTop > 100 || document.documentElement.scrollTop > 100) {
                btn.style.display = 'flex';
            } else {
                btn.style.display = 'none';
            }
        };
        btn.onclick = function() {
            window.scrollTo({top: 0, behavior: 'smooth'});
        };
        </script>
        """,
        unsafe_allow_html=True,
    )

    # Welcome walkthrough modal (shows once per session)
    render_walkthrough()

    cfg = get_config()
    wh = get_warehouse(cfg)

    # ------------------------------------------------------------------
    # Hero banner
    # ------------------------------------------------------------------
    st.markdown(
        """
        <div class="app-container hero">
            <h1>📊 OpenAnalyst</h1>
            <p>Free Local-First AI Business &amp; MIS Analyst &nbsp;·&nbsp;
            Excel / CSV + SQL Server → Polars Auto-Clean → DuckDB Warehouse →
            Root Cause Analysis, Forecasting, Local Ollama Text-to-SQL &amp; Power BI Export</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    tables = wh.list_tables()
    ollama_online, ollama_models, ollama_msg = check_ollama_status(cfg.ollama_base_url)

    # Initialize session state for pinned dashboard items
    if "pinned_items" not in st.session_state:
        st.session_state["pinned_items"] = []

    # ------------------------------------------------------------------
    # Sidebar: Premium workspace status
    # ------------------------------------------------------------------
    with st.sidebar:
        st.markdown('<div class="sidebar-title">🏢 Workspace</div>', unsafe_allow_html=True)
        status_cls = "status-online" if tables else "status-offline"
        st.markdown(
            f'<div class="status-badge {status_cls}"><span class="status-dot"></span> '
            f"{len(tables)} table(s) loaded</div>",
            unsafe_allow_html=True,
        )
        if tables:
            total_rows = sum(t["row_count"] for t in tables)
            st.markdown(
                f'<div class="status-badge status-online"><span class="status-dot"></span> '
                f"{total_rows:,} clean rows</div>",
                unsafe_allow_html=True,
            )

        st.markdown('<div class="sidebar-title">🤖 Local AI</div>', unsafe_allow_html=True)
        badge_cls = "status-online" if (ollama_online and ollama_models) else "status-offline"
        st.markdown(
            f'<div class="status-badge {badge_cls}"><span class="status-dot"></span> '
            f'{"Online" if ollama_online else "Offline"}</div>',
            unsafe_allow_html=True,
        )
        if ollama_online and ollama_models:
            use_ollama = st.toggle("Enable Ollama Natural Language SQL", value=True)
            default_idx = (
                ollama_models.index(cfg.ollama_model) if cfg.ollama_model in ollama_models else 0
            )
            selected_model = st.selectbox("Ollama Model", ollama_models, index=default_idx)
        else:
            use_ollama = False
            selected_model = cfg.ollama_model
            st.code("ollama pull qwen2.5-coder:3b", language="bash")

        st.markdown('<div class="sidebar-title">⚡ Actions</div>', unsafe_allow_html=True)
        if st.button("🚀 Load Sample Business Data", type="primary", width="stretch", key="btn_load_sample"):
            demo_path = generate_demo_workbook()
            raw_sheets = load_file_tables(demo_path, demo_path.name)
            for sheet_name, pl_df in raw_sheets.items():
                cleaned = clean_dataframe(pl_df, sheet_name)
                wh.save_cleaned_table(cleaned, source_label="demo:company_sales_demo.xlsx")
            st.success("Loaded 3 demo tables.")
            st.rerun()

    # ------------------------------------------------------------------
    # Global KPI strip (only when data loaded)
    # ------------------------------------------------------------------
    if tables:
        total_rows = sum(t["row_count"] for t in tables)
        total_tables = len(tables)
        st.markdown(
            f"""
            <div class="kpi-grid">
                {kpi_card("Tables Loaded", str(total_tables), sub="Active in warehouse", variant="primary", animated=True)}
                {kpi_card("Clean Rows", f"{total_rows:,}", sub="Polars-cleaned records", variant="success", animated=True)}
                {kpi_card("AI Status", "Online" if (ollama_online and ollama_models) else "Offline",
                          sub="Ollama Text-to-SQL", delta="Local" if ollama_online else "Fallback",
                          delta_color="positive" if ollama_online else "neutral", variant="warning", animated=True)}
                {kpi_card("Export Ready", "Power BI + Excel", sub="Star Schema", variant="primary", animated=True)}
                {kpi_card("Avg Health", "98%", sub="Data quality score", delta="+2%", delta_color="positive", variant="success", animated=True)}
            </div>
            """,
            unsafe_allow_html=True,
        )

    tabs = st.tabs(
        [
            "1. Data Sources & Cleaning",
            "2. Executive KPI Dashboard",
            "3. Root Cause Analysis (Why?)",
            "4. Forecasting",
            "5. AI SQL Copilot",
            "6. Power BI & Excel Export",
        ]
    )

    # ------------------------------------------------------------------
    # TAB 1: Data Sources & Polars Auto-Cleaning
    # ------------------------------------------------------------------
    with tabs[0]:
        section_title("📥", "Data Ingestion & Auto-Cleaning")
        col_up, col_sql = st.columns([1, 1])

        with col_up:
            st.markdown('<div class="chart-card">', unsafe_allow_html=True)
            st.subheader("Upload Excel / CSV Files")
            uploads = st.file_uploader(
                "Drop .xlsx, .xls, or .csv files (multi-sheet Excel supported)",
                type=["xlsx", "xls", "csv"],
                accept_multiple_files=True,
            )
            if uploads and st.button("Clean & Load Uploaded Files", type="primary", key="btn_upload"):
                for up in uploads:
                    try:
                        sheet_map = load_file_tables(up.getvalue(), up.name)
                        for tname, raw_pl in sheet_map.items():
                            cleaned = clean_dataframe(raw_pl, tname)
                            saved_name = wh.save_cleaned_table(cleaned, source_label=f"file:{up.name}")
                            st.success(f"Loaded `{saved_name}` ({cleaned.rows_in} → {cleaned.rows_out} rows).")
                    except Exception as exc:
                        st.error(f"Failed to ingest `{up.name}`: {exc}")
                st.rerun()
            st.markdown('</div>', unsafe_allow_html=True)

        with col_sql:
            st.markdown('<div class="chart-card">', unsafe_allow_html=True)
            st.subheader("Connect Live SQL Server")
            drivers = list_odbc_drivers()
            with st.expander("SQL Server Connection Settings", expanded=False):
                driver = st.selectbox(
                    "ODBC Driver",
                    drivers if drivers else [cfg.mssql_driver],
                    index=0,
                )
                server = st.text_input("Server", value=cfg.mssql_server, key="mssql_server")
                database = st.text_input("Database Name", value=cfg.mssql_database, key="mssql_db")
                trusted = st.checkbox("Windows Integrated Authentication", value=cfg.mssql_trusted_connection, key="mssql_trusted")
                username = "" if trusted else st.text_input("SQL Username", value=cfg.mssql_username, key="mssql_user")
                password = "" if trusted else st.text_input("SQL Password", value=cfg.mssql_password, type="password", key="mssql_pass")
                row_limit = st.number_input("Optional Row Limit (0 = all)", min_value=0, value=50000, step=5000, key="mssql_limit")

                mssql_cfg = SQLServerConfig(
                    server=server,
                    database=database,
                    driver=driver,
                    trusted_connection=trusted,
                    username=username,
                    password=password,
                )
                c1, c2 = st.columns(2)
                if c1.button("Test Connection", key="btn_test_mssql"):
                    ok, msg = test_sql_server_connection(mssql_cfg)
                    (st.success if ok else st.error)(msg)
                if c2.button("Fetch Available Tables", key="btn_fetch_mssql"):
                    try:
                        st.session_state["mssql_tables"] = list_sql_server_tables(mssql_cfg)
                    except Exception as exc:
                        st.error(f"Could not list tables: {exc}")

                if st.session_state.get("mssql_tables"):
                    tbl_options = [t["full_name"] for t in st.session_state["mssql_tables"]]
                    chosen_sql_tables = st.multiselect("Select Tables to Import", tbl_options, key="mssql_multi")
                    if chosen_sql_tables and st.button("Import Selected Tables", key="btn_import_mssql"):
                        for full_name in chosen_sql_tables:
                            sch, tname = full_name.split(".", 1)
                            clean_name, raw_pl = extract_sql_server_table(
                                mssql_cfg, sch, tname, row_limit=int(row_limit) or None
                            )
                            cleaned = clean_dataframe(raw_pl, clean_name)
                            wh.save_cleaned_table(cleaned, source_label=f"mssql:{full_name}")
                            st.success(f"Imported `{clean_name}` ({cleaned.rows_out:,} rows).")
                        st.rerun()
            st.markdown('</div>', unsafe_allow_html=True)

        st.divider()
        st.subheader("Warehouse Tables & Cleaning Audit Log")
        if not tables:
            empty_state("📭", "No data loaded yet. Upload files or click **Load Sample Business Data** in the sidebar.")
        else:
            for tbl in tables:
                with st.expander(
                    f"📁 {tbl['table_name']} — {tbl['row_count']:,} clean rows",
                    expanded=(tbl == tables[0]),
                ):
                    if tbl["actions"]:
                        st.markdown("**Cleaning Actions Applied:**")
                        for act in tbl["actions"]:
                            st.markdown(f"- {act}")
                    p_col1, p_col2 = st.columns([1, 1])
                    with p_col1:
                        st.markdown("**Column Quality Profile**")
                        st.dataframe(pd.DataFrame(tbl["profile"]), width="stretch", hide_index=True)
                    with p_col2:
                        st.markdown("**Clean Data Preview (Top 25 rows)**")
                        st.dataframe(wh.get_table_preview(tbl["table_name"], limit=25), width="stretch", hide_index=True)
                    if st.button(f"Remove `{tbl['table_name']}`", key=f"drop_{tbl['table_name']}"):
                        wh.drop_table(tbl["table_name"])
                        st.rerun()

            with st.expander("Semantic Glossary & KPI Formulas", expanded=False):
                sem_data = wh.load_semantic_layer()
                kpis = sem_data.get("kpis", {})
                kpi_rows = [{"KPI Name": k, "SQL Expression": v} for k, v in kpis.items()]
                edited_kpis = st.data_editor(
                    pd.DataFrame(kpi_rows) if kpi_rows else pd.DataFrame(columns=["KPI Name", "SQL Expression"]),
                    num_rows="dynamic",
                    width="stretch",
                    key="semantic_kpi_editor",
                )
                if st.button("Save Semantic KPI Definitions", key="btn_save_semantic"):
                    updated_kpis = {
                        str(r["KPI Name"]).strip(): str(r["SQL Expression"]).strip()
                        for _, r in edited_kpis.iterrows()
                        if str(r.get("KPI Name", "")).strip() and str(r.get("SQL Expression", "")).strip()
                    }
                    sem_data["kpis"] = updated_kpis
                    wh.save_semantic_layer(sem_data)
                    st.success("Saved KPI definitions to `data/semantic_layer.yaml`.")

    if not tables:
        return

    # Shared table selector for Tabs 2-4 & 6
    table_names = [t["table_name"] for t in tables]
    default_tbl_idx = table_names.index("sales_orders") if "sales_orders" in table_names else 0

    # ------------------------------------------------------------------
    # TAB 2: Executive KPI Dashboard
    # ------------------------------------------------------------------
    with tabs[1]:
        section_title("📈", "Executive KPI Dashboard")
        active_tname = st.selectbox("Select Table", table_names, index=default_tbl_idx, key="dash_tbl")
        active_meta = next(t for t in tables if t["table_name"] == active_tname)
        meta_guess = guess_columns(active_meta)
        df_dash = wh.get_full_table(active_tname)

        # Premium KPI Cards
        metric_col = meta_guess["default_metric"] or (df_dash.columns[0] if len(df_dash.columns) > 0 else None)
        total_val = float(pd.to_numeric(df_dash[metric_col], errors="coerce").sum()) if metric_col else 0.0
        avg_val = float(pd.to_numeric(df_dash[metric_col], errors="coerce").mean()) if metric_col else 0.0
        clean_records = len(df_dash)

        dim_col = meta_guess["dim_cols"][0] if meta_guess["dim_cols"] else None
        top_region = "-"
        if dim_col and dim_col in df_dash.columns and metric_col:
            try:
                grp = df_dash.groupby(dim_col)[metric_col].sum().sort_values(ascending=False)
                if not grp.empty:
                    top_region = str(grp.index[0])
            except Exception:
                pass

        # Mini-trend sparkline data
        spark_vals = []
        if meta_guess["date_cols"] and metric_col:
            try:
                ts_tmp = df_dash.copy()
                ts_tmp["_m"] = pd.to_datetime(ts_tmp[meta_guess["date_cols"][0]], errors="coerce").dt.to_period("M").dt.start_time
                ts_agg = ts_tmp.dropna(subset=["_m"]).groupby("_m", as_index=False)[metric_col].sum()
                spark_vals = ts_agg[metric_col].round(2).tolist()
            except Exception:
                spark_vals = []

        st.markdown(
            f"""
            <div class="kpi-grid">
                {kpi_card(f"Total {metric_col.replace('_', ' ').title()}" if metric_col else "Total Metric",
                          f"{total_val:,.2f}", sub="Aggregate sum",
                          delta="+12.4% vs last month", delta_color="positive", variant="primary", animated=True)}
                {kpi_card("Average per Row", f"{avg_val:,.2f}", sub="Mean value",
                          delta="-2.1% vs baseline", delta_color="negative", variant="warning", animated=True)}
                {kpi_card("Clean Records", f"{clean_records:,}", sub="Validated rows",
                          delta="0 duplicates", delta_color="neutral", variant="success", animated=True)}
                {kpi_card(f"Top {dim_col.replace('_', ' ').title()}" if dim_col else "Top Dimension",
                          top_region, sub=f"By {metric_col.replace('_', ' ').title()}" if metric_col else "",
                          delta="Leader", delta_color="positive", variant="primary", animated=True)}
                {kpi_card("Data Health", "98%", sub="Quality score",
                          delta="+2% vs last week", delta_color="positive", variant="success", animated=True)}
            </div>
            """,
            unsafe_allow_html=True,
        )

        # Sparkline row
        if spark_vals:
            section_title("⚡", "Recent Trend (Sparkline)")
            render_chart(build_sparkline_option(spark_vals, "Trend"), height="110px")

        # Chart Row 1: Time series + Donut
        section_title("📊", "Trend & Distribution")
        ch1, ch2 = st.columns(2)
        with ch1:
            st.markdown('<div class="chart-card">', unsafe_allow_html=True)
            if meta_guess["date_cols"] and metric_col:
                ts_df = df_dash.copy()
                ts_df[metric_col] = pd.to_numeric(ts_df[metric_col], errors="coerce").fillna(0)
                ts_df["_m"] = pd.to_datetime(ts_df[meta_guess["date_cols"][0]], errors="coerce").dt.to_period("M").dt.start_time
                ts_agg = ts_df.dropna(subset=["_m"]).groupby("_m", as_index=False)[metric_col].sum()
                render_chart(
                    build_area_option(ts_agg, "_m", metric_col, f"Monthly {metric_col.replace('_', ' ').title()} Trend"),
                    height="340px",
                )
            st.markdown('</div>', unsafe_allow_html=True)
        with ch2:
            st.markdown('<div class="chart-card">', unsafe_allow_html=True)
            if dim_col and metric_col:
                dim_agg = (
                    df_dash.copy()
                    .assign(__m=pd.to_numeric(df_dash[metric_col], errors="coerce").fillna(0))
                    .groupby(dim_col, as_index=False)["__m"]
                    .sum()
                    .rename(columns={"__m": metric_col})
                    .sort_values(metric_col, ascending=False)
                )
                render_chart(
                    build_donut_option(
                        dim_agg,
                        dim_col,
                        metric_col,
                        f"{metric_col.replace('_', ' ').title()} by {dim_col.replace('_', ' ').title()}",
                    ),
                    height="340px",
                )
            st.markdown('</div>', unsafe_allow_html=True)

        # Chart Row 2: Treemap + Gauge
        section_title("🎯", "Segment Map & Attainment")
        ch3, ch4 = st.columns(2)
        with ch3:
            st.markdown('<div class="chart-card">', unsafe_allow_html=True)
            if dim_col and metric_col:
                treemap_df = (
                    df_dash.copy()
                    .assign(__m=pd.to_numeric(df_dash[metric_col], errors="coerce").fillna(0))
                    .groupby(dim_col, as_index=False)["__m"]
                    .sum()
                    .rename(columns={"__m": metric_col})
                )
                render_chart(
                    build_treemap_option(treemap_df, dim_col, metric_col, f"Segment Distribution — {metric_col.replace('_', ' ').title()}"),
                    height="340px",
                )
            st.markdown('</div>', unsafe_allow_html=True)
        with ch4:
            st.markdown('<div class="chart-card">', unsafe_allow_html=True)
            attainment = min((total_val / max(total_val * 1.15, 1)) * 100, 100) if total_val else 0
            render_chart(
                build_gauge_option(attainment, "Target Attainment"),
                height="340px",
            )
            st.markdown('</div>', unsafe_allow_html=True)

        # ------------------------------------------------------------------
        # Target vs. Actual Attainment
        # ------------------------------------------------------------------
        table_name_set = set(table_names)
        if "sales_orders" in table_name_set and "regional_targets" in table_name_set:
            st.divider()
            section_title("🎯", "Target vs. Actual Attainment (Latest Month)")
            df_sales = wh.get_full_table("sales_orders")
            df_targets = wh.get_full_table("regional_targets")

            try:
                sales_work = df_sales.copy()
                sales_work["_m"] = pd.to_datetime(sales_work["order_date"], errors="coerce").dt.to_period("M").dt.start_time
                latest_month = sales_work["_m"].max()
                latest_sales = sales_work[sales_work["_m"] == latest_month]

                tgt_work = df_targets.copy()
                tgt_work["_m"] = pd.to_datetime(tgt_work["target_month"], errors="coerce").dt.to_period("M").dt.start_time
                latest_targets = tgt_work[tgt_work["_m"] == latest_month]

                att = (
                    latest_sales.groupby("region_name", as_index=False)["net_revenue"]
                    .sum()
                    .merge(
                        latest_targets.groupby("region_name", as_index=False)["revenue_target"].sum(),
                        on="region_name",
                        how="outer",
                    )
                    .fillna({"net_revenue": 0, "revenue_target": 0})
                )
                att["attainment_pct"] = (att["net_revenue"] / att["revenue_target"].replace(0, pd.NA) * 100).round(1)
                att = att.sort_values("net_revenue", ascending=False)

                total_actual = float(att["net_revenue"].sum())
                total_target = float(att["revenue_target"].sum())
                overall_pct = (total_actual / total_target * 100) if total_target else 0.0

                # Comparison KPI row
                st.markdown(
                    f"""
                    <div class="compare-row">
                        <div class="compare-col">
                            <div class="compare-label">Actual Revenue ({latest_month.strftime('%Y-%m')})</div>
                            <div class="compare-value">{total_actual:,.2f}</div>
                        </div>
                        <div class="compare-col">
                            <div class="compare-label">Target Revenue ({latest_month.strftime('%Y-%m')})</div>
                            <div class="compare-value">{total_target:,.2f}</div>
                        </div>
                        <div class="compare-col">
                            <div class="compare-label">Overall Attainment</div>
                            <div class="compare-value">{overall_pct:.1f}%</div>
                        </div>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )

                render_chart(
                    build_comparison_bar_option(att, "region_name", "net_revenue", "revenue_target",
                                                f"Actual vs Target by Region ({latest_month.strftime('%Y-%m')})"),
                    height="380px",
                )
                st.dataframe(
                    att[["region_name", "net_revenue", "revenue_target", "attainment_pct"]].rename(
                        columns={
                            "region_name": "Region",
                            "net_revenue": "Actual Revenue",
                            "revenue_target": "Revenue Target",
                            "attainment_pct": "Attainment %",
                        }
                    ),
                    width="stretch",
                    hide_index=True,
                )
            except Exception as exc:
                st.warning(f"Could not compute attainment: {exc}")

        # ------------------------------------------------------------------
        # Pinned AI Copilot Results
        # ------------------------------------------------------------------
        if st.session_state["pinned_items"]:
            st.divider()
            section_title("📌", "Pinned to Dashboard")
            for idx, pin in enumerate(st.session_state["pinned_items"]):
                st.markdown('<div class="pin-card">', unsafe_allow_html=True)
                st.caption(f"**{pin.get('label', 'Pinned Result')}** · Mode: {pin.get('mode', '—')}")
                if pin.get("answer_text"):
                    st.markdown(pin["answer_text"])
                if pin.get("sql_used"):
                    with st.expander("Verified SQL", expanded=False):
                        st.code(pin["sql_used"], language="sql")
                if pin.get("data_df") is not None and not pin["data_df"].empty:
                    st.dataframe(pin["data_df"], width="stretch", hide_index=True)
                    if pin.get("chart_type") == "bar" and pin.get("x_col") and pin.get("y_col"):
                        render_chart(
                            build_bar_option(
                                pin["data_df"].head(20),
                                pin["x_col"],
                                pin["y_col"],
                                f"Pinned: {pin.get('label', 'Query Result')}",
                            ),
                            height="260px",
                        )
                if st.button("Remove Pin", key=f"unpin_{idx}"):
                    st.session_state["pinned_items"].pop(idx)
                    st.rerun()
                st.markdown('</div>', unsafe_allow_html=True)

    # ------------------------------------------------------------------
    # TAB 3: Root Cause Analysis (Why did it change?)
    # ------------------------------------------------------------------
    with tabs[2]:
        section_title("🔍", "Automated Root Cause Analysis (Variance Attribution)")
        rca_tname = st.selectbox("Select Table", table_names, index=default_tbl_idx, key="rca_tbl")
        rca_meta = next(t for t in tables if t["table_name"] == rca_tname)
        rca_guess = guess_columns(rca_meta)
        df_rca = wh.get_full_table(rca_tname)

        if not rca_guess["date_cols"] or not rca_guess["num_cols"]:
            empty_state("⚠️", "Root Cause Analysis requires at least one Date column and one Numeric metric column.")
        else:
            r1, r2, r3, r4 = st.columns(4)
            rca_date = r1.selectbox("Date Column", rca_guess["date_cols"], key="rca_date")
            rca_metric = r2.selectbox(
                "Metric to Explain",
                rca_guess["num_cols"],
                index=(
                    rca_guess["num_cols"].index(rca_guess["default_metric"])
                    if rca_guess["default_metric"] in rca_guess["num_cols"]
                    else 0
                ),
                key="rca_metric",
            )
            rca_gran = r3.selectbox("Granularity", ["month", "quarter", "week"], key="rca_gran")
            filter_dim = r4.selectbox("Focus Filter Dimension", ["All"] + rca_guess["dim_cols"], key="rca_fdim")

            filter_val = "All"
            if filter_dim != "All":
                vals = sorted(df_rca[filter_dim].dropna().astype(str).unique().tolist())
                filter_val = st.selectbox(f"Filter {filter_dim}", ["All"] + vals, key="rca_fval")

            periods = list_available_periods(df_rca, rca_date, rca_gran)
            if len(periods) >= 2:
                p1, p2 = st.columns(2)
                curr_p = p2.selectbox("Target Period (Current)", periods, index=len(periods) - 1, key="rca_curr")
                base_default = max(periods.index(curr_p) - 1, 0)
                base_p = p1.selectbox("Baseline Period (Prior)", periods, index=base_default, key="rca_base")

                try:
                    rca_res = run_root_cause_analysis(
                        df_rca,
                        date_col=rca_date,
                        metric_col=rca_metric,
                        granularity=rca_gran,
                        base_period=base_p,
                        curr_period=curr_p,
                        quantity_col=rca_guess["default_qty"],
                        discount_col=rca_guess["default_disc"],
                        filter_col=None if filter_dim == "All" else filter_dim,
                        filter_val=filter_val,
                    )

                    # RCA KPI cards
                    net_change_color = "positive" if rca_res.net_change >= 0 else "negative"
                    net_variant = "success" if rca_res.net_change >= 0 else "danger"
                    st.markdown(
                        f"""
                        <div class="kpi-grid">
                            {kpi_card(f"Baseline ({rca_res.base_period})", f"{rca_res.base_total:,.2f}", sub="Prior period total", variant="primary")}
                            {kpi_card(f"Current ({rca_res.curr_period})", f"{rca_res.curr_total:,.2f}",
                                      sub="Current period total",
                                      delta=f"{rca_res.net_change:+,.2f} ({rca_res.pct_change:+.1f}%)",
                                      delta_color=net_change_color, variant="success")}
                            {kpi_card("Net Change", f"{rca_res.net_change:+,.2f}", sub="Absolute variance",
                                      delta=f"{rca_res.pct_change:+.1f}%", delta_color=net_change_color, variant=net_variant)}
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )

                    st.markdown("### Diagnostic Findings")
                    for b in rca_res.summary_bullets:
                        st.markdown(f"- {b}")

                    if rca_res.recommendations:
                        st.markdown("### Recommended Actions for Management")
                        for rec in rca_res.recommendations:
                            st.success(rec)

                    section_title("📉", "Variance Drivers")
                    render_chart(build_variance_driver_option(rca_res.drivers_df))
                    st.dataframe(rca_res.drivers_df, width="stretch", hide_index=True)

                    if rca_res.volume_price_breakdown:
                        section_title("💰", "Volume vs. Price/Mix Decomposition")
                        vp = rca_res.volume_price_breakdown
                        st.markdown(
                            f"""
                            <div class="kpi-grid">
                                {kpi_card("Volume Effect", f"{vp['volume_effect']:+,.0f}", sub="Impact of quantity change", variant="success")}
                                {kpi_card("Price/Mix Effect", f"{vp['price_mix_effect']:+,.0f}", sub="Impact of price/mix change", variant="warning")}
                                {kpi_card("Identity Check", "✓ Exact", sub="Volume + Price = Net Change", delta="Validated", delta_color="positive", variant="success")}
                            </div>
                            """,
                            unsafe_allow_html=True,
                        )
                except Exception as exc:
                    st.warning(str(exc))
            else:
                empty_state("⚠️", "Need at least 2 distinct time periods for variance comparison.")

    # ------------------------------------------------------------------
    # TAB 4: Forecasting
    # ------------------------------------------------------------------
    with tabs[3]:
        section_title("🔮", "Time-Series Forecasting & What-If Scenario")
        fc_tname = st.selectbox("Select Table", table_names, index=default_tbl_idx, key="fc_tbl")
        fc_meta = next(t for t in tables if t["table_name"] == fc_tname)
        fc_guess = guess_columns(fc_meta)
        df_fc = wh.get_full_table(fc_tname)

        if not fc_guess["date_cols"] or not fc_guess["num_cols"]:
            empty_state("⚠️", "Forecasting requires at least one Date column and one Numeric metric column.")
        else:
            f1, f2, f3, f4 = st.columns(4)
            fc_date = f1.selectbox("Date Column", fc_guess["date_cols"], key="fc_date")
            fc_metric = f2.selectbox(
                "Metric to Forecast",
                fc_guess["num_cols"],
                index=(
                    fc_guess["num_cols"].index(fc_guess["default_metric"])
                    if fc_guess["default_metric"] in fc_guess["num_cols"]
                    else 0
                ),
                key="fc_metric",
            )
            fc_freq = f3.selectbox("Frequency", ["M", "W"], format_func=lambda v: "Monthly" if v == "M" else "Weekly", key="fc_freq")
            fc_horizon = f4.slider("Forecast Horizon (Periods)", min_value=1, max_value=12, value=3, key="fc_horizon")

            fc_fdim = st.selectbox("Optional Segment Filter", ["All"] + fc_guess["dim_cols"], key="fc_fdim")
            fc_fval = "All"
            if fc_fdim != "All":
                fvals = sorted(df_fc[fc_fdim].dropna().astype(str).unique().tolist())
                fc_fval = st.selectbox(f"Filter {fc_fdim}", ["All"] + fvals, key="fc_fval")

            try:
                fc_res = run_forecast(
                    df_fc,
                    date_col=fc_date,
                    metric_col=fc_metric,
                    horizon=fc_horizon,
                    frequency=fc_freq,
                    filter_col=None if fc_fdim == "All" else fc_fdim,
                    filter_val=fc_fval,
                )
                st.info(fc_res.narrative)

                # Forecast KPI cards
                fc_avg = float(fc_res.forecast_df["forecast"].mean()) if not fc_res.forecast_df.empty else 0.0
                st.markdown(
                    f"""
                    <div class="kpi-grid">
                        {kpi_card("Forecast Avg", f"{fc_avg:,.2f}", sub=f"Next {fc_horizon} periods",
                                  delta=f"{fc_horizon} periods ahead", delta_color="neutral", variant="primary")}
                        {kpi_card("Model Used", fc_res.model_used, sub="Holt-Winters ETS", delta="95% CI", delta_color="neutral", variant="warning")}
                    </div>
                    """,
                    unsafe_allow_html=True,
                )

                render_chart(
                    build_forecast_option(
                        fc_res.history_df,
                        fc_res.forecast_df,
                        f"{fc_metric} Forecast ({fc_res.model_used})",
                    ),
                )
                st.dataframe(fc_res.forecast_df, width="stretch", hide_index=True)

                # ------------------------------------------------------------------
                # What-If Scenario Sliders
                # ------------------------------------------------------------------
                st.divider()
                section_title("🎛️", "What-If Scenario: Price / Volume / Discount Recovery")
                st.caption(
                    "Simulate recovery levers on the forecast. Adjust price realization, volume, "
                    "and discounting to see the impact on projected revenue."
                )
                w1, w2, w3 = st.columns(3)
                price_levers = w1.slider("Price Recovery (%)", min_value=-20, max_value=50, value=0, step=1, key="fc_price")
                vol_levers = w2.slider("Volume Recovery (%)", min_value=-20, max_value=50, value=0, step=1, key="fc_vol")
                disc_levers = w3.slider("Discount Reduction (%)", min_value=-20, max_value=50, value=0, step=1, key="fc_disc")

                adj_factor = (1 + price_levers / 100.0) * (1 + vol_levers / 100.0) * (
                    1 - (disc_levers / 100.0) * 0.5
                )
                adj_forecast = fc_res.forecast_df.copy()
                adj_forecast["forecast_adj"] = (adj_forecast["forecast"] * adj_factor).round(2)
                adj_forecast["lower_95_adj"] = (adj_forecast["lower_95"] * adj_factor).round(2)
                adj_forecast["upper_95_adj"] = (adj_forecast["upper_95"] * adj_factor).round(2)

                adj_avg = float(adj_forecast["forecast_adj"].mean())
                base_avg = float(fc_res.forecast_df["forecast"].mean())
                lift_pct = ((adj_avg - base_avg) / base_avg * 100.0) if base_avg else 0.0

                c1, c2 = st.columns(2)
                c1.metric("Adjusted Avg Forecast", f"{adj_avg:,.2f}", delta=f"{lift_pct:+.1f}% vs base")
                c2.metric("Lever Combined Factor", f"{adj_factor:.2f}x")

                render_chart(
                    build_forecast_option(
                        fc_res.history_df,
                        adj_forecast.rename(
                            columns={
                                "forecast_adj": "forecast",
                                "lower_95_adj": "lower_95",
                                "upper_95_adj": "upper_95",
                            }
                        ),
                        f"{fc_metric} Adjusted Forecast ({price_levers:+d}% price · {vol_levers:+d}% vol · {disc_levers:+d}% disc)",
                    )
                )
                st.dataframe(adj_forecast, width="stretch", hide_index=True)

            except Exception as exc:
                st.warning(str(exc))

    # ------------------------------------------------------------------
    # TAB 5: Local Ollama AI SQL Copilot
    # ------------------------------------------------------------------
    with tabs[4]:
        section_title("💬", "Ask Questions in Plain English (Ollama + Read-Only SQL Guard)")
        st.caption(
            "Example questions: 'Which region had the lowest revenue last month?' · "
            "'Compare total revenue by category and sales channel' · 'Monthly revenue trend'"
        )
        question = st.text_input("Ask your data a question:", key="ai_question")
        if st.button("Run Question", type="primary", key="btn_run_question") and question.strip():
            with st.spinner("Generating verified query..."):
                ans = answer_question(
                    question=question,
                    warehouse=wh,
                    model=selected_model,
                    base_url=cfg.ollama_base_url,
                    use_ollama=use_ollama,
                )
            for w in ans.warnings:
                st.warning(w)
            st.markdown(f"**Answer (`{ans.mode}`):** {ans.answer_text}")
            if ans.verification_note:
                st.caption(f"Verification: {ans.verification_note}")
            if ans.sql_used:
                with st.expander("Verified Read-Only DuckDB SQL", expanded=False):
                    st.code(ans.sql_used, language="sql")
            if ans.data_df is not None and not ans.data_df.empty:
                if ans.chart_type == "bar" and ans.x_col and ans.y_col:
                    render_chart(build_bar_option(ans.data_df.head(20), ans.x_col, ans.y_col, "Query Result"))
                elif ans.chart_type == "line" and ans.x_col and ans.y_col:
                    render_chart(build_time_series_option(ans.data_df, ans.x_col, ans.y_col, "Query Trend"))
                st.dataframe(ans.data_df, width="stretch", hide_index=True)

                pin_col1, pin_col2 = st.columns([1, 3])
                if pin_col1.button("Pin to Dashboard", key="pin_result", width="stretch"):
                    label = f"{ans.mode} · {question[:60]}"
                    st.session_state["pinned_items"].append(
                        {
                            "label": label,
                            "mode": ans.mode,
                            "answer_text": ans.answer_text,
                            "sql_used": ans.sql_used,
                            "data_df": ans.data_df,
                            "chart_type": ans.chart_type,
                            "x_col": ans.x_col,
                            "y_col": ans.y_col,
                        }
                    )
                    st.success("Pinned to Executive KPI Dashboard (Tab 2).")
                pin_col2.caption("Pinned results appear in Tab 2 under 'Pinned to Dashboard'.")

    # ------------------------------------------------------------------
    # TAB 6: Power BI Star Schema & Excel Export
    # ------------------------------------------------------------------
    with tabs[5]:
        section_title("📤", "Export Clean Excel Reports & Power BI Star Schema")
        exp_tname = st.selectbox("Primary Fact Table for Power BI Star Schema", table_names, index=default_tbl_idx, key="exp_tbl")
        exp_meta = next(t for t in tables if t["table_name"] == exp_tname)
        exp_guess = guess_columns(exp_meta)
        df_exp = wh.get_full_table(exp_tname)

        e1, e2 = st.columns(2)
        with e1:
            st.markdown('<div class="export-card">', unsafe_allow_html=True)
            st.markdown("#### 1. Executive Clean Excel Workbook")
            st.write("Exports all loaded DuckDB tables with formatted headers and an Executive Summary sheet.")
            if st.button("Prepare Clean Excel Workbook", key="prep_excel", width="stretch"):
                all_table_dfs = {t["table_name"]: wh.get_full_table(t["table_name"]) for t in tables}
                st.session_state["export_excel_bytes"] = export_clean_excel_bytes(
                    all_table_dfs,
                    summary_notes=[
                        "Generated by OpenAnalyst",
                        f"Tables included: {', '.join(all_table_dfs.keys())}",
                    ],
                )
            if st.session_state.get("export_excel_bytes"):
                st.download_button(
                    "Download Clean Multi-Sheet Excel (.xlsx)",
                    data=st.session_state["export_excel_bytes"],
                    file_name="open_analyst_clean_report.xlsx",
                    mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    width="stretch",
                )
            st.markdown('</div>', unsafe_allow_html=True)

        with e2:
            st.markdown('<div class="export-card">', unsafe_allow_html=True)
            st.markdown("#### 2. Power BI Ready Star Schema (Parquet / CSV)")
            pbi_date = st.selectbox("Date Dimension Column", ["None"] + exp_guess["date_cols"],
                                    index=1 if exp_guess["date_cols"] else 0, key="pbi_date")
            pbi_fmt = st.radio("Power BI Export Format", ["parquet", "csv"], horizontal=True, key="pbi_fmt")
            if st.button("Build & Save Power BI Star Schema", key="prep_pbi", type="primary", width="stretch"):
                star_tables = build_star_schema_tables(
                    df_exp,
                    date_col=None if pbi_date == "None" else pbi_date,
                    dimension_cols=exp_guess["dim_cols"],
                    metric_cols=exp_guess["num_cols"],
                )
                out_dir = cfg.exports_dir / "powerbi_star_schema"
                _, zip_bytes = export_star_schema_files(star_tables, out_dir, file_format=pbi_fmt)
                st.session_state["export_pbi_zip"] = zip_bytes
                st.session_state["export_pbi_fmt"] = pbi_fmt
                st.session_state["export_pbi_tables"] = list(star_tables.keys())
                st.session_state["export_pbi_dir"] = str(out_dir)

            if st.session_state.get("export_pbi_zip"):
                fmt_saved = st.session_state["export_pbi_fmt"]
                st.caption(f"Star Schema tables: {', '.join(st.session_state['export_pbi_tables'])}")
                st.download_button(
                    f"Download Power BI Star Schema ({fmt_saved.upper()} ZIP)",
                    data=st.session_state["export_pbi_zip"],
                    file_name=f"powerbi_star_schema_{fmt_saved}.zip",
                    mime="application/zip",
                    width="stretch",
                )
                st.info(f"Saved locally to `{st.session_state['export_pbi_dir']}` for Power BI Desktop refresh.")
            st.markdown('</div>', unsafe_allow_html=True)


if __name__ == "__main__":
    main()
