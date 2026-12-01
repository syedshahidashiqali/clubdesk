import "server-only";

import mongoose from "mongoose";

type MongooseCache = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalCache = globalThis as typeof globalThis & { __clubdeskMongoose?: MongooseCache };
const cache = globalCache.__clubdeskMongoose ?? { connection: null, promise: null };
globalCache.__clubdeskMongoose = cache;

export async function connectMongo() {
  if (cache.connection?.connection.readyState === 1) return cache.connection;
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGO_URI is required.");
  cache.promise ??= mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB || undefined,
  });
  cache.connection = await cache.promise;
  return cache.connection;
}
