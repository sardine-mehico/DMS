import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import { TestEmailSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = TestEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  try {
    await sendEmail({
      to: parsed.data.to,
      subject: "DMS test email",
      text: "If you can read this, SMTP is working.",
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 },
    );
  }
}
