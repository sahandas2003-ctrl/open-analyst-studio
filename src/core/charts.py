"""Reusable Apache ECharts option builders for KPI trends, segments, RCA, and forecasts."""

from __future__ import annotations

from typing import Any

import pandas as pd


# ---------------------------------------------------------------------------
# Beige / Warm Modern Color Palette
# ---------------------------------------------------------------------------
BEIGE_COLORS = [
    "#c5a059",  # warm gold
    "#d4b483",  # soft beige
    "#e8dcc4",  # cream
    "#f3e9d2",  # light cream
    "#b08d57",  # muted gold
    "#a39172",  # taupe
    "#d4a373",  # sandy brown
    "#cfb997",  # pale sand
    "#8d6e63",  # warm brown
    "#c0a080",  # desert sand
]

CHART_GRADIENT = {
    "type": "linear",
    "x": 0,
    "y": 0,
    "x2": 0,
    "y2": 1,
    "colorStops": [
        {"offset": 0, "color": "rgba(197, 160, 89, 0.45)"},
        {"offset": 1, "color": "rgba(255, 250, 240, 0.05)"},
    ],
}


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
        "title": {
            "text": title,
            "left": "left",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": _base_tooltip("axis"),
        "grid": {"left": "6%", "right": "4%", "bottom": "12%", "top": "14%", "containLabel": True},
        "xAxis": {
            "type": "category",
            "data": x_vals,
            "boundaryGap": False,
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
        },
        "yAxis": {
            "type": "value",
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
            "splitLine": {"lineStyle": {"color": "#e8e2d8", "type": "dashed"}},
        },
        "series": [
            {
                "name": metric_col.replace("_", " ").title(),
                "type": "line",
                "smooth": True,
                "data": y_vals,
                "showSymbol": False,
                "lineStyle": {"width": 3, "color": "#c5a059"},
                "areaStyle": CHART_GRADIENT,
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
        "title": {
            "text": title,
            "left": "left",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": _base_tooltip("axis"),
        "grid": {"left": "4%", "right": "4%", "bottom": "12%", "top": "14%", "containLabel": True},
        "xAxis": val_axis if horizontal else cat_axis,
        "yAxis": cat_axis if horizontal else val_axis,
        "series": [
            {
                "name": metric_col.replace("_", " ").title(),
                "type": "bar",
                "data": vals,
                "itemStyle": {
                    "color": "#c5a059",
                    "borderRadius": [4, 4, 0, 0] if not horizontal else [0, 4, 4, 0],
                },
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
        color = "#7cb342" if val >= 0 else "#d9534f"
        series_data.append({"value": val, "itemStyle": {"color": color}})

    return {
        "title": {
            "text": title,
            "left": "left",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": _base_tooltip("axis"),
        "grid": {"left": "4%", "right": "6%", "bottom": "8%", "top": "14%", "containLabel": True},
        "xAxis": {"type": "value", "name": "Net Change", "axisLabel": {"color": "#6d4c41"}},
        "yAxis": {"type": "category", "data": labels, "axisLabel": {"color": "#6d4c41"}},
        "series": [
            {
                "name": "Net Change",
                "type": "bar",
                "data": series_data,
            }
        ],
    }


def scenario_forecast_frame(forecast_df: pd.DataFrame, factor: float) -> pd.DataFrame:
    """Scale a forecast for a what-if chart without duplicating series column names.

    ``DataFrame.rename`` onto names that already exist yields duplicate labels.
    Iterating those labels raises ``ValueError: could not convert string to float: 'forecast'``.
    """
    return pd.DataFrame(
        {
            "period": forecast_df["period"].to_numpy(),
            "forecast": (forecast_df["forecast"] * factor).round(2).to_numpy(),
            "lower_95": (forecast_df["lower_95"] * factor).round(2).to_numpy(),
            "upper_95": (forecast_df["upper_95"] * factor).round(2).to_numpy(),
        }
    )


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
        "title": {
            "text": title,
            "left": "left",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": _base_tooltip("axis"),
        "legend": {
            "data": ["Actual", "Forecast", "Lower 95%", "Upper 95%"],
            "bottom": 0,
            "textStyle": {"color": "#6d4c41", "fontSize": 11},
        },
        "grid": {"left": "5%", "right": "4%", "bottom": "14%", "top": "14%", "containLabel": True},
        "xAxis": {"type": "category", "data": all_dates, "axisLabel": {"color": "#6d4c41", "fontSize": 10}},
        "yAxis": {"type": "value", "axisLabel": {"color": "#6d4c41", "fontSize": 10}},
        "series": [
            {
                "name": "Actual",
                "type": "line",
                "data": hist_vals,
                "smooth": True,
                "lineStyle": {"width": 3, "color": "#8d6e63"},
            },
            {
                "name": "Forecast",
                "type": "line",
                "data": fc_vals,
                "smooth": True,
                "lineStyle": {"width": 3, "type": "dashed", "color": "#c5a059"},
            },
            {
                "name": "Upper 95%",
                "type": "line",
                "data": upper_vals,
                "smooth": True,
                "lineStyle": {"width": 1, "type": "dotted", "color": "#d4b483"},
                "symbol": "none",
            },
            {
                "name": "Lower 95%",
                "type": "line",
                "data": lower_vals,
                "smooth": True,
                "lineStyle": {"width": 1, "type": "dotted", "color": "#d4b483"},
                "symbol": "none",
            },
        ],
    }


# ---------------------------------------------------------------------------
# Premium chart builders (Beige / Warm Theme)
# ---------------------------------------------------------------------------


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

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {"trigger": "item", "confine": True},
        "legend": {
            "orient": "vertical",
            "left": "left",
            "top": "middle",
            "textStyle": {"color": "#6d4c41", "fontSize": 11},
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
                    "borderColor": "#faf9f6",
                    "borderWidth": 4,
                },
                "color": BEIGE_COLORS,
                "label": {"show": False},
                "labelLine": {"show": False},
                "data": [
                    {
                        "value": v,
                        "name": c,
                        "itemStyle": {"color": BEIGE_COLORS[i % len(BEIGE_COLORS)]},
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
        color = "#7cb342"
    elif value >= 70:
        color = "#d4a017"
    else:
        color = "#d9534f"

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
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
                    "fontSize": 24,
                    "fontWeight": "700",
                    "color": color,
                    "formatter": "{value}%",
                },
                "data": [{"value": round(value, 1), "name": "Attainment"}],
                "axisLine": {
                    "lineStyle": {
                        "width": 14,
                        "color": [
                            [0.33, "#d9534f"],
                            [0.66, "#d4a017"],
                            [1, "#7cb342"],
                        ],
                    }
                },
                "axisLabel": {"distance": 20, "color": "#6d4c41", "fontSize": 10},
                "axisTick": {"distance": -10, "length": 6, "lineStyle": {"color": "#6d4c41"}},
                "splitLine": {"distance": -12, "length": 8, "lineStyle": {"color": "#6d4c41"}},
                "pointer": {
                    "icon": "path://M12.8,0.1l12,40.1M9.7,0.2l-7.4,20.5M5.1,0.2l-5.6,18.2M1.9,0.2l-2.3,7.7",
                    "length": 12,
                    "width": 3,
                },
            }
        ],
    }


def build_area_option(
    df: pd.DataFrame,
    date_col: str,
    metric_col: str,
    title: str,
) -> dict[str, Any]:
    """Build a premium gradient area chart for time-series trends."""
    if df.empty:
        return {}
    work = df.copy()
    work[date_col] = pd.to_datetime(work[date_col]).dt.strftime("%Y-%m-%d")
    work = work.sort_values(date_col)
    x_vals = work[date_col].tolist()
    y_vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[metric_col]]

    return {
        "title": {
            "text": title,
            "left": "left",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {"trigger": "axis", "confine": True},
        "grid": {"left": "6%", "right": "4%", "bottom": "12%", "top": "14%", "containLabel": True},
        "xAxis": {
            "type": "category",
            "data": x_vals,
            "boundaryGap": False,
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
        },
        "yAxis": {
            "type": "value",
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
            "splitLine": {"lineStyle": {"color": "#e8e2d8", "type": "dashed"}},
        },
        "series": [
            {
                "name": metric_col.replace("_", " ").title(),
                "type": "line",
                "smooth": True,
                "data": y_vals,
                "showSymbol": False,
                "lineStyle": {"width": 3, "color": "#c5a059"},
                "areaStyle": CHART_GRADIENT,
            }
        ],
    }


def build_heatmap_option(
    df: pd.DataFrame,
    title: str = "Correlation Heatmap",
) -> dict[str, Any]:
    """Build a premium correlation heatmap for numeric columns."""
    if df.empty:
        return {}
    numeric = df.select_dtypes(include="number")
    if numeric.empty or numeric.shape[1] < 2:
        return {}

    corr = numeric.corr().round(2)
    cols = [str(c) for c in corr.columns]
    idx = [str(i) for i in corr.index]

    data = []
    for i, row_name in enumerate(idx):
        for j, col_name in enumerate(cols):
            val = float(corr.iloc[i, j])
            data.append([j, i, val])

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {
            "trigger": "item",
            "formatter": "{b} vs {c}<br/>Correlation: {d}",
        },
        "xAxis": {
            "type": "category",
            "data": cols,
            "axisLabel": {"rotate": 45, "color": "#6d4c41", "fontSize": 10},
            "axisTick": {"show": False},
            "axisLine": {"show": False},
        },
        "yAxis": {
            "type": "category",
            "data": idx,
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
            "axisTick": {"show": False},
            "axisLine": {"show": False},
        },
        "visualMap": {
            "min": -1,
            "max": 1,
            "calculable": True,
            "orient": "horizontal",
            "left": "center",
            "bottom": "5%",
            "inRange": {
                "color": ["#d9534f", "#faf9f6", "#7cb342"],
            },
            "controller": {"inRange": {"color": "#c5a059"}},
            "itemWidth": 20,
            "itemHeight": 140,
        },
        "grid": {"left": "10%", "right": "10%", "bottom": "20%", "top": "15%"},
        "series": [
            {
                "name": "Correlation",
                "type": "heatmap",
                "data": data,
                "radius": 8,
                "label": {
                    "show": True,
                    "formatter": "{c}",
                    "color": "#3e2723",
                    "fontWeight": "600",
                },
                "itemStyle": {"borderColor": "#faf9f6", "borderWidth": 2},
            }
        ],
    }


def build_treemap_option(
    df: pd.DataFrame,
    category_col: str,
    metric_col: str,
    title: str,
) -> dict[str, Any]:
    """Build a premium treemap showing hierarchical metric distribution."""
    if df.empty:
        return {}
    work = df.copy().sort_values(metric_col, ascending=False).head(20)
    cats = [str(v) for v in work[category_col]]
    vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[metric_col]]

    data = []
    for i, (c, v) in enumerate(zip(cats, vals)):
        data.append({
            "name": f"{c} ({v:,.2f})",
            "value": v,
            "itemStyle": {"color": BEIGE_COLORS[i % len(BEIGE_COLORS)]},
        })

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {
            "trigger": "item",
            "formatter": "{b}<br/>Value: {c}",
        },
        "series": [
            {
                "name": metric_col,
                "type": "treemap",
                "visibleMin": 5,
                "label": {
                    "show": True,
                    "formatter": "{b}",
                    "color": "#ffffff",
                    "fontSize": 12,
                    "fontWeight": "600",
                },
                "upperLabel": {
                    "show": True,
                    "height": 30,
                },
                "itemStyle": {
                    "borderColor": "#faf9f6",
                    "borderWidth": 2,
                    "gapWidth": 2,
                },
                "levels": [],
                "data": data,
            }
        ],
    }


def build_funnel_option(
    df: pd.DataFrame,
    category_col: str,
    metric_col: str,
    title: str,
) -> dict[str, Any]:
    """Build a premium funnel chart for conversion / pipeline analysis."""
    if df.empty:
        return {}
    work = df.copy().sort_values(metric_col, ascending=False).head(10)
    cats = [str(v) for v in work[category_col]]
    vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[metric_col]]

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {
            "trigger": "item",
            "formatter": "{b}<br/>Value: {c}",
        },
        "series": [
            {
                "name": metric_col,
                "type": "funnel",
                "left": "10%",
                "top": 60,
                "bottom": 60,
                "width": "80%",
                "min": 0,
                "max": max(vals) if vals else 1,
                "sort": "descending",
                "gap": 4,
                "label": {
                    "show": True,
                    "position": "inside",
                    "formatter": "{b}\n{c}",
                    "color": "#ffffff",
                    "fontWeight": "600",
                    "fontSize": 12,
                },
                "itemStyle": {
                    "borderColor": "#faf9f6",
                    "borderWidth": 2,
                    "borderRadius": 4,
                    "opacity": 0.95,
                },
                "color": BEIGE_COLORS,
                "data": [
                    {"value": v, "name": c}
                    for c, v in zip(cats, vals)
                ],
            }
        ],
    }


def build_scatter_option(
    df: pd.DataFrame,
    x_col: str,
    y_col: str,
    title: str,
    color_col: str | None = None,
) -> dict[str, Any]:
    """Build a premium scatter plot for correlation analysis."""
    if df.empty:
        return {}
    work = df.copy()
    x_vals = work[x_col].tolist()
    y_vals = work[y_col].tolist()

    data = []
    for i in range(len(work)):
        item = {
            "value": [x_vals[i], y_vals[i]],
            "itemStyle": {"color": BEIGE_COLORS[i % len(BEIGE_COLORS)]},
        }
        if color_col and color_col in work.columns:
            item["name"] = str(work[color_col].iloc[i])
        data.append(item)

    return {
        "title": {
            "text": title,
            "left": "left",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {
            "trigger": "item",
            "formatter": "{a}<br/>{b}: [{c[0]}, {c[1]}]",
        },
        "xAxis": {
            "type": "value",
            "name": x_col.replace("_", " ").title(),
            "nameLocation": "middle",
            "nameGap": 30,
            "nameTextStyle": {"color": "#6d4c41", "fontSize": 12},
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
            "splitLine": {"lineStyle": {"color": "#e8e2d8", "type": "dashed"}},
        },
        "yAxis": {
            "type": "value",
            "name": y_col.replace("_", " ").title(),
            "nameLocation": "middle",
            "nameGap": 40,
            "nameTextStyle": {"color": "#6d4c41", "fontSize": 12},
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
            "splitLine": {"lineStyle": {"color": "#e8e2d8", "type": "dashed"}},
        },
        "grid": {"left": "12%", "right": "6%", "bottom": "14%", "top": "14%", "containLabel": True},
        "series": [
            {
                "name": title,
                "type": "scatter",
                "data": data,
                "symbolSize": 10,
                "emphasis": {
                    "scale": True,
                    "itemStyle": {"shadowBlur": 10, "shadowColor": "rgba(197, 160, 89, 0.4)"},
                },
            }
        ],
    }


def build_radial_bar_option(
    metrics: list[tuple[str, float, str]],
    title: str = "KPI Health Radial Bars",
) -> dict[str, Any]:
    """Build radial bar (circular progress) charts for multiple KPIs."""
    if not metrics:
        return {}

    series = []
    for i, (label, value, color) in enumerate(metrics):
        pct = max(0, min(100, value))
        series.append({
            "name": label,
            "type": "gauge",
            "radius": f"{70 - i * 18}%",
            "center": ["50%", "50%"],
            "startAngle": 180,
            "endAngle": 0,
            "min": 0,
            "max": 100,
            "splitNumber": 4,
            "axisLine": {
                "lineStyle": {
                    "width": 12,
                    "color": [
                        [pct / 100, color],
                        [1, "#e8e2d8"],
                    ],
                }
            },
            "axisTick": {"show": False},
            "splitLine": {"show": False},
            "axisLabel": {"show": False},
            "pointer": {"show": False},
            "title": {
                "show": True,
                "offsetCenter": [0, f"{-60 + i * 22}%"],
                "textStyle": {"fontSize": 13, "color": "#6d4c41", "fontWeight": "600"},
            },
            "detail": {
                "show": True,
                "offsetCenter": [0, f"{-42 + i * 22}%"],
                "valueAnimation": True,
                "fontSize": 16,
                "fontWeight": "700",
                "color": color,
                "formatter": "{value}%",
            },
            "data": [{"value": pct, "name": label}],
        })

    return {
        "title": {
            "text": title,
            "left": "center",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {"trigger": "item"},
        "series": series,
    }


def build_comparison_bar_option(
    df: pd.DataFrame,
    category_col: str,
    actual_col: str,
    target_col: str,
    title: str,
) -> dict[str, Any]:
    """Build a grouped bar chart comparing actual vs target values."""
    if df.empty:
        return {}
    work = df.copy().sort_values(actual_col, ascending=False).head(12)
    cats = [str(v) for v in work[category_col]]
    actual_vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[actual_col]]
    target_vals = [round(float(v), 2) if pd.notna(v) else 0.0 for v in work[target_col]]

    return {
        "title": {
            "text": title,
            "left": "left",
            "textStyle": {"fontSize": 15, "color": "#5d4037", "fontWeight": "600"},
        },
        "tooltip": {"trigger": "axis", "confine": True},
        "legend": {
            "data": ["Actual", "Target"],
            "top": 10,
            "textStyle": {"color": "#6d4c41", "fontSize": 11},
        },
        "grid": {"left": "5%", "right": "4%", "bottom": "14%", "containLabel": True},
        "xAxis": {
            "type": "category",
            "data": cats,
            "axisLabel": {"rotate": 45, "color": "#6d4c41", "fontSize": 10},
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
        },
        "yAxis": {
            "type": "value",
            "axisLine": {"lineStyle": {"color": "#c5a059"}},
            "axisLabel": {"color": "#6d4c41", "fontSize": 10},
            "splitLine": {"lineStyle": {"color": "#e8e2d8", "type": "dashed"}},
        },
        "series": [
            {
                "name": "Actual",
                "type": "bar",
                "data": actual_vals,
                "itemStyle": {"color": "#c5a059", "borderRadius": [4, 4, 0, 0]},
                "barWidth": "35%",
            },
            {
                "name": "Target",
                "type": "bar",
                "data": target_vals,
                "itemStyle": {"color": "#d4b483", "borderRadius": [4, 4, 0, 0]},
                "barWidth": "35%",
            },
        ],
    }


def build_sparkline_option(
    values: list[float],
    title: str = "Trend",
) -> dict[str, Any]:
    """Build a minimal sparkline for KPI cards / small multiples."""
    if not values:
        return {}
    return {
        "title": {"show": False},
        "tooltip": {"show": False},
        "xAxis": {"show": False},
        "yAxis": {"show": False},
        "grid": {"left": 0, "right": 0, "top": 0, "bottom": 0},
        "series": [
            {
                "type": "line",
                "data": values,
                "showSymbol": False,
                "smooth": True,
                "lineStyle": {"width": 2, "color": "#c5a059"},
                "areaStyle": {"color": "rgba(197, 160, 89, 0.15)"},
            }
        ],
    }
