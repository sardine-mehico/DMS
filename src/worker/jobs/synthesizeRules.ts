import { eq, inArray, isNull } from "drizzle-orm";
import OpenAI from "openai";
import { db } from "@/lib/db/client";
import {
  extractionCorrections,
  extractionRules,
  settings as settingsTable,
} from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { listEnabledChain } from "@/lib/ai/configs";
import { logger } from "@/lib/logger";

const CORRECTION_BATCH = 50;
const MAX_NEW_RULES = 10;

export interface SynthesisResult {
  proposed: number;
  consumed: number;
  digest_words: number;
  skipped_clusters: number;
}

// Bucket key for clustering corrections: same field changed + same coarse
// target value. A "cluster" of size >= rule_min_cluster_size unlocks rule
// proposal for that bucket.
function clusterKey(
  fieldsChanged: string[],
  userExtraction: Record<string, unknown>,
): string[] {
  const keys: string[] = [];
  for (const field of fieldsChanged) {
    const v = userExtraction[field];
    if (v === null || v === undefined) continue;
    const valueKey = Array.isArray(v) ? [...v].sort().join("|").toLowerCase() : String(v).toLowerCase();
    keys.push(`${field}=${valueKey}`);
  }
  return keys;
}

export async function synthesizeRules(): Promise<SynthesisResult> {
  const s = await getSettings();
  const minCluster = s.rule_min_cluster_size ?? 3;
  const chain = await listEnabledChain();
  const primary = chain[0];
  if (!primary) throw new Error("No enabled AI config — set one up in Settings → AI Setup");

  const unsynthesized = await db
    .select()
    .from(extractionCorrections)
    .where(isNull(extractionCorrections.synthesized_at))
    .limit(CORRECTION_BATCH);

  if (unsynthesized.length === 0) {
    logger.info("synthesizeRules: nothing to do");
    return { proposed: 0, consumed: 0, digest_words: 0, skipped_clusters: 0 };
  }

  // Group corrections by (field, target value) buckets. Only buckets with
  // >= minCluster members survive to the LLM prompt.
  const buckets = new Map<string, number[]>();
  for (const c of unsynthesized) {
    const keys = clusterKey(c.fields_changed ?? [], c.user_extraction as Record<string, unknown>);
    for (const k of keys) {
      const arr = buckets.get(k) ?? [];
      arr.push(c.id);
      buckets.set(k, arr);
    }
  }
  const eligibleBuckets = [...buckets.entries()].filter(([, ids]) => ids.length >= minCluster);
  const skipped = buckets.size - eligibleBuckets.length;

  if (eligibleBuckets.length === 0) {
    logger.info(
      { buckets: buckets.size, minCluster, corrections: unsynthesized.length },
      "synthesizeRules: no clusters meet min size — leaving corrections for next batch",
    );
    return { proposed: 0, consumed: 0, digest_words: 0, skipped_clusters: skipped };
  }

  const eligibleIds = new Set(eligibleBuckets.flatMap(([, ids]) => ids));
  const eligibleCorrections = unsynthesized.filter((c) => eligibleIds.has(c.id));

  const examplesText = eligibleCorrections
    .map((c, i) => {
      const fields = (c.fields_changed ?? []).join(", ");
      return `Correction ${i + 1} (changed: ${fields}):
  AI guessed: ${JSON.stringify(c.ai_extraction)}
  User set:   ${JSON.stringify(c.user_extraction)}`;
    })
    .join("\n\n");

  const bucketSummary = eligibleBuckets
    .map(([k, ids]) => `  - ${k} (${ids.length} corrections)`)
    .join("\n");

  const prompt = `You are improving a document-extraction system. Below are diffs between AI's first guess and the user's final correction.

These corrections have clustered into these recurring patterns (only patterns seen ${minCluster}+ times are shown):
${bucketSummary}

Propose up to ${MAX_NEW_RULES} short English-sentence rules ("if document <pattern> then <field> should be <value>") that capture these patterns and would have prevented the mistakes. Generalise — do not propose rules that match a single document. Also write a single 150-word "lessons digest" summarising recurring patterns the AI should remember next time.

Diffs:

${examplesText}

Return JSON: { "rules": [string, ...], "digest": "..." }`;

  const client = new OpenAI({ baseURL: primary.api_base_url, apiKey: primary.api_key! });
  const response = await client.chat.completions.create({
    model: primary.model,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  });
  const text = response.choices[0]?.message?.content;
  if (!text) throw new Error("Provider returned empty response");
  const parsed = JSON.parse(text) as { rules?: string[]; digest?: string };

  const rules = (parsed.rules ?? []).map((r) => r.trim()).filter(Boolean);
  const digest = (parsed.digest ?? "").trim();

  if (rules.length > 0) {
    await db.insert(extractionRules).values(
      rules.map((prose) => ({ prose, status: "pending", source: "ai" })),
    );
  }

  // Mark only the corrections that actually fed the prompt as synthesised.
  // Sub-cluster corrections stay unsynthesised so they can join a future
  // cluster.
  const synthesisedIds = eligibleCorrections.map((c) => c.id);
  await db
    .update(extractionCorrections)
    .set({ synthesized_at: new Date() })
    .where(inArray(extractionCorrections.id, synthesisedIds));

  if (digest) {
    await db
      .update(settingsTable)
      .set({ lessons_digest: digest, updated_at: new Date() })
      .where(eq(settingsTable.id, 1));
  }

  logger.info(
    {
      proposed: rules.length,
      consumed: synthesisedIds.length,
      skipped_clusters: skipped,
      min_cluster: minCluster,
      digest_words: digest.split(/\s+/).filter(Boolean).length,
    },
    "synthesizeRules complete",
  );

  return {
    proposed: rules.length,
    consumed: synthesisedIds.length,
    digest_words: digest.split(/\s+/).filter(Boolean).length,
    skipped_clusters: skipped,
  };
}
