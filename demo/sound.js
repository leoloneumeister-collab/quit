// All sounds are synthesized, so there are no audio files to license or load.
let ctx, out;
export let muted = false;
try { muted = localStorage.getItem('demo-muted') === '1'; } catch {}

export function unlock() { // must run inside a tap or click
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(ctx.destination);
  }
  ctx.resume();
}
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('demo-muted', m ? '1' : '0'); } catch {}
  if (out) out.gain.value = m ? 0 : 0.5;
}

const live = new Set();
function env(node, at, dur, vol) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  node.connect(g).connect(out);
}
function run(source, at, dur) {
  source.start(at); source.stop(at + dur + 0.05);
  live.add(source); source.onended = () => live.delete(source);
}
export function tone(freq, delay, dur, { type = 'sine', vol = 0.3, to } = {}) {
  if (!ctx) return;
  const at = ctx.currentTime + delay, o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  env(o, at, dur, vol);
  run(o, at, dur);
}
export function noise(delay, dur, { from = 400, to = 4000, vol = 0.3 } = {}) {
  if (!ctx) return;
  const at = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  src.buffer = buf;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  src.connect(f);
  env(f, at, dur, vol);
  run(src, at, dur);
}
export function hush() { live.forEach((n) => { try { n.stop(); } catch {} }); live.clear(); }
