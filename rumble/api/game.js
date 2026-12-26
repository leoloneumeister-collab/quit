import { handle } from '../server/game.js';
import { neon } from '@neondatabase/serverless';
import { sqlStore } from '../server/store.js';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const sql = url && neon(url);
const store = sql ? sqlStore((text, params) => sql.query(text, params)) : null;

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
