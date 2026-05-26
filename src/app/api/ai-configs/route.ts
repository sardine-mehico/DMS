import { NextResponse } from "next/server";
import { listConfigs, upsertConfig } from "@/lib/ai/configs";
import { AIConfigPatchSchema } from "@/lib/validation";

export async function GET() {
  const configs = await listConfigs();
  return NextResponse.json({
    configs: configs.map((c) => ({
      id: c.id,
      name: c.name,
      model: c.model,
      api_base_url: c.api_base_url,
      api_key_set: c.api_key_set,
      rpm: c.rpm,
      enabled: c.enabled,
      is_primary: c.is_primary,
      sort_order: c.sort_order,
    })),
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = AIConfigPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const row = await upsertConfig(parsed.data);
  return NextResponse.json({ id: row.id });
}
