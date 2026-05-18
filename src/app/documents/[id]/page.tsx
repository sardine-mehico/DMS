import { eq, desc, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { getSettings, getTaxonomy } from "@/lib/settings";
import { AppShell } from "@/components/AppShell";
import { EditView } from "@/components/EditView/EditView";
import { statusOf } from "@/lib/domain/helpers";

export const dynamic = "force-dynamic";

export default async function DocumentEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const docId = parseInt(id, 10);
  if (!Number.isFinite(docId)) notFound();

  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, docId))
    .limit(1);

  if (!doc) notFound();

  const settings = await getSettings();
  const ownerEmails = (settings.owner_emails ?? {}) as Record<string, string>;

  const all = await db
    .select({
      id: documents.id,
      expiry_date: documents.expiry_date,
      reviewed_at: documents.reviewed_at,
    })
    .from(documents)
    .orderBy(desc(documents.document_date));

  const stats = {
    total: all.length,
    expiring: all.filter((d) => statusOf(d) === "expiring").length,
    inbox: all.filter((d) => d.reviewed_at === null).length,
  };

  const tagRows = await db.execute<{ tag: string }>(
    sql`SELECT DISTINCT unnest(tags) AS tag FROM documents WHERE array_length(tags, 1) > 0 ORDER BY tag`,
  );
  const vendorRows = await db.execute<{ vendor_issuer: string }>(
    sql`SELECT DISTINCT vendor_issuer FROM documents WHERE vendor_issuer IS NOT NULL AND vendor_issuer <> '' ORDER BY vendor_issuer`,
  );
  const tagSuggestions = (tagRows as unknown as { tag: string }[]).map((r) => r.tag);
  const vendorSuggestions = (vendorRows as unknown as { vendor_issuer: string }[]).map(
    (r) => r.vendor_issuer,
  );

  const taxonomy = await getTaxonomy();

  return (
    <AppShell stats={stats}>
      <EditView
        doc={doc}
        ownerEmails={ownerEmails}
        tagSuggestions={tagSuggestions}
        vendorSuggestions={vendorSuggestions}
        taxonomy={taxonomy}
      />
    </AppShell>
  );
}
