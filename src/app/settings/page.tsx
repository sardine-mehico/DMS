import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { getSettings, getTaxonomy } from "@/lib/settings";
import { AppShell } from "@/components/AppShell";
import { SettingsForm, type SettingsView } from "@/components/Settings/SettingsForm";
import { statusOf } from "@/lib/domain/helpers";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const s = await getSettings();
  const tax = await getTaxonomy();
  const rows = await db
    .select({
      id: documents.id,
      expiry_date: documents.expiry_date,
      reviewed_at: documents.reviewed_at,
    })
    .from(documents)
    .orderBy(desc(documents.document_date));
  const stats = {
    total: rows.length,
    expiring: rows.filter((d) => statusOf(d) === "expiring").length,
    inbox: rows.filter((d) => d.reviewed_at === null).length,
  };

  const view: SettingsView = {
    smtp_host: s.smtp_host,
    smtp_port: s.smtp_port,
    smtp_secure: s.smtp_secure,
    smtp_user: s.smtp_user,
    smtp_password_set: Boolean(s.smtp_password),
    smtp_from_email: s.smtp_from_email,
    smtp_from_name: s.smtp_from_name,
    smtp_reply_to: s.smtp_reply_to,
    primary_provider: s.primary_provider,
    primary_model: s.primary_model,
    primary_api_key_set: Boolean(s.primary_api_key),
    fallback_enabled: s.fallback_enabled,
    fallback_base_url: s.fallback_base_url,
    fallback_api_key_set: Boolean(s.fallback_api_key),
    fallback_model: s.fallback_model,
    fallback_trigger_on: s.fallback_trigger_on,
    default_reminder_days: s.default_reminder_days,
    owner_emails: (s.owner_emails ?? {}) as Record<string, string>,
    expiring_window_days: s.expiring_window_days,
    timezone: s.timezone,
    drive_inbox_folder_id: s.drive_inbox_folder_id,
    drive_processed_folder_id: s.drive_processed_folder_id,
    scan_cron: s.scan_cron,
    doc_types: tax.doc_types,
    owners: tax.owners,
    categories: tax.categories,
  };

  return (
    <AppShell stats={stats}>
      <div className="flex-1 overflow-y-auto fade-in">
        <header className="px-4 md:px-8 pt-4 md:pt-5 pb-3 bg-white border-b border-[var(--border)]">
          <p className="text-[13px] md:text-[14px] text-[var(--ink-3)]">
            SMTP, AI providers, reminder defaults, Drive pipeline, and taxonomy.
          </p>
        </header>
        <div className="px-4 md:px-8 py-6">
          <SettingsForm initial={view} />
        </div>
      </div>
    </AppShell>
  );
}
