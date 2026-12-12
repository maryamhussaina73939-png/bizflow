import nodemailer from "nodemailer";
import { env } from "../env";

/** True when SMTP settings are present. Otherwise links are printed to the server console (dev). */
export const mailConfigured = !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
const transporter = mailConfigured
  ? nodemailer.createTransport({ host: env.SMTP_HOST, port: Number(env.SMTP_PORT), secure: Number(env.SMTP_PORT) === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } })
  : null;

const layout = (heading: string, body: string, button: string, link: string) => `
<div style="font-family:Inter,Segoe UI,Arial,sans-serif;background:#f8fafc;padding:32px">
  <div style="max-width:480px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px">
    <div style="font-size:20px;font-weight:700;color:#4f46e5;margin-bottom:20px">BizFlow</div>
    <h1 style="font-size:20px;margin:0 0 12px;color:#0f172a">${heading}</h1>
    <p style="color:#475569;line-height:1.6;margin:0 0 24px">${body}</p>
    <a href="${link}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:600">${button}</a>
    <p style="color:#94a3b8;font-size:12px;margin:24px 0 0;line-height:1.5">If the button doesn't work, paste this link into your browser:<br>${link}</p>
  </div>
</div>`;

async function send(to: string, subject: string, html: string, consoleLine: string) {
  if (!transporter) { console.log(`[mail] ${consoleLine}`); return false; }
  try {
    await transporter.sendMail({ from: env.MAIL_FROM ?? `BizFlow <${env.SMTP_USER}>`, to, subject, html });
    return true;
  } catch (e) { console.error("[mail] send failed:", (e as Error).message); console.log(`[mail] ${consoleLine}`); return false; }
}

export function sendVerificationEmail(email: string, token: string) {
  const link = `${env.CLIENT_URL}/verify?token=${token}`;
  return send(email, "Verify your BizFlow account", layout("Confirm your email", "Welcome to BizFlow! Confirm your email address to activate your account. This link is valid for 24 hours.", "Verify my email", link), `Verify ${email}: ${link}`);
}

export function sendPasswordResetEmail(email: string, token: string) {
  const link = `${env.CLIENT_URL}/reset-password?token=${token}`;
  return send(email, "Reset your BizFlow password", layout("Reset your password", "We received a request to reset your password. This link is valid for 1 hour. If you didn't ask for this, you can safely ignore this email.", "Choose a new password", link), `Reset password for ${email}: ${link}`);
}
