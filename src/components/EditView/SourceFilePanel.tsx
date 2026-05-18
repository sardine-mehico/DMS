import type { Document } from "@/lib/db/schema";
import { Icon } from "../ui/Icon";

export function SourceFilePanel({ doc }: { doc: Document }) {
  return (
    <section className="archive-card p-5 bg-white">
      <div className="eyebrow mb-2">Source File</div>
      <div className="w-[100px] h-[100px] bg-[var(--surface)] rounded-md border border-[var(--border)] flex items-center justify-center mb-3">
        <Icon name="doc" size={40} className="text-[var(--ink-3)]" />
      </div>
      <a
        href={doc.drive_link}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full btn-primary rounded-md px-3 py-2 text-[13px] flex items-center justify-center gap-2"
      >
        Open in Drive <Icon name="external" size={14} />
      </a>
      <dl className="mt-4 space-y-2 text-[12px]">
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--ink-3)] shrink-0">Drive ID</dt>
          <dd className="font-mono text-[11px] text-right break-all">
            {doc.drive_file_id}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-3)]">Original filename</dt>
          <dd className="font-mono text-[11px] text-[var(--ink-2)] break-all">
            {doc.original_filename}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-3)]">Renamed to</dt>
          <dd className="font-mono text-[11px] text-[var(--ink-2)] break-all">
            {doc.new_filename}
          </dd>
        </div>
      </dl>
    </section>
  );
}
