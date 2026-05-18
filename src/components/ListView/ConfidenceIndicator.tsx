import { confColor } from "@/lib/domain/helpers";

export function ConfidenceIndicator({ value }: { value: number }) {
  const color = confColor(value);
  return (
    <div className="flex items-center gap-2">
      <span
        className="font-mono text-[11px] font-semibold"
        style={{ color }}
      >
        {(value * 100).toFixed(0)}%
      </span>
      <div className="conf-bar w-10">
        <div style={{ width: `${value * 100}%`, background: color }} />
      </div>
    </div>
  );
}
