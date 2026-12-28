import { PAPERS, FREQ, ORGANS, MILESTONES, RISKS, WORKS } from './science.js';
import * as L from './lib.js';

const $ = id => document.getElementById(id), KEY = 'clear-air.v1', HOUR = L.HOUR;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const src = p => PAPERS[p] ? `<a href="${PAPERS[p].url}" target="_blank" rel="noopener">${esc(PAPERS[p].cite)}</a>` : '';
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const when = t => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const num = n => n.toLocaleString([], { maximumFractionDigits: n < 10 ? 1 : 0 });

// ---- State. Kept on this device only.
let S = null, canSave = true;
function read(o) { // accept only well-formed data, from storage or a backup file
  if (!o || !Number.isFinite(o.start) || !Array.isArray(o.log)) return null;
  const nn = (v, d) => Number.isFinite(v) && v >= 0 ? v : d;
  return {
    start: o.start, freq: Object.hasOwn(FREQ, o.freq) ? o.freq : 'daily', perDay: nn(o.perDay, 1), price: nn(o.price, 0), cur: String(o.cur || '€').slice(0, 4),
    why: String(o.why || '').slice(0, 160), name: String(o.name || '').slice(0, 40), hour: Math.min(23, Math.floor(nn(o.hour, 20))), push: !!o.push, twice: !!o.twice, topicDay: String(o.topicDay || ''),
    done: Object.fromEntries(Object.entries(o.done && typeof o.done === 'object' ? o.done : {}).filter(([, v]) => Array.isArray(v)).slice(-40)), noteDay: String(o.noteDay || ''),
    seen: Array.isArray(o.seen) ? o.seen.filter(Number.isFinite) : [],
    log: o.log.filter(e => e && Number.isFinite(e.t) && ['smoke', 'crave', 'check'].includes(e.k)).map(e => ({ ...e, id: String(e.id || e.t), n: nn(e.n, 1) })),
    notes: (Array.isArray(o.notes) ? o.notes : []).map(n => L.cleanNote({ f: n?.from, m: n?.text })).filter(Boolean)
  };
}
try { S = read(JSON.parse(localStorage.getItem(KEY))); } catch { canSave = false; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch { canSave = false; toast('This browser is blocking storage, so nothing can be saved.'); } }

// ---- Small UI helpers
function toast(text, undo) {
  const d = document.createElement('div'); d.textContent = text;
  if (undo) { const b = document.createElement('button'); b.className = 'x'; b.textContent = 'Undo'; b.onclick = () => { undo(); d.remove(); }; d.append(b); }
  $('toast').append(d); setTimeout(() => d.remove(), undo ? 9000 : 6500);
}
function ask(text, buttons, copy) {
  return new Promise(done => {
    $('dlg-t').textContent = text; $('dlg-x').hidden = !copy; $('dlg-x').value = copy || ''; $('dlg-b').replaceChildren();
    const end = v => { $('dlg').onclose = null; if ($('dlg').open) $('dlg').close(); done(v); };
    buttons.forEach(([t, v], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' ghost' : ''); b.textContent = t; b.onclick = () => end(v); $('dlg-b').append(b); });
    $('dlg').onclose = () => { if (!$('dlg').open) done(null); }; $('dlg').showModal();
  });
}
async function share(text, url) {
  if (navigator.share) { try { await navigator.share({ text, ...(url && { url }) }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const all = url ? `${text}\n${url}` : text;
  const v = await ask('Send this to your family:', [['Copy', 'copy'], ['Open WhatsApp', 'wa'], ['Close', null]], all);
  if (v === 'copy') { try { await navigator.clipboard.writeText(all); toast('Copied.'); } catch { $('dlg-x').hidden = false; ask('Copy this text:', [['Done', null]], all); } }
  if (v === 'wa') window.open('https://wa.me/?text=' + encodeURIComponent(all), '_blank', 'noopener');
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

// ---- Mode: own tracker, first run, craving, or a family member's view
let mode, family = null, preview = null, open = null, body = null, craveEnd = 0;
const base = () => location.href.split('#')[0];
function route() {
  const h = location.hash;
  if (h.startsWith('#family=')) {
    const o = L.decode(h.slice(8));
    family = o && { name: typeof o.n === 'string' ? o.n.trim().slice(0, 40) : '', last: Number.isFinite(o.t) ? o.t : null, freq: Object.hasOwn(FREQ, o.f) ? o.f : 'daily' };
    if (family) return setMode('family');
  }
  if (h.startsWith('#note=')) { const n = L.cleanNote(L.decode(h.slice(6))); history.replaceState(null, '', base()); if (n) offerNote(n); }
  if (['body', 'track', 'family', 'learn'].includes(h.slice(1))) tab = h.slice(1); else if (h) tab = 'body';
  if (mode !== 'crave') setMode(S ? 'clock' : 'setup'); else show();
}
// One tab at a time; a family guest sees the body, tips and help on a single page
let tab = 'body';
function show() {
  const guest = mode === 'family'; if (guest || (!S && tab !== 'learn')) tab = 'body';
  document.querySelectorAll('[data-view]').forEach(e => {
    e.hidden = guest ? !(e.id === 'fam' || e.id === 'help' || e.classList.contains('hero')) : e.id === 'fam' || e.dataset.view !== tab || ('own' in e.dataset && (!S || mode === 'setup'));
  });
  $('tabs').hidden = guest;
  document.querySelectorAll('#tabs a').forEach(l => { l.hidden = !S && /track|family/.test(l.dataset.tab); l.dataset.tab === tab ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'); });
  document.body.dataset.tab = tab;
}
function go(t) { tab = t; if (location.hash !== '#' + t) history.pushState(null, '', '#' + t); show(); scrollTo(0, 0); }
document.querySelectorAll('#tabs a,.logo').forEach(l => l.onclick = e => { e.preventDefault(); if (mode !== 'family') go(l.dataset.tab || 'body'); });
let waiting = null;
async function offerNote(n) {
  if (!S) { waiting = n; toast(`A note from ${n.from} is waiting. Set your start first and it will be added.`); return; }
  if (await ask(`${n.from} wrote you:\n\n${n.text}`, [['Keep this note', true], ['No thanks', false]])) { S.notes.push(n); save(); render(); toast('Saved. You will see it when it gets hard.'); }
}
function setMode(m) {
  mode = m;
  todayKey = '';
  for (const v of ['setup', 'clock', 'crave', 'family']) $('view-' + v).hidden = v !== m;
  $('crave').hidden = !S || m !== 'clock'; show();
  if (m === 'setup') fillSetup();
  if (m !== 'crave') body?.breathe(null);
  render();
}
const last = () => mode === 'family' ? family.last : S && mode !== 'setup' ? L.lastSmoke(S) : null;
const freq = () => mode === 'family' ? family.freq : mode === 'setup' ? $('s-freq').value || 'daily' : S?.freq || 'daily';
const hoursNow = () => last() == null ? 0 : Math.max(0, (Date.now() - last()) / HOUR);
const hoursShown = () => preview ?? hoursNow();

// ---- Hero
$('organs').innerHTML = ORGANS.map(o => `<button id="o-${o.id}" aria-expanded="false"><span>${o.name}</span><em></em><span class="bar"><i></i></span></button><div class="more" id="m-${o.id}" hidden><p>${o.brief}</p><details class="plain"><summary>Read the science</summary><p>${o.what}</p><p><b>Keep in mind:</b> ${o.limit}</p><p class="src">${o.papers.map(src).join('<br>')}</p></details></div>`).join('');
const VIEW = { memory: 'brain', sleep: 'brain' };
function pick(id) {
  open = open === id ? null : id;
  for (const o of ORGANS) { $('o-' + o.id).setAttribute('aria-expanded', o.id === open); $('m-' + o.id).hidden = o.id !== open; }
  const f = open && (VIEW[open] || open); body?.focus(f); $('whole').hidden = !f;
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.id === f));
}
ORGANS.forEach(o => $('o-' + o.id).onclick = () => pick(o.id)); $('whole').onclick = () => pick(open); $('fam-write').onclick = () => { $('reply').scrollIntoView(); $('r-from').focus({ preventScroll: true }); };
const CHIPS = { brain: 1, lungs: -1, heart: 1, thc: -1 };
$('chips').innerHTML = Object.entries(CHIPS).map(([id, s]) => `<button class="chip ${s < 0 ? 'l' : ''}" data-id="${id}" aria-pressed="false" tabindex="-1" aria-hidden="true"><i></i><span>${ORGANS.find(o => o.id === id).short}</span></button>`).join('');
const chips = [...document.querySelectorAll('.chip')]; chips.forEach(c => c.onclick = () => pick(c.dataset.id));

$('ticks').innerHTML = [[1, '1h'], [7, '7h', 1], [24, '1 day'], [72, '3 days', 1], [168, '1 week'], [336, '2 weeks', 1], [720, '1 month'], [2160, '3 months', 1], [8760, '1 year']]
  .map(([h, t, o]) => `<span class="${o ? 'opt' : ''}" style="left:${L.hoursToPos(h) * 100}%${h === 8760 ? ';transform:translateX(-75%)' : ''}">${t}</span>`).join('');
$('time').oninput = e => { preview = L.posToHours(e.target.value / 1000); hero(); };
$('now').onclick = () => { preview = null; hero(); };

function hero() {
  const h = hoursShown(), b = L.bodyAt(h, freq()), [, t, d] = L.stageAt(h), ahead = preview != null;
  for (const o of ORGANS) {
    const e = $('o-' + o.id); e.querySelector('i').style.width = Math.max(2, b[o.id] * 100) + '%';
    e.querySelector('em').textContent = o.id === 'sleep' && h <= 24 ? 'Dips first' : o.id === 'sleep' && b.sleep < .35 ? 'Rough patch' : o.id === 'thc' && b.thc >= .999 ? 'Likely cleared' : L.word(b[o.id]);
  }
  const haze = L.clamp(1 - (.55 * b.thc + .25 * b.lungs + .2 * b.brain)); body?.set({ ...b, haze });
  document.documentElement.style.setProperty('--air', (1 - haze).toFixed(3));
  if (!ahead) $('time').value = Math.round(L.hoursToPos(h) * 1000);
  $('now').hidden = !ahead || last() == null; $('time').setAttribute('aria-valuetext', L.human(h) + ' after the last smoke');
  $('time-l').textContent = ahead ? `After ${L.human(h)}: ${t}` : 'Drag to look ahead';
  if (mode === 'family') { $('fam-stage').textContent = t; $('fam-stage-d').textContent = d; } else today();
  tickClock();
}
// Topic and tasks of the day. It stays on today while the slider looks ahead, so nothing jumps.
const doneKey = () => `${last()}:${L.dayOf(hoursNow())}`;
let todayKey = '';
function today() {
  if (mode !== 'clock') return;
  const h = hoursNow(), [, stage, text] = L.stageAt(h);
  const day = L.dayOf(h), x = L.topicOf(day), key = doneKey() + stage; if (key === todayKey) return; todayKey = key;
  const first = day === 1; // the first day changes by the hour
  $('day-n').textContent = `Day ${day.toLocaleString()}`; $('stage-t').textContent = first ? stage : x.t; $('stage-d').textContent = first ? text : x.now;
  $('day-src').innerHTML = !first && x.p ? src(x.p) : ''; $('tasks').replaceChildren(); $('day-c').textContent = '';
  const k = doneKey(), count = () => { const n = (S.done[k] || []).length; $('day-c').textContent = n === x.do.length ? 'All done' : `${n} of ${x.do.length} done`; };
  x.do.map(L.task).forEach((o, i) => {
    const li = document.createElement('li'), l = document.createElement('label'), c = document.createElement('input'), s = document.createElement('span');
    c.type = 'checkbox'; c.id = 'task-' + i; c.checked = (S.done[k] || []).includes(i); s.textContent = o.text; l.append(c, s); li.append(l);
    c.onchange = () => { const v = new Set(S.done[k] || []); c.checked ? v.add(i) : v.delete(i); S.done[k] = [...v]; save(); count(); if (v.size === x.do.length) toast('All done for today. Well done.'); };
    if (o.tab) { const b = document.createElement('button'); b.className = 'x'; b.textContent = 'Open'; b.setAttribute('aria-label', `Open ${o.tab}`); b.onclick = () => go(o.tab); li.append(b); }
    $('tasks').append(li);
  });
  count();
}
function learnToday() {
  const n = L.dayOf(hoursNow()), x = L.topicOf(n), up = []; let was = x;
  for (let d = n + 1; up.length < 5; d++) { const y = L.topicOf(d); if (y !== was) up.push([d, y]); was = y; }
  $('learn-today').hidden = $('ahead').hidden = false;
  $('learn-today').innerHTML = `<span>Day ${n}, your topic today</span><b>${x.t}</b><p>${x.now}</p>${x.p ? src(x.p) : ''}`;
  $('ahead-l').innerHTML = up.map(([d, y]) => `<li><time>Day ${d}</time><div><b>${y.t}</b><p>${y.now}</p></div></li>`).join('');
}
const clockHTML = ms => { const c = L.split(ms); return (c.d ? `${c.d}<small>${c.d === 1 ? 'day' : 'days'}</small>` : '') + `${c.h}<small>h</small>${c.m}<small>min</small>` + (c.d ? '' : `${c.s}<small>s</small>`); };
let shownClock = '';
function tickClock() {
  if (mode === 'clock') {
    const h = clockHTML(preview != null ? preview * HOUR : Date.now() - last()); if (h !== shownClock) $('clock').innerHTML = shownClock = h;
    $('since').textContent = preview != null ? 'Looking at' : `Clear since ${when(last())}`;
  } else if (mode === 'family') {
    const n = family.name || 'They';
    if (family.last == null) { $('fam-since').textContent = ''; $('fam-title').textContent = `${family.name || 'Someone you love'} is quitting weed`; }
    else { $('fam-since').textContent = `${n === 'They' ? 'They have' : n + ' has'} been clear for`; $('fam-title').innerHTML = clockHTML(preview != null ? preview * HOUR : Date.now() - family.last); }
  } else if (mode === 'crave') {
    const s = Math.max(0, Math.ceil((craveEnd - Date.now()) / 1000)); $('cr-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) $('cr-breath').textContent = 'Ten minutes done. How is it now?';
  }
}

// ---- First run
$('s-freq').innerHTML = Object.entries(FREQ).map(([k, f]) => `<option value="${k}">${f.label}</option>`).join('');
$('s-freq').value = 'daily'; $('s-freq').onchange = hero;
function fillSetup() {
  $('s-last').max = L.localInput(Date.now()); $('s-last').value = L.localInput(S ? S.start : Date.now());
  if (S) { $('s-freq').value = S.freq; $('s-per').value = S.perDay; $('s-price').value = S.price; $('s-cur').value = S.cur; $('s-why').value = S.why; $('s-go').textContent = 'Save'; }
}
$('setup').onsubmit = e => {
  e.preventDefault(); const t = +new Date($('s-last').value); if (!Number.isFinite(t)) return;
  S = read({ ...(S || { log: [], notes: [], name: '', hour: 20 }), start: Math.min(t, Date.now()), freq: $('s-freq').value, perDay: +$('s-per').value, price: +$('s-price').value, cur: $('s-cur').value, why: $('s-why').value.trim() });
  S.seen = MILESTONES.filter(m => m.h <= (Date.now() - L.lastSmoke(S)) / HOUR).map(m => m.h);
  save(); navigator.storage?.persist?.().catch(() => {}); preview = null; setMode('clock'); go('body');
  if (waiting) { const n = waiting; waiting = null; offerNote(n); }
};

// ---- Craving mode: the lungs in the model lead the breathing
let breathId = 0;
$('crave').onclick = () => {
  craveEnd = Date.now() + 600e3; preview = null; if (open) pick(open); setMode('crave'); go('body'); body?.focus('lungs'); scrollTo({ top: 0 });
  $('cr-why').textContent = S.why ? `You said: ${S.why}` : ''; const n = S.notes[Math.floor(Math.random() * S.notes.length)]; $('cr-note').textContent = n ? `${n.text}\n${n.from}` : '';
  const t0 = performance.now(); let phase = '';
  cancelAnimationFrame(breathId);
  const step = now => {
    if (mode !== 'crave') return;
    const s = (now - t0) / 1000 % 10, v = s < 4 ? .5 - .5 * Math.cos(Math.PI * s / 4) : .5 + .5 * Math.cos(Math.PI * (s - 4) / 6);
    if (!reduced) body?.breathe(v * 1.9); const p = s < 4 ? 'Breathe in' : 'Breathe out'; if (p !== phase && Date.now() < craveEnd) $('cr-breath').textContent = phase = p;
    breathId = requestAnimationFrame(step);
  }; breathId = requestAnimationFrame(step); $('cr-pass').focus({ preventScroll: true });
};
const leaveCrave = () => { setMode('clock'); body?.focus(null); };
$('cr-pass').onclick = () => { add({ k: 'crave', t: Date.now(), str: 5, trig: 'Other' }); leaveCrave(); toast('You got through it. Logged as a craving you beat.'); };
$('cr-smoked').onclick = () => { leaveCrave(); $('k-smoke').checked = true; formKind(); go('track'); };
const HELP = "I'm having a strong craving to smoke right now and I'm trying not to. Can you call me or write to me?";
$('cr-call').onclick = $('f-help').onclick = () => share(HELP);

// ---- Log
const W5 = { 'c-sleep': ['Terrible', 'Poor', 'Okay', 'Good', 'Great'], 'c-mood': ['Awful', 'Low', 'Okay', 'Good', 'Great'], 'c-lung': ['Very heavy', 'Heavy', 'Okay', 'Easy', 'Very easy'] };
const outs = () => { for (const k in W5) $(k + '-o').textContent = W5[k][$(k).value - 1]; $('l-str-o').textContent = $('l-str').value + ' of 10'; };
[...Object.keys(W5), 'l-str'].forEach(i => $(i).oninput = outs); outs();
const kind = () => document.querySelector('[name=k]:checked').value;
let whenEdited = false; $('l-when').oninput = () => whenEdited = true;
function formKind() { const k = kind(); document.querySelectorAll('[data-for]').forEach(l => l.hidden = !l.dataset.for.split(' ').includes(k)); if (!whenEdited) $('l-when').value = L.localInput(Date.now()); }
document.querySelectorAll('[name=k]').forEach(r => r.onchange = formKind); formKind();
function add(e) { S.log.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, n: 1, ...e }); resetSeen(); save(); render(); }
function resetSeen() { const h = (Date.now() - L.lastSmoke(S)) / HOUR; S.seen = S.seen.filter(x => x <= h); }
function remove(id) {
  const e = S.log.find(x => x.id === id); S.log = S.log.filter(x => x !== e);
  S.seen = MILESTONES.filter(m => m.h <= (Date.now() - L.lastSmoke(S)) / HOUR).map(m => m.h); save(); render();
  toast('Entry removed.', () => { S.log.push(e); resetSeen(); save(); render(); });
}
$('log').onsubmit = e => {
  e.preventDefault(); const k = kind(), typed = +new Date($('l-when').value), t = whenEdited && Number.isFinite(typed) ? Math.min(typed, Date.now()) : Date.now(), trig = $('l-trig').value;
  if (k === 'smoke') { const n = +$('l-n').value; if (!(n > 0)) return; add({ k, t, n, trig }); toast('Logged. One slip does not undo your clear days. Your daily topics start again at day 1, so add your calendar reminders again too.'); }
  if (k === 'crave') { add({ k, t, str: +$('l-str').value, trig }); toast('Craving beaten and logged.'); }
  if (k === 'check') { add({ k, t, sleep: +$('c-sleep').value, mood: +$('c-mood').value, lung: +$('c-lung').value }); toast('Check-in saved.'); }
  whenEdited = false; formKind();
};
document.querySelectorAll('[name=hk]').forEach(r => r.onchange = heatmap);
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function heatmap() {
  const k = document.querySelector('[name=hk]:checked').value, g = L.heat(S.log, k), max = Math.max(1, ...g.flat()), c = k === 'smoke' ? '#e2452f' : '#1f7fa8'; let top = [0];
  $('heat').innerHTML = g.map((r, d) => `<span>${DAYS[d]}</span>` + r.map((n, h) => { if (n > top[0]) top = [n, d, h]; return `<i title="${DAYS[d]} ${h}:00, ${n}"${n ? ` style="background:color-mix(in oklab,${c} ${35 + 65 * n / max}%,#d5e6ee)"` : ''}></i>`; }).join('')).join('')
    + '<span></span>' + [0, 6, 12, 18].map(h => `<span style="grid-column:span 6">${h}:00</span>`).join('');
  $('heat-n').textContent = top[0] > 1 ? `${DAYS[top[1]]} ${top[2]}:00` : 'No pattern yet';
  $('heat-d').textContent = top[0] === 1 ? 'No pattern yet. Keep logging and your risky hours will stand out.' : top[0] ? `Most ${k === 'smoke' ? 'smoking' : 'cravings'}: ${DAYS[top[1]]} between ${top[2]}:00 and ${top[2] + 1}:00 (${top[0]}). Plan something for that hour.` : `Nothing logged yet. After a week of ${k === 'smoke' ? 'smoking entries' : 'cravings'} you will see your risky hours here.`;
}
function withdrawal() {
  const dn = hoursNow() / 24; $('wd-n').textContent = dn < 2 ? 'Building up' : dn <= 6 ? 'Hardest days' : dn <= 14 ? 'Fading' : 'Mostly over';
  const el = $('wd'), w = el.clientWidth; if (!w) return; const h = 210, l = 6, r = w - 6, b = h - 26, X = d => l + (r - l) * d / 30, Y = v => b - (b - 30) * v;
  const pts = Array.from({ length: 121 }, (_, i) => [X(i / 4), Y(L.withdrawalAt(i / 4))]), now = Math.min(30, hoursNow() / 24), t0 = last();
  const dots = S.log.filter(e => e.k === 'crave' && e.t >= t0 && e.t - t0 < 30 * L.DAY).map(e => `<circle cx="${X((e.t - t0) / L.DAY)}" cy="${Y((e.str || 5) / 10)}" r="4.5" fill="#1f7fa8" stroke="#eef7fb" stroke-width="2"/>`).join('');
  const nx = X(now), ny = Y(L.withdrawalAt(now)), side = nx > w * .7 ? 'end' : nx < 60 ? 'start' : 'middle';
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Typical withdrawal strength over 30 days, peaking around day 4 and fading by day 14. You are on day ${Math.floor(hoursNow() / 24)}.">
    <path d="M${pts.map(p => p.map(n => n.toFixed(1)).join()).join('L')}L${r},${b}L${l},${b}Z" fill="#e2452f" opacity=".16"/><path d="M${pts.map(p => p.map(n => n.toFixed(1)).join()).join('L')}" fill="none" stroke="#e2452f" stroke-width="2"/>
    <line x1="${l}" x2="${r}" y1="${b}" y2="${b}" stroke="#10303c40"/>${[0, 7, 14, 21, 30].map(d => `<text x="${X(d)}" y="${h - 6}" text-anchor="${d ? d === 30 ? 'end' : 'middle' : 'start'}">day ${d}</text>`).join('')}
    ${dots}<circle cx="${nx}" cy="${ny}" r="8" fill="#10303c" stroke="#eef7fb" stroke-width="3"/><text x="${nx}" y="${ny - 15}" text-anchor="${side}" style="fill:#10303c;font-weight:700;font-size:15px">${hoursNow() > 720 ? 'You, past day 30' : 'You'}</text></svg><div class="tip" hidden></div>`;
  const tip = el.lastElementChild;
  el.onpointermove = e => { const d = L.clamp((e.clientX - el.getBoundingClientRect().left - l) / (r - l)) * 30, v = L.withdrawalAt(d); tip.hidden = false; tip.style.left = Math.min(w - 80, Math.max(80, X(d))) + 'px'; tip.style.top = Y(v) - 12 + 'px'; tip.textContent = `Day ${Math.round(d)}: ${v > .7 ? 'strongest' : v > .3 ? 'noticeable' : 'mild'}`; };
  el.onpointerleave = () => tip.hidden = true;
}
function feel() {
  const k = S.log.filter(e => e.k === 'check').length; $('feel-n').textContent = k ? `${k} check-in${k === 1 ? '' : 's'}` : 'No check-ins yet';
  const c = S.log.filter(e => e.k === 'check').sort((a, b) => a.t - b.t).slice(-30);
  $('feel').innerHTML = c.length < 2 ? `<p>${c.length ? 'One check-in saved. Add another tomorrow and your trend appears here.' : 'Do a daily check-in and you will see your own sleep, mood and breathing change over time. Your own data beats any average from a study.'}</p>`
    : [['sleep', 'Sleep', 'c-sleep'], ['mood', 'Mood', 'c-mood'], ['lung', 'Breathing', 'c-lung']].map(([k, t, w]) => {
      const p = c.map((e, i) => [4 + 192 * i / (c.length - 1), 40 - 8 * ((+e[k] || 3) - 1)]), z = p[p.length - 1], word = e => W5[w][L.clamp((+e[k] || 3) - 1, 0, 4)];
      return `<div class="feel"><b>${t}</b><svg viewBox="0 0 200 48" role="img" aria-label="${t}: from ${word(c[0])} to ${word(c[c.length - 1])}"><polyline points="${p.map(q => q.join()).join(' ')}" fill="none" stroke="#1f7fa8" stroke-width="2" stroke-linejoin="round"/>${c.map((e, i) => `<circle cx="${p[i][0]}" cy="${p[i][1]}" r="8" fill="transparent"><title>${esc(when(e.t))}: ${word(e)}</title></circle>`).join('')}<circle cx="${z[0]}" cy="${z[1]}" r="4" fill="#1f7fa8" pointer-events="none"/></svg><small>${word(c[c.length - 1])}</small></div>`;
    }).join('');
}
let all = false; $('more').onclick = () => { all = !all; list(); };
function list() {
  $('list-n').textContent = S.log.length ? `${S.log.length} ${S.log.length === 1 ? 'entry' : 'entries'}` : 'Empty';
  const s = [...S.log].sort((a, b) => b.t - a.t), ul = $('list'); ul.replaceChildren();
  if (!s.length) ul.innerHTML = '<li class="empty">Empty so far. Log your first craving, slip or check-in above.</li>';
  for (const e of all ? s : s.slice(0, 6)) {
    const li = document.createElement('li'), t = document.createElement('time'), d = document.createElement('span'), x = document.createElement('button'); t.textContent = when(e.t);
    d.textContent = e.k === 'smoke' ? `Smoked ${num(e.n)}, ${e.trig || 'no trigger noted'}` : e.k === 'crave' ? `Beat a craving (${e.str} of 10), ${e.trig}` : `Sleep ${e.sleep}, mood ${e.mood}, breathing ${e.lung} (of 5)`;
    x.className = 'x'; x.textContent = 'Remove'; x.setAttribute('aria-label', `Remove entry from ${when(e.t)}`); x.onclick = () => remove(e.id); li.append(t, d, x); ul.append(li);
  }
  $('more').hidden = s.length <= 6; $('more').textContent = all ? 'Show fewer' : `Show all ${s.length}`;
}
function stats() {
  const now = Date.now(), d = L.dayStats(S, now), v = L.saved(S, now), beat = S.log.filter(e => e.k === 'crave').length;
  $('stats').innerHTML = [[`${d.clear}`, `clear days, best run ${d.best}`], [num(v.n), 'joints not smoked'], [`${esc(S.cur)} ${num(v.money)}`, 'not spent'], [beat, beat === 1 ? 'craving beaten' : 'cravings beaten']].map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join('');
}
function miles() {
  const h = hoursNow(), n = MILESTONES.findIndex(m => m.h > h), x = MILESTONES[n], prev = n > 0 ? MILESTONES[n - 1].h : 0;
  $('next').innerHTML = x ? `<span>Next, in ${L.human(x.h - h)}</span><b>${x.t}</b><p>${x.d}</p><span class="bar"><i style="width:${Math.max(3, 100 * (h - prev) / (x.h - prev))}%"></i></span>` : '<b>Every milestone reached</b><p>A year and counting. Be proud.</p>';
  $('miles-n').textContent = `${n < 0 ? MILESTONES.length : n} of ${MILESTONES.length} reached`;
  $('miles').innerHTML = MILESTONES.map(m => `<li class="${m.h <= h ? 'done' : ''}"><time>${L.human(m.h)}</time><div><b>${m.t}</b>${m.h <= h ? ' <em>Reached</em>' : ''}<p>${m.d}</p>${m.p ? `<span class="src">${src(m.p)}</span>` : ''}</div></li>`).join('');
}

// ---- Family
$('f-hour').innerHTML = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('');
$('f-hour').onchange = e => { S.hour = +e.target.value; save(); hourLabel(); };
$('f-twice').onchange = e => { S.twice = !!e.target.value; save(); };
const hourLabel = () => $('hour-n').textContent = `${String(S.hour).padStart(2, '0')}:00`;
$('f-name').onchange = e => { S.name = e.target.value.trim(); save(); };
const famLink = () => `${base()}#family=${L.encode({ n: S.name, f: S.freq, ...($('f-share').checked && { t: L.lastSmoke(S) }) })}`;
$('f-invite').onclick = () => { S.name = $('f-name').value.trim(); save(); share(`${S.name ? S.name + ' here. ' : ''}I'm quitting weed and I'd like you on my side. This shows how my body is recovering, and you can write me a note for the hard moments:`, famLink()); };
$('f-good').onclick = () => { const d = L.dayStats(S, Date.now()), [, t] = L.stageAt(hoursNow()); share(`${L.human(hoursNow())} without weed, ${d.clear} clear ${d.clear === 1 ? 'day' : 'days'} in total. Where my body is now: ${t.toLowerCase()}.`, famLink()); };
$('reply').onsubmit = e => {
  e.preventDefault(); const n = L.cleanNote({ f: $('r-from').value, m: $('r-text').value }); if (!n) return;
  share(`A note for you from ${n.from}. Tap to add it to Clear Air:`, `${base()}#note=${L.encode({ f: n.from, m: n.text })}`);
};
$('n-form').onsubmit = e => {
  e.preventDefault(); const raw = $('n-text').value, i = raw.indexOf('#note=');
  const n = i >= 0 ? L.cleanNote(L.decode(raw.slice(i + 6).split(/\s/)[0])) : L.cleanNote({ f: $('n-from').value.trim() || 'Me', m: raw });
  if (!n) return toast('That link looks incomplete. Copy the whole message and try again.');
  S.notes.push(n); save(); $('n-form').reset(); render(); toast(`Note from ${n.from} saved.`);
};
function notes() {
  $('notes-n').textContent = S.notes.length || 'None yet';
  const ul = $('notes'); ul.replaceChildren(); if (!S.notes.length) ul.innerHTML = '<li class="empty">No notes yet. Send the link and ask for one sentence you would want to read at 10 pm on a bad day.</li>';
  S.notes.forEach((n, i) => { const li = document.createElement('li'), p = document.createElement('p'), f = document.createElement('footer'), x = document.createElement('button'); p.textContent = n.text; f.append(n.from); x.className = 'x'; x.textContent = 'Remove';
    x.onclick = () => { S.notes.splice(i, 1); save(); render(); toast('Note removed.', () => { S.notes.splice(i, 0, n); save(); render(); }); }; f.append(x); li.append(p, f); ul.append(li); });
}
$('f-cal').onclick = () => {
  const now = Date.now(), t0 = L.lastSmoke(S), ev = L.reminders({ ...S, last: t0 }, now);
  for (const m of MILESTONES) if (t0 + m.h * HOUR > now) ev.push({ id: `mile-${t0}-${m.h}`, t: t0 + m.h * HOUR, title: `${L.human(m.h)}: ${m.t}`, body: m.d + (m.p ? ` Source: ${PAPERS[m.p].cite}` : '') });
  download('clear-air.ics', L.ics(ev), 'text/calendar'); toast('Open the file to add the reminders. If you share a calendar with others, pick a private one, because they would see the titles.');
};
$('f-push').onclick = async () => {
  if (S.push) { S.push = false; save(); return pushLabel(); }
  if (!('Notification' in window)) return toast('This browser has no notifications. On iPhone, add the app to your Home Screen first, or use the calendar.');
  const p = await Notification.requestPermission(); if (p !== 'granted') return toast('Notifications are blocked. You can allow them in your browser settings, or use the calendar.');
  S.push = true; save(); pushLabel(); notify('Notifications are on', 'You will get the topic of your day here while the app is open.');
};
const pushLabel = () => $('f-push').textContent = S?.push ? 'Turn off app notifications' : 'Turn on app notifications';
async function notify(title, text, quiet) {
  if (!quiet) toast(`${title}: ${text}`);
  if (!S.push || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { const r = await navigator.serviceWorker?.getRegistration(); r ? await r.showNotification(title, { body: text, icon: 'icons/icon-192.png', tag: title }) : new Notification(title, { body: text }); } catch {}
}
function due() {
  if (!S || mode === 'family' || mode === 'setup') return; const h = hoursNow(), fresh = MILESTONES.filter(m => m.h <= h && !S.seen.includes(m.h));
  if (fresh.length) { S.seen.push(...fresh.map(m => m.h)); save(); const m = fresh[fresh.length - 1]; notify(`${L.human(m.h)}: ${m.t}`, m.d); }
  // Topic once per day; at the risky hour a family note, or one of today's tasks
  const date = L.dayKey(Date.now()), hr = new Date().getHours(), day = L.dayOf(h), x = L.topicOf(day);
  if (hr >= 9 && S.topicDay !== date) { S.topicDay = date; save(); notify(`Day ${day}: ${x.t}`, x.now, true); } // the card already shows it
  else if (hr >= S.hour && S.noteDay !== date) {
    S.noteDay = date; save(); const k = Math.floor(Date.now() / L.DAY), n = S.notes[k % (S.notes.length || 1)];
    n ? notify(`A note from ${n.from}`, n.text) : notify('Your risky hour', L.task(x.do[k % x.do.length]).text + '. Or tap the craving button.');
  }
}

// ---- Data tools
$('d-edit').onclick = () => { setMode('setup'); go('body'); };
$('d-out').onclick = () => download(`clear-air-${L.dayKey(Date.now())}.json`, JSON.stringify(S, null, 1), 'application/json');
$('d-in').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; let o = null; try { o = read(JSON.parse(await f.text())); } catch {}
  if (!o) return toast('That file is not a Clear Air backup.');
  if (await ask(`Replace what is here with this backup? It has ${o.log.length} entries and ${o.notes.length} notes.`, [['Replace', true], ['Cancel', false]])) { S = o; save(); setMode('clock'); go('body'); toast('Backup restored.'); }
};
$('d-del').onclick = async () => { if (await ask('Delete your clock, log and notes from this device? This cannot be undone.', [['Keep my data', false], ['Delete everything', true]])) { try { localStorage.removeItem(KEY); } catch {} S = null; setMode('setup'); go('body'); } };

// ---- Static content
$('risks').innerHTML = RISKS.map(r => `<details class="acc risk"><summary><strong>${r.n}</strong>${r.t}</summary><p>${r.d[0].toUpperCase() + r.d.slice(1)}</p><p class="note">${r.c}</p><span class="src">${src(r.p)}</span></details>`).join('');
$('works').innerHTML = WORKS.map(r => `<details class="acc"><summary>${r.t}</summary><p>${r.d}</p><span class="src">${src(r.p)}</span></details>`).join('');
$('papers').innerHTML = Object.keys(PAPERS).map(p => `<li>${src(p)}</li>`).join('');
document.querySelectorAll('a[data-p]').forEach(a => a.outerHTML = src(a.dataset.p));

function render() {
  $('learn-today').hidden = $('ahead').hidden = true; hero(); if (!S || mode === 'family' || mode === 'setup') return;
  stats(); miles(); learnToday(); heatmap(); withdrawal(); feel(); list(); notes(); pushLabel(); $('f-hour').value = S.hour; $('f-twice').value = S.twice ? '1' : ''; hourLabel(); if (document.activeElement !== $('f-name')) $('f-name').value = S.name;
}
addEventListener('hashchange', () => { if (/^#(family|note)=/.test(location.hash)) route(); });
addEventListener('popstate', () => { const t = location.hash.slice(1) || 'body'; if (mode !== 'family' && ['body', 'track', 'family', 'learn'].includes(t)) { tab = t; show(); scrollTo(0, 0); } });
addEventListener('storage', e => { if (e.key === KEY && mode !== 'family') { try { S = read(JSON.parse(e.newValue)); } catch { S = null; } setMode(S ? 'clock' : 'setup'); } });
const wo = new ResizeObserver(() => S && mode !== 'family' && mode !== 'setup' && withdrawal()); wo.observe($('wd'));
route();
setInterval(tickClock, 1000);
setInterval(() => { if (preview == null) hero(); if (S && mode !== 'family' && mode !== 'setup') { stats(); miles(); learnToday(); } due(); if (!whenEdited && document.activeElement !== $('l-when')) $('l-when').value = L.localInput(Date.now()); }, 30000);
setTimeout(due, 2500);

// 3D loads last so the numbers are never blocked by it
import('./body3d.js').then(({ createBody }) => {
  body = createBody($('scene'), { reduced, onPick: id => pick(id && id !== open ? id : open) });
  body.onFrame(() => { const w = $('scene').clientWidth, sh = $('scene').clientHeight; for (const c of chips) { const [x, y] = body.where(c.dataset.id), s = CHIPS[c.dataset.id], cw = c.offsetWidth; c.style.visibility = y < 26 || y > sh - 40 || x < 0 || x > w ? 'hidden' : ''; c.style.transform = `translate(${s > 0 ? Math.min(x, w - cw - 6) : Math.max(6, x - cw)}px,${y - 22}px)`; } });
  hero(); if (mode === 'crave') body.focus('lungs');
}).catch(e => { console.error(e); $('nogl').hidden = false; $('chips').hidden = true; });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
