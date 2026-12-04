import { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  compact?: boolean;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}

function formatOut(
  val: number,
  decimals: number,
  compact: boolean,
  prefix: string,
  suffix: string
): string {
  if (Number.isNaN(val)) return "—";
  if (compact) {
    const abs = Math.abs(val);
    if (abs >= 1_000_000_000) return `${prefix}${(val / 1_000_000_000).toFixed(2)}B${suffix}`;
    if (abs >= 1_000_000) return `${prefix}${(val / 1_000_000).toFixed(2)}M${suffix}`;
    if (abs >= 10_000) return `${prefix}${(val / 1_000).toFixed(1)}K${suffix}`;
  }
  const formatted = val.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${prefix}${formatted}${suffix}`;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  compact = false,
  prefix = "",
  suffix = "",
  duration = 650,
  className = "",
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    prevRef.current = value;
    if (from === to) {
      setDisplay(to);
      return;
    }

    let frame = 0;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        frame = requestAnimationFrame(step);
      } else {
        setDisplay(to);
      }
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return (
    <span className={`tabular-nums ${className}`}>
      {formatOut(display, decimals, compact, prefix, suffix)}
    </span>
  );
}
