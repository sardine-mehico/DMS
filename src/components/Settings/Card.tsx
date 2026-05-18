"use client";

import { Icon, type IconName } from "../ui/Icon";

export function SettingsCard({
  icon,
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  icon: IconName;
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="archive-card bg-white">
      <div className="px-5 pt-5 pb-3 border-b border-[var(--border)] flex items-start gap-3">
        <div className="w-9 h-9 rounded-md bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center shrink-0">
          <Icon name={icon} size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="eyebrow">{eyebrow}</div>
          <h2 className="font-semibold text-[15px]">{title}</h2>
          {subtitle && (
            <p className="text-[12px] text-[var(--ink-3)] mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="p-5 space-y-4">{children}</div>
      {footer && (
        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg)] flex items-center justify-end gap-3 rounded-b-[8px]">
          {footer}
        </div>
      )}
    </section>
  );
}

export function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[12px] font-medium text-[var(--ink-2)]">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[var(--ink-3)]">{hint}</span>}
    </label>
  );
}

export function Input(
  props: React.InputHTMLAttributes<HTMLInputElement>,
) {
  return (
    <input
      {...props}
      className={`tt-input rounded-md px-3 py-2 text-[13px] w-full ${props.className ?? ""}`}
    />
  );
}
