import type { Context } from "hono";
import { Types, type Model } from "mongoose";
import { accessiblePropertyIds, assertPropertyAccess, type AppEnv } from "../lib/auth";
import { badRequest } from "../lib/http";

/**
 * Month boundaries are computed in the business timezone (default IST, +330 minutes).
 * Day-only values saved by the frontend (expenses, dues, statement ranges) are UTC midnight of
 * the local calendar day, which still falls inside the right local day for any offset >= 0;
 * full timestamps (payments) land in the right local month too.
 */
const rawOffset = Number(process.env.APP_TZ_OFFSET_MINUTES ?? 330);
export const TZ_OFFSET_MIN = Number.isFinite(rawOffset) ? Math.min(840, Math.max(0, Math.round(rawOffset))) : 330;
const TZ_OFFSET_MS = TZ_OFFSET_MIN * 60_000;

/** "+05:30" — for $dateToString / $month in aggregation pipelines. */
export const TZ_STRING = `+${String(Math.floor(TZ_OFFSET_MIN / 60)).padStart(2, "0")}:${String(TZ_OFFSET_MIN % 60).padStart(2, "0")}`;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Current { year, month (1-12) } in the business timezone. */
export function currentYearMonth(now = new Date()) {
  const local = new Date(now.getTime() + TZ_OFFSET_MS);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1 };
}

/** [start, end) instants of a local calendar month. Month is 1-12 and may overflow (0 → Dec of previous year). */
export function monthBounds(year: number, month: number) {
  const start = new Date(Date.UTC(year, month - 1, 1) - TZ_OFFSET_MS);
  const end = new Date(Date.UTC(year, month, 1) - TZ_OFFSET_MS);
  return { start, end };
}

export function shiftMonth(year: number, month: number, delta: number) {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

export const monthName = (month: number) => MONTHS[month - 1] ?? "";
/** "December 2026" */
export const monthLabel = (year: number, month: number) => `${monthName(month)} ${year}`;
/** "Dec 2026" */
export const shortMonthLabel = (year: number, month: number) => `${monthName(month).slice(0, 3)} ${year}`;

/** Reads ?month=1-12&year=YYYY, defaulting to the current month. */
export function monthFromQuery(c: Context) {
  const now = currentYearMonth();
  const m = parseInt(c.req.query("month") ?? "", 10);
  const y = parseInt(c.req.query("year") ?? "", 10);
  const month = Number.isInteger(m) && m >= 1 && m <= 12 ? m : now.month;
  const year = Number.isInteger(y) && y >= 2000 && y <= 2200 ? y : now.year;
  return { year, month, ...monthBounds(year, month) };
}

/**
 * Local calendar day (as sent by handleDateAdjustment: UTC midnight of the chosen day) →
 * instant of local midnight. Accepts any parseable date string.
 */
export function localDayStart(value: string | undefined, field: string) {
  if (!value) throw badRequest(`${field} date is required`);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw badRequest(`Invalid ${field} date`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TZ_OFFSET_MS);
}

/** "21 Dec 2026" in the business timezone. */
export function formatDay(d: Date | string | null | undefined) {
  if (!d) return "-";
  const local = new Date(new Date(d).getTime() + TZ_OFFSET_MS);
  if (Number.isNaN(local.getTime())) return "-";
  return `${String(local.getUTCDate()).padStart(2, "0")} ${monthName(local.getUTCMonth() + 1).slice(0, 3)} ${local.getUTCFullYear()}`;
}

/** "2026-12-21" (local calendar day of an instant, business timezone). */
export const isoDay = (d: Date) => new Date(d.getTime() + TZ_OFFSET_MS).toISOString().slice(0, 10);

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const PROPERTY_PAGE = /\/properties\/([a-f\d]{24})(?:[/?#]|$)/i;
const blank = (v: string | undefined) => !v || v === "undefined" || v === "null";

export type Scope = { ids: Types.ObjectId[]; single: Types.ObjectId | null };

/**
 * Which properties a read covers:
 *  1. ?propertyId= (checked for access) when the frontend sends one;
 *  2. otherwise the property page the request came from (Referer /properties/:id/...), when the
 *     user can open it — several property pages (expenses, monthly transactions) send no id;
 *  3. otherwise every property the user can open (owner-level pages).
 */
export async function resolveScope(c: Context<AppEnv>): Promise<Scope> {
  const user = c.get("user");
  const raw = c.req.query("propertyId")?.trim();
  if (!blank(raw)) {
    const pid = await assertPropertyAccess(user, raw);
    return { ids: [pid], single: pid };
  }
  const all = await accessiblePropertyIds(user);
  const fromPage = c.req.header("referer")?.match(PROPERTY_PAGE)?.[1];
  if (fromPage) {
    const hit = all.find((id) => String(id) === fromPage.toLowerCase());
    if (hit) return { ids: [hit], single: hit };
  }
  return { ids: all, single: null };
}

/** Sum of `field` over documents matching `match` (aggregation; ObjectIds must already be cast). */
export async function sumOf(model: Model<any>, match: Record<string, unknown>, field = "amount"): Promise<number> {
  const rows = await model.aggregate<{ total: number }>([
    { $match: match },
    { $group: { _id: null, total: { $sum: `$${field}` } } },
  ]);
  return round2(rows[0]?.total ?? 0);
}

/**
 * Envelope plus the payload's fields repeated at the top level (several hooks read them there).
 * Annotated `: Response` for the same reason as the helpers in lib/http.ts.
 */
export function flat<T extends Record<string, unknown>>(c: Context, payload: T, message = "Success"): Response {
  return c.json({ statusCode: 200, success: true, message, code: 200, data: payload, ...payload });
}
