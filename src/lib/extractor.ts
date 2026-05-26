import { eq, desc } from "drizzle-orm";
import { db } from "./db/client";
import { extractionRules, settings as settingsTable } from "./db/schema";
import { listEnabledChain, type DecryptedAIConfig } from "./ai/configs";
import { runExtraction } from "./ai/extract";
import { getTaxonomy } from "./settings";
import { logger } from "./logger";
import type { ExtractedFields, ExtractionResult } from "@/types";

const RULE_LIMIT = 50;
const LOW_CONFIDENCE_THRESHOLD = 0.6;

async function loadActiveRules(): Promise<string[]> {
  const rows = await db
    .select({ prose: extractionRules.prose })
    .from(extractionRules)
    .where(eq(extractionRules.status, "active"))
    .orderBy(desc(extractionRules.created_at))
    .limit(RULE_LIMIT);
  return rows.map((r) => r.prose);
}

async function loadLessons(): Promise<string | null> {
  const row = (await db.select({ d: settingsTable.lessons_digest }).from(settingsTable).where(eq(settingsTable.id, 1)))[0];
  return row?.d ?? null;
}

// Per-process map of config_id -> last call timestamp. Used for the soft
// per-config RPM delay (sleep 60000/rpm ms between successive calls).
const lastCallAt = new Map<number, number>();

async function softThrottle(config: DecryptedAIConfig): Promise<void> {
  const minGapMs = Math.max(0, Math.floor(60_000 / Math.max(1, config.rpm)));
  const last = lastCallAt.get(config.id) ?? 0;
  const wait = last + minGapMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCallAt.set(config.id, Date.now());
}

export function classifyError(err: unknown): string | null {
  if (!err) return null;
  const e = err as { status?: number; response?: { status?: number }; code?: string; message?: string };
  const status = e.status ?? e.response?.status;
  if (status === 429) return "rate_limit";
  if (typeof status === "number" && status >= 500) return "server_error";
  if (e.code === "ETIMEDOUT" || e.message?.toLowerCase().includes("timeout")) return "timeout";
  if (e.message?.includes("SAFETY") || /blocked/i.test(e.message ?? "")) return "safety_block";
  return null;
}

// Walks the enabled ai_configs chain (primary first, then sort_order). For
// each config: soft-throttle, run, and fall through to the next on error
// or low confidence. Returns the first acceptable result.
export async function extract(buffer: Buffer, mimeType: string): Promise<ExtractionResult> {
  const chain = await listEnabledChain();
  if (chain.length === 0) {
    throw new Error("No enabled AI configs with API keys. Configure one in Settings → AI Setup.");
  }

  const taxonomy = await getTaxonomy();
  const rules = await loadActiveRules();
  const lessons = await loadLessons();

  let lastError: unknown = null;
  for (const config of chain) {
    try {
      await softThrottle(config);
      const data = await runExtraction({
        baseURL: config.api_base_url,
        apiKey: config.api_key!,
        model: config.model,
        buffer,
        mimeType,
        taxonomy,
        rules,
        lessons,
      });

      if (data.confidence < LOW_CONFIDENCE_THRESHOLD && config !== chain[chain.length - 1]) {
        logger.warn(
          { config: config.name, confidence: data.confidence },
          "Low confidence — trying next config in chain",
        );
        lastError = new Error(`low_confidence (${data.confidence})`);
        continue;
      }

      return { data: data as ExtractedFields, provider: config.name, model: config.model };
    } catch (err) {
      lastError = err;
      logger.warn(
        { config: config.name, err: (err as Error).message, trigger: classifyError(err) ?? "error" },
        "Config failed — trying next in chain",
      );
    }
  }

  throw new Error(
    `All ${chain.length} AI config(s) failed. Last error: ${(lastError as Error)?.message ?? "unknown"}`,
  );
}
