import type { Document } from "@/lib/db/schema";

export type DocStatus = "expired" | "expiring" | "current" | "none";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function todayDate(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

function utcMidnightFromIso(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function daysUntil(iso: string | Date | null | undefined): number | null {
  if (!iso) return null;
  let d: Date | null;
  if (typeof iso === "string") {
    d = utcMidnightFromIso(iso);
  } else {
    d = new Date(Date.UTC(iso.getUTCFullYear(), iso.getUTCMonth(), iso.getUTCDate()));
  }
  if (!d || Number.isNaN(d.getTime())) return null;
  return Math.round((d.getTime() - todayDate().getTime()) / MS_PER_DAY);
}

export function statusOf(
  doc: Pick<Document, "expiry_date"> | { expiry_date: string | null },
): DocStatus {
  if (!doc.expiry_date) return "none";
  const d = daysUntil(doc.expiry_date as string);
  if (d === null) return "none";
  if (d < 0) return "expired";
  if (d <= 60) return "expiring";
  return "current";
}

export function confColor(c: number): string {
  if (c >= 0.9) return "var(--success)";
  if (c >= 0.8) return "var(--warning)";
  return "var(--danger)";
}

const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONTHS_LONG = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function dateParts(s: string | Date): { y: number; m: number; d: number } | null {
  if (typeof s === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!match) return null;
    return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
  }
  if (Number.isNaN(s.getTime())) return null;
  return { y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, d: s.getUTCDate() };
}

export function fmtDateShort(s: string | Date | null | undefined): string {
  if (!s) return "—";
  const p = dateParts(s);
  if (!p) return "—";
  return `${String(p.d).padStart(2, "0")} ${MONTHS_SHORT[p.m - 1]} ${String(p.y).slice(-2)}`;
}

export function fmtDateLong(s: string | Date | null | undefined): string {
  if (!s) return "—";
  const p = dateParts(s);
  if (!p) return "—";
  return `${String(p.d).padStart(2, "0")} ${MONTHS_LONG[p.m - 1]} ${p.y}`;
}

export function fmtDateTime(s: string | Date | null | undefined): string {
  if (!s) return "—";
  const d = typeof s === "string" ? new Date(s) : s;
  if (Number.isNaN(d.getTime())) return "—";
  const y = d.getUTCFullYear();
  const m = MONTHS_SHORT[d.getUTCMonth()];
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${day} ${m} ${String(y).slice(-2)}, ${hh}:${mm} UTC`;
}

export function isoDate(s: string | Date | null | undefined): string {
  if (!s) return "";
  const d = typeof s === "string" ? new Date(s) : s;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export function makeFilename(date: string, slug: string, ext: string): string {
  return `${date}-${slug}.${ext.replace(/^\.+/, "").toLowerCase()}`;
}

export function fmtAmount(
  n: number | string | null | undefined,
  currency = "AUD",
): string {
  if (n === null || n === undefined || n === "") return "—";
  const v = typeof n === "string" ? parseFloat(n) : n;
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency,
  }).format(v);
}
