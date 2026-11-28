import crypto from "node:crypto";
import express from "express";
import multer from "multer";
import cron from "node-cron";
import { extractPortfolio } from "./lib/claude.js";
import { isRunning, runCheck } from "./lib/check.js";
import { addSnapshot, latestSnapshot, listReports, listSnapshots } from "./lib/store.js";
import { t212Enabled } from "./lib/t212.js";

const PORT = Number(process.env.PORT || 3000);
const PASSWORD = process.env.APP_PASSWORD;
const SCHEDULE = process.env.CHECK_CRON || "30 7 * * 1-5"; // 07:30 Mon-Fri
const TZ = process.env.CHECK_TZ || "Europe/London";

if (!PASSWORD || PASSWORD.length < 8) {
  console.error("Set APP_PASSWORD (8+ characters) in .env. This app shows your portfolio, so it needs a lock.");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));

// ---------- auth: one password, signed cookie ----------
const SESSION = crypto.createHmac("sha256", PASSWORD).update("session-v1").digest("hex");
const isAuthed = (req) => {
  const m = /(?:^|;\s*)auth=([a-f0-9]+)/.exec(req.headers.cookie || "");
  return m && m[1].length === SESSION.length && crypto.timingSafeEqual(Buffer.from(m[1]), Buffer.from(SESSION));
};

let failed = 0;
app.post("/api/login", (req, res) => {
  if (failed > 20) return res.status(429).json({ error: "Too many attempts. Restart the server." });
  const ok =
    typeof req.body?.password === "string" &&
    req.body.password.length === PASSWORD.length &&
    crypto.timingSafeEqual(Buffer.from(req.body.password), Buffer.from(PASSWORD));
  if (!ok) {
    failed++;
    return res.status(401).json({ error: "Wrong password" });
  }
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `auth=${SESSION}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secure}`);
  res.json({ ok: true });
});

app.use("/api", (req, res, next) => (isAuthed(req) ? next() : res.status(401).json({ error: "Login required" })));

// ---------- API ----------
const upload = multer({
  storage: multer.memoryStorage(), // screenshots are never written to disk
  limits: { fileSize: 8 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpeg|webp|gif)$/.test(file.mimetype)),
});

app.get("/api/status", async (_req, res) => {
  res.json({
    t212Api: t212Enabled(),
    schedule: SCHEDULE,
    timezone: TZ,
    running: isRunning(),
    latestSnapshot: await latestSnapshot(),
  });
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
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/check", async (req, res) => {
  const question = typeof req.body?.question === "string" ? req.body.question.trim().slice(0, 1000) : "";
  try {
    const report = await runCheck({ trigger: question ? "question" : "manual", question: question || undefined });
    res.json({ report });
  } catch (err) {
    console.error("[check]", err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/reports", async (_req, res) => res.json({ reports: await listReports() }));
app.get("/api/snapshots", async (_req, res) => res.json({ snapshots: await listSnapshots() }));

app.get("/vendor/marked.min.js", (_req, res) => res.sendFile("node_modules/marked/marked.min.js", { root: "." }));
app.get("/vendor/purify.min.js", (_req, res) => res.sendFile("node_modules/dompurify/dist/purify.min.js", { root: "." }));
app.use(express.static("public"));

// ---------- daily check ----------
if (!cron.validate(SCHEDULE)) {
  console.error(`CHECK_CRON "${SCHEDULE}" is not a valid cron expression.`);
  process.exit(1);
}
cron.schedule(
  SCHEDULE,
  () => {
    console.log("[cron] running daily review");
    runCheck({ trigger: "scheduled" }).catch((e) => console.error("[cron]", e));
  },
  { timezone: TZ },
);

app.listen(PORT, () => {
  console.log(`News Trade Advisor on http://localhost:${PORT}`);
  console.log(`Daily review: "${SCHEDULE}" (${TZ}). Trading 212 API: ${t212Enabled() ? "on (read-only)" : "off, using screenshots"}`);
});
