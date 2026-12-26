import assert from 'node:assert';
import { createGame, step, play, autoPlay, canDeploy, CARDS } from './src/sim.js';
import * as M from './src/meta.js';
import { ABILITY } from './src/abilities.js';

const ids = Object.keys(CARDS);
assert.equal(ids.filter(i => !CARDS[i].spell).length, 50, '50 characters');
assert(ids.every(i => ABILITY[i]?.text), 'every card has an ability');
const effect = i => JSON.stringify({ ...ABILITY[i], text: 0 });
assert.equal(new Set(ids.map(effect)).size, ids.length, 'no two abilities are the same');

let s = 99; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
const deck = () => { const p = ids.slice(), d = []; while (d.length < 8) d.push(p.splice(Math.floor(rand() * p.length), 1)[0]); return d; };
const stat = {}; let wins = [0, 0, 0], len = 0;
const N = 2000;
for (let seed = 1; seed <= N; seed++) {
  const decks = [deck(), deck()];
  const g = createGame(seed, { decks });
  let wait = 0;
  while (!g.over) {
    if ((wait -= 1 / 20) <= 0) { wait = 1; autoPlay(g, 0); }
    step(g, 1 / 20);
    g.events.length = 0;
    for (const u of g.units) assert(Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.hp), 'bad number');
    assert(g.t < 300, 'match never ends');
  }
  wins[g.over.winner + 1]++; len += g.t;
  if (g.over.winner >= 0) for (const t of [0, 1]) for (const c of decks[t]) { const x = (stat[c] ||= [0, 0]); x[0] += g.over.winner === t; x[1]++; }
}
const rates = Object.entries(stat).map(([c, [w, n]]) => [c, Math.round(100 * w / n)]).sort((a, b) => b[1] - a[1]);
console.log('draws/you/ai =', wins.join('/'), 'avg seconds', (len / N).toFixed(0));
console.log('strongest', rates.slice(0, 5).join(' '), '| weakest', rates.slice(-5).join(' '));

const g = createGame(1);
assert(!canDeploy(g, 0, 'pips', 0, -5), 'cannot drop on enemy half');
assert(canDeploy(g, 0, 'zap', 0, -5), 'spell goes anywhere');
g.players[0].energy = 0;
assert(!play(g, 0, 0, 0, 5), 'no energy, no play');

// progression rules
const m = M.fresh();
M.refreshQuests(m, '2026-12-26');
assert.equal(new Set(m.quests.list.map(q => q.id)).size, 3, 'three different quests');
assert(M.claimDaily(m, '2026-12-26', rand), 'daily');
assert(!M.claimDaily(m, '2026-12-26', rand), 'only once a day');
M.claimDaily(m, '2026-12-27', rand); assert.equal(m.daily.n, 1, 'streak grows');
M.claimDaily(m, '2026-12-30', rand); assert.equal(m.daily.n, 0, 'missed day resets');
assert(!M.upgrade(m, 'pips'), 'needs copies');
m.cards.pips.copies = 2; m.coins = 50; assert(M.upgrade(m, 'pips') && m.cards.pips.lvl === 2 && m.coins === 0, 'upgrade');
m.gems = 0; m.chests = [{ type: 'wood' }];
assert(M.openChest(m, 0, rand).cards.length === 2 && !m.chests.length, 'opens instantly and free');
m.gems = 10000; for (let i = 0; i < 300; i++) M.buyChest(m, 'gold', rand);
assert.equal(Object.keys(m.cards).length <= ids.length, true);
assert(m.gems >= 0 && m.coins >= 0);
for (let i = 0; i < 200; i++) { const r = M.rival(m, rand); assert.equal(new Set(r.deck).size, 8, 'rival deck'); }
const t0 = m.trophies; M.finishMatch(m, { winner: 1, crowns: 0, played: 3 }, rand); assert(m.trophies >= 0 && m.trophies <= t0, 'no negative trophies');
// chests can be earned in several ways
const n = M.fresh(); n.chests = []; M.refreshQuests(n, '2026-12-26');
const why = [];
for (let i = 0; i < 6; i++) why.push(...M.finishMatch(n, { winner: 0, crowns: 2, played: 5 }, rand).bonus.map(b => b.why));
for (const word of ['crowns', 'wins in a row', 'matches played', 'Reached', 'Player level']) assert(why.some(w => w.includes(word)), 'bonus chest: ' + word);
for (const q of n.quests.list) q.n = 99;
const got = [0, 1, 2].map(i => M.claimQuest(n, i)).map(r => r.chest);
assert.deepEqual(got, [null, null, 'silver'], 'chest for clearing the quests');
console.log('ok:', Object.keys(m.cards).length, 'cards reachable through chests');
