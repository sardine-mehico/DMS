CREATE TABLE IF NOT EXISTS "documents" (
  "id" serial PRIMARY KEY NOT NULL,
  "drive_file_id" text NOT NULL,
  "drive_link" text NOT NULL,
  "original_filename" text NOT NULL,
  "new_filename" text NOT NULL,
  "confidence" numeric(3, 2) NOT NULL DEFAULT '0',
  "extracted_text" text,
  "extraction_provider" text,
  "extraction_model" text,
  "doc_name" text NOT NULL,
  "doc_type" text[] NOT NULL DEFAULT '{}'::text[],
  "owner" text[] NOT NULL DEFAULT '{}'::text[],
  "category" text,
  "subcategory" text,
  "vendor_issuer" text,
  "doc_number" text,
  "amount" numeric(12, 2),
  "currency" text DEFAULT 'AUD',
  "tags" text[] NOT NULL DEFAULT '{}'::text[],
  "notes" text,
  "document_date" date,
  "expiry_date" date,
  "upload_date" date NOT NULL DEFAULT CURRENT_DATE,
  "reminder_days" integer[] NOT NULL DEFAULT '{60, 14}'::integer[],
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "edited_at" timestamp with time zone NOT NULL DEFAULT now(),
  "processed_at" timestamp with time zone NOT NULL DEFAULT now(),
  "expired_at" timestamp with time zone,
  "reminder1_sent_at" timestamp with time zone,
  "reminder2_sent_at" timestamp with time zone,
  "search_vector" tsvector
);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION documents_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', coalesce(NEW.doc_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.vendor_issuer, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW.notes, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(array_to_string(NEW.tags, ' '), '')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW.extracted_text, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql IMMUTABLE;
--> statement-breakpoint
DROP TRIGGER IF EXISTS documents_search_vector_trg ON documents;
CREATE TRIGGER documents_search_vector_trg
BEFORE INSERT OR UPDATE OF doc_name, vendor_issuer, notes, tags, extracted_text
ON documents
FOR EACH ROW EXECUTE FUNCTION documents_search_vector_update();
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "documents_drive_file_id_unique" ON "documents" ("drive_file_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_documents_search" ON "documents" USING GIN ("search_vector");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_documents_expiry" ON "documents" ("expiry_date") WHERE expiry_date IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_documents_doc_date" ON "documents" ("document_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_documents_tags" ON "documents" USING GIN ("tags");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_documents_category" ON "documents" ("category");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "settings" (
  "id" serial PRIMARY KEY NOT NULL,
  "smtp_host" text,
  "smtp_port" integer DEFAULT 465,
  "smtp_secure" boolean DEFAULT true,
  "smtp_user" text,
  "smtp_password_encrypted" text,
  "smtp_from_email" text,
  "smtp_from_name" text DEFAULT 'DMS',
  "smtp_reply_to" text,
  "primary_provider" text DEFAULT 'gemini',
  "primary_model" text DEFAULT 'gemini-2.5-flash-lite',
  "primary_api_key_encrypted" text,
  "fallback_enabled" boolean DEFAULT false,
  "fallback_base_url" text DEFAULT 'https://openrouter.ai/api/v1',
  "fallback_api_key_encrypted" text,
  "fallback_model" text DEFAULT 'anthropic/claude-3.5-sonnet',
  "fallback_trigger_on" text[] DEFAULT '{rate_limit,server_error,timeout}'::text[],
  "default_reminder_days" integer[] DEFAULT '{60, 14}'::integer[],
  "owner_emails" jsonb DEFAULT '{}'::jsonb,
  "expiring_window_days" integer DEFAULT 60,
  "timezone" text DEFAULT 'Australia/Perth',
  "drive_inbox_folder_id" text,
  "drive_processed_folder_id" text,
  "scan_cron" text DEFAULT '0 6,12,18,22 * * *',
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
INSERT INTO "settings" ("id") VALUES (1) ON CONFLICT DO NOTHING;
