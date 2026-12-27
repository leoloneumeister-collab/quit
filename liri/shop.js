// Collection, free chests, daily gift, mini game and bundle preview.
// Everything is stored in the visitor's browser. No money moves; a real shop needs a server.
import config from './config.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const euro = (coins) => '€' + (coins / config.coinsPerEuro).toFixed(2);
const today = () => new Date().toLocaleDateString('sv');

const KEY = 'liri-save';
let save = { hearts: 0, chests: 1, owned: [], days: [], gameDay: '', earned: 0, rounds: 0, gameChest: false, milestones: [] };
// Re-read before every change, so a second open tab cannot undo spending or limits
const load = () => { try { Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch {} };
load();
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

// Asks the server for a signed Verotel payment page
async function buy(item) {
  let data = {};
  try {
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item }) });
    data = await r.json();
  } catch {}
  if (data.url) location.href = data.url;
  else toast(data.error || 'Shop opens soon. Nothing was charged.');
}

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
        load();
        if (save.owned.includes(c.id)) return render();
        if (save.hearts < c.hearts) return toast(`You need ${c.hearts - save.hearts} more hearts. Play or open a chest.`);
        save.hearts -= c.hearts; save.owned.push(c.id); store(); render(); toast(`${c.title} is yours`);
      } }),
      el('button', { className: 'btn', textContent: `Buy ${euro(c.price)}`, onclick: () => buy(c.id) }),
    );
    tilt(card);
    return card;
  }));
}

// Loaded ahead of time so the first tap can start sound right away
let show3d, revealing = false;
import('./chest.js').then((m) => (show3d = m.show)).catch((e) => console.warn('chest animation off:', e));

function reveal(card, options, fallback) {
  if (!show3d) return toast(fallback);
  revealing = true;
  try { show3d(card, { ...options, onClose: () => (revealing = false) }); }
  catch (e) { console.warn(e); revealing = false; document.querySelector('#reveal')?.setAttribute('hidden', ''); document.body.style.overflow = ''; toast(fallback); }
}

// Add ?preview to the address to watch each animation without winning anything
if (new URLSearchParams(location.search).has('preview')) {
  $('#previews').hidden = false;
  $('#previews').append(...['Sweet', 'Rare', 'Legendary'].map((r) => el('button', { className: 'btn', textContent: `Watch ${r}`,
    onclick: () => reveal(config.cards.find((c) => c.rarity === r), { preview: true }, 'Animation not available on this device') })));
}

// Chests are only ever free. Odds are printed on the page.
function openChest() {
  load();
  if (!save.chests || revealing) return;
  save.chests--;
  const total = config.cards.reduce((n, c) => n + config.odds[c.rarity], 0);
  let roll = Math.random() * total;
  const c = config.cards.find((card) => (roll -= config.odds[card.rarity]) < 0) || config.cards[0];
  const dupe = save.owned.includes(c.id);
  if (dupe) save.hearts += 50; else save.owned.push(c.id);
  store(); render();
  reveal(c, { dupe }, dupe ? `${c.title} again, so you get ♥ 50` : `New card: ${c.title} (${c.rarity})`);
}

function claimDaily() {
  load();
  if (save.days.includes(today())) return;
  save.days.push(today());
  save.hearts += config.dailyHearts;
  for (const m of config.visitMilestones) {
    if (save.days.length >= m && !save.milestones.includes(m)) { save.milestones.push(m); save.chests++; }
  }
  store(); render();
}

// Game: catch pink hearts, dodge broken hearts and bombs
const DROPS = [
  { icon: '♥', points: 1, chance: 0.55, kind: 'good', label: 'Heart, plus 1' },
  { icon: '💔', points: -3, chance: 0.28, kind: 'bad', label: 'Broken heart, minus 3' },
  { icon: '💣', points: -6, chance: 0.17, kind: 'bad', label: 'Bomb, minus 6' },
];
const G = config.game;
let playing = false;

function newDay() {
  if (save.gameDay !== today()) Object.assign(save, { gameDay: today(), earned: 0, rounds: 0, gameChest: false });
}

function play() {
  if (playing) return;
  playing = true;
  load(); newDay();
  // The round counts when it starts, so reloading mid-game does not give a free retry
  const paid = save.rounds < G.paidRounds && save.earned < G.dailyCap;
  save.rounds++; store();

  const area = $('#arena');
  area.replaceChildren();
  let score = 0, left = G.seconds;
  const hud = el('div', { className: 'hud' });
  const show = () => (hud.textContent = `♥ ${score} · ${left}s${paid ? '' : ' · practice'}`);
  area.append(hud); show();
  const spawn = setInterval(() => {
    let roll = Math.random();
    const d = DROPS.find((x) => (roll -= x.chance) < 0) || DROPS[0];
    const h = el('button', { className: `drop ${d.kind}`, textContent: d.icon, ariaLabel: d.label });
    h.style.left = `${Math.random() * 82}%`;
    h.style.animationDuration = `${1 + Math.random() * 0.7}s`;
    h.addEventListener('pointerdown', () => {
      score = Math.max(0, score + d.points); show(); h.remove();
      if (d.points < 0) { area.classList.remove('hit'); void area.offsetWidth; area.classList.add('hit'); }
    });
    h.addEventListener('animationend', () => h.remove());
    area.append(h);
  }, 280);
  const clock = setInterval(() => {
    left--; show();
    if (left > 0) return;
    clearInterval(clock); clearInterval(spawn);
    playing = false;
    load(); newDay();
    const won = paid ? Math.max(0, Math.min(score, G.maxPerRound, G.dailyCap - save.earned)) : 0;
    const chest = paid && score >= G.chestScore && !save.gameChest;
    save.hearts += won; save.earned += won;
    if (chest) { save.chests++; save.gameChest = true; }
    store(); render();
    const note = !paid ? 'Practice round, no hearts.' : `+${won} hearts${chest ? ' and a chest' : ''}.`;
    area.replaceChildren(el('div', { className: 'result' },
      el('p', { textContent: `Score ${score}. ${note}` }),
      el('p', { textContent: `Today: ${save.earned} of ${G.dailyCap} game hearts, ${save.earned < G.dailyCap ? Math.max(0, G.paidRounds - save.rounds) : 0} paid rounds left.` }),
      el('button', { className: 'btn solid', textContent: 'Play again', onclick: play }),
    ));
  }, 1000);
}

$('#rules').textContent = `${G.seconds} seconds. ♥ is +1, 💔 is -3, 💣 is -6. Up to ${G.maxPerRound} hearts a round and ${G.dailyCap} a day, ${G.paidRounds} paid rounds daily. Score ${G.chestScore} for the daily chest.`;

$('#bundles').replaceChildren(...config.bundles.map((b) => {
  const full = b.items.reduce((n, [, price]) => n + price, 0);
  const price = Math.round(full * (1 - b.discount));
  return el('div', { className: 'bundle' },
    el('small', { textContent: `Save ${Math.round(b.discount * 100)}%` }),
    el('h3', { textContent: b.title }),
    el('ul', {}, ...b.items.map(([name, p]) => el('li', { textContent: `${name} · ${euro(p)}` }))),
    el('p', {}, el('s', { textContent: euro(full) }), el('strong', { textContent: ` ${euro(price)}` })),
    el('p', { textContent: `${price} Liri Dollars` }),
    el('button', { className: 'btn solid', textContent: `Buy ${euro(price)}`, onclick: () => buy(b.id) }),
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
