import Link from "next/link";
import type { Document } from "@/lib/db/schema";
import { fmtDateTime } from "@/lib/domain/helpers";
import type { Taxonomy } from "@/lib/settings";
import { Icon } from "../ui/Icon";
import { StatusBadge } from "../ListView/StatusBadge";
import { DocumentForm } from "./DocumentForm";
import { SourceFilePanel } from "./SourceFilePanel";
import { AuditTrail } from "./AuditTrail";

export function EditView({
  doc,
  ownerEmails,
  tagSuggestions,
  vendorSuggestions,
  taxonomy,
}: {
  doc: Document;
  ownerEmails: Record<string, string>;
  tagSuggestions: string[];
  vendorSuggestions: string[];
  taxonomy: Taxonomy;
}) {
  return (
    <div className="flex-1 overflow-y-auto fade-in">
      <header className="px-4 md:px-8 pt-6 md:pt-8 pb-4 md:pb-5 bg-white border-b border-[var(--border)] sticky top-0 z-10">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <Link
              href="/documents"
              className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-3)] hover:text-[var(--ink)] mb-2"
            >
              <Icon name="chevLeft" size={14} /> All documents
            </Link>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight">
              {doc.doc_name}
            </h1>
            <p className="text-[12px] text-[var(--ink-3)] mt-1">
              #{doc.id.toString().padStart(4, "0")} · edited{" "}
              {fmtDateTime(doc.edited_at as unknown as string)}
            </p>
          </div>
          <div className="shrink-0">
            <StatusBadge expiry={doc.expiry_date as string | null} />
          </div>
        </div>
      </header>

      <div className="px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6 pb-24">
        <div className="lg:col-span-2 min-w-0">
          <DocumentForm
            doc={doc}
            ownerEmails={ownerEmails}
            tagSuggestions={tagSuggestions}
            vendorSuggestions={vendorSuggestions}
            taxonomy={taxonomy}
          />
        </div>
        <aside className="space-y-5 min-w-0">
          <SourceFilePanel doc={doc} />
          <AuditTrail doc={doc} />
        </aside>
      </div>
    </div>
  );
}
