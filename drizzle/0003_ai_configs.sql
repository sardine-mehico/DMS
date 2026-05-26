-- AI Setup: replace single primary/fallback pair with an ordered list of
-- OpenAI-compatible configs. Each row is one provider+model+key combination;
-- the worker walks them in (is_primary DESC, sort_order ASC) order, skipping
-- disabled rows, falling through to the next on failure or low confidence.

CREATE TABLE IF NOT EXISTS "ai_configs" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "model" text NOT NULL,
  "api_base_url" text NOT NULL,
  "api_key_encrypted" text,
  "rpm" integer NOT NULL DEFAULT 15,
  "enabled" boolean NOT NULL DEFAULT true,
  "is_primary" boolean NOT NULL DEFAULT false,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "ai_configs_one_primary"
  ON "ai_configs" ("is_primary")
  WHERE "is_primary" = true;

-- Rule drafting threshold: a rule is only proposed once N+ corrections agree
-- on the same field/value transformation. Default 3 keeps noise low.
ALTER TABLE "settings"
  ADD COLUMN IF NOT EXISTS "rule_min_cluster_size" integer NOT NULL DEFAULT 3;

-- Migrate existing primary into ai_configs as a row. Gemini's OpenAI-compat
-- endpoint is hard-coded since the old schema didn't store the base URL.
INSERT INTO "ai_configs"
  (name, model, api_base_url, api_key_encrypted, rpm, enabled, is_primary, sort_order)
SELECT
  'Google Gemini (migrated)',
  COALESCE(primary_model, 'gemini-2.5-flash-lite'),
  'https://generativelanguage.googleapis.com/v1beta/openai/',
  primary_api_key_encrypted,
  15,
  true,
  true,
  0
FROM "settings"
WHERE primary_api_key_encrypted IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "ai_configs" WHERE is_primary = true);

-- Migrate existing fallback as a non-primary row, only if a key is stored.
INSERT INTO "ai_configs"
  (name, model, api_base_url, api_key_encrypted, rpm, enabled, is_primary, sort_order)
SELECT
  'Fallback (migrated)',
  COALESCE(fallback_model, 'anthropic/claude-3.5-sonnet'),
  COALESCE(fallback_base_url, 'https://openrouter.ai/api/v1'),
  fallback_api_key_encrypted,
  15,
  COALESCE(fallback_enabled, false),
  false,
  1
FROM "settings"
WHERE fallback_api_key_encrypted IS NOT NULL;

-- Drop the now-obsolete columns.
ALTER TABLE "settings" DROP COLUMN IF EXISTS "primary_provider";
ALTER TABLE "settings" DROP COLUMN IF EXISTS "primary_model";
ALTER TABLE "settings" DROP COLUMN IF EXISTS "primary_api_key_encrypted";
ALTER TABLE "settings" DROP COLUMN IF EXISTS "fallback_enabled";
ALTER TABLE "settings" DROP COLUMN IF EXISTS "fallback_base_url";
ALTER TABLE "settings" DROP COLUMN IF EXISTS "fallback_api_key_encrypted";
ALTER TABLE "settings" DROP COLUMN IF EXISTS "fallback_model";
ALTER TABLE "settings" DROP COLUMN IF EXISTS "fallback_trigger_on";
