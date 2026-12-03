"""Deterministic time-series forecasting using statsmodels (zero C++ build dependencies)."""

from __future__ import annotations

import warnings
from dataclasses import dataclass

import numpy as np
import pandas as pd
from statsmodels.tsa.holtwinters import ExponentialSmoothing


@dataclass
class ForecastResult:
    """Forecast output with historical series, predicted horizon, confidence bounds, and summary."""

    metric_col: str
    model_used: str
    frequency: str
    history_df: pd.DataFrame
    forecast_df: pd.DataFrame
    expected_change_pct: float
    narrative: str


def run_forecast(
    df: pd.DataFrame,
    date_col: str,
    metric_col: str,
    horizon: int = 3,
    frequency: str = "MS",
    filter_col: str | None = None,
    filter_val: str | None = None,
) -> ForecastResult:
    """Aggregate time-series data and produce a forecast with 95% prediction intervals."""
    if df.empty:
        raise ValueError("Dataset is empty.")

    work = df.copy()
    if filter_col and filter_val and filter_col in work.columns and filter_val != "All":
        work = work[work[filter_col].astype(str) == str(filter_val)]
        if work.empty:
            raise ValueError(f"No rows match {filter_col} = '{filter_val}'.")

    work[date_col] = pd.to_datetime(work[date_col], errors="coerce")
    work[metric_col] = pd.to_numeric(work[metric_col], errors="coerce")
    work = work.dropna(subset=[date_col, metric_col])
    if work.empty:
        raise ValueError(f"No valid date/metric rows found for '{date_col}' and '{metric_col}'.")

    # Resample cleanly to regular period start frequency
    freq_alias = "MS" if frequency == "M" else ("W-MON" if frequency == "W" else frequency)
    ts = (
        work.set_index(date_col)[metric_col]
        .resample(freq_alias)
        .sum()
        .asfreq(freq_alias, fill_value=0.0)
        .sort_index()
    )

    if len(ts) < 3:
        raise ValueError("At least 3 time periods are needed to compute a reliable forecast.")

    history_df = pd.DataFrame({"period": ts.index, "actual": ts.values.astype(float)})

    # Choose seasonal vs damped trend Exponential Smoothing safely
    seasonal_periods = 12 if freq_alias == "MS" else (52 if freq_alias.startswith("W") else 7)
    use_seasonal = len(ts) >= seasonal_periods * 2 and (ts > 0).all()

    model_label = "Holt-Winters Seasonal ETS" if use_seasonal else "Damped Trend Exponential Smoothing"
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            if use_seasonal:
                fit = ExponentialSmoothing(
                    ts,
                    trend="add",
                    damped_trend=True,
                    seasonal="add",
                    seasonal_periods=seasonal_periods,
                    initialization_method="estimated",
                ).fit(optimized=True)
            else:
                fit = ExponentialSmoothing(
                    ts,
                    trend="add",
                    damped_trend=True,
                    seasonal=None,
                    initialization_method="estimated",
                ).fit(optimized=True)

            preds = fit.forecast(horizon)
            resid_std = float(np.std(fit.resid, ddof=1)) if len(fit.resid) > 2 else float(ts.std() or 0.0)
    except Exception:
        # Robust linear trend fallback if series is degenerate
        model_label = "Linear Trend Fallback"
        x = np.arange(len(ts), dtype=float)
        slope, intercept = np.polyfit(x, ts.values.astype(float), 1)
        future_x = np.arange(len(ts), len(ts) + horizon, dtype=float)
        future_idx = pd.date_range(
            start=ts.index[-1], periods=horizon + 1, freq=freq_alias
        )[1:]
        preds = pd.Series(intercept + slope * future_x, index=future_idx)
        fitted = intercept + slope * x
        resid_std = float(np.std(ts.values - fitted, ddof=1)) if len(ts) > 2 else 0.0

    steps = np.arange(1, horizon + 1, dtype=float)
    margin = 1.96 * resid_std * np.sqrt(steps)
    pred_vals = np.maximum(preds.values.astype(float), 0.0)
    lower_vals = np.maximum(pred_vals - margin, 0.0)
    upper_vals = pred_vals + margin

    forecast_df = pd.DataFrame(
        {
            "period": preds.index,
            "forecast": np.round(pred_vals, 2),
            "lower_95": np.round(lower_vals, 2),
            "upper_95": np.round(upper_vals, 2),
        }
    )

    recent_avg = float(ts.tail(min(3, len(ts))).mean())
    forecast_avg = float(forecast_df["forecast"].mean())
    expected_change_pct = ((forecast_avg - recent_avg) / recent_avg * 100.0) if recent_avg != 0 else 0.0

    direction = "increase" if expected_change_pct >= 0 else "decline"
    narrative = (
        f"Using **{model_label}**, average projected **{metric_col}** over the next **{horizon}** period(s) "
        f"is **{forecast_avg:,.2f}** per period ({expected_change_pct:+.1f}% {direction} vs. the recent "
        f"{min(3, len(ts))}-period average of {recent_avg:,.2f})."
    )

    return ForecastResult(
        metric_col=metric_col,
        model_used=model_label,
        frequency=freq_alias,
        history_df=history_df,
        forecast_df=forecast_df,
        expected_change_pct=round(expected_change_pct, 2),
        narrative=narrative,
    )
