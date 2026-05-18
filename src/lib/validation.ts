import { z } from "zod";
import { FALLBACK_TRIGGERS } from "./domain/constants";

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be yyyy-mm-dd")
  .or(z.literal(""))
  .nullable()
  .optional();

export const DocumentPatchSchema = z.object({
  doc_name: z.string().min(1).optional(),
  doc_type: z.array(z.string().min(1)).optional(),
  owner: z.array(z.string().min(1)).optional(),
  category: z.string().min(1).nullable().optional(),
  subcategory: z.string().nullable().optional(),
  vendor_issuer: z.string().nullable().optional(),
  doc_number: z.string().nullable().optional(),
  amount: z.union([z.number(), z.string()]).nullable().optional(),
  currency: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().nullable().optional(),
  document_date: isoDateString,
  expiry_date: isoDateString,
  reminder_days: z.array(z.number().int().min(0).max(3650)).optional(),
});

export type DocumentPatch = z.infer<typeof DocumentPatchSchema>;

const emailOrEmpty = z.union([z.string().email(), z.literal("")]);

export const SettingsPatchSchema = z.object({
  smtp_host: z.string().nullable().optional(),
  smtp_port: z.number().int().min(1).max(65535).nullable().optional(),
  smtp_secure: z.boolean().nullable().optional(),
  smtp_user: z.string().nullable().optional(),
  smtp_password: z.string().nullable().optional(),
  smtp_from_email: z.string().email().or(z.literal("")).nullable().optional(),
  smtp_from_name: z.string().nullable().optional(),
  smtp_reply_to: z.string().email().or(z.literal("")).nullable().optional(),

  primary_provider: z.string().nullable().optional(),
  primary_model: z.string().nullable().optional(),
  primary_api_key: z.string().nullable().optional(),

  fallback_enabled: z.boolean().nullable().optional(),
  fallback_base_url: z.string().url().or(z.literal("")).nullable().optional(),
  fallback_api_key: z.string().nullable().optional(),
  fallback_model: z.string().nullable().optional(),
  fallback_trigger_on: z
    .array(z.enum(FALLBACK_TRIGGERS as unknown as [string, ...string[]]))
    .nullable()
    .optional(),

  default_reminder_days: z.array(z.number().int().min(0).max(3650)).nullable().optional(),
  owner_emails: z.record(z.string(), emailOrEmpty).nullable().optional(),
  expiring_window_days: z.number().int().min(1).max(3650).nullable().optional(),
  timezone: z.string().nullable().optional(),

  drive_inbox_folder_id: z.string().nullable().optional(),
  drive_processed_folder_id: z.string().nullable().optional(),
  scan_cron: z.string().nullable().optional(),

  doc_types: z.array(z.string().min(1)).nullable().optional(),
  owners: z.array(z.string().min(1)).nullable().optional(),
  categories: z.record(z.string(), z.array(z.string().min(1))).nullable().optional(),
});

export type SettingsPatch = z.infer<typeof SettingsPatchSchema>;

export const TestEmailSchema = z.object({
  to: z.string().email(),
});
