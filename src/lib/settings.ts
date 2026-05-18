import { eq } from "drizzle-orm";
import { db } from "./db/client";
import { settings, type Settings, type SettingsInsert } from "./db/schema";
import { decrypt, encrypt } from "./crypto";
import type { SettingsPatch } from "./validation";

export type DecryptedSettings = Omit<
  Settings,
  | "smtp_password_encrypted"
  | "primary_api_key_encrypted"
  | "fallback_api_key_encrypted"
> & {
  smtp_password: string | null;
  primary_api_key: string | null;
  fallback_api_key: string | null;
};

export async function getSettings(): Promise<DecryptedSettings> {
  let row = (await db.select().from(settings).where(eq(settings.id, 1)))[0];
  if (!row) {
    await db
      .insert(settings)
      .values({ id: 1 } as SettingsInsert)
      .onConflictDoNothing();
    row = (await db.select().from(settings).where(eq(settings.id, 1)))[0];
  }
  return {
    ...row,
    smtp_password: safeDecrypt(row.smtp_password_encrypted),
    primary_api_key:
      safeDecrypt(row.primary_api_key_encrypted) ??
      process.env.GEMINI_API_KEY ??
      null,
    fallback_api_key: safeDecrypt(row.fallback_api_key_encrypted),
  };
}

function safeDecrypt(v: string | null): string | null {
  if (!v) return null;
  try {
    return decrypt(v);
  } catch {
    return null;
  }
}

export async function saveSettings(patch: SettingsPatch): Promise<void> {
  const upd: Partial<SettingsInsert> = {};

  if (patch.smtp_host !== undefined) upd.smtp_host = patch.smtp_host;
  if (patch.smtp_port !== undefined) upd.smtp_port = patch.smtp_port ?? undefined;
  if (patch.smtp_secure !== undefined) upd.smtp_secure = patch.smtp_secure ?? undefined;
  if (patch.smtp_user !== undefined) upd.smtp_user = patch.smtp_user;
  if (patch.smtp_password !== undefined) {
    upd.smtp_password_encrypted = patch.smtp_password
      ? encrypt(patch.smtp_password)
      : null;
  }
  if (patch.smtp_from_email !== undefined) upd.smtp_from_email = patch.smtp_from_email;
  if (patch.smtp_from_name !== undefined) upd.smtp_from_name = patch.smtp_from_name;
  if (patch.smtp_reply_to !== undefined) upd.smtp_reply_to = patch.smtp_reply_to;

  if (patch.primary_provider !== undefined) upd.primary_provider = patch.primary_provider;
  if (patch.primary_model !== undefined) upd.primary_model = patch.primary_model;
  if (patch.primary_api_key !== undefined) {
    upd.primary_api_key_encrypted = patch.primary_api_key
      ? encrypt(patch.primary_api_key)
      : null;
  }

  if (patch.fallback_enabled !== undefined)
    upd.fallback_enabled = patch.fallback_enabled ?? undefined;
  if (patch.fallback_base_url !== undefined)
    upd.fallback_base_url = patch.fallback_base_url ?? undefined;
  if (patch.fallback_api_key !== undefined) {
    upd.fallback_api_key_encrypted = patch.fallback_api_key
      ? encrypt(patch.fallback_api_key)
      : null;
  }
  if (patch.fallback_model !== undefined)
    upd.fallback_model = patch.fallback_model ?? undefined;
  if (patch.fallback_trigger_on !== undefined)
    upd.fallback_trigger_on = patch.fallback_trigger_on ?? undefined;

  if (patch.default_reminder_days !== undefined)
    upd.default_reminder_days = patch.default_reminder_days ?? undefined;
  if (patch.owner_emails !== undefined) upd.owner_emails = patch.owner_emails ?? {};
  if (patch.expiring_window_days !== undefined)
    upd.expiring_window_days = patch.expiring_window_days ?? undefined;
  if (patch.timezone !== undefined) upd.timezone = patch.timezone ?? undefined;

  if (patch.drive_inbox_folder_id !== undefined)
    upd.drive_inbox_folder_id = patch.drive_inbox_folder_id;
  if (patch.drive_processed_folder_id !== undefined)
    upd.drive_processed_folder_id = patch.drive_processed_folder_id;
  if (patch.scan_cron !== undefined) upd.scan_cron = patch.scan_cron ?? undefined;

  if (patch.doc_types !== undefined) upd.doc_types = patch.doc_types ?? undefined;
  if (patch.owners !== undefined) upd.owners = patch.owners ?? undefined;
  if (patch.categories !== undefined) upd.categories = patch.categories ?? undefined;

  upd.updated_at = new Date();

  await db
    .insert(settings)
    .values({ id: 1, ...upd } as SettingsInsert)
    .onConflictDoUpdate({ target: settings.id, set: upd });
}

export type Taxonomy = {
  doc_types: string[];
  owners: string[];
  categories: Record<string, string[]>;
  category_names: string[];
};

import {
  DOC_TYPES as DEFAULT_DOC_TYPES,
  OWNERS as DEFAULT_OWNERS,
  CATEGORIES as DEFAULT_CATEGORIES,
} from "./domain/constants";

export async function getTaxonomy(): Promise<Taxonomy> {
  const s = await getSettings();
  const doc_types = (s.doc_types as string[] | null) ?? [...DEFAULT_DOC_TYPES];
  const owners = (s.owners as string[] | null) ?? [...DEFAULT_OWNERS];
  const categories =
    (s.categories as Record<string, string[]> | null) ?? DEFAULT_CATEGORIES;
  return {
    doc_types,
    owners,
    categories,
    category_names: Object.keys(categories),
  };
}
