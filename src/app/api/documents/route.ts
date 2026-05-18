import { NextResponse } from "next/server";
import { desc, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { statusOf } from "@/lib/domain/helpers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const types = url.searchParams.getAll("type");
  const owners = url.searchParams.getAll("owner");
  const cats = url.searchParams.getAll("category");
  const status = url.searchParams.get("status") ?? "";

  let rows = await db.select().from(documents).orderBy(desc(documents.document_date));

  if (q) {
    const lc = q.toLowerCase();
    rows = rows.filter((d) =>
      [
        d.doc_name,
        d.new_filename,
        d.vendor_issuer ?? "",
        ...(d.tags ?? []),
        d.extracted_text ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(lc),
    );
  }
  if (types.length)
    rows = rows.filter((d) => d.doc_type.some((t) => types.includes(t)));
  if (owners.length)
    rows = rows.filter((d) => d.owner.some((o) => owners.includes(o)));
  if (cats.length)
    rows = rows.filter((d) => d.category && cats.includes(d.category));
  if (status)
    rows = rows.filter((d) => statusOf(d) === status);

  return NextResponse.json({ documents: rows, count: rows.length });
}

export async function POST(req: Request) {
  const body = await req.json();
  const { drive_file_id, doc_name, ...rest } = body;
  if (!drive_file_id || !doc_name)
    return NextResponse.json(
      { error: "drive_file_id and doc_name required" },
      { status: 400 },
    );

  const drive_link =
    body.drive_link ?? `https://drive.google.com/file/d/${drive_file_id}/view`;

  const [created] = await db
    .insert(documents)
    .values({
      drive_file_id,
      drive_link,
      original_filename: body.original_filename ?? doc_name,
      new_filename: body.new_filename ?? doc_name,
      doc_name,
      ...rest,
    })
    .returning();

  return NextResponse.json({ document: created });
}
