import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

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
const rbox = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));
const cyl = (a, b, h, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
const ball = (r, s = 20) => new THREE.SphereGeometry(r, s, Math.max(8, s - 6));
const cone = (r, h, s = 20) => new THREE.ConeGeometry(r, h, s);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 16);
const ring = (r, t) => new THREE.TorusGeometry(r, t, 8, 24);

export const TEAM = [
  { main: '#ff3b2f', dark: '#a81f22', trim: '#ffd9a0' }, // you: signal red
  { main: '#7b6cff', dark: '#3d338f', trim: '#cfd6ff' }, // rival: violet
];
const SKIN = '#f2c49c', INK = '#161722', METAL = '#aab2c4', STEEL = '#5b6274', GLOW = '#fff2b0', GOLD = '#ffc93c', WOOD = '#8a5a3b', WHITE = '#f4f6ff';

const eyes = (y, z, gap = 0.12, r = 0.06) => [-gap, gap].flatMap(x => [part(ball(r, 12), WHITE, x, y, z), part(ball(r * 0.55, 8), INK, x, y, z + r * 0.75)]);
const boots = (hex, h = 0.3, gap = 0.14, w = 0.15) => [-gap, gap].flatMap(x => [part(cap(w * 0.5, h * 0.6), hex, x, h * 0.55, 0), part(rbox(w * 1.2, 0.13, w * 1.7), INK, x, 0.07, 0.05)]);
// a cone made of wedges in two colours, for umbrellas
const canopy = (r, h, a, b, x, y, z) => Array.from({ length: 8 }, (_, i) => part(new THREE.ConeGeometry(r, h, 4, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? b : a, x, y, z));

// side towers: the Berlin TV tower in team colours
function tower(t, team) {
  const concrete = '#9aa0b4';
  return [
    part(cyl(1.25, 1.4, 0.3, 8), '#4d5165', 0, 0.15, 0),
    ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + Math.PI / 4; return part(rbox(0.3, 1.1, 0.85, 0.08), concrete, Math.sin(a) * 0.62, 0.75, Math.cos(a) * 0.62, 0, a); }),
    part(cyl(0.3, 0.55, 3.0), concrete, 0, 1.8, 0), part(cyl(0.6, 0.45, 0.2), t.dark, 0, 2.2, 0),
    part(cyl(0.62, 0.34, 0.3), '#8a90a6', 0, 3.2, 0),
    part(ball(0.92, 28), t.main, 0, 3.95, 0),
    ...[-0.34, -0.11, 0.12, 0.35].flatMap(y => [part(ring(Math.sqrt(0.93 ** 2 - y * y), 0.022), t.dark, 0, 3.95 + y, 0, Math.PI / 2)]),
    part(cyl(0.95, 0.95, 0.24, 28), '#c9d2e4', 0, 3.92, 0), part(cyl(0.965, 0.965, 0.09, 28), GLOW, 0, 3.92, 0),
    part(cyl(0.28, 0.34, 0.3), '#8a90a6', 0, 4.95, 0),
    ...[0, 1, 2, 3, 4].map(i => part(cyl(0.1 - i * 0.012, 0.11 - i * 0.012, 0.28, 10), i % 2 ? WHITE : t.main, 0, 5.22 + i * 0.28, 0)),
    part(ball(0.08, 10), '#ff5040', 0, 6.62, 0),
  ];
}
// the king tower: Brandenburg Gate with the Quadriga on top
function king(t, team) {
  const sand = '#cdbb8c', shade = '#a8936a', copper = '#4fb8a0';
  const horse = x => [part(cap(0.12, 0.3), copper, x, 3.62, 0.12, Math.PI / 2), part(cap(0.07, 0.24), copper, x, 3.86, 0.4, 0.6),
    part(rbox(0.12, 0.13, 0.26, 0.05), copper, x, 4.02, 0.52), ...[-0.07, 0.07].flatMap(dx => [-0.08, 0.28].map(z => part(cyl(0.03, 0.03, 0.3, 8), copper, x + dx, 3.36, z)))];
  return [
    part(rbox(4.0, 0.3, 2.0, 0.08), '#4d5165', 0, 0.15, 0),
    ...[-1.75, -1.05, -0.35, 0.35, 1.05, 1.75].flatMap(x => [-0.55, 0.55].flatMap(z => [
      part(cyl(0.13, 0.16, 1.85, 12), sand, x, 1.22, z), part(rbox(0.36, 0.12, 0.36, 0.03), shade, x, 2.18, z), part(rbox(0.36, 0.12, 0.36, 0.03), shade, x, 0.36, z)])),
    part(rbox(4.0, 0.34, 1.65, 0.05), sand, 0, 2.4, 0), part(rbox(4.1, 0.1, 1.76, 0.03), shade, 0, 2.62, 0),
    part(rbox(2.1, 0.5, 1.4, 0.06), sand, 0, 2.9, 0), part(rbox(2.2, 0.09, 1.5, 0.03), shade, 0, 3.18, 0),
    part(rbox(1.5, 0.24, 0.06, 0.02), shade, 0, 2.9, 0.72),
    ...horse(-0.57), ...horse(-0.19), ...horse(0.19), ...horse(0.57),
    part(rbox(0.6, 0.3, 0.32, 0.08), copper, 0, 3.55, -0.36), part(cone(0.2, 0.62, 12), copper, 0, 3.95, -0.36), part(ball(0.12, 12), copper, 0, 4.36, -0.36),
    ...[-1, 1].map(s => part(rbox(0.5, 0.14, 0.05, 0.02), copper, s * 0.32, 4.22, -0.44, 0, 0, s * 0.6)),
    part(cyl(0.025, 0.025, 1.0, 8), GOLD, 0.24, 4.3, -0.34), part(ring(0.14, 0.035), GOLD, 0.24, 4.86, -0.34),
    ...[-1.62, 1.62].flatMap(x => [part(cyl(0.03, 0.03, 1.5, 8), METAL, x, 3.4, 0.3), part(rbox(0.6, 0.42, 0.04, 0.01), t.main, x + 0.3, 3.9, 0.3),
      part(rbox(0.5, 1.1, 0.06, 0.03), t.main, x, 1.5, 0.74), part(ball(0.12, 10), GOLD, x, 1.7, 0.79)]),
  ];
}

const BUILD = {
  // Wurst Gang: little cooks waving currywurst forks
  pips: t => [...boots('#3a4a8c', 0.22, 0.11, 0.13), part(cone(0.36, 0.62), '#e39a1c', 0, 0.5, 0),
    part(ball(0.23), SKIN, 0, 0.93, 0.05), ...eyes(0.97, 0.25, 0.09, 0.065), part(cyl(0.2, 0.21, 0.18), WHITE, 0, 1.2, 0), part(ball(0.23), WHITE, 0, 1.32, 0),
    part(ring(0.27, 0.06), t.main, 0, 0.68, 0, Math.PI / 2), part(cyl(0.03, 0.03, 0.6, 8), METAL, 0.38, 0.72, 0.12),
    part(cap(0.1, 0.3), '#b4522d', 0.38, 1.16, 0.12, 0, 0, 1.25), part(cap(0.065, 0.22), '#e0301e', 0.38, 1.24, 0.14, 0, 0, 1.25)],
  // Berlin Bear: the city's coat-of-arms animal
  brolly: t => { const fur = '#7a4a2b', light = '#c99a6a'; return [
    ...[-0.27, 0.27].flatMap(x => [part(cap(0.19, 0.25), fur, x, 0.34, 0), part(rbox(0.34, 0.14, 0.46, 0.06), fur, x, 0.08, 0.07)]),
    part(cap(0.5, 0.45), fur, 0, 1.08, 0), part(ball(0.36), light, 0, 1.0, 0.22), part(ball(0.4), fur, 0, 1.92, 0.02),
    part(ball(0.21), light, 0, 1.82, 0.34), part(ball(0.085, 10), INK, 0, 1.9, 0.53), ...[-0.29, 0.29].flatMap(x => [part(ball(0.15), fur, x, 2.27, 0), part(ball(0.08), light, x, 2.27, 0.1)]),
    ...eyes(2.04, 0.34, 0.15, 0.062),
    ...[-1, 1].flatMap(s => [part(cap(0.16, 0.45), fur, s * 0.62, 1.2, 0.12, -0.5, 0, s * 0.5), part(ball(0.19), fur, s * 0.82, 0.93, 0.33),
      ...[-0.09, 0, 0.09].map(d => part(cone(0.035, 0.14, 8), WHITE, s * 0.82 + d, 0.86, 0.52, Math.PI / 2))]),
    part(ring(0.34, 0.07), t.main, 0, 1.62, 0.02, Math.PI / 2), part(cyl(0.24, 0.21, 0.15, 10), GOLD, 0, 2.38, 0),
    ...Array.from({ length: 5 }, (_, i) => part(cone(0.06, 0.18, 8), GOLD, Math.sin(i * 1.2566) * 0.19, 2.53, Math.cos(i * 1.2566) * 0.19))]; },
  // Prussian Archer: blue coat and spiked helmet
  slinger: t => [...boots('#1d1f2b', 0.4, 0.13, 0.15), part(cap(0.22, 0.36), '#2456b8', 0, 0.77, 0),
    part(ring(0.23, 0.05), t.main, 0, 0.66, 0, Math.PI / 2), ...[0.62, 0.78, 0.94].map(y => part(ball(0.04, 8), GOLD, 0, y, 0.23)),
    ...[-0.25, 0.25].map(x => part(rbox(0.16, 0.08, 0.2, 0.03), GOLD, x, 1.02, 0)),
    part(ball(0.23), SKIN, 0, 1.27, 0.02), ...eyes(1.28, 0.22, 0.085, 0.052), part(cap(0.045, 0.2), '#5a3a22', 0, 1.17, 0.23, 0, 0, Math.PI / 2),
    part(ball(0.255), INK, 0, 1.4, -0.04), part(cyl(0.3, 0.3, 0.05), INK, 0, 1.43, 0), part(cone(0.07, 0.35, 10), GOLD, 0, 1.8, -0.04), part(ball(0.06, 8), GOLD, 0, 1.45, 0.24),
    part(rbox(0.1, 0.12, 0.8, 0.03), WOOD, 0.34, 0.86, 0.34), part(ring(0.3, 0.035), WOOD, 0.34, 0.86, 0.6, Math.PI / 2), part(cone(0.06, 0.18, 8), METAL, 0.34, 0.86, 0.95, Math.PI / 2)],
  // Trabi Rammer: the East German two-stroke
  taxi: t => { const paint = '#8fd6c4'; return [part(rbox(1.04, 0.42, 1.86, 0.16), paint, 0, 0.52, 0), part(rbox(0.94, 0.5, 0.92, 0.2), '#f2ecd8', 0, 0.94, -0.22),
    part(rbox(0.97, 0.28, 0.68, 0.06), '#2b4a72', 0, 0.94, -0.22), part(rbox(0.78, 0.3, 0.94, 0.06), '#2b4a72', 0, 0.94, -0.22),
    part(rbox(0.3, 0.05, 1.7, 0.02), t.main, 0, 0.75, 0.02), part(rbox(0.28, 0.05, 0.9, 0.02), t.main, 0, 1.2, -0.22),
    ...[-0.5, 0.5].map(x => part(rbox(0.08, 0.3, 0.45, 0.04), paint, x, 0.8, -0.74, -0.25)),
    ...[-0.52, 0.52].flatMap(x => [-0.6, 0.6].flatMap(z => [part(cyl(0.27, 0.27, 0.22), INK, x, 0.27, z, 0, 0, Math.PI / 2), part(cyl(0.13, 0.13, 0.25, 12), METAL, x, 0.27, z, 0, 0, Math.PI / 2)])),
    ...[-0.34, 0.34].flatMap(x => [part(ring(0.13, 0.035), METAL, x, 0.58, 0.93), part(ball(0.1, 12), GLOW, x, 0.58, 0.9)]),
    part(rbox(0.36, 0.16, 0.06, 0.02), METAL, 0, 0.55, 0.94), part(rbox(1.16, 0.16, 0.18, 0.07), t.main, 0, 0.34, 0.99),
    part(cap(0.07, 0.2), STEEL, -0.3, 0.32, -1.02, Math.PI / 2)]; },
  // Pigeon Gang: city pigeons with attitude
  drones: t => [part(cap(0.22, 0.24), '#9aa3b8', 0, 0, -0.02, Math.PI / 2), part(ball(0.19), '#8b93a8', 0, 0.22, 0.24),
    part(ring(0.16, 0.05), '#3fbf8f', 0, 0.1, 0.19, 1.1), part(cone(0.06, 0.18, 8), '#ffb02e', 0, 0.2, 0.47, Math.PI / 2),
    ...[-0.09, 0.09].flatMap(x => [part(ball(0.06, 10), '#ff8a1f', x, 0.27, 0.38), part(ball(0.03, 8), INK, x, 0.27, 0.43)]),
    ...[-1, 1].flatMap(s => [part(rbox(0.55, 0.05, 0.3, 0.02), '#b9c1d4', s * 0.42, 0.13, -0.02, 0, 0, s * 0.35), part(rbox(0.3, 0.045, 0.22, 0.02), '#5d657c', s * 0.75, 0.26, -0.06, 0, 0, s * 0.45)]),
    part(rbox(0.26, 0.05, 0.3, 0.02), '#5d657c', 0, 0.02, -0.4, -0.3), part(ring(0.22, 0.04), t.main, 0, 0, 0.02)],
  // Wall Golem: slabs of the Berlin Wall with graffiti
  golem: t => { const con = '#b9bcc4', dk = '#8d909a';
    const tag = (hex, x, y, w, h, rz = 0) => part(rbox(w, h, 0.05, 0.02), hex, x, y, 0.43, 0, 0, rz);
    return [...[-0.36, 0.36].map(x => part(rbox(0.46, 0.62, 0.5, 0.05), dk, x, 0.33, 0)),
    part(rbox(1.3, 1.25, 0.8, 0.04), con, 0, 1.25, 0), part(cyl(0.24, 0.24, 1.36, 14), con, 0, 1.93, 0, 0, 0, Math.PI / 2),
    tag('#ff3f8e', -0.33, 1.45, 0.5, 0.2, 0.5), tag('#2fd2e8', 0.3, 1.2, 0.55, 0.22, -0.4), tag('#ffd21f', -0.15, 0.93, 0.7, 0.17, 0.15), tag('#7ddc3f', 0.36, 1.6, 0.34, 0.16, 0.7), tag(t.main, 0, 1.25, 0.34, 0.34, 0.78),
    ...[-1, 1].flatMap(s => [part(rbox(0.36, 0.9, 0.5, 0.05), dk, s * 0.87, 1.22, 0.05, 0, 0, s * 0.18), part(rbox(0.5, 0.42, 0.55, 0.08), con, s * 1.0, 0.6, 0.1)]),
    part(rbox(0.62, 0.5, 0.55, 0.06), dk, 0, 2.35, 0), ...eyes(2.38, 0.29, 0.15, 0.085),
    ...[-0.2, 0.05, 0.22].map((x, i) => part(cyl(0.025, 0.025, 0.3 + i * 0.05, 6), '#a5552c', x, 2.72, -0.05, 0, 0, x))]; },
  // Pumpe: Berlin's cast-iron street water pump
  hydrant: t => { const green = '#1f7a4d', deep = '#155637'; return [
    part(cyl(0.52, 0.58, 0.16, 8), '#6b7082', 0, 0.09, 0), part(cyl(0.3, 0.38, 0.3, 8), deep, 0, 0.3, 0), part(cyl(0.24, 0.27, 0.9, 12), green, 0, 0.88, 0),
    ...[0.48, 1.3].map(y => part(ring(0.29, 0.05), deep, 0, y, 0, Math.PI / 2)), part(cyl(0.34, 0.28, 0.34, 12), green, 0, 1.5, 0),
    part(cone(0.42, 0.34, 12), deep, 0, 1.83, 0), part(ball(0.1, 10), GOLD, 0, 2.06, 0),
    part(cap(0.1, 0.34), green, 0, 1.0, 0.4, Math.PI / 2), part(ring(0.12, 0.045), t.main, 0, 1.0, 0.66), part(ball(0.09, 10), '#35b8ff', 0, 0.86, 0.68),
    part(cap(0.055, 0.6), deep, 0.46, 1.3, 0, 0, 0, -0.75), part(ball(0.12, 10), t.main, 0.72, 1.55, 0),
    ...eyes(1.55, 0.29, 0.13, 0.072)]; },
  tower, king,
};

const cache = new Map();
export function model(type, team) {
  const k = type + team;
  if (!cache.has(k)) cache.set(k, mergeGeometries(BUILD[type](TEAM[team], team)));
  return cache.get(k);
}
export { part, box, cyl, ball, cone, mergeGeometries };
