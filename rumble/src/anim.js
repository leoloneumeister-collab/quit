// How characters move and look: limb shader, outline, and the body pose for each fighting style.
import * as THREE from 'three';
import { ROSTER } from './roster.js';

const BASE = { pips: 'melee', brolly: 'beast', slinger: 'ranged', taxi: 'charge', drones: 'fly', golem: 'slam', hydrant: 'throw' };
export function styleOf(type) {
  if (BASE[type]) return BASE[type];
  const { role, look } = ROSTER[type];
  if (role === 'flyer' || role === 'flock') return 'fly';
  if (look.rig === 'vehicle' || role === 'runner') return 'charge';
  if (role === 'giant') return 'slam';
  if (look.rig === 'beast') return 'beast';
  return role === 'ranged' ? 'ranged' : role === 'splash' ? 'throw' : 'melee';
}

// limbs move in the vertex shader: each vertex knows its joint and which kind of limb it belongs to
const LIMB = `attribute vec4 aAnim; uniform float uPhase, uWalk, uAtk;
  mat2 turn(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  float swing(){ float k = aAnim.w, s = sin(uPhase);
    if (k < 0.5) return 0.0; if (k < 1.5) return s*0.8*uWalk; if (k < 2.5) return -s*0.8*uWalk;
    if (k < 3.5) return -s*0.65*uWalk - uAtk*0.9; if (k < 4.5) return s*0.65*uWalk - uAtk*2.1;
    if (k < 5.5) return uPhase*1.3; if (k < 6.5) return sin(uPhase)*0.75; if (k < 7.5) return -sin(uPhase)*0.75;
    return uPhase*3.0; }\n`;
const AXIS_Z = '(aAnim.w > 8.5 || (aAnim.w > 5.5 && aAnim.w < 7.5))';
function bend(sh) {
  sh.vertexShader = LIMB + sh.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      { float a = swing(); if ${AXIS_Z} objectNormal.xy = turn(a)*objectNormal.xy; else if (aAnim.w > 0.5) objectNormal.yz = turn(a)*objectNormal.yz; }`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      { float a = swing(); if ${AXIS_Z} transformed.xy = turn(a)*(transformed.xy - aAnim.xy) + aAnim.xy; else if (aAnim.w > 0.5) transformed.yz = turn(a)*(transformed.yz - aAnim.yz) + aAnim.yz; }`);
}
export const animUniforms = phase => ({ uPhase: { value: phase }, uWalk: { value: 0 }, uAtk: { value: 0 } });

export function rigged(material, anim, lift) {
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, anim, { uLift: lift });
    bend(sh);
    sh.fragmentShader = 'uniform float uLift;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * uLift + uLift * 1.4 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * (vColor.rgb + 0.15);');
  };
  material.customProgramCacheKey = () => 'rigged';
  return material;
}
// a dark shell behind the figure, so it reads against the wet street
export function outline(geometry, anim, width = 0.028) {
  const m = new THREE.MeshBasicMaterial({ color: 0x0b0a14, side: THREE.BackSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, anim);
    sh.vertexShader = LIMB + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed += normal * ${width.toFixed(3)};
      { float a = swing(); if ${AXIS_Z} transformed.xy = turn(a)*(transformed.xy - aAnim.xy) + aAnim.xy; else if (aAnim.w > 0.5) transformed.yz = turn(a)*(transformed.yz - aAnim.yz) + aAnim.yz; }`);
  };
  m.customProgramCacheKey = () => 'outline' + width;
  return new THREE.Mesh(geometry, m);
}

// 0..1 ease helpers
const bump = x => (x > 0 && x < 1 ? Math.sin(x * Math.PI) : 0);
// Pose one figure. s: { style, moving, speed, since (seconds since last attack), id }. Returns body offsets.
export function pose(anim, s, t, dt) {
  const p = { y: 0, forward: 0, pitch: 0, roll: 0, yaw: 0, sx: 1, sy: 1 };
  const fly = s.style === 'fly', k = s.since / 0.42;          // one attack lasts 0.42 s
  const wind = bump(k / 0.35), hit = bump((k - 0.3) / 0.7);   // pull back, then strike
  anim.uPhase.value += dt * (fly ? 17 : s.moving ? 4.5 + s.speed * 2.6 : 0);
  anim.uWalk.value += ((s.moving ? 1 : 0) - anim.uWalk.value) * Math.min(1, dt * 14);
  anim.uAtk.value = hit - wind * 0.45;
  const step = Math.sin(anim.uPhase.value);
  if (s.moving && !fly) {
    p.y = Math.abs(Math.cos(anim.uPhase.value)) * (s.style === 'slam' ? 0.07 : s.style === 'charge' ? 0.03 : 0.13);
    p.roll = step * (s.style === 'slam' ? 0.11 : s.style === 'beast' ? 0.05 : 0.08);
    p.pitch = s.style === 'charge' || s.style === 'beast' ? 0.1 : 0.05;
    p.sy = 1 + Math.abs(step) * 0.04;
  } else if (!fly) { p.sy = 1 + Math.sin(t * 3 + s.id) * 0.03; p.yaw = Math.sin(t * 1.1 + s.id * 2) * 0.12 * (s.since > 1.5 ? 1 : 0); }
  if (s.style === 'melee') { p.pitch += hit * 0.35 - wind * 0.2; p.forward = hit * 0.3; p.yaw += wind * 0.5 - hit * 0.3; }
  else if (s.style === 'slam') { p.y += wind * 0.55; p.pitch += hit * 0.45 - wind * 0.25; p.sy *= 1 - hit * 0.14; p.sx *= 1 + hit * 0.12; }
  else if (s.style === 'beast') { p.pitch += hit * 0.3 - wind * 0.55; p.y += hit * 0.25; p.forward = hit * 0.55 - wind * 0.15; }
  else if (s.style === 'ranged') { p.pitch += -hit * 0.22 + wind * 0.1; p.forward = -hit * 0.18; }
  else if (s.style === 'throw') { p.pitch += hit * 0.4 - wind * 0.45; p.yaw += wind * 0.8 - hit * 0.4; p.y += wind * 0.15; }
  else if (s.style === 'charge') { p.forward = hit * 0.6 - wind * 0.3; p.pitch += -wind * 0.18 + hit * 0.14; p.sx *= 1 + hit * 0.06; }
  else if (fly) { p.y = Math.sin(t * 4 + s.id) * 0.18 - hit * 0.5; p.pitch = 0.12 + hit * 0.55 - wind * 0.3; p.forward = hit * 0.35; p.roll = Math.sin(t * 2.3 + s.id) * 0.16; }
  return p;
}
