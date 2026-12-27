// The body: a glass figure with organs inside, all generated in code. Units are metres, feet at y=0.
import * as T from './vendor/three.module.min.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const ell = (x, y, z, cx, cy, cz, a, b, c) => {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = Math.hypot(px / a, py / b, pz / c), k1 = Math.hypot(px / a / a, py / b / b, pz / c / c);
  return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
};
const cap = (x, y, z, A, B, r0, r1) => {
  const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2];
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (r0 + (r1 - r0) * h);
};
function figure(X, y, z) {
  const x = Math.abs(X);
  let d = ell(x, y, z, 0, 1.675, .0, .077, .108, .096);
  d = smin(d, ell(x, y, z, 0, 1.612, .028, .054, .064, .064), .05);
  d = smin(d, cap(x, y, z, [0, 1.44, -.014], [0, 1.58, -.004], .054, .05), .04);
  let t = ell(x, y, z, 0, 1.285, -.002, .163, .205, .108);
  t = smin(t, cap(x, y, z, [0, 1.43, -.014], [.165, 1.4, -.012], .046, .056), .07);
  t = smin(t, ell(x, y, z, .07, 1.315, .058, .075, .06, .045), .05);
  t = smin(t, ell(x, y, z, 0, 1.08, 0, .13, .18, .088), .09);
  t = smin(t, ell(x, y, z, 0, .925, -.006, .158, .115, .1), .08);
  d = smin(d, t, .06);
  let a = cap(x, y, z, [.188, 1.395, -.012], [.262, 1.125, -.02], .054, .039);
  a = smin(a, cap(x, y, z, [.262, 1.125, -.02], [.318, .885, .035], .04, .026), .025);
  a = smin(a, ell(x, y, z, .334, .8, .052, .022, .07, .036), .03);
  a = smin(a, cap(x, y, z, [.318, .85, .06], [.306, .79, .085], .013, .01), .015);
  d = smin(d, a, .035);
  let l = cap(x, y, z, [.088, .88, -.002], [.1, .5, .008], .088, .055);
  return smin(d, l, .05);
}

// Surface nets: turns a distance function into a smooth mesh.
function mesh(f, lo, hi, s) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), id = new Int32Array(v.length).fill(-1), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    v[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    const g = (a, b, e) => v[at(i + a, j + b, k + e)];
    const edge = (a, b, e, A, B, E) => {
      const p = g(a, b, e), q = g(A, B, E);
      if (p < 0 !== q < 0) { const t = p / (p - q); x += a + (A - a) * t; y += b + (B - b) * t; z += e + (E - e) * t; c++; }
    };
    for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) { edge(0, u, w, 1, u, w); edge(u, 0, w, u, 1, w); edge(u, w, 0, u, w, 1); }
    if (c) { id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s); }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = v[at(i, j, k)] < 0;
    if (p !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !p);
    if (p !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !p);
    if (p !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !p);
  }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals();
  return G;
}

const lungSDF = side => (x, y, z) => {
  const X = x * side, u = Math.min(1, Math.max(0, (y - 1.15) / .27)); // 0 at the base, 1 at the tip
  const w = Math.sqrt(Math.max(.02, 1 - u ** 2.6)), cx = .079 - .02 * u;
  let d = (Math.hypot((X - cx) / (.063 * w), (z + .006 + .012 * u) / (.082 * w)) - 1) * .055 * w;
  d = -smin(-d, y - (1.165 + .035 * Math.max(0, 1 - ((X - .07) / .07) ** 2 - (z / .1) ** 2)), .018); // domed base over the diaphragm
  d = Math.max(d, y - 1.418, .02 - X);
  d = -smin(-d, ell(X, y, z, side > 0 ? .012 : -.004, 1.25, .05, .054, .062, .055), .012); // room for the heart
  const cut = (y0, k) => Math.exp(-(((y - y0 - z * k) / .0035) ** 2)) * .006; // grooves between the lobes
  return (d + cut(1.27, -.75) + (side < 0 && z > -.01 ? cut(1.315, .1) : 0)) * .8;
};
const heartSDF = (x, y, z) => {
  let d = ell(x, y, z, .012, 1.268, .046, .036, .036, .03);
  d = smin(d, ell(x, y, z, .03, 1.24, .054, .027, .038, .025), .03);
  d = smin(d, cap(x, y, z, [.004, 1.29, .04], [-.002, 1.335, .026], .013, .011), .012);
  return smin(d, cap(x, y, z, [.02, 1.29, .042], [.032, 1.318, .032], .011, .009), .012);
};
const brainSDF = (x, y, z) => {
  const X = Math.abs(x);
  let d = ell(X, y, z, .029, 1.702, -.004, .034, .05, .074);
  d = smin(d, ell(X, y, z, .03, 1.678, .012, .03, .026, .045), .015);
  const a = x * 95, b = y * 95, c = z * 95;
  const w = Math.sin(a + 1.9 * Math.sin(b * .8 + c * .35)) * Math.sin(c + 1.7 * Math.sin(a * .7 + b * .5)) + .6 * Math.sin(b * 1.15 + 1.6 * Math.sin(c * .8));
  d += .0036 * Math.pow(1 - Math.min(1, Math.abs(w) * 1.5), 2) + (X < .003 ? .003 : 0);
  const cb = ell(X, y, z, .02, 1.652, -.05, .028, .018, .024) + .0012 * Math.sin(y * 900);
  return Math.min(d, cb, cap(x, y, z, [0, 1.655, -.02], [0, 1.59, -.026], .011, .008));
};

const C = h => new T.Color(h);
export function createBody(canvas, { onPick, reduced = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 20), root = new T.Group();
  scene.add(root);
  scene.add(new T.HemisphereLight(0xffffff, 0xb58a86, 2.1));
  const sun = new T.DirectionalLight(0xfff4e2, 2.6); sun.position.set(-1.6, 2.6, 2.2); scene.add(sun);

  // Glass skin
  const skinU = { rim: { value: C('#ffffff') }, deep: { value: C('#2b6f86') }, op: { value: 1 } };
  const skin = new T.Mesh(mesh(figure, [-.4, .56, -.16], [.4, 1.82, .16], .0115), new T.ShaderMaterial({
    uniforms: skinU, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 n,v;varying float y;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);y=position.y;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform vec3 rim,deep;uniform float op;varying vec3 n,v;varying float y;void main(){vec3 N=normalize(n);float f=1.-abs(dot(N,normalize(v)));
      float edge=pow(f,2.6);float spec=pow(max(dot(reflect(-normalize(vec3(-.5,.8,.7)),N),normalize(v)),0.),26.);
      vec3 c=mix(rim,deep,smoothstep(.62,1.,f)*.75);float a=(.13+edge*.75+spec*.55)*smoothstep(.62,.86,y)*op;gl_FragColor=vec4(mix(c,vec3(1.),spec*.8),min(a,.95));
      #include <colorspace_fragment>
    }`
  }));
  skin.renderOrder = 5; root.add(skin);

  const organ = (geo, sick, well, o = {}) => {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ roughness: .55, ...o }));
    m.userData = { sick: C(sick), well: C(well), v: 0 }; root.add(m); return m;
  };
  const brain = organ(mesh(brainSDF, [-.075, 1.575, -.09], [.075, 1.765, .08], .0029), '#8d7f86', '#ff9aa0');
  const lungs = [1, -1].map(s => organ(mesh(lungSDF(s), s > 0 ? [.01, 1.13, -.1] : [-.16, 1.13, -.1], s > 0 ? [.16, 1.43, .08] : [-.01, 1.43, .08], .0048), '#6b625f', '#ff8f86', { transparent: true, opacity: .95 }));
  const heart = organ(mesh(heartSDF, [-.045, 1.185, 0], [.075, 1.355, .1], .0034), '#8f3b40', '#e0263c', { roughness: .35 });
  brain.userData.id = 'brain'; heart.userData.id = 'heart'; lungs.forEach(l => l.userData.id = 'lungs');
  heart.geometry.translate(-.015, -1.26, -.048); heart.position.set(.015, 1.26, .048);
  lungs.forEach((l, i) => { const x = i ? -.075 : .075; l.geometry.translate(-x, -1.29, 0); l.position.set(x, 1.29, 0); });

  // Airway and vessels
  const tube = (pts, r, mat) => { const c = new T.CatmullRomCurve3(pts.map(p => V(...p))); root.add(new T.Mesh(new T.TubeGeometry(c, 48, r, 8), mat)); return c; };
  const air = new T.MeshStandardMaterial({ color: '#f3e3d6', roughness: .6 });
  tube([[0, 1.56, .012], [0, 1.46, .004], [0, 1.365, -.004]], .0085, air);
  for (const s of [1, -1]) tube([[0, 1.368, -.004], [s * .022, 1.34, -.006], [s * .055, 1.31, -.006]], .006, air);
  const red = new T.MeshStandardMaterial({ color: '#d8344a', roughness: .5, transparent: true, opacity: .8 });
  const paths = [tube([[.0, 1.33, .026], [.006, 1.36, .008], [.004, 1.3, -.05], [0, 1.1, -.045], [0, .97, -.03]], .0062, red)];
  for (const s of [1, -1]) {
    paths.push(tube([[.002, 1.355, .012], [s * .024, 1.44, .0], [s * .03, 1.55, .002], [s * .034, 1.63, .0]], .0034, red));
    paths.push(tube([[.002, 1.355, .012], [s * .1, 1.405, -.012], [s * .19, 1.385, -.012], [s * .258, 1.13, -.02], [s * .312, .9, .032], [s * .33, .8, .05]], .0032, red));
    paths.push(tube([[0, .97, -.03], [s * .05, .9, -.005], [s * .09, .78, .01], [s * .098, .58, .01]], .0042, red));
  }
  const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const cells = new T.InstancedMesh(new T.SphereGeometry(.0052, 8, 6), new T.MeshStandardMaterial({ color: '#ffe0d8', emissive: '#e0263c', emissiveIntensity: .35 }), 90);
  const cell = Array.from({ length: 90 }, (_, i) => ({ c: paths[i % paths.length], t: rnd(), s: .7 + rnd() * .6 }));
  root.add(cells);

  // THC stored through the body: one speck disappears for every bit that leaves
  const N = 1500, pos = new Float32Array(N * 3), th = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N;) {
    const x = (rnd() - .5) * .7, y = .72 + rnd() * 1.04, z = (rnd() - .5) * .24;
    if (figure(x, y, z) > -.012) continue;
    pos.set([x, y, z], i * 3); th[i] = rnd(); ph[i] = rnd() * 6.28; i++;
  }
  const spG = new T.BufferGeometry();
  spG.setAttribute('position', new T.BufferAttribute(pos, 3)); spG.setAttribute('th', new T.BufferAttribute(th, 1)); spG.setAttribute('ph', new T.BufferAttribute(ph, 1));
  const spU = { left: { value: 1 }, t: { value: 0 }, px: { value: 1 }, hot: { value: 0 } };
  const specks = new T.Points(spG, new T.ShaderMaterial({ uniforms: spU, transparent: true, depthWrite: false,
    vertexShader: `attribute float th,ph;uniform float left,t,px,hot;varying float a;void main(){vec3 p=position+.005*vec3(sin(t*.7+ph),cos(t*.5+ph*2.),sin(t*.6+ph*3.));a=smoothstep(0.,.04,left-th);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.0068+.003*hot)*a/-m.z;}`,
    fragmentShader: `varying float a;void main(){float r=length(gl_PointCoord-.5);if(r>.5||a<.01)discard;vec3 c=mix(vec3(.93,.86,.35),vec3(.33,.4,.1),smoothstep(.12,.5,length(gl_PointCoord-vec2(.38,.36))));gl_FragColor=vec4(c,a*.92);
      #include <colorspace_fragment>
    }` }));
  specks.renderOrder = 6; root.add(specks);

  // Smoke
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.5, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(cv);
  const puffs = Array.from({ length: 54 }, (_, i) => {
    const inside = i < 26, s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: inside ? '#4b4542' : '#8c7f7b', transparent: true, depthWrite: false, depthTest: false }));
    s.userData = inside ? { in: 1, x: (i % 2 ? -1 : 1) * (.055 + rnd() * .05), y: 1.2 + rnd() * .17, z: .03 + rnd() * .04, r: .05 + rnd() * .05, p: rnd() * 6.28 }
      : { x: (rnd() - .5) * 1.1, y: 1 + rnd() * .95, z: (rnd() - .5) * .5, r: .3 + rnd() * .45, p: rnd() * 6.28 };
    s.renderOrder = inside ? 4 : 7; (inside ? root : scene).add(s); return s;
  });

  // Camera and controls
  const VIEW = { all: [0, 1.3, 1.2], brain: [0, 1.67, .42], heart: [.01, 1.27, .42], lungs: [0, 1.29, .56], thc: [0, 1.24, 1.0] };
  const cur = { x: 0, y: 1.3, s: 1.2 }, spin = { y: -.35, x: .04, vy: 0 };
  let goal = VIEW.all, focus = null, w = 1, h = 1, breath = null, drag = null, idle = 0, visible = true, onFrame = null, raf = 0, last = 0, clock = 0;
  const body = { cur: null, to: null };
  const resize = () => {
    w = canvas.clientWidth || 1; h = canvas.clientHeight || 1; renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); spU.px.value = h * renderer.getPixelRatio() / (2 * Math.tan(13 * Math.PI / 180)); if (reduced) draw(performance.now());
  };
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) kick(); }); io.observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0, touch: e.pointerType === 'touch' }; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    spin.y += dx * .009; spin.vy = dx * .009; if (!drag.touch) spin.x = Math.max(-.5, Math.min(.6, spin.x + dy * .005)); idle = 0; kick();
  });
  const ray = new T.Raycaster();
  const up = e => {
    if (drag && drag.moved < 8 && e.type === 'pointerup') {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
      onPick?.(ray.intersectObjects([brain, heart, ...lungs])[0]?.object.userData.id || null);
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: -.2, ArrowRight: .2 }[e.key]; if (k) { spin.y += k; idle = 0; e.preventDefault(); kick(); } });

  const M = new T.Matrix4(), tmp = V(0, 0, 0);
  function draw(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000 || 0)); last = now; clock += reduced ? 0 : dt; const t = clock;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
    if (body.to) { body.cur ||= { ...body.to }; for (const i in body.to) body.cur[i] += (body.to[i] - body.cur[i]) * k; }
    const b = body.cur || { brain: 0, lungs: 0, heart: 0, thc: 0, haze: 1 };
    // On narrow canvases, pull back until the shoulders fit
    const span = goal[2] * Math.max(1, (goal === VIEW.all || goal === VIEW.thc ? .74 : .95) / (w / h));
    cur.x += (goal[0] - cur.x) * k; cur.y += (goal[1] - cur.y) * k; cur.s += (span - cur.s) * k;
    idle += dt; if (!drag) { spin.y += spin.vy; spin.vy *= .92; }
    const sway = !reduced && idle > 2 ? Math.sin(t * .35) * .0016 : 0; spin.y += sway;
    root.rotation.y = spin.y; const dist = cur.s / 2 / Math.tan(13 * Math.PI / 180);
    cam.position.set(cur.x, cur.y + Math.sin(spin.x) * dist, Math.cos(spin.x) * dist); cam.lookAt(cur.x, cur.y, 0);

    for (const [o, v] of [[brain, b.brain], [heart, b.heart], [lungs[0], b.lungs], [lungs[1], b.lungs]]) {
      o.material.color.copy(o.userData.sick).lerp(o.userData.well, v);
      const f = focus === o.userData.id ? .12 : 0; o.material.emissive.copy(o.userData.well).multiplyScalar(f);
    }
    const bpm = 96 - 30 * b.heart, bt = t * bpm / 60 % 1, beat = Math.exp(-((bt - .12) ** 2) / .004) + .6 * Math.exp(-((bt - .34) ** 2) / .004);
    heart.scale.setScalar(1 + .07 * beat);
    const br = breath ?? (.5 - .5 * Math.cos(t * 1.4)); lungs.forEach(l => l.scale.set(1 + .06 * br, 1 + .035 * br, 1 + .07 * br));
    cell.forEach((c, i) => { c.t = (c.t + dt * .16 * c.s * (1 + beat)) % 1; c.c.getPointAt(c.t, tmp); M.makeTranslation(tmp.x, tmp.y, tmp.z); cells.setMatrixAt(i, M); });
    cells.instanceMatrix.needsUpdate = true;
    spU.left.value = 1 - b.thc; spU.t.value = t; spU.hot.value += ((focus === 'thc' ? 1 : 0) - spU.hot.value) * k;
    skinU.op.value += ((focus && focus !== 'thc' ? .6 : 1) - skinU.op.value) * k;
    for (const s of puffs) {
      const u = s.userData, q = u.p + t * .22;
      s.position.set(u.x + Math.sin(q) * (u.in ? .008 : .12), u.y + Math.cos(q * .8) * (u.in ? .01 : .07), u.z);
      s.scale.setScalar(u.r * (1 + .15 * Math.sin(q * 1.3))); s.material.rotation = q * .3;
      s.material.opacity = u.in ? .75 * (1 - b.lungs) ** 1.6 : .34 * b.haze;
      s.visible = s.material.opacity > .01;
    }
    root.updateMatrixWorld(); cam.updateMatrixWorld(); renderer.render(scene, cam); onFrame?.();
  }
  function loop(now) { raf = 0; if (!visible || document.hidden) return; draw(now); if (!reduced) kick(); }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  resize(); kick();

  const ANCHOR = { brain: V(0, 1.72, 0), lungs: V(-.085, 1.33, .02), heart: V(.03, 1.25, .06), thc: V(-.06, 1.02, .04) };
  return {
    set(v) { body.to = v; kick(); },
    focus(id) { focus = VIEW[id] ? id : null; goal = VIEW[focus] || VIEW.all; kick(); },
    breathe(v) { breath = v; kick(); },
    onFrame(f) { onFrame = f; },
    where(id) { const p = tmp.copy(ANCHOR[id]).applyMatrix4(root.matrixWorld).project(cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; }
  };
}
