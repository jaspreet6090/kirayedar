import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { Types } from "mongoose";

/** Error with an HTTP status. Thrown anywhere in a route, rendered by app.onError. */
export class HttpError extends Error {
  status: ContentfulStatusCode;
  constructor(status: ContentfulStatusCode, message: string) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (message: string) => new HttpError(400, message);
export const unauthorized = (message = "Please sign in to continue") => new HttpError(401, message);
export const forbidden = (message = "You do not have access to this resource") =>
  new HttpError(403, message);
export const notFound = (message = "Not found") => new HttpError(404, message);
export const conflict = (message: string) => new HttpError(409, message);

/**
 * The response envelope the frontend expects (src/types/TApiResponse.d.ts):
 * { statusCode, success, message, code, data }
 */
/*
 * These helpers are annotated `: Response` on purpose. Left to inference, the return type is Hono's
 * typed JSON response over a generic `T` and every status code, which TypeScript cannot write out
 * as a declaration: the incremental type check in `next build` ran out of memory on it.
 */
export function ok<T>(
  c: Context,
  data: T,
  message: string | null = "Success",
  status: ContentfulStatusCode = 200
): Response {
  return c.json({ statusCode: status, success: true, message, code: status, data }, status);
}

export const created = <T>(c: Context, data: T, message = "Created successfully"): Response =>
  ok(c, data, message, 201);

/** Envelope for paginated lists: data is the array, plus page counters at the top level. */
export function paginated<T>(
  c: Context,
  items: T[],
  page: number,
  limit: number,
  totalCount: number,
  extra: Record<string, unknown> = {}
): Response {
  return c.json({
    statusCode: 200,
    success: true,
    message: "Success",
    code: 200,
    data: items,
    currentPage: page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    totalCount,
    ...extra,
  });
}

/** Reads ?page & ?limit with sane bounds. */
export function pageParams(c: Context, defaultLimit = 10) {
  const page = Math.max(1, parseInt(c.req.query("page") ?? "1", 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(c.req.query("limit") ?? String(defaultLimit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export const isId = (v: unknown): v is string => typeof v === "string" && Types.ObjectId.isValid(v) && /^[a-f\d]{24}$/i.test(v);

/** Converts a string to an ObjectId or throws a 400 naming the field. */
export function toId(v: unknown, field = "id") {
  if (v instanceof Types.ObjectId) return v;
  if (!isId(v)) throw badRequest(`Invalid ${field}`);
  return new Types.ObjectId(v);
}

/** Reads a JSON body; returns {} for an empty or invalid body instead of throwing. */
export async function readJson<T = Record<string, unknown>>(c: Context): Promise<T> {
  try {
    return (await c.req.json()) as T;
  } catch {
    return {} as T;
  }
}

/** Escapes user input for use inside a RegExp (search boxes). */
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
