// Read-only Trading 212 API client (optional).
// Only GET endpoints are used on purpose: this app never places orders.
const BASES = {
  live: "https://live.trading212.com/api/v0",
  demo: "https://demo.trading212.com/api/v0",
};

export function t212Enabled() {
  return Boolean(process.env.T212_API_KEY);
}

function authHeader() {
  const key = process.env.T212_API_KEY;
  const secret = process.env.T212_API_SECRET;
  // Newer keys come as key + secret (HTTP Basic). Older keys are sent as-is.
  return secret ? "Basic " + Buffer.from(`${key}:${secret}`).toString("base64") : key;
}

async function get(pathname) {
  const base = BASES[process.env.T212_ENV === "demo" ? "demo" : "live"];
  const res = await fetch(base + pathname, { headers: { Authorization: authHeader() } });
  if (!res.ok) {
    throw new Error(`Trading 212 ${pathname} failed: ${res.status} ${await res.text().catch(() => "")}`);
  }
  return res.json();
}

// Returns a snapshot in the same shape the screenshot extractor produces.
export async function fetchPortfolioSnapshot() {
  const [positions, cash, info] = await Promise.all([
    get("/equity/portfolio"),
    get("/equity/account/cash"),
    get("/equity/account/info").catch(() => ({})),
  ]);
  return {
    id: `api-${Date.now()}`,
    source: "trading212-api",
    createdAt: new Date().toISOString(),
    account: {
      currency: info.currencyCode ?? null,
      total_value: cash.total ?? null,
      cash: cash.free ?? null,
      invested: cash.invested ?? null,
      unrealised_pnl: cash.ppl ?? null,
    },
    positions: positions.map((p) => ({
      ticker: p.ticker,
      name: null,
      quantity: p.quantity ?? null,
      avg_price: p.averagePrice ?? null,
      current_price: p.currentPrice ?? null,
      value: p.quantity && p.currentPrice ? +(p.quantity * p.currentPrice).toFixed(2) : null,
      pnl: p.ppl ?? null,
      pnl_pct:
        p.averagePrice && p.currentPrice
          ? +(((p.currentPrice - p.averagePrice) / p.averagePrice) * 100).toFixed(2)
          : null,
    })),
    notes: "Pulled from the Trading 212 API (read-only).",
  };
}
