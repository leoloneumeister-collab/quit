import * as THREE from "three";
import { FEUER_Z } from "./Stationen";

type Welt = {
  szene: THREE.Scene; himmel: THREE.Group; r: () => number; klein: boolean; ruhig: boolean; schaerfe: number;
  wegX: (z: number) => number; hoehe: (x: number, z: number) => number; zeit: { value: number };
};
export type Lage = { z: number; t: number; dt: number; dunkel: number; kamera: THREE.Camera };

const stufe = THREE.MathUtils.smoothstep;

/** Die großen Effekte am Weg. Bewegung steckt in den Shadern, pro Bild werden nur wenige Werte gesetzt. */
export function baueZauber({ szene, himmel, r, klein, ruhig, schaerfe, wegX, hoehe, zeit }: Welt) {
  const punkte = (n: number, setzen: (i: number) => [number, number, number, number], m: THREE.ShaderMaterial, wohin: THREE.Object3D = szene) => {
    const pos = new Float32Array(n * 3), los = new Float32Array(n);
    for (let i = 0; i < n; i++) { const [x, y, z, l] = setzen(i); pos.set([x, y, z], i * 3); los[i] = l; }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("los", new THREE.BufferAttribute(los, 1));
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    wohin.add(p);
    return p;
  };
  const stoff = (vertexShader: string, fragmentShader: string, werte: Record<string, { value: unknown }>, hell = true) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { zeit, px: { value: schaerfe }, ...werte }, transparent: true, depthWrite: false,
    blending: hell ? THREE.AdditiveBlending : THREE.NormalBlending,
  });

  // Lichtstrahlen fallen am Tag schräg durch die Kronen
  const strahlM = stoff(
    "varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }",
    `varying vec2 vUv; varying float vD; uniform float staerke, zeit;
     void main(){ float x=abs(vUv.x*2.-1.); float a=pow(1.-x,1.6)*smoothstep(0.,.3,vUv.y)*smoothstep(1.,.75,vUv.y);
       a*=.75+.25*sin(vUv.x*22.+zeit*.5); a*=smoothstep(2.,8.,vD)*smoothstep(34.,18.,vD);
       gl_FragColor=vec4(vec3(1.,.95,.8)*a*staerke,1.); }`,
    { staerke: { value: 0 } });
  const strahlen = Array.from({ length: klein ? 6 : 10 }, (_, i) => {
    const z = -10 - i * (klein ? 6.5 : 4), n = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + r() * 2.4, 19), strahlM);
    n.position.set(wegX(z) + (i % 2 ? 1 : -1) * (2.5 + r() * 4), 7.5, z);
    n.rotation.z = -0.42 - r() * 0.12;
    szene.add(n);
    return n;
  });

  // Ein Schwarm Raben schreckt hoch, sobald man näher kommt
  const rabenZeit = { value: -1 };
  const vogel = new THREE.BufferGeometry();
  vogel.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0, 0.32, -0.06, 0, -0.1, 0.06, 0, -0.1, -0.06, 0, -0.1, 0, 0, -0.42, 0.06, 0, -0.1,
    0, 0, 0.14, -0.42, 0, 0.1, -0.05, 0, -0.14, -0.42, 0, 0.1, -0.78, 0, -0.16, -0.05, 0, -0.14,
    0, 0, 0.14, 0.05, 0, -0.14, 0.42, 0, 0.1, 0.42, 0, 0.1, 0.05, 0, -0.14, 0.78, 0, -0.16], 3));
  const rabenZahl = klein ? 34 : 60;
  const rabenM = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { t: rabenZeit },
    vertexShader: `attribute vec4 los; uniform float t; varying float vD;
      void main(){ float s=max(0.,t-los.x*1.1); vec3 p=position*(1.+los.y*.5);
        p.y+=abs(position.x)*sin(s*(11.+los.y*5.)+los.z*6.)*.85;
        vec3 weg=vec3((los.z-.5)*5.+(los.w-.5)*s*4.5, s*(2.1+los.y*1.8), (los.x-.2)*4.+s*(2.6+los.w*2.6));
        float w=(los.w-.5)*1.5; p.xz=mat2(cos(w),-sin(w),sin(w),cos(w))*p.xz;
        vec4 v=modelViewMatrix*vec4(p+weg+vec3(sin(s*2.+los.z*9.)*.5,0.,0.),1.); vD=-v.z; gl_Position=projectionMatrix*v; }`,
    fragmentShader: "varying float vD; void main(){ gl_FragColor=vec4(mix(vec3(.035,.04,.055),vec3(.5,.56,.66),smoothstep(7.,34.,vD)),1.); }",
  });
  const lose = new THREE.InstancedBufferAttribute(new Float32Array(rabenZahl * 4).map(() => r()), 4);
  vogel.setAttribute("los", lose);
  const raben = new THREE.InstancedMesh(vogel, rabenM, rabenZahl);
  for (let i = 0; i < rabenZahl; i++) raben.setMatrixAt(i, new THREE.Matrix4());
  raben.frustumCulled = false;
  raben.visible = false;
  const RABEN = [-16.5, -47];
  szene.add(raben);

  // Schnee, der rund um die Kamera immer weiterfällt
  const schneeM = stoff(
    `attribute float los; uniform float zeit, menge, px; uniform vec3 ort; varying float vA;
     void main(){ vec3 b=vec3(18.,11.,22.); vec3 p=position;
       p.y-=zeit*(.8+los*.9); p.x+=sin(zeit*.7+los*20.)*.5+zeit*.25;
       p=mod(p-ort+b*.5,b)-b*.5; p.z-=9.; p.y+=2.;
       vec4 v=viewMatrix*vec4(p+ort,1.); float d=-v.z; vA=step(los,menge)*smoothstep(.4,2.,d)*smoothstep(20.,12.,d);
       gl_PointSize=min(11.,(24.+los*26.)/max(d,.5))*px; gl_Position=projectionMatrix*v; }`,
    "varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.93,.96,1.,vA*smoothstep(.5,.12,d)*.85); }",
    { menge: { value: 0 }, ort: { value: new THREE.Vector3() } }, false);
  const schnee = punkte(klein ? 900 : 2200, () => [r() * 18, r() * 11, r() * 22, r()], schneeM);

  // Augen im Unterholz. Sie blinzeln und verschwinden, wenn man zu nah kommt
  const augenM = stoff(
    `attribute float los; uniform float zeit, an, px; varying float vA;
     void main(){ vec4 v=viewMatrix*vec4(position,1.); float d=-v.z;
       float auf=smoothstep(.04,.09,abs(fract(zeit*.13+los)-.5))*step(.3,fract(zeit*.031+los*3.));
       vA=an*auf*smoothstep(6.,8.5,d)*smoothstep(26.,17.,d); gl_PointSize=420./max(d,1.)*px*.55; gl_Position=projectionMatrix*v; }`,
    `varying float vA; void main(){ vec2 u=(gl_PointCoord-.5)*2.; float k=smoothstep(.42,.2,length(u*vec2(1.,1.5))); float s=.3*exp(-dot(u,u)*4.);
       float schlitz=smoothstep(.02,.07,abs(u.x)); gl_FragColor=vec4((vec3(1.,.72,.16)*k*schlitz+vec3(1.,.4,.05)*s)*vA*smoothstep(1.,.7,length(u)),1.); }`,
    { an: { value: 0 } });
  const paare = Array.from({ length: klein ? 16 : 26 }, () => {
    const z = -58 - r() * 46, x = wegX(z) + (r() < 0.5 ? -1 : 1) * (5 + r() * 5);
    return [x, hoehe(x, z) + 0.5 + r() * 1.3, z, r()] as const;
  });
  const augen = punkte(paare.length * 2, (i) => { const p = paare[i >> 1]; return [p[0] + (i % 2 ? 0.17 : -0.17), p[1], p[2], p[3]]; }, augenM);

  // Der Hirsch der Rauhnacht zeichnet sich als Sternbild an den Himmel
  const halb: [number, number][][] = [
    [[0, -5.2], [0.75, -4.7], [0.95, -3.4], [1.5, -1.6], [1.45, -0.3], [0.75, 0.55], [0, 0.75]], // Kopf
    [[1.45, -0.3], [3, 0.35], [3.3, -0.35], [1.5, -1.1]], // Ohr
    [[0.75, 0.55], [1.25, 2], [2.5, 3.1], [3.9, 4.6], [4.1, 6.6], [3.5, 8.3]], // Stange
    [[1.25, 2], [2.3, 1.75], [3.1, 2.4]], [[2.5, 3.1], [2.05, 4.6], [2.3, 5.7]], [[3.9, 4.6], [5.2, 5.1], [5.9, 6.5]], [[4.1, 6.6], [5.1, 7.6], [5.3, 8.7]],
    [[0.5, -1.5], [0.95, -1.25], [0.6, -1]], // Auge
  ];
  const linien: number[] = [], ecken: number[] = [];
  // Steht genau über dem Lagerfeuer, wenn man davor ankommt
  const richtung = Math.atan2(wegX(FEUER_Z) - wegX(-93), 8);
  const gr = klein ? 0.78 : 0.72, mitte = klein ? 15.5 : 11;
  const amHimmel = (x: number, y: number) => {
    const quer = x * gr;
    return [quer * Math.cos(richtung) + 40 * Math.sin(richtung), y * gr + mitte, quer * Math.sin(richtung) - 40 * Math.cos(richtung)];
  };
  for (const zug of halb) for (let i = 0; i < zug.length; i++) for (const s of [-1, 1]) {
    const [x, y] = zug[i];
    ecken.push(...amHimmel(x * s, y));
    if (i) linien.push(...amHimmel(zug[i - 1][0] * s, zug[i - 1][1]), ...amHimmel(x * s, y));
  }
  const bildG = new THREE.BufferGeometry();
  bildG.setAttribute("position", new THREE.Float32BufferAttribute(linien, 3));
  const bildM = new THREE.LineBasicMaterial({ color: "#a9c6ff", transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const hirsch = new THREE.LineSegments(bildG, bildM);
  hirsch.frustumCulled = false;
  hirsch.renderOrder = -1;
  himmel.add(hirsch);
  const eckM = stoff(
    `attribute float los; uniform float zeit, an, px; varying float vA; void main(){ float k=smoothstep(los*.7,los*.7+.3,an);
       vA=k*(.75+.25*sin(zeit*2.+los*40.)); gl_PointSize=(7.+5.*(1.-abs(k*2.-1.)))*px*1.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    "varying float vA; void main(){ vec2 u=(gl_PointCoord-.5)*2.; float k=exp(-dot(u,u)*9.)+.35*exp(-abs(u.x*u.y)*70.)*smoothstep(1.,.1,length(u)); gl_FragColor=vec4(vec3(.8,.9,1.)*k*vA,1.); }",
    { an: { value: 0 } });
  const nEck = ecken.length / 3;
  const sterne = punkte(nEck, (i) => [ecken[i * 3], ecken[i * 3 + 1], ecken[i * 3 + 2], i / nEck], eckM, himmel);
  sterne.renderOrder = -1;

  // Himmelslaternen steigen rund ums Lagerfeuer auf
  const lampG = new THREE.CylinderGeometry(0.3, 0.21, 0.62, 8, 1, true);
  const lampZahl = klein ? 38 : 80;
  lampG.setAttribute("los", new THREE.InstancedBufferAttribute(new Float32Array(lampZahl * 4).map(() => r()), 4));
  const lampM = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { zeit, an: { value: 0 } },
    vertexShader: `attribute vec4 los; uniform float zeit, an; varying float vY, vA, vL;
      void main(){ float hub=fract(zeit*(.016+los.x*.014)+los.y); float w=los.z*6.283; float R=4.5+los.w*17.;
        vec3 p=position*(1.+los.x*.5); float k=sin(zeit*.8+los.y*20.)*.12; p.xy=mat2(cos(k),-sin(k),sin(k),cos(k))*p.xy;
        p+=vec3(sin(w)*R+sin(zeit*.25+los.x*9.)*.9, .4+hub*27., -abs(cos(w))*R*.9+2.);
        vY=uv.y; vL=.85+.15*sin(zeit*7.+los.z*30.); vA=an*smoothstep(0.,.05,hub)*smoothstep(1.,.8,hub);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p*vec3(1.),1.); gl_Position.w=mix(1e6,gl_Position.w,step(.01,vA)); }`,
    fragmentShader: "varying float vY,vA,vL; void main(){ vec3 c=mix(vec3(1.,.83,.42),vec3(.86,.27,.05),smoothstep(0.,.95,vY)); gl_FragColor=vec4(c*vL*vA,vA); }",
    transparent: true,
  });
  const lampen = new THREE.InstancedMesh(lampG, lampM, lampZahl);
  for (let i = 0; i < lampZahl; i++) lampen.setMatrixAt(i, new THREE.Matrix4());
  const fx = wegX(FEUER_Z), fy = hoehe(fx, FEUER_Z);
  lampen.position.set(fx, fy, FEUER_Z);
  lampen.frustumCulled = false;
  szene.add(lampen);

  // Funkensäule über dem Feuer
  const funkM = stoff(
    `attribute float los; uniform float zeit, an, px; varying float vA; void main(){ float h=fract(zeit*(.22+los*.25)+position.x);
       float w=position.y*6.283+h*(5.+los*5.); float R=.15+h*(.5+position.z*1.6);
       vec3 p=vec3(cos(w)*R,.5+h*(6.+los*4.)*an,sin(w)*R); vec4 v=modelViewMatrix*vec4(p,1.);
       vA=an*(1.-h)*(.6+.4*sin(zeit*20.+los*60.)); gl_PointSize=(30.+los*34.)/max(1.,-v.z)*px; gl_Position=projectionMatrix*v; }`,
    "varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4((vec3(1.,.55,.15)*smoothstep(1.,.1,d)+vec3(1.,.8,.5)*smoothstep(.4,0.,d))*vA,1.); }",
    { an: { value: 0 } });
  const funken = punkte(klein ? 110 : 240, () => [r(), r(), r(), r()], funkM);
  funken.position.set(fx, fy, FEUER_Z);

  let flug = -1; // welcher Schwarm zuletzt aufgeflogen ist
  return ({ z, dt, dunkel, kamera }: Lage) => {
    strahlM.uniforms.staerke.value = 0.34 * (1 - stufe(dunkel, 0, 0.35)) * stufe(z, -60, -44);
    strahlen.forEach((n) => { n.visible = strahlM.uniforms.staerke.value > 0.01 && n.position.z < z + 1 && n.position.z > z - 36; });

    const dran = ruhig ? -1 : RABEN.findIndex((q) => z < q && z > q - 7);
    if (dran >= 0 && dran !== flug) {
      flug = dran;
      rabenZeit.value = 0;
      const zr = z - 17;
      raben.position.set(wegX(zr), hoehe(wegX(zr), zr) + 0.4, zr);
    }
    if (rabenZeit.value >= 0) {
      rabenZeit.value += dt;
      raben.visible = rabenZeit.value < 6.5;
      if (!raben.visible) rabenZeit.value = -1;
    }
    if (dran < 0 && rabenZeit.value < 0) flug = -1;

    const flocken = ruhig ? 0 : stufe(-z, 40, 56) * (1 - stufe(-z, 80, 90) * 0.85);
    schnee.visible = flocken > 0;
    schneeM.uniforms.menge.value = flocken;
    (schneeM.uniforms.ort.value as THREE.Vector3).copy(kamera.position);

    augen.visible = dunkel > 0.45;
    augenM.uniforms.an.value = stufe(dunkel, 0.45, 0.85);

    const bild = stufe(-z, 74, 91);
    hirsch.visible = sterne.visible = bild > 0;
    eckM.uniforms.an.value = bild;
    bildG.setDrawRange(0, Math.floor((linien.length / 6) * bild) * 2);
    bildM.opacity = 0.5 * bild;

    const fest = stufe(-z, 80, 92);
    lampen.visible = funken.visible = fest > 0;
    lampM.uniforms.an.value = fest;
    funkM.uniforms.an.value = stufe(-z, 86, 92.5);
  };
}
