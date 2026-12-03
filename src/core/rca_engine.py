"""Deterministic Root Cause Analysis (Variance Attribution & Driver Ranking)."""

from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd


@dataclass
class RCAResult:
    """Structured output from period-over-period variance attribution."""

    metric_col: str
    date_col: str
    granularity: str
    base_period: str
    curr_period: str
    base_total: float
    curr_total: float
    net_change: float
    pct_change: float
    drivers_df: pd.DataFrame
    volume_price_breakdown: dict[str, float] | None = None
    summary_bullets: list[str] = field(default_factory=list)
    recommendations: list[str] = field(default_factory=list)


def _format_period(series: pd.Series, granularity: str) -> pd.Series:
    dt = pd.to_datetime(series, errors="coerce")
    if granularity == "week":
        return dt.dt.to_period("W").dt.start_time.dt.strftime("%Y-%m-%d")
    if granularity == "quarter":
        return dt.dt.to_period("Q").astype(str)
    return dt.dt.to_period("M").dt.strftime("%Y-%m")


def list_available_periods(df: pd.DataFrame, date_col: str, granularity: str = "month") -> list[str]:
    """Return sorted unique period labels for a DataFrame."""
    if df.empty or date_col not in df.columns:
        return []
    periods = _format_period(df[date_col], granularity).dropna().unique().tolist()
    return sorted(periods)


def run_root_cause_analysis(
    df: pd.DataFrame,
    date_col: str,
    metric_col: str,
    granularity: str = "month",
    base_period: str | None = None,
    curr_period: str | None = None,
    dimension_cols: list[str] | None = None,
    quantity_col: str | None = None,
    discount_col: str | None = None,
    filter_col: str | None = None,
    filter_val: str | None = None,
    top_n: int = 20,
) -> RCAResult:
    """Compare two periods and rank segment drivers explaining why the metric changed."""
    if df.empty:
        raise ValueError("Dataset is empty.")

    work = df.copy()
    if filter_col and filter_val and filter_col in work.columns and filter_val != "All":
        work = work[work[filter_col].astype(str) == str(filter_val)]
        if work.empty:
            raise ValueError(f"No rows match {filter_col} = '{filter_val}'.")

    work["_period"] = _format_period(work[date_col], granularity)
    work = work.dropna(subset=["_period"])
    periods = sorted(work["_period"].unique().tolist())
    if len(periods) < 2:
        raise ValueError("At least two distinct time periods are required for variance comparison.")

    curr_p = curr_period if curr_period in periods else periods[-1]
    if base_period and base_period in periods and base_period != curr_p:
        base_p = base_period
    else:
        curr_idx = periods.index(curr_p)
        base_p = periods[max(curr_idx - 1, 0)]
        if base_p == curr_p:
            base_p = periods[-2]
            curr_p = periods[-1]

    base_df = work[work["_period"] == base_p]
    curr_df = work[work["_period"] == curr_p]

    base_total = float(pd.to_numeric(base_df[metric_col], errors="coerce").fillna(0).sum())
    curr_total = float(pd.to_numeric(curr_df[metric_col], errors="coerce").fillna(0).sum())
    net_change = curr_total - base_total
    pct_change = (net_change / base_total * 100.0) if base_total != 0 else 0.0

    # Auto-detect categorical dimensions if not explicitly provided
    if dimension_cols is None:
        dimension_cols = [
            c
            for c in work.columns
            if c not in {date_col, metric_col, quantity_col, discount_col, "_period"}
            and not pd.api.types.is_numeric_dtype(work[c])
            and not c.endswith("_id")
            and 1 < work[c].nunique(dropna=True) <= 60
        ]

    driver_rows: list[dict] = []
    denom = abs(net_change) if net_change != 0 else 1.0

    for dim in dimension_cols:
        if dim not in work.columns or (filter_col == dim and filter_val and filter_val != "All"):
            continue
        b_grp = base_df.groupby(dim, dropna=False)[metric_col].sum()
        c_grp = curr_df.groupby(dim, dropna=False)[metric_col].sum()
        all_segs = sorted(set(b_grp.index).union(set(c_grp.index)), key=lambda x: str(x))

        for seg in all_segs:
            b_val = float(b_grp.get(seg, 0.0))
            c_val = float(c_grp.get(seg, 0.0))
            diff = c_val - b_val
            seg_pct = (diff / b_val * 100.0) if b_val != 0 else (100.0 if c_val > 0 else 0.0)
            driver_rows.append(
                {
                    "dimension": dim,
                    "segment": str(seg) if pd.notna(seg) else "Unknown",
                    "base_val": round(b_val, 2),
                    "curr_val": round(c_val, 2),
                    "net_change": round(diff, 2),
                    "pct_change": round(seg_pct, 2),
                    "impact_share_pct": round((diff / denom) * 100.0, 1),
                }
            )

    drivers_df = pd.DataFrame(driver_rows)
    if not drivers_df.empty:
        drivers_df["abs_change"] = drivers_df["net_change"].abs()
        drivers_df = (
            drivers_df.sort_values("abs_change", ascending=False)
            .drop(columns=["abs_change"])
            .head(top_n)
            .reset_index(drop=True)
        )

    # Exact Volume vs. Unit Rate/Price Mix decomposition when quantity is available
    vp_breakdown: dict[str, float] | None = None
    if quantity_col and quantity_col in work.columns:
        q0 = float(pd.to_numeric(base_df[quantity_col], errors="coerce").fillna(0).sum())
        q1 = float(pd.to_numeric(curr_df[quantity_col], errors="coerce").fillna(0).sum())
        if q0 > 0 and q1 > 0:
            p0 = base_total / q0
            p1 = curr_total / q1
            volume_effect = (q1 - q0) * p0
            price_effect = q1 * (p1 - p0)
            vp_breakdown = {
                "base_qty": round(q0, 2),
                "curr_qty": round(q1, 2),
                "base_unit_rate": round(p0, 2),
                "curr_unit_rate": round(p1, 2),
                "volume_effect": round(volume_effect, 2),
                "price_mix_effect": round(price_effect, 2),
            }

    # Build deterministic executive narrative & actionable recommendations
    direction = "dropped" if net_change < 0 else "grew"
    scope_label = f"{filter_col}={filter_val}" if (filter_col and filter_val and filter_val != "All") else "Overall"
    bullets: list[str] = [
        f"**{scope_label} {metric_col}** {direction} by **{net_change:+,.2f}** ({pct_change:+.1f}%) "
        f"from **{base_p}** ({base_total:,.2f}) to **{curr_p}** ({curr_total:,.2f})."
    ]
    recommendations: list[str] = []

    if not drivers_df.empty:
        neg_df = drivers_df[drivers_df["net_change"] < 0].sort_values("net_change")
        pos_df = drivers_df[drivers_df["net_change"] > 0].sort_values("net_change", ascending=False)

        if not neg_df.empty:
            top_neg = neg_df.iloc[0]
            bullets.append(
                f"Largest drag: **{top_neg['dimension']} = {top_neg['segment']}** "
                f"({top_neg['net_change']:+,.2f}, {top_neg['pct_change']:+.1f}% vs. {base_p})."
            )
            recommendations.append(
                f"Audit **{top_neg['segment']}** ({top_neg['dimension']}) immediately — review order volume, "
                f"channel stockouts, or customer churn causing the {top_neg['net_change']:,.2f} decline."
            )

        if not pos_df.empty:
            top_pos = pos_df.iloc[0]
            bullets.append(
                f"Bright spot: **{top_pos['dimension']} = {top_pos['segment']}** "
                f"grew by **{top_pos['net_change']:+,.2f}** ({top_pos['pct_change']:+.1f}%)."
            )
            recommendations.append(
                f"Replicate winning playbooks from **{top_pos['segment']}** ({top_pos['dimension']}) "
                f"and shift incremental budget toward high-momentum segments."
            )

    if vp_breakdown:
        bullets.append(
            f"Decomposition: **Volume impact = {vp_breakdown['volume_effect']:+,.2f}** "
            f"(units {vp_breakdown['base_qty']:,.0f} -> {vp_breakdown['curr_qty']:,.0f}), "
            f"**Price/Mix impact = {vp_breakdown['price_mix_effect']:+,.2f}** "
            f"(avg unit realization {vp_breakdown['base_unit_rate']:,.2f} -> {vp_breakdown['curr_unit_rate']:,.2f})."
        )
        if abs(vp_breakdown["price_mix_effect"]) > abs(vp_breakdown["volume_effect"]) and vp_breakdown["price_mix_effect"] < 0:
            recommendations.append(
                "Realized value per unit fell significantly — tighten discount approvals and review product mix."
            )

    if discount_col and discount_col in work.columns:
        d0 = float(pd.to_numeric(base_df[discount_col], errors="coerce").mean() or 0.0)
        d1 = float(pd.to_numeric(curr_df[discount_col], errors="coerce").mean() or 0.0)
        if d1 - d0 >= 2.0:
            bullets.append(
                f"Average **{discount_col}** increased from **{d0:.1f}** to **{d1:.1f}**, compressing realization."
            )
            recommendations.append(
                f"Cap promotional discounting (currently {d1:.1f} vs {d0:.1f} prior) on core SKUs to protect margin."
            )

    return RCAResult(
        metric_col=metric_col,
        date_col=date_col,
        granularity=granularity,
        base_period=base_p,
        curr_period=curr_p,
        base_total=round(base_total, 2),
        curr_total=round(curr_total, 2),
        net_change=round(net_change, 2),
        pct_change=round(pct_change, 2),
        drivers_df=drivers_df,
        volume_price_breakdown=vp_breakdown,
        summary_bullets=bullets,
        recommendations=recommendations,
    )
