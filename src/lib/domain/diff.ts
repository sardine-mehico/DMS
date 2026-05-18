type AnyRecord = Record<string, unknown>;

const FIELDS = [
  "doc_name",
  "doc_type",
  "owner",
  "category",
  "subcategory",
  "vendor_issuer",
  "doc_number",
  "amount",
  "tags",
  "document_date",
  "expiry_date",
] as const;

function normalise(v: unknown): unknown {
  if (v === undefined || v === null || v === "") return null;
  if (Array.isArray(v)) {
    const arr = (v as unknown[])
      .map((x) => (typeof x === "string" ? x.trim().toLowerCase() : x))
      .filter((x) => x !== "" && x !== null && x !== undefined);
    return [...arr].sort();
  }
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return v;
  return v;
}

function equal(a: unknown, b: unknown): boolean {
  const na = normalise(a);
  const nb = normalise(b);
  if (na === null && nb === null) return true;
  if (Array.isArray(na) && Array.isArray(nb)) {
    if (na.length !== nb.length) return false;
    for (let i = 0; i < na.length; i++) {
      if (na[i] !== nb[i]) return false;
    }
    return true;
  }
  return na === nb;
}

export function diffExtraction(
  ai: AnyRecord,
  user: AnyRecord,
): { fields_changed: string[] } {
  const fields_changed: string[] = [];
  for (const f of FIELDS) {
    if (!equal(ai[f], user[f])) fields_changed.push(f);
  }
  return { fields_changed };
}
