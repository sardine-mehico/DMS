import Link from "next/link";
import type { Document } from "@/lib/db/schema";
import type { ListStats } from "@/types";
import type { ListFilters } from "@/lib/domain/listFilters";
import { Icon } from "../ui/Icon";
import { FilterBar } from "./FilterBar";
import { FilterSheet } from "./FilterSheet";
import { DocumentRow } from "./DocumentRow";
import { DocumentCard } from "./DocumentCard";
import { SortHeader } from "./SortHeader";
import { Pagination } from "./Pagination";

export function ListView({
  docs,
  filters,
  total,
  rangeStart,
  rangeEnd,
  totalPages,
  stats,
  docTypes,
  owners,
  categoryNames,
}: {
  docs: Document[];
  filters: ListFilters;
  total: number;
  rangeStart: number;
  rangeEnd: number;
  totalPages: number;
  pageSize: number;
  stats: ListStats;
  docTypes: string[];
  owners: string[];
  categoryNames: string[];
}) {
  return (
    <div className="flex-1 overflow-hidden flex flex-col fade-in">
      <header className="px-4 md:px-8 pt-4 md:pt-5 pb-3 md:pb-4 shrink-0 border-b border-[var(--border)] bg-white">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <p className="text-[13px] md:text-[14px] text-[var(--ink-3)]">
            {filters.inbox ? (
              <>
                <b>{stats.inbox ?? total}</b> document
                {(stats.inbox ?? total) === 1 ? "" : "s"} awaiting review.
                Mark each as processed once you&apos;ve corrected the AI&apos;s extraction.
              </>
            ) : (
              <>
                Managing <b>{stats.total}</b> total records.{" "}
                <span className="text-[var(--warning)] font-medium">
                  {stats.expiring} expiring soon
                </span>
                ,{" "}
                <span className="text-[var(--danger)] font-medium">
                  {stats.expired} expired
                </span>
                .
              </>
            )}
          </p>
          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <Link
              href="/documents/new"
              className="btn-primary px-3 md:px-4 py-2 rounded-md text-[13px] flex items-center gap-2 shadow-sm"
            >
              <Icon name="plus" size={14} /> Upload
            </Link>
          </div>
        </div>
      </header>

      <div className="px-4 md:px-8 py-3 bg-white shrink-0 border-b border-[var(--border)] z-40 relative">
        <FilterBar
          filters={filters}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          total={total}
          docTypes={docTypes}
          owners={owners}
          categoryNames={categoryNames}
        />
        <FilterSheet
          filters={filters}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          total={total}
          docTypes={docTypes}
          owners={owners}
          categoryNames={categoryNames}
        />
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-auto px-4 md:px-8 py-4 md:py-6">
        <div className="hidden md:block archive-card min-w-max">
          <table className="w-full text-[13px] text-left">
            <thead className="sticky top-0 z-10 shadow-sm" style={{ background: "var(--bg)" }}>
              <tr>
                <th className="px-3 py-2.5 min-w-[230px]">
                  <SortHeader field="doc_name" label="Document Name" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[132px]"><span className="eyebrow">Type</span></th>
                <th className="px-3 py-2.5 w-[132px]"><span className="eyebrow whitespace-nowrap">Owner/User</span></th>
                <th className="px-3 py-2.5 w-[154px]">
                  <SortHeader field="category" label="Classification" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[115px]">
                  <SortHeader field="document_date" label="Doc Date" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[130px]">
                  <SortHeader field="expiry_date" label="Status" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[100px]">
                  <SortHeader field="confidence" label="Confidence" filters={filters} />
                </th>
                <th className="px-3 py-2.5 min-w-[150px]"><span className="eyebrow">Tags</span></th>
                <th className="px-4 py-2.5 w-[80px] text-right"><span className="eyebrow">Action</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {docs.map((d) => (
                <DocumentRow key={d.id} d={d} />
              ))}
            </tbody>
          </table>
          {docs.length === 0 && (
            <div className="px-6 py-16 text-center text-[14px] text-[var(--ink-3)] font-medium bg-white">
              No records match your filters.
            </div>
          )}
        </div>

        <div className="md:hidden space-y-3">
          {docs.map((d) => (
            <DocumentCard key={d.id} d={d} />
          ))}
          {docs.length === 0 && (
            <div className="text-center py-12 text-[14px] text-[var(--ink-3)]">
              No records match your filters.
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="mt-5 flex justify-center md:justify-end">
            <Pagination filters={filters} totalPages={totalPages} />
          </div>
        )}
      </div>
    </div>
  );
}
