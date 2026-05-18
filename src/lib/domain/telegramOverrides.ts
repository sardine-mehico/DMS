import type { Taxonomy } from "../settings";

export type Overrides = {
  doc_type?: string[];
  owner?: string[];
  category?: string;
  subcategory?: string;
  tags?: string[];
  vendor_issuer?: string;
  notes?: string;
};

export type ParseResult = {
  overrides: Overrides;
  ignored: { key: string; value: string; reason: string }[];
};

const KEY_ALIASES: Record<string, string> = {
  user: "owner",
  users: "owner",
  owner: "owner",
  owners: "owner",
  category: "category",
  subcategory: "subcategory",
  tag: "tags",
  tags: "tags",
  type: "doc_type",
  types: "doc_type",
  doc_type: "doc_type",
  vendor: "vendor_issuer",
  issuer: "vendor_issuer",
  vendor_issuer: "vendor_issuer",
  note: "notes",
  notes: "notes",
};

function splitMulti(v: string): string[] {
  return v
    .split(/[\/;]/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

function caseInsensitiveFind(list: string[], v: string): string | null {
  const lv = v.trim().toLowerCase();
  return list.find((x) => x.toLowerCase() === lv) ?? null;
}

export function parseOverrides(caption: string | undefined | null, tax: Taxonomy): ParseResult {
  const overrides: Overrides = {};
  const ignored: ParseResult["ignored"] = [];
  if (!caption) return { overrides, ignored };

  const pairs = caption.split(",").map((s) => s.trim()).filter(Boolean);
  for (const pair of pairs) {
    const idx = pair.indexOf(":");
    if (idx === -1) {
      ignored.push({ key: "(no key)", value: pair, reason: "missing ':'" });
      continue;
    }
    const rawKey = pair.slice(0, idx).trim().toLowerCase();
    const rawValue = pair.slice(idx + 1).trim();
    const key = KEY_ALIASES[rawKey];
    if (!key) {
      ignored.push({ key: rawKey, value: rawValue, reason: "unknown key" });
      continue;
    }

    if (key === "owner") {
      const values = splitMulti(rawValue);
      const matched: string[] = [];
      for (const v of values) {
        const m = caseInsensitiveFind(tax.owners, v);
        if (m) matched.push(m);
        else ignored.push({ key: "owner", value: v, reason: "unknown owner" });
      }
      if (matched.length) overrides.owner = matched;
      continue;
    }

    if (key === "doc_type") {
      const values = splitMulti(rawValue);
      const matched: string[] = [];
      for (const v of values) {
        const m = caseInsensitiveFind(tax.doc_types, v);
        if (m) matched.push(m);
        else ignored.push({ key: "doc_type", value: v, reason: "unknown doc_type" });
      }
      if (matched.length) overrides.doc_type = matched;
      continue;
    }

    if (key === "category") {
      const m = caseInsensitiveFind(tax.category_names, rawValue);
      if (m) overrides.category = m;
      else ignored.push({ key: "category", value: rawValue, reason: "unknown category" });
      continue;
    }

    if (key === "subcategory") {
      // Validate against whichever category ends up active. If category is also being set,
      // use it; else fall back to "any subcategory of any category".
      const targetCat = overrides.category;
      const validList = targetCat
        ? (tax.categories[targetCat] ?? [])
        : Object.values(tax.categories).flat();
      const m = caseInsensitiveFind(validList, rawValue);
      if (m) overrides.subcategory = m;
      else ignored.push({ key: "subcategory", value: rawValue, reason: "unknown subcategory" });
      continue;
    }

    if (key === "tags") {
      const values = splitMulti(rawValue).map((s) => s.toLowerCase());
      if (values.length) overrides.tags = values;
      continue;
    }

    if (key === "vendor_issuer") {
      overrides.vendor_issuer = rawValue;
      continue;
    }

    if (key === "notes") {
      overrides.notes = rawValue;
      continue;
    }

    // Unhandled (shouldn't reach here)
    ignored.push({ key, value: rawValue, reason: "unsupported" });
  }

  return { overrides, ignored };
}

export function applyOverrides<T extends Record<string, unknown>>(
  extracted: T,
  overrides: Overrides,
): T {
  const out: Record<string, unknown> = { ...extracted };
  if (overrides.doc_type) out.doc_type = overrides.doc_type;
  if (overrides.owner) out.owner = overrides.owner;
  if (overrides.category) out.category = overrides.category;
  if (overrides.subcategory) out.subcategory = overrides.subcategory;
  if (overrides.tags) {
    const existing = Array.isArray(out.tags) ? (out.tags as string[]) : [];
    out.tags = Array.from(new Set([...existing, ...overrides.tags]));
  }
  if (overrides.vendor_issuer) out.vendor_issuer = overrides.vendor_issuer;
  if (overrides.notes) out.notes = overrides.notes;
  return out as T;
}
