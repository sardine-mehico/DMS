import type { Document } from "@/lib/db/schema";
import type { ListFilters } from "@/lib/domain/listFilters";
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
  docTypes: string[];
  owners: string[];
  categoryNames: string[];
}) {
  return (
    <div className="flex-1 overflow-hidden flex flex-col fade-in">
      <div className="px-4 md:px-8 pt-6 md:pt-8 py-3 shrink-0 z-40 relative">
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
        <div className="hidden md:block premium-table-container w-full">
          <table className="premium-table text-[13px] text-left w-full table-fixed">
            <thead className="sticky top-0 z-10 shadow-sm" style={{ background: "#e3e3e3" }}>
              <tr>
                <th className="px-3 py-2.5">
                  <SortHeader field="doc_name" label="Document Name" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[132px]">
                  <SortHeader field="doc_type" label="Type" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[132px]">
                  <SortHeader field="owner" label="Owner/User" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[154px]">
                  <SortHeader field="category" label="Classification" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[112px]">
                  <SortHeader field="document_date" label="Doc Date" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[140px]">
                  <SortHeader field="expiry_date" label="Status" filters={filters} />
                </th>
                <th className="px-3 py-2.5 w-[180px]"><span className="eyebrow">Tags</span></th>
                <th className="px-3 py-2.5 w-[100px]">
                  <SortHeader field="confidence" label="Confidence" filters={filters} />
                </th>
                <th className="px-4 py-2.5 w-[80px] text-right"><span className="eyebrow">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <DocumentRow key={d.id} d={d} />
              ))}
            </tbody>
          </table>
          {docs.length === 0 && (
            <div className="px-6 py-16 text-center text-[14px] text-[var(--ink-3)] font-medium">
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
      </div>

      {totalPages > 1 && (
        <div className="shrink-0 border-t border-[var(--border-2)] bg-[var(--surface-solid)] px-4 md:px-8 py-2.5 flex justify-center md:justify-end">
          <Pagination filters={filters} totalPages={totalPages} />
        </div>
      )}
    </div>
  );
}
