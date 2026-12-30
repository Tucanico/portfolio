import { createHash, timingSafeEqual } from "crypto";
import type { NextApiRequest, NextApiResponse } from "next";
import type { MongoClient } from "mongodb";
// Imported, not read from disk like lib/content.ts: Vercel doesn't ship public/ with the API functions.
import content from "@/public/projects.json";

// Answers in the status format shared by all the apps the admin site shows, version 1:
// https://github.com/Tucanico/tucanico-dev/blob/main/docs/status-format.md
interface Item {
  id: string;
  label: string;
  value: string | number;
  level?: "ok" | "warning" | "error" | "unknown";
  detail?: string;
  at?: string;
}

interface VisitTotals {
  total: number;
  day: number;
  week: number;
  month: number;
  last: Date | null;
}

// The driver waits 30 s for an unreachable cluster, longer than the admin site should have to.
const DATABASE_TIMEOUT_MS = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer in ${DATABASE_TIMEOUT_MS} ms`)), DATABASE_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function isAuthorized(header: string | undefined): boolean {
  const token = process.env.STATUS_TOKEN;
  if (!token || !header) return false;
  // Hashed so both sides have the same length, which timingSafeEqual requires.
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(header), hash(`Bearer ${token}`));
}

async function connect(): Promise<MongoClient> {
  // Loaded here because the module throws without MONGODB_URI, and that must be reported, not crash the endpoint.
  const { default: getClient } = await import("@/lib/mongodb");
  const client = await getClient();
  await client.db("personal-site").command({ ping: 1 });
  return client;
}

async function readVisits(client: MongoClient): Promise<VisitTotals> {
  const now = Date.now();
  const since = (days: number) => ({
    $sum: { $cond: [{ $gte: ["$timestamp", new Date(now - days * DAY_MS)] }, 1, 0] },
  });
  const [totals] = await client
    .db("personal-site")
    .collection("visitors")
    .aggregate<VisitTotals>([
      { $group: { _id: null, total: { $sum: 1 }, day: since(1), week: since(7), month: since(30), last: { $max: "$timestamp" } } },
    ])
    .toArray();
  return totals ?? { total: 0, day: 0, week: 0, month: 0, last: null };
}

async function getVisitItems(): Promise<{ database: Item; visits: Item }> {
  const database: Item = { id: "visit-database", label: "Visit database", value: "Connected", level: "ok" };
  const visits: Item = { id: "visits", label: "Visits", value: "Not read", level: "unknown" };

  let client: MongoClient;
  try {
    client = await withTimeout(connect());
  } catch (e) {
    console.error("Status API, database:", e);
    // A fixed text: the driver's message can contain the cluster's address.
    const detail = "Visits are not being saved. Check that the Atlas cluster is not paused.";
    return { database: { ...database, value: "Not reachable", level: "error", detail }, visits };
  }

  try {
    const { total, day, week, month, last } = await withTimeout(readVisits(client));
    return {
      database,
      visits: {
        id: visits.id,
        label: visits.label,
        value: `${day} in 24 hours, ${week} in 7 days, ${month} in 30 days, ${total} in total`,
        ...(last && { at: last.toISOString() }),
      },
    };
  } catch (e) {
    console.error("Status API, visits:", e);
    return { database, visits };
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }
  if (!isAuthorized(req.headers.authorization)) return res.status(401).json({ error: "unauthorized" });

  const { database, visits } = await getVisitItems();
  const commitMessage = process.env.VERCEL_GIT_COMMIT_MESSAGE?.split("\n")[0];

  res.status(200).json({
    schema: 1,
    app: "personal-site",
    generatedAt: new Date().toISOString(),
    deploy: {
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
      ...(commitMessage && { detail: commitMessage }),
    },
    usage: [],
    sections: [
      { title: "Health", items: [database] },
      { title: "Usage", items: [visits] },
      {
        title: "Content",
        items: [
          { id: "projects", label: "Projects", value: content.projects.length },
          { id: "technologies", label: "Technologies", value: content.technologies.length },
        ],
      },
    ],
    deadlines: [],
  });
}
