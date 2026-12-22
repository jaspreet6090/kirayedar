import { createHash } from "node:crypto";
import { HttpError } from "./http";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Uploads a file to Cloudinary with a signed request (no SDK). Needs CLOUDINARY_CLOUD_NAME,
 * CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Returns the https URL.
 */
export async function uploadFile(file: File, folder = "kirayedar"): Promise<string> {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !apiSecret) {
    throw new HttpError(503, "File uploads are not configured on the server");
  }
  if (file.size > MAX_BYTES) throw new HttpError(413, "File is larger than 10 MB");

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/auto/upload`, { method: "POST", body: form });
  const json = (await res.json()) as { secure_url?: string; error?: { message: string } };
  if (!res.ok || !json.secure_url) {
    throw new HttpError(502, `Upload failed: ${json.error?.message ?? res.statusText}`);
  }
  return json.secure_url;
}

/** Picks File values out of a parsed multipart body. */
export function filesFrom(body: Record<string, unknown>, field: string): File[] {
  const v = body[field] ?? body[`${field}[]`];
  const list = Array.isArray(v) ? v : [v];
  return list.filter((x): x is File => typeof File !== "undefined" && x instanceof File && x.size > 0);
}
