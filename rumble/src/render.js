import * as THREE from 'three';
import { model, part, box, cyl, cone, ball, mergeGeometries, TEAM } from './models.js';
import { BRIDGE_X, RIVER } from './sim.js';

export const LEVEL_NAMES = ['flat shapes', 'lighting', 'shadows', 'surfaces', 'night + lamps', 'wet ground', 'glow', 'haze', 'weather + motion', 'film grade'];
export const LAMPS = [[-8.6, -10], [8.6, -10], [-8.6, -2.6], [8.6, -2.6], [-8.6, 5], [8.6, 5], [-8.6, 12], [8.6, 12]];
const FULL = new THREE.PlaneGeometry(2, 2);
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false });
const U = v => ({ value: v });

// shared by ground, rain and splashes
const lampUniform = U(LAMPS.map(([x, z]) => new THREE.Vector3(x, 3.6, z)));
const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function groundTexture() {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return canvasTexture(1024, 1792, (g, w, h) => {
    const P = w / 20; // pixels per world unit, ground is 20 x 35
    const X = x => (x + 10) * P, Z = z => (z + 17.5) * P;
    g.fillStyle = '#6d7182'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += P) for (let x = 0; x < w; x += P) { const v = 96 + r() * 26; g.fillStyle = `rgb(${v},${v + 3},${v + 16})`; g.fillRect(x + 2, y + 2, P - 3, P - 3); }
    g.fillStyle = '#474a57'; for (const x of [-BRIDGE_X, BRIDGE_X]) g.fillRect(X(x - 1.2), 0, 2.4 * P, h);
    g.fillStyle = '#e8d9a0'; for (const x of [-BRIDGE_X, BRIDGE_X]) for (let z = -16; z < 16; z += 1.6) g.fillRect(X(x) - 3, Z(z), 6, P * 0.8);
    g.fillStyle = '#d9dde8'; for (const z of [-2.6, 1.9]) for (const x of [-BRIDGE_X, BRIDGE_X]) for (let i = -1.1; i < 1.1; i += 0.42) g.fillRect(X(x + i), Z(z), P * 0.22, P * 0.7);
    for (let i = 0; i < 26000; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.09})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    g.strokeStyle = 'rgba(20,20,30,.5)'; g.lineWidth = 2;
    for (let i = 0; i < 90; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) g.lineTo(x += r() * 40 - 20, y += r() * 40 - 20); g.stroke(); }
  });
}

export function createRenderer(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass does the encoding
  gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 5, 160);
  let level = 9, fixes = 5, W = 1, H = 1, dist = 50;

  const ambient = new THREE.AmbientLight(0xffffff, 1);
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x4a3f35, 1);
  const sun = new THREE.DirectionalLight(0xfff2dd, 2);
  sun.position.set(-9, 22, 8); sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 19, bottom: -19, near: 1, far: 60 });
  scene.add(ambient, hemi, sun);
  const lampLights = LAMPS.map(([x, z]) => { const l = new THREE.PointLight(0xffb45e, 0, 11, 1.6); l.position.set(x * 0.9, 3.6, z); scene.add(l); return l; });

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });

  const lift = U(0), markLift = U(0);
  const unitMat = mat.clone();
  // limbs move in the vertex shader: each vertex knows its joint and which kind of limb it belongs to
  const LIMB = `attribute vec4 aAnim; uniform float uPhase, uWalk, uAtk;
    mat2 turn(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
    float swing(){ float k = aAnim.w, s = sin(uPhase);
      if (k < 0.5) return 0.0; if (k < 1.5) return s*0.75*uWalk; if (k < 2.5) return -s*0.75*uWalk;
      if (k < 3.5) return -s*0.6*uWalk - uAtk*0.7; if (k < 4.5) return s*0.6*uWalk - uAtk*1.7;
      if (k < 5.5) return uPhase*1.3; if (k < 6.5) return sin(uPhase)*0.7; if (k < 7.5) return -sin(uPhase)*0.7;
      return uPhase*3.0; }\n`;
  const rigged = anim => sh => {
    Object.assign(sh.uniforms, anim, { uLift: lift });
    sh.vertexShader = LIMB + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        { float a = swing(); if (aAnim.w > 8.5 || (aAnim.w > 5.5 && aAnim.w < 7.5)) objectNormal.xy = turn(a)*objectNormal.xy; else if (aAnim.w > 0.5) objectNormal.yz = turn(a)*objectNormal.yz; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float a = swing(); if (aAnim.w > 8.5 || (aAnim.w > 5.5 && aAnim.w < 7.5)) transformed.xy = turn(a)*(transformed.xy - aAnim.xy) + aAnim.xy; else if (aAnim.w > 0.5) transformed.yz = turn(a)*(transformed.yz - aAnim.yz) + aAnim.yz; }`);
    sh.fragmentShader = 'uniform float uLift;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * uLift + uLift * 1.4 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * (vColor.rgb + 0.15);');
  };

  /* ---------- ground with puddles, ripples and a planar reflection ---------- */
  const groundU = { uTex: U(groundTexture()), uUseTex: U(1), uWet: U(1), uRain: U(1), uTime: U(0), uStreak: U(0), uRefl: U(null), uReflM: U(new THREE.Matrix4()) };
  const groundMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  groundMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, groundU);
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position,1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vW; uniform sampler2D uTex, uRefl; uniform mat4 uReflM; uniform float uUseTex, uWet, uRain, uTime, uStreak;
      ${NOISE}
      vec2 ripples(vec2 p){ vec2 n=vec2(0.0); for(int k=0;k<2;k++){ vec2 q=p*(0.8+float(k)*0.5)+float(k)*17.3; vec2 id=floor(q), f=fract(q)-0.5;
        float ph=fract(uTime*(0.9+0.3*h21(id+3.1))+h21(id)); vec2 d=f-(vec2(h21(id+7.0),h21(id+9.0))-0.5)*0.4; float l=length(d);
        float w=sin((l-ph*0.45)*55.0)*smoothstep(0.07,0.0,abs(l-ph*0.45))*(1.0-ph)*step(0.55, h21(id+21.0)); n+=normalize(d+1e-4)*w; } return n; }
      float puddle; vec2 rip;
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', `
        float river = smoothstep(${RIVER.toFixed(2)}, ${(RIVER - 0.15).toFixed(2)}, abs(vW.z));
        puddle = max(river, smoothstep(0.56, 0.66, vn(vW.xz*0.42)*0.7 + vn(vW.xz*1.3)*0.3)) * uWet;
        rip = ripples(vW.xz) * puddle * uRain;
        vec3 base = mix(vec3(0.17,0.19,0.25), texture2D(uTex, vec2((vW.x+10.0)/20.0, 1.0-(vW.z+17.5)/35.0)).rgb, uUseTex);
        base = mix(base, vec3(0.03,0.13,0.2), river);
        diffuseColor.rgb = base * mix(1.0, 0.55, uWet) * mix(1.0, 0.45, puddle);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.55, uWet), 0.12, puddle);')
      .replace('#include <opaque_fragment>', `
        if (uWet > 0.0) {
          vec4 rp = uReflM * vec4(vW, 1.0);
          vec2 uv = rp.xy/rp.w + rip*0.012 + (vec2(vn(vW.xz*3.0+uTime*uRain*0.6), vn(vW.xz*3.0+9.0))-0.5)*0.006*(1.0+river*2.0);
          vec3 refl = texture2D(uRefl, uv).rgb;
          if (puddle < 0.5) refl = (refl + texture2D(uRefl, uv+vec2(0.004,0.006)).rgb + texture2D(uRefl, uv-vec2(0.004,0.009)).rgb + texture2D(uRefl, uv+vec2(-0.005,0.015)).rgb)*0.25;
          float calm = mix(0.35, 1.0, smoothstep(6.0, 8.5, max(abs(vW.x), -vW.z - 5.0))); // full strength only at the edges
          outgoingLight += refl * mix(0.08, 0.5, puddle) * uWet * mix(0.6, 1.0, calm) + length(rip) * vec3(0.09,0.12,0.18) * (1.0 - 0.6*uStreak);
          if (uStreak > 0.0) { // bright lights smear down the wet road
            vec3 s = vec3(0.0); float j = h21(floor(vW.xz*14.0));
            for (int i=-9;i<=9;i++) { vec2 o = uv + vec2((vn(vec2(vW.z*5.0, float(i)))-0.5)*0.006, (float(i)+j-0.5)*0.011);
              s += max(texture2D(uRefl, o).rgb - 0.55, 0.0) * (1.0 - abs(float(i))/10.0); }
            outgoingLight += s / (1.0 + s*0.35) * vec3(0.11, 0.08, 0.055) * (0.7 + 0.6*puddle) * calm;
          }
        }
        #include <opaque_fragment>`);
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 35).rotateX(-Math.PI / 2), groundMat);
  ground.receiveShadow = true; scene.add(ground);

  /* ---------- street: bridges, kerbs, lamps, buildings ---------- */
  const solid = [], glow = [];
  for (const x of [-BRIDGE_X, BRIDGE_X]) {
    solid.push(part(box(2.3, 0.14, 2.5), '#8d8076', x, 0.07, 0));
    for (const sx of [-1.25, 1.25]) {
      solid.push(part(box(0.22, 0.42, 2.6), '#a8432f', x + sx, 0.21, 0));
      for (const sz of [-1.3, 1.3]) solid.push(part(box(0.4, 1.15, 0.4), '#a8432f', x + sx, 0.57, sz), part(box(0.48, 0.1, 0.48), '#d9c7a0', x + sx, 1.18, sz), part(cone(0.34, 0.6, 4), '#2f6f63', x + sx, 1.52, sz, 0, Math.PI / 4));
    }
  }
  for (const x of [-9.3, 9.3]) solid.push(part(box(0.5, 0.12, 35), '#5a5e6e', x, 0.06, 0));
  for (const [x, z] of LAMPS) {
    solid.push(part(cyl(0.07, 0.1, 3.6, 8), '#22242e', x, 1.8, z), part(box(0.8, 0.1, 0.1), '#22242e', x - Math.sign(x) * 0.35, 3.6, z));
    glow.push(part(box(0.45, 0.2, 0.34), '#ffc474', x - Math.sign(x) * 0.6, 3.5, z));
  }
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const walls = ['#3b3f55', '#4a3f52', '#31475a', '#55443f'], lights = ['#ffc474', '#ffdd9a', '#7fe3e0', '#ff8fb0'];
  const house = (x, z, w, h, d, face) => {
    solid.push(part(box(w, h, d), walls[(r() * 4) | 0], x, h / 2, z), part(box(w + 0.2, 0.2, d + 0.2), '#22242e', x, h, z));
    for (let y = 0.9; y < h - 0.4; y += 0.95) for (let a = -0.3; a <= 0.3; a += 0.3) {
      if (r() < 0.45) continue;
      const c = lights[r() < 0.7 ? (r() * 2) | 0 : 2 + ((r() * 2) | 0)];
      glow.push(face === 'z' ? part(box(w * 0.16, 0.42, 0.05), c, x + a * w, y, z + d / 2 + 0.02) : part(box(0.05, 0.42, d * 0.16), c, x + face * (w / 2 + 0.02), y, z + a * d));
    }
  };
  for (let z = -16; z <= 16; z += 4) for (const side of [-1, 1]) house(side * (11.4 + r()), z, 2.8, 2.5 + r() * 4, 3.4, -side);
  for (let x = -12; x <= 12; x += 4.8) { const near = 3 + r() * 5, d = r() * 2; if (Math.abs(x) > 9) house(x, -19.5 - d, 4.2, near, 3.5, 'z'); house(x, -28, 4.2, 4 + r() * 5, 3.5, 'z'); }
  const lit = (geo, hex, x, y, z, rx = 0, ry = 0, rz = 0) => glow.push(part(geo, hex, x, y, z, rx, ry, rz));
  const add = (geo, hex, x, y, z, rx = 0, ry = 0, rz = 0) => solid.push(part(geo, hex, x, y, z, rx, ry, rz));
  // landmarks: their own floodlit material, never fogged, each scaled up around its base
  const marks = [];
  const at = (cx, cz, k) => (geo, hex, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const g = part(geo, hex, x, y, z, rx, ry, rz); g.translate(-cx, 0, -cz); g.scale(k, k, k); g.translate(cx, 0, cz); marks.push(g); };
  // Reichstag with its glass dome
  let m = at(0, -18.4, 1.35);
  m(box(7.4, 2.2, 2.6), '#b9a988', 0, 1.1, -19);
  for (let x = -3.4; x <= 3.4; x += 0.62) { m(cyl(0.13, 0.15, 1.7, 8), '#fff0cc', x, 1.05, -17.6); if (Math.abs(x) > 1.2) m(box(0.2, 0.8, 0.05), '#ffab3d', x + 0.31, 1.1, -17.69); }
  m(box(3.2, 0.3, 0.5), '#fff0cc', 0, 2.05, -17.6); m(cone(1.7, 0.8, 4), '#eadbb4', 0, 2.6, -17.7, 0, Math.PI / 4);
  for (const x of [-3.4, 3.4]) { m(box(1.2, 3.0, 2.2), '#b9a988', x, 1.5, -19); m(box(1.4, 0.25, 2.4), '#fff0cc', x, 3.05, -19); m(box(0.9, 0.55, 0.06), '#e8332a', x, 3.6, -17.9); }
  m(new THREE.SphereGeometry(1.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#7fe6f5', 0, 2.9, -18.9);
  for (let i = 0; i < 8; i++) m(new THREE.TorusGeometry(1.72, 0.06, 6, 24, Math.PI), '#1d4a5e', 0, 2.9, -18.9, 0, i * Math.PI / 8);
  // Victory Column with the golden angel
  m = at(-6.3, -15.8, 1.3);
  m(cyl(1.0, 1.15, 0.7, 12), '#b9a988', -6.3, 0.35, -15.8);
  m(cyl(0.36, 0.46, 4.6, 14), '#e8c9a2', -6.3, 3.0, -15.8);
  for (let y = 1.6; y < 5.2; y += 1.0) m(cyl(0.5, 0.5, 0.16, 14), '#ffb52e', -6.3, y, -15.8);
  m(cyl(0.75, 0.55, 0.3, 12), '#ffd23a', -6.3, 5.45, -15.8); m(cone(0.5, 1.25, 10), '#ffd23a', -6.3, 6.2, -15.8); m(ball(0.28, 12), '#ffe680', -6.3, 7.0, -15.8);
  for (const d of [-1, 1]) m(box(1.3, 0.5, 0.1), '#ffd23a', -6.3 + d * 0.7, 6.65, -15.9, 0, 0, d * 0.7);
  // Gedaechtniskirche, the broken spire
  m = at(7.2, -15.8, 1.4);
  m(box(2.1, 3.4, 1.9), '#b08f7a', 7.2, 1.7, -15.8); m(cone(1.45, 2.2, 8), '#4f8f86', 7.2, 4.5, -15.8); m(box(0.7, 0.9, 0.7), '#10131f', 7.45, 5.25, -15.5, 0, 0, 0.45);
  m(cyl(0.68, 0.68, 0.08, 24), '#fff3c4', 7.2, 2.5, -14.82, Math.PI / 2); m(box(0.06, 0.5, 0.05), '#10131f', 7.2, 2.7, -14.75); m(box(0.38, 0.06, 0.05), '#10131f', 7.36, 2.5, -14.75);
  for (const d of [-0.62, 0, 0.62]) m(box(0.3, 0.7, 0.06), '#ffab3d', 7.2 + d, 0.8, -14.83);
  const markMat = mat.clone(); markMat.fog = false;
  markMat.onBeforeCompile = sh => { sh.uniforms.uLift = markLift; sh.fragmentShader = 'uniform float uLift;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * uLift;'); };
  scene.add(new THREE.Mesh(mergeGeometries(marks), markMat));
  // the Wall: painted slabs down both pavements
  const paint = ['#ff3f8e', '#2fd2e8', '#ffd21f', '#7ddc3f', '#ff7a2a', '#9a6bff'];
  for (let z = -15.6; z <= 15.6; z += 1.0) for (const x of [-9.35, 9.35]) {
    if (r() < 0.12) continue;
    add(box(0.28, 1.0, 0.94), '#b4b7c0', x, 0.5, z); add(cyl(0.2, 0.2, 0.94, 10), '#9a9da8', x, 1.05, z, Math.PI / 2);
    for (let i = 0; i < 2; i++) add(box(0.04, 0.2 + r() * 0.35, 0.25 + r() * 0.55), paint[(r() * 6) | 0], x - Math.sign(x) * 0.15, 0.25 + r() * 0.55, z + r() * 0.3 - 0.15, r() - 0.5);
  }
  const city = new THREE.Mesh(mergeGeometries(solid), mat); city.castShadow = city.receiveShadow = true;
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  scene.add(city, new THREE.Mesh(mergeGeometries(glow), glowMat));
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#20222c', roughness: 1 }));
  outer.position.y = -0.05; scene.add(outer);

  // soft light shafts under each lamp
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); gl_FragColor = vec4(vec3(1.0,0.62,0.28)*f*vY*0.26, 1.0); }`,
  });
  const cones = new THREE.Group();
  for (const [x, z] of LAMPS) { const m = new THREE.Mesh(new THREE.ConeGeometry(2.0, 3.5, 20, 1, true), coneMat); m.position.set(x - Math.sign(x) * 0.6, 1.75, z); cones.add(m); }
  scene.add(cones);
  const orbPos = [], orbCol = [], orbSize = [], tint = new THREE.Color();
  const orb = (x, y, z, hex, size) => { orbPos.push(x, y, z); tint.set(hex); orbCol.push(tint.r, tint.g, tint.b); orbSize.push(size); };
  for (const [x, z] of LAMPS) orb(x - Math.sign(x) * 0.6, 3.6, z, '#ff9a3c', 1.5);
  for (const x of [-7.6, 7.6]) { orb(x, 2.6, -1.6, '#ff3522', 1.5); orb(x, 2.6, 1.6, '#2ee6b0', 1.2); }
  let os = 23; const or = () => (os = (os * 16807) % 2147483647) / 2147483647; // own sequence, so the rain stays put
  for (let i = 0; i < 30; i++) orb(or() * 26 - 13, 1 + or() * 6, -17.5 - or() * 3, ['#ff9a3c', '#ffc45e', '#ff4a2a', '#2ecbe6'][(or() * 4) | 0], 0.7 + or() * 1.3);
  const orbGeo = new THREE.BufferGeometry();
  orbGeo.setAttribute('position', new THREE.Float32BufferAttribute(orbPos, 3));
  orbGeo.setAttribute('color', new THREE.Float32BufferAttribute(orbCol, 3));
  orbGeo.setAttribute('size', new THREE.Float32BufferAttribute(orbSize, 1));
  const orbScale = U(1);
  const orbs = new THREE.Points(orbGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uScale: orbScale },
    vertexShader: `attribute float size; attribute vec3 color; uniform float uScale; varying vec3 vC;
      void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = size*uScale/-mv.z; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5)*2.0; if (d > 1.0) discard;
      float core = smoothstep(0.34, 0.16, d), halo = pow(1.0-d, 2.2); gl_FragColor = vec4(vC*(core*1.8 + halo*0.55), 1.0); }`,
  }));
  scene.add(orbs);
  const fog = new THREE.FogExp2(0x2c4468, 0);
  scene.fog = fog;

  /* ---------- weather ---------- */
  const rainGeo = (count, w, h) => {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(w, h));
    const seed = new Float32Array(count * 4); for (let i = 0; i < seed.length; i++) seed[i] = r();
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
    return g;
  };
  const rainU = { uFine: U(0), uTime: U(0), uLean: U(new THREE.Vector2()), uLamps: lampUniform };
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const rain = new THREE.Mesh(rainGeo(2600, 0.032, 1.05), new THREE.ShaderMaterial({
    ...additive, side: THREE.DoubleSide, uniforms: rainU,
    vertexShader: `attribute vec4 aSeed; uniform float uTime, uFine; uniform vec2 uLean; uniform vec3 uLamps[8]; varying float vA; varying vec3 vC;
      void main(){ vec3 box = vec3(24.0, 14.0, 38.0);
        float fall = 17.0 + aSeed.w*6.0;
        vec3 p = vec3(aSeed.x, aSeed.y, aSeed.z)*box; p.y -= uTime*fall; p.xz += uLean*uTime*fall;
        p = mod(p, box) - vec3(box.x*0.5, 0.0, box.z*0.5);
        float near = 0.0; for(int i=0;i<8;i++) near += 1.0/(1.0+0.45*dot(p-uLamps[i], p-uLamps[i]));
        vA = (0.13 + near*0.65) * smoothstep(0.0, 1.0, uv.y+0.2);
        vC = mix(vec3(0.55,0.68,0.9), vec3(1.0,0.72,0.42), clamp(near*1.5,0.0,1.0));
        vec3 dir = normalize(vec3(uLean.x, -1.0, uLean.y));
        vec3 side = normalize(cross(dir, cameraPosition - p));
        float big = fract(aSeed.w*7.31); big *= big;
        float wide = mix(1.0, 0.9 + big*2.2, uFine), longer = mix(1.0, 0.18 + big*0.5, uFine);
        vA *= mix(1.0, (0.18 + big*0.6) * step(0.4, fract(aSeed.w*3.77)), uFine);
        gl_Position = projectionMatrix*viewMatrix*vec4(p + side*position.x*wide - dir*position.y*longer, 1.0); }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC*vA, 1.0); }`,
  }));
  const splash = new THREE.Mesh(rainGeo(260, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...additive, uniforms: rainU,
    vertexShader: `attribute vec4 aSeed; uniform float uTime; varying vec2 vUv; varying float vP;
      void main(){ float t = uTime*(2.2+aSeed.z) + aSeed.w*7.0; vP = fract(t); float k = floor(t);
        vec2 at = fract(aSeed.xy + k*vec2(0.618, 0.414)) * vec2(19.0, 32.0) - vec2(9.5, 16.0);
        vUv = uv; vec3 p = position*(0.08+vP*0.28); p.xz += at; p.y = 0.16;
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vP; void main(){ float d = length(vUv-0.5)*2.0; float a = smoothstep(0.25,0.0,abs(d-0.75))*(1.0-vP); gl_FragColor = vec4(vec3(0.35,0.45,0.62)*a*0.4, 1.0); }`,
  }));
  rain.frustumCulled = splash.frustumCulled = false;
  scene.add(rain, splash);

  // spray, sparks and dust, positions computed on the CPU (few hundred at most)
  const MAXP = 600, parts = [];
  const pg = new THREE.BufferGeometry();
  const ppos = new Float32Array(MAXP * 3), pcol = new Float32Array(MAXP * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, ...additive }));
  points.frustumCulled = false; scene.add(points);
  function emit(x, y, z, n, speed, color, spread = 1) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n && parts.length < MAXP; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * speed;
      parts.push({ x: x + (Math.random() - 0.5) * spread * 0.4, y, z: z + (Math.random() - 0.5) * spread * 0.4, vx: Math.cos(a) * v, vy: Math.random() * speed + 1, vz: Math.sin(a) * v, life: 0.35 + Math.random() * 0.4, c });
    }
  }

  /* ---------- game objects ---------- */
  const meshes = new Map(), shotMeshes = new Map(), rings = new Map();
  const ringGeo = new THREE.RingGeometry(0.72, 1, 32).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(0.72, 32).rotateX(-Math.PI / 2);
  const ringMats = TEAM.map(t => [new THREE.MeshBasicMaterial({ color: t.main }), new THREE.MeshBasicMaterial({ color: t.main, transparent: true, opacity: 0.28, depthWrite: false })]);
  const velMeshes = new Set();
  const prevVP = new THREE.Matrix4(), curVP = new THREE.Matrix4();
  const velU = { uDepth: U(null), uRes: U(new THREE.Vector2(1, 1)), uPrevVP: U(prevVP), uCurVP: U(curVP) };
  const velMat = new THREE.ShaderMaterial({
    uniforms: { ...velU, uPrevModel: U(new THREE.Matrix4()), uSharp: U(0) },
    vertexShader: `uniform mat4 uPrevModel, uPrevVP, uCurVP; varying vec4 vC, vP;
      void main(){ vC = uCurVP*modelMatrix*vec4(position,1.0); vP = uPrevVP*uPrevModel*vec4(position,1.0); gl_Position = vC; }`,
    fragmentShader: `uniform sampler2D uDepth; uniform vec2 uRes; uniform float uSharp; varying vec4 vC, vP;
      void main(){ if (gl_FragCoord.z > texture2D(uDepth, gl_FragCoord.xy/uRes).x + 0.0004) discard;
        gl_FragColor = vec4((vC.xy/vC.w - vP.xy/vP.w)*0.5, uSharp, 1.0); }`,
  });
  velMat.side = THREE.DoubleSide;
  function track(m, sharp) {
    velMeshes.add(m); m.userData.prev = null; m.userData.sharp = sharp;
    return m;
  }

  function sync(game, t, dt) {
    const seen = new Set();
    for (const u of game.units) {
      seen.add(u.id);
      let m = meshes.get(u.id);
      if (!m) {
        m = new THREE.Mesh(model(u.type, u.team), (u.tower ? mat : unitMat).clone()); if (!u.tower) { m.userData.anim = { uPhase: { value: u.id }, uWalk: { value: 0 }, uAtk: { value: 0 } }; m.material.onBeforeCompile = rigged(m.userData.anim); } m.castShadow = m.receiveShadow = true;
        if (u.king) m.scale.setScalar(1.18);
        m.rotation.order = 'YXZ';
        meshes.set(u.id, m); scene.add(m); track(m, u.team === 0 ? 1 : 0);
      }
      if (!u.tower) {
        let g = rings.get(u.id);
        if (!g) { g = new THREE.Group().add(new THREE.Mesh(ringGeo, ringMats[u.team][0]), new THREE.Mesh(discGeo, ringMats[u.team][1])); g.scale.setScalar(u.r * 1.25); rings.set(u.id, g); scene.add(g); }
        g.position.set(u.x, Math.abs(u.z) < RIVER + 0.2 ? 0.19 : 0.03, u.z);
      }
      const bob = u.moving && !u.flying ? Math.abs(Math.sin(t * 9 + u.id)) * (u.type === 'taxi' ? 0.03 : 0.14) : 0;
      const drop = u.spawn > 0 ? u.spawn * 6 : 0;
      const lunge = u.attack !== undefined && t - u.attack < 0.18 && !u.tower ? Math.sin((t - u.attack) / 0.18 * Math.PI) * 0.25 : 0;
      m.position.set(u.x + Math.sin(u.face) * lunge, (u.flying ? 2.2 + Math.sin(t * 4 + u.id) * 0.18 : 0) + bob + drop, u.z + Math.cos(u.face) * lunge);
      if (!u.tower) {
        m.rotation.y = u.face;
        const a = m.userData.anim, since = u.attack === undefined ? 1 : t - u.attack;
        a.uPhase.value += dt * (u.flying ? 17 : u.moving ? 4.5 + u.speed * 2.6 : 0);
        a.uWalk.value += ((u.moving ? 1 : 0) - a.uWalk.value) * Math.min(1, dt * 14);
        a.uAtk.value = since < 0.35 ? Math.sin(since / 0.35 * Math.PI) : 0;
        m.rotation.z = u.moving && !u.flying ? Math.sin(a.uPhase.value) * 0.07 : 0;   // waddle
        m.rotation.x = a.uAtk.value * 0.18 + (u.flying ? 0.12 : 0);
        const breathe = u.moving ? 1 : 1 + Math.sin(t * 3 + u.id) * 0.025, size = u.flying ? 1.6 : 1.45;
        const pop = u.spawn > 0 ? 1 + Math.sin((0.6 - u.spawn) / 0.6 * Math.PI) * 0.35 : 1;
        m.scale.set(size * pop, size * breathe * pop, size * pop);
      }
      m.material.emissive.setScalar(u.hit > 0 ? 0.55 : 0);
      if (u.king && u.hit <= 0 && level >= 4) m.material.emissive.set('#6b4e22'); // floodlit gate
      if (level >= 8 && u.type === 'taxi' && u.moving && dt > 0)
        for (const sx of [-0.5, 0.5]) emit(u.x - Math.sin(u.face) * 0.8 + Math.cos(u.face) * sx, 0.12, u.z - Math.cos(u.face) * 0.8 - Math.sin(u.face) * sx, 2, 1.6, '#4f6788');
    }
    for (const [id, m] of meshes) if (!seen.has(id)) { scene.remove(m); velMeshes.delete(m); m.material.dispose(); meshes.delete(id); }
    for (const [id, g] of rings) if (!seen.has(id)) { scene.remove(g); rings.delete(id); }
    const live = new Set(game.shots);
    for (const sh of game.shots) {
      if (sh.kind === 'zap') continue;
      let m = shotMeshes.get(sh);
      if (!m) {
        m = new THREE.Mesh(new THREE.SphereGeometry(sh.kind === 'glob' ? 0.26 : 0.14, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(sh.kind === 'glob' ? '#6fd8ff' : sh.team ? '#b7a9ff' : '#ffb06a') }));
        shotMeshes.set(sh, m); scene.add(m); track(m, 0);
      }
      m.position.set(sh.x, sh.y, sh.z);
    }
    for (const [sh, m] of shotMeshes) if (!live.has(sh)) { scene.remove(m); velMeshes.delete(m); m.geometry.dispose(); m.material.dispose(); shotMeshes.delete(sh); }
  }

  let shake = 0;
  // Tower Zap: warning ring, then lightning arcs from your TV towers, a shockwave and a flash
  const fx = [], flash = new THREE.PointLight(0x9fd4ff, 0, 22, 1.4); flash.position.set(0, 5, 0); scene.add(flash);
  const boltMat = color => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const bandGeo = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
  function bolt(from, to, width, color) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const k = i / 14, j = i && i < 14 ? 0.75 : 0;
      pts.push(new THREE.Vector3().lerpVectors(from, to, k).add(new THREE.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j + Math.sin(k * Math.PI) * 1.6, (Math.random() - 0.5) * j))); }
    const path = new THREE.CurvePath(); for (let i = 0; i < 14; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const m = new THREE.Mesh(new THREE.TubeGeometry(path, 42, width, 5), boltMat(color)); m.frustumCulled = false; return m;
  }
  function ringFx(x, z, color, life, from, to) {
    const m = new THREE.Mesh(bandGeo, boltMat(color)); m.position.set(x, 0.25, z); scene.add(m);
    fx.push({ life, max: life, update(k) { m.scale.setScalar(from + (to - from) * k); m.material.opacity = 1 - k * k; }, end() { scene.remove(m); m.material.dispose(); } });
  }
  function strike(x, z, team) {
    const to = new THREE.Vector3(x, 0.2, z), side = team === 0 ? 8.5 : -8.5;
    const froms = [new THREE.Vector3(-5, 4.2, side), new THREE.Vector3(5, 4.2, side), new THREE.Vector3(x + 1, 13, z - 2)];
    let meshes = [], timer = 0;
    const clear = () => { for (const m of meshes) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } meshes = []; };
    fx.push({ life: 0.55, max: 0.55, end() { clear(); flash.intensity = 0; }, update(k, dt) {
      if ((timer -= dt) <= 0) { timer = 0.05; clear(); for (const f of froms) meshes.push(bolt(f, to, 0.07, 0xf4fbff), bolt(f, to, 0.22, 0x2f7dff)); for (const m of meshes) scene.add(m); }
      for (const m of meshes) m.material.opacity = (1 - k) * (m.geometry.parameters.radius > 0.1 ? 0.6 : 1);
      flash.position.set(x, 3, z); flash.intensity = (1 - k) * 90;
    } });
    ringFx(x, z, 0x9fd4ff, 0.6, 0.3, 4); ringFx(x, z, 0x3b6cff, 0.85, 0.2, 3);
  }
  function stepFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt; if (f.life <= 0) { f.end(); fx.splice(i, 1); } else f.update(1 - f.life / f.max, dt); }
  }
  function events(list) {
    for (const e of list) {
      if (e.e === 'spawn') emit(e.x, 0.1, e.z, 24, 2.5, '#7d93b8');
      if (e.e === 'die') emit(e.x, 0.6, e.z, 26, 3, TEAM[e.team].main);
      if (e.e === 'splash') { emit(e.x, 0.3, e.z, 34, 3.5, '#4fb6e8'); shake = Math.max(shake, 0.06); }
      if (e.e === 'towerDown') { emit(e.x, 1.5, e.z, 160, 7, '#ffb35a', 4); shake = 0.45; }
      if (e.e === 'charge') { ringFx(e.x, e.z, 0x6fb8ff, 0.6, 3.2, 0.4); ringFx(e.x, e.z, 0xffffff, 0.6, 2.6, 2.6); }
      if (e.e === 'zap') { strike(e.x, e.z, e.team); emit(e.x, 0.2, e.z, 130, 7, '#bfe8ff', 4); shake = Math.max(shake, 0.35); }
    }
  }
  function stepParticles(dt) {
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy -= 9 * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
    }
    for (const p of parts) { const f = Math.min(1, p.life * 2.5); ppos.set([p.x, p.y, p.z], n * 3); pcol.set([p.c.r * f, p.c.g * f, p.c.b * f], n * 3); n++; }
    pg.setDrawRange(0, n); pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
  }

  /* ---------- render targets and passes ---------- */
  const hdr = { type: THREE.HalfFloatType };
  const depthTex = new THREE.DepthTexture(1, 1); depthTex.type = THREE.UnsignedIntType;
  const sceneRT = new THREE.WebGLRenderTarget(1, 1, { ...hdr, depthTexture: depthTex, samples: 4 });
  const reflRT = new THREE.WebGLRenderTarget(1, 1, hdr);
  const velRT = new THREE.WebGLRenderTarget(1, 1, hdr);
  const blurRT = new THREE.WebGLRenderTarget(1, 1, hdr);
  const bloom = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, hdr));
  const quad = new THREE.Mesh(FULL); const quadScene = new THREE.Scene().add(quad); const quadCam = new THREE.Camera();
  quad.frustumCulled = false;
  const draw = (m, target) => { quad.material = m; gl.setRenderTarget(target); gl.render(quadScene, quadCam); };

  const down = pass(`uniform sampler2D tex; uniform vec2 px; uniform float thresh;
    void main(){ vec3 c = vec3(0.0); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c += texture2D(tex, vUv+px*vec2(x,y)).rgb; c*=0.25;
      if (thresh > 0.0) { float l = max(c.r,max(c.g,c.b)); c *= max(l-thresh,0.0)/max(l,1e-4); } gl_FragColor = vec4(c,1.0); }`, { tex: U(null), px: U(new THREE.Vector2()), thresh: U(0) });

  const blur = pass(`uniform sampler2D tex, uDepth, uVel; uniform mat4 uInvVP, uPrevVP; uniform float uShutter; uniform vec3 uCam;
    ${NOISE}
    void main(){
      float d = texture2D(uDepth, vUv).x; vec4 wp = uInvVP*vec4(vec3(vUv,d)*2.0-1.0, 1.0); wp /= wp.w;
      vec4 pp = uPrevVP*wp; vec2 v = vUv - (pp.xy/pp.w*0.5+0.5);
      vec4 obj = texture2D(uVel, vUv);
      if (obj.a > 0.5) v = obj.rg;
      float keep = 1.0 - smoothstep(58.0, 66.0, distance(wp.xyz, uCam)); // far streets stay sharp
      if (obj.a > 0.5 && obj.b > 0.5) keep = 0.0;                        // so do your units and towers
      v *= uShutter*keep; float len = length(v); if (len > 0.03) v *= 0.03/len;
      vec3 sum = vec3(0.0); float j = h21(gl_FragCoord.xy) - 0.5;
      for (int i=0;i<14;i++) sum += texture2D(tex, vUv + v*((float(i)+j)/13.0 - 0.5)).rgb;
      gl_FragColor = vec4(sum/14.0, 1.0); }`, { tex: U(null), uDepth: U(depthTex), uVel: U(velRT.texture), uInvVP: U(new THREE.Matrix4()), uPrevVP: U(prevVP), uShutter: U(2.5), uCam: U(new THREE.Vector3()) });

  const final = pass(`uniform sampler2D tex, b0, b1, b2, b3, uVel; uniform float uBloom, uFilm, uFrame, uNeutral, uSoft; uniform vec2 uRes;
    ${NOISE}
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
    vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
    void main(){
      vec2 q = vUv - 0.5;
      vec2 ca = uFilm * q * smoothstep(0.12, 0.5, dot(q,q)) * 0.012;   // colour fringe, corners only
      vec3 c = vec3(texture2D(tex, vUv+ca).r, texture2D(tex, vUv).g, texture2D(tex, vUv-ca).b);
      c += uBloom*(texture2D(b0,vUv).rgb*0.35 + texture2D(b1,vUv).rgb*0.3 + texture2D(b2,vUv).rgb*0.25 + texture2D(b3,vUv).rgb*0.2);
      float far = uSoft * max(smoothstep(0.955, 0.995, vUv.y), 1.0 - smoothstep(0.0, 0.07, vUv.y));
      if (far > 0.0) { vec3 s = c; for (int i=0;i<28;i++) { float a = float(i)*2.39996, r = sqrt((float(i)+0.5)/28.0)*0.008*far;
          vec2 o = vUv + vec2(cos(a)*uRes.y/uRes.x, sin(a))*r;
          s += texture2D(tex, o).rgb + uBloom*texture2D(b0, o).rgb*0.35; } c = s/29.0; }
      if (uFilm < 0.5) { gl_FragColor = vec4(toSRGB(clamp(c,0.0,1.0)), 1.0); return; }
      // exposure is fixed for the red units, not metered from the lamps
      vec3 raw = c*1.25;
      vec3 g = toSRGB(aces(raw));
      float l = dot(g, vec3(0.2126,0.7152,0.0722));
      float red = smoothstep(0.35, 0.65, (raw.r - max(raw.g, raw.b)) / max(raw.r, 1e-4)) * smoothstep(0.02, 0.1, raw.r);
      vec3 graded = mix(vec3(l), g, 0.86);
      graded *= mix(vec3(0.72, 1.04, 1.08), vec3(1.0), smoothstep(0.05, 0.5, l));   // teal shadows
      graded *= mix(vec3(1.0), vec3(1.10, 1.0, 0.84), smoothstep(0.35, 0.85, l)); // amber highlights
      graded = (graded - 0.45)*1.14 + 0.45;
      vec3 keepRed = clamp(mix(vec3(l), g, 1.15), 0.0, 1.0);
      // less blue wash, deeper blacks, wider amber
      vec3 warm = mix(vec3(l), graded, 0.8) * mix(vec3(0.9, 1.0, 1.04), vec3(1.14, 0.98, 0.76), smoothstep(0.2, 0.7, l));
      warm = max(warm - 0.035, 0.0) * 1.04;
      graded = mix(graded, warm, uNeutral);
      c = mix(graded, keepRed, red*0.9);
      float violet = smoothstep(0.3, 0.6, (raw.b - raw.g) / max(raw.b, 1e-4)) * smoothstep(0.02, 0.15, raw.r - raw.g*0.7) * smoothstep(0.08, 0.3, raw.b);
      c = mix(c, keepRed, violet*0.8*uNeutral);   // rivals stay readable
      c *= 1.0 - smoothstep(0.18, 0.62, dot(q*vec2(1.0,0.9),q*vec2(1.0,0.9)))*0.55;
      c += (h21(gl_FragCoord.xy + fract(uFrame*0.137)*431.0) - 0.5) * 0.022;
      gl_FragColor = vec4(c, 1.0); }`, { tex: U(null), b0: U(bloom[0].texture), b1: U(bloom[1].texture), b2: U(bloom[2].texture), b3: U(bloom[3].texture), uVel: U(velRT.texture), uBloom: U(0), uFilm: U(0), uNeutral: U(0), uSoft: U(0), uFrame: U(0), uRes: velU.uRes });

  /* ---------- camera ---------- */
  const HOME = -2.2, look = new THREE.Vector3(0, 0, HOME), lookT = look.clone(), lookV = new THREE.Vector3();
  const DIR = new THREE.Vector3(0, Math.sin(1.0), Math.cos(1.0));
  function placeCamera() { camera.position.copy(look).addScaledVector(DIR, dist); camera.lookAt(look); camera.updateMatrixWorld(); }
  function resize(w, h, ratio) {
    gl.setPixelRatio(ratio); gl.setSize(w, h, false);
    W = Math.round(w * ratio); H = Math.round(h * ratio);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    dist = Math.max(10.4 / (t * camera.aspect), 16.2 / t);
    camera.far = dist + 70; camera.updateProjectionMatrix();
    orbScale.value = H / (2 * t);
    sceneRT.setSize(W, H); velRT.setSize(W, H); blurRT.setSize(W, H); velU.uRes.value.set(W, H);
    reflRT.setSize(Math.ceil(W / 2), Math.ceil(H / 2));
    bloom.forEach((b, i) => b.setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1))));
    placeCamera();
  }

  function setLevel(n) {
    level = n;
    const night = n >= 4;
    ambient.intensity = n === 0 ? 3.0 : night ? 0.25 : 0;
    hemi.intensity = n === 0 ? 0 : night ? 0.85 : 0.9;
    hemi.color.set(night ? '#6f8fd8' : '#bcd4ff'); hemi.groundColor.set(night ? '#2a2030' : '#6a5a48');
    sun.intensity = n === 0 ? 0 : night ? 1.0 : 3.6;
    sun.color.set(night ? '#9db8ff' : '#fff2dd');
    gl.shadowMap.enabled = sun.castShadow = n >= 2;
    for (const l of lampLights) l.intensity = night ? 16 : 0;
    scene.background = new THREE.Color(night ? '#0b1020' : '#8fb6d9');
    lift.value = n >= 4 ? 0.3 : 0;
    markLift.value = n >= 4 ? 0.2 : 0;
    groundU.uUseTex.value = n >= 3 ? 1 : 0;
    groundU.uWet.value = n >= 5 ? 1 : 0;
    groundU.uRain.value = n >= 8 ? 1 : 0;
    glowMat.color.setScalar(night ? (n >= 6 ? 3.0 : 1) : 0.5);
    cones.visible = n >= 7; fog.density = n >= 7 ? 0.0075 : 0;
    rain.visible = splash.visible = n >= 8;
    const on = k => n >= 9 && fixes >= k ? 1 : 0;
    final.uniforms.uNeutral.value = on(1);
    groundU.uStreak.value = on(2);
    rainU.uFine.value = on(3);
    orbs.visible = !!on(4);
    final.uniforms.uSoft.value = on(5);
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  }

  const mirror = new THREE.PerspectiveCamera(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const identity = new THREE.Matrix4();
  let first = true;

  function frame(game, t, dt, frameNo) {
    sync(game, t, dt);
    stepParticles(dt);
    stepFx(dt);
    // weighted camera: drifts toward the fighting with a spring, shakes on big hits
    let fx = 0, fz = 0, n = 0;
    for (const u of game.units) if (!u.tower) { fx += u.x; fz += u.z; n++; }
    if (level >= 8 && n) lookT.set(fx / n * 0.06, 0, HOME + fz / n * 0.07); else lookT.set(0, 0, HOME);
    lookV.addScaledVector(lookT.clone().sub(look), 9 * dt).multiplyScalar(Math.exp(-5 * dt));
    look.addScaledVector(lookV, dt);
    shake *= Math.exp(-6 * dt);
    placeCamera();
    if (level >= 8 && shake > 0.005) { camera.position.x += Math.sin(t * 71) * shake; camera.position.y += Math.cos(t * 57) * shake * 0.6; camera.updateMatrixWorld(); }

    curVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (first) prevVP.copy(curVP);
    rainU.uTime.value = groundU.uTime.value = t;
    rainU.uLean.value.set(0.11 + lookV.x * 0.4, 0.05 + lookV.z * 0.4);

    if (level >= 5) {
      mirror.copy(camera); mirror.position.set(camera.position.x, -camera.position.y, camera.position.z);
      mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion); mirror.up.y *= -1;
      mirror.lookAt(look.x, -look.y, look.z); mirror.updateMatrixWorld();
      groundU.uReflM.value.multiplyMatrices(bias, mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
      ground.visible = outer.visible = false; const sv = splash.visible; splash.visible = false;
      groundU.uRefl.value = null;
      gl.setRenderTarget(reflRT); gl.render(scene, mirror);
      ground.visible = outer.visible = true; splash.visible = sv;
      groundU.uRefl.value = reflRT.texture;
    }
    gl.setRenderTarget(sceneRT); gl.render(scene, camera);

    let tex = sceneRT.texture;
    if (level >= 8) {
      // velocity of moving things
      gl.setRenderTarget(velRT); gl.setClearColor(0, 0); gl.clear();
      velU.uDepth.value = depthTex;
      const bg = scene.background; scene.background = null;
      const hidden = [];
      for (const o of scene.children) if (o.visible && !velMeshes.has(o) && !o.isLight) { o.visible = false; hidden.push(o); }
      const saved = [];
      for (const m of velMeshes) {
        saved.push([m, m.material]);
        m.updateMatrixWorld();
        const prev = m.userData.prev || m.matrixWorld.clone();
        m.userData.prev = prev;
        m.onBeforeRender = (_a, _b, _c, _d, material) => { if (material === velMat) { velMat.uniforms.uPrevModel.value.copy(prev); velMat.uniforms.uSharp.value = m.userData.sharp; velMat.uniformsNeedUpdate = true; } };
        m.material = velMat;
      }
      const auto = gl.autoClear, sh = gl.shadowMap.autoUpdate; gl.autoClear = false; gl.shadowMap.autoUpdate = false;
      gl.render(scene, camera);
      gl.autoClear = auto; gl.shadowMap.autoUpdate = sh;
      for (const [m, material] of saved) { m.material = material; m.userData.prev.copy(m.matrixWorld); }
      for (const o of hidden) o.visible = true;
      scene.background = bg;
      blur.uniforms.tex.value = tex;
      blur.uniforms.uInvVP.value.copy(curVP).invert();
      blur.uniforms.uCam.value.copy(camera.position);
      draw(blur, blurRT); tex = blurRT.texture;
    }
    if (level >= 6) {
      let src = tex, sw = W, sh = H;
      bloom.forEach((b, i) => { down.uniforms.tex.value = src; down.uniforms.px.value.set(1 / sw, 1 / sh); down.uniforms.thresh.value = i ? 0 : 1.0; draw(down, b); src = b.texture; sw = b.width; sh = b.height; });
    }
    final.uniforms.tex.value = tex;
    final.uniforms.uBloom.value = level >= 6 ? 0.45 : 0;
    final.uniforms.uFilm.value = level >= 9 ? 1 : 0;
    final.uniforms.uFrame.value = frameNo;
    draw(final, null);
    prevVP.copy(curVP); first = false;
  }

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), v = new THREE.Vector3();
  return {
    resize, setLevel, frame, events, gl,
    setFixes(k) { fixes = k; setLevel(level); },
    setShutter(x) { blur.uniforms.uShutter.value = x; },
    pick(px, py, w, h) { ray.setFromCamera({ x: px / w * 2 - 1, y: -(py / h) * 2 + 1 }, camera); return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null; },
    project(x, y, z, w, h) { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; },
    reset() { for (const f of fx) f.end(); fx.length = 0; first = true; parts.length = 0; look.set(0, 0, HOME); lookV.set(0, 0, 0); shake = 0; for (const m of meshes.values()) { scene.remove(m); velMeshes.delete(m); } meshes.clear(); for (const g of rings.values()) scene.remove(g); rings.clear(); },
  };
}

let studio;
const shots = {};
export function portrait(type) {
  if (shots[type]) return shots[type];
  if (!studio) {
    const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    gl.setSize(160, 160, false);
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(2, 4, 3); scene.add(sun, new THREE.HemisphereLight(0xdfe8ff, 0x55443a, 1.8));
    studio = { gl, scene, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), cam: new THREE.PerspectiveCamera(24, 1, 0.1, 60) };
  }
  const { gl, scene, mat, cam } = studio, geo = model(type, 0); geo.computeBoundingSphere();
  const { center, radius } = geo.boundingSphere, mesh = new THREE.Mesh(geo, mat);
  cam.position.set(0.55, 0.45, 1).normalize().multiplyScalar(radius * 4.3).add(center); cam.lookAt(center);
  scene.add(mesh); gl.render(scene, cam); shots[type] = gl.domElement.toDataURL(); scene.remove(mesh);
  return shots[type];
}
