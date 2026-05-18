import { daysUntil, statusOf } from "@/lib/domain/helpers";

export function StatusBadge({
  expiry,
}: {
  expiry: string | null;
}) {
  const s = statusOf({ expiry_date: expiry });
  if (s === "none") {
    return <span className="text-xs text-[var(--ink-3)]">No expiry</span>;
  }
  const d = daysUntil(expiry)!;
  if (s === "expired") {
    return (
      <span className="status-pill expired">
        <span className="w-1.5 h-1.5 rounded-full bg-current" />
        Expired · {Math.abs(d)}d
      </span>
    );
  }
  if (s === "expiring") {
    return (
      <span className="status-pill expiring">
        <span className="w-1.5 h-1.5 rounded-full bg-current pulse" />
        Expires · {d}d
      </span>
    );
  }
  return (
    <span className="status-pill current">
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      Valid · {d}d
    </span>
  );
}
