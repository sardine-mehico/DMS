import { NextResponse } from "next/server";
import { getSettings } from "@/lib/settings";
import { uploadFile } from "@/lib/drive";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const settings = await getSettings();
  if (!settings.drive_inbox_folder_id) {
    return NextResponse.json(
      { error: "Drive Inbox folder not configured. Set it in Settings → Pipeline." },
      { status: 400 },
    );
  }
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    return NextResponse.json(
      {
        error:
          "GOOGLE_SERVICE_ACCOUNT_JSON env var is not set on the worker/web container.",
      },
      { status: 400 },
    );
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json(
      { error: "Expected multipart/form-data with a 'file' field." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Missing or invalid 'file' field." },
      { status: 400 },
    );
  }

  const ab = await file.arrayBuffer();
  const buf = Buffer.from(new Uint8Array(ab));
  const name = file.name || `upload-${Date.now()}`;
  const mime = file.type || "application/octet-stream";

  try {
    const result = await uploadFile(
      buf,
      name,
      mime,
      settings.drive_inbox_folder_id,
    );
    logger.info(
      { name, mime, size: buf.length, driveId: result.id },
      "Web upload → Drive Inbox",
    );
    return NextResponse.json({
      ok: true,
      driveFileId: result.id,
      name: result.name,
    });
  } catch (err) {
    logger.error(
      { err: (err as Error).message },
      "Web upload to Drive failed",
    );
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 },
    );
  }
}
