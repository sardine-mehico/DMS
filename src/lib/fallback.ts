import OpenAI from "openai";
import { buildExtractionPrompt } from "./gemini";
import { pdfToImages } from "./pdf";
import type { ExtractedFields } from "@/types";

export async function extractWithFallback(
  baseURL: string,
  apiKey: string,
  model: string,
  buffer: Buffer,
  mimeType: string,
  taxonomy: { doc_types: string[]; owners: string[]; categories: Record<string, string[]> },
  rules: string[] = [],
  lessons: string | null = null,
): Promise<ExtractedFields> {
  const client = new OpenAI({ baseURL, apiKey });

  const images =
    mimeType === "application/pdf"
      ? await pdfToImages(buffer)
      : [{ data: buffer.toString("base64"), mimeType }];

  const response = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text:
              buildExtractionPrompt(taxonomy, rules, lessons) +
              "\n\nReturn ONLY a JSON object matching the schema described in the prompt.",
          },
          ...images.map((img) => ({
            type: "image_url" as const,
            image_url: { url: `data:${img.mimeType};base64,${img.data}` },
          })),
        ],
      },
    ],
  });

  const content = response.choices[0].message.content;
  if (!content) throw new Error("Fallback returned empty content");
  return JSON.parse(content) as ExtractedFields;
}
