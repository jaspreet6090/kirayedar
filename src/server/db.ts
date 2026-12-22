import mongoose from "mongoose";

/**
 * Cached Mongoose connection. Serverless functions (Vercel) and Next.js hot
 * reloads re-run module code, so the connection promise lives on globalThis.
 */
type Cache = { promise: Promise<typeof mongoose> | null };
const globalForMongoose = globalThis as unknown as { __mongoose?: Cache };
const cache: Cache = globalForMongoose.__mongoose ?? { promise: null };
globalForMongoose.__mongoose = cache;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose;

  if (!cache.promise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");

    cache.promise = mongoose
      .connect(uri, {
        dbName: process.env.MONGODB_DB || "kirayedar",
        bufferCommands: false,
        // Indexes come from the restored dump (same names/options as the original DB).
        // Auto-creating them from the schemas would clash with those on name/options.
        autoIndex: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10_000,
      })
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }

  return cache.promise;
}
