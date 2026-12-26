// What makes each figure recognisable at a glance: body shape [width, height] and its own gear.
import { part, box, rbox, cyl, ball, cone, cap, ring } from './models.js';
const INK = '#161722', WHITE = '#f4f6ff', GOLD = '#ffc93c', WOOD = '#8a5a3b', STEEL = '#5b6274', METAL = '#aab2c4', RED = '#e8332a';

export const SHAPE = {
  doner: [1.2, 1], punk: [0.85, 1.08], raver: [0.8, 0.95], bouncer: [1.25, 1.2], builder: [1.1, 0.95], drummer: [0.85, 0.85], guard: [0.9, 1.2], post: [1, 0.92],
  sweep: [0.78, 1.18], courier: [0.9, 1], skater: [0.85, 0.82], painter: [1, 0.95], busker: [0.95, 1.05], spaeti: [1.3, 0.95], baker: [1.2, 0.9], knight: [1.15, 1.12],
  jester: [0.8, 0.8], organ: [1.05, 1.05], tourist: [1.15, 0.9], worker: [1.2, 1.02], fire: [1.15, 1.08], police: [1, 1.14], prof: [0.85, 1.1], boxer: [1.3, 0.9], lady: [0.95, 1.2],
};
const flag = (x, c) => [part(cyl(0.025, 0.025, 1.5, 8), WOOD, x, 1.5, -0.25), part(rbox(0.5, 0.34, 0.03, 0.01), c, x + 0.27, 2.04, -0.25)];
const orbit = (n, y, r, make) => Array.from({ length: n }, (_, i) => make(Math.cos(i / n * 6.283) * r, y, Math.sin(i / n * 6.283) * r, i)).flat();

export const GEAR = {
  // people
  doner: t => [part(cyl(0.14, 0.09, 0.7), '#8a4a22', 0, 1.25, -0.42), part(cyl(0.03, 0.03, 1.0, 6), METAL, 0, 1.25, -0.42)],
  punk: () => [-1, 1].flatMap(s => [-0.07, 0.07].map(z => part(cone(0.05, 0.22, 8), METAL, s * 0.3, 1.12, z, 0, 0, -s * 0.5))),
  raver: () => [part(ring(0.5, 0.025), '#39ff9c', 0, 0.95, 0, 1.3), part(rbox(0.3, 0.45, 0.2, 0.05), INK, 0, 0.85, -0.3), part(cyl(0.1, 0.1, 0.05), '#ff2fa0', 0, 0.9, -0.41, 1.57)],
  bouncer: () => [part(ring(0.2, 0.035), GOLD, 0, 0.95, 0.14, 1.1), part(cyl(0.05, 0.06, 0.9), GOLD, -0.62, 0.45, 0.2), part(ball(0.09), GOLD, -0.62, 0.93, 0.2), part(cap(0.03, 0.4), '#c81e5a', -0.45, 0.85, 0.2, 0, 0, 1.57)],
  builder: () => [part(rbox(0.5, 0.4, 0.3, 0.04), WOOD, 0, 0.9, -0.38), ...[-0.12, 0.05, 0.14].map((x, i) => part(rbox(0.16, 0.12, 0.2, 0.02), '#b4522d', x, 1.16 + i * 0.05, -0.38, 0, i))],
  drummer: t => flag(-0.3, t.main),
  guard: () => [part(cap(0.1, 0.5), '#1f4fae', 0, 0.9, -0.3, 0, 0, 0.6), ...[-0.1, 0.1].map(x => part(ball(0.09), INK, x, 0.55, 0.25))],
  post: () => [part(rbox(0.55, 0.45, 0.28, 0.08), '#c98a2a', 0, 0.85, -0.36), part(rbox(0.2, 0.16, 0.02, 0.01), WHITE, -0.1, 1.12, -0.36, 0, 0, 0.3), ...[-1, 1].map(s => part(rbox(0.35, 0.14, 0.03, 0.01), WHITE, s * 0.36, 1.72, -0.05, 0, 0, s * 0.45))],
  sweep: () => [part(ring(0.3, 0.035), INK, 0, 0.9, -0.25), part(cyl(0.02, 0.02, 0.9, 6), STEEL, -0.35, 1.3, -0.25), ...orbit(8, 0, 0.14, (x, y, z) => [part(cone(0.02, 0.18, 6), INK, -0.35 + x, 1.78, -0.25 + z, z * 4, 0, -x * 4)])],
  courier: () => [part(rbox(0.55, 0.55, 0.38, 0.06), '#ff7a2a', 0, 1.15, -0.42), part(rbox(0.4, 0.08, 0.4, 0.02), WHITE, 0, 1.2, -0.42)],
  skater: () => [part(cyl(0.02, 0.02, 0.35, 6), STEEL, 0.22, 1.85, 0), part(ball(0.06), RED, 0.22, 2.05, 0)],
  painter: () => ['#ff3f8e', '#2fd2e8', '#ffd21f'].flatMap((c, i) => [part(cyl(0.09, 0.09, 0.3), c, -0.2 + i * 0.2, 0.95, -0.34), part(ball(0.07), c, -0.35 + i * 0.35, 0.08, 0.34)]),
  busker: () => [part(cyl(0.2, 0.16, 0.14), '#3a2a20', -0.42, 0.08, 0.35), ...[0, 1, 2].map(i => part(ball(0.05), GOLD, -0.48 + i * 0.07, 0.18, 0.35)), part(ball(0.08), '#b02be0', 0.45, 1.75, 0), part(cyl(0.015, 0.015, 0.3, 6), '#b02be0', 0.52, 1.9, 0)],
  spaeti: () => [part(rbox(0.55, 0.4, 0.34, 0.03), '#c9372d', 0, 0.85, -0.42), ...[-0.15, 0, 0.15].flatMap(x => [part(cyl(0.055, 0.055, 0.22, 10), '#2f8f4a', x, 1.14, -0.42), part(cyl(0.025, 0.025, 0.1, 8), '#2f8f4a', x, 1.3, -0.42)])],
  baker: () => [part(cyl(0.34, 0.26, 0.28), '#b98a55', 0, 1.0, -0.42), ...[-0.15, 0.02, 0.17].map((x, i) => part(cap(0.07, 0.34), '#d89a45', x, 1.3, -0.42, 0.2 * i - 0.2, 0, x))],
  knight: t => [part(rbox(0.62, 0.85, 0.05, 0.02), t.main, 0, 0.75, -0.3, 0.12), ...[-1, 1].map(s => part(ball(0.15), METAL, s * 0.32, 1.02, 0))],
  jester: () => orbit(3, 1.85, 0.42, (x, y, z, i) => [part(ball(0.09), [RED, GOLD, '#2fb45a'][i], x, y, z)]),
  organ: () => [part(cap(0.12, 0.2), '#7a4a22', 0.3, 1.14, -0.1), part(ball(0.11), '#c99a6a', 0.3, 1.42, -0.06), ...[0, 1, 2].map(i => part(ball(0.045), '#2fd2e8', -0.5 - i * 0.08, 1.4 + i * 0.22, 0.2))],
  tourist: () => [part(cyl(0.45, 0.45, 0.04), '#f2e3b0', 0, 1.47, 0.02), part(rbox(0.45, 0.3, 0.02, 0.01), WHITE, -0.42, 0.75, 0.3, -0.5, 0.3), part(rbox(0.3, 0.04, 0.02, 0.01), RED, -0.42, 0.77, 0.32, -0.5, 0.3, 0.5)],
  worker: () => [part(cone(0.22, 0.6), '#ff7a1a', -0.55, 0.3, 0.15), part(cyl(0.13, 0.15, 0.1), WHITE, -0.55, 0.3, 0.15), part(rbox(0.4, 0.06, 0.44, 0.02), GOLD, -0.55, 0.03, 0.15)],
  fire: () => [...[-0.14, 0.14].map(x => part(cap(0.11, 0.45), '#d93a2a', x, 0.95, -0.38)), part(ring(0.26, 0.045), INK, 0, 0.6, -0.2, 1.2)],
  police: () => [part(ball(0.1), '#3f8fff', 0, 1.72, 0.03), part(ring(0.09, 0.02), METAL, -0.26, 0.58, 0.22), part(ring(0.09, 0.02), METAL, -0.14, 0.54, 0.24, 0.5)],
  prof: () => [part(rbox(0.9, 0.6, 0.06, 0.02), '#1f4a38', -0.05, 1.4, -0.4), part(rbox(0.98, 0.68, 0.03, 0.02), WOOD, -0.05, 1.4, -0.44), ...[0.16, 0, -0.14].map(y => part(box(0.5, 0.035, 0.02), WHITE, -0.12, 1.45 + y, -0.36))],
  boxer: t => [part(rbox(0.5, 0.16, 0.4, 0.06), GOLD, 0, 0.55, 0), part(ring(0.3, 0.05), t.main, 0, 1.34, 0, 1.57)],
  lady: () => orbit(5, 0.5, 0.55, (x, y, z, i) => [part(ball(0.07 + (i % 2) * 0.03), '#bfe0ff', x, y + i * 0.17, z)]),
  // animals
  boar: () => [-0.12, 0.12, 0.34].flatMap(z => [-1, 1].map(s => part(cone(0.05, 0.3, 6), '#e8e0d0', s * 0.22, 0.95, z - 0.2, 0, 0, -s * 0.6))),
  fox: t => [part(ball(0.12), INK, 0, 0.98, 0.25), part(rbox(0.5, 0.09, 0.1, 0.02), INK, 0, 0.98, 0.56)],
  elephant: t => [part(rbox(1.2, 0.14, 1.0, 0.05), t.main, 0, 1.55, -0.1), part(rbox(0.7, 0.4, 0.6, 0.08), GOLD, 0, 1.8, -0.15), part(cone(0.5, 0.4, 4), RED, 0, 2.2, -0.15, 0, 0.78)],
  hippo: () => [part(ring(0.5, 0.16), '#ff8fb0', 0, 0.82, -0.05, 1.57), part(ball(0.12), GOLD, 0, 1.3, 0.62)],
  dackel: t => [part(rbox(0.24, 0.2, 0.5, 0.08), '#e8c27a', 0, 0.45, -0.02)],
  raccoon: () => [part(ball(0.19), '#c9b58a', 0, 0.62, -0.14), part(ball(0.07), GOLD, 0, 0.82, -0.14)],
  // vehicles
  bus: () => [part(rbox(0.8, 0.26, 0.06, 0.02), INK, 0, 1.86, 0.9), part(rbox(0.6, 0.09, 0.02, 0.01), GOLD, 0, 1.86, 0.94)],
  ubahn: () => [part(rbox(1.2, 0.3, 0.3, 0.05), STEEL, 0, 0.4, 1.28), ...[-0.4, -0.13, 0.13, 0.4].map(x => part(cone(0.1, 0.3, 4), METAL, x, 0.4, 1.52, 1.57))],
  rickshaw: () => [part(cyl(0.02, 0.02, 1.0, 6), METAL, -0.4, 1.5, -0.6), part(rbox(0.4, 0.26, 0.02, 0.01), '#ffd21f', -0.2, 1.9, -0.6)],
  truck: () => [part(cap(0.22, 0.9), '#c9642d', 0, 2.05, -0.35, 1.57), part(cap(0.1, 0.95), '#ffd21f', 0, 2.28, -0.35, 1.57), part(cyl(0.02, 0.02, 0.35, 6), INK, 0, 1.6, -0.35)],
  engine: () => [...[-0.2, 0.2].map(x => part(rbox(0.07, 0.07, 1.6, 0.02), METAL, x, 1.7, -0.2, 0.18)), ...[-0.8, -0.4, 0, 0.4].map(z => part(box(0.4, 0.05, 0.05), METAL, 0, 1.7 + (z + 0.2) * -0.18, z)), part(cyl(0.09, 0.14, 0.4), GOLD, 0, 1.3, 0.75, 1.3), part(ball(0.12), '#3f8fff', 0, 1.35, 0.45)],
  sweeper: () => [part(cyl(0.3, 0.3, 0.7), '#c9cfdc', 0, 1.55, -0.3, 0, 0, 1.57), ...[-0.55, 0.55].map(x => part(ring(0.34, 0.09), '#3f8fd8', x, 0.18, 0.75, 1.57))],
  // flyers
  airlift: () => [-0.35, 0, 0.3].flatMap((z, i) => [part(rbox(0.22, 0.2, 0.22, 0.03), WOOD, 0.05 * i, -0.45 - i * 0.06, z), part(cone(0.2, 0.18), [RED, WHITE, GOLD][i], 0.05 * i, -0.16 - i * 0.02, z)]),
  zeppelin: () => [-0.3, 0.3].flatMap(x => [part(cap(0.07, 0.12), '#b7262f', x, -0.62, 0.1), part(ball(0.07), '#f2c49c', x, -0.44, 0.1), part(cyl(0.008, 0.008, 0.3, 4), INK, x * 0.8, -0.28, 0.1)]),
  balloon: () => orbit(4, -0.35, 0.3, (x, y, z) => [part(ball(0.11), '#c9a25a', x, y, z)]),
  angel: () => [part(rbox(0.3, 0.34, 0.06, 0.03), GOLD, -0.34, 0.3, 0.12), part(ring(0.34, 0.02), '#fff2b0', 0, 1.08, 0, 1.57)],
  crows: () => [part(cyl(0.11, 0.11, 0.1), INK, 0, 0.42, 0.24), part(cyl(0.17, 0.17, 0.025), INK, 0, 0.37, 0.24)],
  swans: () => [part(cap(0.07, 0.3), WHITE, 0, 0.4, 0.3, 0.3), part(ball(0.11), WHITE, 0, 0.62, 0.38), part(cone(0.05, 0.18, 8), '#ff8a1f', 0, 0.6, 0.55, 1.57), part(cyl(0.1, 0.08, 0.08, 6), GOLD, 0, 0.76, 0.38)],
};
