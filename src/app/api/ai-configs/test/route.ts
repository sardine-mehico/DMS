import { NextResponse } from "next/server";
import { z } from "zod";
import { listConfigs } from "@/lib/ai/configs";
import { testConnection } from "@/lib/ai/extract";

const TestBody = z.object({
  id: z.number().int().positive().optional(),
  api_base_url: z.string().url(),
  model: z.string().min(1),
  api_key: z.string().optional(),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = TestBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // If the form didn't include a fresh key (user left password field empty
  // for an existing config), fall back to the stored key.
  let key = parsed.data.api_key ?? null;
  if (!key && parsed.data.id) {
    const all = await listConfigs();
    key = all.find((c) => c.id === parsed.data.id)?.api_key ?? null;
  }
  if (!key) {
    return NextResponse.json({ ok: false, error: "No API key" }, { status: 400 });
  }

  const result = await testConnection(parsed.data.api_base_url, key, parsed.data.model);
  return NextResponse.json(result);
}
