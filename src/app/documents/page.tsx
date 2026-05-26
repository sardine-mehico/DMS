import {
  and,
  arrayOverlaps,
  asc,
  desc,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { AppShell } from "@/components/AppShell";
import { ListView } from "@/components/ListView/ListView";
import { getTaxonomy } from "@/lib/settings";
import {
  PAGE_SIZE,
  buildListSearch,
  parseListFilters,
  type ListFilters,
} from "@/lib/domain/listFilters";

export const dynamic = "force-dynamic";

function buildWhere(f: ListFilters): SQL | undefined {
  const parts: SQL[] = [];

  if (f.inbox) parts.push(isNull(documents.reviewed_at));

  if (f.q) {
    const pat = `%${f.q}%`;
    const orCond = or(
      ilike(documents.doc_name, pat),
      ilike(documents.vendor_issuer, pat),
      ilike(documents.new_filename, pat),
      ilike(documents.extracted_text, pat),
      sql`EXISTS (SELECT 1 FROM unnest(${documents.tags}) AS t WHERE t ILIKE ${pat})`,
    );
    if (orCond) parts.push(orCond);
  }

  // text[] columns: arrayOverlaps emits each value as its own parameter inside
  // ARRAY[$1,$2,...]::text[] — avoids postgres-js unwrapping a 1-element JS
  // array into a scalar (which the original `::text[]` cast tripped over).
  if (f.type.length) parts.push(arrayOverlaps(documents.doc_type, f.type));
  if (f.owner.length) parts.push(arrayOverlaps(documents.owner, f.owner));
  // category is a scalar text column with a multi-select filter -> IN (...).
  if (f.cat.length) parts.push(inArray(documents.category, f.cat));

  if (f.status === "none") {
    parts.push(isNull(documents.expiry_date));
  } else if (f.status === "expired") {
    parts.push(sql`${documents.expiry_date} < CURRENT_DATE`);
  } else if (f.status === "expiring") {
    parts.push(
      and(
        gte(documents.expiry_date, sql`CURRENT_DATE`),
        lte(documents.expiry_date, sql`CURRENT_DATE + INTERVAL '60 days'`),
      ) as SQL,
    );
  } else if (f.status === "current") {
    parts.push(sql`${documents.expiry_date} > CURRENT_DATE + INTERVAL '60 days'`);
  }

  return parts.length > 0 ? and(...parts) : undefined;
}

function buildOrderBy(f: ListFilters): SQL[] {
  // doc_type and owner are text[] columns; sort by the first element so the
  // visible left-most value drives the order.
  const col =
    f.sort === "doc_type"
      ? sql`COALESCE(${documents.doc_type}[1], '')`
      : f.sort === "owner"
        ? sql`COALESCE(${documents.owner}[1], '')`
        : f.sort === "doc_name"
          ? documents.doc_name
          : f.sort === "category"
            ? documents.category
            : f.sort === "expiry_date"
              ? documents.expiry_date
              : f.sort === "confidence"
                ? documents.confidence
                : documents.document_date;
  const primary = f.dir === "asc" ? asc(col) : desc(col);
  return [primary, desc(documents.id)];
}

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const filters = parseListFilters(sp);
  const where = buildWhere(filters);
  const orderBy = buildOrderBy(filters);

  // Run the count and the page slice in parallel.
  const countQ = db
    .select({ n: sql<number>`count(*)::int` })
    .from(documents)
    .where(where);
  const rowsQ = db
    .select()
    .from(documents)
    .where(where)
    .orderBy(...orderBy)
    .limit(PAGE_SIZE)
    .offset((filters.page - 1) * PAGE_SIZE);

  const [countResult, rows] = await Promise.all([countQ, rowsQ]);
  const total = countResult[0]?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (filters.page > totalPages) {
    // User bookmarked a page that no longer exists (e.g. records were deleted).
    redirect(`/documents${buildListSearch(filters, { page: totalPages })}`);
  }

  // Stats for the top bar (independent of current filter).
  const statsRow = await db
    .select({
      total: sql<number>`count(*)::int`,
      expiring: sql<number>`count(*) FILTER (WHERE expiry_date >= CURRENT_DATE AND expiry_date <= CURRENT_DATE + INTERVAL '60 days')::int`,
      expired: sql<number>`count(*) FILTER (WHERE expiry_date < CURRENT_DATE)::int`,
      inbox: sql<number>`count(*) FILTER (WHERE reviewed_at IS NULL)::int`,
    })
    .from(documents);
  const stats = {
    total: statsRow[0].total,
    expiring: statsRow[0].expiring,
    expired: statsRow[0].expired,
    inbox: statsRow[0].inbox,
  };

  const tax = await getTaxonomy();

  const rangeStart = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(filters.page * PAGE_SIZE, total);

  return (
    <AppShell stats={stats}>
      <ListView
        docs={rows}
        filters={filters}
        total={total}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        totalPages={totalPages}
        pageSize={PAGE_SIZE}
        docTypes={tax.doc_types}
        owners={tax.owners}
        categoryNames={tax.category_names}
      />
    </AppShell>
  );
}
