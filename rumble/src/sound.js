// All sound is synthesized here: layered tones and filtered noise through a small room reverb.
export function createSound(Ctx = window.AudioContext || window.webkitAudioContext) {
  let ac, out, wet, noise, timer, beat = 0, nextAt = 0, boost = 1;
  const last = {};
  const rnd = (a, b) => a + Math.random() * (b - a);

  function setup(context) {
    ac = context || new Ctx();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0.8; out.connect(comp);
    const n = ac.sampleRate * 2; noise = ac.createBuffer(1, n, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 1.4, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
    const verb = ac.createConvolver(); verb.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.22; wet.connect(verb); verb.connect(out);
  }
  function env(at, attack, dur, vol, send = 1) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol * boost, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out); if (send) g.connect(wet);
    return g;
  }
  function tone(f, dur, vol, { type = 'sine', to = f, at = 0, attack = 0.005, send = 1 } = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(env(t, attack, dur, vol, send)); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(f, dur, vol, { q = 1, to = f, type = 'bandpass', at = 0, attack = 0.004, send = 1 } = {}) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), flt = ac.createBiquadFilter();
    s.buffer = noise; s.loop = true; flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f, t); flt.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(flt).connect(env(t, attack, dur, vol, send)); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const bell = (f, at, vol = 0.12) => [1, 2.76, 5.4].forEach((m, i) => tone(f * m, 0.9 / (i + 1), vol / (i * 2 + 1), { at }));

  const FX = {
    pick: () => { tone(880, 0.07, 0.12, { to: 1320 }); },
    no: () => { tone(160, 0.18, 0.18, { type: 'square', to: 110, send: 0 }); },
    spawn: () => { hiss(300, 0.35, 0.22, { to: 2400, q: 0.8, attack: 0.12 }); tone(130, 0.22, 0.45, { to: 55, at: 0.1 }); hiss(500, 0.12, 0.2, { at: 0.1, type: 'lowpass' }); },
    hit: () => { hiss(rnd(900, 1800), 0.07, 0.16, { q: 2.5 }); tone(rnd(150, 230), 0.09, 0.2, { to: 70, send: 0 }); },
    cannon: () => { tone(110, 0.28, 0.3, { to: 40 }); hiss(1400, 0.18, 0.18, { to: 200, type: 'lowpass' }); },
    slinger: () => { tone(rnd(380, 420), 0.16, 0.16, { type: 'triangle', to: 190 }); hiss(3500, 0.14, 0.08, { to: 1500, q: 3, at: 0.02 }); },
    drones: () => { for (let i = 0; i < 3; i++) hiss(rnd(450, 600), 0.07, 0.09, { at: i * 0.05, q: 5 }); tone(rnd(520, 580), 0.2, 0.07, { to: 430, attack: 0.05 }); },
    hydrant: () => { hiss(700, 0.3, 0.2, { to: 2600, q: 1.5, attack: 0.03 }); },
    splash: () => { hiss(2200, 0.45, 0.24, { to: 500, q: 0.7 }); for (let i = 0; i < 5; i++) tone(rnd(500, 1400), 0.06, 0.05, { at: rnd(0.05, 0.35), to: rnd(1500, 2200) }); },
    die: () => { tone(rnd(300, 360), 0.3, 0.14, { type: 'triangle', to: 90 }); hiss(800, 0.25, 0.14, { to: 200, type: 'lowpass' }); },
    zap: () => { for (let i = 0; i < 6; i++) hiss(rnd(2000, 6000), 0.05, 0.25, { at: i * 0.035, type: 'highpass' }); hiss(5000, 0.9, 0.4, { to: 80, type: 'lowpass', at: 0.05 }); tone(70, 0.9, 0.5, { to: 30, at: 0.08 }); },
    charge: () => { tone(120, 0.6, 0.22, { type: 'sawtooth', to: 1400, attack: 0.4 }); hiss(800, 0.6, 0.12, { to: 6000, attack: 0.5 }); },
    towerDown: () => { tone(90, 1.6, 0.7, { to: 25 }); hiss(2500, 1.8, 0.45, { to: 60, type: 'lowpass' }); for (let i = 0; i < 14; i++) hiss(rnd(300, 2500), 0.09, 0.2, { at: rnd(0.15, 1.3), q: 3 }); bell(196, 0.3, 0.16); },
    chest: () => { hiss(600, 0.4, 0.25, { to: 3000, attack: 0.2 }); [659, 831, 988, 1319, 1661].forEach((f, i) => bell(f, 0.3 + i * 0.09, 0.14)); },
    win: () => { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.14, 0.2)); },
    lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 0.18, { type: 'triangle', at: i * 0.2 })); },
  };
  // balance: narrow noise bands come out much quieter than plain tones
  const LOUD = { pick: 4, no: 4, hit: 4, cannon: 3, slinger: 5, drones: 5, hydrant: 6, splash: 3, die: 4, lose: 1.6 };
  const GAP = { hit: 0.07, slinger: 0.12, drones: 0.25, cannon: 0.18, die: 0.08 };

  // background: rain, far thunder of the city, and an original two-bar-per-chord groove
  const CHORDS = [[110, 220, 262, 330], [87.3, 175, 220, 262], [130.8, 196, 262, 330], [98, 196, 247, 294]];
  function schedule() {
    while (nextAt < ac.currentTime + 0.4) {
      const at = Math.max(0, nextAt - ac.currentTime), chord = CHORDS[Math.floor(beat / 8) % 4];
      if (beat % 8 === 0) chord.slice(1).forEach(f => tone(f, 3.9, 0.022, { type: 'triangle', at, attack: 0.8 }));
      if (beat % 2 === 0) { tone(120, 0.16, 0.16, { to: 45, at, send: 0 }); tone(chord[0], 0.35, 0.09, { at: at + 0.24, send: 0 }); }
      hiss(7000, 0.05, beat % 2 ? 0.035 : 0.018, { at, type: 'highpass', send: 0 });
      if (beat % 16 === 12) bell(chord[2] * 2, at, 0.035);
      nextAt += 0.24; beat++;
    }
  }
  function ambience() {
    for (const [f, type, vol] of [[2600, 'highpass', 0.022], [420, 'lowpass', 0.05]]) {
      const s = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; s.loop = true; flt.type = type; flt.frequency.value = f; g.gain.value = vol;
      s.connect(flt).connect(g).connect(out); s.start();
    }
  }
  return {
    start(context) { if (ac) return; setup(context); ac.resume?.(); ambience(); nextAt = ac.currentTime + 0.1; timer = setInterval(schedule, 100); },
    play(name) {
      if (!ac || !FX[name]) return;
      const now = ac.currentTime;
      if (now - (last[name] ?? -9) < (GAP[name] || 0)) return;
      last[name] = now; boost = LOUD[name] || 1; FX[name](); boost = 1;
    },
    mute(on) { if (ac) out.gain.value = on ? 0 : 0.8; },
    names: Object.keys(FX), setup,
  };
}
