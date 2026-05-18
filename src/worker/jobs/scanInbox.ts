import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents, telegramOverrides } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { logger } from "@/lib/logger";
import {
  downloadFile,
  driveLinkFor,
  listInboxFiles,
  renameAndMoveFile,
} from "@/lib/drive";
import { extract } from "@/lib/extractor";
import { slugify } from "@/lib/domain/helpers";
import { applyOverrides, type Overrides } from "@/lib/domain/telegramOverrides";

export interface ScanResult {
  processed: number;
  failed: number;
  skipped: number;
}

export async function scanInbox(): Promise<ScanResult> {
  const settings = await getSettings();
  if (!settings.drive_inbox_folder_id || !settings.drive_processed_folder_id) {
    logger.warn("Drive folders not configured — skipping scan");
    return { processed: 0, failed: 0, skipped: 0 };
  }

  const files = await listInboxFiles(settings.drive_inbox_folder_id);
  logger.info({ count: files.length }, "Found files in Inbox");

  let processed = 0;
  let failed = 0;
  let skipped = 0;

  for (const file of files) {
    if (!file.id) continue;
    try {
      const existing = await db
        .select({ id: documents.id })
        .from(documents)
        .where(eq(documents.drive_file_id, file.id))
        .limit(1);
      if (existing.length > 0) {
        skipped++;
        logger.info({ fileId: file.id }, "Already processed — skipping");
        continue;
      }

      const buffer = await downloadFile(file.id);
      let { data, provider, model } = await extract(
        buffer,
        file.mimeType ?? "application/pdf",
      );

      const overrideRow = await db
        .select({ overrides: telegramOverrides.overrides })
        .from(telegramOverrides)
        .where(eq(telegramOverrides.drive_file_id, file.id))
        .limit(1);
      if (overrideRow.length > 0) {
        const o = overrideRow[0].overrides as Overrides;
        data = applyOverrides(
          data as unknown as Record<string, unknown>,
          o,
        ) as unknown as typeof data;
        await db
          .delete(telegramOverrides)
          .where(eq(telegramOverrides.drive_file_id, file.id));
        logger.info({ fileId: file.id, overrides: o }, "Applied Telegram overrides");
      }

      const docDate = data.document_date || new Date().toISOString().slice(0, 10);
      const slug = data.suggested_filename_slug
        ? slugify(data.suggested_filename_slug)
        : slugify(data.doc_name);
      const ext = (file.name?.split(".").pop() ?? "pdf").toLowerCase();
      const newFilename = `${docDate}-${slug || "document"}.${ext}`;

      await renameAndMoveFile(
        file.id,
        newFilename,
        settings.drive_inbox_folder_id,
        settings.drive_processed_folder_id,
      );

      const aiInitial = {
        doc_name: data.doc_name,
        doc_type: data.doc_type ?? [],
        owner: data.owner ?? [],
        category: data.category,
        subcategory: data.subcategory ?? null,
        vendor_issuer: data.vendor_issuer ?? null,
        doc_number: data.doc_number ?? null,
        amount: data.amount !== undefined ? String(data.amount) : null,
        tags: data.tags ?? [],
        document_date: docDate,
        expiry_date: data.expiry_date || null,
      };

      await db.insert(documents).values({
        drive_file_id: file.id,
        drive_link: driveLinkFor(file.id),
        original_filename: file.name ?? "unknown",
        new_filename: newFilename,
        confidence: String(data.confidence ?? 0),
        extracted_text: data.extracted_text ?? "",
        extraction_provider: provider,
        extraction_model: model,
        doc_name: data.doc_name,
        doc_type: data.doc_type ?? [],
        owner: data.owner ?? [],
        category: data.category,
        subcategory: data.subcategory,
        vendor_issuer: data.vendor_issuer,
        doc_number: data.doc_number,
        amount: data.amount !== undefined ? String(data.amount) : null,
        tags: data.tags ?? [],
        document_date: docDate,
        expiry_date: data.expiry_date || null,
        reminder_days: settings.default_reminder_days ?? [60, 14],
        ai_initial_extraction: aiInitial,
      });

      processed++;
      logger.info({ fileId: file.id, newFilename, provider }, "Processed");
    } catch (err) {
      failed++;
      logger.error(
        { err: (err as Error).message, fileId: file.id, name: file.name },
        "Failed to process file",
      );
    }
  }

  return { processed, failed, skipped };
}
