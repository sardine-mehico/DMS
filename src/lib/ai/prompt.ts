// Prompt + JSON schema shared by every AI provider. Provider-agnostic —
// providers consume this as plain text (and json_object response mode); the
// schema below is the runtime contract our code validates against.

export const EXTRACTION_FIELDS = [
  "doc_name",
  "doc_type",
  "owner",
  "category",
  "subcategory",
  "vendor_issuer",
  "doc_number",
  "document_date",
  "expiry_date",
  "amount",
  "abn",
  "tags",
  "confidence",
  "extracted_text",
  "suggested_filename_slug",
] as const;

const DEFAULT_PROMPT_TAIL = `
- All dates as ISO yyyy-mm-dd. The "document_date" is the primary date printed on the document (issue date, statement date, invoice date). If only month/year is visible, use day 01.
- Amounts in AUD as a positive number (refunds/credits as negative).
- ABN format: 11 digits, no spaces, only if explicitly visible.
- expiry_date only if the document has a clear expiry/renewal date (passport, licence, registration, policy, warranty, lease end). Bills and statements do not have expiries.
- tags should be 1-4 short lowercase keywords useful for search (e.g. "car", "annual", "kids", "hardware").
- doc_name should be a clear, scannable label a human would write — e.g. "Synergy — Electricity Bill May 2026", not "Bill".
- confidence is a number 0.0-1.0 reflecting how clearly the document fields are visible and unambiguous: 1.0 = crystal clear, 0.5 = partially obscured or guessed fields, <0.5 = mostly unreadable.
- suggested_filename_slug: 2-4 words, kebab-case, no dates (date is added separately).

Return JSON ONLY with these fields: doc_name (string), doc_type (string[]), owner (string[]), category (string), subcategory (string), vendor_issuer (string), doc_number (string), document_date (string yyyy-mm-dd), expiry_date (string yyyy-mm-dd or omit), amount (number or omit), abn (string or omit), tags (string[]), confidence (number 0-1), extracted_text (string with full plain-text content), suggested_filename_slug (string).

Required fields: doc_name, category, confidence, extracted_text. Omit optional fields rather than returning null.`;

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
    .map(
      ([name, subs]) =>
        `  - ${name}${subs.length ? ` (subcategories: ${subs.join(", ")})` : ""}`,
    )
    .join("\n");

  const rulesBlock =
    rules.length > 0
      ? `\n\nUser-defined rules (apply when matching):\n${rules
          .map((r, i) => `${i + 1}. ${r}`)
          .join("\n")}`
      : "";

  const lessonsBlock = lessons ? `\n\nLessons from past corrections:\n${lessons.trim()}` : "";

  return `You are extracting structured data from a personal/family document for an Australian family in Perth, Western Australia.

Owners / users to choose from for the "owner" field: ${tax.owners.join(", ") || "(none configured)"}.

Document types (a document can have multiple, e.g. a Bunnings receipt is both Tax Invoice and Receipt): ${tax.doc_types.join(", ") || "(none configured)"}.

Categories and their valid subcategories. Pick the category first, then a subcategory from that category's list (or leave subcategory empty if none fit):
${categoryLines}${rulesBlock}${lessonsBlock}

Conventions:${DEFAULT_PROMPT_TAIL}`;
}
