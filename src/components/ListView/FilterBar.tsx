"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dropdown } from "../ui/Dropdown";
import { Icon } from "../ui/Icon";
import {
  buildListSearch,
  STATUS_VALUES,
  type ListFilters,
  type StatusValue,
} from "@/lib/domain/listFilters";

const SEARCH_DEBOUNCE_MS = 250;

export function FilterBar({
  filters,
  rangeStart,
  rangeEnd,
  total,
  docTypes,
  owners,
  categoryNames,
}: {
  filters: ListFilters;
  rangeStart: number;
  rangeEnd: number;
  total: number;
  docTypes: string[];
  owners: string[];
  categoryNames: string[];
}) {
  const router = useRouter();
  const [qDraft, setQDraft] = useState(filters.q);

  // Reset draft when URL q changes (e.g. user clicked Clear filters)
  useEffect(() => {
    setQDraft(filters.q);
  }, [filters.q]);

  // Debounced URL update on q change
  useEffect(() => {
    if (qDraft === filters.q) return;
    const t = setTimeout(() => {
      router.push(
        `/documents${buildListSearch(filters, { q: qDraft }, { resetPage: true })}`,
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDraft]);

  const go = (patch: Partial<ListFilters>) => {
    router.push(`/documents${buildListSearch(filters, patch, { resetPage: true })}`);
  };

  const hasFilters =
    filters.type.length ||
    filters.owner.length ||
    filters.cat.length ||
    filters.status ||
    filters.q;

  return (
    <div className="hidden md:flex flex-wrap items-center gap-3">
      <div className="tt-input flex items-center gap-2 px-3 py-1.5 rounded-md flex-1 min-w-[280px]">
        <Icon name="search" size={16} className="text-[var(--ink-3)]" />
        <input
          value={qDraft}
          onChange={(e) => setQDraft(e.target.value)}
          placeholder="Search by name, tag, vendor, or filename..."
          className="flex-1 bg-transparent text-[13px] focus:outline-none placeholder:text-[var(--ink-3)]"
        />
        {qDraft && (
          <button
            type="button"
            onClick={() => setQDraft("")}
            className="text-[var(--ink-3)] hover:text-[var(--ink)]"
          >
            <Icon name="x" size={16} />
          </button>
        )}
      </div>
      <Dropdown
        label="Type"
        multi
        value={filters.type}
        onChange={(v) => go({ type: v })}
        options={docTypes}
      />
      <Dropdown
        label="Owner/User"
        multi
        value={filters.owner}
        onChange={(v) => go({ owner: v })}
        options={owners}
      />
      <Dropdown
        label="Category"
        multi
        value={filters.cat}
        onChange={(v) => go({ cat: v })}
        options={categoryNames}
      />
      <Dropdown
        label="Status"
        value={filters.status}
        onChange={(v) =>
          go({
            status: (STATUS_VALUES as readonly string[]).includes(v)
              ? (v as StatusValue)
              : "",
          })
        }
        options={STATUS_VALUES}
      />
      {hasFilters ? (
        <button
          type="button"
          onClick={() => {
            setQDraft("");
            router.push("/documents" + (filters.inbox ? "?inbox=1" : ""));
          }}
          className="text-[12px] font-medium text-[var(--primary)] hover:underline px-1"
        >
          Clear filters
        </button>
      ) : null}
      <div className="ml-auto text-[12px] text-[var(--ink-3)] font-medium">
        {total === 0
          ? "0 results"
          : `Showing ${rangeStart}–${rangeEnd} of ${total}`}
      </div>
    </div>
  );
}
