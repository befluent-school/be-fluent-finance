export function variation(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function VariationBadge({
  value,
  suffix = "vs. período anterior",
  inverse = false,
}: {
  value: number | null;
  suffix?: string;
  /** When true, positive variation is bad (e.g. expenses going up). */
  inverse?: boolean;
}) {
  if (value === null) return null;
  const up = value >= 0;
  const good = inverse ? !up : up;
  return (
    <span
      className={`ml-2 text-xs font-medium ${good ? "text-status-paid" : "text-status-overdue"}`}
    >
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(0)}% {suffix}
    </span>
  );
}
