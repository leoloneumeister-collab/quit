// Pure functions: no DOM, no storage. Tested by test/lib.test.mjs.
import { DAYS, FREQ, LATER, ORGANS, STAGES, WITHDRAWAL } from './science.js';

export const HOUR = 3600e3, DAY = 86400e3;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function interp(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x0, y0] = pts[i - 1];
    if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
}

// Share of THC still in the body: exponential decay that reaches 3% on the group's clearing day.
export const thcLeft = (hours, freq) => {
  const T = (Object.hasOwn(FREQ, freq) ? FREQ[freq] : FREQ.daily).clear * 24, v = Math.exp(-3.5 * hours / T);
  return v < .03 ? 0 : v;
};

export function bodyAt(hours, freq) {
  const h = Math.max(0, hours), out = {};
  for (const o of ORGANS) out[o.id] = o.pts ? interp(o.pts, h) : 1 - thcLeft(h, freq);
  return out;
}
export const withdrawalAt = days => interp(WITHDRAWAL, days);
export const stageAt = hours => STAGES.filter(s => s[0] <= Math.max(0, hours)).pop();
export const dayOf = hours => Math.floor(Math.max(0, hours) / 24) + 1;
export const topicOf = day => day <= 31 ? DAYS.filter(x => x.d <= day).pop() : LATER[(day - 32) % LATER.length];
export const task = s => { const [text, tab] = s.split('|'); return { text, tab }; };
// Reminders for the next days, matched to how long it has been at that moment.
export function reminders({ last, notes, hour, twice }, now, count = 30) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const at = h => { const d = new Date(now); d.setDate(d.getDate() + i); d.setHours(h, 0, 0, 0); return +d; };
    const make = (t, id, f) => { if (t > now) { const day = dayOf((t - last) / HOUR), x = topicOf(day); out.push({ id: `${id}-${dayKey(t)}`, t, ...f(day, x) }); } };
    const n = notes.length ? notes[i % notes.length] : null, todo = x => 'Today: ' + task(x.do[i % x.do.length]).text + '.';
    const topic = (day, x) => ({ title: `Day ${day}: ${x.t}`, body: x.now + (twice || !n ? `\n\n${todo(x)}` : `\n\n${n.from}: ${n.text}`) });
    if (twice) make(at(9), 'day', topic);
    make(at(hour), 'note', twice ? (day, x) => n ? { title: `A note from ${n.from}`, body: n.text } : { title: 'Your risky hour', body: todo(x) } : topic);
  }
  return out;
}
export const word = v => v >= .999 ? 'Recovered' : v >= .75 ? 'Nearly there' : v >= .4 ? 'Getting there' : v >= .15 ? 'Under way' : 'Just starting';

export function split(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
}
export function human(hours) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours)} hour${Math.round(hours) === 1 ? '' : 's'}`;
  const d = Math.round(hours / 24);
  return d < 365 ? `${d} days` : d < 380 ? '1 year' : `${d} days`;
}

// The scrubber is stretched so that the first hours get as much room as the later months.
const SCALE = [[0, 0], [1, .06], [7, .16], [24, .28], [72, .4], [168, .52], [336, .63], [720, .77], [2160, .89], [8760, 1]];
export const hoursToPos = h => interp(SCALE, h);
export const posToHours = p => interp(SCALE.map(([a, b]) => [b, a]), p);

const pad = n => String(n).padStart(2, '0');
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const localInput = t => { const d = new Date(t); return `${dayKey(t)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export const lastSmoke = s => s.log.reduce((m, e) => e.k === 'smoke' && e.t > m ? e.t : m, s.start);

// Days without smoking since tracking began. A slip costs that one day, never the others.
export function dayStats(s, now) {
  const used = new Set(s.log.filter(e => e.k === 'smoke' && e.t >= s.start && e.t <= now).map(e => dayKey(e.t)));
  used.add(dayKey(s.start));
  let total = 0, best = 0, run = 0;
  const d = new Date(s.start); d.setHours(12, 0, 0, 0);
  for (const end = dayKey(now); dayKey(+d) <= end; d.setDate(d.getDate() + 1)) {
    total++;
    if (used.has(dayKey(+d))) run = 0; else best = Math.max(best, ++run);
  }
  return { total, clear: total - used.size, best };
}
// What the old habit would have used since the start, minus what was logged.
export function saved(s, now) {
  const would = (now - s.start) / DAY * s.perDay;
  const did = s.log.filter(e => e.k === 'smoke' && e.t > s.start).reduce((a, e) => a + e.n, 0);
  const n = Math.max(0, would - did);
  return { n, money: n * s.price };
}
export function heat(log, kind) { // rows Monday..Sunday, 24 columns
  const g = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const e of log) if (e.k === kind) { const d = new Date(e.t); g[(d.getDay() + 6) % 7][d.getHours()]++; }
  return g;
}

export function encode(o) {
  let b = ''; for (const c of new TextEncoder().encode(JSON.stringify(o))) b += String.fromCharCode(c);
  return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(s) {
  try {
    const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
    return o && typeof o === 'object' ? o : null;
  } catch { return null; }
}
export const cleanNote = o => {
  if (!o || typeof o.f !== 'string' || typeof o.m !== 'string') return null;
  const from = o.f.trim().slice(0, 40), text = o.m.trim().slice(0, 400);
  return from && text ? { from, text } : null;
};

// Calendar file with alarms, so reminders ring even when the app is closed.
const stamp = t => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, m => '\\' + m);
function fold(line) { // RFC 5545: 75 octets a line
  const out = []; let cur = '', n = 0;
  for (const ch of line) {
    const w = new TextEncoder().encode(ch).length;
    if (n + w > 73) { out.push(cur); cur = ' '; n = 1; }
    cur += ch; n += w;
  }
  return [...out, cur].join('\r\n');
}
export function ics(events, now = Date.now()) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clear Air//EN', 'CALSCALE:GREGORIAN'];
  for (const e of events) L.push('BEGIN:VEVENT', `UID:${e.id}@clear-air`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(e.t)}`,
    `DTEND:${stamp(e.t + 10 * 60e3)}`, 'TRANSP:TRANSPARENT', fold('SUMMARY:' + esc(e.title)), fold('DESCRIPTION:' + esc(e.body)),
    'BEGIN:VALARM', 'ACTION:DISPLAY', fold('DESCRIPTION:' + esc(e.title)), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
  return [...L, 'END:VCALENDAR', ''].join('\r\n');
}
