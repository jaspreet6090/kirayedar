/**
 * Email via Resend's HTTP API (no SDK needed). Without RESEND_API_KEY, emails are printed to
 * the server console instead, so local development works without an account.
 */
export type MailAttachment = { filename: string; content: Uint8Array | Buffer; contentType?: string };

export async function sendMail(opts: {
  to: string | string[];
  subject: string;
  html: string;
  attachments?: MailAttachment[];
}) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM || "Kirayedar <onboarding@resend.dev>";
  const to = Array.isArray(opts.to) ? opts.to : [opts.to];

  if (!key) {
    console.info(
      `[mail:dev] to=${to.join(",")} subject="${opts.subject}" attachments=${opts.attachments?.length ?? 0}\n` +
        opts.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500)
    );
    return { id: "dev" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to,
      subject: opts.subject,
      html: opts.html,
      attachments: opts.attachments?.map((a) => ({
        filename: a.filename,
        content: Buffer.from(a.content).toString("base64"),
        content_type: a.contentType,
      })),
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Email failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return (await res.json()) as { id: string };
}

/** Minimal branded wrapper so every email looks consistent. */
export function emailLayout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif">
  <div style="max-width:560px;margin:24px auto;background:#fff;border-radius:8px;padding:24px">
    <h2 style="margin:0 0 16px;color:#111">${title}</h2>
    <div style="color:#333;font-size:14px;line-height:1.6">${body}</div>
    <p style="margin-top:24px;color:#888;font-size:12px">Sent by Kirayedar</p>
  </div></body></html>`;
}

export const escapeHtml = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
