import nodemailer, { type Transporter } from "nodemailer";
import { getSettings } from "./settings";
import { logger } from "./logger";

let _transporter: Transporter | null = null;
let _cacheKey: string | null = null;

async function getTransporter() {
  const s = await getSettings();
  const key = `${s.smtp_host}|${s.smtp_port}|${s.smtp_user}|${s.smtp_password ?? ""}|${s.smtp_secure}`;
  if (_transporter && _cacheKey === key) return { transporter: _transporter, settings: s };

  if (!s.smtp_host) throw new Error("SMTP not configured");
  _transporter = nodemailer.createTransport({
    host: s.smtp_host,
    port: s.smtp_port ?? 465,
    secure: s.smtp_secure ?? true,
    auth:
      s.smtp_user && s.smtp_password
        ? { user: s.smtp_user, pass: s.smtp_password }
        : undefined,
  });
  _cacheKey = key;
  return { transporter: _transporter, settings: s };
}

export interface SendEmailArgs {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
}

export async function sendEmail({
  to,
  subject,
  text,
  html,
  replyTo,
}: SendEmailArgs) {
  const { transporter, settings: s } = await getTransporter();
  const from = s.smtp_from_name
    ? `"${s.smtp_from_name}" <${s.smtp_from_email}>`
    : (s.smtp_from_email ?? "noreply@localhost");

  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
    replyTo: replyTo ?? s.smtp_reply_to ?? undefined,
  });
  const recipientCount = Array.isArray(to) ? to.length : 1;
  logger.info(
    { messageId: info.messageId, recipientCount, subject },
    "Email sent",
  );
  return info;
}
