import { and, desc, gte, ilike, lte, or, sql, SQL } from "drizzle-orm";
import OpenAI from "openai";
import { db } from "./db/client";
import { documents, type Document } from "./db/schema";
import { listEnabledChain } from "./ai/configs";
import { getTaxonomy } from "./settings";
import { fmtDateShort } from "./domain/helpers";
import { logger } from "./logger";

const SEARCH_TOOL: OpenAI.Chat.Completions.ChatCompletionTool = {
  type: "function",
  function: {
    name: "search_documents",
    description:
      "Search the user's document repository. Returns the most recent matching documents.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Free-text keyword(s) to match against doc_name, vendor_issuer, notes, or extracted_text.",
        },
        category: { type: "string" },
        subcategory: { type: "string" },
        owner: { type: "array", items: { type: "string" } },
        doc_type: { type: "array", items: { type: "string" } },
        date_from: { type: "string", description: "ISO yyyy-mm-dd lower bound on document_date." },
        date_to: { type: "string", description: "ISO yyyy-mm-dd upper bound on document_date." },
        limit: { type: "integer", description: "1-20, default 5" },
      },
    },
  },
};

type SearchArgs = {
  query?: string;
  category?: string;
  subcategory?: string;
  owner?: string[];
  doc_type?: string[];
  date_from?: string;
  date_to?: string;
  limit?: number;
};

async function runSearch(args: SearchArgs): Promise<Document[]> {
  const conditions: SQL[] = [];
  if (args.query && args.query.trim()) {
    const pat = `%${args.query.trim()}%`;
    const orCond = or(
      ilike(documents.doc_name, pat),
      ilike(documents.vendor_issuer, pat),
      ilike(documents.notes, pat),
      ilike(documents.extracted_text, pat),
    );
    if (orCond) conditions.push(orCond);
  }
  if (args.category) conditions.push(ilike(documents.category, args.category));
  if (args.subcategory) conditions.push(ilike(documents.subcategory, args.subcategory));
  if (args.owner && args.owner.length)
    conditions.push(sql`${documents.owner} && ${args.owner}::text[]`);
  if (args.doc_type && args.doc_type.length)
    conditions.push(sql`${documents.doc_type} && ${args.doc_type}::text[]`);
  if (args.date_from) conditions.push(gte(documents.document_date, args.date_from));
  if (args.date_to) conditions.push(lte(documents.document_date, args.date_to));

  const limit = Math.max(1, Math.min(args.limit ?? 5, 20));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  return db
    .select()
    .from(documents)
    .where(where)
    .orderBy(desc(documents.document_date))
    .limit(limit);
}

function formatReply(question: string, matches: Document[]): string {
  if (matches.length === 0) return `No matches for "${question}".`;
  const top = matches[0];
  const header =
    matches.length === 1 ? `Found 1 match:` : `Found ${matches.length} matches, top result:`;
  const lines = [
    header,
    "",
    `• ${top.doc_name}`,
    `  ${top.category ?? "—"}${top.subcategory ? ` / ${top.subcategory}` : ""}`,
    `  ${fmtDateShort(top.document_date)}`,
    `  ${top.drive_link}`,
  ];
  if (matches.length > 1) {
    lines.push("", `Other matches:`);
    for (const m of matches.slice(1)) {
      lines.push(`• ${m.doc_name} (${fmtDateShort(m.document_date)})`);
    }
  }
  return lines.join("\n");
}

export async function answerQuestion(
  question: string,
): Promise<{ text: string; matches: Document[] }> {
  const chain = await listEnabledChain();
  const primary = chain[0];
  if (!primary) throw new Error("No enabled AI config with API key — set one up in Settings → AI Setup");

  const tax = await getTaxonomy();
  const client = new OpenAI({ baseURL: primary.api_base_url, apiKey: primary.api_key! });

  const prompt = `You are helping search a personal document repository. Use the search_documents function to find documents matching the user's question. Map free phrasing to the function arguments. Use category/subcategory/owner/doc_type filters when the question mentions them; otherwise pass the keywords as "query".

Available categories: ${tax.category_names.join(", ")}.
Available owners: ${tax.owners.join(", ")}.
Available doc types: ${tax.doc_types.join(", ")}.

User question: ${question}`;

  const response = await client.chat.completions.create({
    model: primary.model,
    messages: [{ role: "user", content: prompt }],
    tools: [SEARCH_TOOL],
    tool_choice: { type: "function", function: { name: "search_documents" } },
  });

  const call = response.choices[0]?.message?.tool_calls?.[0];
  if (!call || call.function.name !== "search_documents") {
    logger.warn({ question, provider: primary.name }, "Provider did not call search_documents");
    return { text: `I couldn't translate that into a search.`, matches: [] };
  }
  let args: SearchArgs = {};
  try {
    args = JSON.parse(call.function.arguments) as SearchArgs;
  } catch {
    return { text: `I couldn't parse the search arguments.`, matches: [] };
  }
  const matches = await runSearch(args);
  return { text: formatReply(question, matches), matches };
}

export { runSearch as __runSearch };
