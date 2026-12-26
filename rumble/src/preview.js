// The turning 3D view on a card: the figure walks, then attacks. Drag to turn it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { model, TEAM } from './models.js';
import { rigged, outline, pose, styleOf, animUniforms } from './anim.js';

let studio;
function setup() {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15; gl.shadowMap.enabled = true;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xffe2bd, 2.6); sun.position.set(3, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(512, 512);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2 });
  const back = new THREE.DirectionalLight(0x6f9bff, 2.2); back.position.set(-4, 3, -4);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 })); floor.receiveShadow = true;
  scene.add(sun, back, floor, new THREE.HemisphereLight(0xdfe8ff, 0x3a2e2a, 0.7));
  return { gl, scene, floor, cam: new THREE.PerspectiveCamera(26, 1, 0.1, 60) };
}
function figure(type, lift) {
  const geo = model(type, 0), anim = animUniforms(0);
  const mesh = new THREE.Mesh(geo, rigged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.08 }), anim, lift));
  mesh.add(outline(geo, anim, 0.022)); mesh.castShadow = true; mesh.rotation.order = 'YXZ';
  geo.computeBoundingSphere();
  return { mesh, anim, sphere: geo.boundingSphere, fly: styleOf(type) === 'fly' };
}
function frame(f, size, dist) {
  const { gl, cam, floor } = studio, { center, radius } = f.sphere;
  gl.setSize(size, size, false);
  floor.position.y = f.fly ? center.y - radius * 1.15 : 0; floor.scale.setScalar(radius * 0.8);
  cam.position.set(0, 0.42, 1).normalize().multiplyScalar(radius * dist).add(center); cam.lookAt(center);
}
const lift = { value: 0 }, shots = {};

export function portrait(type) {
  if (shots[type]) return shots[type];
  studio ||= setup();
  const f = figure(type, lift);
  f.mesh.rotation.y = 0.5; frame(f, 192, 4.1);
  studio.scene.add(f.mesh); studio.gl.render(studio.scene, studio.cam); shots[type] = studio.gl.domElement.toDataURL(); studio.scene.remove(f.mesh);
  f.mesh.material.dispose(); f.mesh.children[0].material.dispose();
  return shots[type];
}

// draws into the given 2D canvas until stop() is called
export function preview(canvas, type) {
  studio ||= setup();
  const f = figure(type, lift), style = styleOf(type), g = canvas.getContext('2d');
  let turn = 0.5, held = null, last = 0, t = 0, raf = 0;
  const down = e => { held = e.clientX; canvas.setPointerCapture?.(e.pointerId); }, up = () => { held = null; };
  const move = e => { if (held !== null) { turn += (e.clientX - held) * 0.012; held = e.clientX; } };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  studio.scene.add(f.mesh);
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt;
    if (held === null) turn += dt * 0.5;
    const cycle = t % 4, moving = cycle < 2.4, since = cycle >= 2.4 ? (cycle - 2.4) % 0.8 : 9;   // walk, then two swings
    const p = pose(f.anim, { style, moving, speed: 1.6, since, id: 1 }, t, dt);
    f.mesh.position.set(Math.sin(turn) * p.forward, p.y, Math.cos(turn) * p.forward);
    f.mesh.rotation.set(p.pitch, turn + p.yaw, p.roll); f.mesh.scale.set(p.sx, p.sy, p.sx);
    frame(f, canvas.width, 4.5); studio.gl.render(studio.scene, studio.cam);
    g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(studio.gl.domElement, 0, 0);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); studio.scene.remove(f.mesh); f.mesh.material.dispose(); f.mesh.children[0].material.dispose(); };
}
