# Connecting OpenAnalyst Outputs to Power BI Desktop

Instead of relying on fragile binary `.pbit` file generation, **OpenAnalyst** builds clean, normalized **Star Schema** tables (`fact_analytics`, `dim_date`, and `dim_<dimension>` files) in Parquet or CSV format inside `exports/powerbi_star_schema/`.

## 1. Load into Power BI Desktop (1-Click Refresh Workflow)

1. In OpenAnalyst, open **Tab 6: Power BI & Excel Export**, pick your format (`parquet` recommended for speed, or `csv`), and click download (files are also saved directly in `exports/powerbi_star_schema/`).
2. Open **Power BI Desktop**.
3. Click **Get Data → Folder** (or **Parquet** / **Text/CSV**), and point to `exports/powerbi_star_schema/`.
4. Load `fact_analytics`, `dim_date`, and each `dim_*` table.
5. In **Model View**, Power BI automatically links matching keys (`date_key`, `region_name_key`, `category_key`, etc.) into a clean **1-to-Many Star Schema**.
6. Whenever new Excel or SQL Server data arrives, re-run OpenAnalyst and click **Refresh** in Power BI Desktop.

## 2. Starter DAX Measures for Management Dashboards

Once your Star Schema is loaded, add these measures in Power BI:

```dax
Total Revenue = SUM(fact_analytics[net_revenue])

Total Cost = SUM(fact_analytics[total_cost])

Gross Profit = [Total Revenue] - [Total Cost]

Gross Margin % = DIVIDE([Gross Profit], [Total Revenue], 0)

Prior Month Revenue =
CALCULATE(
    [Total Revenue],
    DATEADD(dim_date[full_date], -1, MONTH)
)

MoM Revenue Change = [Total Revenue] - [Prior Month Revenue]

MoM Revenue % = DIVIDE([MoM Revenue Change], [Prior Month Revenue], 0)
```
