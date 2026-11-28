// Tiny JSON store for one person.
// On Vercel (BLOB_READ_WRITE_TOKEN set) it lives in a private Vercel Blob,
// otherwise in ./data/db.json.
import fs from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";

const MAX_ITEMS = 200;
const BLOB_PATH = "advisor/db.json";
const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const DATA_DIR = process.env.DATA_DIR || "./data";
const DB_FILE = path.join(DATA_DIR, "db.json");

const empty = () => ({ snapshots: [], reports: [] });

async function load() {
  if (useBlob) {
    const res = await get(BLOB_PATH, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return empty();
    return JSON.parse(await new Response(res.stream).text());
  }
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8"));
  } catch {
    return empty();
  }
}

async function save(db) {
  const body = JSON.stringify(db);
  if (useBlob) {
    await put(BLOB_PATH, body, {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE + ".tmp", body);
  await fs.rename(DB_FILE + ".tmp", DB_FILE);
}

// Serialise writes within one process so two saves don't interleave.
let queue = Promise.resolve();
function update(fn) {
  const job = queue.then(async () => {
    const db = await load();
    const result = fn(db);
    await save(db);
    return result;
  });
  queue = job.catch(() => {});
  return job;
}

export function addSnapshot(snapshot) {
  return update((db) => {
    db.snapshots = [snapshot, ...db.snapshots].slice(0, MAX_ITEMS);
    return snapshot;
  });
}

export function addReport(report) {
  return update((db) => {
    db.reports = [report, ...db.reports].slice(0, MAX_ITEMS);
    return report;
  });
}

export async function latestSnapshot() {
  return (await load()).snapshots[0] ?? null;
}

export async function listSnapshots(limit = 20) {
  return (await load()).snapshots.slice(0, limit);
}

export async function listReports(limit = 30) {
  return (await load()).reports.slice(0, limit);
}
