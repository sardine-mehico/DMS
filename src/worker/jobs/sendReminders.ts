import { sql } from "drizzle-orm";
import { db, pg } from "@/lib/db/client";
import { getSettings } from "@/lib/settings";
import { sendEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { decideReminder } from "./decideReminder";
export { decideReminder } from "./decideReminder";

export async function sendReminders() {
  const settings = await getSettings();
  if (!settings.smtp_host) {
    logger.warn("SMTP not configured — skipping reminders");
    return;
  }

  const rows = await pg<
    Array<{
      id: number;
      doc_name: string;
      drive_link: string;
      expiry_date: string;
      reminder_days: number[];
      owner: string[];
      reminder1_sent_at: Date | null;
      reminder2_sent_at: Date | null;
      days_until: number;
    }>
  >`
    SELECT id, doc_name, drive_link, expiry_date,
           reminder_days, owner,
           reminder1_sent_at, reminder2_sent_at,
           (expiry_date - CURRENT_DATE) AS days_until
    FROM documents
    WHERE expiry_date IS NOT NULL
      AND expiry_date >= CURRENT_DATE
      AND array_length(reminder_days, 1) > 0
  `;

  const ownerEmails = (settings.owner_emails ?? {}) as Record<string, string>;

  for (const row of rows) {
    const decision = decideReminder(
      row.reminder_days,
      row.days_until,
      Boolean(row.reminder1_sent_at),
      Boolean(row.reminder2_sent_at),
    );
    if (!decision) continue;

    const owners = row.owner ?? [];
    const recipients = Array.from(
      new Set(
        owners
          .map((o) => ownerEmails[o])
          .filter(
            (e): e is string => typeof e === "string" && e.trim() !== "",
          ),
      ),
    );

    if (recipients.length === 0) {
      logger.warn(
        { docId: row.id, docName: row.doc_name, owners },
        "No email addresses mapped for any owner — skipping reminder",
      );
      continue;
    }

    await sendEmail({
      to: recipients,
      subject: `[DMS] Reminder ${decision.which}: "${row.doc_name}" expires in ${row.days_until} days`,
      text:
        `${row.doc_name} expires on ${row.expiry_date} (${row.days_until} days from today).\n\n` +
        `Owner${owners.length > 1 ? "s" : ""}: ${owners.join(", ")}\n` +
        `Open in DMS:        http://dms:3000/documents/${row.id}\n` +
        `Open source file:   ${row.drive_link ?? "—"}\n\n` +
        `— DMS reminder system`,
    });

    const col =
      decision.which === 1 ? "reminder1_sent_at" : "reminder2_sent_at";
    await db.execute(
      sql`UPDATE documents SET ${sql.identifier(col)} = NOW() WHERE id = ${row.id}`,
    );

    logger.info(
      {
        docId: row.id,
        threshold: decision.threshold,
        which: decision.which,
        owners,
        recipientCount: recipients.length,
      },
      "Reminder sent",
    );
  }
}
