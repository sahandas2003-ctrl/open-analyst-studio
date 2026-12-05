import { useId } from "react";

interface BrandLogoProps {
  className?: string;
}

/**
 * Custom OpenAnalyst Studio "Sheet-to-Forecast Workbook" brand emblem.
 * Portrays an organized Excel/CSV sheet transforming into rising analytics bars,
 * an ascending forecast arrow, and an AI insight spark.
 */
export function BrandLogo({ className = "h-9 w-9" }: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const cardId = `oa-card-${uid}`;
  const bar1Id = `oa-bar1-${uid}`;
  const bar2Id = `oa-bar2-${uid}`;
  const arrowId = `oa-arrow-${uid}`;
  const clipId = `oa-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={cardId} x1="16" y1="22" x2="86" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={bar1Id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id={bar2Id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={arrowId} x1="34" y1="90" x2="112" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <clipPath id={clipId}>
          <rect x="14" y="24" width="76" height="84" rx="14" />
        </clipPath>
      </defs>

      {/* Main Spreadsheet Sheet */}
      <rect
        x="14"
        y="24"
        width="76"
        height="84"
        rx="14"
        fill={`url(#${cardId})`}
        stroke="rgba(125,211,252,0.45)"
        strokeWidth="2"
      />

      {/* Top Header Band & Left Spreadsheet Rows */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="14" y="24" width="76" height="17" fill="#0F172A" opacity="0.45" />
        <rect x="24" y="30" width="16" height="5" rx="2.5" fill="#10B981" />
        <rect x="44" y="30" width="24" height="5" rx="2.5" fill="rgba(255,255,255,0.4)" />
        <rect x="23" y="49" width="20" height="8" rx="3" fill="rgba(224,242,254,0.34)" />
        <rect x="23" y="63" width="20" height="8" rx="3" fill="rgba(224,242,254,0.26)" />
        <rect x="23" y="77" width="20" height="8" rx="3" fill="rgba(224,242,254,0.20)" />
        <rect x="23" y="91" width="20" height="7" rx="3" fill="rgba(224,242,254,0.16)" />
      </g>

      {/* Rising Analytics Columns */}
      <rect x="50" y="72" width="13" height="27" rx="4" fill={`url(#${bar1Id})`} />
      <rect x="67" y="56" width="13" height="43" rx="4" fill="#38BDF8" />
      <rect
        x="84"
        y="40"
        width="14"
        height="59"
        rx="4.5"
        fill={`url(#${bar2Id})`}
        stroke="rgba(255,255,255,0.25)"
        strokeWidth="1"
      />

      {/* Sweeping Ascending Forecast Arrow */}
      <path
        d="M36 90 L57 67 L70 76 L101 37"
        stroke={`url(#${arrowId})`}
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M87 35 L105 31 L102 49"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 4-Point AI Insight Spark */}
      <path
        d="M108 8 C109.3 13.5 111.5 15.7 117 17 C111.5 18.3 109.3 20.5 108 26 C106.7 20.5 104.5 18.3 99 17 C104.5 15.7 106.7 13.5 108 8 Z"
        fill="#38BDF8"
      />
    </svg>
  );
}
