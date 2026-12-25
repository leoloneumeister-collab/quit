import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

const lead = { name: 'Bäckerei Test', street: 'Weg 1', zip: '10115', city: 'Berlin', email: 'a@b.de', phone: '+49 30 123' };

test('email needs a recorded yes', () => {
  assert.equal(L.canEmail(lead, []), false);
  const yes = { ...lead, consent: { how: 'phone', date: '2027-01-02' } };
  assert.equal(L.canEmail(yes, []), true);
  assert.equal(L.canEmail(yes, L.blockKeys(lead)), false);
});

test('blocked and duplicate leads are not imported', () => {
  assert.equal(L.addLeads([], [lead, lead], []).length, 1);
  assert.equal(L.addLeads([], [{ ...lead, name: 'Renamed' }], L.blockKeys(lead)).length, 0);
});

test('csv handles semicolons, quotes and formula injection', () => {
  assert.deepEqual(L.parseCsv('name;city\n"A; ""B""";Berlin\n'), [{ name: 'A; "B"', city: 'Berlin' }]);
  assert.match(L.toCsv([{ name: '=1+1' }]), /"'=1\+1"/);
});

test('osm mapping and query', () => {
  const [l] = L.fromOsm([{ tags: { name: 'X', 'addr:street': 'S', 'addr:housenumber': '2', 'contact:website': 'x.de' } }], 'Shops');
  assert.equal(l.street, 'S 2');
  assert.equal(l.website, 'x.de');
  assert.match(L.overpassQuery([52, 13], 2, 'Shops'), /around:2000,52,13/);
});
