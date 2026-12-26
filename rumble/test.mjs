import assert from 'node:assert';
import { createGame, step, play, autoPlay, canDeploy, CARDS } from './src/sim.js';
let wins = [0, 0, 0], len = 0;
for (let seed = 1; seed <= 200; seed++) {
  const g = createGame(seed);
  let wait = 0;
  while (!g.over) {
    if ((wait -= 1 / 30) <= 0) { wait = 1; autoPlay(g, 0); }
    step(g, 1 / 30);
    g.events.length = 0;
    for (const u of g.units) assert(Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.hp), 'bad number');
    for (const p of g.players) assert(p.energy >= 0 && p.energy <= 10 && p.hand.length === 4);
    assert(g.t < 300, 'match never ends');
  }
  wins[g.over.winner + 1]++; len += g.t;
}
const g = createGame(1);
assert(!canDeploy(g, 0, 'pips', 0, -5), 'cannot drop on enemy half');
assert(canDeploy(g, 0, 'zap', 0, -5), 'spell goes anywhere');
g.players[0].energy = 0;
assert(!play(g, 0, 0, 0, 5), 'no energy, no play');
console.log('ok. draws/you/ai =', wins.join('/'), 'avg seconds', (len / 200).toFixed(0));
