// Both phones and the server run the same match from the same list of commands. No DOM.
import { createGame, step, play, TICK } from './sim.js';

export function newMatch(room) {
  const g = createGame(room.seed, { decks: room.decks });
  g.pvp = true;
  return { g, tick: 0, next: 0 };
}
// run the match up to `tick`, applying each command just before its tick
export function advance(m, cmds, tick, onStep) {
  while (m.tick < tick && !m.g.over) {
    while (m.next < cmds.length && cmds[m.next].tick <= m.tick) {
      const c = cmds[m.next++];
      if (c.kind === 'leave') m.g.over ||= { winner: 1 - c.team, left: true };
      else play(m.g, c.team, c.slot, c.x, c.z);
    }
    if (m.g.over) break;
    step(m.g, TICK);
    m.tick++;
    onStep?.(m.g);
    if (!onStep) m.g.events.length = 0;
  }
  return m;
}
// commands are stored in arrival order, which can differ slightly from tick order
export const inOrder = list => list.map((c, i) => [c, i]).sort((a, b) => a[0].tick - b[0].tick || a[1] - b[1]).map(x => x[0]);

// the second player sees the board turned around, with themselves at the bottom in red
export function mirror(cache, g) {
  const flip = o => {
    let v = cache.get(o);
    if (!v) cache.set(o, v = {});
    Object.assign(v, o, { x: -o.x, z: -o.z, team: 1 - o.team });
    if (o.face !== undefined) v.face = o.face + Math.PI;
    return v;
  };
  const units = g.units.map(flip);
  const shots = g.shots.map(s => { const v = flip(s); if (s.to) v.to = flip(s.to); return v; });
  return { t: g.t, units, shots, crowns: [g.crowns[1], g.crowns[0]] };
}
export const flipEvent = e => ({ ...e, ...(e.x === undefined ? {} : { x: -e.x, z: -e.z }), ...(e.team === undefined ? {} : { team: 1 - e.team }) });
