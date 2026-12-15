import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";

// Fail fast with an error (-> HTTP 500) when the database is down, instead of queueing queries.
mongoose.set("bufferCommands", false);

/**
 * Connects to MONGO_URI when it is set. Otherwise starts a local development MongoDB
 * (the mongodb-memory-server package) that keeps its files in .mongo-data/, so data
 * survives a server restart without installing MongoDB. Not for production use.
 */
export async function connectDB() {
  let uri = process.env.MONGO_URI?.trim();
  let stopLocal = async () => {};

  if (!uri) {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const dbPath = fileURLToPath(new URL("../.mongo-data", import.meta.url));
    mkdirSync(dbPath, { recursive: true });
    const local = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: "wiredTiger" } });
    uri = local.getUri("gen-ai-ld");
    stopLocal = () => local.stop({ doCleanup: false });
    console.log("MONGO_URI not set: using the local development MongoDB in .mongo-data/");
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log("MongoDB connected:", mongoose.connection.name);

  return async () => {
    await mongoose.disconnect();
    await stopLocal();
  };
}
