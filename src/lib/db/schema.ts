import { sql } from "drizzle-orm";
import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  boolean,
  date,
  timestamp,
  jsonb,
  customType,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

export const documents = pgTable(
  "documents",
  {
    id: serial("id").primaryKey(),

    drive_file_id: text("drive_file_id").notNull(),
    drive_link: text("drive_link").notNull(),
    original_filename: text("original_filename").notNull(),
    new_filename: text("new_filename").notNull(),

    confidence: numeric("confidence", { precision: 3, scale: 2 })
      .notNull()
      .default("0"),
    extracted_text: text("extracted_text"),
    extraction_provider: text("extraction_provider"),
    extraction_model: text("extraction_model"),

    doc_name: text("doc_name").notNull(),
    doc_type: text("doc_type")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    owner: text("owner")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    category: text("category"),
    subcategory: text("subcategory"),
    vendor_issuer: text("vendor_issuer"),
    doc_number: text("doc_number"),
    amount: numeric("amount", { precision: 12, scale: 2 }),
    currency: text("currency").default("AUD"),
    tags: text("tags")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    notes: text("notes"),

    document_date: date("document_date"),
    expiry_date: date("expiry_date"),
    upload_date: date("upload_date").notNull().defaultNow(),

    reminder_days: integer("reminder_days")
      .array()
      .notNull()
      .default(sql`'{60, 14}'::integer[]`),

    created_at: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    edited_at: timestamp("edited_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    processed_at: timestamp("processed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expired_at: timestamp("expired_at", { withTimezone: true }),
    reminder1_sent_at: timestamp("reminder1_sent_at", { withTimezone: true }),
    reminder2_sent_at: timestamp("reminder2_sent_at", { withTimezone: true }),

    reviewed_at: timestamp("reviewed_at", { withTimezone: true }),
    ai_initial_extraction: jsonb("ai_initial_extraction"),

    search_vector: tsvector("search_vector"),
  },
  (t) => ({
    driveFileIdUnique: uniqueIndex("documents_drive_file_id_unique").on(
      t.drive_file_id,
    ),
    search: index("idx_documents_search").using("gin", t.search_vector),
    expiry: index("idx_documents_expiry").on(t.expiry_date),
    docDate: index("idx_documents_doc_date").on(t.document_date),
    tags: index("idx_documents_tags").using("gin", t.tags),
    category: index("idx_documents_category").on(t.category),
  }),
);

export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),

  smtp_host: text("smtp_host"),
  smtp_port: integer("smtp_port").default(465),
  smtp_secure: boolean("smtp_secure").default(true),
  smtp_user: text("smtp_user"),
  smtp_password_encrypted: text("smtp_password_encrypted"),
  smtp_from_email: text("smtp_from_email"),
  smtp_from_name: text("smtp_from_name").default("DMS"),
  smtp_reply_to: text("smtp_reply_to"),

  rule_min_cluster_size: integer("rule_min_cluster_size").notNull().default(3),

  default_reminder_days: integer("default_reminder_days")
    .array()
    .default(sql`'{60, 14}'::integer[]`),
  owner_emails: jsonb("owner_emails").default(sql`'{}'::jsonb`),
  expiring_window_days: integer("expiring_window_days").default(60),
  timezone: text("timezone").default("Australia/Perth"),

  drive_inbox_folder_id: text("drive_inbox_folder_id"),
  drive_processed_folder_id: text("drive_processed_folder_id"),
  scan_cron: text("scan_cron").default("0 6,12,18,22 * * *"),

  doc_types: jsonb("doc_types").default(
    sql`'["Receipt","Tax Invoice","Invoice","Statement","Certificate","Card","Licence","Policy","Contract","Notice","Letter","Other"]'::jsonb`,
  ),
  owners: jsonb("owners").default(
    sql`'["Sam","Sarah","Eli","Mia","Family","Office PC Cleaning"]'::jsonb`,
  ),
  categories: jsonb("categories").default(
    sql`'{"Identity":["Passport","Birth Certificate","Driver''s Licence","Medicare","Working with Children"],"Financial":["Tax Return","Bank Statement","Investment","Superannuation","Loan"],"Insurance":["Health","Vehicle","Home & Contents","Business","Life"],"Property":["Mortgage","Council Rates","Utility Bill","Lease","Strata"],"Vehicle":["Registration","Service","Insurance","Toll Account"],"Business":["ABN/ASIC","Compliance","Contract","Receipt","Invoice","Payroll"],"Medical":["Prescription","Report","Vaccination"],"Education":["Report Card","Certificate","Enrolment"],"Warranty":["Appliance","Electronics","Tools"],"Other":["General"]}'::jsonb`,
  ),

  lessons_digest: text("lessons_digest"),

  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const extractionRules = pgTable("extraction_rules", {
  id: serial("id").primaryKey(),
  prose: text("prose").notNull(),
  status: text("status").notNull().default("active"),
  source: text("source").notNull().default("user"),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const telegramOverrides = pgTable("telegram_overrides", {
  drive_file_id: text("drive_file_id").primaryKey(),
  overrides: jsonb("overrides").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiConfigs = pgTable("ai_configs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  model: text("model").notNull(),
  api_base_url: text("api_base_url").notNull(),
  api_key_encrypted: text("api_key_encrypted"),
  rpm: integer("rpm").notNull().default(15),
  enabled: boolean("enabled").notNull().default(true),
  is_primary: boolean("is_primary").notNull().default(false),
  sort_order: integer("sort_order").notNull().default(0),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const extractionCorrections = pgTable("extraction_corrections", {
  id: serial("id").primaryKey(),
  document_id: integer("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  ai_extraction: jsonb("ai_extraction").notNull(),
  user_extraction: jsonb("user_extraction").notNull(),
  fields_changed: text("fields_changed")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  processed_at: timestamp("processed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  synthesized_at: timestamp("synthesized_at", { withTimezone: true }),
});

export type Document = typeof documents.$inferSelect;
export type DocumentInsert = typeof documents.$inferInsert;
export type Settings = typeof settings.$inferSelect;
export type SettingsInsert = typeof settings.$inferInsert;
export type ExtractionRule = typeof extractionRules.$inferSelect;
export type ExtractionRuleInsert = typeof extractionRules.$inferInsert;
export type ExtractionCorrection = typeof extractionCorrections.$inferSelect;
export type ExtractionCorrectionInsert = typeof extractionCorrections.$inferInsert;
export type TelegramOverride = typeof telegramOverrides.$inferSelect;
export type TelegramOverrideInsert = typeof telegramOverrides.$inferInsert;
export type AIConfig = typeof aiConfigs.$inferSelect;
export type AIConfigInsert = typeof aiConfigs.$inferInsert;
