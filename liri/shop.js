// Collection, free chests, daily gift, mini game and bundle preview.
// Everything is stored in the visitor's browser. No money moves; a real shop needs a server.
import config from './config.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const euro = (coins) => '€' + (coins / config.coinsPerEuro).toFixed(2);
const today = () => new Date().toLocaleDateString('sv');

const KEY = 'liri-save';
let save = { hearts: 0, chests: 1, owned: [], days: [], gameDay: '', earned: 0, milestones: [] };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

function tilt(card) {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--rx', `${(0.5 - y) * 18}deg`);
    card.style.setProperty('--ry', `${(x - 0.5) * 18}deg`);
    card.style.setProperty('--x', `${x * 100}%`);
    card.style.setProperty('--y', `${y * 100}%`);
  });
  card.addEventListener('pointerleave', () => ['--rx', '--ry', '--x', '--y'].forEach((p) => card.style.removeProperty(p)));
}

function render() {
  $('#hearts').textContent = save.hearts;
  $('#chestcount').textContent = save.chests;
  $('#openchest').disabled = !save.chests;
  $('#progress').textContent = `${save.owned.length} of ${config.cards.length} collected`;
  const gifted = save.days.includes(today());
  $('#daily').disabled = gifted;
  $('#daily').textContent = gifted ? 'Gift collected, see you tomorrow' : `Collect today's gift (+${config.dailyHearts})`;
  $('#visits').textContent = `Days visited: ${save.days.length}. Bonus chest at ${config.visitMilestones.join(', ')} days. Missing a day costs nothing.`;

  $('#cards').replaceChildren(...config.cards.map((c) => {
    const own = save.owned.includes(c.id);
    const card = el('div', { className: `card ${own ? 'owned' : 'locked-card'}` });
    card.style.background = `linear-gradient(160deg, ${c.colors[0]}, ${c.colors[1]})`;
    if (own && c.photo) card.append(el('img', { src: c.photo, alt: c.title }));
    card.append(el('span', { className: 'emoji', textContent: c.emoji }), el('small', { textContent: c.rarity }), el('b', { textContent: c.title }));
    if (own) card.append(el('span', { textContent: 'In your collection' }));
    else card.append(
      el('button', { className: 'btn', textContent: `Unlock ♥ ${c.hearts}`, onclick: () => {
        if (save.hearts < c.hearts) return toast(`You need ${c.hearts - save.hearts} more hearts. Play or open a chest.`);
        save.hearts -= c.hearts; save.owned.push(c.id); store(); render(); toast(`${c.title} is yours`);
      } }),
      el('button', { className: 'btn', textContent: `Buy ${euro(c.price)}`, onclick: () => toast('Shop opens soon. Nothing was charged.') }),
    );
    tilt(card);
    return card;
  }));
}

// Chests are only ever free. Odds are printed on the page.
function openChest() {
  if (!save.chests) return;
  save.chests--;
  const total = config.cards.reduce((n, c) => n + config.odds[c.rarity], 0);
  let roll = Math.random() * total;
  const c = config.cards.find((card) => (roll -= config.odds[card.rarity]) < 0) || config.cards[0];
  const dupe = save.owned.includes(c.id);
  if (dupe) save.hearts += 50; else save.owned.push(c.id);
  store(); render();
  const box = $('#chest');
  box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
  toast(dupe ? `${c.title} again, so you get ♥ 50` : `New card: ${c.title} (${c.rarity})`);
}

function claimDaily() {
  if (save.days.includes(today())) return;
  save.days.push(today());
  save.hearts += config.dailyHearts;
  for (const m of config.visitMilestones) {
    if (save.days.length >= m && !save.milestones.includes(m)) { save.milestones.push(m); save.chests++; }
  }
  store(); render();
}

// Game: tap the falling hearts for 20 seconds
let playing = false;
function play() {
  if (playing) return;
  playing = true;
  const area = $('#arena');
  area.replaceChildren();
  let score = 0, left = 20;
  const hud = el('div', { className: 'hud' });
  const show = () => (hud.textContent = `♥ ${score} · ${left}s`);
  area.append(hud); show();
  const spawn = setInterval(() => {
    const h = el('button', { className: 'drop', textContent: '♥', ariaLabel: 'Catch heart' });
    h.style.left = `${Math.random() * 85}%`;
    h.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    h.addEventListener('pointerdown', () => { score++; show(); h.remove(); });
    h.addEventListener('animationend', () => h.remove());
    area.append(h);
  }, 420);
  const clock = setInterval(() => {
    left--; show();
    if (left > 0) return;
    clearInterval(clock); clearInterval(spawn);
    playing = false;
    if (save.gameDay !== today()) { save.gameDay = today(); save.earned = 0; }
    const won = Math.min(score * 5, config.gameDailyCap - save.earned);
    save.hearts += won; save.earned += won;
    const chest = score >= 15 && won > 0;
    if (chest) save.chests++;
    store(); render();
    area.replaceChildren(el('div', { className: 'result' },
      el('p', { textContent: `You caught ${score}. +${won} hearts${chest ? ' and a chest' : ''}.` }),
      el('button', { className: 'btn solid', textContent: 'Play again', onclick: play }),
    ));
  }, 1000);
}

$('#bundles').replaceChildren(...config.bundles.map((b) => {
  const full = b.items.reduce((n, [, price]) => n + price, 0);
  const price = Math.round(full * (1 - b.discount));
  return el('div', { className: 'bundle' },
    el('small', { textContent: `Save ${Math.round(b.discount * 100)}%` }),
    el('h3', { textContent: b.title }),
    el('ul', {}, ...b.items.map(([name, p]) => el('li', { textContent: `${name} · ${euro(p)}` }))),
    el('p', {}, el('s', { textContent: euro(full) }), el('strong', { textContent: ` ${euro(price)}` })),
    el('p', { textContent: `${price} Liri Dollars` }),
    el('button', { className: 'btn solid', textContent: 'Coming soon', onclick: () => toast('Shop opens soon. Nothing was charged.') }),
  );
}));

$('#odds').textContent = 'Chest odds per card: ' + (() => {
  const total = config.cards.reduce((n, c) => n + config.odds[c.rarity], 0);
  return config.cards.map((c) => `${c.title} ${((config.odds[c.rarity] / total) * 100).toFixed(0)}%`).join(', ');
})() + '. A card you already have gives ♥ 50.';
$('#openchest').onclick = openChest;
$('#daily').onclick = claimDaily;
$('#play').onclick = play;
render();
