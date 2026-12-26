// Nudges each card's strength until simulated win rates sit near 50%. Writes POWER into src/abilities.js.
import { readFile, writeFile } from 'node:fs/promises';
import { createGame, step, autoPlay, CARDS } from './src/sim.js';
import { POWER } from './src/abilities.js';
const ids = Object.keys(CARDS);
let s = 7; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
const deck = () => { const p = ids.slice(), d = []; while (d.length < 8) d.push(p.splice(Math.floor(rand() * p.length), 1)[0]); return d; };
for (let round = 0; round < Number(process.argv[2] || 8); round++) {
  const stat = {};
  for (let m = 0; m < 1200; m++) {
    const decks = [deck(), deck()], g = createGame(round * 5000 + m + 1, { decks });
    let wait = 0;
    while (!g.over) { if ((wait -= 1 / 20) <= 0) { wait = 1; autoPlay(g, 0); } step(g, 1 / 20); g.events.length = 0; }
    if (g.over.winner >= 0) for (const t of [0, 1]) for (const c of decks[t]) { const x = (stat[c] ||= [0, 0]); x[0] += g.over.winner === t; x[1]++; }
  }
  let off = 0;
  for (const [c, [w, n]] of Object.entries(stat)) { const rate = w / n; off = Math.max(off, Math.abs(rate - 0.5)); POWER[c] = Math.min(2, Math.max(0.45, (POWER[c] || 1) * (1 - (rate - 0.5) * 1.3))); }
  console.log('round', round, 'worst gap', (off * 100).toFixed(1));
  // save after every round, so stopping early keeps the progress
  const text = Object.entries(POWER).map(([k, v]) => `${k}: ${v.toFixed(2)}`).join(', ');
  const file = await readFile('src/abilities.js', 'utf8');
  await writeFile('src/abilities.js', file.replace(/export const POWER = \{.*\};/, `export const POWER = { ${text} };`));
}
