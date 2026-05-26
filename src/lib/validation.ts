import { z } from "zod";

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

  rule_min_cluster_size: z.number().int().min(1).max(50).nullable().optional(),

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

export const AIConfigPatchSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().min(1).max(120),
  model: z.string().min(1).max(120),
  api_base_url: z.string().url(),
  api_key: z.string().nullable().optional(),
  rpm: z.number().int().min(1).max(10000).default(15),
  enabled: z.boolean().default(true),
});

export type AIConfigPatch = z.infer<typeof AIConfigPatchSchema>;
