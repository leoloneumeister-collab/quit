import { createGame, step, play, canDeploy, autoPlay, CARDS, MATCH, OVERTIME, HALF_W, HALF_L } from './sim.js';
import { createRenderer, LEVEL_NAMES } from './render.js';
import { createMenu, icon, tip } from './menu.js';
import { CHESTS } from './meta.js';
import { TEAM } from './models.js';
import { createSound } from './sound.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = $('gl'), hud = $('hud'), h2d = hud.getContext('2d');
const q = new URLSearchParams(location.search);
const shot = q.get('shot');
const R = createRenderer(canvas);
const DT = 1 / 60;
// ?shot=S&deck=a,b,...&zap=1 are for repeatable test stills
const testDeck = q.get('deck')?.split(',');   // &pick=N shows the placement zones for card N
let game = createGame(Number(q.get('seed')) || (shot ? 5 : Date.now() % 100000), testDeck ? { decks: [testDeck, testDeck] } : undefined);
let level = q.has('level') ? Number(q.get('level')) : 9;
let duel = null, view = null;    // duel: a live match against a friend
let selected = -1, ghost = null, running = !!shot, frameNo = 0, acc = 0, last = 0, fps = 0, fpsN = 0, fpsT = 0, muted = false;

let W = 0, H = 0;
function resize() {
  const r = stage.getBoundingClientRect(); W = r.width; H = r.height;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  R.resize(W, H, ratio);
  hud.width = W * ratio; hud.height = H * ratio; h2d.setTransform(ratio, 0, 0, ratio, 0, 0);
}
new ResizeObserver(resize).observe(stage); resize();

function setLevel(n) { level = n; R.setLevel(n); $('level').textContent = `LEVEL ${n}`; $('levelName').textContent = LEVEL_NAMES[n]; }
setLevel(level);
if (q.has('fix')) R.setFixes(Number(q.get('fix')));
if (q.has('noblur')) R.setShutter(0);
$('level').onclick = () => setLevel((level + 1) % 10);

const sound = createSound();
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? 'Sound off' : 'Sound on'; sound.mute(muted); };

/* ---------- cards ---------- */
const cardEls = [...document.querySelectorAll('.card')];
let shown = '';
function drawCards() {
  const p = game.players[duel?.team || 0];
  const sig = p.hand.join() + p.queue[0] + selected;
  if (sig !== shown) {
    shown = sig;
    cardEls.forEach((el, i) => { const c = CARDS[p.hand[i]]; el.innerHTML = `<b>${icon(p.hand[i])}</b><span>${c.name}</span><i>${c.cost}</i><u></u>`; el.classList.toggle('on', i === selected); });
    $('next').innerHTML = icon(p.queue[0]);
    $('tip').hidden = selected < 0;
    if (selected >= 0) $('tip').textContent = `${CARDS[p.hand[selected]].name}: ${tip(p.hand[selected])}`;
  }
  cardEls.forEach((el, i) => { const need = CARDS[p.hand[i]].cost; el.classList.toggle('poor', p.energy < need); const u = el.querySelector('u'); if (u) u.style.height = `${Math.max(0, 1 - p.energy / need) * 100}%`; });
  $('fill').style.width = `${p.energy * 10}%`; $('volts').textContent = Math.floor(p.energy);
  $('energy').classList.toggle('full', p.energy >= 10);
}

/* ---------- input: tap a card then the street, or drag a card onto it ---------- */
const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function aim(e) {
  const [x, y] = local(e);
  ghost = selected >= 0 && y >= 0 && y <= H ? R.pick(x, y, W, H) : null;
}
function drop() {
  if (ghost && selected >= 0) {
    if (duel) {
      const me = duel.team, key = game.players[me].hand[selected], s = me ? -1 : 1;
      if (!duel.countdown && game.players[me].energy >= CARDS[key].cost && canDeploy(game, me, key, s * ghost.x, s * ghost.z)) { duel.play(selected, ghost.x, ghost.z); selected = -1; }
      else sound.play('no');
    } else if (play(game, 0, selected, ghost.x, ghost.z)) selected = -1; else sound.play('no');
  }
  ghost = null;
}
let dragging = false;
cardEls.forEach((el, i) => el.addEventListener('pointerdown', e => { e.preventDefault(); selected = i; sound.play('pick'); dragging = true; el.releasePointerCapture?.(e.pointerId); }));
addEventListener('pointermove', e => { if (dragging) aim(e); });
addEventListener('pointerup', e => { if (!dragging) return; dragging = false; aim(e); if (ghost) drop(); });
addEventListener('pointercancel', () => { dragging = false; ghost = null; });
hud.addEventListener('pointerdown', e => { if (selected >= 0) { aim(e); drop(); } });

/* ---------- placement zones: built from the same rule that accepts a drop ---------- */
let zones = null, zoneSig = '';
function placement(me, key) {
  const side = me ? -1 : 1, sig = [me, !!CARDS[key].spell, W, H, game.units.filter(u => u.tower).length].join();
  const moving = Math.floor(performance.now() / 250);             // the camera drifts, so redraw the outline now and then
  if (sig + moving === zoneSig) return zones;
  zoneSig = sig + moving;
  const STEP = 0.5, nx = Math.round(HALF_W * 2 / STEP), nz = Math.round(HALF_L * 2 / STEP);
  const at = (i, j) => [-HALF_W + i * STEP, -HALF_L + j * STEP];  // as seen on screen
  const ok = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= nz) return false; const [x, z] = at(i, j); return canDeploy(game, me, key, side * (x + STEP / 2), side * (z + STEP / 2)); };
  const grid = Array.from({ length: nx }, (_, i) => Array.from({ length: nz }, (_, j) => ok(i, j)));
  const yes = new Path2D(), no = new Path2D(), edge = new Path2D();
  const P = (x, z) => R.project(x, 0.12, z, W, H);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const [x, z] = at(i, j), c = [P(x, z), P(x + STEP, z), P(x + STEP, z + STEP), P(x, z + STEP)], path = grid[i][j] ? yes : no;
    path.moveTo(...c[0]); c.slice(1).forEach(p => path.lineTo(...p)); path.closePath();
    if (!grid[i][j]) continue;
    [[0, -1, 0, 1], [1, 0, 1, 2], [0, 1, 2, 3], [-1, 0, 3, 0]].forEach(([di, dj, a, b]) => { if (!grid[i + di]?.[j + dj]) { edge.moveTo(...c[a]); edge.lineTo(...c[b]); } });
  }
  return (zones = { yes, no, edge });
}
function drawPlacement() {
  if (selected < 0 || game.over) return;
  const me = duel?.team || 0, key = game.players[me].hand[selected], z = placement(me, key);
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);
  h2d.fillStyle = 'rgba(190,20,30,.30)'; h2d.fill(z.no);
  h2d.fillStyle = `rgba(90,255,160,${0.14 + pulse * 0.08})`; h2d.fill(z.yes);
  h2d.strokeStyle = '#7dffb0'; h2d.lineWidth = 2.5; h2d.stroke(z.edge);
}

/* ---------- overlay: health bars, timer, drop preview (never post-processed) ---------- */
function drawHud() {
  h2d.clearRect(0, 0, W, H);
  drawPlacement();
  if (ghost && selected >= 0) {
    const me = duel?.team || 0, side = me ? -1 : 1;
    const key = game.players[me].hand[selected], c = CARDS[key], ok = canDeploy(game, me, key, side * ghost.x, side * ghost.z);
    const rad = c.spell ? c.area : 1;
    h2d.beginPath();
    for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, [x, y] = R.project(ghost.x + Math.cos(a) * rad, 0.1, ghost.z + Math.sin(a) * rad, W, H); i ? h2d.lineTo(x, y) : h2d.moveTo(x, y); }
    h2d.fillStyle = ok ? 'rgba(255,255,255,.22)' : 'rgba(255,60,60,.25)'; h2d.fill(); h2d.strokeStyle = ok ? '#fff' : '#ff5050'; h2d.lineWidth = 2; h2d.stroke();
  }
  const seen = view || game;
  for (const u of seen.units) {
    if (!u.tower && u.hp >= u.max) continue;
    const [x, y] = R.project(u.x, u.tower ? (u.king ? 6 : 6.2) : u.flying ? 3.4 : u.type === 'golem' || u.type === 'brolly' ? 4 : 2.6, u.z, W, H);
    const w = u.tower ? (u.king ? 62 : 48) : 24;
    h2d.fillStyle = 'rgba(8,10,18,.75)'; h2d.fillRect(x - w / 2 - 1, y - 1, w + 2, u.tower ? 9 : 6);
    h2d.fillStyle = TEAM[u.team].main; h2d.fillRect(x - w / 2, y, w * Math.max(0, u.hp / u.max), u.tower ? 7 : 4);
    if (u.tower) { h2d.fillStyle = '#fff'; h2d.font = '700 10px system-ui'; h2d.textAlign = 'center'; h2d.fillText(Math.ceil(u.hp), x, y - 4); }
  }
  const left = game.t < MATCH ? MATCH - game.t : MATCH + OVERTIME - game.t;
  const text = `${Math.floor(Math.max(0, left) / 60)}:${String(Math.floor(Math.max(0, left) % 60)).padStart(2, '0')}`;
  $('time').textContent = (game.t >= MATCH ? 'OVERTIME ' : '') + text;
  $('you').textContent = seen.crowns[0]; $('rival').textContent = seen.crowns[1];
  $('double').hidden = game.t < MATCH - 60 || game.t > MATCH - 55;
}

const menu = createMenu({ sound, onBattle: battle, onDuel: startDuel });
function startDuel(session) {
  R.reset(); duel = session; game = duel.game; view = duel.view(); selected = -1; shown = ''; dragging = false; ghost = null;
  menu.hide(); $('end').hidden = true; running = false; resize();
}
function endDuel() { duel?.stop(); duel = null; view = null; $('wait').hidden = true; }
function duelFrame(real) {
  const events = duel.update();
  game = duel.game; view = duel.view();
  if (events.length) { R.events(events); for (const e of events) sound.play(e.e); }
  $('wait').hidden = !(duel.countdown || duel.lagging);
  $('wait').textContent = duel.countdown ? `vs ${duel.names[1 - duel.team]}  ${duel.countdown}` : 'Waiting for connection…';
  if (game.over && $('end').hidden) finishDuel();
}
function finishDuel() {
  const d = duel, me = d.team, winner = game.over.winner, mine = winner < 0 ? -1 : winner === me ? 0 : 1;
  $('verdict').textContent = mine === 0 ? 'You win!' : mine === 1 ? `${d.names[1 - me]} wins` : 'Draw';
  $('score').textContent = `${game.crowns[me]} : ${game.crowns[1 - me]} crowns`;
  const r = menu.finish({ winner: mine, crowns: game.crowns[me], played: 0 });
  $('rewards').innerHTML = `<b>+${r.coins} 🪙</b><b>+${r.xp} XP</b>${r.bonus.map(b => `<p>${CHESTS[b.type].icon} Bonus chest: ${b.why}</p>`).join('')}<p id="ranked">Saving result…</p>`;
  d.finish().then(res => { if ($('ranked')) $('ranked').textContent = res ? `Leaderboard points: ${res.me.points}` : 'Result not saved. Check your connection.'; d.stop(); });
  sound.play(mine === 0 ? 'win' : 'lose');
  $('end').hidden = false;
}
function battle() {
  endDuel(); R.reset(); game = createGame(Date.now() % 100000, menu.match()); selected = -1; shown = ''; acc = 0; dragging = false; ghost = null;
  menu.hide(); $('end').hidden = true; running = true; resize();
}
$('again').onclick = () => { $('end').hidden = true; running = false; endDuel(); menu.show(); };
$('quit').onclick = () => { if (game.over) return; running = false; $('leave').hidden = false; };   // a friend match can't pause
$('leaveNo').onclick = () => { $('leave').hidden = true; running = !duel; };
$('leaveYes').onclick = () => {
  $('leave').hidden = true;
  if (duel) { duel.leave(); menu.finish({ winner: 1, crowns: 0, played: 0 }); endDuel(); return menu.show(); }
  game.over = { winner: 1 };   // giving up counts as a loss
  menu.finish({ winner: 1, crowns: game.crowns[0], played: game.played });
  menu.show();
};
if (!shot) menu.show();

function tick() {
  step(game, DT);
  if (game.events.length) {
    R.events(game.events);
    for (const e of game.events) sound.play(e.e);
    game.events.length = 0;
  }
  if (game.over && $('end').hidden) {
    $('verdict').textContent = game.over.winner === 0 ? 'You win!' : game.over.winner === 1 ? 'Rival wins' : 'Draw';
    $('score').textContent = `${game.crowns[0]} : ${game.crowns[1]} crowns`;
    if (!shot) {
      const r = menu.finish({ winner: game.over.winner, crowns: game.crowns[0], played: game.played });
      $('rewards').innerHTML = `<b>${r.trophies >= 0 ? '+' : ''}${r.trophies} 🏆</b><b>+${r.coins} 🪙</b><b>+${r.xp} XP</b>` + (r.chest ? `<p>${CHESTS[r.chest].icon} ${CHESTS[r.chest].name} added to your chests</p>` : '') + r.bonus.map(b => `<p>${CHESTS[b.type].icon} Bonus ${CHESTS[b.type].name}: ${b.why}</p>`).join('') + (r.district ? `<p>📍 New district: ${r.district}!</p>` : '');
    }
    sound.play(game.over.winner === 0 ? 'win' : 'lose');
    $('end').hidden = false;
  }
}

function loop(now) {
  const real = Math.min(0.1, (now - last) / 1000 || DT); last = now;
  fpsN++; fpsT += real;
  if (fpsT >= 0.5) { fps = Math.round(fpsN / fpsT); fpsN = fpsT = 0; $('fps').textContent = `${fps} fps`; }
  let n = 0;
  if (running) for (acc += real; acc >= DT && n < 6; acc -= DT, n++) tick();
  if (duel) duelFrame(real);
  if (!menu.open) { const seen = view || game; R.frame(seen, game.t, duel ? real : n * DT, frameNo++); drawHud(); drawCards(); }
  requestAnimationFrame(loop);
}

if (shot) {
  // deterministic still: replay the same match to the same second
  let wait = 0;
  const end = Number(shot);
  const go = (ticks, render) => {
    for (let i = 0; i < ticks; i++) {
      if ((wait -= DT) <= 0) { wait = 1; autoPlay(game, 0); }
      tick();
      if (render) R.frame(game, game.t, DT, frameNo++);
    }
  };
  go(Math.max(0, Math.round(end / DT) - 30), false);
  go(Math.min(30, Math.round(end / DT)), true);
  if (q.has('zap')) { game.players[0].energy = 10; const i = game.players[0].hand.indexOf('zap'); play(game, 0, i, 2, -3); for (let k = 0; k < Number(q.get('zap')); k++) { tick(); R.frame(game, game.t, DT, frameNo++); } }
  if (q.has('pick')) selected = Number(q.get('pick'));
  drawCards(); $('fps').textContent = '';
  // the card hint can resize the stage, so draw once more after layout settles
  requestAnimationFrame(() => requestAnimationFrame(() => { R.frame(game, game.t, 0, frameNo++); drawHud(); window.__ready = true; }));
} else requestAnimationFrame(loop);
