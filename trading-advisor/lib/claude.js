import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const client = new Anthropic();
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

// ---------- 1. Screenshot -> structured portfolio ----------

const num = z.number().nullable();
const PortfolioSchema = z.object({
  is_trading212_screen: z.boolean(),
  account: z.object({
    currency: z.string().nullable(),
    total_value: num,
    cash: num,
    invested: num,
    unrealised_pnl: num,
  }),
  positions: z.array(
    z.object({
      ticker: z.string(),
      name: z.string().nullable(),
      quantity: num,
      avg_price: num,
      current_price: num,
      value: num,
      pnl: num,
      pnl_pct: num,
    }),
  ),
  pending_orders: z.array(z.string()),
  notes: z.string(),
});

const EXTRACT_PROMPT = `These are phone screenshots of a Trading 212 account (portfolio list, a position, or the account summary).
Extract every holding and account figure you can actually read. Rules:
- Never guess a number. If it is cut off or not shown, use null.
- Merge duplicates if the same position shows up in more than one screenshot.
- Use the ticker if visible, otherwise the company name as the ticker.
- Put pending orders (limit/stop orders) as short plain strings.
- In notes, say what was unclear or missing (for example "only first 6 positions visible, scroll for more").
- If the images are not Trading 212 screens, set is_trading212_screen to false.`;

export async function extractPortfolio(files) {
  const images = files.map((f) => ({
    type: "image",
    source: { type: "base64", media_type: f.mimetype, data: f.buffer.toString("base64") },
  }));

  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(PortfolioSchema) },
    messages: [{ role: "user", content: [...images, { type: "text", text: EXTRACT_PROMPT }] }],
  });

  if (response.stop_reason === "refusal") throw new Error("Claude declined to read these screenshots.");
  if (!response.parsed_output) throw new Error("Could not parse the screenshots. Try clearer, uncropped shots.");
  return response.parsed_output;
}

// ---------- 2. Portfolio + live news -> advice ----------

function systemPrompt() {
  const risk = process.env.RISK_PROFILE || "moderate: max 5% of account at risk per trade, no leverage/CFDs";
  return `You are a sceptical, news-driven trading analyst reviewing one person's Trading 212 Invest/ISA account.

Your edge is catalysts: earnings, guidance changes, analyst moves, M&A, regulatory news, macro data (CPI, jobs, central-bank decisions), sector news and unusual moves. Use web search to find what actually happened in roughly the last 24-72 hours and what is scheduled in the next 7 days. Cite the source and date for every news item you rely on. If you can't find fresh news for a holding, say so plainly instead of padding.

Trader's risk profile: ${risk}

Rules:
- Be honest. "Do nothing" is often the right call, and say it when it is.
- Separate fact (what the news said) from your read (how the market may price it).
- News trading is risky: prices often move before retail can react, and the first move frequently reverses. Point this out where relevant.
- Give concrete levels where it helps (entry zone, invalidation/stop, target) and keep position sizing inside the risk profile.
- Push back if the portfolio is concentrated, over-exposed to one theme, or holding losers on hope.
- Only suggest instruments that are normally available on Trading 212.
- You are not a licensed adviser. End with one short line saying this is not financial advice.

Write in plain, direct English, like a sharp friend who trades. Short sentences, no hype, no em dashes.

Output format (Markdown):
## TL;DR
2-4 bullets: the most important things today.
## Holdings
A table: Ticker | News (last 72h) | Action (Hold / Add / Trim / Exit / Watch) | Confidence (Low/Med/High) | Why
Then short notes for any holding with a real catalyst.
## Upcoming catalysts (next 7 days)
Bullets with dates.
## News-driven ideas
0-3 setups outside the portfolio, each with: catalyst, thesis, entry, stop, target, what would prove it wrong.
## Risk check
Concentration, cash level, anything that worries you.`;
}

function portfolioText(snapshot) {
  if (!snapshot) return "No portfolio data yet. Give a general market/news briefing and ideas only.";
  const age = Math.round((Date.now() - new Date(snapshot.createdAt).getTime()) / 36e5);
  return `Portfolio snapshot (source: ${snapshot.source}, taken ${age}h ago${age > 72 ? ", STALE: mention this" : ""}):
${JSON.stringify({ account: snapshot.account, positions: snapshot.positions, pending_orders: snapshot.pending_orders ?? [], notes: snapshot.notes }, null, 2)}`;
}

export async function analysePortfolio(snapshot, { question } = {}) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const userText = `Today is ${today}.

${portfolioText(snapshot)}

${question ? `The trader also asks: "${question}". Answer it directly first, then give the rest of the review only where it adds something.` : "Run today's review."}`;

  const messages = [{ role: "user", content: userText }];
  const tools = [{ type: "web_search_20260209", name: "web_search", max_uses: 12 }];

  let response;
  // Server-side web search can pause after many iterations; resume a few times.
  for (let i = 0; i < 5; i++) {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "high" },
      system: systemPrompt(),
      tools,
      messages,
    });
    response = await stream.finalMessage();
    if (response.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: response.content });
  }

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined this request" + (response.stop_details?.explanation ? `: ${response.stop_details.explanation}` : "."));
  }

  const markdown = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  return {
    markdown: markdown || "_No text returned. Try again._",
    model: response.model,
    truncated: response.stop_reason === "max_tokens",
    usage: { input: response.usage.input_tokens, output: response.usage.output_tokens },
  };
}
