import OpenAI from "openai";
import { pdfToImages } from "../pdf";
import { buildExtractionPrompt } from "./prompt";
import type { ExtractedFields } from "@/types";
import type { Taxonomy } from "../settings";

export interface ExtractInput {
  baseURL: string;
  apiKey: string;
  model: string;
  buffer: Buffer;
  mimeType: string;
  taxonomy: Taxonomy;
  rules?: string[];
  lessons?: string | null;
}

// Single OpenAI-compatible extraction call. Works against any provider whose
// /chat/completions accepts image_url content blocks + response_format json.
// PDFs are rasterised first; non-image/non-PDF mime types are sent as text.
export async function runExtraction(input: ExtractInput): Promise<ExtractedFields> {
  const { baseURL, apiKey, model, buffer, mimeType, taxonomy, rules, lessons } = input;
  const client = new OpenAI({ baseURL, apiKey });

  const promptText =
    buildExtractionPrompt(
      { doc_types: taxonomy.doc_types, owners: taxonomy.owners, categories: taxonomy.categories },
      rules ?? [],
      lessons ?? null,
    ) + "\n\nReturn ONLY a JSON object matching the schema above. No prose.";

  const imageParts =
    mimeType === "application/pdf"
      ? await pdfToImages(buffer)
      : mimeType.startsWith("image/")
        ? [{ data: buffer.toString("base64"), mimeType }]
        : [];

  const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
    { type: "text", text: promptText },
    ...imageParts.map(
      (img): OpenAI.Chat.Completions.ChatCompletionContentPart => ({
        type: "image_url",
        image_url: { url: `data:${img.mimeType};base64,${img.data}` },
      }),
    ),
  ];

  // For non-image/non-PDF (rare: plain text, html), inline the text directly.
  if (imageParts.length === 0) {
    content.push({ type: "text", text: buffer.toString("utf-8").slice(0, 200_000) });
  }

  const response = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content }],
  });

  const text = response.choices[0]?.message?.content;
  if (!text) throw new Error("Provider returned empty content");

  const parsed = JSON.parse(text) as Partial<ExtractedFields>;

  // Soft-coerce shape; the validation lives at the call site.
  if (!parsed.doc_name) throw new Error("Provider response missing doc_name");
  if (typeof parsed.confidence !== "number") parsed.confidence = 0.5;
  if (!parsed.doc_type) parsed.doc_type = [];
  if (!parsed.owner) parsed.owner = [];
  if (!parsed.tags) parsed.tags = [];

  return parsed as ExtractedFields;
}

// Minimal connection check used by the Test button — sends a 1-token prompt
// and only verifies the provider responds with a parseable JSON object.
export async function testConnection(
  baseURL: string,
  apiKey: string,
  model: string,
): Promise<{ ok: true; latency_ms: number } | { ok: false; error: string }> {
  const start = Date.now();
  try {
    const client = new OpenAI({ baseURL, apiKey, timeout: 15_000 });
    const response = await client.chat.completions.create({
      model,
      max_tokens: 16,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: 'Reply with {"ok":true} and nothing else.',
        },
      ],
    });
    const text = response.choices[0]?.message?.content ?? "";
    JSON.parse(text);
    return { ok: true, latency_ms: Date.now() - start };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
