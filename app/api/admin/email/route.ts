import { NextResponse } from "next/server";
import { requireStudioAdmin } from "@/lib/admin-auth";
import { sendStudioEmail, STUDIO_EMAIL_LOGO_HTML } from "@/lib/mailer";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function POST(request: Request) {
  try {
    // 1. Verify Admin Session
    const auth = await requireStudioAdmin();
    if (!auth.ok) return auth.response;

    // 2. Parse & Validate Body
    const body = await request.json().catch(() => null);
    const to = typeof body?.to === "string" ? body.to.trim() : "";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const clientName = typeof body?.clientName === "string" ? body.clientName.trim() : "";

    if (!/^\S+@\S+\.\S+$/.test(to)) {
      return NextResponse.json({ ok: false, error: "Valid recipient email is required." }, { status: 400 });
    }
    if (subject.length < 2 || subject.length > 200) {
      return NextResponse.json({ ok: false, error: "Subject must be between 2 and 200 characters." }, { status: 400 });
    }
    if (message.length < 3 || message.length > 10_000) {
      return NextResponse.json({ ok: false, error: "Message body is required." }, { status: 400 });
    }

    const replyTo = process.env.ENQUIRY_TO_EMAIL || "studio@okikeenterprises.com";

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e5e0; padding: 28px; color: #0e0e0e;">
        <div style="border-bottom: 1px solid #e5e5e0; padding-bottom: 16px; margin-bottom: 20px;">
          ${STUDIO_EMAIL_LOGO_HTML}
          ${clientName ? `<p style="font-size: 13px; color: #555555; margin: 16px 0 0 0;">Hello <strong>${escapeHtml(clientName)}</strong>,</p>` : ""}
        </div>

        <div style="font-size: 14px; line-height: 1.7; color: #141414; white-space: pre-wrap; margin-bottom: 24px;">
          ${escapeHtml(message)}
        </div>

        <div style="border-top: 1px solid #e0e0dc; padding-top: 14px; font-size: 11px; color: #777777;">
          Sent by <strong>OKIKE STUDIO</strong> · Reply directly to <a href="mailto:${escapeHtml(replyTo)}" style="color: #0e0e0e;">${escapeHtml(replyTo)}</a> · <a href="https://studio.okikeenterprises.com/portal" style="color: #0e0e0e;">Open Client Portal</a>
        </div>
      </div>
    `;

    const result = await sendStudioEmail({
      to: [to],
      replyTo,
      subject,
      html,
      text: clientName ? `Hello ${clientName},\n\n${message}\n\n— OKIKE STUDIO (${replyTo})` : `${message}\n\n— OKIKE STUDIO (${replyTo})`,
    });

    if (result.error || !result.data?.id) {
      const errMsg =
        result.error instanceof Error ? result.error.message : "Failed to send email via studio mail server.";
      return NextResponse.json({ ok: false, error: errMsg }, { status: 502 });
    }

    return NextResponse.json({ ok: true, id: result.data.id });
  } catch (err) {
    console.error("Admin email send error:", err);
    return NextResponse.json({ ok: false, error: "Unexpected error sending email." }, { status: 500 });
  }
}
