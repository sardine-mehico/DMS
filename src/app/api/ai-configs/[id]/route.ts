import { NextResponse } from "next/server";
import {
  deleteConfig,
  moveConfig,
  setEnabled,
  setPrimary,
  upsertConfig,
} from "@/lib/ai/configs";
import { AIConfigPatchSchema } from "@/lib/validation";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isFinite(numId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  const body = await req.json();

  if (body.action === "set_primary") {
    await setPrimary(numId);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "move_up" || body.action === "move_down") {
    await moveConfig(numId, body.action === "move_up" ? "up" : "down");
    return NextResponse.json({ ok: true });
  }
  if (body.action === "set_enabled") {
    await setEnabled(numId, Boolean(body.enabled));
    return NextResponse.json({ ok: true });
  }

  const parsed = AIConfigPatchSchema.safeParse({ ...body, id: numId });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  await upsertConfig(parsed.data);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: Request, { params }: Params) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isFinite(numId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  await deleteConfig(numId);
  return NextResponse.json({ ok: true });
}
