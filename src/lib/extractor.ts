import { eq, desc } from "drizzle-orm";
import { db } from "./db/client";
import { extractionRules } from "./db/schema";
import { extractWithGemini } from "./gemini";
import { extractWithFallback } from "./fallback";
import { getSettings, getTaxonomy, type DecryptedSettings, type Taxonomy } from "./settings";
import { logger } from "./logger";
import type { ExtractedFields, ExtractionResult } from "@/types";

const RULE_LIMIT = 50;

async function loadActiveRules(): Promise<string[]> {
  const rows = await db
    .select({ prose: extractionRules.prose })
    .from(extractionRules)
    .where(eq(extractionRules.status, "active"))
    .orderBy(desc(extractionRules.created_at))
    .limit(RULE_LIMIT);
  return rows.map((r) => r.prose);
}

export function classifyError(err: unknown): string | null {
  if (!err) return null;
  const e = err as { status?: number; response?: { status?: number }; code?: string; message?: string };
  const status = e.status ?? e.response?.status;
  if (status === 429) return "rate_limit";
  if (typeof status === "number" && status >= 500) return "server_error";
  if (e.code === "ETIMEDOUT" || e.message?.toLowerCase().includes("timeout")) return "timeout";
  const m = e.message ?? "";
  if (m.includes("SAFETY") || /blocked/i.test(m)) return "safety_block";
  return null;
}

export async function extract(
  buffer: Buffer,
  mimeType: string,
): Promise<ExtractionResult> {
  const settings = await getSettings();
  const taxonomy = await getTaxonomy();
  const rules = await loadActiveRules();
  const lessons = (settings as DecryptedSettings & { lessons_digest?: string | null })
    .lessons_digest ?? null;
  const geminiKey = settings.primary_api_key;
  if (!geminiKey) throw new Error("No Gemini API key configured");

  try {
    const data = await extractWithGemini(
      geminiKey,
      settings.primary_model ?? "gemini-2.5-flash-lite",
      buffer,
      mimeType,
      taxonomy,
      rules,
      lessons,
    );

    if (
      settings.fallback_enabled &&
      (settings.fallback_trigger_on ?? []).includes("low_confidence") &&
      data.confidence < 0.6
    ) {
      logger.warn(
        { confidence: data.confidence },
        "Low confidence — escalating to fallback",
      );
      return await runFallback(settings, buffer, mimeType, taxonomy, rules, lessons);
    }
    return { data, provider: "gemini", model: settings.primary_model ?? "" };
  } catch (err) {
    if (!settings.fallback_enabled) throw err;
    const trigger = classifyError(err);
    if (!trigger || !(settings.fallback_trigger_on ?? []).includes(trigger)) throw err;
    logger.warn(
      { err: (err as Error).message, trigger },
      "Gemini failed — falling back",
    );
    return await runFallback(settings, buffer, mimeType, taxonomy, rules, lessons);
  }
}

async function runFallback(
  settings: DecryptedSettings,
  buffer: Buffer,
  mimeType: string,
  taxonomy: Taxonomy,
  rules: string[],
  lessons: string | null,
): Promise<ExtractionResult> {
  const fbKey = settings.fallback_api_key;
  if (!fbKey)
    throw new Error("Fallback enabled but no API key configured");
  const data: ExtractedFields = await extractWithFallback(
    settings.fallback_base_url ?? "https://openrouter.ai/api/v1",
    fbKey,
    settings.fallback_model ?? "anthropic/claude-3.5-sonnet",
    buffer,
    mimeType,
    taxonomy,
    rules,
    lessons,
  );
  return { data, provider: "fallback", model: settings.fallback_model ?? "" };
}
