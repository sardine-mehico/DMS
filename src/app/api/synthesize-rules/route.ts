import { NextResponse } from "next/server";

export async function POST() {
  try {
    const { synthesizeRules } = await import("@/worker/jobs/synthesizeRules");
    const result = await synthesizeRules();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 500 },
    );
  }
}
