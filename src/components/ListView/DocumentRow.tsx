"use client";

import { useRouter } from "next/navigation";
import type { Document } from "@/lib/db/schema";
import { fmtDateShort } from "@/lib/domain/helpers";
import { Icon } from "../ui/Icon";
import { StatusBadge } from "./StatusBadge";
import { ConfidenceIndicator } from "./ConfidenceIndicator";

export function DocumentRow({ d }: { d: Document }) {
  const conf = Number(d.confidence);
  const isLow = conf < 0.8;
  const router = useRouter();
  const tags = d.tags ?? [];

  return (
    <tr
      className="row cursor-pointer bg-white hover:bg-[var(--surface)] transition-colors"
      data-doc-id={d.id}
      onClick={() => router.push(`/documents/${d.id}`)}
    >
      <td className="px-3 py-[7.5px]">
        <div className="flex items-center gap-2 min-w-0">
          {isLow && (
            <span
              title="Low confidence — review recommended"
              className="inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 bg-red-100 text-[var(--danger)]"
            >
              <Icon name="alert" size={12} />
            </span>
          )}
          <div
            className="font-semibold text-[14px] text-[var(--ink)] truncate min-w-0"
            title={d.doc_name}
          >
            {d.doc_name}
          </div>
        </div>
      </td>
      <td className="px-3 py-[7.5px] text-[12px] text-[var(--ink-2)] truncate" title={(d.doc_type ?? []).join(", ")}>
        {(d.doc_type ?? []).join(", ")}
      </td>
      <td className="px-3 py-[7.5px] text-[12px] truncate" title={(d.owner ?? []).join(", ")}>
        {(d.owner ?? []).join(", ")}
      </td>
      <td className="px-3 py-[7.5px]">
        <div className="font-medium text-[12px] text-[var(--ink)] truncate" title={d.category ?? ""}>{d.category}</div>
        <div className="text-[11px] text-[var(--ink-3)] truncate" title={d.subcategory ?? ""}>{d.subcategory}</div>
      </td>
      <td className="px-3 py-[7.5px] text-[12px] text-[var(--ink-2)] whitespace-nowrap">
        {fmtDateShort(d.document_date)}
      </td>
      <td className="px-3 py-[7.5px] whitespace-nowrap overflow-hidden text-ellipsis">
        <StatusBadge expiry={d.expiry_date as string | null} />
      </td>
      <td className="px-3 py-[7.5px]">
        {tags.length === 0 ? (
          <span className="text-[11px] text-[var(--ink-3)]">—</span>
        ) : (
          <div className="tag-pill-group">
            {tags.map((t) => (
              <span key={t} className="tag-pill">{t}</span>
            ))}
          </div>
        )}
      </td>
      <td className="px-3 py-[7.5px]">
        <ConfidenceIndicator value={conf} />
      </td>
      <td className="px-4 py-[7.5px] text-right">
        <a
          href={d.drive_link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="btn-primary inline-flex items-center justify-center px-3 py-1.5 rounded-md text-[12px] font-medium"
          title="Open source file in Drive"
        >
          View
        </a>
      </td>
    </tr>
  );
}
