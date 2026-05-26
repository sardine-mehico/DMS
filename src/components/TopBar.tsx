"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon, type IconName } from "./ui/Icon";

interface NavItem {
  label: string;
  icon: IconName;
  href: string;
  badge?: number | null;
  tone?: "warning" | "default";
}

export function TopBar({
  stats,
}: {
  stats?: { total: number; expiring: number; inbox?: number };
}) {
  const pathname = usePathname();
  const sp = useSearchParams();

  const items: NavItem[] = [
    {
      label: "All Documents",
      icon: "doc",
      href: "/documents",
      badge: stats?.total ?? null,
    },
    {
      label: "Inbox Queue",
      icon: "inbox",
      href: "/documents?inbox=1",
      badge: stats?.inbox ?? null,
      tone: stats?.inbox ? "warning" : "default",
    },
    {
      label: "Expiring Soon",
      icon: "bell",
      href: "/documents?status=expiring",
      badge: stats?.expiring ?? null,
      tone: "warning",
    },
    { label: "Archive", icon: "archive", href: "/documents?archive=1", badge: null },
    { label: "System Settings", icon: "settings", href: "/settings", badge: null },
  ];

  const isActive = (href: string) => {
    const [base, qs] = href.split("?");
    if (pathname.startsWith("/settings")) return base === "/settings";
    if (pathname !== base) return false;
    if (!qs) {
      return (
        !sp.get("status") &&
        !sp.get("inbox") &&
        !sp.get("archive")
      );
    }
    const params = new URLSearchParams(qs);
    return Array.from(params.entries()).every(([k, v]) => sp.get(k) === v);
  };

  return (
    <header className="glass-panel shrink-0 sticky top-0 z-50">
      <div className="px-4 md:px-8 pt-4 pb-3 flex items-center gap-3">
        <div className="w-10 h-10 rounded-[5px] bg-gradient-to-br from-slate-800 to-slate-950 text-white flex items-center justify-center font-bold text-[24px] shrink-0">
          D
        </div>
        <div className="font-heading font-bold text-[18px] md:text-[22px] tracking-tight text-[var(--ink)]">
          Document Management System
        </div>
        <a
          href="/manual.html"
          target="_blank"
          rel="noopener noreferrer"
          title="Open user manual"
          className="ml-auto inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--primary)] border border-[var(--border-2)] hover:border-[var(--primary)] rounded-md px-2.5 py-1.5 transition-colors"
        >
          <Icon name="book" size={14} /> User manual
        </a>
      </div>
      <nav className="px-4 md:px-8 flex items-center gap-1 overflow-x-auto">
        {items.map((it) => {
          const active = isActive(it.href);
          return (
            <Link
              key={it.label}
              href={it.href}
              className={`flex items-center gap-2 px-3 py-2.5 text-[13px] border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? "border-[var(--primary)] text-[var(--primary)] font-semibold"
                  : "border-transparent text-[var(--ink-3)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon name={it.icon} size={14} />
              {it.label}
              {it.badge !== null && it.badge !== undefined && (
                <span
                  className="font-mono text-[11px] font-medium px-1.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor:
                      it.tone === "warning" ? "#FFFBEB" : "var(--surface)",
                    color:
                      it.tone === "warning" ? "var(--warning)" : "var(--ink-3)",
                  }}
                >
                  {it.badge}
                </span>
              )}
            </Link>
          );
        })}
        <Link
          href="/documents/new"
          className="btn-primary ml-auto my-1.5 px-3 md:px-4 py-1.5 rounded-md text-[13px] flex items-center gap-2 shrink-0"
        >
          <Icon name="plus" size={14} /> Upload
        </Link>
      </nav>
    </header>
  );
}
