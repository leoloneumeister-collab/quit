// Pure game rules: no DOM, no three.js, so it runs in node too.
import { ROSTER } from './roster.js';
import { ABILITY, POWER } from './abilities.js';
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
const NONE = {};
export const abilityOf = u => (u.tower || u.mini ? NONE : ABILITY[u.type] || NONE);
for (const [id, a] of Object.entries(ABILITY)) { if (a.count) CARDS[id].count = a.count; }
export const RIVER = 1.0, BRIDGE_X = 5, HALF_W = 8.5, HALF_L = 14.5;
export const MATCH = 180, OVERTIME = 60;
export const TICK = 1 / 60;
const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
const RING = { 1: [[0, 0]], 2: [[0.8, 0], [-0.8, 0]], 3: [[0.8, 0], [-0.4, 0.6928], [-0.4, -0.6928]], 5: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] };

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
  if (ABILITY[key]?.anywhere || z * d > RIVER + 0.2) return true;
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
  if (c.spell) { g.shots.push({ kind: 'zap', team, x, z, t: 0.6, dmg: c.dmg * k * (POWER[key] || 1) }); g.events.push({ e: 'charge', x, z, team }); return true; }
  for (let i = 0; i < c.count; i++) spawnUnit(g, team, key, x + RING[c.count][i][0], z + RING[c.count][i][1], k);
  g.events.push({ e: 'spawn', team, x, z });
  return true;
}

export function spawnUnit(g, team, key, x, z, k = 1, mini = null) {
  const c = CARDS[key], a = mini ? NONE : ABILITY[key] || NONE, p = k * (POWER[key] || 1);
  const hp = c.hp * p * (mini?.hp || 1);
  const u = { id: g.nextId++, team, type: key, x: Math.max(-HALF_W, Math.min(HALF_W, x)), z, hp, max: hp, dmg: c.dmg * p * (mini?.dmg || 1), rate: c.rate,
    range: c.range, speed: c.speed, r: c.r * (mini ? 0.85 : 1.25), air: c.air, flying: c.flying, shot: c.shot, splash: c.splash, towersOnly: c.towersOnly,
    cd: 0.5, spawn: 0.6, awake: true, face: team === 0 ? Math.PI : 0, moving: false, mini: !!mini,
    stun: 0, slowT: 0, weakT: 0, burnT: 0, burn: 0, shield: (a.shield || 0) * k, hidden: !!a.stealth, age: 0, timer: 0, hits: 0, taken: 0, run: 0, fury: 1, haste: 1, chill: 1 };
  g.units.push(u);
  return u;
}
const fx = (g, kind, u, r = 1) => g.events.push({ e: 'fx', kind, x: u.x, z: u.z, r });
const near = (a, b, r) => len(a.x - b.x, a.z - b.z) < r + b.r;

// src is the attacking unit (null for spells, burns and the like)
function hurt(g, u, dmg, src) {
  if (u.hp <= 0) return;
  const a = abilityOf(u), s = src ? abilityOf(src) : NONE;
  if (a.dodge && ++u.taken % a.dodge === 0) return fx(g, 'dodge', u);
  if (a.wall && u.taken < a.wall) { u.taken++; return fx(g, 'shield', u); }
  if (a.towerArmor && src?.tower) dmg *= a.towerArmor;
  if (s.siege && u.tower) dmg *= s.siege;
  if (s.execute && u.hp < u.max * 0.5) dmg *= s.execute;
  if (u.shield > 0) { const soak = Math.min(u.shield, dmg); u.shield -= soak; dmg -= soak; }
  u.hp -= dmg; u.hit = 0.15;
  if (a.thorns && src && !src.shot && !src.tower) hurt(g, src, a.thorns, null);
  if (u.king) u.awake = true;
  if (u.hp <= 0) die(g, u);
}
function die(g, u) {
  g.events.push({ e: u.tower ? 'towerDown' : 'die', team: u.team, x: u.x, z: u.z });
  if (u.tower) {
    const foe = 1 - u.team;
    g.crowns[foe] = u.king ? 3 : g.crowns[foe] + 1;
    if (u.king) g.over = { winner: foe };
    else for (const k of g.units) if (k.king && k.team === u.team) k.awake = true;
    return;
  }
  const a = abilityOf(u);
  if (a.death) burst(g, u, a.death);
  if (a.deathMana) g.players[u.team].energy = Math.min(10, g.players[u.team].energy + a.deathMana);
  if (a.split) for (let i = 0; i < a.split.n; i++) spawnUnit(g, u.team, a.split.key, u.x + RING[a.split.n][i][0], u.z + RING[a.split.n][i][1], 1, a.split).spawn = 0.35;
}
function push(u, from, dist) {
  if (u.tower) return;
  const dx = u.x - from.x, dz = u.z - from.z, d = len(dx, dz) || 1;
  u.x = Math.max(-HALF_W, Math.min(HALF_W, u.x + dx / d * dist)); u.z = Math.max(-HALF_L, Math.min(HALF_L, u.z + dz / d * dist)); u.run = 0;
}
// an effect around a unit: on arrival or when it falls
function burst(g, u, e) {
  fx(g, e.heal ? 'heal' : e.stun ? 'stun' : e.slow ? 'slow' : 'boom', u, e.r);
  for (const v of g.units) {
    if (v === u || v.hp <= 0 || !near(u, v, e.r)) continue;
    if (e.heal) { if (v.team === u.team && !v.tower) v.hp = Math.min(v.max, v.hp + e.heal); continue; }
    if (v.team === u.team) continue;
    if (e.stun && !v.tower) v.stun = Math.max(v.stun, e.stun);
    if (e.slow && !v.tower) v.slowT = Math.max(v.slowT, e.slow);
    if (e.push) push(v, u, e.push);
    if (e.dmg) hurt(g, v, e.dmg, null);
  }
}
const canHit = (a, b) => b.hp > 0 && b.team !== a.team && !b.hidden && (!b.flying || a.air) && (!a.towersOnly || b.tower) && !(a.tower && b.age < abilityOf(b).sneak);

function target(g, u, skip) {
  let best = null, bd = Infinity;
  for (const v of g.units) {
    if (v === skip || !canHit(u, v)) continue;
    const d = len(v.x - u.x, v.z - u.z) - v.r;
    if (u.tower ? d > u.range : !v.tower && d > 6) continue;
    if (d < bd) { bd = d; best = v; }
  }
  return [best, bd];
}
// what a landed attack does, beyond its damage
function land(g, src, v, dmg) {
  const a = abilityOf(src);
  hurt(g, v, dmg, src);
  if (!v.tower) {
    if (a.slow) v.slowT = a.slow;
    if (a.weaken) v.weakT = a.weaken;
    if (a.burn) { v.burnT = a.burn.s; v.burn = a.burn.dps; }
    if (a.push) push(v, src, a.push);
    if (a.flash && src.hits === 1) { v.stun = a.flash; fx(g, 'stun', v); }
    if (a.stunEvery && src.hits % a.stunEvery.every === 0) { v.stun = a.stunEvery.s; fx(g, 'stun', v); }
  } else if (a.burn) { v.burnT = a.burn.s; v.burn = a.burn.dps * 0.4; }
  if (a.leech) src.hp = Math.min(src.max, src.hp + dmg * a.leech);
  if (a.steal) g.players[v.team].energy = Math.max(0, g.players[v.team].energy - a.steal);
}
function attack(g, u, v) {
  const a = abilityOf(u);
  u.hits++; u.attack = g.t; u.hidden = false;
  let dmg = u.dmg * u.fury;
  if (a.crit && u.hits % a.crit.every === 0) { dmg *= a.crit.x; fx(g, 'crit', v); }
  if (a.ramp) { u.streak = u.last === v.id ? Math.min(6, (u.streak || 0) + 1) : 0; u.last = v.id; dmg *= 1 + a.ramp * u.streak; }
  if (a.charge && u.run >= a.charge.after) { dmg *= a.charge.x; u.run = 0; fx(g, 'boom', v, 1.4); }
  g.events.push({ e: !u.shot ? 'hit' : u.tower ? 'cannon' : u.shot === 'glob' ? 'hydrant' : u.flying ? 'drones' : 'slinger', team: u.team });
  let splash = u.splash;
  if (a.grenade && u.hits % a.grenade.every === 0) { splash = a.grenade.r; dmg *= a.grenade.x; }
  const shoot = (to, d) => g.shots.push({ kind: splash ? 'glob' : u.shot, team: u.team, x: u.x, z: u.z, y: u.tower ? 3.4 : u.flying ? 2.2 : 0.9, to, dmg: d, splash, by: u });
  if (a.pierce) {                                   // everything on the line to the target
    const dx = v.x - u.x, dz = v.z - u.z, l = len(dx, dz) || 1;
    for (const w of g.units) {
      if (w === v || !canHit(u, w)) continue;
      const along = ((w.x - u.x) * dx + (w.z - u.z) * dz) / l, off = Math.abs((w.x - u.x) * dz - (w.z - u.z) * dx) / l;
      if (along > 0 && along < l + a.pierce && off < w.r + 0.3) land(g, u, w, dmg);
    }
  }
  if (a.cleave) { fx(g, 'boom', u, a.cleave); for (const w of g.units) if (w !== v && w.team !== u.team && w.hp > 0 && !w.hidden && !w.flying && near(u, w, a.cleave)) land(g, u, w, dmg); }
  if (u.shot) {
    shoot(v, dmg);
    if (a.multi) { const [other] = target(g, u, v); if (other) shoot(other, dmg * 0.8); }
  } else land(g, u, v, dmg);
}
// auras, timers and conditions that change every tick
function effects(g, dt) {
  for (const u of g.units) { u.fury = 1; u.haste = 1; u.chill = 1; }
  for (const u of g.units) {
    const a = abilityOf(u).aura;
    if (!a || u.hp <= 0 || u.spawn > 0) continue;
    for (const v of g.units) {
      if (v === u || v.tower || !near(u, v, a.r)) continue;
      if (v.team === u.team) { if (a.haste) v.haste = a.haste; if (a.fury) v.fury = a.fury; }
      else { if (a.chill) v.chill = a.chill; if (a.grind && !v.flying) hurt(g, v, a.grind * dt, null); }
    }
  }
  for (const u of g.units) {
    if (u.tower) { if (u.burnT > 0) { u.burnT -= dt; hurt(g, u, u.burn * dt, null); } continue; }
    if (u.hp <= 0) continue;
    u.age += dt;
    u.stun = Math.max(0, u.stun - dt); u.slowT = Math.max(0, u.slowT - dt); u.weakT = Math.max(0, u.weakT - dt);
    if (u.burnT > 0) { u.burnT -= dt; hurt(g, u, u.burn * dt, null); }
    const a = abilityOf(u);
    if (a.regen) u.hp = Math.min(u.max, u.hp + a.regen * dt);
    const e = a.every;
    if (!e || u.spawn > 0 || u.stun > 0 || (u.timer += dt) < e.s) continue;
    u.timer = 0;
    if (e.mana) { g.players[u.team].energy = Math.min(10, g.players[u.team].energy + e.mana); fx(g, 'mana', u); }
    if (e.spawn) spawnUnit(g, u.team, e.spawn.key, u.x, u.z - (u.team === 0 ? -1 : 1), 1, e.spawn);
    if (e.heal || e.shield) {
      fx(g, e.heal ? 'heal' : 'shield', u, e.r);
      for (const v of g.units) {
        if (v.team !== u.team || v.tower || v.hp <= 0 || !near(u, v, e.r)) continue;
        if (e.heal) v.hp = Math.min(v.max, v.hp + e.heal); else v.shield = Math.max(v.shield, e.shield);
      }
    }
  }
}

export function step(g, dt) {
  if (g.over) return;
  g.t += dt;
  const fast = g.t > MATCH - 60 ? 2 : 1;
  for (const p of g.players) p.energy = Math.min(10, p.energy + dt * fast / 2.6);
  if (!g.pvp) ai(g, dt);
  effects(g, dt);
  for (const u of g.units) {
    if (u.hp <= 0) continue;
    u.hit = Math.max(0, (u.hit || 0) - dt);
    u.moving = false;
    const a = abilityOf(u);
    if (u.spawn > 0) { u.spawn -= dt; if (u.spawn <= 0 && a.arrive) burst(g, u, a.arrive); continue; }
    if (u.stun > 0) continue;
    u.cd -= dt * (u.weakT > 0 ? 0.6 : 1) * (a.enrage && u.hp < u.max * 0.5 ? a.enrage : 1) * (a.combo ? 1 + a.combo * Math.min(8, u.hits) : 1);
    if (!u.awake) continue;
    const [v, d] = target(g, u);
    if (!v) continue;
    const inRange = d - (u.tower ? 0 : u.r) <= u.range;
    u.face = Math.atan2(v.x - u.x, v.z - u.z);
    if (inRange) {
      if (u.cd <= 0) { u.cd = u.rate; attack(g, u, v); }
    } else if (!u.tower) {
      let tx = v.x, tz = v.z;
      const over = u.flying || a.jump;
      if (!over && (Math.sign(u.z) !== Math.sign(v.z) || Math.abs(u.z) < RIVER)) {
        const bx = Math.abs(u.x - BRIDGE_X) < Math.abs(u.x + BRIDGE_X) ? BRIDGE_X : -BRIDGE_X;
        const side = Math.sign(u.z) || 1, dir = Math.sign(v.z - u.z) || -side;
        if (Math.abs(u.x - bx) > 0.6 && Math.abs(u.z) >= RIVER) { tx = bx; tz = -dir * (RIVER + 0.3); }
        else { tx = bx; tz = dir * (RIVER + 0.8); }
      }
      let speed = u.speed * u.haste * u.chill * (u.slowT > 0 ? 0.55 : 1);
      if (a.charge && u.run >= a.charge.after) speed *= a.charge.speed;
      const l = len(tx - u.x, tz - u.z) || 1;
      u.x += (tx - u.x) / l * speed * dt;
      u.z += (tz - u.z) / l * speed * dt;
      u.face = Math.atan2(tx - u.x, tz - u.z);
      u.moving = true; u.run += dt;
      if (a.trample) for (const w of g.units) if (!w.tower && !w.flying && w.team !== u.team && w.hp > 0 && len(w.x - u.x, w.z - u.z) < u.r + w.r + 0.4) { hurt(g, w, a.trample * dt, null); push(w, u, 3 * dt); }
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
    if (!a.tower && !a.flying && !abilityOf(a).jump && Math.abs(a.z) < RIVER && Math.abs(Math.abs(a.x) - BRIDGE_X) > 0.9) {
      if (Math.abs(Math.abs(a.x) - BRIDGE_X) < 1.6) a.x = Math.sign(a.x) * (BRIDGE_X + Math.sign(Math.abs(a.x) - BRIDGE_X) * 0.9);
      else a.z = (Math.sign(a.z) || 1) * RIVER;
    }
    if (!a.tower) a.x = Math.max(-HALF_W, Math.min(HALF_W, a.x));
  }
  for (const s of g.shots) {
    if (s.kind === 'zap') {
      s.t -= dt;
      if (s.t <= 0) {
        for (const v of g.units) if (v.team !== s.team && len(v.x - s.x, v.z - s.z) < CARDS.zap.area + v.r) { if (!v.tower) v.stun = ABILITY.zap.stun; hurt(g, v, s.dmg * (v.tower ? 0.4 : 1), null); }
        g.events.push({ e: 'zap', x: s.x, z: s.z, team: s.team }); s.done = true;
      }
      continue;
    }
    const v = s.to, ty = v.flying ? 2.2 : 0.8;
    const dx = v.x - s.x, dy = ty - s.y, dz = v.z - s.z, d = len(dx, dy, dz), sp = (s.kind === 'glob' ? 9 : 16) * dt;
    if (d <= sp + v.r * 0.5) {
      s.done = true;
      if (s.splash) { for (const w of g.units) if (w.team !== s.team && !w.flying && len(w.x - v.x, w.z - v.z) < s.splash + w.r) land(g, s.by, w, s.dmg); g.events.push({ e: 'splash', x: v.x, z: v.z }); }
      else {
        land(g, s.by, v, s.dmg);
        const hop = abilityOf(s.by).chain;
        if (hop && !s.hopped) {
          const next = g.units.find(w => w !== v && w.hp > 0 && w.team !== s.team && !w.hidden && len(w.x - v.x, w.z - v.z) < hop);
          if (next) g.shots.push({ ...s, done: false, hopped: true, x: v.x, z: v.z, y: ty, to: next, dmg: s.dmg * 0.7 });
        }
      }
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
