import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { documents } from "@/lib/db/schema";
import { DocumentPatchSchema } from "@/lib/validation";

async function parseId(params: Promise<{ id: string }>) {
  const { id } = await params;
  return parseInt(id, 10);
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = await parseId(params);
  const [d] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!d) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ document: d });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = await parseId(params);
  const body = await req.json();
  const parsed = DocumentPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const patch: Record<string, unknown> = { ...parsed.data, edited_at: new Date() };
  if (patch.amount !== undefined && patch.amount !== null && patch.amount !== "") {
    patch.amount = String(patch.amount);
  }
  if (patch.document_date === "") patch.document_date = null;
  if (patch.expiry_date === "") patch.expiry_date = null;
  const [updated] = await db
    .update(documents)
    .set(patch)
    .where(eq(documents.id, id))
    .returning();
  if (!updated)
    return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ document: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = await parseId(params);
  const deleted = await db.delete(documents).where(eq(documents.id, id)).returning();
  if (deleted.length === 0)
    return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
