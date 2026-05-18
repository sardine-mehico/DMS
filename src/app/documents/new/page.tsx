import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { AppShell } from "@/components/AppShell";
import { UploadView } from "@/components/UploadView";
import { statusOf } from "@/lib/domain/helpers";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const settings = await getSettings();
  const rows = await db
    .select({ id: documents.id, expiry_date: documents.expiry_date })
    .from(documents)
    .orderBy(desc(documents.document_date));

  const stats = {
    total: rows.length,
    expiring: rows.filter((d) => statusOf(d) === "expiring").length,
  };

  return (
    <AppShell stats={stats}>
      <UploadView inboxConfigured={Boolean(settings.drive_inbox_folder_id)} />
    </AppShell>
  );
}
