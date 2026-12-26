import { handle } from '../server/game.js';
import { redisStore } from '../server/store.js';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const store = url && token ? redisStore(url, token) : null;

export default async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!store) return res.status(503).json({ error: 'The database is not connected yet' });
  try {
    const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '?').split(',')[0];
    res.status(200).json(await handle(store, req.body, { ip }));
  } catch (e) {
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Server problem, try again' });
  }
}
