"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

export function MultiSelect({
  value,
  onChange,
  options,
  placeholder = "Select…",
}: {
  value: string[];
  onChange: (v: string[]) => void;
  options: readonly string[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const toggle = (opt: string) => {
    if (value.includes(opt)) onChange(value.filter((v) => v !== opt));
    else onChange([...value, opt]);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="tt-input w-full rounded-md px-3 py-2 text-left text-[13px] flex items-center justify-between gap-2 min-h-[38px]"
      >
        {value.length === 0 ? (
          <span className="text-[var(--ink-3)]">{placeholder}</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {value.map((v) => (
              <span
                key={v}
                className="inline-block text-[12px] bg-[var(--surface)] px-2 py-0.5 rounded-full"
              >
                {v}
              </span>
            ))}
          </span>
        )}
        <Icon name="chevDown" size={14} className="text-[var(--ink-3)]" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto archive-card shadow-lg py-1.5">
          {options.map((opt) => {
            const sel = value.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggle(opt)}
                className="w-full text-left px-3 py-1.5 text-[13px] hover:bg-[var(--surface)] flex items-center gap-2"
              >
                <span
                  className="w-4 h-4 rounded-[4px] border flex items-center justify-center"
                  style={{
                    borderColor: sel ? "var(--primary)" : "var(--border-2)",
                    background: sel ? "var(--primary)" : "transparent",
                  }}
                >
                  {sel && <Icon name="check" size={10} stroke={3} className="text-white" />}
                </span>
                {opt}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
