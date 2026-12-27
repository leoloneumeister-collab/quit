// Full-screen 3D chest opening. The rarer the card, the longer and louder the show.
// The reward is saved before this runs, so closing or skipping never changes what you got.
import * as THREE from './vendor/three.module.js';
import { face, foil, heartGeometry } from './scene.js';
import * as sfx from './sound.js';

const TIERS = {
  Sweet:     { color: '#ff6fb0', shake: 0.8, spins: 1, sparks: 120, confetti: 0,   rays: 0,  notes: [523, 659, 784] },
  Rare:      { color: '#a96bff', shake: 1.5, spins: 2, sparks: 320, confetti: 60,  rays: 8,  notes: [523, 659, 784, 1047, 1319] },
  Legendary: { color: '#ffc43d', shake: 2.8, spins: 4, sparks: 700, confetti: 260, rays: 18, notes: [392, 523, 659, 784, 1047, 1319, 1568, 2093] },
};
const DROP = 0.5;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => 1 - Math.pow(1 - clamp(v), 3);
const back = (v) => { const t = clamp(v) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
const rand = (a, b) => a + Math.random() * (b - a);

let ui, renderer, onKey;
function build() {
  const root = document.createElement('div');
  root.id = 'reveal';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Chest opening');
  root.innerHTML = '<canvas></canvas><div class="flash"></div><button class="btn mute"></button>'
    + '<div class="caption" aria-live="assertive"><small></small><h3></h3><p></p></div><button class="btn done"></button>';
  document.body.append(root);
  const q = (s) => root.querySelector(s);
  ui = { root, canvas: q('canvas'), flash: q('.flash'), mute: q('.mute'), small: q('small'), title: q('h3'), text: q('p'), caption: q('.caption'), done: q('.done') };
  renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
}

function makeChest() {
  const wood = new THREE.MeshPhysicalMaterial({ color: '#5a0f4a', roughness: 0.35, clearcoat: 1 });
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc44d', roughness: 0.25, metalness: 0.85, emissive: '#4a2800' });
  const group = new THREE.Group();
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  // open box: floor and four walls
  add(group, new THREE.BoxGeometry(3, 0.15, 2), wood, 0, -0.75);
  for (const z of [-0.93, 0.93]) add(group, new THREE.BoxGeometry(3, 1.4, 0.14), wood, 0, 0, z);
  for (const x of [-1.43, 1.43]) add(group, new THREE.BoxGeometry(0.14, 1.4, 1.75), wood, x);
  for (const x of [-1, 1]) add(group, new THREE.BoxGeometry(0.22, 1.46, 2.06), gold, x);
  // lid turns around its back edge
  const lid = new THREE.Group();
  lid.position.set(0, 0.7, -1);
  const half = (r, len) => new THREE.CylinderGeometry(r, r, len, 40, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  add(lid, half(1, 3), wood, 0, 0, 1);
  for (const x of [-1, 1]) add(lid, half(1.03, 0.22), gold, x, 0, 1);
  const lock = add(lid, heartGeometry(), gold, 0, 0, 2.06);
  lock.scale.setScalar(0.25);
  group.add(lid);
  return { group, lid };
}

function backTexture(color) {
  const cv = document.createElement('canvas');
  cv.width = 500; cv.height = 700;
  const g = cv.getContext('2d');
  g.fillStyle = '#3a0832'; g.beginPath(); g.roundRect(0, 0, 500, 700, 36); g.fill();
  g.strokeStyle = color; g.lineWidth = 14; g.beginPath(); g.roundRect(30, 30, 440, 640, 24); g.stroke();
  g.fillStyle = color; g.font = '220px Georgia'; g.textAlign = 'center'; g.fillText('♥', 250, 430);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function soundtrack(tier, open) {
  sfx.tone(110, DROP - 0.05, 0.25, { type: 'triangle', vol: 0.6, to: 45 }); // thud
  const knocks = Math.round(tier.shake * 6);
  for (let i = 0; i < knocks; i++) { // rattles speed up
    const at = DROP + tier.shake * Math.sqrt(i / knocks);
    sfx.tone(180 + i * 14, at, 0.09, { type: 'square', vol: 0.12, to: 90 });
  }
  sfx.noise(DROP, tier.shake, { from: 200, to: 5000, vol: 0.25 }); // riser
  sfx.tone(90, open, 0.9, { vol: 0.8, to: 35 }); // boom
  sfx.noise(open, 0.7, { from: 6000, to: 700, vol: 0.4 });
  tier.notes.forEach((n, i) => sfx.tone(n, open + 0.25 + i * 0.1, 0.5, { type: 'triangle', vol: 0.25 }));
  const chord = open + 0.3 + tier.notes.length * 0.1;
  if (tier.rays) tier.notes.slice(0, 4).forEach((n) => sfx.tone(n, chord, 1.6, { type: 'sine', vol: 0.14 }));
  if (tier.confetti > 100) { // legendary only: brass and sparkle
    for (const n of [262, 330, 392, 523]) sfx.tone(n, chord, 2.2, { type: 'sawtooth', vol: 0.07 });
    for (let i = 0; i < 18; i++) sfx.tone(rand(1800, 3600), chord + i * 0.09, 0.2, { vol: 0.1 });
  }
}

export function show(card, { dupe = false, preview = false, onClose } = {}) {
  sfx.unlock();
  if (!ui) build();
  const tier = TIERS[card.rarity] || TIERS.Sweet;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const open = DROP + tier.shake;
  const reveal = open + 0.6 + tier.spins * 0.45;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#ffffff', '#4a1a55', 1.8));
  const key = new THREE.DirectionalLight('#ffffff', 2); key.position.set(3, 5, 6); scene.add(key);
  const glow = new THREE.PointLight(tier.color, 0, 20); glow.position.set(0, -0.6, 0); scene.add(glow);
  const { group: chest, lid } = makeChest();
  scene.add(chest);

  const additive = { color: tier.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 1.1, 16, 40, 1, true), new THREE.MeshBasicMaterial(additive));
  beam.position.y = 2.8; scene.add(beam);
  const rays = new THREE.Group();
  const rayMat = new THREE.MeshBasicMaterial(additive);
  const rayGeo = new THREE.PlaneGeometry(0.35, 7).translate(0, 4, 0);
  for (let i = 0; i < tier.rays; i++) { const r = new THREE.Mesh(rayGeo, rayMat); r.rotation.z = (i / tier.rays) * Math.PI * 2; rays.add(r); }
  rays.position.set(0, 1.9, -1.4); scene.add(rays);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 10, 96), new THREE.MeshBasicMaterial(additive));
  ring.rotation.x = Math.PI / 2; scene.add(ring);

  const sparkPos = new Float32Array(tier.sparks * 3);
  const sparkVel = Array.from({ length: tier.sparks }, () => [rand(-3, 3), rand(2, 9), rand(-2.5, 2.5)]);
  const sparkGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: tier.color, size: 0.11, transparent: true }));
  sparks.visible = false; sparks.frustumCulled = false; scene.add(sparks);

  const confGeo = new THREE.PlaneGeometry(0.14, 0.22);
  const confMats = ['#ff4f9e', '#ffc43d', '#7a5cff', '#5ce1e6'].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
  const confetti = Array.from({ length: tier.confetti }, (_, i) => {
    const m = new THREE.Mesh(confGeo, confMats[i % 4]);
    m.userData = { x: rand(-6, 6), y: rand(5, 14), z: rand(-3, 3), v: rand(1.5, 3.5), s: rand(2, 8) };
    m.visible = false; scene.add(m);
    return m;
  });

  const holder = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2.5, 3.5);
  const front = new THREE.Mesh(geo, foil(face(card.title, card.colors, card.photo, card.emoji)));
  front.material.side = THREE.FrontSide;
  const rear = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: backTexture(tier.color), transparent: true }));
  rear.rotation.y = Math.PI;
  holder.add(front, rear); holder.visible = false; scene.add(holder);

  const rarityName = `${card.rarity}${preview ? ' preview' : ''}`;
  ui.root.hidden = false;
  ui.root.className = card.rarity.toLowerCase();
  ui.root.style.setProperty('--glow', tier.color);
  ui.caption.classList.remove('show');
  ui.flash.classList.remove('go');
  ui.small.textContent = rarityName;
  ui.title.textContent = card.title;
  ui.text.textContent = preview ? 'Animation preview. Nothing was added.' : dupe ? 'You had this one, so you get ♥ 50.' : 'New card in your wardrobe!';
  document.body.style.overflow = 'hidden';

  const label = () => (ui.mute.textContent = sfx.muted ? '🔇 Sound off' : '🔊 Sound on');
  label();
  ui.mute.onclick = () => { sfx.setMuted(!sfx.muted); label(); };

  let start = performance.now(), done = false;
  const finish = () => {
    done = true;
    ui.caption.classList.add('show');
    ui.done.textContent = preview ? 'Close' : 'Nice!';
  };
  const close = () => {
    renderer.setAnimationLoop(null);
    sfx.hush();
    scene.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.uniforms?.map.value.dispose(); o.material.dispose(); } });
    ui.root.hidden = true;
    document.body.style.overflow = '';
    removeEventListener('keydown', onKey);
    onClose?.();
  };
  const skip = () => { start = performance.now() - (reveal + 0.2) * 1000; sfx.hush(); finish(); };
  ui.done.textContent = 'Skip';
  ui.done.onclick = () => (done ? close() : skip());
  onKey = (e) => e.key === 'Escape' && (done ? close() : skip());
  addEventListener('keydown', onKey);
  ui.done.focus();

  if (still) skip(); else soundtrack(tier, open);

  renderer.setAnimationLoop(() => {
    const t = (performance.now() - start) / 1000;
    const w = ui.canvas.clientWidth, h = ui.canvas.clientHeight;
    if (ui.canvas.width !== Math.floor(w * renderer.getPixelRatio()) || ui.canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();

    const after = t - open;
    // drop in, then rattle harder and harder
    const tension = after < 0 ? clamp((t - DROP) / tier.shake) : 0;
    const bounce = t < DROP ? 9 * (1 - (t / DROP) ** 2) : 0;
    const sink = ease((after - 0.7) / 0.8); // chest makes room for the card
    chest.position.set(Math.sin(t * 55) * 0.09 * tension, -1.2 + bounce + Math.abs(Math.sin(t * 27)) * 0.22 * tension - sink * 1.6, 0);
    chest.rotation.set(0, -0.35 + Math.sin(t * 0.8) * 0.12, Math.sin(t * 40) * 0.09 * tension);
    chest.scale.setScalar(1 - sink * 0.3);
    lid.rotation.x = -back(after / 0.45) * 1.9 - (after < 0 ? Math.abs(Math.sin(t * 30)) * 0.08 * tension : 0);

    if (after >= 0 && after < 0.1) ui.flash.classList.add('go');
    glow.intensity = after < 0 ? tension * 8 : 60;
    glow.position.y = chest.position.y + 0.5;
    beam.material.opacity = after < 0 ? 0 : ease(after / 0.3) * (0.28 - 0.16 * ease((t - reveal) / 1));
    beam.position.y = chest.position.y + 8.4;
    rayMat.opacity = ease((t - reveal) / 0.6) * 0.3;
    rays.rotation.z = t * 0.25;
    ring.material.opacity = after < 0 ? 0 : 1 - clamp(after / 0.9);
    ring.scale.setScalar(1 + ease(after / 0.9) * 6);
    ring.position.y = chest.position.y;

    sparks.visible = after >= 0;
    if (after >= 0) {
      for (let i = 0; i < tier.sparks; i++) {
        const [vx, vy, vz] = sparkVel[i];
        sparkPos.set([vx * after, chest.position.y + 0.5 + vy * after - 4.5 * after * after, vz * after], i * 3);
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparks.material.opacity = 1 - clamp((after - 1) / 1.2);
    }
    for (const c of confetti) {
      const { x, y, z, v, s } = c.userData;
      c.visible = t > reveal;
      const fall = ((y - (t - reveal) * v) % 14 + 14) % 14 - 6;
      c.position.set(x + Math.sin(t * 2 + s) * 0.3, fall, z);
      c.rotation.set(t * s, t * s * 0.6, s);
    }

    // card flies out spinning and lands face up
    const rise = ease((after - 0.15) / (reveal - open - 0.15));
    holder.visible = after > 0.15;
    holder.position.set(0, THREE.MathUtils.lerp(-1.2, 0.55, rise) + (done ? Math.sin(t * 1.6) * 0.07 : 0), 1.2 * rise);
    holder.scale.setScalar(0.2 + 0.8 * back(rise));
    holder.rotation.set(0, (1 - rise) * Math.PI * 2 * tier.spins + (rise === 1 ? Math.sin(t * 1.2) * 0.3 : 0), 0);
    front.material.uniforms.time.value = t * (card.rarity === 'Legendary' ? 5 : 1);

    // fit narrow screens, and punch the camera when the lid blows open
    const fit = Math.max(12.5, 3.6 / (Math.tan(THREE.MathUtils.degToRad(20)) * camera.aspect));
    const punch = after > 0 ? Math.exp(-after * 4) : 0;
    const power = tier.shake / 2.8;
    camera.position.set(Math.sin(t * 70) * punch * 0.25 * power, 1.2 + Math.cos(t * 60) * punch * 0.2 * power, fit - tension * 1.6 - punch * 1.5);
    camera.lookAt(0, 0.1, 0);

    if (!done && t >= reveal) finish();
    renderer.render(scene, camera);
  });
}
