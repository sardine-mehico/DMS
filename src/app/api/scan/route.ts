import { NextResponse } from "next/server";

export async function POST() {
  try {
    const { scanInbox } = await import("@/worker/jobs/scanInbox");
    const result = await scanInbox();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 500 },
    );
  }
}
