// each ability must visibly change what happens: run a small duel with and without it
import assert from 'node:assert';
import { createGame, step, spawnUnit, CARDS } from './src/sim.js';
import { ABILITY } from './src/abilities.js';

// three situations: enemies right next to you, enemies approaching, and a free run at a tower
const SCENES = [
  { foes: ['bouncer', 'slinger', 'pips', 'drones'], z: 1.6 },
  { foes: ['bouncer', 'slinger', 'pips', 'drones'], z: -2 },
  { foes: [], z: 0 },
  { foes: ['bouncer', 'bouncer', 'pips', 'brolly'], z: 1.6, tough: 8 },   // a long brawl
  { foes: ['bouncer', 'bouncer', 'brolly'], z: -8.5, tough: 8, alone: true },   // defenders at their tower
];
function run(id, scene) {
  const g = createGame(3); g.pvp = true;
  spawnUnit(g, 0, id, -5, scene.foes.length && !scene.alone ? 3 : -5);
  const friend = id === 'brolly' ? 'golem' : 'brolly';
  if (scene.foes.length && !scene.alone) spawnUnit(g, 0, friend, -4, 4);
  scene.foes.forEach((f, i) => spawnUnit(g, 1, f, -5 + i * 0.7, scene.z - i * 0.3));
  if (scene.tough) for (const u of g.units) if (!u.tower) { u.hp *= scene.tough; u.max *= scene.tough; }
  const seen = [];
  for (let t = 0; t < 60 * 40 && !g.over; t++) {
    if (t % 30 === 0) seen.push(g.units.map(u => [u.team, Math.round(u.x * 9), Math.round(u.z * 9), Math.round(u.hp), Math.round(u.shield || 0), u.type]).join(';'), g.players.map(p => p.energy.toFixed(2)).join());
    step(g, 1 / 60);
    g.events.length = 0;
    if (t === 200 || t === 900) for (const u of g.units) if (u.team === 0 && !u.tower) u.hp = Math.min(u.hp, u.max * 0.3);   // wounded, so heals and rage show
    if (t === 120 && scene.tough) for (const u of g.units) if (u.team === 1 && !u.tower) u.hp = Math.min(u.hp, u.max * 0.4);   // wounded enemies
    if (t === 100) g.players.forEach(p => (p.energy = 3));   // room for mana abilities to show
  }
  return seen.join('|');
}
const dead = [];
for (const id of Object.keys(ABILITY)) {
  if (CARDS[id].spell || ABILITY[id].anywhere || ABILITY[id].count) continue;   // checked by the rules test
  const real = ABILITY[id], on = SCENES.map(sc => run(id, sc));
  ABILITY[id] = { text: real.text };
  const off = SCENES.map(sc => run(id, sc));
  ABILITY[id] = real;
  if (on.every((x, i) => x === off[i])) dead.push(id);
}
assert.deepEqual(dead, [], 'abilities with no effect');
console.log('ok: every ability changes the fight');
