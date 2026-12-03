"""Reusable Apache ECharts option builders for KPI trends, segments, RCA, and forecasts."""

from __future__ import annotations

from typing import Any

import pandas as pd


def _base_tooltip(trigger: str = "axis") -> dict[str, Any]:
    return {"trigger": trigger, "confine": True}


def build_time_series_option(
    df: pd.DataFrame,
    date_col: str,
    metric_col: str,
    title: str,
) -> dict[str, Any]:
    """Build a clean ECharts area/line chart option for time-series trends."""
    if df.empty:
        return {}
    work = df.copy()
    work[date_col] = pd.to_datetime(work[date_col]).dt.strftime("%Y-%m-%d")
    work = work.sort_values(date_col)
    x_vals = work[date_col].tolist()
    y_vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[metric_col]]

    return {
        "title": {"text": title, "left": "left", "textStyle": {"fontSize": 14}},
        "tooltip": _base_tooltip("axis"),
        "grid": {"left": "5%", "right": "4%", "bottom": "12%", "containLabel": True},
        "xAxis": {"type": "category", "data": x_vals, "boundaryGap": False},
        "yAxis": {"type": "value"},
        "series": [
            {
                "name": metric_col.replace("_", " ").title(),
                "type": "line",
                "smooth": True,
                "data": y_vals,
                "areaStyle": {"opacity": 0.18},
                "lineStyle": {"width": 3},
            }
        ],
    }


def build_bar_option(
    df: pd.DataFrame,
    category_col: str,
    metric_col: str,
    title: str,
    horizontal: bool = False,
) -> dict[str, Any]:
    """Build a clean ECharts bar chart option for categorical comparisons."""
    if df.empty:
        return {}
    work = df.copy().sort_values(metric_col, ascending=horizontal)
    cats = [str(v) for v in work[category_col]]
    vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[metric_col]]

    cat_axis = {"type": "category", "data": cats}
    val_axis = {"type": "value"}

    return {
        "title": {"text": title, "left": "left", "textStyle": {"fontSize": 14}},
        "tooltip": _base_tooltip("axis"),
        "grid": {"left": "4%", "right": "4%", "bottom": "12%", "containLabel": True},
        "xAxis": val_axis if horizontal else cat_axis,
        "yAxis": cat_axis if horizontal else val_axis,
        "series": [
            {
                "name": metric_col.replace("_", " ").title(),
                "type": "bar",
                "data": vals,
                "itemStyle": {"borderRadius": [4, 4, 0, 0] if not horizontal else [0, 4, 4, 0]},
            }
        ],
    }


def build_variance_driver_option(
    drivers_df: pd.DataFrame,
    title: str = "Top Variance Drivers (Period-over-Period)",
    max_items: int = 12,
) -> dict[str, Any]:
    """Build a diverging horizontal bar chart highlighting positive vs. negative variance drivers."""
    if drivers_df.empty:
        return {}
    work = drivers_df.head(max_items).copy().sort_values("net_change", ascending=True)
    labels = [f"{r['dimension']}: {r['segment']}" for _, r in work.iterrows()]
    series_data = []
    for _, row in work.iterrows():
        val = round(float(row["net_change"]), 2)
        color = "#16a34a" if val >= 0 else "#dc2626"
        series_data.append({"value": val, "itemStyle": {"color": color}})

    return {
        "title": {"text": title, "left": "left", "textStyle": {"fontSize": 14}},
        "tooltip": _base_tooltip("axis"),
        "grid": {"left": "4%", "right": "6%", "bottom": "8%", "containLabel": True},
        "xAxis": {"type": "value", "name": "Net Change"},
        "yAxis": {"type": "category", "data": labels},
        "series": [
            {
                "name": "Net Change",
                "type": "bar",
                "data": series_data,
            }
        ],
    }


def build_donut_option(
    df: pd.DataFrame,
    category_col: str,
    metric_col: str,
    title: str,
) -> dict[str, Any]:
    """Build a premium donut chart showing metric distribution by category."""
    if df.empty:
        return {}
    work = df.copy().sort_values(metric_col, ascending=False).head(8)
    cats = [str(v) for v in work[category_col]]
    vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[metric_col]]

    colors = [
        "#818cf8", "#c4b5fd", "#a78bfa", "#ddd6fe",
        "#ede9fe", "#f5f3ff", "#e0e7ff", "#dbeafe",
    ]

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 16, "color": "#94a3b8", "fontWeight": "500"},
        },
        "tooltip": {"trigger": "item", "confine": True},
        "legend": {
            "orient": "vertical",
            "left": "left",
            "top": "middle",
            "textStyle": {"color": "#64748b", "fontSize": 12},
        },
        "series": [
            {
                "name": metric_col,
                "type": "pie",
                "radius": ["42%", "70%"],
                "center": ["62%", "50%"],
                "avoidLabelOverlap": False,
                "itemStyle": {
                    "borderRadius": 6,
                    "borderColor": "#0f172a",
                    "borderWidth": 3,
                },
                "color": colors,
                "label": {"show": False},
                "labelLine": {"show": False},
                "data": [
                    {
                        "value": v,
                        "name": c,
                        "itemStyle": {"color": colors[i % len(colors)]},
                    }
                    for i, (c, v) in enumerate(zip(cats, vals))
                ],
            }
        ],
    }


def build_gauge_option(
    value: float,
    title: str,
    min_val: float = 0,
    max_val: float = 100,
) -> dict[str, Any]:
    """Build an elegant gauge chart for KPI attainment / health scores."""
    if value >= 90:
        color = "#16a34a"  # emerald
    elif value >= 70:
        color = "#eab308"  # amber
    else:
        color = "#ef4444"  # rose

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 16, "color": "#94a3b8", "fontWeight": "500"},
        },
        "tooltip": {"formatter": "{a} <br/>{b} : {c}%"},
        "series": [
            {
                "name": title,
                "type": "gauge",
                "startAngle": 180,
                "endAngle": 0,
                "min": min_val,
                "max": max_val,
                "detail": {
                    "valueAnimation": True,
                    "fontSize": 26,
                    "fontWeight": "700",
                    "color": color,
                    "formatter": "{value}%",
                },
                "data": [{"value": round(value, 1), "name": "Attainment"}],
                "axisLine": {
                    "lineStyle": {
                        "width": 16,
                        "color": [
                            [0.33, "#ef4444"],
                            [0.66, "#eab308"],
                            [1, "#16a34a"],
                        ],
                    }
                },
                "axisLabel": {
                    "distance": 20,
                    "color": "#64748b",
                    "fontSize": 11,
                },
                "axisTick": {"distance": -10, "length": 6, "lineStyle": {"color": "#64748b"}},
                "splitLine": {
                    "distance": -12,
                    "length": 8,
                    "lineStyle": {"color": "#64748b"},
                },
                "pointer": {"icon": "path://M12.8,0.1l12,40.1M9.7,0.2l-7.4,20.5M5.1,0.2l-5.6,18.2M1.9,0.2l-2.3,7.7", "length": 12, "width": 3},
            }
        ],
    }


def build_forecast_option(
    history_df: pd.DataFrame,
    forecast_df: pd.DataFrame,
    title: str,
) -> dict[str, Any]:
    """Build an ECharts actual-vs-forecast line chart with confidence interval bounds."""
    if history_df.empty and forecast_df.empty:
        return {}

    hist_dates = pd.to_datetime(history_df["period"]).dt.strftime("%Y-%m-%d").tolist()
    fc_dates = pd.to_datetime(forecast_df["period"]).dt.strftime("%Y-%m-%d").tolist()
    all_dates = hist_dates + fc_dates

    hist_vals: list[float | None] = [round(float(v), 2) for v in history_df["actual"]] + [
        None
    ] * len(fc_dates)

    # Connect forecast seamlessly to last actual point
    last_actual = round(float(history_df["actual"].iloc[-1]), 2) if not history_df.empty else None
    prefix_none: list[float | None] = [None] * max(len(hist_dates) - 1, 0)
    fc_vals = prefix_none + ([last_actual] if last_actual is not None else []) + [
        round(float(v), 2) for v in forecast_df["forecast"]
    ]
    lower_vals = prefix_none + ([last_actual] if last_actual is not None else []) + [
        round(float(v), 2) for v in forecast_df["lower_95"]
    ]
    upper_vals = prefix_none + ([last_actual] if last_actual is not None else []) + [
        round(float(v), 2) for v in forecast_df["upper_95"]
    ]

    return {
        "title": {"text": title, "left": "left", "textStyle": {"fontSize": 14}},
        "tooltip": _base_tooltip("axis"),
        "legend": {"data": ["Actual", "Forecast", "Lower 95%", "Upper 95%"], "bottom": 0},
        "grid": {"left": "5%", "right": "4%", "bottom": "14%", "containLabel": True},
        "xAxis": {"type": "category", "data": all_dates},
        "yAxis": {"type": "value"},
        "series": [
            {"name": "Actual", "type": "line", "data": hist_vals, "smooth": True, "lineStyle": {"width": 3}},
            {
                "name": "Forecast",
                "type": "line",
                "data": fc_vals,
                "smooth": True,
                "lineStyle": {"width": 3, "type": "dashed"},
            },
            {
                "name": "Upper 95%",
                "type": "line",
                "data": upper_vals,
                "smooth": True,
                "lineStyle": {"width": 1, "type": "dotted"},
                "symbol": "none",
            },
            {
                "name": "Lower 95%",
                "type": "line",
                "data": lower_vals,
                "smooth": True,
                "lineStyle": {"width": 1, "type": "dotted"},
                "symbol": "none",
            },
        ],
    }
