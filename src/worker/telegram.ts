import { Bot } from "grammy";
import { db } from "@/lib/db/client";
import { extractionRules, telegramOverrides } from "@/lib/db/schema";
import { uploadFile } from "@/lib/drive";
import { getSettings, getTaxonomy } from "@/lib/settings";
import {
  parseOverrides,
  type Overrides,
} from "@/lib/domain/telegramOverrides";
import { logger } from "@/lib/logger";

function formatIgnored(
  ignored: { key: string; value: string; reason: string }[],
): string {
  if (ignored.length === 0) return "";
  return (
    "\nIgnored: " +
    ignored.map((i) => `${i.key}=${JSON.stringify(i.value)} (${i.reason})`).join("; ")
  );
}

function formatApplied(o: Overrides): string {
  const parts: string[] = [];
  if (o.owner) parts.push(`owner=${o.owner.join("/")}`);
  if (o.doc_type) parts.push(`doc_type=${o.doc_type.join("/")}`);
  if (o.category) parts.push(`category=${o.category}`);
  if (o.subcategory) parts.push(`subcategory=${o.subcategory}`);
  if (o.tags) parts.push(`tags=${o.tags.join(",")}`);
  if (o.vendor_issuer) parts.push(`vendor=${o.vendor_issuer}`);
  if (o.notes) parts.push("notes set");
  return parts.length ? "\nApplied overrides: " + parts.join("; ") : "";
}

export async function startTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    logger.warn("No TELEGRAM_BOT_TOKEN — bot disabled");
    return;
  }

  const allowed = (process.env.TELEGRAM_ALLOWED_USER_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const bot = new Bot(token);

  bot.use(async (ctx, next) => {
    const id = String(ctx.from?.id ?? "");
    if (allowed.length && !allowed.includes(id)) {
      logger.warn({ from: id }, "Rejected unauthorized user");
      await ctx.reply("Not authorized.");
      return;
    }
    await next();
  });

  const handleFile = async (
    ctx: import("grammy").Context,
    fileId: string,
    filename: string,
    mimeType: string,
    caption: string | undefined | null,
  ) => {
    const settings = await getSettings();
    if (!settings.drive_inbox_folder_id) {
      await ctx.reply("Drive inbox folder not configured in DMS settings.");
      return;
    }
    await ctx.reply("Uploading…");
    try {
      const file = await ctx.api.getFile(fileId);
      const link = `https://api.telegram.org/file/bot${token}/${file.file_path}`;
      const ab = await fetch(link).then((r) => r.arrayBuffer());
      const buf = Buffer.from(new Uint8Array(ab as ArrayBuffer));
      const uploaded = await uploadFile(
        buf,
        filename,
        mimeType,
        settings.drive_inbox_folder_id,
      );

      let appliedMsg = "";
      let ignoredMsg = "";
      if (caption) {
        const tax = await getTaxonomy();
        const { overrides, ignored } = parseOverrides(caption, tax);
        if (Object.keys(overrides).length > 0) {
          await db
            .insert(telegramOverrides)
            .values({ drive_file_id: uploaded.id ?? fileId, overrides })
            .onConflictDoUpdate({
              target: telegramOverrides.drive_file_id,
              set: { overrides, created_at: new Date() },
            });
          appliedMsg = formatApplied(overrides);
        }
        ignoredMsg = formatIgnored(ignored);
      }

      await ctx.reply(`Saved to DMS Inbox: ${filename}${appliedMsg}${ignoredMsg}`);
    } catch (err) {
      logger.error({ err: (err as Error).message }, "Telegram upload failed");
      await ctx.reply(`Upload failed: ${(err as Error).message}`);
    }
  };

  bot.on("message:document", async (ctx) => {
    const doc = ctx.message.document;
    await handleFile(
      ctx,
      doc.file_id,
      doc.file_name ?? `tg-${Date.now()}.bin`,
      doc.mime_type ?? "application/octet-stream",
      ctx.message.caption,
    );
  });

  bot.on("message:photo", async (ctx) => {
    const photo = ctx.message.photo[ctx.message.photo.length - 1];
    await handleFile(
      ctx,
      photo.file_id,
      `tg-photo-${Date.now()}.jpg`,
      "image/jpeg",
      ctx.message.caption,
    );
  });

  bot.command("start", (ctx) =>
    ctx.reply(
      "Hi! Send me a document or photo (with optional caption like 'user: Sam, category: Vehicle') and I'll save it to your DMS inbox.\n\n" +
        "Text commands:\n" +
        "  add rule: <plain English>  → add an extraction rule\n" +
        "  any other text             → I'll search your documents and reply with the best match",
    ),
  );

  bot.on("message:text", async (ctx) => {
    const text = (ctx.message.text ?? "").trim();
    if (!text) return;

    const ruleMatch = text.match(/^add rule:\s*(.+)/i);
    if (ruleMatch) {
      const prose = ruleMatch[1].trim();
      const [row] = await db
        .insert(extractionRules)
        .values({ prose, status: "active", source: "user" })
        .returning();
      await ctx.reply(`Rule added (#${row.id}): ${prose}`);
      return;
    }

    try {
      const { answerQuestion } = await import("@/lib/qa");
      const result = await answerQuestion(text);
      await ctx.reply(result.text, { parse_mode: undefined });
    } catch (err) {
      logger.error({ err: (err as Error).message }, "Q&A failed");
      await ctx.reply(`Couldn't answer: ${(err as Error).message}`);
    }
  });

  bot.start();
  logger.info("Telegram bot started");
}
