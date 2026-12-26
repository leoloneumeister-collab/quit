import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROSTER } from './roster.js';
import { SHAPE, GEAR } from './looks.js';

// each model is one merged, vertex-coloured geometry: one draw call per unit
const col = new THREE.Color();
function part(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z);
  col.set(hex);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  return g;
}
// marks parts as a moving limb: 1/2 legs, 3/4 arms, 5 wheel, 6/7 wings, 9 propeller; (x,y,z) is the joint
export function limb(kind, x, y, z, parts) {
  for (const g of parts) { const a = g.attributes.aAnim; for (let i = 0; i < a.count; i++) a.setXYZW(i, x, y, z, kind); }
  return parts;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rbox = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2));
const cyl = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
const ball = (r, s = 24) => new THREE.SphereGeometry(r, s, Math.max(8, s - 6));
const cone = (r, h, s = 20) => new THREE.ConeGeometry(r, h, s);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 20);
const ring = (r, t) => new THREE.TorusGeometry(r, t, 8, 24);

export const TEAM = [
  { main: '#ff3b2f', dark: '#a81f22', trim: '#ffd9a0' }, // you: signal red
  { main: '#7b6cff', dark: '#3d338f', trim: '#cfd6ff' }, // rival: violet
];
const SKIN = '#f2c49c', INK = '#161722', METAL = '#aab2c4', STEEL = '#5b6274', GLOW = '#fff2b0', GOLD = '#ffc93c', WOOD = '#8a5a3b', WHITE = '#f4f6ff';

const eyes = (y, z, gap = 0.12, r = 0.06) => [-gap, gap].flatMap(x => [part(ball(r, 12), WHITE, x, y, z), part(ball(r * 0.55, 10), INK, x, y, z + r * 0.75), part(ball(r * 0.18, 6), '#ffffff', x + r * 0.2, y + r * 0.22, z + r * 1.22)]);
const boots = (hex, h = 0.3, gap = 0.14, w = 0.15) => [-gap, gap].flatMap(x => limb(x < 0 ? 1 : 2, x, h, 0, [part(cap(w * 0.5, h * 0.6), hex, x, h * 0.55, 0), part(rbox(w * 1.2, 0.13, w * 1.7), INK, x, 0.07, 0.05)]));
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

const wheel = (x, y, z, r) => limb(5, x, y, z, [part(cyl(r, r, 0.22), INK, x, y, z, 0, 0, Math.PI / 2), part(cyl(r * 0.48, r * 0.48, 0.25, 12), METAL, x, y, z, 0, 0, Math.PI / 2),
  part(box(0.27, r * 1.5, 0.07), METAL, x, y, z)]);

function hatParts(kind, c, y) {
  switch (kind) {
    case 'cap': return [part(cyl(0.21, 0.25, 0.15), c, 0, y + 0.19, 0), part(rbox(0.3, 0.05, 0.22, 0.02), c, 0, y + 0.14, 0.25)];
    case 'chef': return [part(cyl(0.2, 0.21, 0.2), c, 0, y + 0.27, 0), part(ball(0.23), c, 0, y + 0.4, 0)];
    case 'tophat': return [part(cyl(0.33, 0.33, 0.05), c, 0, y + 0.17, 0), part(cyl(0.2, 0.2, 0.42), c, 0, y + 0.39, 0)];
    case 'tall': return [part(cyl(0.23, 0.25, 0.46), c, 0, y + 0.38, 0), part(rbox(0.16, 0.16, 0.05, 0.05), GOLD, 0, y + 0.32, 0.25)];
    case 'mohawk': return Array.from({ length: 5 }, (_, i) => part(cone(0.07, 0.36, 8), c, 0, y + 0.34 - Math.abs(i - 2) * 0.04, 0.18 - i * 0.09));
    case 'beanie': return [part(ball(0.25), c, 0, y + 0.11, -0.02), part(ball(0.07), WHITE, 0, y + 0.38, -0.02)];
    case 'helmet': return [part(ball(0.28), c, 0, y + 0.1, -0.01), part(cyl(0.3, 0.3, 0.05), c, 0, y + 0.1, 0)];
    case 'hood': return [part(ball(0.29), c, 0, y + 0.06, -0.09), part(cone(0.16, 0.36, 10), c, 0, y + 0.2, -0.3, -1.0)];
    case 'scarf': return [part(ball(0.255), c, 0, y + 0.09, -0.04), part(cone(0.1, 0.24, 8), c, 0.2, y + 0.3, -0.08, 0, 0, -0.9)];
    case 'headphones': return [part(ring(0.27, 0.035), c, 0, y + 0.02, 0), part(ball(0.1), c, -0.27, y, 0), part(ball(0.1), c, 0.27, y, 0)];
    case 'jester': return [-1, 1].flatMap(s => [part(cone(0.14, 0.45, 10), c, s * 0.2, y + 0.32, 0, 0, 0, -s * 0.8), part(ball(0.07), GOLD, s * 0.38, y + 0.46, 0)]);
    case 'knight': return [part(cyl(0.27, 0.27, 0.34), c, 0, y + 0.09, -0.04), part(box(0.34, 0.05, 0.05), INK, 0, y + 0.06, 0.24), part(cone(0.27, 0.2), c, 0, y + 0.36, -0.04), part(cap(0.05, 0.28), '#e8332a', 0, y + 0.52, -0.1, 1.0)];
    default: return [part(ball(0.235), '#5a3a22', 0, y + 0.06, -0.05)];
  }
}
function toolParts(kind, x, y) { // held in the right hand at (x,y)
  const stick = (c, len, top) => [part(cyl(0.035, 0.035, len, 8), c, x, y + len * 0.3, 0.14), ...top(y + len * 0.8)];
  switch (kind) {
    case 'bat': return [part(cyl(0.09, 0.045, 0.75, 10), WOOD, x, y + 0.3, 0.16, 0.3)];
    case 'sword': return stick(WOOD, 0.3, () => [part(rbox(0.09, 0.8, 0.04, 0.02), '#e8eefc', x, y + 0.66, 0.14), part(rbox(0.3, 0.06, 0.08, 0.02), GOLD, x, y + 0.25, 0.14)]);
    case 'hammer': return stick(WOOD, 0.8, ty => [part(rbox(0.36, 0.2, 0.2, 0.03), STEEL, x, ty, 0.14)]);
    case 'broom': return stick(WOOD, 1.1, ty => [part(cone(0.17, 0.32, 10), '#2b2118', x, ty, 0.14)]);
    case 'wrench': return stick(METAL, 0.6, ty => [part(ring(0.11, 0.04), METAL, x, ty + 0.06, 0.14)]);
    case 'staff': return stick(GOLD, 0.9, ty => [part(ball(0.11), '#e8332a', x, ty, 0.14)]);
    case 'lantern': return stick(WOOD, 0.7, ty => [part(ball(0.16), GLOW, x, ty, 0.14)]);
    case 'glowstick': return [part(cap(0.045, 0.45), '#39ff9c', x, y + 0.3, 0.14, 0, 0, -0.3)];
    case 'musket': return [part(rbox(0.09, 0.12, 0.6, 0.03), WOOD, x, y + 0.05, 0.3), part(cyl(0.035, 0.035, 0.55, 8), STEEL, x, y + 0.09, 0.82, Math.PI / 2)];
    case 'hose': return [part(cyl(0.07, 0.11, 0.4, 10), GOLD, x, y, 0.36, Math.PI / 2), part(ball(0.08), '#35b8ff', x, y, 0.6)];
    case 'spray': return [part(cyl(0.09, 0.09, 0.3), '#2fd2e8', x, y + 0.1, 0.16), part(cyl(0.05, 0.05, 0.08), INK, x, y + 0.29, 0.16), part(ball(0.07), '#ff3f8e', x, y + 0.36, 0.26)];
    case 'bottle': return [part(cyl(0.09, 0.09, 0.3, 10), '#2f8f4a', x, y + 0.1, 0.16), part(cyl(0.035, 0.05, 0.18, 8), '#2f8f4a', x, y + 0.34, 0.16)];
    case 'bread': return [part(cap(0.12, 0.22), '#d89a45', x, y + 0.1, 0.18, 0, 0, Math.PI / 2)];
    case 'doner': return [part(cone(0.18, 0.4, 10), '#e8c27a', x, y + 0.14, 0.18, Math.PI), part(ball(0.13), '#6fae3f', x, y + 0.36, 0.18), part(ball(0.07), '#e0301e', x + 0.07, y + 0.42, 0.22)];
    case 'guitar': return [part(cyl(0.22, 0.22, 0.1), '#d8893a', x - 0.18, y + 0.02, 0.28, Math.PI / 2), part(cyl(0.07, 0.07, 0.11), INK, x - 0.18, y + 0.02, 0.29, Math.PI / 2), part(rbox(0.08, 0.55, 0.06, 0.02), WOOD, x + 0.02, y + 0.28, 0.28, 0, 0, -0.75)];
    case 'drum': return [part(cyl(0.25, 0.25, 0.3), '#e8332a', x - 0.3, y - 0.02, 0.34), part(cyl(0.26, 0.26, 0.04), WHITE, x - 0.3, y + 0.15, 0.34), part(cyl(0.025, 0.025, 0.4, 6), WOOD, x - 0.05, y + 0.2, 0.3, 0.9, 0, 0.6)];
    case 'organ': return [part(rbox(0.46, 0.4, 0.3, 0.05), '#8a3a2a', x - 0.3, y - 0.02, 0.4), part(rbox(0.3, 0.2, 0.05, 0.02), GOLD, x - 0.3, y, 0.56), part(ring(0.1, 0.03), METAL, x - 0.02, y, 0.4, 0, Math.PI / 2)];
    case 'parcel': return [part(rbox(0.32, 0.28, 0.3, 0.03), '#b98a55', x, y + 0.08, 0.22), part(box(0.33, 0.05, 0.31), '#e8332a', x, y + 0.08, 0.22)];
    case 'camera': return [part(rbox(0.3, 0.2, 0.16, 0.04), INK, x - 0.05, y + 0.1, 0.26), part(cyl(0.08, 0.08, 0.12, 12), METAL, x - 0.05, y + 0.1, 0.38, Math.PI / 2)];
    case 'book': return [part(rbox(0.34, 0.42, 0.1, 0.02), '#7a1f3a', x, y + 0.12, 0.2), part(box(0.3, 0.38, 0.11), '#f4f1e8', x + 0.03, y + 0.12, 0.2)];
    case 'gloves': return [part(ball(0.17), '#e8332a', x, y, 0.2)];
    default: return [];
  }
}
function human(o, t) {
  const w = o.wide || 1, up = o.ride ? 0.18 : 0, hy = 1.26 + up, hand = 0.34 * w + 0.04, sleeve = o.coat;
  const out = [];
  if (o.ghost) out.push(part(cone(0.42, 1.0), o.coat, 0, 0.55, 0));
  else for (const s of [-1, 1]) out.push(...limb(s < 0 ? 1 : 2, s * 0.13 * w, 0.46 + up, 0, [part(cap(0.085, 0.24), o.pants, s * 0.13 * w, 0.27 + up, 0), part(rbox(0.19, 0.13, 0.28, 0.04), INK, s * 0.13 * w, 0.07 + up, 0.05)]));
  out.push(part(cap(0.23 * w, 0.28), o.coat, 0, 0.73 + up, 0), part(ring(0.245 * w, 0.045), t.main, 0, 0.6 + up, 0, Math.PI / 2),
    part(ball(0.235), o.ghost ? '#dbe6ff' : SKIN, 0, hy, 0.03), ...eyes(hy + 0.02, 0.23, 0.085, 0.055), ...hatParts(o.hat, o.hatColor, hy));
  if (o.beard) out.push(part(ball(0.14), o.beard, 0, hy - 0.13, 0.16));
  if (o.glasses) out.push(part(rbox(0.34, 0.08, 0.05, 0.02), INK, 0, hy + 0.03, 0.27));
  if (o.apron) out.push(part(rbox(0.3 * w, 0.4, 0.06, 0.03), o.apron, 0, 0.68 + up, 0.22 * w));
  if (o.pack) out.push(part(rbox(0.34, 0.4, 0.2, 0.07), o.pack, 0, 0.82 + up, -0.27 * w));
  for (const s of [-1, 1]) out.push(...limb(s < 0 ? 3 : 4, s * 0.25 * w, 0.95 + up, 0, [part(cap(0.07, 0.26), sleeve, s * hand, 0.74 + up, 0.04, 0, 0, s * 0.3), part(ball(0.085), o.tool === 'gloves' ? '#e8332a' : SKIN, s * (hand + 0.06), 0.55 + up, 0.08),
    ...(s > 0 ? toolParts(o.tool, hand + 0.08, 0.57 + up) : o.shield ? [part(rbox(0.08, 0.6, 0.45, 0.04), t.main, -hand - 0.14, 0.68, 0.14), part(ball(0.1), GOLD, -hand - 0.2, 0.68, 0.14)] : o.tool === 'gloves' ? toolParts('gloves', -hand - 0.06, 0.55) : [])]));
  if (o.ride === 'board') out.push(part(rbox(0.42, 0.06, 0.95, 0.03), t.main, 0, 0.16, 0), ...[-0.3, 0.3].flatMap(z => wheel(0, 0.08, z, 0.08)));
  if (o.ride === 'bike') out.push(part(rbox(0.08, 0.08, 0.85, 0.03), t.main, 0, 0.4, 0), part(rbox(0.5, 0.06, 0.06, 0.02), METAL, 0, 0.72, 0.42), ...wheel(0, 0.28, -0.52, 0.28), ...wheel(0, 0.28, 0.52, 0.28));
  return out;
}
function beast(o, t) {
  const k = o.size || 1, len = o.long ? 0.75 : 0.5, y = o.long ? 0.42 : 0.62, hz = len * 0.5 + 0.3, hy = y + 0.3;
  const out = [part(cap(0.33, len), o.color, 0, y, 0, Math.PI / 2), part(ball(0.27), o.belly, 0, y - 0.1, 0.1), part(ring(0.34, 0.05), t.main, 0, y + 0.02, 0.2),
    part(ball(0.28), o.color, 0, hy, hz), ...eyes(hy + 0.08, hz + 0.23, 0.12, 0.055)];
  const snout = o.snout === 'wide' ? [part(rbox(0.46, 0.26, 0.3, 0.1), o.belly, 0, hy - 0.1, hz + 0.26)] : o.trunk ? [] : [part(cap(0.11, 0.12), o.belly, 0, hy - 0.08, hz + 0.27, Math.PI / 2), part(ball(0.06), INK, 0, hy - 0.06, hz + 0.45)];
  out.push(...snout);
  for (const s of [-1, 1]) {
    if (o.ears === 'huge') out.push(part(cyl(0.3, 0.3, 0.07), o.color, s * 0.38, hy + 0.04, hz - 0.05, Math.PI / 2), part(cyl(0.2, 0.2, 0.08), o.belly, s * 0.38, hy + 0.04, hz - 0.04, Math.PI / 2));
    else if (o.ears === 'flop') out.push(part(cap(0.08, 0.24), '#5a2f14', s * 0.27, hy - 0.03, hz - 0.02, 0, 0, s * 0.35));
    else out.push(part(cone(0.1, o.ears === 'pointy' ? 0.3 : 0.18, 8), o.color, s * 0.18, hy + 0.3, hz - 0.04, 0, 0, -s * 0.3));
    if (o.tusks) out.push(part(cone(0.045, 0.3, 8), WHITE, s * 0.15, hy - 0.16, hz + 0.34, -0.9));
    if (o.mask) out.push(part(ball(0.09), INK, s * 0.12, hy + 0.08, hz + 0.19));
    for (const z of [-len * 0.5 - 0.05, len * 0.5 + 0.05]) out.push(...limb((s < 0) === (z < 0) ? 1 : 2, s * 0.22, y - 0.1, z, [part(cap(0.09, Math.max(0.06, y - 0.34)), o.color, s * 0.22, (y - 0.1) / 2, z), part(rbox(0.2, 0.1, 0.24, 0.04), INK, s * 0.22, 0.05, z + 0.03)]));
  }
  if (o.trunk) out.push(part(cap(0.11, 0.3), o.color, 0, hy - 0.2, hz + 0.3, 0.6), part(cap(0.08, 0.25), o.color, 0, hy - 0.48, hz + 0.45, 0.2));
  if (o.mane) out.push(...Array.from({ length: 5 }, (_, i) => part(cone(0.07, 0.24, 6), o.mane, 0, y + 0.38, -0.3 + i * 0.16)));
  if (o.tail === 'bushy') out.push(part(cap(0.14, 0.4), o.color, 0, y + 0.18, -len * 0.5 - 0.45, -1.1), part(ball(0.14), o.belly, 0, y + 0.34, -len * 0.5 - 0.72));
  else if (o.tail === 'striped') out.push(...[0, 1, 2, 3].map(i => part(ball(0.13 - i * 0.012), i % 2 ? INK : o.color, 0, y + 0.1 + i * 0.1, -len * 0.5 - 0.34 - i * 0.12)));
  else out.push(part(cap(0.04, 0.24), o.color, 0, y + 0.14, -len * 0.5 - 0.38, -0.8));
  return out.map(g => g.scale(k, k, k) && scaleJoint(g, k));
}
const scaleJoint = (g, k) => { const a = g.attributes.aAnim; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); return g; };
function vehicle(o, t) {
  const axles = (w, zs, r) => [-w, w].flatMap(x => zs.flatMap(z => wheel(x, r, z, r)));
  const glass = '#2b4a72';
  if (o.kind === 'bus') return [part(rbox(1.1, 0.62, 2.0, 0.14), o.color, 0, 0.68, 0), part(rbox(1.1, 0.62, 2.0, 0.14), o.color, 0, 1.36, 0), part(rbox(1.13, 0.26, 1.8, 0.04), glass, 0, 0.82, 0), part(rbox(1.13, 0.26, 1.8, 0.04), glass, 0, 1.48, 0),
    part(rbox(0.9, 0.3, 2.02, 0.04), glass, 0, 1.46, 0), part(rbox(1.0, 0.12, 1.9, 0.05), o.roof, 0, 1.72, 0), part(box(1.14, 0.1, 2.02), t.main, 0, 1.07, 0), ...axles(0.55, [-0.65, 0.65], 0.27)];
  if (o.kind === 'tram') return [part(rbox(1.0, 0.95, 2.3, 0.22), o.color, 0, 0.82, 0), part(rbox(1.03, 0.36, 1.9, 0.05), glass, 0, 1.0, 0), part(rbox(0.8, 0.36, 2.32, 0.05), glass, 0, 1.0, 0), part(rbox(0.8, 0.12, 2.1, 0.05), o.roof, 0, 1.33, 0),
    part(box(1.04, 0.14, 2.32), t.main, 0, 0.55, 0), part(ball(0.09), GLOW, -0.3, 0.6, 1.15), part(ball(0.09), GLOW, 0.3, 0.6, 1.15), ...axles(0.48, [-0.75, -0.3, 0.3, 0.75], 0.2)];
  if (o.kind === 'rickshaw') return [part(rbox(0.85, 0.45, 0.7, 0.18), o.color, 0, 0.66, -0.35), part(rbox(0.95, 0.08, 0.85, 0.04), o.roof, 0, 1.5, -0.35), ...[-0.4, 0.4].map(x => part(cyl(0.03, 0.03, 0.7, 6), METAL, x, 1.14, -0.6)),
    part(rbox(0.08, 0.08, 0.9, 0.03), t.main, 0, 0.45, 0.3), part(cap(0.18, 0.25), '#3f8f5f', 0, 0.98, 0.3), part(ball(0.19), SKIN, 0, 1.45, 0.35), ...eyes(1.47, 0.52, 0.07, 0.045), part(ball(0.2), INK, 0, 1.55, 0.31),
    ...axles(0.5, [-0.35], 0.3), ...wheel(0, 0.26, 0.75, 0.26)];
  if (o.kind === 'truck') return [part(rbox(1.08, 0.85, 1.25, 0.1), o.roof, 0, 0.98, -0.35), part(rbox(1.05, 0.7, 0.62, 0.18), o.color, 0, 0.8, 0.6), part(rbox(0.9, 0.3, 0.66, 0.05), glass, 0, 0.98, 0.62), part(box(1.1, 0.16, 1.27), o.color, 0, 0.72, -0.35),
    part(box(1.11, 0.08, 1.28), t.main, 0, 1.38, -0.35), part(cap(0.14, 0.55), '#c9642d', 0, 1.62, -0.35, Math.PI / 2), part(cap(0.08, 0.5), '#e0301e', 0, 1.73, -0.35, Math.PI / 2), part(ball(0.08), GLOW, -0.34, 0.66, 0.93), part(ball(0.08), GLOW, 0.34, 0.66, 0.93), ...axles(0.56, [-0.6, 0.55], 0.28)];
  return [part(rbox(1.1, 0.55, 1.5, 0.2), o.color, 0, 0.68, 0), part(rbox(0.8, 0.5, 0.7, 0.2), o.roof, 0, 1.15, -0.25), part(rbox(0.83, 0.28, 0.5, 0.05), glass, 0, 1.18, -0.25), part(box(1.12, 0.12, 1.52), t.main, 0, 0.55, 0),
    part(ball(0.13), '#ffb02e', 0, 1.5, -0.25), ...[-0.42, 0.42].flatMap(x => limb(9, x, 0.24, 0.86, [part(cyl(0.34, 0.34, 0.1, 10), '#3f8fd8', x, 0.14, 0.86), part(box(0.62, 0.11, 0.08), INK, x, 0.15, 0.86)])), ...axles(0.55, [-0.45, 0.35], 0.25)];
}
function flyer(o, t) {
  const wings = (c, y, len, depth) => [-1, 1].flatMap(s => limb(s < 0 ? 6 : 7, s * 0.14, y, 0, [part(rbox(len, 0.05, depth, 0.02), c, s * (0.14 + len / 2), y + 0.04, -0.02, 0, 0, s * 0.2)]));
  if (o.kind === 'plane') return [part(cap(0.23, 0.9), o.color, 0, 0, 0, Math.PI / 2), part(rbox(2.1, 0.07, 0.42, 0.03), o.color, 0, 0.02, 0.1), part(rbox(0.8, 0.05, 0.24, 0.02), o.color, 0, 0.05, -0.66), part(rbox(0.06, 0.42, 0.3, 0.02), t.main, 0, 0.25, -0.68),
    part(ball(0.17), o.accent, 0, 0.14, 0.36), ...[-0.55, 0.55].flatMap(x => [part(cyl(0.11, 0.11, 0.3, 10), STEEL, x, -0.02, 0.3, Math.PI / 2), ...limb(9, x, -0.02, 0.47, [part(box(0.55, 0.06, 0.02), INK, x, -0.02, 0.47)])]),
    ...[-0.9, 0.9].map(x => part(cyl(0.13, 0.13, 0.08, 10), t.main, x, 0.05, 0.1))];
  if (o.kind === 'zeppelin') return [part(cap(0.45, 0.85), o.color, 0, 0.2, 0, Math.PI / 2), part(ring(0.46, 0.04), t.main, 0, 0.2, 0.15), part(ring(0.46, 0.04), t.main, 0, 0.2, -0.3), part(rbox(0.3, 0.2, 0.55, 0.07), o.accent, 0, -0.32, 0.05),
    part(rbox(0.05, 0.9, 0.34, 0.02), t.main, 0, 0.2, -0.85), part(rbox(0.9, 0.05, 0.34, 0.02), t.main, 0, 0.2, -0.85), ...limb(9, 0, -0.32, -0.32, [part(box(0.5, 0.06, 0.02), INK, 0, -0.32, -0.32)])];
  if (o.kind === 'balloon') return [part(ball(0.62, 24), o.color, 0, 0.55, 0), part(cyl(0.63, 0.63, 0.16, 24), o.accent, 0, 0.55, 0), part(ball(0.2), '#3fae49', 0.3, 0.9, 0.38), part(ball(0.17), '#3fae49', -0.36, 0.3, 0.42),
    part(rbox(0.36, 0.24, 0.36, 0.05), WOOD, 0, -0.34, 0), ...[-0.15, 0.15].map(x => part(cyl(0.012, 0.012, 0.4, 5), INK, x, -0.1, 0)), part(cyl(0.38, 0.38, 0.08), t.main, 0, 0.12, 0)];
  if (o.kind === 'angel') return [part(cone(0.3, 0.7), o.color, 0, -0.05, 0), part(cap(0.14, 0.2), o.color, 0, 0.35, 0), part(ball(0.18), o.accent, 0, 0.66, 0), ...eyes(0.68, 0.17, 0.07, 0.04), part(ring(0.2, 0.025), GLOW, 0, 0.93, 0, Math.PI / 2),
    ...wings(o.accent, 0.4, 0.75, 0.34), part(cyl(0.025, 0.025, 0.9, 6), t.main, 0.3, 0.45, 0.1), part(ring(0.14, 0.035), t.main, 0.3, 0.98, 0.1)];
  return [part(cap(0.2, 0.24), o.color, 0, 0, -0.02, Math.PI / 2), part(ball(0.18), o.color, 0, 0.22, 0.26), part(cone(0.07, 0.22, 8), o.accent, 0, 0.2, 0.5, Math.PI / 2), ...eyes(0.27, 0.4, 0.08, 0.045),
    ...wings(o.color, 0.08, 0.62, 0.28), part(rbox(0.26, 0.05, 0.32, 0.02), o.color, 0, 0.02, -0.42, -0.3), part(ring(0.2, 0.04), t.main, 0, 0.02, 0.02)];
}
const RIGS = { human, beast, vehicle, flyer };

const BUILD = {
  // Wurst Gang: little cooks waving currywurst forks
  pips: t => [...boots('#3a4a8c', 0.22, 0.11, 0.13), part(cone(0.36, 0.62), '#e39a1c', 0, 0.5, 0),
    part(ball(0.23), SKIN, 0, 0.93, 0.05), ...eyes(0.97, 0.25, 0.09, 0.065), part(cyl(0.2, 0.21, 0.18), WHITE, 0, 1.2, 0), part(ball(0.23), WHITE, 0, 1.32, 0),
    part(ring(0.27, 0.06), t.main, 0, 0.68, 0, Math.PI / 2), ...limb(4, 0.3, 0.72, 0.05, [part(cyl(0.03, 0.03, 0.6, 8), METAL, 0.38, 0.72, 0.12),
    part(cap(0.1, 0.3), '#b4522d', 0.38, 1.16, 0.12, 0, 0, 1.25), part(cap(0.065, 0.22), '#e0301e', 0.38, 1.24, 0.14, 0, 0, 1.25)])],
  // Berlin Bear: the city's coat-of-arms animal
  brolly: t => { const fur = '#7a4a2b', light = '#c99a6a'; return [
    ...[-0.27, 0.27].flatMap(x => limb(x < 0 ? 1 : 2, x, 0.6, 0, [part(cap(0.19, 0.25), fur, x, 0.34, 0), part(rbox(0.34, 0.14, 0.46, 0.06), fur, x, 0.08, 0.07)])),
    part(cap(0.5, 0.45), fur, 0, 1.08, 0), part(ball(0.36), light, 0, 1.0, 0.22), part(ball(0.4), fur, 0, 1.92, 0.02),
    part(ball(0.21), light, 0, 1.82, 0.34), part(ball(0.085, 10), INK, 0, 1.9, 0.53), ...[-0.29, 0.29].flatMap(x => [part(ball(0.15), fur, x, 2.27, 0), part(ball(0.08), light, x, 2.27, 0.1)]),
    ...eyes(2.04, 0.34, 0.15, 0.062),
    ...[-1, 1].flatMap(s => limb(s < 0 ? 3 : 4, s * 0.5, 1.45, 0, [part(cap(0.16, 0.45), fur, s * 0.62, 1.2, 0.12, -0.5, 0, s * 0.5), part(ball(0.19), fur, s * 0.82, 0.93, 0.33),
      ...[-0.09, 0, 0.09].map(d => part(cone(0.035, 0.14, 8), WHITE, s * 0.82 + d, 0.86, 0.52, Math.PI / 2))])),
    part(ring(0.34, 0.07), t.main, 0, 1.62, 0.02, Math.PI / 2), part(cyl(0.24, 0.21, 0.15, 10), GOLD, 0, 2.38, 0),
    ...Array.from({ length: 5 }, (_, i) => part(cone(0.06, 0.18, 8), GOLD, Math.sin(i * 1.2566) * 0.19, 2.53, Math.cos(i * 1.2566) * 0.19))]; },
  // Prussian Archer: blue coat and spiked helmet
  slinger: t => [...boots('#1d1f2b', 0.4, 0.13, 0.15), part(cap(0.22, 0.36), '#2456b8', 0, 0.77, 0),
    part(ring(0.23, 0.05), t.main, 0, 0.66, 0, Math.PI / 2), ...[0.62, 0.78, 0.94].map(y => part(ball(0.04, 8), GOLD, 0, y, 0.23)),
    ...[-0.25, 0.25].map(x => part(rbox(0.16, 0.08, 0.2, 0.03), GOLD, x, 1.02, 0)),
    part(ball(0.23), SKIN, 0, 1.27, 0.02), ...eyes(1.28, 0.22, 0.085, 0.052), part(cap(0.045, 0.2), '#5a3a22', 0, 1.17, 0.23, 0, 0, Math.PI / 2),
    part(ball(0.255), INK, 0, 1.4, -0.04), part(cyl(0.3, 0.3, 0.05), INK, 0, 1.43, 0), part(cone(0.07, 0.35, 10), GOLD, 0, 1.8, -0.04), part(ball(0.06, 8), GOLD, 0, 1.45, 0.24),
    ...limb(4, 0.25, 0.95, 0, [part(rbox(0.1, 0.12, 0.8, 0.03), WOOD, 0.34, 0.86, 0.34), part(ring(0.3, 0.035), WOOD, 0.34, 0.86, 0.6, Math.PI / 2), part(cone(0.06, 0.18, 8), METAL, 0.34, 0.86, 0.95, Math.PI / 2)])],
  // Trabi Rammer: the East German two-stroke
  taxi: t => { const paint = '#8fd6c4'; return [part(rbox(1.04, 0.42, 1.86, 0.16), paint, 0, 0.52, 0), part(rbox(0.94, 0.5, 0.92, 0.2), '#f2ecd8', 0, 0.94, -0.22),
    part(rbox(0.97, 0.28, 0.68, 0.06), '#2b4a72', 0, 0.94, -0.22), part(rbox(0.78, 0.3, 0.94, 0.06), '#2b4a72', 0, 0.94, -0.22),
    part(rbox(0.3, 0.05, 1.7, 0.02), t.main, 0, 0.75, 0.02), part(rbox(0.28, 0.05, 0.9, 0.02), t.main, 0, 1.2, -0.22),
    ...[-0.5, 0.5].map(x => part(rbox(0.08, 0.3, 0.45, 0.04), paint, x, 0.8, -0.74, -0.25)),
    ...[-0.52, 0.52].flatMap(x => [-0.6, 0.6].flatMap(z => wheel(x, 0.27, z, 0.27))),
    ...[-0.34, 0.34].flatMap(x => [part(ring(0.13, 0.035), METAL, x, 0.58, 0.93), part(ball(0.1, 12), GLOW, x, 0.58, 0.9)]),
    part(rbox(0.36, 0.16, 0.06, 0.02), METAL, 0, 0.55, 0.94), part(rbox(1.16, 0.16, 0.18, 0.07), t.main, 0, 0.34, 0.99),
    part(cap(0.07, 0.2), STEEL, -0.3, 0.32, -1.02, Math.PI / 2)]; },
  // Pigeon Gang: city pigeons with attitude
  drones: t => [part(cap(0.22, 0.24), '#9aa3b8', 0, 0, -0.02, Math.PI / 2), part(ball(0.19), '#8b93a8', 0, 0.22, 0.24),
    part(ring(0.16, 0.05), '#3fbf8f', 0, 0.1, 0.19, 1.1), part(cone(0.06, 0.18, 8), '#ffb02e', 0, 0.2, 0.47, Math.PI / 2),
    ...[-0.09, 0.09].flatMap(x => [part(ball(0.06, 10), '#ff8a1f', x, 0.27, 0.38), part(ball(0.03, 8), INK, x, 0.27, 0.43)]),
    ...[-1, 1].flatMap(s => limb(s < 0 ? 6 : 7, s * 0.18, 0.08, 0, [part(rbox(0.55, 0.05, 0.3, 0.02), '#b9c1d4', s * 0.42, 0.13, -0.02, 0, 0, s * 0.35), part(rbox(0.3, 0.045, 0.22, 0.02), '#5d657c', s * 0.75, 0.26, -0.06, 0, 0, s * 0.45)])),
    part(rbox(0.26, 0.05, 0.3, 0.02), '#5d657c', 0, 0.02, -0.4, -0.3), part(ring(0.22, 0.04), t.main, 0, 0, 0.02)],
  // Wall Golem: slabs of the Berlin Wall with graffiti
  golem: t => { const con = '#b9bcc4', dk = '#8d909a';
    const tag = (hex, x, y, w, h, rz = 0) => part(rbox(w, h, 0.05, 0.02), hex, x, y, 0.43, 0, 0, rz);
    return [...[-0.36, 0.36].flatMap(x => limb(x < 0 ? 1 : 2, x, 0.65, 0, [part(rbox(0.46, 0.62, 0.5, 0.05), dk, x, 0.33, 0)])),
    part(rbox(1.3, 1.25, 0.8, 0.04), con, 0, 1.25, 0), part(cyl(0.24, 0.24, 1.36, 14), con, 0, 1.93, 0, 0, 0, Math.PI / 2),
    tag('#ff3f8e', -0.33, 1.45, 0.5, 0.2, 0.5), tag('#2fd2e8', 0.3, 1.2, 0.55, 0.22, -0.4), tag('#ffd21f', -0.15, 0.93, 0.7, 0.17, 0.15), tag('#7ddc3f', 0.36, 1.6, 0.34, 0.16, 0.7), tag(t.main, 0, 1.25, 0.34, 0.34, 0.78),
    ...[-1, 1].flatMap(s => limb(s < 0 ? 3 : 4, s * 0.8, 1.65, 0, [part(rbox(0.36, 0.9, 0.5, 0.05), dk, s * 0.87, 1.22, 0.05, 0, 0, s * 0.18), part(rbox(0.5, 0.42, 0.55, 0.08), con, s * 1.0, 0.6, 0.1)])),
    part(rbox(0.62, 0.5, 0.55, 0.06), dk, 0, 2.35, 0), ...eyes(2.38, 0.29, 0.15, 0.085),
    ...[-0.2, 0.05, 0.22].map((x, i) => part(cyl(0.025, 0.025, 0.3 + i * 0.05, 6), '#a5552c', x, 2.72, -0.05, 0, 0, x))]; },
  // Pumpe: Berlin's cast-iron street water pump
  hydrant: t => { const green = '#1f7a4d', deep = '#155637'; return [
    part(cyl(0.52, 0.58, 0.16, 8), '#6b7082', 0, 0.09, 0), part(cyl(0.3, 0.38, 0.3, 8), deep, 0, 0.3, 0), part(cyl(0.24, 0.27, 0.9, 12), green, 0, 0.88, 0),
    ...[0.48, 1.3].map(y => part(ring(0.29, 0.05), deep, 0, y, 0, Math.PI / 2)), part(cyl(0.34, 0.28, 0.34, 12), green, 0, 1.5, 0),
    part(cone(0.42, 0.34, 12), deep, 0, 1.83, 0), part(ball(0.1, 10), GOLD, 0, 2.06, 0),
    part(cap(0.1, 0.34), green, 0, 1.0, 0.4, Math.PI / 2), part(ring(0.12, 0.045), t.main, 0, 1.0, 0.66), part(ball(0.09, 10), '#35b8ff', 0, 0.86, 0.68),
    ...limb(4, 0.26, 1.15, 0, [part(cap(0.055, 0.6), deep, 0.46, 1.3, 0, 0, 0, -0.75), part(ball(0.12, 10), t.main, 0.72, 1.55, 0)]),
    ...[-0.3, 0.3].flatMap(x => limb(x < 0 ? 1 : 2, x, 0.32, 0.2, [part(rbox(0.24, 0.16, 0.36, 0.06), INK, x, 0.09, 0.5)])),
    ...eyes(1.55, 0.29, 0.13, 0.072)]; },
  tower, king,
};

// baked shading: darker underneath and towards the feet, so shapes read as solid
function shade(g) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, h = max.y - min.y || 1;
  for (let i = 0; i < p.count; i++) {
    const up = (p.getY(i) - min.y) / h, k = (0.7 + 0.36 * Math.min(1, up * 1.35)) * (0.86 + 0.14 * Math.min(1, n.getY(i) + 1));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}
// a roster figure: the shared rig, stretched to its own build, plus its own gear
function figure(type, t) {
  const look = ROSTER[type].look, body = RIGS[look.rig](look, t), [w, h] = SHAPE[type] || [1, 1];
  for (const g of body) {
    g.scale(w, h, w);
    const a = g.attributes.aAnim;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * w, a.getY(i) * h, a.getZ(i) * w);
  }
  return [...body, ...(GEAR[type] ? GEAR[type](t) : [])];
}
const cache = new Map();
export function model(type, team) {
  const k = type + team;
  if (!cache.has(k)) {
    const g = mergeGeometries(BUILD[type] ? BUILD[type](TEAM[team], team) : figure(type, TEAM[team]));
    cache.set(k, type === 'tower' || type === 'king' ? g : shade(g));
  }
  return cache.get(k);
}
export { part, box, rbox, cyl, ball, cone, cap, ring, mergeGeometries };
