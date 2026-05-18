import { eq, inArray, isNull, sql } from "drizzle-orm";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { db } from "@/lib/db/client";
import {
  extractionCorrections,
  extractionRules,
  settings as settingsTable,
} from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { logger } from "@/lib/logger";

const CORRECTION_BATCH = 50;
const MAX_NEW_RULES = 10;

const PROPOSAL_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    rules: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    digest: { type: SchemaType.STRING },
  },
  required: ["rules", "digest"],
} as const;

export interface SynthesisResult {
  proposed: number;
  consumed: number;
  digest_words: number;
}

export async function synthesizeRules(): Promise<SynthesisResult> {
  const s = await getSettings();
  const key = s.primary_api_key;
  if (!key) throw new Error("No Gemini API key configured");

  const unsynthesized = await db
    .select()
    .from(extractionCorrections)
    .where(isNull(extractionCorrections.synthesized_at))
    .limit(CORRECTION_BATCH);

  if (unsynthesized.length === 0) {
    logger.info("synthesizeRules: nothing to do");
    return { proposed: 0, consumed: 0, digest_words: 0 };
  }

  const examplesText = unsynthesized
    .map((c, i) => {
      const fields = (c.fields_changed ?? []).join(", ");
      return `Correction ${i + 1} (changed: ${fields}):
  AI guessed: ${JSON.stringify(c.ai_extraction)}
  User set:   ${JSON.stringify(c.user_extraction)}`;
    })
    .join("\n\n");

  const prompt = `You are improving a document-extraction system. Below are diffs between AI's first guess and the user's final correction. Propose up to ${MAX_NEW_RULES} short English-sentence rules ("if document <pattern> then <field> should be <value>") that would have prevented these mistakes. Also write a single 150-word "lessons digest" summarising recurring patterns the AI should remember next time.

Do NOT propose rules that are too narrow (matching one document). Generalise from the patterns. Do not duplicate existing rules.

Diffs:

${examplesText}

Return JSON: { "rules": [string, ...], "digest": "..." }`;

  const client = new GoogleGenerativeAI(key);
  const model = client.getGenerativeModel({
    model: s.primary_model ?? "gemini-2.5-flash-lite",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: PROPOSAL_SCHEMA as never,
    },
  });
  const result = await model.generateContent([{ text: prompt }]);
  const parsed = JSON.parse(result.response.text()) as {
    rules: string[];
    digest: string;
  };

  const rules = (parsed.rules ?? []).map((r) => r.trim()).filter(Boolean);
  const digest = (parsed.digest ?? "").trim();

  if (rules.length > 0) {
    await db.insert(extractionRules).values(
      rules.map((prose) => ({ prose, status: "pending", source: "ai" })),
    );
  }

  const ids = unsynthesized.map((c) => c.id);
  await db
    .update(extractionCorrections)
    .set({ synthesized_at: new Date() })
    .where(inArray(extractionCorrections.id, ids));

  if (digest) {
    await db
      .update(settingsTable)
      .set({ lessons_digest: digest, updated_at: new Date() })
      .where(eq(settingsTable.id, 1));
  }

  logger.info(
    { proposed: rules.length, consumed: unsynthesized.length, digestWords: digest.split(/\s+/).length },
    "synthesizeRules complete",
  );

  return {
    proposed: rules.length,
    consumed: unsynthesized.length,
    digest_words: digest.split(/\s+/).filter(Boolean).length,
  };
}
