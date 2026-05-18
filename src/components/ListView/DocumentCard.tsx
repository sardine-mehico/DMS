"use client";

import Link from "next/link";
import type { Document } from "@/lib/db/schema";
import { fmtAmount, fmtDateShort } from "@/lib/domain/helpers";
import { Icon } from "../ui/Icon";
import { StatusBadge } from "./StatusBadge";
import { ConfidenceIndicator } from "./ConfidenceIndicator";

export function DocumentCard({ d }: { d: Document }) {
  const conf = Number(d.confidence);
  const isLow = conf < 0.8;

  return (
    <Link
      href={`/documents/${d.id}`}
      className="block archive-card p-4 bg-white"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          {isLow && (
            <span
              title="Low confidence"
              className="mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 bg-red-100 text-[var(--danger)]"
            >
              <Icon name="alert" size={12} />
            </span>
          )}
          <div className="font-semibold text-[14px] leading-snug">
            {d.doc_name}
          </div>
        </div>
        <ConfidenceIndicator value={conf} />
      </div>

      <div className="grid grid-cols-2 gap-y-1.5 text-[12px] mt-3">
        <div className="text-[var(--ink-3)]">Category</div>
        <div className="text-right">
          <span className="font-medium">{d.category}</span>
          {d.subcategory && (
            <span className="text-[var(--ink-3)]"> · {d.subcategory}</span>
          )}
        </div>
        <div className="text-[var(--ink-3)]">Owner/User</div>
        <div className="text-right">{(d.owner ?? []).join(", ")}</div>
        <div className="text-[var(--ink-3)]">Doc date</div>
        <div className="text-right font-mono">
          {fmtDateShort(d.document_date)}
        </div>
        {d.amount !== null && d.amount !== undefined && (
          <>
            <div className="text-[var(--ink-3)]">Amount</div>
            <div className="text-right font-mono">
              {fmtAmount(d.amount as unknown as string, d.currency ?? "AUD")}
            </div>
          </>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <StatusBadge expiry={d.expiry_date as string | null} />
        <span className="text-[11px] font-mono text-[var(--ink-3)]">
          #{d.id.toString().padStart(4, "0")}
        </span>
      </div>
    </Link>
  );
}
