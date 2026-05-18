ALTER TABLE "documents"
  ADD COLUMN IF NOT EXISTS "reviewed_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "ai_initial_extraction" jsonb;

-- Backfill existing rows as already-processed so they don't flood the new inbox view.
UPDATE "documents"
  SET "reviewed_at" = COALESCE("upload_date"::timestamptz, now())
  WHERE "reviewed_at" IS NULL;

CREATE TABLE IF NOT EXISTS "extraction_rules" (
  "id" serial PRIMARY KEY NOT NULL,
  "prose" text NOT NULL,
  "status" text NOT NULL DEFAULT 'active',
  "source" text NOT NULL DEFAULT 'user',
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_extraction_rules_status" ON "extraction_rules" ("status");
CREATE INDEX IF NOT EXISTS "idx_documents_reviewed_at" ON "documents" ("reviewed_at");

CREATE TABLE IF NOT EXISTS "extraction_corrections" (
  "id" serial PRIMARY KEY NOT NULL,
  "document_id" integer NOT NULL REFERENCES "documents"("id") ON DELETE CASCADE,
  "ai_extraction" jsonb NOT NULL,
  "user_extraction" jsonb NOT NULL,
  "fields_changed" text[] NOT NULL DEFAULT '{}'::text[],
  "processed_at" timestamp with time zone NOT NULL DEFAULT now(),
  "synthesized_at" timestamp with time zone
);

CREATE INDEX IF NOT EXISTS "idx_extraction_corrections_synthesized_at"
  ON "extraction_corrections" ("synthesized_at");

ALTER TABLE "settings"
  ADD COLUMN IF NOT EXISTS "lessons_digest" text;

CREATE TABLE IF NOT EXISTS "telegram_overrides" (
  "drive_file_id" text PRIMARY KEY NOT NULL,
  "overrides" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);
