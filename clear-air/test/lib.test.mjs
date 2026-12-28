import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../lib.js';
import { PAPERS, ORGANS, MILESTONES, RISKS, WORKS, DAYS, LATER } from '../science.js';

test('every claim points at a listed paper', () => {
  for (const p of [...ORGANS.flatMap(o => o.papers), ...[...MILESTONES, ...RISKS, ...WORKS, ...DAYS, ...LATER].map(x => x.p).filter(Boolean)]) assert.ok(PAPERS[p], p);
});
test('scrubber scale round-trips', () => { for (const h of [0, .5, 5, 40, 500, 8000]) assert.ok(Math.abs(L.posToHours(L.hoursToPos(h)) - h) < 1e-6); });
test('THC clears on the study day, slower for heavier use', () => {
  assert.equal(L.thcLeft(0, 'daily'), 1);
  assert.equal(L.thcLeft(15.5 * 24, 'daily'), 0);
  assert.ok(L.thcLeft(200, 'heavy') > L.thcLeft(200, 'daily'));
});
test('a slip costs one day, not the whole count', () => {
  const start = +new Date(2026, 0, 1, 12), now = +new Date(2026, 0, 11, 12);
  const s = { start, perDay: 2, price: 5, log: [{ k: 'smoke', t: +new Date(2026, 0, 6, 20), n: 1 }] };
  assert.deepEqual(L.dayStats(s, now), { total: 11, clear: 9, best: 5 });
  assert.equal(L.lastSmoke(s), s.log[0].t);
  assert.equal(L.saved(s, now).n, 19); assert.equal(L.saved(s, now).money, 95);
});
test('day count survives a clock change', () => {
  const s = { start: +new Date(2026, 2, 1, 23, 30), log: [] };
  assert.equal(L.dayStats(s, +new Date(2026, 3, 1, 0, 30)).total, 32);
});
test('links keep emoji and umlauts, and reject junk', () => {
  const o = { f: 'Müller 💛', m: 'Stolz auf dich' };
  assert.deepEqual(L.decode(L.encode(o)), o); assert.equal(L.decode('%%%'), null); assert.equal(L.cleanNote({ f: 1 }), null);
  assert.equal(L.cleanNote({ f: 'a', m: 'x'.repeat(900) }).text.length, 400);
});
test('calendar file is valid and escaped', () => {
  const t = L.ics([{ id: 'a', t: Date.UTC(2026, 0, 2, 19), title: 'Hi, you', body: 'ü'.repeat(120) + '\nEND:VEVENT' }], 0);
  assert.match(t, /DTSTART:20260102T190000Z/); assert.match(t, /SUMMARY:Hi\\, you/); assert.match(t, /TRIGGER:PT0S/);
  for (const l of t.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75);
  assert.equal(t.split('\r\n').filter(l => l === 'END:VEVENT').length, 1);
});
test('topics follow the days clear', () => {
  assert.equal(L.dayOf(0), 1); assert.equal(L.dayOf(23.9), 1); assert.equal(L.dayOf(24), 2);
  assert.equal(L.topicOf(4).t, 'Often the toughest day'); assert.equal(L.topicOf(16).d, 15); assert.equal(L.topicOf(31).d, 30);
  for (let d = 1; d < 800; d++) assert.ok(L.topicOf(d).do.length);
  for (const x of [...DAYS, ...LATER]) for (const s of x.do) assert.ok([undefined, 'track', 'family', 'learn'].includes(L.task(s).tab), s);
});
test('reminders match the day they ring on', () => {
  const now = +new Date(2026, 2, 20, 12), base = { last: +new Date(2026, 2, 19, 13), notes: [], hour: 21 };
  const a = L.reminders(base, now); assert.equal(a.length, 30); assert.match(a[0].title, /^Day 2: Withdrawal may start/); assert.match(a[2].title, /^Day 4:/); assert.equal(new Date(a[25].t).getHours(), 21);
  const b = L.reminders({ ...base, notes: [{ from: 'Mum', text: 'Hi' }], twice: true }, now);
  assert.equal(b.length, 59); assert.equal(b[0].title, 'A note from Mum'); assert.match(b[1].title, /^Day 2:/); assert.equal(new Set(b.map(e => e.id)).size, 59);
  assert.match(L.reminders({ ...base, notes: [{ from: 'Mum', text: 'Hi' }] }, now)[0].body, /Mum: Hi/);
});
