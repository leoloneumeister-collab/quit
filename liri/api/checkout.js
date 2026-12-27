// The browser only sends an item id. The price always comes from config.js on the server.
import config from '../config.js';
import { purchaseUrl } from './_verotel.js';

export function findItem(id) {
  const card = config.cards.find((c) => c.id === id);
  if (card) return { coins: card.price, name: `${card.title} card` };
  const b = config.bundles.find((x) => x.id === id);
  if (b) return { coins: Math.round(b.items.reduce((n, [, p]) => n + p, 0) * (1 - b.discount)), name: b.title };
}

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const item = findItem(req.body?.item);
  if (!item) return res.status(400).json({ error: 'Unknown item' });
  const { VEROTEL_SHOP_ID: shopID, VEROTEL_SIGNATURE_KEY: secret, VEROTEL_LIVE } = process.env;
  // Stays closed until buyers can actually receive what they pay for (see PLAN.md)
  if (!shopID || !secret || VEROTEL_LIVE !== '1') return res.status(503).json({ error: 'Shop opens soon. Nothing was charged.' });
  const amount = (item.coins / config.coinsPerEuro).toFixed(2);
  res.status(200).json({ url: purchaseUrl({ shopID, secret, amount, description: item.name, item: req.body.item }) });
}
