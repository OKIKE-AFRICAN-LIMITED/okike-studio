import nodemailer from "nodemailer";
import { Resend } from "resend";
import type { ResendSendResult } from "./enquiry-handler";
import type { ValidatedEnquiry } from "./enquiry-server";

export const STUDIO_LOGO_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") &&
  !process.env.NEXT_PUBLIC_SITE_URL.includes("localhost")
    ? `${process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/navigation/okike-logo.png`
    : "https://studio.okikeenterprises.com/navigation/okike-logo.png";

export const STUDIO_EMAIL_LOGO_HTML = `<span style="display:inline-block;background-color:#ffffff;padding:8px 12px;border-radius:4px;"><img src="${STUDIO_LOGO_URL}" alt="OKIKE STUDIO" width="132" style="display:block;height:36px;width:auto;border:0;outline:none;text-decoration:none;background-color:#ffffff;" /></span>`;

export function isZohoConfigured(): boolean {
  const pass = process.env.ZOHO_APP_PASSWORD?.trim();
  const user = (process.env.ZOHO_SMTP_USER || process.env.ENQUIRY_FROM_EMAIL)?.trim();
  return Boolean(pass && user && !pass.includes("your-zoho-app-password"));
}

export function isResendConfigured(): boolean {
  const key = process.env.RESEND_API_KEY?.trim();
  return Boolean(key && !key.includes("your_api_key") && !key.includes("placeholder"));
}

export function getActiveMailerCredential(): string | undefined {
  if (isZohoConfigured()) return process.env.ZOHO_APP_PASSWORD?.trim();
  if (isResendConfigured()) return process.env.RESEND_API_KEY?.trim();
  return undefined;
}

export interface StudioEmailMessage {
  from?: string;
  to: string[];
  replyTo?: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendStudioEmail(
  message: StudioEmailMessage,
  options?: { idempotencyKey?: string }
): Promise<ResendSendResult> {
  const fromEmail =
    message.from ||
    process.env.ZOHO_SMTP_USER ||
    process.env.ENQUIRY_FROM_EMAIL ||
    "studio@okikeenterprises.com";

  // 1. Primary: Zoho SMTP
  if (isZohoConfigured()) {
    try {
      const host = process.env.ZOHO_SMTP_HOST || "smtp.zoho.com";
      const port = Number(process.env.ZOHO_SMTP_PORT || 465);
      const user = (process.env.ZOHO_SMTP_USER || process.env.ENQUIRY_FROM_EMAIL || fromEmail).trim();
      const pass = process.env.ZOHO_APP_PASSWORD!.trim();

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      const senderAddress = `OKIKE STUDIO <${user}>`;

      const info = await transporter.sendMail({
        from: senderAddress,
        to: message.to.join(", "),
        replyTo: message.replyTo,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });

      return { data: { id: info.messageId || `zoho-${Date.now()}` }, error: null };
    } catch (err) {
      console.error("Zoho SMTP send error:", err);
      return { data: null, error: err };
    }
  }

  // 2. Fallback: Resend API
  if (isResendConfigured()) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY!.trim());
      return await resend.emails.send(
        {
          from: fromEmail.includes("<") ? fromEmail : `OKIKE STUDIO <${fromEmail}>`,
          to: message.to,
          replyTo: message.replyTo,
          subject: message.subject,
          html: message.html,
          text: message.text,
        },
        options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined
      );
    } catch (err) {
      console.error("Resend send error:", err);
      return { data: null, error: err };
    }
  }

  return { data: null, error: new Error("No mail provider configured (set ZOHO_APP_PASSWORD or RESEND_API_KEY).") };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderClientReceiptEmail(enquiry: ValidatedEnquiry): {
  subject: string;
  html: string;
  text: string;
} {
  const name = enquiry.contact.name;
  const scopeLabel = enquiry.package
    ? `${enquiry.package.name} (${enquiry.package.price})`
    : enquiry.helpMeDecide
    ? "Help me decide (Discovery & Scoping)"
    : enquiry.services.join(" + ");

  const subject = `We received your project brief · OKIKE STUDIO`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e5e0; padding: 28px; color: #0e0e0e;">
      <div style="border-bottom: 1px solid #e5e5e0; padding-bottom: 16px; margin-bottom: 20px;">
        <div style="margin-bottom: 14px;">
          ${STUDIO_EMAIL_LOGO_HTML}
        </div>
        <h1 style="font-size: 22px; font-weight: 800; text-transform: uppercase; margin: 0 0 6px 0; color: #0e0e0e;">
          Thank you, ${escapeHtml(name)}.
        </h1>
        <p style="font-size: 14px; line-height: 1.6; color: #444444; margin: 0;">
          We have received your project scope and logged it for review by our design and engineering partners.
        </p>
      </div>

      <div style="background: #f5f5f0; border-left: 4px solid #0e0e0e; padding: 16px; margin-bottom: 20px; font-size: 13px; line-height: 1.6;">
        <p style="margin: 0 0 6px 0;"><strong>Scope:</strong> ${escapeHtml(scopeLabel)}</p>
        <p style="margin: 0 0 6px 0;"><strong>Goal:</strong> ${escapeHtml(enquiry.project.goal)}</p>
        ${enquiry.project.budget ? `<p style="margin: 0 0 6px 0;"><strong>Budget:</strong> ${escapeHtml(enquiry.project.budget)}</p>` : ""}
        ${enquiry.project.timing ? `<p style="margin: 0;"><strong>Target Timing:</strong> ${escapeHtml(enquiry.project.timing)}</p>` : ""}
      </div>

      <p style="font-size: 13px; line-height: 1.6; color: #333333; margin: 0 0 18px 0;">
        <strong>What happens next:</strong><br />
        We review every brief personally and will reply from <strong>studio@okikeenterprises.com</strong> within 1 business day with initial questions, a tailored sprint plan, or a link to book a quick discovery call.
      </p>

      <div style="border-top: 1px solid #e0e0dc; padding-top: 14px; font-size: 11px; color: #777777;">
        OKIKE STUDIO · Structure Before Scale · <a href="https://studio.okikeenterprises.com" style="color: #0e0e0e;">studio.okikeenterprises.com</a>
      </div>
    </div>
  `;

  const text = [
    `Thank you, ${name}.`,
    "",
    "We have received your project brief at OKIKE STUDIO and logged it for review.",
    "",
    `Scope: ${scopeLabel}`,
    `Goal: ${enquiry.project.goal}`,
    enquiry.project.budget ? `Budget: ${enquiry.project.budget}` : null,
    enquiry.project.timing ? `Target Timing: ${enquiry.project.timing}` : null,
    "",
    "We review every brief personally and will reply from studio@okikeenterprises.com within 1 business day.",
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}
