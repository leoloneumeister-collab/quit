import assert from 'node:assert';
import { handle } from './game.js';
import { memoryStore, sqlStore } from './store.js';
import { DECK } from '../src/sim.js';
import { newMatch, advance, inOrder } from '../src/netplay.js';

// DATABASE_URL=... runs the same checks against a real Postgres
let pool;
if (process.env.DATABASE_URL) { const pg = (await import('pg')).default; pool = new pg.Pool({ connectionString: process.env.DATABASE_URL }); }
const store = pool ? sqlStore(async (text, params) => (await pool.query(text, params)).rows) : memoryStore();
let now = 1_000_000;
const call = (body, ip = 'a') => handle(store, body, { now, ip });
const refused = async (body, status) => assert.equal((await call(body).then(() => ({ status: 200 }), e => e)).status, status, JSON.stringify(body));

const a = await call({ action: 'register', name: 'Anna', password: 'secret1' });
const b = await call({ action: 'register', name: 'Ben', password: 'secret2' });
await refused({ action: 'register', name: 'anna', password: 'another1' }, 409);
await refused({ action: 'login', name: 'Anna', password: 'wrongpass' }, 401);
assert((await call({ action: 'login', name: 'ANNA', password: 'secret1' })).token);
await refused({ action: 'create', token: 'nope', deck: DECK }, 401);
await refused({ action: 'create', token: a.token, deck: ['pips'] }, 400);
await refused({ action: 'create', token: a.token, deck: Array(8).fill('__proto__') }, 400);

const { code } = await call({ action: 'create', token: a.token, deck: DECK });
assert((await call({ action: 'poll', token: a.token, code, since: 0 })).waiting);
await refused({ action: 'join', token: a.token, code, deck: DECK }, 400);
const joined = await call({ action: 'join', token: b.token, code, deck: DECK });
assert.equal(joined.team, 1);
const c = await call({ action: 'register', name: 'Cem', password: 'secret3' });
await refused({ action: 'join', token: c.token, code, deck: DECK }, 409);
await refused({ action: 'poll', token: c.token, code, since: 0 }, 403);
await refused({ action: 'cmd', token: a.token, code, slot: 9, x: 0, z: 5 }, 400);

now = joined.room.startAt + 3000;
await call({ action: 'cmd', token: a.token, code, slot: 0, x: 5, z: 4 });
await call({ action: 'cmd', token: b.token, code, slot: 1, x: -5, z: -4 });
assert((await call({ action: 'finish', token: a.token, code })).pending, 'no early win claims');
const { cmds, room } = await call({ action: 'poll', token: a.token, code, since: 0 });
assert.equal(cmds.length, 2);

// two phones that hear the commands at different moments end up identical
const snap = m => JSON.stringify([m.g.units.map(u => [u.id, u.x, u.z, u.hp]), m.g.crowns]);
const one = advance(newMatch(room), inOrder(cmds), 5000);
const two = newMatch(room); for (let t = 7; t <= 5000; t += 7) advance(two, inOrder(cmds), t); advance(two, inOrder(cmds), 5000);
assert.equal(snap(one), snap(two));

now += 1000;
await call({ action: 'cmd', token: b.token, code, kind: 'leave' });
now += 1000;
const res = await call({ action: 'finish', token: a.token, code });
assert.equal(res.winner, 0); assert.equal(res.me.points, 30);
assert.equal((await call({ action: 'finish', token: b.token, code })).me.points, 0, 'counted once, never below zero');
assert.equal((await call({ action: 'finish', token: a.token, code })).me.points, 30);
assert.deepEqual((await call({ action: 'leaderboard' })).top[0], { name: 'Anna', points: 30, wins: 1, losses: 0 });

// a silent opponent forfeits
const two_ = await call({ action: 'create', token: a.token, deck: DECK });
const j = await call({ action: 'join', token: b.token, code: two_.code, deck: DECK });
now = j.room.startAt + 25000;
await call({ action: 'poll', token: a.token, code: two_.code, since: 0 });
now += 1000;
assert.equal((await call({ action: 'finish', token: a.token, code: two_.code })).winner, 0);

for (let i = 0; i < 20; i++) await call({ action: 'login', name: 'Ben', password: 'badbad' }, 'x').catch(() => {});
assert.equal((await call({ action: 'login', name: 'Ben', password: 'secret2' }, 'x').then(() => ({}), e => e)).status, 429, 'guessing is throttled');
// cards sent at the same moment are all kept
await Promise.all(Array.from({ length: 20 }, (_, i) => store.push('race', i, 60)));
assert.equal((await store.range('race', 0)).length, 20);
console.log('ok: accounts, invites, fair results, leaderboard', pool ? '(postgres)' : '(memory)');
await pool?.end();
