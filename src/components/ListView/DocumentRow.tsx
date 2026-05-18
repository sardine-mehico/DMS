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

  return (
    <tr
      className="row cursor-pointer bg-white hover:bg-[var(--surface)] transition-colors"
      data-doc-id={d.id}
      onClick={() => router.push(`/documents/${d.id}`)}
    >
      <td className="px-3 py-[9.5px] text-wrap-cell">
        <div className="flex items-start gap-2">
          {isLow && (
            <span
              title="Low confidence — review recommended"
              className="mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 bg-red-100 text-[var(--danger)]"
            >
              <Icon name="alert" size={12} />
            </span>
          )}
          <div className="font-semibold text-[14px] text-[var(--ink)] leading-snug min-w-0">
            {d.doc_name}
          </div>
        </div>
      </td>
      <td className="px-3 py-[9.5px] text-wrap-cell text-[12px] text-[var(--ink-2)]">
        {(d.doc_type ?? []).join(", ")}
      </td>
      <td className="px-3 py-[9.5px] text-wrap-cell text-[12px]">
        {(d.owner ?? []).join(", ")}
      </td>
      <td className="px-3 py-[9.5px] text-wrap-cell">
        <div className="font-medium text-[12px] text-[var(--ink)]">{d.category}</div>
        <div className="text-[11px] text-[var(--ink-3)]">{d.subcategory}</div>
      </td>
      <td className="px-3 py-[9.5px] font-mono text-[12px] text-[var(--ink-2)] whitespace-nowrap">
        {fmtDateShort(d.document_date)}
      </td>
      <td className="px-3 py-[9.5px]">
        <StatusBadge expiry={d.expiry_date as string | null} />
      </td>
      <td className="px-3 py-[9.5px]">
        <ConfidenceIndicator value={conf} />
      </td>
      <td className="px-3 py-[9.5px] text-wrap-cell text-[11px] text-[var(--ink-3)]">
        {(d.tags ?? []).join(", ")}
      </td>
      <td className="px-4 py-[9.5px] text-right">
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
