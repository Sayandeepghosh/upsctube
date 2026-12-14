import "dotenv/config";
import { mkdirSync, openSync, closeSync } from "node:fs";
import { dirname, resolve } from "node:path";

// The Prisma 6 schema engine on Windows can fail when SQLite's file doesn't exist yet.
const url = process.env.DATABASE_URL;
if (!url?.startsWith("file:") || url.length === 5)
  throw new Error("Set DATABASE_URL in .env to a SQLite file URL.");
const path = resolve("prisma", url.slice(5).split("?")[0]);
mkdirSync(dirname(path), { recursive: true });
closeSync(openSync(path, "a"));
