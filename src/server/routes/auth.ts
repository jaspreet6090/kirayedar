import { Hono } from "hono";
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Otp, User, type UserDoc } from "../models";
import { accessiblePropertyIds, endSession, startSession, type AppEnv } from "../lib/auth";
import { badRequest, conflict, ok, unauthorized, readJson } from "../lib/http";
import { emailLayout, sendMail } from "../lib/mail";
import { serializeUser } from "../lib/serialize";

const r = new Hono<AppEnv>();

const OTP_TTL_MS = 10 * 60 * 1000;
const email = z.string().trim().toLowerCase().email("Enter a valid email");
const password = z.string().min(8, "Password must be at least 8 characters");
const otpCode = z.string().regex(/^\d{6}$/, "OTP must be 6 digits");

async function issueOtp(to: string, purpose: "signup" | "reset") {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await Otp.deleteMany({ email: to, purpose });
  await Otp.create({ email: to, otp: code, purpose, expiresAt: new Date(Date.now() + OTP_TTL_MS) });
  const heading = purpose === "signup" ? "Verify your email" : "Reset your password";
  await sendMail({
    to,
    subject: `${code} is your Kirayedar code`,
    html: emailLayout(
      heading,
      `<p>Your one-time code is:</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p><p>It expires in 10 minutes. If you did not request this, you can ignore this email.</p>`
    ),
  });
}

async function consumeOtp(to: string, code: string, purpose: "signup" | "reset") {
  // Older records (from the original backend) have no purpose field; accept those too.
  const record = await Otp.findOne({
    email: to,
    otp: code,
    expiresAt: { $gt: new Date() },
    $or: [{ purpose }, { purpose: { $exists: false } }],
  });
  if (!record) throw badRequest("Invalid or expired OTP");
  await Otp.deleteMany({ email: to });
}

async function sessionPayload(user: UserDoc, token: string) {
  const propertyIds = await accessiblePropertyIds(user);
  return { user: serializeUser(user, { propertyIds }), token };
}

/** Owner sign-up: creates a pending admin and emails a code. Re-sending for a pending account is allowed. */
r.post("/auth/signup", async (c) => {
  const body = z
    .object({
      name: z.string().trim().min(3, "Name must be at least 3 characters"),
      email,
      password,
      phoneNumber: z.string().trim().min(10).max(15),
      currency: z.string().trim().min(1).default("INR"),
    })
    .parse(await readJson(c));

  const existing = await User.findOne({ $or: [{ email: body.email }, { phoneNumber: body.phoneNumber }] });
  if (existing && (existing.status !== "pending" || existing.role !== "admin" || existing.email !== body.email)) {
    throw conflict(
      existing.email === body.email ? "An account with this email already exists" : "This phone number is already registered"
    );
  }

  const hash = await bcrypt.hash(body.password, 10);
  const user =
    existing ??
    new User({ role: "admin", status: "pending", propertyIds: [], verificationDocuments: {}, profileImgUrl: "" });
  user.set({
    name: body.name,
    email: body.email,
    phoneNumber: body.phoneNumber,
    currency: body.currency,
    password: hash,
    profileImgUrl:
      user.profileImgUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(body.name)}&background=random`,
  });
  await user.save();
  await issueOtp(body.email, "signup");

  return ok(c, serializeUser(user.toObject() as UserDoc), "Account created. Check your email for the OTP.", 201);
});

r.post("/auth/signup/verify", async (c) => {
  const body = z.object({ email, otp: otpCode }).parse(await readJson(c));
  await consumeOtp(body.email, body.otp, "signup");

  const user = await User.findOneAndUpdate(
    { email: body.email },
    { status: "active" },
    { new: true }
  ).lean<UserDoc>();
  if (!user) throw badRequest("Account not found");

  const token = await startSession(c, String(user._id));
  return ok(c, await sessionPayload(user, token), "Account verified");
});

r.post("/auth/login", async (c) => {
  const body = z.object({ email, password: z.string().min(1, "Enter your password") }).parse(await readJson(c));

  const user = await User.findOne({ email: body.email }).lean<UserDoc>();
  const valid = user?.password ? await bcrypt.compare(body.password, user.password) : false;
  if (!user || !valid) throw unauthorized("Invalid email or password");
  if (user.status === "suspended" || user.status === "rejected") throw unauthorized("This account has been disabled");
  if (user.role === "user") throw unauthorized("Tenant accounts cannot sign in to the dashboard");

  const token = await startSession(c, String(user._id));
  return ok(c, await sessionPayload(user, token), "Logged in");
});

r.post("/auth/password/forgot", async (c) => {
  const body = z.object({ email }).parse(await readJson(c));
  const user = await User.exists({ email: body.email, role: { $in: ["admin", "warden"] } });
  // Same answer either way, so the endpoint cannot be used to discover accounts.
  if (user) await issueOtp(body.email, "reset");
  return ok(c, null, "If that email is registered, an OTP has been sent");
});

r.post("/auth/password/verify-otp", async (c) => {
  const body = z.object({ email, otp: otpCode, newPassword: password }).parse(await readJson(c));
  await consumeOtp(body.email, body.otp, "reset");
  const hash = await bcrypt.hash(body.newPassword, 10);
  const res = await User.updateOne({ email: body.email }, { password: hash });
  if (!res.matchedCount) throw badRequest("Account not found");
  return ok(c, null, "Password changed successfully");
});

r.get("/auth/user/current", async (c) => {
  const user = c.get("user");
  const propertyIds = await accessiblePropertyIds(user);
  return ok(c, serializeUser(user, { propertyIds }));
});

r.post("/logout", (c) => {
  endSession(c);
  return ok(c, null, "Logged out");
});

export default r;
