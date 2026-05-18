import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import type { ExtractedFields } from "@/types";

export const EXTRACTION_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    doc_name: {
      type: SchemaType.STRING,
      description:
        "Concise human-readable name, e.g. 'Australian Passport — Sam'",
    },
    doc_type: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description:
        "One or more of: Receipt, Tax Invoice, Invoice, Statement, Certificate, Card, Licence, Policy, Contract, Notice, Letter, Other",
    },
    owner: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description:
        "One or more of: Sam, Sarah, Eli, Mia, Family, Office PC Cleaning",
    },
    category: {
      type: SchemaType.STRING,
      description:
        "Identity | Financial | Insurance | Property | Vehicle | Business | Medical | Education | Warranty | Other",
    },
    subcategory: { type: SchemaType.STRING },
    vendor_issuer: {
      type: SchemaType.STRING,
      description: "Issuing organisation or vendor name",
    },
    doc_number: {
      type: SchemaType.STRING,
      description: "Document/invoice/policy number if present",
    },
    document_date: {
      type: SchemaType.STRING,
      description: "ISO yyyy-mm-dd primary date of the document",
    },
    expiry_date: {
      type: SchemaType.STRING,
      description: "ISO yyyy-mm-dd if the document has an expiry; otherwise omit",
    },
    amount: {
      type: SchemaType.NUMBER,
      description: "Total amount in AUD if applicable, otherwise omit",
    },
    abn: {
      type: SchemaType.STRING,
      description: "Australian Business Number if visible",
    },
    tags: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    confidence: {
      type: SchemaType.NUMBER,
      description: "0.0-1.0 self-assessed confidence in the extracted values",
    },
    extracted_text: {
      type: SchemaType.STRING,
      description: "Full plain-text content of the document",
    },
    suggested_filename_slug: {
      type: SchemaType.STRING,
      description: "Short kebab-case slug (no date), e.g. 'bunnings-hardware'",
    },
  },
  required: ["doc_name", "category", "confidence", "extracted_text"],
} as const;

export function buildExtractionPrompt(
  tax: {
    doc_types: string[];
    owners: string[];
    categories: Record<string, string[]>;
  },
  rules: string[] = [],
  lessons: string | null = null,
): string {
  const categoryLines = Object.entries(tax.categories)
    .map(([name, subs]) => `  - ${name}${subs.length ? ` (subcategories: ${subs.join(", ")})` : ""}`)
    .join("\n");

  const rulesBlock =
    rules.length > 0
      ? `

User-defined rules (apply when matching):
${rules.map((r, i) => `${i + 1}. ${r}`).join("\n")}`
      : "";

  const lessonsBlock = lessons
    ? `

Lessons from past corrections:
${lessons.trim()}`
    : "";

  return `You are extracting structured data from a personal/family document for an Australian family in Perth, Western Australia.

Owners / users to choose from for the "owner" field: ${tax.owners.join(", ") || "(none configured)"}.

Document types (a document can have multiple, e.g. a Bunnings receipt is both Tax Invoice and Receipt): ${tax.doc_types.join(", ") || "(none configured)"}.

Categories and their valid subcategories. Pick the category first, then a subcategory from that category's list (or leave subcategory empty if none fit):
${categoryLines}${rulesBlock}${lessonsBlock}

Conventions:` + DEFAULT_PROMPT_TAIL;
}

const DEFAULT_PROMPT_TAIL = `
- All dates as ISO yyyy-mm-dd. The "document_date" is the primary date printed on the document (issue date, statement date, invoice date). If only month/year is visible, use day 01.
- Amounts in AUD as a positive number (refunds/credits as negative).
- ABN format: 11 digits, no spaces, only if explicitly visible.
- expiry_date only if the document has a clear expiry/renewal date (passport, licence, registration, policy, warranty, lease end). Bills and statements do not have expiries.
- tags should be 1-4 short lowercase keywords useful for search (e.g. "car", "annual", "kids", "hardware").
- doc_name should be a clear, scannable label a human would write — e.g. "Synergy — Electricity Bill May 2026", not "Bill".
- confidence reflects how clearly the document fields are visible and unambiguous: 1.0 = crystal clear, 0.5 = partially obscured or guessed fields, <0.5 = mostly unreadable.
- suggested_filename_slug: 2-4 words, kebab-case, no dates (date is added separately).

Return JSON only, matching the schema.`;

let _client: GoogleGenerativeAI | null = null;

export async function extractWithGemini(
  apiKey: string,
  model: string,
  buffer: Buffer,
  mimeType: string,
  taxonomy: { doc_types: string[]; owners: string[]; categories: Record<string, string[]> },
  rules: string[] = [],
  lessons: string | null = null,
): Promise<ExtractedFields> {
  if (!_client) _client = new GoogleGenerativeAI(apiKey);
  const m = _client.getGenerativeModel({
    model,
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: EXTRACTION_SCHEMA as never,
    },
  });
  const result = await m.generateContent([
    { inlineData: { data: buffer.toString("base64"), mimeType } },
    { text: buildExtractionPrompt(taxonomy, rules, lessons) },
  ]);
  const text = result.response.text();
  return JSON.parse(text) as ExtractedFields;
}
