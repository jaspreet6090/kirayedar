import type { Types } from "mongoose";
import { Property, User, type UserDoc } from "../models";
import { emailLayout, escapeHtml, sendMail } from "../lib/mail";
import { serializeUser } from "../lib/serialize";

type StoredPermission = NonNullable<UserDoc["propertyPermissions"]>[number];

/** Fields of a warden that are safe to load (never the password hash). */
export const WARDEN_FIELDS = {
  password: 0,
  verifications: 0,
  verificationDocuments: 0,
  guardianDetails: 0,
} as const;

/** Query for wardens assigned to any of these properties (either list counts as assigned). */
export function wardensOf(propertyIds: Types.ObjectId[]) {
  return {
    role: "warden" as const,
    $or: [{ propertyIds: { $in: propertyIds } }, { "propertyPermissions.propertyId": { $in: propertyIds } }],
  };
}

export function isAssigned(warden: Pick<UserDoc, "propertyIds" | "propertyPermissions">, propertyId: Types.ObjectId) {
  const pid = String(propertyId);
  return (
    (warden.propertyIds ?? []).some((id) => String(id) === pid) ||
    (warden.propertyPermissions ?? []).some((p) => String(p.propertyId) === pid)
  );
}

/**
 * Serializes a warden for an owner. A warden can work for several owners, so only the properties
 * the requesting owner can see are included (other owners' property ids are not leaked).
 */
export function serializeWarden(warden: UserDoc, visible: Types.ObjectId[]) {
  const allowed = new Set(visible.map(String));
  const propertyIds = (warden.propertyIds ?? []).filter((id) => allowed.has(String(id)));
  const propertyPermissions = (warden.propertyPermissions ?? []).filter((p: StoredPermission) =>
    allowed.has(String(p.propertyId))
  );
  return serializeUser({ ...warden, propertyIds, propertyPermissions } as UserDoc);
}

export const avatarUrl = (name: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0D8ABC&color=fff`;

/** Tells a warden they were given access to a property. Never throws. No password is sent. */
export async function sendWardenWelcome(opts: {
  to: string;
  name: string;
  propertyId: Types.ObjectId;
  hasPassword: boolean;
}) {
  try {
    const property = await Property.findById(opts.propertyId, { name: 1 }).lean();
    const site = process.env.NEXT_PUBLIC_HOSTED_URL;
    const signIn = site ? ` at <a href="${escapeHtml(site)}">${escapeHtml(site)}</a>` : "";
    const how = opts.hasPassword
      ? "Sign in with this email address and the password your property owner set for you."
      : "Use “Forgot password” on the sign-in page to set your password.";
    await sendMail({
      to: opts.to,
      subject: `You now have access to ${property?.name ?? "a property"} on Kirayedar`,
      html: emailLayout(
        "Welcome to Kirayedar",
        `<p>Hi ${escapeHtml(opts.name)},</p><p>You have been added as a warden for <b>${escapeHtml(
          property?.name ?? "a property"
        )}</b>${signIn}.</p><p>${how}</p>`
      ),
    });
  } catch (err) {
    console.error("[wardens] welcome email failed", err);
  }
}

/** Reloads a warden without secrets. */
export const loadWarden = (id: Types.ObjectId) =>
  User.findOne({ _id: id, role: "warden" }, WARDEN_FIELDS).lean<UserDoc>();
