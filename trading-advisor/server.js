// Local / VPS entry point: serves the app and runs the daily check in-process.
// On Vercel, api/index.js serves the app and vercel.json's cron runs the check.
import express from "express";
import cron from "node-cron";
import app from "./app.js";
import { runCheck } from "./lib/check.js";
import { t212Enabled } from "./lib/t212.js";

const PORT = Number(process.env.PORT || 3000);
const SCHEDULE = process.env.CHECK_CRON || "30 7 * * 1-5";
const TZ = process.env.CHECK_TZ || "Europe/London";

if (!process.env.APP_PASSWORD || process.env.APP_PASSWORD.length < 8) {
  console.error("Set APP_PASSWORD (8+ characters) in .env. This app shows your portfolio, so it needs a lock.");
  process.exit(1);
}
if (!cron.validate(SCHEDULE)) {
  console.error(`CHECK_CRON "${SCHEDULE}" is not a valid cron expression.`);
  process.exit(1);
}

app.use(express.static("public"));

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
