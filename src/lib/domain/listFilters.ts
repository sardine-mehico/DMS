export const PAGE_SIZE = 150;

export const SORTABLE_FIELDS = [
  "doc_name",
  "doc_type",
  "owner",
  "category",
  "document_date",
  "expiry_date",
  "confidence",
] as const;
export type SortField = (typeof SORTABLE_FIELDS)[number];

export const STATUS_VALUES = ["current", "expiring", "expired", "none"] as const;
export type StatusValue = (typeof STATUS_VALUES)[number];

export type ListFilters = {
  q: string;
  type: string[];
  owner: string[];
  cat: string[];
  status: StatusValue | "";
  inbox: boolean;
  sort: SortField;
  dir: "asc" | "desc";
  page: number;
};

function splitCsv(v: string | undefined | null): string[] {
  if (!v) return [];
  return v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseListFilters(
  sp: Record<string, string | undefined>,
): ListFilters {
  const sortRaw = sp.sort ?? "";
  const sort = (SORTABLE_FIELDS as readonly string[]).includes(sortRaw)
    ? (sortRaw as SortField)
    : "document_date";
  const dir = sp.dir === "asc" ? "asc" : "desc";
  const status = (STATUS_VALUES as readonly string[]).includes(sp.status ?? "")
    ? (sp.status as StatusValue)
    : "";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  return {
    q: (sp.q ?? "").trim(),
    type: splitCsv(sp.type),
    owner: splitCsv(sp.owner),
    cat: splitCsv(sp.cat),
    status,
    inbox: sp.inbox === "1",
    sort,
    dir,
    page,
  };
}

/**
 * Build a URLSearchParams string for the documents list.
 * Drops empty / default values. When `resetPage` is true, drops `page` so
 * the user lands on page 1 after changing a filter.
 */
export function buildListSearch(
  base: Partial<ListFilters>,
  override: Partial<ListFilters> = {},
  opts: { resetPage?: boolean } = {},
): string {
  const merged: Partial<ListFilters> = { ...base, ...override };
  if (opts.resetPage) merged.page = 1;
  const sp = new URLSearchParams();
  if (merged.q) sp.set("q", merged.q);
  if (merged.type && merged.type.length) sp.set("type", merged.type.join(","));
  if (merged.owner && merged.owner.length) sp.set("owner", merged.owner.join(","));
  if (merged.cat && merged.cat.length) sp.set("cat", merged.cat.join(","));
  if (merged.status) sp.set("status", merged.status);
  if (merged.inbox) sp.set("inbox", "1");
  if (merged.sort && merged.sort !== "document_date") sp.set("sort", merged.sort);
  if (merged.dir && merged.dir !== "desc") sp.set("dir", merged.dir);
  if (merged.page && merged.page > 1) sp.set("page", String(merged.page));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/**
 * Compute the page links to render given current + total page count.
 * Always includes page 1, last page, current ±1, with "ellipsis" markers
 * inserted where gaps exist.
 *
 * Examples:
 *   collapsePages(1, 1) → [1]
 *   collapsePages(1, 5) → [1, 2, "ellipsis", 5]
 *   collapsePages(5, 10) → [1, "ellipsis", 4, 5, 6, "ellipsis", 10]
 *   collapsePages(3, 5) → [1, 2, 3, 4, 5]
 */
export function collapsePages(
  current: number,
  total: number,
): (number | "ellipsis")[] {
  if (total <= 1) return [1];
  const c = Math.max(1, Math.min(current, total));
  const candidates = new Set<number>([1, c - 1, c, c + 1, total]);
  const sorted = [...candidates].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "ellipsis")[] = [];
  let last = 0;
  for (const p of sorted) {
    if (last && p - last > 1) out.push("ellipsis");
    out.push(p);
    last = p;
  }
  return out;
}
