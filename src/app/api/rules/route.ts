import { NextResponse, type NextRequest } from "next/server";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { extractionRules } from "@/lib/db/schema";

const ALLOWED_STATUS = ["active", "pending", "rejected"] as const;

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status");
  const where =
    status && (ALLOWED_STATUS as readonly string[]).includes(status)
      ? eq(extractionRules.status, status)
      : undefined;

  const rows = await db
    .select()
    .from(extractionRules)
    .where(where)
    .orderBy(desc(extractionRules.created_at));
  return NextResponse.json(rows);
}

const CreateSchema = z.object({
  prose: z.string().min(2).max(1000),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const [row] = await db
    .insert(extractionRules)
    .values({ prose: parsed.data.prose, status: "active", source: "user" })
    .returning();
  return NextResponse.json(row, { status: 201 });
}

const PatchSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(ALLOWED_STATUS),
});

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const [row] = await db
    .update(extractionRules)
    .set({ status: parsed.data.status, updated_at: new Date() })
    .where(eq(extractionRules.id, parsed.data.id))
    .returning();
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(row);
}

export async function DELETE(req: NextRequest) {
  const id = parseInt(req.nextUrl.searchParams.get("id") ?? "", 10);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  await db.delete(extractionRules).where(eq(extractionRules.id, id));
  return NextResponse.json({ ok: true });
}
