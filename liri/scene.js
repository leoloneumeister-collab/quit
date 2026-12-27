import * as THREE from './vendor/three.module.js';

const rand = (a, b) => a + Math.random() * (b - a);

// Card faces are painted on a canvas, so the site needs no image files to look finished.
function face(title, colors, photo) {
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
      g.fillStyle = '#ffffffcc'; g.font = '220px Georgia'; g.textAlign = 'center'; g.fillText('♡', 250, 390);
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
function foil(map) {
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

function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(-1.6, 0.1, -1.0, 1.3, 0, 0.45);
  s.bezierCurveTo(1.0, 1.3, 1.6, 0.1, 0, -1);
  return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 6, curveSegments: 24 }).center();
}

export function start(config) {
  const canvas = document.querySelector('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.z = 12;

  scene.add(new THREE.HemisphereLight('#ffd6ec', '#2a1055', 2.2));
  const key = new THREE.DirectionalLight('#ffffff', 2.5); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.PointLight('#8b6cff', 60); rim.position.set(-5, -2, 3); scene.add(rim);

  // Hero stack of cards
  const stack = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2.5, 3.5);
  const cards = config.cards.map((c, i) => {
    const m = new THREE.Mesh(geo, foil(face(i ? c.title : config.name, c.colors, i ? '' : config.photos[0])));
    const k = i === 0 ? 0 : i === 1 ? -1 : 1;
    m.position.set(k * 1.35, i ? -0.25 : 0.1, i ? -0.8 : 0.3);
    m.rotation.z = -k * 0.2;
    stack.add(m);
    return m;
  });
  scene.add(stack);

  // Glossy hearts and coins drifting through the whole page
  const heartMat = new THREE.MeshPhysicalMaterial({ color: '#ff5fa8', roughness: 0.18, metalness: 0.25, clearcoat: 1 });
  const coinMat = new THREE.MeshStandardMaterial({ color: '#ffcb5c', roughness: 0.3, metalness: 0.8, emissive: '#5a3300' });
  const heart = heartGeometry();
  const coin = new THREE.CylinderGeometry(1, 1, 0.22, 40).rotateX(Math.PI / 2);
  const floaters = Array.from({ length: 26 }, (_, i) => {
    const m = new THREE.Mesh(i % 2 ? coin : heart, i % 2 ? coinMat : heartMat);
    m.scale.setScalar(rand(0.12, 0.38));
    const x = (i % 4 < 2 ? -1 : 1) * rand(2.5, 8);
    m.position.set(x, rand(-18, 6), rand(-6, 1));
    m.userData = { y: m.position.y, spin: rand(0.2, 0.9), phase: rand(0, 6) };
    scene.add(m);
    return m;
  });

  const pts = new Float32Array(900 * 3);
  for (let i = 0; i < pts.length; i += 3) pts.set([rand(-14, 14), rand(-24, 10), rand(-12, 0)], i);
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)),
    new THREE.PointsMaterial({ color: '#ffc4e4', size: 0.04, transparent: true, opacity: 0.8 }),
  );
  scene.add(stars);

  let wide = true;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    wide = w / h > 1;
    stack.scale.setScalar(wide ? 1 : 0.58);
  };
  addEventListener('resize', resize); resize();

  const mouse = new THREE.Vector2();
  addEventListener('pointermove', (e) => mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5));

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let scroll = 0;
  renderer.setAnimationLoop((ms) => {
    const t = still.matches ? 0 : ms / 1000;
    const page = scrollY / innerHeight;
    scroll += (page - scroll) * 0.08;

    // Camera dives down as you scroll, the card stack spins away
    camera.position.y += (-scroll * 4 - mouse.y * 0.8 - camera.position.y) * 0.1;
    camera.position.x += (mouse.x * 1.2 - camera.position.x) * 0.05;
    stack.position.set(wide ? 2.9 : 0.15, (wide ? 0 : 2.15) + Math.sin(t) * 0.12 - scroll * 1.5, -scroll * 4);
    stack.rotation.y = Math.sin(t * 0.5) * 0.3 + mouse.x * 0.7 + scroll * Math.PI * 1.5;
    stack.rotation.x = mouse.y * 0.3;
    stack.visible = scroll < 1.2;
    cards.forEach((c) => (c.material.uniforms.time.value = t));

    for (const f of floaters) {
      const { y, spin, phase } = f.userData;
      f.position.y = y + Math.sin(t * spin + phase) * 0.5;
      f.rotation.y = t * spin + phase;
      f.rotation.z = Math.sin(t * spin * 0.5 + phase) * 0.3;
    }
    stars.rotation.y = Math.sin(t * 0.05) * 0.1;
    renderer.render(scene, camera);
  });
}
