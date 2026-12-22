import { Types } from "mongoose";
import { AssignedTenant, User } from "../models";
import { isId } from "../lib/http";
import { emailLayout, escapeHtml, sendMail } from "../lib/mail";

export type RecipientInfo = { _id: string; name: string; email: string };

const uniqueIds = (ids: unknown[]) => {
  const seen = new Map<string, Types.ObjectId>();
  for (const id of ids) {
    const s = id == null ? "" : String(id);
    if (isId(s) && !seen.has(s)) seen.set(s, new Types.ObjectId(s));
  }
  return [...seen.values()];
};

/**
 * Turns the ids the dashboard sends into tenant User ids that belong to this property.
 * The "select tenants" list returns stay (assignedtenants) ids; user ids are accepted too.
 * Ids that are not tenants of this property are ignored.
 */
export async function resolveRecipientUserIds(
  propertyId: Types.ObjectId,
  recipientType: "all" | "selected",
  recipientIds: string[]
): Promise<Types.ObjectId[]> {
  if (recipientType === "all") {
    const ids = await AssignedTenant.distinct("userId", { propertyId, isActive: true });
    return uniqueIds(ids);
  }
  const oids = uniqueIds(recipientIds);
  if (!oids.length) return [];
  const stays = await AssignedTenant.find(
    { propertyId, $or: [{ _id: { $in: oids } }, { userId: { $in: oids } }] },
    { userId: 1 }
  ).lean();
  return uniqueIds(stays.map((s) => s.userId));
}

/**
 * Looks up name/email for stored recipient ids. New announcements store tenant User ids;
 * the original backend stored stay (assignedtenants) ids, so both are resolved.
 */
export async function recipientDirectory(ids: unknown[]): Promise<Map<string, RecipientInfo>> {
  const out = new Map<string, RecipientInfo>();
  const oids = uniqueIds(ids);
  if (!oids.length) return out;

  const users = await User.find({ _id: { $in: oids } }, { name: 1, email: 1 }).lean();
  for (const u of users) out.set(String(u._id), { _id: String(u._id), name: u.name ?? "", email: u.email ?? "" });

  const missing = oids.filter((id) => !out.has(String(id)));
  if (missing.length) {
    const stays = await AssignedTenant.find({ _id: { $in: missing } }, { userId: 1 }).lean();
    const stayUsers = await User.find({ _id: { $in: stays.map((s) => s.userId) } }, { name: 1, email: 1 }).lean();
    const byUser = new Map(stayUsers.map((u) => [String(u._id), u]));
    for (const s of stays) {
      const u = byUser.get(String(s.userId));
      if (u) out.set(String(s._id), { _id: String(u._id), name: u.name ?? "", email: u.email ?? "" });
    }
  }
  return out;
}

export function recipientsFor(ids: unknown[], directory: Map<string, RecipientInfo>): RecipientInfo[] {
  return (ids ?? []).map(
    (id) => directory.get(String(id)) ?? { _id: String(id), name: "Former tenant", email: "" }
  );
}

type OutgoingMail = { to: string; subject: string; html: string };

const RESEND_BATCH_URL = "https://api.resend.com/emails/batch";
const BATCH_SIZE = 100; // Resend's batch limit
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends one email per recipient (so addresses are never exposed to each other).
 * With RESEND_API_KEY it uses Resend's batch endpoint (100 emails per request, which keeps a whole
 * property's announcement within the default 2 requests/second limit). Without a key it falls back
 * to sendMail, which prints each email to the server console.
 */
export async function sendBulkMail(messages: OutgoingMail[]) {
  let sent = 0;
  let failed = 0;
  const key = process.env.RESEND_API_KEY;

  if (!key) {
    for (const m of messages) {
      try {
        await sendMail(m);
        sent++;
      } catch (err) {
        failed++;
        console.error("[announcements] email failed", err);
      }
    }
    return { sent, failed };
  }

  const from = process.env.MAIL_FROM || "Kirayedar <onboarding@resend.dev>";
  for (let i = 0; i < messages.length; i += BATCH_SIZE) {
    const chunk = messages.slice(i, i + BATCH_SIZE);
    try {
      const res = await fetch(RESEND_BATCH_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(chunk.map((m) => ({ from, to: [m.to], subject: m.subject, html: m.html }))),
      });
      if (!res.ok) throw new Error(`Resend batch failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
      sent += chunk.length;
    } catch (err) {
      failed += chunk.length;
      console.error("[announcements] email batch failed", err);
    }
    if (i + BATCH_SIZE < messages.length) await sleep(600);
  }
  return { sent, failed };
}

/** Builds and sends the announcement email to every recipient that has an email address. */
export async function emailAnnouncement(opts: {
  recipients: { name?: string | null; email?: string | null }[];
  title: string;
  message: string;
  propertyName: string;
}) {
  const withEmail = opts.recipients.filter((r) => r.email && r.email.includes("@"));
  const subject = `${opts.title} | ${opts.propertyName}`.replace(/[\r\n]+/g, " ").slice(0, 200);
  const messages = withEmail.map((r) => ({
    to: r.email!,
    subject,
    html: emailLayout(
      escapeHtml(opts.title),
      `<p>Hi ${escapeHtml(r.name || "there")},</p>` +
        `<div style="white-space:pre-wrap">${escapeHtml(opts.message)}</div>` +
        `<p style="margin-top:16px">${escapeHtml(opts.propertyName)}</p>`
    ),
  }));
  const { sent, failed } = await sendBulkMail(messages);
  return { sent, failed, noEmail: opts.recipients.length - withEmail.length };
}
