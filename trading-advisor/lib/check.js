import { analysePortfolio } from "./claude.js";
import { addReport, addSnapshot, latestSnapshot } from "./store.js";
import { fetchPortfolioSnapshot, t212Enabled } from "./t212.js";

let running = null;

// One review at a time; a second call while one is running just waits for it.
export function runCheck({ trigger = "manual", question } = {}) {
  if (running && !question) return running;
  const job = (async () => {
    let snapshot = await latestSnapshot();
    if (t212Enabled()) {
      try {
        snapshot = await addSnapshot(await fetchPortfolioSnapshot());
      } catch (err) {
        console.error("[check] Trading 212 API failed, falling back to last snapshot:", err.message);
      }
    }
    const result = await analysePortfolio(snapshot, { question });
    const report = await addReport({
      id: `r-${Date.now()}`,
      createdAt: new Date().toISOString(),
      trigger,
      question: question ?? null,
      snapshotId: snapshot?.id ?? null,
      ...result,
    });
    await notify(report).catch((e) => console.error("[notify]", e.message));
    return report;
  })();
  if (!question) {
    running = job;
    job.finally(() => (running = null)).catch(() => {});
  }
  return job;
}

export function isRunning() {
  return Boolean(running);
}

// Optional push to your phone through ntfy.sh (free app). Set NTFY_TOPIC to enable.
async function notify(report) {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) return;
  const tldr = report.markdown.split("## Holdings")[0].replace(/## TL;DR/i, "").trim().slice(0, 900);
  await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
    method: "POST",
    headers: {
      Title: "Daily trading review ready",
      ...(process.env.PUBLIC_URL ? { Click: process.env.PUBLIC_URL } : {}),
    },
    body: tldr || "Your review is ready.",
  });
}
