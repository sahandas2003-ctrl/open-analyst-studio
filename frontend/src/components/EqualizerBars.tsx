interface EqualizerBarsProps {
  active?: boolean;
  color?: string;
  size?: "sm" | "md";
}

export function EqualizerBars({
  active = true,
  color = "#1ED760",
  size = "sm",
}: EqualizerBarsProps) {
  const h = size === "sm" ? "h-3.5" : "h-5";
  const w = size === "sm" ? "w-[2.5px]" : "w-[3.5px]";

  return (
    <div className={`inline-flex items-end gap-[2.5px] ${h}`} aria-hidden="true">
      {[0, 0.18, 0.36, 0.12].map((delay, idx) => (
        <span
          key={idx}
          className={`${w} h-full rounded-full transition-transform duration-300 ${
            active ? "eq-bar" : "scale-y-[0.35]"
          }`}
          style={{
            backgroundColor: color,
            animationDelay: `${delay}s`,
            animationDuration: `${0.75 + idx * 0.12}s`,
          }}
        />
      ))}
    </div>
  );
}
