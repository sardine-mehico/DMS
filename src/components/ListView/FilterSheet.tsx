"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dropdown } from "../ui/Dropdown";
import { Icon } from "../ui/Icon";
import {
  buildListSearch,
  STATUS_VALUES,
  type ListFilters,
  type StatusValue,
} from "@/lib/domain/listFilters";

export function FilterSheet({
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
  const [open, setOpen] = useState(false);
  const [qDraft, setQDraft] = useState(filters.q);
  const [draft, setDraft] = useState({
    type: filters.type,
    owner: filters.owner,
    cat: filters.cat,
    status: filters.status,
  });

  const activeCount =
    filters.type.length +
    filters.owner.length +
    filters.cat.length +
    (filters.status ? 1 : 0) +
    (filters.q ? 1 : 0);

  const applyQ = () => {
    if (qDraft === filters.q) return;
    router.push(
      `/documents${buildListSearch(filters, { q: qDraft }, { resetPage: true })}`,
    );
  };

  const apply = () => {
    router.push(
      `/documents${buildListSearch(
        filters,
        { ...draft, q: qDraft },
        { resetPage: true },
      )}`,
    );
    setOpen(false);
  };

  return (
    <div className="md:hidden">
      <div className="flex items-center gap-2">
        <div className="tt-input flex items-center gap-2 px-3 py-1.5 rounded-md flex-1">
          <Icon name="search" size={16} className="text-[var(--ink-3)]" />
          <input
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
            onBlur={applyQ}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyQ();
            }}
            placeholder="Search..."
            className="flex-1 bg-transparent text-[13px] focus:outline-none placeholder:text-[var(--ink-3)]"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setDraft({
              type: filters.type,
              owner: filters.owner,
              cat: filters.cat,
              status: filters.status,
            });
            setOpen(true);
          }}
          className="tt-input px-3 py-1.5 rounded-md text-[13px] font-medium flex items-center gap-2"
        >
          Filters
          {activeCount > 0 && (
            <span className="bg-[var(--primary)] text-white text-[11px] font-mono px-1.5 rounded-full">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <div className="text-[12px] text-[var(--ink-3)] mt-2">
        {total === 0 ? "0 results" : `Showing ${rangeStart}–${rangeEnd} of ${total}`}
      </div>

      {open && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="close"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 bg-white rounded-t-2xl p-5 max-h-[85vh] overflow-y-auto fade-in">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-[15px]">Filters</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="close"
                className="btn-ghost rounded-md p-1.5"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <Dropdown
                label="Type"
                multi
                value={draft.type}
                onChange={(v) => setDraft({ ...draft, type: v })}
                options={docTypes}
              />
              <Dropdown
                label="Owner/User"
                multi
                value={draft.owner}
                onChange={(v) => setDraft({ ...draft, owner: v })}
                options={owners}
              />
              <Dropdown
                label="Category"
                multi
                value={draft.cat}
                onChange={(v) => setDraft({ ...draft, cat: v })}
                options={categoryNames}
              />
              <Dropdown
                label="Status"
                value={draft.status}
                onChange={(v) =>
                  setDraft({
                    ...draft,
                    status: (STATUS_VALUES as readonly string[]).includes(v)
                      ? (v as StatusValue)
                      : "",
                  })
                }
                options={STATUS_VALUES}
              />
            </div>

            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => {
                  setDraft({ type: [], owner: [], cat: [], status: "" });
                  setQDraft("");
                }}
                className="flex-1 btn-ghost border border-[var(--border)] rounded-md py-2 text-[13px]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={apply}
                className="flex-1 btn-primary rounded-md py-2 text-[13px]"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
