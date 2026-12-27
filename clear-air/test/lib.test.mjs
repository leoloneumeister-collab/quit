import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../lib.js';
import { PAPERS, ORGANS, MILESTONES, RISKS, WORKS } from '../science.js';

test('every claim points at a listed paper', () => {
  for (const p of [...ORGANS.flatMap(o => o.papers), ...[...MILESTONES, ...RISKS, ...WORKS].map(x => x.p).filter(Boolean)]) assert.ok(PAPERS[p], p);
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
