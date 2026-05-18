import type { Document } from "@/lib/db/schema";
import { fmtDateTime } from "@/lib/domain/helpers";

export function AuditTrail({ doc }: { doc: Document }) {
  const items: Array<[string, Date | string | null]> = [
    ["Created", doc.created_at as unknown as string],
    ["Edited", doc.edited_at as unknown as string],
    ["Processed", doc.processed_at as unknown as string],
    ["Expired at", doc.expired_at as unknown as string],
    ["Reminder 1 sent", doc.reminder1_sent_at as unknown as string],
    ["Reminder 2 sent", doc.reminder2_sent_at as unknown as string],
    [
      "Extraction",
      doc.extraction_provider
        ? `${doc.extraction_provider}/${doc.extraction_model ?? "?"}`
        : null,
    ],
  ];

  return (
    <section className="archive-card p-5 bg-white">
      <div className="eyebrow mb-3">Audit trail</div>
      <dl className="space-y-2 text-[12px]">
        {items.map(([label, val]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-[var(--ink-3)]">{label}</dt>
            <dd className="font-mono text-[11px] text-right">
              {val
                ? typeof val === "string" && !val.includes("T")
                  ? val
                  : fmtDateTime(val as string)
                : "—"}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
