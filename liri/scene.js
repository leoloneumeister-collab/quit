import * as THREE from './vendor/three.module.js';

const rand = (a, b) => a + Math.random() * (b - a);

// Card faces are painted on a canvas, so the site needs no image files to look finished.
export function face(title, colors, photo, icon = '♡') {
  const cv = document.createElement('canvas');
  cv.width = 500; cv.height = 700;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const paint = (img) => {
    g.clearRect(0, 0, 500, 700);
    g.save();
    g.beginPath(); g.roundRect(0, 0, 500, 700, 36); g.clip();
    const grad = g.createLinearGradient(0, 0, 500, 700);
    grad.addColorStop(0, colors[0]); grad.addColorStop(1, colors[1]);
    g.fillStyle = grad; g.fillRect(0, 0, 500, 700);
    if (img) {
      const s = Math.max(500 / img.width, 700 / img.height);
      g.drawImage(img, (500 - img.width * s) / 2, (700 - img.height * s) / 2, img.width * s, img.height * s);
    } else {
      g.fillStyle = '#ffffffcc'; g.font = '220px Georgia'; g.textAlign = 'center'; g.fillText(icon, 250, 390);
    }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'italic 700 64px Georgia';
    g.shadowColor = '#0009'; g.shadowBlur = 16; g.fillText(title, 250, 630);
    g.shadowBlur = 0; g.strokeStyle = '#ffffffaa'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(20, 20, 460, 660, 24); g.stroke();
    g.restore();
    tex.needsUpdate = true;
  };
  paint();
  if (photo) { const img = new Image(); img.onload = () => paint(img); img.src = photo; }
  return tex;
}

// Holographic foil: rainbow bands that slide as the card turns.
export function foil(map) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    uniforms: { map: { value: map }, time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float time;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
        vec4 c = texture2D(map, uv);
        float f = abs(dot(normalize(vN), normalize(vV)));
        float band = uv.x + uv.y + f * 2.5 + time * 0.08;
        vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (band + vec3(0.0, 0.33, 0.67)));
        float sheen = smoothstep(0.75, 1.0, sin(band * 4.0));
        gl_FragColor = vec4(c.rgb + rainbow * (0.06 + 0.3 * sheen) * (1.3 - f), c.a);
        #include <colorspace_fragment>
      }`,
  });
}

export function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(-1.6, 0.1, -1.0, 1.3, 0, 0.45);
  s.bezierCurveTo(1.0, 1.3, 1.6, 0.1, 0, -1);
  return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 6, curveSegments: 24 }).center();
}

// Letters are drawn by hand, so no font file is needed. Units: baseline at y=0.
function box(x, y, w, h, r = 0.12) {
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function letterShapes() {
  const L = new THREE.Shape();
  L.moveTo(0, 0); L.lineTo(2.1, 0); L.lineTo(2.1, 0.75); L.lineTo(0.85, 0.75);
  L.lineTo(0.85, 3.3); L.lineTo(0, 3.3); L.lineTo(0, 0);
  const r = new THREE.Shape();
  r.moveTo(0, 0); r.lineTo(0.82, 0); r.lineTo(0.82, 1.2);
  r.bezierCurveTo(0.85, 1.65, 1.15, 1.75, 1.6, 1.65);
  r.lineTo(1.6, 2.4);
  r.bezierCurveTo(1.25, 2.45, 0.95, 2.25, 0.78, 1.95);
  r.lineTo(0.78, 2.35); r.lineTo(0, 2.35); r.lineTo(0, 0);
  // [shape, x position, width]
  return [[L, 0, 2.1], [box(0, 0, 0.82, 2.35), 2.4, 0.82], [r, 3.5, 1.6], [box(0, 0, 0.82, 2.35), 5.4, 0.82]];
}

const clamp = THREE.MathUtils.clamp;
const ease = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };

export function start(config) {
  const canvas = document.querySelector('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.z = 14;

  scene.add(new THREE.HemisphereLight('#ffffff', '#c78bb8', 2));
  const key = new THREE.DirectionalLight('#ffffff', 2);
  key.position.set(3, 8, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 8;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  scene.add(key);

  const gloss = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const plum = gloss('#5a0f4a');
  const pink = gloss('#ff4f9e');

  // The name
  const word = new THREE.Group();
  const letters = letterShapes().map(([shape, x, w]) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 5, curveSegments: 24 });
    g.translate(-w / 2, 0, -0.35);
    const m = new THREE.Mesh(g, plum);
    m.position.x = x + w / 2 - 3.11;
    m.castShadow = true;
    word.add(m);
    return m;
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.09;
  floor.receiveShadow = true;
  word.add(floor);
  scene.add(word);

  // Mascot: a heart with eyes, sitting as the dot on the last "i"
  const heartGeo = heartGeometry();
  const mascot = new THREE.Group();
  const body = new THREE.Mesh(heartGeo, pink);
  body.scale.setScalar(0.58);
  body.castShadow = true;
  mascot.add(body);
  const eyes = [-0.2, 0.2].map((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 20), plum);
    e.position.set(x, 0.08, 0.34);
    e.scale.y = 1.5;
    mascot.add(e);
    return e;
  });
  scene.add(mascot);

  // Cards that rise while the letters fall
  const geo = new THREE.PlaneGeometry(2.5, 3.5);
  const stack = new THREE.Group();
  const cards = config.cards.slice(0, 3).map((c, i) => {
    const m = new THREE.Mesh(geo, foil(face(i ? c.title : config.name, c.colors, i ? '' : config.photos.find((p) => p && !/\.(mp4|webm|mov)$/i.test(p)))));
    m.castShadow = true;
    stack.add(m);
    return m;
  });
  scene.add(stack);

  // A few hearts and coins at the edges
  const coinMat = gloss('#ffc44d');
  const coin = new THREE.CylinderGeometry(1, 1, 0.22, 40).rotateX(Math.PI / 2);
  const floaters = Array.from({ length: 22 }, (_, i) => {
    const m = new THREE.Mesh(i % 2 ? coin : heartGeo, i % 2 ? coinMat : pink);
    m.scale.setScalar(rand(0.14, 0.3));
    m.userData = { side: i % 4 < 2 ? -1 : 1, spread: rand(0.8, 0.98), y: rand(-10, 10), z: rand(-3, 0), spin: rand(0.3, 0.9), phase: rand(0, 6) };
    scene.add(m);
    return m;
  });

  let halfW = 8, halfH = 4.4, fit = 1;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
    fit = Math.min((halfH * 2 * 0.38) / 3.3, (halfW * 2 * 0.86) / 6.3);
  };
  addEventListener('resize', resize); resize();

  const mouse = new THREE.Vector2();
  addEventListener('pointermove', (e) => mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5));

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let scroll = scrollY / innerHeight;
  renderer.setAnimationLoop((ms) => {
    const t = still.matches ? 0 : ms / 1000;
    scroll += (scrollY / innerHeight - scroll) * 0.1;

    // 0 to 0.8 screens: letters tip over, one after another
    const wordY = -halfH * 0.04;
    // fallen letters drop out of view before the cards arrive
    word.position.set(0, wordY - ease((scroll - 0.45) / 0.3) * halfH * 2, 0);
    word.scale.setScalar(fit);
    word.rotation.set(0.04 + mouse.y * 0.12, mouse.x * 0.3, 0);
    letters.forEach((m, i) => {
      const fall = ease((scroll - i * 0.08) / 0.55);
      const intro = still.matches ? 1 : ease(ms / 900 - i * 0.18);
      m.rotation.x = -fall * Math.PI / 2;
      m.position.y = (1 - intro) * 7;
    });
    word.visible = scroll < 0.8;

    // Mascot hops on the "i", jumps away on scroll, blinks now and then
    const jump = ease(scroll / 0.8);
    mascot.position.set(
      (5.81 - 3.11) * fit + jump * fit * 0.5,
      wordY + (2.95 + Math.abs(Math.sin(t * 2.4)) * 0.3 + jump * 1.5) * fit,
      jump * 1.5,
    );
    mascot.scale.setScalar(fit);
    mascot.rotation.y = mouse.x * 0.8 + jump * Math.PI * 2;
    mascot.visible = scroll < 0.8;
    eyes.forEach((e) => (e.scale.y = t % 3.5 > 3.35 ? 0.2 : 1.5));

    // 0.3 to 1: cards fly up and fan out. After 1.4 they leave.
    const rise = ease((scroll - 0.5) / 0.5);
    const leave = ease((scroll - 1.35) / 0.55);
    const cardScale = Math.min(1.25, (halfW * 2 * 0.9) / 6);
    stack.position.set(0, -halfH * 2 * (1 - rise) + halfH * 2.4 * leave, 0.5);
    stack.scale.setScalar(cardScale);
    stack.rotation.y = mouse.x * 0.5 + (1 - rise) * Math.PI * 2;
    stack.visible = rise > 0.01 && leave < 0.99;
    cards.forEach((c, i) => {
      const k = i === 0 ? 0 : i === 1 ? -1 : 1;
      c.position.set(k * 1.75 * rise, Math.sin(t * 1.2 + i) * 0.08 - Math.abs(k) * 0.3, -Math.abs(k) * 0.6 + (k ? 0 : 0.3));
      c.rotation.set(mouse.y * 0.3, k * -0.22 * rise, k * -0.14 * rise);
      c.material.uniforms.time.value = t;
    });

    for (const f of floaters) {
      const { side, spread, y, z, spin, phase } = f.userData;
      const span = halfH * 2 + 6;
      const yy = THREE.MathUtils.euclideanModulo(y + scroll * (3 + spin * 3), span) - span / 2;
      f.position.set(side * halfW * spread, yy + Math.sin(t * spin + phase) * 0.4, z);
      f.rotation.set(scroll * spin * 2, t * spin + phase + scroll * 3, Math.sin(t * spin * 0.5 + phase) * 0.3);
    }
    renderer.render(scene, camera);
  });
}
