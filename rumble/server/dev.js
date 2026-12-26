// Local copy of the hosted game: `node server/dev.js`, then open http://localhost:8787
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { handle } from './game.js';
import { memoryStore } from './store.js';

const store = memoryStore();
createServer(async (req, res) => {
  if (req.url.startsWith('/api/game')) {
    let raw = '';
    for await (const chunk of req) if ((raw += chunk).length > 4000) return req.destroy();
    let status = 200, out;
    try { out = await handle(store, JSON.parse(raw), { ip: 'local' }); }
    catch (e) { status = e.status || 500; out = { error: e.message }; }
    res.writeHead(status, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(out));
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(await readFile(new URL('../dist/index.html', import.meta.url)));
}).listen(Number(process.env.PORT) || 8787);
