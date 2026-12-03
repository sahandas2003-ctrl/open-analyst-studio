"""Generate a realistic, slightly messy multi-sheet Retail & MIS demo workbook.

Includes intentional formatting messiness (extra whitespace, currency strings, mixed dates,
duplicate rows) plus a clear business anomaly in the latest month so Root Cause Analysis
and Forecasting immediately showcase real-world value.
"""

from __future__ import annotations

import random
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

from src.core.config import SAMPLE_DIR


def generate_demo_workbook(output_path: Path | None = None) -> Path:
    """Create sample_data/company_sales_demo.xlsx and return its Path."""
    target = output_path or (SAMPLE_DIR / "company_sales_demo.xlsx")
    target.parent.mkdir(parents=True, exist_ok=True)

    rng = random.Random(42)

    regions = ["North", "South", "East", "West"]
    channels = ["Direct Web", "Retail Partners", "Distributor"]
    products = [
        ("SKU-101", "ProBook Laptop 14", "Electronics", 850.0, 560.0),
        ("SKU-102", "UltraTab Slate", "Electronics", 480.0, 305.0),
        ("SKU-201", "SmartAir Purifier", "Home Appliances", 260.0, 145.0),
        ("SKU-202", "EcoBrew Espresso", "Home Appliances", 340.0, 190.0),
        ("SKU-301", "ErgoDock Hub", "Accessories", 95.0, 42.0),
        ("SKU-302", "NoiseCancel Buds", "Accessories", 130.0, 58.0),
        ("SKU-401", "LaserJet Pro M4", "Office Tech", 410.0, 250.0),
    ]
    sales_reps = {
        "North": ["Aarav Mehta", "Priya Nair"],
        "South": ["Karthik Rao", "Divya Menon"],
        "East": ["Rohan Sen", "Ananya Das"],
        "West": ["Vikram Joshi", "Neha Kulkarni"],
    }

    # Generate 23 months of monthly transactional orders (Jan 2025 -> Nov 2026)
    months: list[date] = []
    cur = date(2025, 1, 1)
    while cur <= date(2026, 11, 1):
        months.append(cur)
        if cur.month == 12:
            cur = date(cur.year + 1, 1, 1)
        else:
            cur = date(cur.year, cur.month + 1, 1)

    order_rows: list[dict] = []
    target_rows: list[dict] = []
    order_seq = 10001

    for m_idx, month_start in enumerate(months):
        is_latest_month = m_idx == len(months) - 1  # 2026-11
        seasonal_factor = 1.0 + (0.12 if month_start.month in (10, 11, 12) else 0.0)
        growth_factor = 1.0 + (m_idx * 0.015)

        for region in regions:
            # Regional monthly revenue target
            base_target = {"North": 46000, "South": 42000, "East": 38000, "West": 48000}[region]
            target_rows.append(
                {
                    "Target Month ": month_start.strftime("%Y-%m-%d"),
                    "Region Name": region,
                    "Revenue Target ($)": f"${round(base_target * growth_factor * seasonal_factor, 2):,.2f}",
                    "Target Margin %": "34%",
                }
            )

            # Generate 40 orders per region per month for cleaner signal-to-noise ratio
            for _ in range(40):
                sku, pname, category, list_price, unit_cost = rng.choice(products)
                channel = rng.choice(channels)
                rep = rng.choice(sales_reps[region])
                day_offset = rng.randint(0, 27)
                order_dt = month_start + timedelta(days=day_offset)

                qty = rng.randint(2, 5)
                discount_pct = rng.choice([0.0, 0.05, 0.08, 0.10])

                # Deliberate business story in latest month (2026-11):
                # West region Retail Partners + Electronics experienced sharp drop & heavy discounting
                if is_latest_month and region == "West":
                    if category == "Electronics" or channel == "Retail Partners":
                        qty = 1
                        discount_pct = rng.choice([0.20, 0.25, 0.30])
                    else:
                        qty = 1
                        discount_pct = 0.15
                elif is_latest_month and region == "North" and channel == "Direct Web":
                    qty += 2
                    discount_pct = 0.02

                gross = round(qty * list_price * (1.0 + rng.uniform(-0.03, 0.05)), 2)
                net_rev = round(gross * (1.0 - discount_pct), 2)
                tot_cost = round(qty * unit_cost, 2)

                # Introduce light realistic data messiness on a small slice of rows
                dt_str = (
                    order_dt.strftime("%m/%d/%Y")
                    if order_seq % 7 == 0
                    else order_dt.strftime("%Y-%m-%d")
                )
                rev_str = f"${net_rev:,.2f}" if order_seq % 5 == 0 else f" {net_rev:.2f} "

                order_rows.append(
                    {
                        "Order ID ": f"ORD-{order_seq}",
                        "Order Date": dt_str,
                        "Region Name": f" {region} " if order_seq % 6 == 0 else region,
                        "Sales Channel": channel,
                        "Category": category,
                        "Product Name": pname,
                        "Sales Rep": rep,
                        "Quantity": qty,
                        "Discount %": f"{int(discount_pct * 100)}%",
                        "Net Revenue ($)": rev_str,
                        "Total Cost ($)": tot_cost,
                    }
                )
                order_seq += 1

    # Add 5 exact duplicate rows + 2 blank rows to verify auto-cleaning
    order_rows.extend(order_rows[:5])
    order_rows.append({k: None for k in order_rows[0].keys()})

    product_rows = [
        {
            "SKU Code": sku,
            "Product Name": pname,
            "Category": cat,
            "Unit List Price": price,
            "Unit Cost": cost,
        }
        for sku, pname, cat, price, cost in products
    ]

    with pd.ExcelWriter(target, engine="openpyxl") as writer:
        pd.DataFrame(order_rows).to_excel(writer, sheet_name="Sales Orders", index=False)
        pd.DataFrame(target_rows).to_excel(writer, sheet_name="Regional Targets", index=False)
        pd.DataFrame(product_rows).to_excel(writer, sheet_name="Product Catalog", index=False)

    return target


if __name__ == "__main__":
    path = generate_demo_workbook()
    print(f"Generated demo workbook at: {path}")
