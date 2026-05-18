"use client";

import { useState } from "react";
import { Icon } from "./Icon";

export function TagInput({
  value,
  onChange,
  suggestions = [],
  placeholder = "Add tag…",
}: {
  value: string[];
  onChange: (v: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const filtered = draft.trim()
    ? suggestions
        .filter(
          (s) =>
            s.toLowerCase().startsWith(draft.trim().toLowerCase()) &&
            !value.includes(s.toLowerCase()),
        )
        .slice(0, 8)
    : [];

  const addRaw = (raw: string) => {
    const v = raw.trim().toLowerCase();
    if (!v) return;
    if (value.includes(v)) {
      setDraft("");
      return;
    }
    onChange([...value, v]);
    setDraft("");
    setHighlight(0);
  };

  const add = () => addRaw(draft);

  return (
    <div className="relative">
      <div className="tt-input rounded-md p-1.5 flex flex-wrap items-center gap-1.5 min-h-[38px]">
        {value.map((t) => (
          <span
            key={t}
            className="inline-flex items-center gap-1 text-[12px] bg-[var(--surface)] text-[var(--ink-2)] px-2 py-0.5 rounded-full"
          >
            {t}
            <button
              type="button"
              onClick={() => onChange(value.filter((x) => x !== t))}
              className="text-[var(--ink-3)] hover:text-[var(--danger)]"
              aria-label={`remove ${t}`}
            >
              <Icon name="x" size={10} stroke={2.5} />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setOpen(true);
            setHighlight(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setTimeout(() => setOpen(false), 120);
            add();
          }}
          onKeyDown={(e) => {
            if (open && filtered.length > 0) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHighlight((h) => (h + 1) % filtered.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((h) => (h - 1 + filtered.length) % filtered.length);
                return;
              }
              if (e.key === "Enter" && filtered[highlight]) {
                e.preventDefault();
                addRaw(filtered[highlight]);
                return;
              }
            }
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={value.length === 0 ? placeholder : ""}
          className="flex-1 min-w-[80px] bg-transparent text-[13px] px-1.5 focus:outline-none"
          autoComplete="off"
        />
      </div>
      {open && filtered.length > 0 && (
        <ul className="absolute z-20 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-[var(--border)] rounded-md shadow-lg text-[13px]">
          {filtered.map((s, i) => (
            <li
              key={s}
              onMouseDown={(e) => {
                e.preventDefault();
                addRaw(s);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={`px-3 py-1.5 cursor-pointer ${
                i === highlight
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "hover:bg-[var(--surface)]"
              }`}
            >
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
