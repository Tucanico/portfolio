import { MongoClient } from "mongodb";
import crypto from "crypto";
import tls from "tls";

if (!process.env.MONGODB_URI) {
  throw new Error('Invalid/Missing environment variable: "MONGODB_URI"');
}

const uri = process.env.MONGODB_URI;

// Work around TLS "internal error" / "unsafe legacy renegotiation disabled" on Windows with Node 17+ (OpenSSL 3).
// Windows only: the option re-enables insecure legacy renegotiation, so everywhere else keeps Node's defaults.
const options: import("mongodb").MongoClientOptions =
  process.platform === "win32"
    ? { secureContext: tls.createSecureContext({ secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT ?? 0 }) }
    : {};

// A paused or deleted Atlas cluster only surfaces as "querySrv ENOTFOUND", so say what to check.
const connect = async () => {
  const client = new MongoClient(uri, options);
  try {
    return await client.connect();
  } catch (e) {
    await client.close().catch(() => {});
    throw new Error(
      `Could not connect to MongoDB (${(e as Error).message}). Check MONGODB_URI and that the Atlas cluster is running, not paused.`
    );
  }
};

// On the global object so the connection survives hot reloads in development.
const cache = globalThis as typeof globalThis & { _mongoClientPromise?: Promise<MongoClient> };

/** One connection shared by every request. A failed attempt is dropped, so the next request connects again. */
export default function getClient(): Promise<MongoClient> {
  cache._mongoClientPromise ??= connect().catch((e) => {
    cache._mongoClientPromise = undefined;
    throw e;
  });
  return cache._mongoClientPromise;
}
