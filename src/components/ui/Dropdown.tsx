"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

interface BaseProps {
  label: string;
  placeholder?: string;
}

interface SingleProps extends BaseProps {
  multi?: false;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
}

interface MultiProps extends BaseProps {
  multi: true;
  value: string[];
  onChange: (v: string[]) => void;
  options: readonly string[];
}

export function Dropdown(props: SingleProps | MultiProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const placeholder = props.placeholder ?? "Any";

  const display = props.multi
    ? props.value.length === 0
      ? placeholder
      : props.value.length === 1
        ? props.value[0]
        : `${props.value.length} selected`
    : props.value || placeholder;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="tt-input flex items-center gap-2 px-3 py-1.5 rounded-md text-[13px] font-medium"
      >
        <span className="text-[var(--ink-3)] font-normal">{props.label}:</span>
        <span>{display}</span>
        <Icon name="chevDown" size={14} className="text-[var(--ink-3)] ml-1" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1.5 min-w-[200px] py-1.5 max-h-72 overflow-y-auto archive-card shadow-lg">
          {!props.multi && (
            <button
              type="button"
              onClick={() => {
                (props as SingleProps).onChange("");
                setOpen(false);
              }}
              className="w-full text-left px-3 py-1.5 text-[13px] text-[var(--ink-3)] hover:bg-[var(--surface)]"
            >
              {placeholder}
            </button>
          )}
          {props.options.map((opt) => {
            const sel = props.multi
              ? props.value.includes(opt)
              : props.value === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  if (props.multi) {
                    const v = props.value.includes(opt)
                      ? props.value.filter((x) => x !== opt)
                      : [...props.value, opt];
                    props.onChange(v);
                  } else {
                    (props as SingleProps).onChange(opt);
                    setOpen(false);
                  }
                }}
                className="w-full text-left px-3 py-1.5 text-[13px] hover:bg-[var(--surface)] flex items-center gap-2"
              >
                {props.multi && (
                  <span
                    className="w-4 h-4 rounded-[4px] border flex items-center justify-center transition-colors"
                    style={{
                      borderColor: sel ? "var(--primary)" : "var(--border-2)",
                      background: sel ? "var(--primary)" : "transparent",
                    }}
                  >
                    {sel && <Icon name="check" size={10} stroke={3} className="text-white" />}
                  </span>
                )}
                <span className={sel && !props.multi ? "font-semibold text-[var(--primary)]" : "text-[var(--ink)]"}>
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
