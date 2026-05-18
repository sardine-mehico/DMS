import Link from "next/link";
import { Icon } from "../ui/Icon";
import { buildListSearch, collapsePages, type ListFilters } from "@/lib/domain/listFilters";

export function Pagination({
  filters,
  totalPages,
}: {
  filters: ListFilters;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const current = Math.max(1, Math.min(filters.page, totalPages));
  const items = collapsePages(current, totalPages);
  const prevHref = `/documents${buildListSearch(filters, { page: current - 1 })}`;
  const nextHref = `/documents${buildListSearch(filters, { page: current + 1 })}`;
  const onFirst = current === 1;
  const onLast = current === totalPages;

  return (
    <nav
      className="flex items-center gap-1 text-[13px]"
      aria-label="Pagination"
    >
      <Link
        href={onFirst ? "#" : prevHref}
        prefetch
        aria-disabled={onFirst}
        tabIndex={onFirst ? -1 : 0}
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-2)] ${
          onFirst
            ? "text-[var(--ink-3)] opacity-50 pointer-events-none"
            : "btn-ghost hover:bg-[var(--surface)]"
        }`}
      >
        <Icon name="chevLeft" size={14} /> Prev
      </Link>

      {items.map((p, i) =>
        p === "ellipsis" ? (
          <span
            key={`e${i}`}
            className="px-2 text-[var(--ink-3)] select-none"
            aria-hidden
          >
            …
          </span>
        ) : (
          <Link
            key={p}
            href={`/documents${buildListSearch(filters, { page: p })}`}
            prefetch
            aria-current={p === current ? "page" : undefined}
            className={`px-3 py-1.5 rounded-md font-mono text-[12px] min-w-[36px] text-center ${
              p === current
                ? "bg-[var(--primary)] text-white font-semibold"
                : "btn-ghost border border-transparent hover:border-[var(--border-2)] hover:bg-[var(--surface)]"
            }`}
          >
            {p}
          </Link>
        ),
      )}

      <Link
        href={onLast ? "#" : nextHref}
        prefetch
        aria-disabled={onLast}
        tabIndex={onLast ? -1 : 0}
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-2)] ${
          onLast
            ? "text-[var(--ink-3)] opacity-50 pointer-events-none"
            : "btn-ghost hover:bg-[var(--surface)]"
        }`}
      >
        Next <Icon name="chevRight" size={14} />
      </Link>
    </nav>
  );
}
