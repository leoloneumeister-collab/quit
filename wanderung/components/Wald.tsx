"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Foto } from "@/lib/daten";
import { spurBilder, spurOhne3d } from "@/lib/spur";
import { ABSTAND, ERSTE, FEUER_Z, baueStationen } from "./Stationen";
import { baueZauber } from "./Zauber";

/** Fester Zufall, damit der Wald bei jedem Besuch gleich aussieht. */
function zufall(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LAENGE = 118;
/** Weg der Kamera in Metern: bis kurz vors Feuer */
const TITEL = 4.5, STRECKE = 92.8, REST = 1.4;
const GESAMT = TITEL + STRECKE + REST;
/** Vor jeder Station wird der Schritt langsamer, dazwischen schneller */
const verweilen = (z: number) => {
  const u = (ERSTE + 4.6 - z) / ABSTAND;
  return u < -0.5 || u > 8.5 ? z : z + (ABSTAND * 0.62 * Math.sin(u * Math.PI * 2)) / (Math.PI * 2);
};

/** Graustufen-Kachel, wird mit den Bodenfarben multipliziert */
function kachel(b: number, h: number, wx: number, wy: number, malen: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement("canvas");
  k.width = b;
  k.height = h;
  malen(k.getContext("2d")!);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(wx, wy);
  t.anisotropy = 4;
  return t;
}
const wegX = (z: number) => Math.sin(z * 0.062) * 4.2 + Math.sin(z * 0.021 + 1) * 3;
const hoehe = (x: number, z: number) => {
  const d = Math.abs(x - wegX(z));
  const rand = Math.max(0, d - 2);
  return Math.sin(x * 0.3 + z * 0.17) * 0.18 * Math.min(1, rand) + rand * rand * 0.012 + Math.sin(z * 0.09) * 0.35;
};

function baum(r: () => number) {
  const teile: THREE.BufferGeometry[] = [];
  const ast = (von: THREE.Vector3, richtung: THREE.Vector3, laenge: number, dicke: number, tiefe: number) => {
    const g = new THREE.CylinderGeometry(dicke * 0.45, dicke, laenge, tiefe === 0 ? 7 : 3, 1, true);
    g.translate(0, laenge / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), richtung));
    g.translate(von.x, von.y, von.z);
    teile.push(g);
    if (tiefe >= 3) return;
    const n = tiefe === 0 ? 11 : 3;
    for (let i = 0; i < n; i++) {
      const p = tiefe === 0 ? 0.34 + (i / n) * 0.64 : 0.35 + r() * 0.65;
      const w = r() * Math.PI * 2;
      const neu = richtung.clone().multiplyScalar(tiefe === 0 ? 1.15 : 1)
        .add(new THREE.Vector3(Math.cos(w), 0.25 + r() * 0.3, Math.sin(w)).multiplyScalar(0.75)).normalize();
      ast(von.clone().addScaledVector(richtung, laenge * p), neu, laenge * (tiefe === 0 ? 0.36 - p * 0.14 : 0.55), dicke * (tiefe === 0 ? 0.36 : 0.5), tiefe + 1);
    }
  };
  ast(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3((r() - 0.5) * 0.12, 1, (r() - 0.5) * 0.12).normalize(), 11 + r() * 4, 0.2 + r() * 0.08, 0);
  return mergeGeometries(teile)!;
}

/** Ein Blatt mit Mittelfalte statt eines Papierschnipsels */
function blatt() {
  const g = new THREE.BufferGeometry();
  const a = [-0.11, 0, 0], e = [0.11, 0, 0.02], l = [-0.01, 0.055, 0.03], u = [-0.01, -0.055, 0.03];
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...e, ...l, ...a, ...u, ...e], 3));
  g.computeVertexNormals();
  return g;
}

function fels(r: () => number) {
  const roh = new THREE.IcosahedronGeometry(1, 4);
  roh.deleteAttribute("uv");
  roh.deleteAttribute("normal");
  const g = mergeVertices(roh);
  const p = g.attributes.position;
  const a = r() * 9;
  const farben = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const s = 1 + Math.sin(v.x * 3 + a) * 0.13 + Math.sin(v.y * 9 + a) * 0.06 + Math.cos(v.z * 4 + a) * 0.12;
    v.multiplyScalar(s);
    p.setXYZ(i, v.x, v.y, v.z);
    const moos = THREE.MathUtils.smoothstep(v.y + Math.sin(v.x * 6 + v.z * 5) * 0.18 + Math.sin(v.x * 17 + v.z * 13) * 0.12, 0.2, 0.75);
    const c = new THREE.Color("#77787a").lerp(new THREE.Color("#5c6e2b"), moos);
    c.multiplyScalar(0.72 + r() * 0.42);
    c.toArray(farben, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(farben, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Verteilt Exemplare auf Wegabschnitte. So verwirft die Kamera ganze Abschnitte,
 * statt bei jedem Bild den kompletten Wald zu zeichnen.
 */
const ABSCHNITT = 16;
function verteilen(ziel: THREE.Scene, g: THREE.BufferGeometry, m: THREE.Material, plaetze: { matrix: THREE.Matrix4; farbe?: THREE.Color }[]) {
  const nach = new Map<number, typeof plaetze>();
  for (const p of plaetze) {
    const k = Math.floor(p.matrix.elements[14] / ABSCHNITT);
    nach.set(k, [...(nach.get(k) ?? []), p]);
  }
  for (const teil of nach.values()) {
    const mesh = new THREE.InstancedMesh(g, m, teil.length);
    teil.forEach((p, i) => {
      mesh.setMatrixAt(i, p.matrix);
      if (p.farbe) mesh.setColorAt(i, p.farbe);
    });
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    ziel.add(mesh);
  }
}

export default function Wald({ beiHalt, pause, hochgeladen, treffer }: { treffer: React.RefObject<(x: number, y: number) => string | undefined>; beiHalt: (i: number) => void; pause: boolean; hochgeladen: Foto[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const melden = useRef(beiHalt);
  melden.current = beiHalt;
  const weckenRef = useRef(() => {});
  const pausiert = useRef(pause);
  pausiert.current = pause;
  const fotos = useRef(hochgeladen);

  useEffect(() => {
    const el = ref.current!;
    const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const klein = innerWidth < 760;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !klein, powerPreference: "high-performance" });
    } catch {
      el.dataset.ohne3d = "1";
      spurOhne3d();
      return;
    }
    let schaerfe = Math.min(devicePixelRatio, klein ? 1.5 : 1.75);
    renderer.setPixelRatio(schaerfe);
    el.appendChild(renderer.domElement);

    const r = zufall(26);
    const szene = new THREE.Scene();
    const tag = new THREE.Color("#b3bfd0"), daemmer = new THREE.Color("#5d7593"), nacht = new THREE.Color("#0f1722");
    const luft = tag.clone();
    szene.background = luft;
    const nebel = new THREE.FogExp2(luft, 0.045);
    szene.fog = nebel;
    const kamera = new THREE.PerspectiveCamera(55, 1, 0.1, klein ? 52 : 64);

    const himmel = new THREE.HemisphereLight("#dfe8f5", "#6b4a3c", 2.6);
    szene.add(himmel);
    const sonne = new THREE.DirectionalLight("#dfe6f0", 1.1);
    sonne.position.set(6, 14, 4);
    szene.add(sonne);

    // Boden: Buchenlaub mit Schotterweg
    const boden = new THREE.PlaneGeometry(90, LAENGE + 70, klein ? 60 : 90, klein ? 120 : 180);
    boden.rotateX(-Math.PI / 2);
    boden.translate(0, 0, -LAENGE / 2 + 5);
    const bp = boden.attributes.position;
    const bf = new Float32Array(bp.count * 3);
    const f = new THREE.Color(), laub = new THREE.Color("#6d3a2b"), schotter = new THREE.Color("#8d8378");
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), z = bp.getZ(i);
      bp.setY(i, hoehe(x, z));
      const d = Math.abs(x - wegX(z));
      f.copy(laub).lerp(schotter, 1 - THREE.MathUtils.smoothstep(d, 0.9, 2.1)).multiplyScalar(0.82 + r() * 0.3);
      f.toArray(bf, i * 3);
    }
    boden.setAttribute("color", new THREE.BufferAttribute(bf, 3));
    boden.computeVertexNormals();
    const laubT = kachel(512, 512, 30, (LAENGE + 70) / 3, (c) => {
      c.fillStyle = "#8f8f8f";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 1500; i++) {
        const x = r() * 512, y = r() * 512, g = 7 + r() * 13, w = r() * 7, t = 95 + r() * 160;
        // Über den Rand gemalte Blätter auf der anderen Seite wiederholen, sonst sieht man die Naht
        for (const [dx, dy] of [[0, 0], [x < 20 ? 512 : -512, 0], [0, y < 20 ? 512 : -512]]) {
          if (x + dx < -20 || x + dx > 532 || y + dy < -20 || y + dy > 532) continue;
          c.save();
          c.translate(x + dx, y + dy);
          c.rotate(w);
          c.fillStyle = `rgb(${t},${t * 0.96},${t * 0.92})`;
          c.beginPath();
          c.moveTo(-g, 0); c.quadraticCurveTo(0, -g * 0.75, g, 0); c.quadraticCurveTo(0, g * 0.75, -g, 0);
          c.fill();
          c.strokeStyle = "#0004";
          c.stroke();
          c.beginPath(); c.moveTo(-g, 0); c.lineTo(g, 0); c.stroke();
          c.restore();
        }
      }
    });
    szene.add(new THREE.Mesh(boden, new THREE.MeshLambertMaterial({ vertexColors: true, map: laubT })));

    const o = new THREE.Object3D();
    const farbe = new THREE.Color();

    // Laub am Boden
    const blattG = blatt();
    const blaetter: { matrix: THREE.Matrix4; farbe: THREE.Color }[] = [];
    const nBlatt = klein ? 3200 : 8000;
    const laubfarben = ["#8a4029", "#a85a33", "#5f2f27", "#b8743f", "#74382b"];
    for (let i = 0; i < nBlatt; i++) {
      const z = 8 - r() * (LAENGE + 12);
      const seite = r() < 0.5 ? -1 : 1;
      const x = wegX(z) + seite * (0.5 + Math.pow(r(), 0.8) * 9);
      o.position.set(x, hoehe(x, z) + 0.03, z);
      o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.9, (r() - 0.5) * 0.9, r() * 6.3);
      o.scale.setScalar(0.7 + r() * 0.9);
      o.updateMatrix();
      blaetter.push({ matrix: o.matrix.clone(), farbe: new THREE.Color(laubfarben[(r() * laubfarben.length) | 0]) });
    }
    verteilen(szene, blattG, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), blaetter);

    // Bäume
    const rinde = new THREE.MeshLambertMaterial({ color: "#7d7269", map: kachel(128, 256, 2, 4, (c) => {
      c.fillStyle = "#909090";
      c.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 420; i++) {
        const t = 40 + r() * 170;
        c.fillStyle = `rgba(${t},${t},${t * 0.95},.5)`;
        c.fillRect(r() * 128, r() * 256 - 20, 1 + r() * 4, 10 + r() * 50);
      }
      for (let i = 0; i < 26; i++) { c.fillStyle = "#c8d0b855"; c.beginPath(); c.ellipse(r() * 128, r() * 256, 3 + r() * 9, 2 + r() * 7, 0, 0, 7); c.fill(); }
    }) });
    const jeSorte = klein ? 48 : 85;
    for (let s = 0; s < 4; s++) {
      const plaetze: { matrix: THREE.Matrix4 }[] = [];
      const form = baum(r);
      for (let i = 0; i < jeSorte; i++) {
        const z = 6 - r() * (LAENGE + 30);
        const seite = r() < 0.5 ? -1 : 1;
        const x = wegX(z) + seite * ((z > -15 ? 9 : 4.6) + Math.pow(r(), 1.3) * 20);
        o.position.set(x, hoehe(x, z), z);
        o.rotation.set(0, r() * 6.3, 0);
        o.scale.setScalar(0.75 + r() * 0.6);
        o.updateMatrix();
        plaetze.push({ matrix: o.matrix.clone() });
      }
      verteilen(szene, form, rinde, plaetze);
    }

    // Moosfelsen
    const felsM = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (let s = 0; s < 3; s++) {
      const n = klein ? 12 : 20;
      const plaetze: { matrix: THREE.Matrix4 }[] = [];
      const form = fels(r);
      for (let i = 0; i < n; i++) {
        const z = 2 - r() * (LAENGE + 10);
        const seite = r() < 0.5 ? -1 : 1;
        const g = 0.35 + Math.pow(r(), 3) * 2.6;
        const x = wegX(z) + seite * (4 + g * 1.4 + r() * 8);
        o.position.set(x, hoehe(x, z) + g * 0.2, z);
        o.rotation.set((r() - 0.5) * 0.3, r() * 6.3, (r() - 0.5) * 0.3);
        o.scale.set(g * 1.2, g, g);
        o.updateMatrix();
        plaetze.push({ matrix: o.matrix.clone() });
      }
      verteilen(szene, form, felsM, plaetze);
    }

    const holz = new THREE.MeshLambertMaterial({ color: "#5b4636" });
    const papier = new THREE.MeshBasicMaterial({ color: "#e9e6df" });

    // Fackeln
    const zeit = { value: 0 }, glut = { value: 0 }, kz = { value: 0 };
    const flammeM = new THREE.ShaderMaterial({
      uniforms: { zeit, glut, kz },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv; varying float vP; uniform float glut, kz;
        void main(){ vUv=uv; vec4 m=modelMatrix*vec4(0.,0.,0.,1.); vP=m.x*3.+m.z;
          vec4 v=viewMatrix*m; 
          // Fackeln fangen Feuer, wenn man näher kommt, und lodern dabei kurz auf
          float an=smoothstep(21.,16.,kz-m.z); an*=1.+1.1*sin(an*3.1416);
          v.xy+=position.xy*vec2(.8,1.)*glut*an*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `
        varying vec2 vUv; varying float vP; uniform float zeit; uniform float glut;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 u=vUv*2.-1.; float t=zeit+vP;
          float hoch=clamp((u.y+.55)/1.35,0.,1.);
          u.x+=(n(vec2(u.x*2.,u.y*2.5-t*2.6))-.5)*.75*hoch;
          float breite=.001+.34*sqrt(clamp((u.y+.55)*4.,0.,1.))*(1.-hoch);
          float k=smoothstep(breite,breite*.25,abs(u.x))*step(-.55,u.y)*(1.-hoch*.6)*(1.-smoothstep(.8,.97,hoch));
          float schein=.34*exp(-dot(u+vec2(0.,.25),u+vec2(0.,.25))*5.);
          vec3 c=mix(vec3(1.,.32,.05),vec3(1.,.86,.45),k*k)*k+vec3(1.,.42,.12)*schein;
          gl_FragColor=vec4(c*glut*smoothstep(1.,.7,length(u)),1.); }`,
    });
    const flammeG = new THREE.PlaneGeometry(1.7, 1.7);

    // Weicher Fleck für Dunst, Lichtschein und Mond
    const dunst = kachel(128, 128, 1, 1, (c) => {
      const v = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      v.addColorStop(0, "#ffff"); v.addColorStop(0.35, "#fff8"); v.addColorStop(0.7, "#fff2"); v.addColorStop(1, "#fff0");
      c.fillStyle = v;
      c.fillRect(0, 0, 128, 128);
    });
    const halte = baueStationen({ szene, r, klein, wegX, hoehe, fels, holz, papier, rinde, felsM, flammeM, dunst, hochgeladen: fotos.current });

    // Fotos laden, kurz bevor man hinkommt. Dekodiert wird abseits des Hauptfadens.
    let zerstoert = false;
    const geholt = new Set<number>();
    const texturen: THREE.Texture[] = [];
    const holen = (i: number) => {
      if (geholt.has(i) || !halte[i]) return;
      geholt.add(i);
      for (const f of halte[i].bilder) {
        (async () => {
          const antwort = await fetch(f.url);
          if (!antwort.ok) throw new Error(String(antwort.status));
          const b = await createImageBitmap(await antwort.blob(), {
            imageOrientation: "flipY", resizeHeight: f.px, resizeWidth: Math.round((f.px * f.w) / f.h), resizeQuality: "high",
          });
          if (zerstoert) return b.close();
          const t = new THREE.Texture(b);
          t.flipY = false;
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 4;
          t.needsUpdate = true;
          renderer.initTexture(t);
          texturen.push(t);
          f.mat.map = t;
          f.mat.color.set("#fff");
          f.mat.needsUpdate = true;
          wach();
        })().catch((e) => console.warn("Foto im Wald nicht geladen", f.url, e));
      }
    };

    // Nebelbänke zwischen den Stämmen
    const nebelM = new THREE.MeshBasicMaterial({ map: dunst, transparent: true, depthWrite: false, opacity: 0.4, fog: false });
    const baenke = Array.from({ length: klein ? 5 : 9 }, (_, i) => {
      const n = new THREE.Mesh(new THREE.PlaneGeometry(26, 5), nebelM);
      n.position.y = 1.2 + (i % 3) * 0.5;
      szene.add(n);
      return { n, ab: 11 + i * (klein ? 5 : 3.6), seite: i % 2 ? 1 : -1 };
    });

    // Mond und Sterne ziehen mit der Kamera mit
    const nachthimmel = new THREE.Group();
    const mondT = kachel(128, 128, 1, 1, (c) => {
      c.beginPath(); c.arc(64, 64, 60, 0, 7); c.clip();
      c.fillStyle = "#f2ead2"; c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 16; i++) { c.fillStyle = "#b9b2a044"; c.beginPath(); c.arc(r() * 128, r() * 128, 4 + r() * 16, 0, 7); c.fill(); }
    });
    const mondM = new THREE.SpriteMaterial({ map: mondT, transparent: true, fog: false, depthWrite: false });
    const hofM = new THREE.SpriteMaterial({ map: dunst, color: "#9db4d6", transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const mond = new THREE.Sprite(mondM), hof = new THREE.Sprite(hofM);
    mond.scale.setScalar(3.4);
    hof.scale.setScalar(15);
    mond.position.set(5.5, 20, -40);
    hof.position.set(5.5, 20, -40.5);
    const sp = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) {
      const w = (r() - 0.5) * 2.4, hoch = 0.18 + r() * 0.9;
      sp.set([Math.sin(w) * Math.cos(hoch) * 46, Math.sin(hoch) * 46, -Math.cos(w) * Math.cos(hoch) * 46], i * 3);
    }
    const sterneG = new THREE.BufferGeometry();
    sterneG.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    const sterneM = new THREE.PointsMaterial({ size: 1.7 * schaerfe, sizeAttenuation: false, color: "#dfe8ff", transparent: true, fog: false, depthWrite: false });
    const sterne = new THREE.Points(sterneG, sterneM);
    sterne.frustumCulled = false;
    nachthimmel.add(sterne, hof, mond);
    nachthimmel.children.forEach((n) => { n.renderOrder = -1; });
    szene.add(nachthimmel);

    const fackeln: THREE.Vector3[] = [];
    for (let i = 0; i < 17; i++) {
      const z = -LAENGE * 0.42 - i * 4.3;
      const seite = i % 2 ? -1 : 1;
      const x = wegX(z) + seite * (3.1 + r() * 0.5);
      if (halte.some((h) => Math.abs(h.z - z) < 2.2 && Math.sign(h.blick.x - wegX(h.z)) === seite)) continue;
      const y = hoehe(x, z);
      const stab = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 1.7, 5), holz);
      stab.position.set(x, y + 0.8, z);
      stab.rotation.z = (r() - 0.5) * 0.2;
      const fl = new THREE.Mesh(flammeG, flammeM);
      fl.position.set(x, y + 2, z);
      fl.frustumCulled = false;
      szene.add(stab, fl);
      fackeln.push(new THREE.Vector3(x, y + 1.95, z));
    }
    fackeln.push(new THREE.Vector3(wegX(FEUER_Z), hoehe(wegX(FEUER_Z), FEUER_Z) + 1.1, FEUER_Z + 0.6));
    const lichter = (klein ? [0, 1] : [0, 1, 2, 3]).map(() => {
      const l = new THREE.PointLight("#ff8126", 0, 15, 1.5);
      szene.add(l);
      return l;
    });

    // Fallende Blätter am Tag, Funken in der Nacht
    const nPart = klein ? 90 : 260;
    const pp = new Float32Array(nPart * 3);
    for (let i = 0; i < nPart; i++) pp.set([(r() - 0.5) * 16, r() * 7, -r() * 20], i * 3);
    const partG = new THREE.BufferGeometry();
    partG.setAttribute("position", new THREE.BufferAttribute(pp, 3));
    const punkt = document.createElement("canvas");
    punkt.width = punkt.height = 32;
    const pc = punkt.getContext("2d")!;
    pc.fillStyle = "#fff";
    pc.ellipse(16, 16, 15, 9, 0.6, 0, 7);
    pc.fill();
    const punktT = new THREE.CanvasTexture(punkt);
    const partM = new THREE.PointsMaterial({ size: 0.06, map: punktT, alphaTest: 0.3, color: "#8a4029", transparent: true, opacity: 0.9, depthWrite: false });
    const part = new THREE.Points(partG, partM);
    part.frustumCulled = false;
    szene.add(part);
    const cBlatt = new THREE.Color("#9a4d2c"), cFunke = new THREE.Color("#ffab4a");

    const zauber = baueZauber({ szene, himmel: nachthimmel, r, klein, ruhig, schaerfe, wegX, hoehe, zeit });

    const strecke = document.getElementById("weg")!;
    const fuss = document.querySelector("footer")!;
    const mass = { w: 0, h: 0, weg: 0, lang: 1, fuss: 0 };
    // Alles vermessen, wenn sich etwas ändert. Beim Scrollen wird nur noch scrollY gelesen.
    const messen = () => {
      const w = document.documentElement.clientWidth, h = el.clientHeight;
      mass.weg = strecke.offsetTop;
      mass.lang = strecke.offsetHeight;
      mass.fuss = fuss.offsetTop;
      if (w !== mass.w || h !== mass.h) {
        mass.w = w;
        mass.h = h;
        kamera.aspect = w / h;
        kamera.fov = w < h ? 66 : 52;
        kamera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
      wach();
    };

    const maus = { x: 0, y: 0, sx: 0, sy: 0 };
    const zeiger = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      maus.x = e.clientX / innerWidth - 0.5;
      maus.y = e.clientY / innerHeight - 0.5;
    };
    addEventListener("pointermove", zeiger);

    const fortschritt = () => {
      const y = scrollY;
      const amWeg = THREE.MathUtils.clamp((y - mass.weg) / Math.max(1, mass.lang - mass.h), 0, 1);
      const rest = THREE.MathUtils.clamp((y + mass.h - mass.weg - mass.lang) / 3000, 0, 1);
      // Der Titelbereich zählt mit: schon beim ersten Scrollen geht es los.
      return (THREE.MathUtils.clamp(y / Math.max(1, mass.weg), 0, 1) * TITEL + amWeg * STRECKE + rest * REST) / GESAMT;
    };
    // Hinter Galerie und Pass ist der Wald fast verdeckt: dort steht das Bild still.
    const zuSehen = () => !document.hidden && !pausiert.current
      && (scrollY < mass.weg + mass.lang + mass.h * 0.2 || scrollY + mass.h > mass.fuss);

    let p = 0, neigung = 0, tempo = 0, flug = ruhig ? 1 : 0, halt = -2, bild = 0, letzte = 0, bewegt = 0, bereit = false;
    let summe = 0, anzahl = 0, gebremst = 0;
    // Welches Foto am Lagerfeuer liegt unter dem Finger?
    const strahl = new THREE.Raycaster();
    treffer.current = (x, y) => {
      strahl.setFromCamera(new THREE.Vector2((x / mass.w) * 2 - 1, 1 - (y / mass.h) * 2), kamera);
      const feuer = halte[halte.length - 1];
      for (const s of strahl.intersectObjects(feuer.gruppe.children.filter((c) => c instanceof THREE.Group), true)) {
        const id = feuer.bilder.find((b) => b.mat === (s.object as THREE.Mesh).material)?.id;
        if (id) return id;
      }
    };
    const nahLicht = fackeln.map((v) => ({ v, d: 0 }));
    const ziel = new THREE.Vector3(), blick = new THREE.Vector3();

    const malen = (jetzt: number) => {
      bild = 0;
      if (!zuSehen()) return;
      bild = requestAnimationFrame(malen);
      const soll = fortschritt();
      if (Math.abs(soll - p) > 0.0004) bewegt = jetzt;
      // Wer stehen bleibt, bekommt 30 Bilder pro Sekunde. Das schont den Akku.
      const ruht = jetzt - bewegt > 700;
      if (ruht && jetzt - letzte < 30) return;
      const roh = jetzt - letzte;
      const dt = Math.min(0.05, roh / 1000);
      letzte = jetzt;
      // Ruckelt es beim Scrollen, sinkt die Auflösung stufenweise
      if (!ruht && roh < 250) {
        summe += roh;
        if (++anzahl === 40) {
          spurBilder(40000 / summe);
          if (summe / anzahl > 21 && gebremst < 3 && schaerfe > 0.8) {
            gebremst++;
            schaerfe = Math.max(0.8, schaerfe * 0.8);
            renderer.setPixelRatio(schaerfe);
          }
          summe = anzahl = 0;
        }
      }
      const vorher = p;
      p = ruhig ? soll : p + (soll - p) * (1 - Math.exp(-dt * 7));
      if (!ruhig) zeit.value += dt;
      const t = zeit.value;

      const dunkel = THREE.MathUtils.smoothstep(p, 0.5, 0.86);
      luft.copy(tag).lerp(daemmer, Math.min(1, dunkel * 2)).lerp(nacht, Math.max(0, dunkel * 2 - 1));
      nebel.color.copy(luft);
      nebel.density = 0.045 - dunkel * 0.008;
      himmel.intensity = 2.6 - dunkel * 2.15;
      himmel.color.set("#dfe8f5").lerp(farbe.set("#6b8ab5"), dunkel);
      sonne.intensity = 1.1 * (1 - dunkel);
      glut.value = THREE.MathUtils.smoothstep(p, 0.53, 0.7);
      papier.color.set("#e9e6df").lerp(farbe.set("#b98b62"), dunkel * 0.75);

      const z = verweilen(4 - p * GESAMT);
      const x = wegX(z);
      maus.sx += (maus.x - maus.sx) * 0.05;
      maus.sy += (maus.y - maus.sy) * 0.05;
      const schritt = ruhig ? 0 : Math.sin(z * 2.2) * 0.035;
      kamera.position.set(x + maus.sx * 0.8, hoehe(x, z) + 1.75 + schritt - maus.sy * 0.4, z);

      // Blick folgt dem Weg und schwenkt zum nächsten Foto
      ziel.set(wegX(z - 9), hoehe(wegX(z - 9), z - 9) + 2.1, z - 9);
      let aktiv = -1, naehe = 0;
      halte.forEach((h, i) => {
        const d = z - h.z;
        h.gruppe.visible = d > -3 && d < 26;
        if (h.gruppe.visible) h.bewegen(d, t);
        const g = THREE.MathUtils.smoothstep(d, h.nah, h.nah + 1.2) * (1 - THREE.MathUtils.smoothstep(d, h.fern, h.fern + 3.6));
        if (g > naehe) { naehe = g; blick.copy(h.blick); aktiv = i; }
      });
      kz.value = z;
      zauber({ z, t, dt, dunkel, kamera });
      ziel.lerp(blick, naehe * (klein ? 0.9 : 0.66));
      // Zum Auftakt schwebt die Kamera aus den Kronen herab
      if (flug < 1) {
        flug = Math.min(1, flug + dt / 3.4 + Math.max(0, soll - 0.01) * 0.6);
        const oben = Math.pow(1 - flug, 3);
        kamera.position.y += oben * 13;
        kamera.position.z += oben * 7;
        kamera.position.x += Math.sin(oben * 2.4) * 2;
        bewegt = jetzt;
      }
      kamera.lookAt(ziel);
      if (!ruhig) {
        // In Kurven legt sie sich leicht hinein, bei Tempo weitet sich der Blick
        const v = dt ? (p - vorher) / dt : 0;
        tempo += (Math.min(1, Math.abs(v) * 7) - tempo) * Math.min(1, dt * 5);
        neigung += (THREE.MathUtils.clamp((wegX(z - 6) - wegX(z)) * v * -1.1, -0.09, 0.09) - neigung) * Math.min(1, dt * 4);
        kamera.rotateZ(neigung);
        const fov = (mass.w < mass.h ? 66 : 52) + tempo * 9;
        if (Math.abs(fov - kamera.fov) > 0.05) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
      }
      const naechstes = halte.findIndex((h) => h.z < z - 1);
      if (naechstes >= 0) for (let i = 0; i < 3; i++) holen(naechstes + i);

      nebelM.color.copy(luft).lerp(farbe.set("#ffffff"), 0.25 * (1 - dunkel));
      nebelM.opacity = 0.42 - dunkel * 0.24;
      baenke.forEach((b, i) => {
        // Jede Bank wandert mit und setzt sich vorn wieder an
        const lang = baenke.length * (klein ? 5 : 3.6);
        const vor = 9 + ((((b.ab + z) % lang) + lang) % lang);
        b.n.position.z = z - vor;
        b.n.position.x = wegX(z - vor) + b.seite * 9 + Math.sin(t * 0.12 + i * 2) * 2;
        b.n.scale.setScalar(THREE.MathUtils.smoothstep(vor, 9, 12));
      });
      nachthimmel.position.copy(kamera.position);
      nachthimmel.visible = dunkel > 0.02;
      sterneM.opacity = dunkel * 0.85;
      mondM.opacity = THREE.MathUtils.smoothstep(dunkel, 0.2, 0.9);
      hofM.opacity = mondM.opacity * 0.35;
      if (naehe < 0.25) aktiv = -1;
      if (aktiv !== halt) melden.current((halt = aktiv));

      // Die vier nächsten Fackeln leuchten wirklich
      for (const n of nahLicht) n.d = Math.abs(n.v.z - (z - 5));
      nahLicht.sort((a, b) => a.d - b.d);
      lichter.forEach((l, i) => {
        l.position.copy(nahLicht[i].v);
        l.intensity = glut.value * dunkel * ((klein ? 38 : 26) + (ruhig ? 0 : Math.sin(t * 11 + i * 2) * 3 + Math.sin(t * 23 + i) * 2));
      });

      part.position.set(x, 0, z);
      partM.color.copy(cBlatt).lerp(cFunke, glut.value);
      if (!ruhig) {
        for (let i = 0; i < nPart; i++) {
          const j = i * 3;
          pp[j] += Math.sin(t * 1.3 + i) * dt * 0.35;
          pp[j + 1] += dt * (glut.value > 0.5 ? 0.5 + (i % 5) * 0.1 : -0.45 - (i % 5) * 0.08);
          if (pp[j + 1] < 0) pp[j + 1] = 7;
          if (pp[j + 1] > 7) pp[j + 1] = 0;
        }
        partG.attributes.position.needsUpdate = true;
      }
      renderer.render(szene, kamera);
      if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).wald = { ...renderer.info.render, schaerfe, z, halt, texturen: texturen.length };
    };
    const wach = () => {
      if (!bereit || bild || !zuSehen()) return;
      letzte = performance.now();
      bild = requestAnimationFrame(malen);
    };
    weckenRef.current = wach;
    const ro = new ResizeObserver(messen);
    ro.observe(document.body);
    addEventListener("resize", messen);
    addEventListener("scroll", wach, { passive: true });
    document.addEventListener("visibilitychange", wach);
    messen();
    p = fortschritt();
    // Shader vorab übersetzen, damit der erste Scroll nicht hakt
    renderer.compileAsync(szene, kamera).catch(() => {}).then(() => {
      if (zerstoert) return;
      bereit = true;
      wach();
      el.classList.add("da");
    });

    return () => {
      zerstoert = true;
      cancelAnimationFrame(bild);
      ro.disconnect();
      removeEventListener("resize", messen);
      removeEventListener("scroll", wach);
      removeEventListener("pointermove", zeiger);
      document.removeEventListener("visibilitychange", wach);
      szene.traverse((m) => {
        if (m instanceof THREE.Mesh || m instanceof THREE.Points || m instanceof THREE.LineSegments || m instanceof THREE.Sprite) {
          m.geometry.dispose();
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((x: THREE.MeshBasicMaterial) => { x.map?.dispose(); x.alphaMap?.dispose(); x.dispose(); });
        }
      });
      texturen.forEach((t) => { (t.image as ImageBitmap).close?.(); t.dispose(); });
      punktT.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // Nach einem geschlossenen Dialog weiterlaufen
  useEffect(() => { if (!pause) weckenRef.current(); }, [pause]);

  return <div ref={ref} className="wald" aria-hidden="true" />;
}
