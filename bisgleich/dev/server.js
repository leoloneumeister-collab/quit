/* Lokaler Server: DATABASE_URL, DATA_KEY (64 Hex-Zeichen) und ADMIN_PASSWORD setzen */
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path';
import api from '../api/index.js';
const root = new URL('../public', import.meta.url).pathname, T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const { headers } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
http.createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  if (p.startsWith('/api/')) return api(q, r);
  headers[0].headers.forEach(h => r.setHeader(h.key, h.value));
  let f = join(root, normalize(p)); if (p === '/') f += 'index.html'; else if (!extname(f)) f += '.html';
  try { const d = await readFile(f); r.setHeader('Content-Type', T[extname(f)] || 'text/plain'); r.end(d); } catch { r.statusCode = 404; r.end('404'); }
}).listen(process.env.PORT || 8123);
