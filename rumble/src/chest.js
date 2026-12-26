// Opening a chest: tap three times, it bursts in one of several ways, then the cards flip out one by one.
import { CARDS } from './sim.js';
import { CHESTS, rarity } from './meta.js';

const STYLE = {
  wood:   { lid: '#a9713f', body: '#8a5a3b', band: '#4d5165', glow: '#ffc474', bits: ['#c9935c', '#8a5a3b', '#ffd9a0'] },
  silver: { lid: '#d7def0', body: '#9aa6c4', band: '#2456b8', glow: '#7fd4ff', bits: ['#7fd4ff', '#ffffff', '#3f8fd8'] },
  gold:   { lid: '#ffd75a', body: '#e0a01e', band: '#c22d28', glow: '#fff2b0', bits: ['#ffc93c', '#ff3b2f', '#c44dff', '#ffffff'] },
};
const BURSTS = ['fountain', 'fireworks', 'vortex', 'storm'];
const rnd = (a, b) => a + Math.random() * (b - a);
let lastBurst = '';

export function openShow(el, loot, { title, icon, sound, onDone }) {
  const s = STYLE[loot.type];
  const options = BURSTS.filter(b => b !== lastBurst), burst = (lastBurst = options[Math.floor(Math.random() * options.length)]);
  el.hidden = false;
  el.innerHTML = `<div class="show ${loot.type} ${burst}" style="--glow:${s.glow};--lid:${s.lid};--body:${s.body};--band:${s.band}">
    <h2>${title}</h2><div class="stage3"><div class="rays"></div>
    <div class="box"><div class="lid"><i></i></div><div class="base"><i></i><b>${loot.type === 'gold' ? '🐻' : loot.type === 'silver' ? '🌊' : '🧱'}</b></div></div>
    <div class="bits"></div></div><p class="hint">Tap the chest (3)</p><div class="haul"></div></div>`;
  const root = el.firstChild, box = root.querySelector('.box'), bits = root.querySelector('.bits'), hint = root.querySelector('.hint'), haul = root.querySelector('.haul');
  let taps = 0, open = false, timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));

  function spray(n, power) {
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'), a = rnd(0, Math.PI * 2);
      let x = Math.cos(a) * rnd(40, power), y = Math.sin(a) * rnd(40, power);
      if (burst === 'fountain') { x = rnd(-power, power) * 0.7; y = -rnd(power * 0.5, power * 1.3); }
      if (burst === 'storm') { x = rnd(-power, power); y = rnd(-power * 0.4, power * 0.4); }
      p.className = burst;
      p.style.cssText = `--x:${x}px;--y:${y}px;--r:${rnd(-540, 540)}deg;background:${s.bits[i % s.bits.length]};animation-delay:${burst === 'fireworks' ? (i % 3) * 0.22 : rnd(0, 0.15)}s;${burst === 'fireworks' ? `left:${[30, 70, 50][i % 3]}%;top:${[35, 30, 15][i % 3]}%;` : ''}`;
      bits.append(p); setTimeout(() => p.remove(), 2000);
    }
  }

  function reveal() {
    open = true; root.classList.add('open'); hint.textContent = '';
    sound.play('chest'); spray(loot.type === 'gold' ? 90 : loot.type === 'silver' ? 60 : 40, 210);
    const items = [`<div class="prize coin"><b>🪙</b><span data-count="${loot.coins}">0</span></div>`,
      ...(loot.gems ? [`<div class="prize coin"><b>💎</b><span data-count="${loot.gems}">0</span></div>`] : []),
      ...loot.cards.map(c => `<div class="prize tile ${rarity(c.id)}"><b>${icon(c.id)}</b><span>${CARDS[c.id].name}</span><small>${c.isNew ? '<em>NEW!</em> ' : ''}×${c.n}</small></div>`)];
    items.forEach((html, i) => later(500 + i * 450, () => {
      haul.insertAdjacentHTML('beforeend', html);
      const node = haul.lastChild, num = node.querySelector('[data-count]');
      sound.play(node.classList.contains('epic') ? 'win' : 'pick');
      if (node.classList.contains('epic') || node.querySelector('em')) spray(24, 150);
      if (num) { const to = Number(num.dataset.count); let k = 0; const t = setInterval(() => { num.textContent = Math.round(to * ++k / 16); if (k >= 16) clearInterval(t); }, 30); }
    }));
    later(700 + items.length * 450, () => { root.insertAdjacentHTML('beforeend', '<button class="big wide" id="collect">Collect</button>'); });
  }

  root.addEventListener('click', e => {
    e.stopPropagation();
    if (e.target.closest('#collect')) { timers.forEach(clearTimeout); return onDone(); }
    if (open || !e.target.closest('.stage3')) return;
    taps++; sound.play('hit'); spray(8 * taps, 90);
    box.classList.remove('shake1', 'shake2'); void box.offsetWidth; box.classList.add(`shake${Math.min(taps, 2)}`);
    root.style.setProperty('--charge', taps / 3);
    if (taps >= 3) reveal(); else hint.textContent = `Tap the chest (${3 - taps})`;
  });
}
export const chestName = type => `${CHESTS[type].icon} ${CHESTS[type].name}`;
