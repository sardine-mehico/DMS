import Link from "next/link";
import { Icon } from "../ui/Icon";
import {
  buildListSearch,
  type ListFilters,
  type SortField,
} from "@/lib/domain/listFilters";

export function SortHeader({
  field,
  label,
  filters,
}: {
  field: SortField;
  label: string;
  filters: ListFilters;
}) {
  const active = filters.sort === field;
  const nextDir: "asc" | "desc" = active && filters.dir === "desc" ? "asc" : "desc";
  // When activating a new column, default to desc except for doc_name where asc reads more naturally.
  const dirOnFirstClick: "asc" | "desc" = field === "doc_name" ? "asc" : "desc";
  const href = `/documents${buildListSearch(filters, {
    sort: field,
    dir: active ? nextDir : dirOnFirstClick,
    page: 1,
  })}`;

  return (
    <Link
      href={href}
      prefetch
      className="eyebrow hover:text-[var(--ink)] flex items-center gap-1"
    >
      {label}
      {active ? (
        <Icon
          name={filters.dir === "asc" ? "chevUp" : "chevDown"}
          size={12}
          className="text-[var(--primary)]"
        />
      ) : (
        <Icon
          name="chevDown"
          size={12}
          className="text-[var(--border-2)] opacity-70"
        />
      )}
    </Link>
  );
}
