// The web app. Used by server.js locally and by api/index.js on Vercel.
import crypto from "node:crypto";
import express from "express";
import multer from "multer";
import { extractPortfolio } from "./lib/claude.js";
import { isRunning, runCheck } from "./lib/check.js";
import { addSnapshot, latestSnapshot, listReports, listSnapshots } from "./lib/store.js";
import { t212Enabled } from "./lib/t212.js";

const PASSWORD = process.env.APP_PASSWORD || "";
export const SCHEDULE_LABEL = process.env.SCHEDULE_LABEL || process.env.CHECK_CRON || "30 7 * * 1-5";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", true);
app.use(express.json({ limit: "100kb" }));

app.use("/api", (_req, res, next) => {
  if (PASSWORD.length < 8) return res.status(500).json({ error: "Server not set up: APP_PASSWORD (8+ characters) is missing." });
  next();
});

// ---------- daily check trigger (Vercel Cron calls this) ----------
app.get("/api/cron", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).end();
  try {
    const report = await runCheck({ trigger: "scheduled" });
    res.json({ ok: true, id: report.id });
  } catch (err) {
    console.error("[cron]", err);
    res.status(500).json({ error: err.message });
  }
});

// ---------- auth: one password, signed cookie ----------
const session = () => crypto.createHmac("sha256", PASSWORD).update("session-v1").digest("hex");
const safeEqual = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const isAuthed = (req) => {
  const m = /(?:^|;\s*)auth=([a-f0-9]+)/.exec(req.headers.cookie || "");
  return Boolean(m && safeEqual(m[1], session()));
};

let failed = 0;
app.post("/api/login", (req, res) => {
  if (failed > 20) return res.status(429).json({ error: "Too many attempts. Try again later." });
  const pw = req.body?.password;
  if (typeof pw !== "string" || !safeEqual(pw, PASSWORD)) {
    failed++;
    return res.status(401).json({ error: "Wrong password" });
  }
  const secure = req.secure ? "; Secure" : "";
  res.setHeader("Set-Cookie", `auth=${session()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secure}`);
  res.json({ ok: true });
});

app.post("/api/logout", (_req, res) => {
  res.setHeader("Set-Cookie", "auth=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
  res.json({ ok: true });
});

app.use("/api", (req, res, next) => (isAuthed(req) ? next() : res.status(401).json({ error: "Login required" })));

// ---------- API ----------
const upload = multer({
  storage: multer.memoryStorage(), // screenshots are never stored
  limits: { fileSize: 4 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpeg|webp|gif)$/.test(file.mimetype)),
});

app.get("/api/status", async (_req, res, next) => {
  try {
    res.json({
      t212Api: t212Enabled(),
      claudeReady: Boolean(process.env.ANTHROPIC_API_KEY),
      schedule: SCHEDULE_LABEL,
      running: isRunning(),
      latestSnapshot: await latestSnapshot(),
    });
  } catch (err) {
    next(err);
  }
});

app.post("/api/screenshots", upload.array("screenshots", 8), async (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: "Add at least one PNG/JPG screenshot." });
  try {
    const data = await extractPortfolio(req.files);
    if (!data.is_trading212_screen && data.positions.length === 0) {
      return res.status(422).json({ error: "These don't look like Trading 212 screens.", data });
    }
    const snapshot = await addSnapshot({
      id: `s-${Date.now()}`,
      source: "screenshot",
      createdAt: new Date().toISOString(),
      ...data,
    });
    res.json({ snapshot });
  } catch (err) {
    console.error("[upload]", err);
    res.status(500).json({ error: friendly(err) });
  }
});

app.post("/api/check", async (req, res) => {
  const question = typeof req.body?.question === "string" ? req.body.question.trim().slice(0, 1000) : "";
  try {
    const report = await runCheck({ trigger: question ? "question" : "manual", question: question || undefined });
    res.json({ report });
  } catch (err) {
    console.error("[check]", err);
    res.status(500).json({ error: friendly(err) });
  }
});

app.get("/api/reports", async (_req, res, next) => {
  try { res.json({ reports: await listReports() }); } catch (err) { next(err); }
});
app.get("/api/snapshots", async (_req, res, next) => {
  try { res.json({ snapshots: await listSnapshots() }); } catch (err) { next(err); }
});

app.use("/api", (err, _req, res, _next) => {
  console.error("[api]", err);
  res.status(500).json({ error: friendly(err) });
});

function friendly(err) {
  if (err?.status === 401 && /anthropic|api key|x-api-key|authentication/i.test(err.message)) {
    return "Claude isn't connected yet: add your ANTHROPIC_API_KEY in the hosting settings.";
  }
  if (!process.env.ANTHROPIC_API_KEY && /api key|apiKey|authentication/i.test(err?.message || "")) {
    return "Claude isn't connected yet: add your ANTHROPIC_API_KEY in the hosting settings.";
  }
  return err?.message || "Something went wrong";
}

export default app;
