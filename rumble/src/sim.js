// Pure game rules: no DOM, no three.js, so it runs in node too.
import { ROSTER } from './roster.js';
export const CARDS = {
  pips:    { name: 'Wurst Gang',   cost: 3, count: 3, hp: 220,  dmg: 60,  rate: 1.0, range: 0.5, speed: 2.2, r: 0.35 },
  brolly:  { name: 'Berlin Bear',cost: 4, count: 1, hp: 1300, dmg: 130, rate: 1.4, range: 0.6, speed: 1.3, r: 0.55 },
  slinger: { name: 'Prussian Archer',     cost: 3, count: 1, hp: 300,  dmg: 90,  rate: 1.1, range: 5.0, speed: 1.5, r: 0.4, shot: 'bolt', air: true },
  taxi:    { name: 'Trabi Rammer',  cost: 5, count: 1, hp: 1100, dmg: 220, rate: 1.5, range: 0.6, speed: 3.2, r: 0.7, towersOnly: true },
  drones:  { name: 'Pigeon Gang', cost: 3, count: 3, hp: 100,  dmg: 33,  rate: 0.9, range: 1.6, speed: 2.6, r: 0.3, flying: true, air: true, shot: 'bolt' },
  golem:   { name: 'Wall Golem',  cost: 6, count: 1, hp: 2900, dmg: 230, rate: 1.8, range: 0.7, speed: 1.0, r: 0.8, towersOnly: true },
  hydrant: { name: 'Street Pump',     cost: 4, count: 1, hp: 450,  dmg: 110, rate: 1.6, range: 4.0, speed: 1.2, r: 0.5, shot: 'glob', splash: 1.6 },
  zap:     { name: 'Tower Zap',   cost: 4, spell: true, dmg: 330, area: 2.6 },
};
for (const [id, c] of Object.entries(ROSTER)) CARDS[id] = c;
export const DECK = ['pips', 'brolly', 'slinger', 'taxi', 'drones', 'golem', 'hydrant', 'zap']; // starter deck
export const levelBoost = lvl => 1 + 0.08 * (lvl - 1);
export const RIVER = 1.0, BRIDGE_X = 5, HALF_W = 8.5, HALF_L = 14.5;
export const MATCH = 180, OVERTIME = 60;
export const TICK = 1 / 60;
const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
const RING = { 1: [[0, 0]], 2: [[0.8, 0], [-0.8, 0]], 3: [[0.8, 0], [-0.4, 0.6928], [-0.4, -0.6928]] };

export function createGame(seed = 1, { decks = [DECK, DECK], levels = [{}, {}] } = {}) {
  let s = seed >>> 0;
  const rand = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = { t: 0, rand, units: [], shots: [], events: [], nextId: 1, over: null, crowns: [0, 0], aiWait: 3, players: [], levels, played: 0 };
  for (let team = 0; team < 2; team++) {
    const q = decks[team].slice();
    for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    g.players.push({ energy: 5, hand: q.slice(0, 4), queue: q.slice(4) });
  }
  for (const team of [0, 1]) {
    const d = team === 0 ? 1 : -1;
    for (const x of [-BRIDGE_X, BRIDGE_X]) g.units.push(tower(g, team, x, 8.5 * d, false));
    g.units.push(tower(g, team, 0, 12.5 * d, true));
  }
  return g;
}
function tower(g, team, x, z, king) {
  return { id: g.nextId++, team, x, z, tower: true, king, hp: king ? 4000 : 2400, max: king ? 4000 : 2400,
    dmg: king ? 110 : 90, rate: king ? 1.0 : 0.8, range: king ? 6.5 : 7, r: king ? 1.4 : 1.1,
    air: true, shot: 'bolt', cd: 0, awake: !king, type: king ? 'king' : 'tower', face: team === 0 ? Math.PI : 0 };
}

export function canDeploy(g, team, key, x, z) {
  if (Math.abs(x) > HALF_W || Math.abs(z) > HALF_L) return false;
  if (CARDS[key].spell) return true;
  const d = team === 0 ? 1 : -1;
  for (const u of g.units) if (u.tower && len(u.x - x, u.z - z) < u.r + 0.3) return false;
  if (z * d > RIVER + 0.2) return true;
  // a fallen side tower opens up that lane
  const fallen = !g.units.some(u => u.tower && !u.king && u.team !== team && Math.sign(u.x) === Math.sign(x || 1));
  return fallen && z * d > -6;
}

export function play(g, team, slot, x, z) {
  const p = g.players[team], key = p.hand[slot], c = CARDS[key];
  if (g.over || !c || p.energy < c.cost || !canDeploy(g, team, key, x, z)) return false;
  p.energy -= c.cost;
  p.queue.push(key);
  p.hand[slot] = p.queue.shift();
  if (team === 0) g.played++;
  const k = levelBoost(g.levels[team][key] || 1);
  if (c.spell) { g.shots.push({ kind: 'zap', team, x, z, t: 0.6, dmg: c.dmg * k }); g.events.push({ e: 'charge', x, z, team }); return true; }
  for (let i = 0; i < c.count; i++) {
    const [ox, oz] = RING[c.count][i];
    g.units.push({ id: g.nextId++, team, type: key, x: x + ox, z: z + oz,
      hp: c.hp * k, max: c.hp * k, dmg: c.dmg * k, rate: c.rate, range: c.range, speed: c.speed, r: c.r * 1.25, air: c.air,
      flying: c.flying, shot: c.shot, splash: c.splash, towersOnly: c.towersOnly, cd: 0.5, spawn: 0.6,
      awake: true, face: team === 0 ? Math.PI : 0, moving: false });
  }
  g.events.push({ e: 'spawn', team, x, z });
  return true;
}

function hurt(g, u, dmg) {
  if (u.hp <= 0) return;
  u.hp -= dmg; u.hit = 0.15;
  if (u.king) u.awake = true;
  if (u.hp <= 0) {
    g.events.push({ e: u.tower ? 'towerDown' : 'die', team: u.team, x: u.x, z: u.z });
    if (!u.tower) return;
    const foe = 1 - u.team;
    g.crowns[foe] = u.king ? 3 : g.crowns[foe] + 1;
    if (u.king) g.over = { winner: foe };
    else for (const k of g.units) if (k.king && k.team === u.team) k.awake = true;
  }
}
const canHit = (a, b) => b.hp > 0 && b.team !== a.team && (!b.flying || a.air) && (!a.towersOnly || b.tower);

function target(g, u) {
  let best = null, bd = Infinity;
  for (const v of g.units) {
    if (!canHit(u, v)) continue;
    const d = len(v.x - u.x, v.z - u.z) - v.r;
    if (u.tower ? d > u.range : !v.tower && d > 6) continue;
    if (d < bd) { bd = d; best = v; }
  }
  return [best, bd];
}

export function step(g, dt) {
  if (g.over) return;
  g.t += dt;
  const fast = g.t > MATCH - 60 ? 2 : 1;
  for (const p of g.players) p.energy = Math.min(10, p.energy + dt * fast / 2.6);
  if (!g.pvp) ai(g, dt);
  for (const u of g.units) {
    if (u.hp <= 0) continue;
    u.hit = Math.max(0, (u.hit || 0) - dt);
    u.moving = false;
    if (u.spawn > 0) { u.spawn -= dt; continue; }
    u.cd -= dt;
    if (!u.awake) continue;
    const [v, d] = target(g, u);
    if (!v) continue;
    const inRange = d - (u.tower ? 0 : u.r) <= u.range;
    u.face = Math.atan2(v.x - u.x, v.z - u.z);
    if (inRange) {
      if (u.cd <= 0) {
        u.cd = u.rate; u.attack = g.t;
        g.events.push({ e: !u.shot ? 'hit' : u.tower ? 'cannon' : u.shot === 'glob' ? 'hydrant' : u.flying ? 'drones' : 'slinger', team: u.team });
        if (u.shot) g.shots.push({ kind: u.shot, team: u.team, x: u.x, z: u.z, y: u.tower ? 3.4 : u.flying ? 2.2 : 0.9, to: v, dmg: u.dmg, splash: u.splash });
        else hurt(g, v, u.dmg);
      }
    } else if (!u.tower) {
      let tx = v.x, tz = v.z;
      if (!u.flying && Math.sign(u.z) !== Math.sign(v.z) || !u.flying && Math.abs(u.z) < RIVER) {
        const bx = Math.abs(u.x - BRIDGE_X) < Math.abs(u.x + BRIDGE_X) ? BRIDGE_X : -BRIDGE_X;
        const side = Math.sign(u.z) || 1, dir = Math.sign(v.z - u.z) || -side;
        if (Math.abs(u.x - bx) > 0.6 && Math.abs(u.z) >= RIVER) { tx = bx; tz = -dir * (RIVER + 0.3); }
        else { tx = bx; tz = dir * (RIVER + 0.8); }
      }
      const l = len(tx - u.x, tz - u.z) || 1;
      u.x += (tx - u.x) / l * u.speed * dt;
      u.z += (tz - u.z) / l * u.speed * dt;
      u.face = Math.atan2(tx - u.x, tz - u.z);
      u.moving = true;
    }
  }
  // keep bodies from stacking
  for (let i = 0; i < g.units.length; i++) {
    const a = g.units[i];
    for (let j = i + 1; j < g.units.length; j++) {
      const b = g.units[j];
      if (!!a.flying !== !!b.flying) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = len(dx, dz) || 0.01, o = a.r + b.r - d;
      if (o <= 0 || (a.tower && b.tower)) continue;
      const wa = a.tower ? 0 : b.tower ? 1 : b.r / (a.r + b.r), wb = a.tower ? 1 : b.tower ? 0 : 1 - wa;
      a.x -= dx / d * o * wa; a.z -= dz / d * o * wa;
      b.x += dx / d * o * wb; b.z += dz / d * o * wb;
    }
    if (!a.tower && !a.flying && Math.abs(a.z) < RIVER && Math.abs(Math.abs(a.x) - BRIDGE_X) > 0.9) {
      if (Math.abs(Math.abs(a.x) - BRIDGE_X) < 1.6) a.x = Math.sign(a.x) * (BRIDGE_X + Math.sign(Math.abs(a.x) - BRIDGE_X) * 0.9);
      else a.z = (Math.sign(a.z) || 1) * RIVER;
    }
    if (!a.tower) a.x = Math.max(-HALF_W, Math.min(HALF_W, a.x));
  }
  for (const s of g.shots) {
    if (s.kind === 'zap') {
      s.t -= dt;
      if (s.t <= 0) {
        for (const v of g.units) if (v.team !== s.team && len(v.x - s.x, v.z - s.z) < CARDS.zap.area + v.r) hurt(g, v, s.dmg * (v.tower ? 0.4 : 1));
        g.events.push({ e: 'zap', x: s.x, z: s.z, team: s.team }); s.done = true;
      }
      continue;
    }
    const v = s.to, ty = v.flying ? 2.2 : 0.8;
    const dx = v.x - s.x, dy = ty - s.y, dz = v.z - s.z, d = len(dx, dy, dz), sp = (s.kind === 'glob' ? 9 : 16) * dt;
    if (d <= sp + v.r * 0.5) {
      s.done = true;
      if (s.splash) { for (const w of g.units) if (w.team !== s.team && !w.flying && len(w.x - v.x, w.z - v.z) < s.splash + w.r) hurt(g, w, s.dmg); g.events.push({ e: 'splash', x: v.x, z: v.z }); }
      else hurt(g, v, s.dmg);
    } else { s.x += dx / d * sp; s.y += dy / d * sp; s.z += dz / d * sp; }
  }
  g.shots = g.shots.filter(s => !s.done);
  g.units = g.units.filter(u => u.hp > 0);
  if (!g.over && g.t >= MATCH) {
    const [a, b] = g.crowns;
    if (a !== b) g.over = { winner: a > b ? 0 : 1 };
    else if (g.t >= MATCH + OVERTIME) {
      const low = t => Math.min(...g.units.filter(u => u.tower && u.team === t).map(u => u.hp / u.max));
      const d = low(0) - low(1);
      g.over = { winner: Math.abs(d) < 0.01 ? -1 : d > 0 ? 0 : 1 };
    }
  }
}

function ai(g, dt, team = 1) {
  g.aiWait -= dt;
  if (g.aiWait > 0) return;
  g.aiWait = 0.6 + g.rand() * 0.9;
  autoPlay(g, team);
}
export function autoPlay(g, team) {
  const p = g.players[team], d = team === 0 ? 1 : -1;
  const threats = g.units.filter(u => u.team !== team && !u.tower && u.z * d > -1);
  if (!threats.length && p.energy < 7.5) return;
  const affordable = p.hand.map((k, i) => [k, i]).filter(([k]) => CARDS[k].cost <= p.energy);
  if (!affordable.length) return;
  const zap = affordable.find(([k]) => k === 'zap');
  if (zap) for (const u of g.units) {
    if (u.team === team || u.tower) continue;
    if (g.units.filter(v => v.team !== team && !v.tower && len(v.x - u.x, v.z - u.z) < 2).length >= 3) return void play(g, team, zap[1], u.x, u.z);
  }
  const troops = affordable.filter(([k]) => k !== 'zap');
  if (!troops.length) return;
  const [, slot] = troops[Math.floor(g.rand() * troops.length)];
  if (threats.length) {
    const t = threats.reduce((a, b) => (a.z * d > b.z * d ? a : b));
    play(g, team, slot, t.x * 0.8, d * Math.min(11, Math.max(2, Math.abs(t.z) + 2)));
  } else {
    const lane = g.rand() < 0.5 ? -1 : 1;
    play(g, team, slot, lane * (BRIDGE_X + g.rand() - 0.5), d * (2 + g.rand() * 6));
  }
}
