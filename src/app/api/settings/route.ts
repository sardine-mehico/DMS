import { NextResponse } from "next/server";
import { getSettings, saveSettings } from "@/lib/settings";
import { SettingsPatchSchema } from "@/lib/validation";

export async function GET() {
  const s = await getSettings();
  return NextResponse.json({
    settings: {
      smtp_host: s.smtp_host,
      smtp_port: s.smtp_port,
      smtp_secure: s.smtp_secure,
      smtp_user: s.smtp_user,
      smtp_password_set: Boolean(s.smtp_password),
      smtp_from_email: s.smtp_from_email,
      smtp_from_name: s.smtp_from_name,
      smtp_reply_to: s.smtp_reply_to,
      rule_min_cluster_size: s.rule_min_cluster_size,
      default_reminder_days: s.default_reminder_days,
      owner_emails: s.owner_emails,
      expiring_window_days: s.expiring_window_days,
      timezone: s.timezone,
      drive_inbox_folder_id: s.drive_inbox_folder_id,
      drive_processed_folder_id: s.drive_processed_folder_id,
      scan_cron: s.scan_cron,
    },
  });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const parsed = SettingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  await saveSettings(parsed.data);
  return NextResponse.json({ ok: true });
}
