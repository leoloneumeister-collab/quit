// Tiny JSON-file store. Good enough for one person; swap for SQLite if it grows.
import fs from "node:fs/promises";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR || "./data";
const DB_FILE = path.join(DATA_DIR, "db.json");
const MAX_ITEMS = 200;

let cache = null;
let writing = Promise.resolve();

async function load() {
  if (cache) return cache;
  try {
    cache = JSON.parse(await fs.readFile(DB_FILE, "utf8"));
  } catch {
    cache = { snapshots: [], reports: [] };
  }
  return cache;
}

async function save() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  writing = writing.then(async () => {
    await fs.writeFile(tmp, JSON.stringify(cache, null, 2));
    await fs.rename(tmp, DB_FILE);
  });
  return writing;
}

export async function addSnapshot(snapshot) {
  const db = await load();
  db.snapshots.unshift(snapshot);
  db.snapshots = db.snapshots.slice(0, MAX_ITEMS);
  await save();
  return snapshot;
}

export async function addReport(report) {
  const db = await load();
  db.reports.unshift(report);
  db.reports = db.reports.slice(0, MAX_ITEMS);
  await save();
  return report;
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
