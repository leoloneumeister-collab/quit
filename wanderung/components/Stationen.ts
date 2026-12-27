import * as THREE from "three";
import type { Foto } from "@/lib/daten";
import { WEG } from "@/lib/daten";

/** Ein Ort am Weg. `d` ist der Abstand der Kamera davor (negativ = schon vorbei). */
export type Station = {
  z: number;
  gruppe: THREE.Group;
  blick: THREE.Vector3;
  /** Ab hier schaut die Kamera hin, bis hier bleibt sie dran */
  nah: number;
  fern: number;
  bilder: { id?: string; url: string; mat: THREE.MeshBasicMaterial; w: number; h: number; px: number }[];
  bewegen: (d: number, t: number) => void;
};

type Welt = {
  szene: THREE.Scene;
  r: () => number;
  klein: boolean;
  wegX: (z: number) => number;
  hoehe: (x: number, z: number) => number;
  fels: (r: () => number) => THREE.BufferGeometry;
  holz: THREE.Material;
  papier: THREE.Material;
  rinde: THREE.Material;
  felsM: THREE.Material;
  flammeM: THREE.Material;
  dunst: THREE.Texture;
  hochgeladen: Foto[];
};

export const ABSTAND = 9.6;
export const ERSTE = -9;
export const FEUER_Z = -101;

const s = THREE.MathUtils.smoothstep;
/** 1 wenn die Kamera nah dran ist, 0 wenn sie noch weiter weg ist als `von` */
const auf = (d: number, von: number, bis: number) => 1 - s(d, bis, von);
const feder = (x: number) => (x >= 1 ? 1 : 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2));

function leinwand(b: number, h: number, malen: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement("canvas");
  k.width = b;
  k.height = h;
  malen(k.getContext("2d")!);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Ausgefranster Rand: innen deckend, außen löst sich das Bild auf */
function fransen(r: () => number, weich: number) {
  const t = leinwand(192, 256, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, 192, 256);
    c.filter = `blur(${weich}px)`;
    c.fillStyle = "#fff";
    const rand = weich * 2.1;
    c.fillRect(rand, rand, 192 - 2 * rand, 256 - 2 * rand);
    for (let i = 0; i < 90; i++) {
      const lang = i % 2 ? 192 : 256;
      const p = rand + r() * (lang - 2 * rand), g = weich * (0.35 + r() * 0.8), a = r() < 0.5 ? rand : (i % 2 ? 256 : 192) - rand;
      c.fillStyle = r() < 0.5 ? "#fff" : "#000";
      c.beginPath();
      if (i % 2) c.ellipse(p, a, g * 1.6, g, 0, 0, 7); else c.ellipse(a, p, g, g * 1.6, 0, 0, 7);
      c.fill();
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function baueStationen(w: Welt): Station[] {
  const { szene, r, klein, wegX, hoehe, holz, papier, rinde, felsM } = w;
  const foto = () => new THREE.MeshBasicMaterial({ color: "#8d8d8d" });
  const netz = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const n = new THREE.Mesh(g, m);
    n.position.set(x, y, z);
    return n;
  };
  const stein = [w.fels(r), w.fels(r)];
  const brocken = (g: THREE.Group, x: number, y: number, z: number, gx: number, gy = gx, gz = gx, i = 0) => {
    const n = netz(stein[i], felsM, x, y, z);
    n.scale.set(gx, gy, gz);
    n.rotation.y = x * 7 + z * 3;
    g.add(n);
    return n;
  };

  type Bau = (g: THREE.Group, m: THREE.MeshBasicMaterial, b: number, h: number, seite: number) => {
    y: number; bewegen: Station["bewegen"]; mitte?: boolean; mehr?: Station["bilder"];
  };

  const bauten: Record<string, { h: number; bau: Bau }> = {
    // Das Bild steht groß im Nebel und wird erst beim Näherkommen klar
    turm: { h: 3, bau: (g, m, b, h) => {
      m.transparent = true;
      m.alphaMap = fransen(r, 11);
      m.fog = false;
      m.depthWrite = false;
      const bild = netz(new THREE.PlaneGeometry(b * 1.25, h * 1.25), m, 0, 2.05, 0);
      g.add(bild);
      const schleier = [0, 1, 2].map((i) => {
        const n = netz(new THREE.PlaneGeometry(4.6, 2.4), new THREE.MeshBasicMaterial({ map: w.dunst, transparent: true, depthWrite: false, color: "#d3dbe6" }), 0, 1 + i * 0.8, 0.35 + i * 0.3);
        g.add(n);
        return n;
      });
      return { y: 2.1, bewegen: (d, t) => {
        const k = auf(d, 13, 5.5);
        m.opacity = 0.35 + k * 0.65;
        bild.position.y = 2.05 + Math.sin(t * 0.6) * 0.05;
        schleier.forEach((n, i) => {
          n.position.x = (i % 2 ? -1 : 1) * (0.2 + k * 2.1) + Math.sin(t * 0.3 + i * 2) * 0.25;
          n.material.opacity = 0.7 * (1 - k * 0.8);
        });
      } };
    } },

    // Ein Fels schiebt sich aus dem Laub, das Bild klebt auf seiner Stirn
    fels: { h: 2.05, bau: (g, m, b, h) => {
      const form = w.fels(r);
      const p = form.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.min(p.getZ(i), 0.5 + Math.sin(p.getX(i) * 5) * 0.02));
      form.computeVertexNormals();
      const block = new THREE.Group();
      const n = netz(form, felsM, 0, 1.45, 0);
      n.scale.set(1.5, 1.95, 1.1);
      m.transparent = true;
      m.alphaMap = fransen(r, 5);
      block.add(n, netz(new THREE.PlaneGeometry(b * 1.06, h * 1.06), m, 0, 1.6, 0.6));
      g.add(block);
      brocken(g, -1.35, 0.15, 0.7, 0.5, 0.38);
      brocken(g, 1.4, 0.1, 0.5, 0.6, 0.42, 0.5, 1);
      return { y: 1.7, bewegen: (d) => {
        const k = auf(d, 10.5, 6);
        block.position.y = -3.4 * (1 - k);
        block.rotation.z = Math.sin(k * 22) * 0.025 * (1 - k);
      } };
    } },

    // Wickelt sich um einen dicken Buchenstamm
    regenjacke: { h: 2.5, bau: (g, m, b, h, seite) => {
      const R = 0.88;
      const stamm = netz(new THREE.CylinderGeometry(R * 0.68, R * 1.02, 26, 28, 1, true), rinde, 0, 12.6, -0.4);
      const bogen = b / R, spalten = 48;
      const rolle = new THREE.CylinderGeometry(R + 0.06, R + 0.06, h, spalten, 1, true, -bogen / 2, bogen);
      const bild = netz(rolle, m, 0, 2, -0.4);
      const seil = new THREE.MeshLambertMaterial({ color: "#c2ae8c" });
      for (const y of [2 + h / 2 - 0.12, 2 - h / 2 + 0.12]) {
        const ring = netz(new THREE.TorusGeometry(R + 0.075, 0.018, 5, 32), seil, 0, y, -0.4);
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
      }
      g.add(stamm, bild);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.28 + 0.4;
        const wurzel = netz(new THREE.ConeGeometry(0.3, 1.5, 6), rinde, Math.cos(a) * 1.02, 0.18, Math.sin(a) * 1.02 - 0.4);
        wurzel.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
        wurzel.rotateX(Math.PI);
        g.add(wurzel);
      }
      return { y: 2, bewegen: (d) => {
        const k = auf(d, 9.5, 5.4);
        rolle.setDrawRange(0, Math.round(k * spalten) * 6);
        bild.rotation.y = seite * (1 - k) * 0.6;
      } };
    } },

    // Die Holztür vom Rastplatz: geht auf, dahinter sitzt die Pause
    pause: { h: 2.2, bau: (g, m, b, h, seite) => {
      const tuerT = leinwand(256, 340, (c) => {
        c.fillStyle = "#5d2a1b";
        c.fillRect(0, 0, 256, 340);
        for (let y = 0; y < 340; y += 170) {
          for (let i = 7; i >= 0; i--) {
            const a = (i / 7) * 124, e = (i / 7) * 82;
            c.beginPath();
            c.moveTo(128, y + 85 - e); c.lineTo(128 + a, y + 85); c.lineTo(128, y + 85 + e); c.lineTo(128 - a, y + 85); c.closePath();
            c.fillStyle = i % 2 ? "#8a4630" : "#6e3323";
            c.strokeStyle = "#35150d";
            c.lineWidth = 3;
            c.fill(); c.stroke();
          }
        }
        c.strokeStyle = "#35150d"; c.lineWidth = 12; c.strokeRect(0, 0, 256, 340);
        for (let i = 0; i < 900; i++) { c.fillStyle = r() < 0.5 ? "#0001" : "#fff1"; c.fillRect(r() * 256, r() * 340, 1, 6 + r() * 22); }
      });
      const mauer = new THREE.MeshLambertMaterial({ color: "#e4e1da", emissive: "#4a4a4c" });
      const dicke = 0.34, um = 0.36, unten = 0.3;
      g.add(
        netz(new THREE.BoxGeometry(um, h + um, dicke), mauer, -(b + um) / 2, unten + (h + um) / 2, 0),
        netz(new THREE.BoxGeometry(um, h + um, dicke), mauer, (b + um) / 2, unten + (h + um) / 2, 0),
        netz(new THREE.BoxGeometry(b, um, dicke), mauer, 0, unten + h + um / 2, 0),
        netz(new THREE.BoxGeometry(b + um * 2 + 0.24, 0.12, dicke + 0.3), holz, 0, unten + h + um + 0.05, 0),
        netz(new THREE.BoxGeometry(b + 0.7, unten, 0.95), new THREE.MeshLambertMaterial({ color: "#7c7b78" }), 0, unten / 2, 0.3),
        netz(new THREE.PlaneGeometry(b, h), m, 0, unten + h / 2, -0.05),
      );
      const angel = new THREE.Group();
      angel.position.set((seite * b) / 2, unten + h / 2, dicke / 2);
      angel.add(netz(new THREE.BoxGeometry(b, h, 0.07), new THREE.MeshLambertMaterial({ map: tuerT }), (-seite * b) / 2, 0, 0));
      angel.add(netz(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshLambertMaterial({ color: "#c9a24a" }), -seite * (b - 0.12), -0.05, 0.08));
      g.add(angel);
      return { y: unten + h / 2 + 0.05, bewegen: (d) => { angel.rotation.y = seite * 2.15 * feder(auf(d, 8, 5)); } };
    } },

    // Quer über dem Weg. Der Spalt öffnet sich und man geht mitten durchs Bild
    spalt: { h: 3, bau: (g, m, b, h) => {
      const haelften = [-1, 1].map((x) => {
        const n = new THREE.Group();
        const f = new THREE.PlaneGeometry(b / 2, h, 1, 1);
        const uv = f.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (x > 0 ? 0.5 : 0));
        n.add(netz(f, m, (x * b) / 4, 1.75, 0));
        const a = brocken(n, x * (b / 2 + 0.75), 1.1, -0.15, 1.05, 2, 0.9, x > 0 ? 1 : 0);
        a.rotation.y = x;
        brocken(n, x * (b / 2 + 1.3), 0.4, 0.8, 0.8, 0.7, 0.8);
        g.add(n);
        return { n, x };
      });
      const licht = new THREE.Sprite(new THREE.SpriteMaterial({ map: w.dunst, color: "#ffe2ae", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      licht.position.set(0, 1.8, -0.7);
      g.add(licht);
      return { y: 1.85, mitte: true, bewegen: (d) => {
        const k = auf(d, 4.1, 1.7);
        licht.visible = k > 0 && d > -0.6;
        licht.material.opacity = 0.55 * k * s(d, 0.4, 2.4);
        licht.scale.set(0.8 + k * 3.4, 3 + k * 1.5, 1);
        haelften.forEach(({ n, x }) => { n.position.x = x * k * 1.5; n.rotation.y = -x * k * 0.75; });
      } };
    } },

    // Durch einen Ring aus Zweigen schaut man ins Tal. Das Bild hat echte Tiefe
    ausblick: { h: 2.3, bau: (g, m, b, h) => {
      const R = 1.12;
      const f = new THREE.RingGeometry(0, R, 56, klein ? 18 : 26);
      const p = f.attributes.position, uv = f.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) / R, y = p.getY(i) / R;
        const u = 0.5 + x * 0.5, v = 0.42 + y * 0.5 * (b / h);
        uv.setXY(i, u, v);
        const felsen = Math.exp(-(((u - 0.47) / 0.17) ** 4) - ((v - 0.3) / 0.17) ** 4);
        const tiefe = -2.2 * s(v, 0.06, 0.55) + felsen * 0.75;
        const weite = (4.5 - tiefe) / 4.5; // gleicht die Perspektive aus, damit nichts verzerrt
        p.setXYZ(i, x * R * weite, y * R * weite, tiefe);
      }
      const ring = new THREE.Group();
      ring.position.y = 1.95;
      ring.add(new THREE.Mesh(f, m));
      for (let i = 0; i < 4; i++) {
        const z = netz(new THREE.TorusGeometry(R + 0.03 + i * 0.022, 0.035 + (i % 2) * 0.015, 5, 40), i % 2 ? rinde : holz, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06, i * 0.02);
        z.rotation.set((r() - 0.5) * 0.12, (r() - 0.5) * 0.12, r() * 6);
        ring.add(z);
      }
      for (let i = 0; i < 26; i++) {
        const a = r() * 6.28;
        const z = netz(new THREE.ConeGeometry(0.014, 0.35 + r() * 0.4, 3), holz, Math.cos(a) * (R + 0.1), Math.sin(a) * (R + 0.1), 0.03);
        z.rotation.z = a - Math.PI / 2 + (r() - 0.5) * 1.7;
        ring.add(z);
      }
      g.add(ring);
      for (const x of [-0.75, 0.75]) {
        const bein = netz(new THREE.CylinderGeometry(0.04, 0.06, 1.5, 5), holz, x * 1.1, 0.5, -0.02);
        bein.rotation.z = -x * 0.3;
        g.add(bein);
      }
      brocken(g, -0.75, 0.05, 0.35, 0.5, 0.36);
      brocken(g, 0.7, 0, 0.4, 0.62, 0.34, 0.5, 1);
      return { y: 1.95, bewegen: (d, t) => {
        const k = auf(d, 10, 5.5);
        ring.scale.setScalar(0.35 + 0.65 * feder(k));
        ring.rotation.z = (1 - k) * 1.6;
        ring.rotation.y = Math.sin(t * 0.5) * 0.1;
      } };
    } },

    // Der Schrein aus dem Foto baut sich Stein für Stein auf
    figur: { h: 1.9, bau: (g, m, b, h) => {
      const steine: { x: number; y: number; z: number; b: number; h: number; t: number; w: number }[] = [];
      const reihen = 7, hoch = (h + 0.15) / reihen;
      for (let i = 0; i < reihen; i++) {
        for (const x of [-1, 1]) {
          const breit = 0.36 + r() * 0.16;
          steine.push({ x: x * (b / 2 + breit / 2 - 0.03), y: 0.35 + hoch * (i + 0.5), z: (r() - 0.5) * 0.08, b: breit, h: hoch * 0.96, t: 0.75 + r() * 0.12, w: (r() - 0.5) * 0.08 });
        }
      }
      for (let i = 0; i < 4; i++) steine.push({ x: (i - 1.5) * 0.62, y: 0.17, z: 0.05, b: 0.6, h: 0.34, t: 0.95, w: (r() - 0.5) * 0.06 });
      steine.sort((a, c) => a.y - c.y);
      const form = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
      const p = form.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const q = new THREE.Vector3().fromBufferAttribute(p, i);
        q.multiplyScalar(1 - 0.09 * Math.max(0, q.length() - 0.55) / 0.3);
        p.setXYZ(i, q.x, q.y, q.z);
      }
      form.computeVertexNormals();
      const mauer = new THREE.InstancedMesh(form, new THREE.MeshLambertMaterial({ color: "#ffffff" }), steine.length);
      mauer.frustumCulled = false;
      const f = new THREE.Color();
      steine.forEach((_, i) => mauer.setColorAt(i, f.set(["#85847c", "#6f7067", "#8f8b7e", "#6d7550"][(r() * 4) | 0])));
      const dach = new THREE.Group();
      const platte = netz(new THREE.BoxGeometry(b + 1.35, 0.13, 1.35), new THREE.MeshLambertMaterial({ color: "#565a60" }));
      platte.rotation.z = 0.03;
      dach.add(platte);
      for (let i = 0; i < 6; i++) brocken(dach, (r() - 0.5) * 2, 0.07, (r() - 0.3) * 0.7, 0.24, 0.09, 0.2, i % 2);
      const bild = netz(new THREE.PlaneGeometry(b, h), m, 0, 0.36 + h / 2, -0.12);
      g.add(mauer, dach, bild, netz(new THREE.BoxGeometry(b + 0.1, h + 0.1, 0.1), rinde, 0, 0.36 + h / 2, -0.2));
      brocken(g, -0.95, 0.08, 0.85, 0.42, 0.28);
      brocken(g, 0.8, 0.05, 0.95, 0.5, 0.3, 0.42, 1);
      const o = new THREE.Object3D();
      let zuletzt = -1;
      return { y: 1.4, bewegen: (d) => {
        const k = auf(d, 11, 5.6);
        if (k === zuletzt) return;
        zuletzt = k;
        steine.forEach((x, i) => {
          const e = Math.pow(1 - THREE.MathUtils.clamp(k * 2 - i / steine.length, 0, 1), 2);
          o.position.set(x.x * (1 + e * 1.4), x.y + e * 3.5, x.z + e);
          o.rotation.set(e * 3, x.w + e * 2, e * 2);
          o.scale.set(x.b, x.h, x.t).multiplyScalar(1 - e * 0.98);
          o.updateMatrix();
          mauer.setMatrixAt(i, o.matrix);
        });
        mauer.instanceMatrix.needsUpdate = true;
        dach.position.y = 0.36 + h + 0.2 + 3.5 * (1 - s(k, 0.72, 1));
        dach.scale.setScalar(Math.max(0.001, s(k, 0.6, 0.85)));
      } };
    } },

    // Blätter wirbeln hoch und setzen sich zum Bild zusammen
    laub: { h: 2.6, bau: (g, m, b, h) => {
      const nx = 14, ny = 19;
      const pos: number[] = [], uv: number[] = [], mitte: number[] = [], los: number[] = [], farbe: number[] = [];
      const f = new THREE.Color(), toene = ["#8a4029", "#a85a33", "#5f2f27", "#b8743f"];
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const u = i / nx, v = j / ny, du = 1 / nx, dv = 1 / ny;
        const z = [r(), r(), r(), r()];
        f.set(toene[(r() * 4) | 0]);
        for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          pos.push((a - 0.5) * (b / nx) * 1.01, (c - 0.5) * (h / ny) * 1.01, 0);
          uv.push(u + a * du, v + c * dv);
          mitte.push((u + du / 2 - 0.5) * b, (v + dv / 2 - 0.5) * h, 0);
          los.push(...z);
          farbe.push(f.r, f.g, f.b);
        }
      }
      const form = new THREE.BufferGeometry();
      form.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      form.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      form.setAttribute("mitte", new THREE.Float32BufferAttribute(mitte, 3));
      form.setAttribute("los", new THREE.Float32BufferAttribute(los, 4));
      form.setAttribute("ton", new THREE.Float32BufferAttribute(farbe, 3));
      const zu = { value: 0 }, uhr = { value: 0 };
      m.side = THREE.DoubleSide;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.zu = zu;
        sh.uniforms.uhr = uhr;
        sh.vertexShader = `attribute vec3 mitte, ton; attribute vec4 los; uniform float zu, uhr; varying vec3 vTon; varying float vZu;
          vec3 dreh(vec3 p, vec3 a, float w){ return p*cos(w)+cross(a,p)*sin(w)+a*dot(a,p)*(1.-cos(w)); }\n` + sh.vertexShader
          .replace("#include <begin_vertex>", `
            float k = smoothstep(0., 1., clamp(zu * 1.7 - los.x * .7, 0., 1.)), e = 1. - k;
            vec3 achse = normalize(los.yzw - .5 + vec3(.01));
            float wind = uhr * (.6 + los.y) + los.z * 6.28;
            vec3 fort = vec3((los.y - .5) * 7. + sin(wind + mitte.y) * 1.2, -1.2 + los.z * 2.6 + cos(wind) * .4, (los.w - .35) * 4.);
            vec3 transformed = dreh(position * (1. + e * .3), achse, e * (4. + los.w * 7. + wind)) + mix(mitte, fort, e);
            transformed.z += sin(uhr * 1.6 + mitte.x * 2.) * .03 * k;
            vTon = ton; vZu = k;`);
        sh.fragmentShader = "varying vec3 vTon; varying float vZu;\n" + sh.fragmentShader
          .replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = mix(vTon, diffuseColor.rgb, smoothstep(.55, 1., vZu));");
      };
      const bild = netz(form, m, 0, 1.75, 0);
      bild.frustumCulled = false;
      g.add(bild);
      return { y: 1.8, bewegen: (d, t) => { zu.value = auf(d, 9.5, 5.2) * s(d, 1, 2.7); uhr.value = t; } };
    } },

    // Eine große Papierlaterne am Ast, sie dreht sich beim Vorbeigehen
    fackeln: { h: 1.75, bau: (g, m, b, h, seite) => {
      const zwei = foto();
      const laterne = new THREE.Group();
      laterne.position.y = 3.35;
      const mitte = -0.75 - h / 2;
      for (let i = 0; i < 4; i++) {
        const n = netz(new THREE.PlaneGeometry(b, h), i % 2 ? zwei : m);
        n.rotation.y = (i * Math.PI) / 2;
        n.position.set((Math.sin(n.rotation.y) * b) / 2, mitte, (Math.cos(n.rotation.y) * b) / 2);
        laterne.add(n);
        laterne.add(netz(new THREE.BoxGeometry(0.07, h + 0.12, 0.07), holz, ((i < 2 ? 1 : -1) * b) / 2, mitte, ((i % 2 ? 1 : -1) * b) / 2));
      }
      const deckel = netz(new THREE.ConeGeometry(b * 0.86, 0.5, 4), holz, 0, -0.5, 0);
      deckel.rotation.y = Math.PI / 4;
      laterne.add(deckel, netz(new THREE.BoxGeometry(b + 0.14, 0.09, b + 0.14), holz, 0, mitte - h / 2 - 0.04, 0));
      laterne.add(netz(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), papier, 0, -0.1, 0));
      const schein = new THREE.Sprite(new THREE.SpriteMaterial({ map: w.dunst, color: "#ff8a35", transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      schein.scale.set(5.6, 5.6, 1);
      schein.position.set(0, 3.35 + mitte, -1.1);
      const pfosten = netz(new THREE.CylinderGeometry(0.06, 0.1, 4, 6), rinde, seite * 1.35, 1.8, -0.35);
      const arm = netz(new THREE.CylinderGeometry(0.035, 0.06, 1.9, 5), rinde, seite * 0.5, 3.55, -0.18);
      arm.rotation.set(0, -seite * 0.2, Math.PI / 2 - seite * 0.18);
      g.add(laterne, schein, pfosten, arm);
      const kreis = "/bilder/klein/fackelkreis.webp";
      return { y: 3.35 + mitte, mehr: [{ url: kreis, mat: zwei, w: 3, h: 4, px: klein ? 512 : 768 }], bewegen: (d, t) => {
        laterne.rotation.y = (d - 4.5) * 0.42;
        laterne.rotation.z = Math.sin(t * 0.9) * 0.035;
        schein.material.opacity = 0.5 + Math.sin(t * 9) * 0.03 + Math.sin(t * 17) * 0.02;
      } };
    } },
  };

  const stationen: Station[] = WEG.map((bild, i) => {
    const { h, bau } = bauten[bild.datei];
    const z = ERSTE - i * ABSTAND;
    const seite = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const m = foto();
    const f = bau(g, m, (h * bild.w) / bild.h, h, seite);
    const x = wegX(z) + (f.mitte ? 0 : seite * (klein ? 1.75 : 2.7));
    const y = hoehe(x, z);
    g.position.set(x, y, z);
    // Bilder am Rand drehen sich zum Wanderer, das Tor steht quer zum Weg
    g.rotation.y = f.mitte ? Math.atan2(wegX(z + 5) - wegX(z), 5) : Math.atan2(wegX(z + 4.8) - x, 4.8);
    if (klein && bild.datei === "figur") g.scale.setScalar(0.84);
    szene.add(g);
    return {
      z, gruppe: g, blick: new THREE.Vector3(x, y + f.y, z), nah: klein ? 2.4 : 1.8, fern: 6.4, bewegen: f.bewegen,
      bilder: [{ url: `/bilder/klein/${bild.datei}.webp`, mat: m, w: bild.w, h: bild.h, px: klein ? 640 : 1024 }, ...(f.mehr ?? [])],
    };
  });

  // Am Ende das Lagerfeuer: die neuesten Fotos der Gruppe kreisen darum
  {
    const n = klein ? 8 : 10;
    const voll = [
      ...w.hochgeladen.slice(0, n).map((f) => ({ id: f.id, url: `/_next/image?url=${encodeURIComponent(f.url)}&w=420&q=75`, w: f.w, h: f.h })),
      ...[...WEG].reverse().map((f) => ({ id: f.datei, url: `/bilder/klein/${f.datei}.webp`, w: f.w, h: f.h })),
    ].slice(0, n);
    const g = new THREE.Group();
    const x = wegX(FEUER_Z), y = hoehe(x, FEUER_Z);
    g.position.set(x, y, FEUER_Z);
    const ring = new THREE.Group();
    ring.position.y = 2.15;
    const R = 2.35;
    const bilder: Station["bilder"] = [];
    const haenger = voll.map((f, i) => {
      const mat = foto();
      const h = Math.min(1.3, (1.2 * f.h) / f.w), b = (h * f.w) / f.h;
      const a = (i / n) * Math.PI * 2;
      const p = new THREE.Group();
      p.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
      p.rotation.y = a;
      const innen = netz(new THREE.PlaneGeometry(b, h), mat, 0, -h / 2, -0.02);
      innen.rotation.y = Math.PI;
      p.add(netz(new THREE.BoxGeometry(b + 0.1, h + 0.1, 0.02), papier, 0, -h / 2, 0), netz(new THREE.PlaneGeometry(b, h), mat, 0, -h / 2, 0.02), innen);
      p.add(netz(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 3), papier, 0, 0.25, 0));
      ring.add(p);
      bilder.push({ id: f.id, url: f.url, mat, w: f.w, h: f.h, px: 420 });
      return p;
    });
    const reif = netz(new THREE.TorusGeometry(R, 0.035, 5, 48), holz, 0, 0.5, 0);
    reif.rotation.x = Math.PI / 2;
    ring.add(reif);
    g.add(ring);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.28;
      const scheit = netz(new THREE.CylinderGeometry(0.07, 0.09, 1.25, 6), rinde, Math.cos(a) * 0.3, 0.38, Math.sin(a) * 0.3);
      scheit.rotation.set(-Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75);
      g.add(scheit);
    }
    for (let i = 0; i < 11; i++) brocken(g, Math.cos(i * 0.571) * 0.95, 0.05, Math.sin(i * 0.571) * 0.95, 0.19, 0.15, 0.17, i % 2);
    const flammen: THREE.Mesh[] = [];
    for (const [fx, gr, fz] of [[0, 3.1, 0], [-0.28, 2.1, 0.15], [0.3, 2.3, 0.1]]) {
      const fl = netz(new THREE.PlaneGeometry(gr, gr), w.flammeM, fx, 0.15 + gr * 0.27, fz);
      fl.frustumCulled = false;
      flammen.push(fl);
      g.add(fl);
    }
    const schein = new THREE.Sprite(new THREE.SpriteMaterial({ map: w.dunst, color: "#ff7a28", transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    schein.scale.set(9, 6, 1);
    schein.position.y = 1.3;
    g.add(schein);
    szene.add(g);
    stationen.push({
      z: FEUER_Z, gruppe: g, blick: new THREE.Vector3(x, y + 1.45, FEUER_Z), nah: 3, fern: 11, bilder,
      bewegen: (d, t) => {
        // Beim Ankommen schießt das Feuer hoch, der Bilderkranz schraubt sich aus dem Boden
        const k = auf(d, 15, 8.6), stoss = Math.sin(k * Math.PI);
        flammen.forEach((f, i) => { f.scale.setScalar(0.35 + k * 0.75 + stoss * 1.3); f.position.y = 0.15 + [3.1, 2.1, 2.3][i] * 0.27 * f.scale.y; });
        ring.position.y = 2.15 - (1 - k) * 2.6;
        ring.scale.setScalar(0.25 + 0.75 * feder(k));
        ring.rotation.y = t * 0.16 - d * 0.22 - (1 - k) * 7;
        haenger.forEach((p, i) => { p.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.05; });
        schein.material.opacity = 0.2 + k * 0.32 + stoss * 0.4 + Math.sin(t * 8) * 0.04;
      },
    });
  }
  return stationen;
}
