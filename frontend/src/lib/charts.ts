import type { EChartsOption } from "echarts";
import type { ForecastPoint, RCADriver } from "../types/api";

export const STUDIO_PALETTE = [
  "#38BDF8", // Luminous sky
  "#2563EB", // Sapphire cobalt
  "#10B981", // Emerald teal
  "#F59E0B", // Warm amber
  "#FB7185", // Coral crimson
  "#818CF8", // Indigo
  "#14B8A6", // Teal
  "#A78BFA", // Soft violet
  "#F472B6", // Rose
  "#60A5FA", // Soft blue
];

function themeTokens(isDark: boolean) {
  return {
    axisText: isDark ? "#94a3b8" : "#475569",
    axisStrong: isDark ? "#e2e8f0" : "#1e293b",
    axisLine: isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.14)",
    splitLine: isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.07)",
    donutBorder: isDark ? "#11141d" : "#ffffff",
    tooltipBg: isDark ? "rgba(15, 18, 28, 0.96)" : "rgba(255, 255, 255, 0.98)",
    tooltipBorder: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.12)",
    tooltipText: isDark ? "#f8fafc" : "#0f172a",
    heatmapMid: isDark ? "#1e293b" : "#f1f5f9",
    treemapText: "#0f172a",
    primaryLine: isDark ? "#38BDF8" : "#2563EB",
  };
}

function baseTooltip(isDark: boolean) {
  const t = themeTokens(isDark);
  return {
    backgroundColor: t.tooltipBg,
    borderColor: t.tooltipBorder,
    borderWidth: 1,
    textStyle: {
      color: t.tooltipText,
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: 12,
    },
    extraCssText:
      "backdrop-filter: blur(12px); border-radius: 12px; box-shadow: 0 14px 32px rgba(2,6,23,0.22);",
    confine: true,
  };
}

export function buildTrendAreaOption(
  points: Array<{ period: string; value: number }>,
  metricLabel: string,
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  return {
    animationDuration: 750,
    animationEasing: "cubicOut",
    tooltip: {
      ...baseTooltip(isDark),
      trigger: "axis",
      axisPointer: {
        type: "line",
        lineStyle: { color: t.primaryLine, type: "dashed" },
      },
    },
    grid: { left: 18, right: 20, top: 20, bottom: 14, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: points.map((p) => p.period),
      axisLine: { lineStyle: { color: t.axisLine } },
      axisTick: { show: false },
      axisLabel: { color: t.axisText, fontSize: 11, hideOverlap: true },
    },
    yAxis: {
      type: "value",
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: t.axisText,
        fontSize: 11,
        formatter: (val: number) =>
          Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(0)}k` : `${val}`,
      },
      splitLine: { lineStyle: { color: t.splitLine, type: "dashed" } },
    },
    series: [
      {
        name: metricLabel,
        type: "line",
        smooth: 0.35,
        showSymbol: false,
        symbolSize: 7,
        data: points.map((p) => p.value),
        lineStyle: {
          width: 3,
          color: t.primaryLine,
          shadowBlur: isDark ? 12 : 4,
          shadowColor: isDark ? "rgba(56, 189, 248, 0.4)" : "rgba(37, 99, 235, 0.25)",
        },
        itemStyle: { color: t.primaryLine },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              {
                offset: 0,
                color: isDark ? "rgba(56, 189, 248, 0.32)" : "rgba(37, 99, 235, 0.22)",
              },
              {
                offset: 0.8,
                color: isDark ? "rgba(56, 189, 248, 0.04)" : "rgba(37, 99, 235, 0.03)",
              },
              { offset: 1, color: "rgba(56, 189, 248, 0)" },
            ],
          },
        },
      },
    ],
  };
}

export function buildDonutOption(
  items: Array<{ name: string; value: number }>,
  metricLabel: string,
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  const topItems = items.slice(0, 8);
  return {
    animationDuration: 700,
    tooltip: {
      ...baseTooltip(isDark),
      trigger: "item",
      formatter: "{b}: <b>{c}</b> ({d}%)",
    },
    legend: {
      orient: "vertical",
      right: 6,
      top: "middle",
      itemWidth: 10,
      itemHeight: 10,
      icon: "circle",
      textStyle: { color: t.axisStrong, fontSize: 11 },
    },
    series: [
      {
        name: metricLabel,
        type: "pie",
        radius: ["50%", "76%"],
        center: ["35%", "50%"],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 8,
          borderColor: t.donutBorder,
          borderWidth: 3,
        },
        label: { show: false },
        emphasis: { scale: true, scaleSize: 6 },
        data: topItems.map((it, idx) => ({
          name: it.name,
          value: it.value,
          itemStyle: { color: STUDIO_PALETTE[idx % STUDIO_PALETTE.length] },
        })),
      },
    ],
  };
}

export function buildTreemapOption(
  items: Array<{ name: string; value: number }>,
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  return {
    animationDuration: 650,
    tooltip: {
      ...baseTooltip(isDark),
      trigger: "item",
      formatter: "{b}: <b>{c}</b>",
    },
    series: [
      {
        type: "treemap",
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        width: "100%",
        height: "100%",
        itemStyle: {
          borderColor: t.donutBorder,
          borderWidth: 3,
          gapWidth: 3,
          borderRadius: 8,
        },
        label: {
          show: true,
          formatter: "{b}\n{c}",
          color: t.treemapText,
          fontWeight: 700,
          fontSize: 12,
        },
        data: items.slice(0, 12).map((it, idx) => ({
          name: it.name,
          value: Math.max(it.value, 0),
          itemStyle: { color: STUDIO_PALETTE[idx % STUDIO_PALETTE.length] },
        })),
      },
    ],
  };
}

export function buildHorizontalBarOption(
  items: Array<{ name: string; value: number }>,
  label = "Value",
  color = "#2563EB",
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  const sorted = [...items].slice(0, 10).reverse();
  return {
    animationDuration: 650,
    tooltip: { ...baseTooltip(isDark), trigger: "axis" },
    grid: { left: 10, right: 24, top: 12, bottom: 8, containLabel: true },
    xAxis: {
      type: "value",
      axisLine: { show: false },
      axisLabel: { color: t.axisText, fontSize: 11 },
      splitLine: { lineStyle: { color: t.splitLine, type: "dashed" } },
    },
    yAxis: {
      type: "category",
      data: sorted.map((s) => s.name),
      axisLine: { lineStyle: { color: t.axisLine } },
      axisTick: { show: false },
      axisLabel: { color: t.axisStrong, fontSize: 11 },
    },
    series: [
      {
        name: label,
        type: "bar",
        barMaxWidth: 22,
        data: sorted.map((s, i) => ({
          value: s.value,
          itemStyle: {
            color: i === sorted.length - 1 ? "#10B981" : color,
            borderRadius: [0, 6, 6, 0],
          },
        })),
      },
    ],
  };
}

export function buildComparisonBarOption(
  regions: Array<{ region_name: string; net_revenue: number; revenue_target: number }>,
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  return {
    animationDuration: 700,
    tooltip: { ...baseTooltip(isDark), trigger: "axis" },
    legend: {
      top: 0,
      right: 10,
      textStyle: { color: t.axisStrong, fontSize: 11 },
    },
    grid: { left: 10, right: 16, top: 38, bottom: 10, containLabel: true },
    xAxis: {
      type: "category",
      data: regions.map((r) => r.region_name),
      axisLine: { lineStyle: { color: t.axisLine } },
      axisTick: { show: false },
      axisLabel: { color: t.axisStrong, fontSize: 11 },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: t.axisText, fontSize: 11 },
      splitLine: { lineStyle: { color: t.splitLine, type: "dashed" } },
    },
    series: [
      {
        name: "Actual Revenue",
        type: "bar",
        barGap: "18%",
        barMaxWidth: 28,
        data: regions.map((r) => r.net_revenue),
        itemStyle: { color: t.primaryLine, borderRadius: [6, 6, 0, 0] },
      },
      {
        name: "Target Revenue",
        type: "bar",
        barMaxWidth: 28,
        data: regions.map((r) => r.revenue_target),
        itemStyle: { color: "#94A3B8", borderRadius: [6, 6, 0, 0] },
      },
    ],
  };
}

export function buildHeatmapOption(
  columns: string[],
  points: Array<[number, number, number | null]>,
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  return {
    animationDuration: 650,
    tooltip: { ...baseTooltip(isDark), trigger: "item" },
    grid: { left: 16, right: 16, top: 14, bottom: 54, containLabel: true },
    xAxis: {
      type: "category",
      data: columns,
      axisLabel: { color: t.axisText, fontSize: 10, rotate: 28 },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    yAxis: {
      type: "category",
      data: columns,
      axisLabel: { color: t.axisText, fontSize: 10 },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    visualMap: {
      min: -1,
      max: 1,
      calculable: false,
      orient: "horizontal",
      left: "center",
      bottom: 2,
      textStyle: { color: t.axisText, fontSize: 10 },
      inRange: {
        color: ["#FB7185", t.heatmapMid, "#10B981"],
      },
    },
    series: [
      {
        type: "heatmap",
        data: points.map(([x, y, v]) => [x, y, v ?? 0]),
        label: {
          show: columns.length <= 6,
          color: t.axisStrong,
          fontSize: 10,
        },
        itemStyle: {
          borderColor: t.donutBorder,
          borderWidth: 2,
          borderRadius: 4,
        },
      },
    ],
  };
}

export function buildRcaDriversOption(drivers: RCADriver[], isDark = true): EChartsOption {
  const t = themeTokens(isDark);
  const top = [...drivers].slice(0, 12).reverse();
  return {
    animationDuration: 700,
    tooltip: {
      ...baseTooltip(isDark),
      trigger: "axis",
      axisPointer: { type: "shadow" },
    },
    grid: { left: 12, right: 24, top: 16, bottom: 10, containLabel: true },
    xAxis: {
      type: "value",
      axisLabel: { color: t.axisText, fontSize: 11 },
      splitLine: { lineStyle: { color: t.splitLine, type: "dashed" } },
    },
    yAxis: {
      type: "category",
      data: top.map((d) => `${d.dimension}: ${d.segment}`),
      axisLabel: { color: t.axisStrong, fontSize: 11 },
      axisLine: { lineStyle: { color: t.axisLine } },
      axisTick: { show: false },
    },
    series: [
      {
        name: "Net Change",
        type: "bar",
        barMaxWidth: 22,
        data: top.map((d) => ({
          value: d.net_change,
          itemStyle: {
            color: d.net_change >= 0 ? "#10B981" : "#F43F5E",
            borderRadius: d.net_change >= 0 ? [0, 6, 6, 0] : [6, 0, 0, 6],
          },
        })),
      },
    ],
  };
}

export function buildForecastChartOption(
  history: Array<{ period: string; actual: number }>,
  baseForecast: ForecastPoint[],
  adjustedForecast: ForecastPoint[],
  hasAdjustments: boolean,
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  const histDates = history.map((h) => h.period.slice(0, 10));
  const fcDates = baseForecast.map((f) => f.period.slice(0, 10));
  const allDates = [...histDates, ...fcDates];

  const histVals: Array<number | null> = [
    ...history.map((h) => Math.round(h.actual * 100) / 100),
    ...fcDates.map(() => null),
  ];

  const lastActual =
    history.length > 0 ? Math.round(history[history.length - 1].actual * 100) / 100 : null;
  const prefix = histDates.slice(0, -1).map(() => null);

  const stitch = (vals: number[]) => [
    ...prefix,
    ...(lastActual !== null ? [lastActual] : []),
    ...vals,
  ];

  const baseLine = stitch(baseForecast.map((f) => f.forecast));
  const adjLine = stitch(adjustedForecast.map((f) => f.forecast));
  const upperLine = stitch(adjustedForecast.map((f) => f.upper_95));
  const lowerLine = stitch(adjustedForecast.map((f) => f.lower_95));

  const series: EChartsOption["series"] = [
    {
      name: "Historical Actual",
      type: "line",
      smooth: 0.3,
      showSymbol: false,
      data: histVals,
      lineStyle: { width: 3, color: t.axisStrong },
      itemStyle: { color: t.axisStrong },
    },
    {
      name: hasAdjustments ? "Baseline Forecast" : "Forecast",
      type: "line",
      smooth: 0.3,
      data: baseLine,
      lineStyle: {
        width: hasAdjustments ? 2 : 3,
        type: "dashed",
        color: hasAdjustments ? t.axisText : t.primaryLine,
      },
      itemStyle: { color: hasAdjustments ? t.axisText : t.primaryLine },
    },
    {
      name: "Upper 95% CI",
      type: "line",
      smooth: 0.3,
      symbol: "none",
      data: upperLine,
      lineStyle: { width: 1, type: "dotted", color: "rgba(56, 189, 248, 0.55)" },
    },
    {
      name: "Lower 95% CI",
      type: "line",
      smooth: 0.3,
      symbol: "none",
      data: lowerLine,
      lineStyle: { width: 1, type: "dotted", color: "rgba(56, 189, 248, 0.55)" },
    },
  ];

  if (hasAdjustments) {
    series.push({
      name: "What-If Scenario",
      type: "line",
      smooth: 0.3,
      data: adjLine,
      lineStyle: {
        width: 3.5,
        color: "#10B981",
        shadowBlur: isDark ? 10 : 3,
        shadowColor: "rgba(16, 185, 129, 0.45)",
      },
      itemStyle: { color: "#10B981" },
    });
  }

  return {
    animationDuration: 600,
    tooltip: { ...baseTooltip(isDark), trigger: "axis" },
    legend: {
      top: 0,
      textStyle: { color: t.axisStrong, fontSize: 11 },
    },
    grid: { left: 12, right: 16, top: 40, bottom: 10, containLabel: true },
    xAxis: {
      type: "category",
      data: allDates,
      axisLine: { lineStyle: { color: t.axisLine } },
      axisLabel: { color: t.axisText, fontSize: 11 },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: t.axisText, fontSize: 11 },
      splitLine: { lineStyle: { color: t.splitLine, type: "dashed" } },
    },
    series,
  };
}

export function buildCopilotChartOption(
  rows: Array<Record<string, unknown>>,
  chartType: "bar" | "line",
  xCol: string,
  yCol: string,
  isDark = true
): EChartsOption {
  const t = themeTokens(isDark);
  const sliced = rows.slice(0, 24);
  if (chartType === "line") {
    const pts = sliced
      .map((r) => ({
        raw: String(r[xCol] ?? ""),
        period: String(r[xCol] ?? "").slice(0, 10),
        value: Number.isFinite(Number(r[yCol]))
          ? Math.round(Number(r[yCol]) * 100) / 100
          : 0,
      }))
      .sort((a, b) => a.raw.localeCompare(b.raw));
    return buildTrendAreaOption(
      pts.map((p) => ({ period: p.period, value: p.value })),
      yCol,
      isDark
    );
  }

  const xVals = sliced.map((r) => String(r[xCol] ?? "").slice(0, 24));
  const yVals = sliced.map((r) => {
    const n = Number(r[yCol]);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  });

  return {
    animationDuration: 650,
    tooltip: { ...baseTooltip(isDark), trigger: "axis" },
    grid: { left: 10, right: 16, top: 18, bottom: 12, containLabel: true },
    xAxis: {
      type: "category",
      data: xVals,
      axisLabel: { color: t.axisStrong, fontSize: 11, rotate: xVals.length > 6 ? 25 : 0 },
      axisLine: { lineStyle: { color: t.axisLine } },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: t.axisText, fontSize: 11 },
      splitLine: { lineStyle: { color: t.splitLine, type: "dashed" } },
    },
    series: [
      {
        name: yCol,
        type: "bar",
        barMaxWidth: 36,
        data: yVals.map((v, i) => ({
          value: v,
          itemStyle: {
            color: i === 0 ? t.primaryLine : "#6366F1",
            borderRadius: [6, 6, 0, 0],
          },
        })),
      },
    ],
  };
}
