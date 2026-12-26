import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// each model is one merged, vertex-coloured geometry: one draw call per unit
const col = new THREE.Color();
function part(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z);
  col.set(hex);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
const ball = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s - 3));
const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);

export const TEAM = [
  { main: '#ff3b2f', dark: '#a81f22', trim: '#ffd9a0' }, // you: signal red
  { main: '#7b6cff', dark: '#3d338f', trim: '#cfd6ff' }, // rival: violet
];
const SKIN = '#f0c29a', INK = '#1c1d28', METAL = '#8b93a5', GLOW = '#fff2b0';

const eyes = (y, z, gap = 0.12, r = 0.05) => [part(ball(r, 8), INK, -gap, y, z), part(ball(r, 8), INK, gap, y, z)];
const legs = (hex, h = 0.3, gap = 0.14) => [part(box(0.16, h, 0.18), hex, -gap, h / 2, 0), part(box(0.16, h, 0.18), hex, gap, h / 2, 0)];

const BUILD = {
  pips: t => [...legs(INK, 0.22, 0.1), part(ball(0.3), t.main, 0, 0.48, 0), part(ball(0.2), SKIN, 0, 0.82, 0.05),
    part(cone(0.22, 0.28), t.main, 0, 1.06, 0.02), ...eyes(0.84, 0.23, 0.07, 0.035), part(box(0.07, 0.07, 0.5), METAL, 0.34, 0.5, 0.2)],
  brolly: t => [...legs(INK, 0.35, 0.2), part(cyl(0.34, 0.42, 0.75), t.dark, 0, 0.72, 0), part(ball(0.27), SKIN, 0, 1.32, 0),
    part(cyl(0.035, 0.035, 1.6), METAL, 0.42, 1.2, 0), part(cone(0.8, 0.42, 8), t.main, 0.3, 2.05, 0), part(ball(0.07), t.trim, 0.3, 2.3, 0), ...eyes(1.35, 0.25)],
  slinger: t => [...legs(t.dark), part(cyl(0.2, 0.32, 0.6), t.main, 0, 0.6, 0), part(ball(0.23), SKIN, 0, 1.12, 0),
    part(ball(0.25), t.dark, 0, 1.2, -0.05), ...eyes(1.12, 0.22, 0.08, 0.04),
    part(box(0.1, 0.55, 0.1), '#8a5a3b', 0.3, 0.75, 0.3), part(box(0.35, 0.07, 0.07), '#8a5a3b', 0.3, 1.05, 0.3), part(ball(0.09), GLOW, 0.3, 1.1, 0.34)],
  taxi: t => [part(box(1.05, 0.42, 1.7), t.main, 0, 0.48, 0), part(box(0.92, 0.38, 0.85), t.main, 0, 0.87, -0.12),
    part(box(0.94, 0.26, 0.6), '#23344d', 0, 0.9, -0.12), part(box(0.8, 0.27, 0.87), '#23344d', 0, 0.9, -0.12), part(box(0.46, 0.18, 0.24), GLOW, 0, 1.15, -0.12),
    ...[-0.52, 0.52].flatMap(x => [-0.55, 0.55].map(z => part(cyl(0.25, 0.25, 0.2), INK, x, 0.25, z, 0, 0, Math.PI / 2))),
    part(box(0.22, 0.12, 0.06), GLOW, -0.33, 0.52, 0.86), part(box(0.22, 0.12, 0.06), GLOW, 0.33, 0.52, 0.86), part(box(1.15, 0.14, 0.14), METAL, 0, 0.32, 0.9)],
  drones: t => [part(ball(0.24), t.main, 0, 0, 0), part(ball(0.1, 8), GLOW, 0, -0.02, 0.21),
    ...[-1, 1].flatMap(x => [-1, 1].flatMap(z => [part(box(0.3, 0.05, 0.05), METAL, x * 0.22, 0.05, z * 0.22, 0, -Math.atan2(z, x), 0), part(cyl(0.16, 0.16, 0.03, 10), t.trim, x * 0.34, 0.14, z * 0.34)]))],
  golem: t => [...legs('#4a4d5e', 0.55, 0.33), part(box(1.15, 0.95, 0.75), '#6b6f83', 0, 1.05, 0), part(box(0.6, 0.5, 0.06), t.main, 0, 1.08, 0.4),
    part(box(0.34, 0.9, 0.4), '#585c70', -0.78, 0.95, 0), part(box(0.34, 0.9, 0.4), '#585c70', 0.78, 0.95, 0),
    part(cyl(0.34, 0.26, 0.5, 8), GLOW, 0, 1.8, 0), part(cone(0.46, 0.3, 8), t.dark, 0, 2.2, 0), ...eyes(1.83, 0.31, 0.1, 0.06)],
  hydrant: t => [part(cyl(0.44, 0.48, 0.16), t.dark, 0, 0.1, 0), part(cyl(0.34, 0.36, 0.8), t.main, 0, 0.58, 0), part(ball(0.34), t.main, 0, 0.98, 0),
    part(cyl(0.09, 0.09, 0.2), METAL, 0, 1.34, 0), part(cyl(0.15, 0.15, 0.82), t.dark, 0, 0.65, 0, 0, 0, Math.PI / 2), part(cyl(0.16, 0.2, 0.4), METAL, 0, 0.62, 0.42, Math.PI / 2), ...eyes(0.98, 0.32, 0.11, 0.055)],
  tower: t => [part(cyl(1.15, 1.3, 0.5, 8), '#565a6e', 0, 0.25, 0), part(cyl(0.82, 0.98, 2.0, 8), '#8d91a5', 0, 1.5, 0), part(cyl(1.1, 0.9, 0.45, 8), t.main, 0, 2.7, 0),
    part(cyl(0.3, 0.36, 0.55), SKIN, 0, 3.2, 0), part(ball(0.26), SKIN, 0, 3.65, 0), part(cone(0.42, 0.45, 8), t.dark, 0, 3.98, 0),
    part(box(0.3, 0.45, 0.06), GLOW, 0, 1.5, 0.93), part(box(0.3, 0.45, 0.06), GLOW, 0, 1.5, -0.93)],
  king: t => [part(box(3.0, 0.6, 2.6), '#565a6e', 0, 0.3, 0), part(box(2.4, 1.9, 2.0), '#8d91a5', 0, 1.5, 0), part(box(2.75, 0.4, 2.35), t.main, 0, 2.6, 0),
    ...[-1.15, 1.15].flatMap(x => [-0.95, 0.95].map(z => part(box(0.45, 0.45, 0.45), t.dark, x, 3.0, z))),
    part(cyl(0.45, 0.55, 0.7), t.dark, 0, 3.15, 0), part(ball(0.36), SKIN, 0, 3.75, 0), part(cyl(0.42, 0.34, 0.3, 6), '#ffc93c', 0, 4.15, 0), ...eyes(3.8, 0.33, 0.12, 0.06),
    ...[-0.7, 0, 0.7].flatMap(x => [part(box(0.32, 0.5, 0.06), GLOW, x, 1.4, 1.01), part(box(0.32, 0.5, 0.06), GLOW, x, 1.4, -1.01)])],
};

const cache = new Map();
export function model(type, team) {
  const k = type + team;
  if (!cache.has(k)) cache.set(k, mergeGeometries(BUILD[type](TEAM[team])));
  return cache.get(k);
}
export { part, box, cyl, ball, cone, mergeGeometries };
