// Accounts, friend matches and the leaderboard. Storage is passed in, so tests run without a database.
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { CARDS, HALF_W, HALF_L, MATCH, OVERTIME } from '../src/sim.js';
import { newMatch, advance, inOrder } from '../src/netplay.js';

const scrypt = promisify(scryptCb);
const DELAY = 15;              // a card lands a quarter of a second after the server receives it
const GONE = 20000;            // silent this long during a match = left
const ROOM_TTL = 2 * 3600;
const fail = (status, error) => { throw Object.assign(new Error(error), { status }); };
const code = () => Array.from(randomBytes(6), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const tickAt = (room, now) => Math.max(0, Math.floor((now - room.startAt) * 60 / 1000));
const goodDeck = d => Array.isArray(d) && d.length === 8 && new Set(d).size === 8 && d.every(id => Object.hasOwn(CARDS, id));

export async function handle(store, body, { now = Date.now(), ip = '?' } = {}) {
  const { action } = body || {};
  if (action === 'register' || action === 'login') return auth(store, body, ip);
  if (action === 'leaderboard') {
    const top = await store.top('board', 50);
    return { top: await Promise.all(top.map(async ([key, points]) => { const u = await store.get(`user:${key}`); return { name: u.name, points, wins: u.wins, losses: u.losses }; })) };
  }
  const me = typeof body.token === 'string' && await store.get(`sess:${body.token}`);
  if (!me) fail(401, 'Please log in again');

  if (action === 'me') return publicUser(await store.get(`user:${me}`));
  if (action === 'create') {
    if (!goodDeck(body.deck)) fail(400, 'Your deck needs 8 cards');
    const room = { host: me, deck: body.deck, seed: randomBytes(4).readUInt32LE() };
    for (let i = 0; i < 5; i++) { const c = code(); if (await store.setNew(`room:${c}`, room, ROOM_TTL)) return { code: c }; }
    fail(503, 'Try again');
  }

  const c = String(body.code || '').toUpperCase();
  const room = /^[A-Z0-9]{6}$/.test(c) && await store.get(`room:${c}`);
  if (!room) fail(404, 'No such match. Ask for a new invite.');

  if (action === 'join') {
    if (room.host === me) fail(400, 'That is your own invite. Send it to a friend.');
    if (!goodDeck(body.deck)) fail(400, 'Your deck needs 8 cards');
    if (!await store.setNew(`guest:${c}`, { name: me, deck: body.deck, startAt: now + 4000 }, ROOM_TTL)) {
      const g = await store.get(`guest:${c}`);
      if (g.name !== me) fail(409, 'Someone else already took this invite');
    }
  }
  const guest = await store.get(`guest:${c}`);
  const team = me === room.host ? 0 : guest && me === guest.name ? 1 : fail(403, 'Not your match');
  const info = guest && { seed: room.seed, decks: [room.deck, guest.deck], startAt: guest.startAt, names: await Promise.all([room.host, guest.name].map(async k => (await store.get(`user:${k}`)).name)) };
  if (action === 'join') return { team, room: info, now };
  if (!info) return { team, waiting: true, now };

  if (action === 'cmd') {
    const tick = tickAt(info, now) + DELAY;
    if (body.kind === 'leave') await store.push(`cmds:${c}`, { tick, team, kind: 'leave' }, ROOM_TTL);
    else {
      const { slot, x, z } = body;
      if (![0, 1, 2, 3].includes(slot) || !(Math.abs(x) <= HALF_W) || !(Math.abs(z) <= HALF_L) || now < info.startAt) fail(400, 'Bad move');
      await store.push(`cmds:${c}`, { tick, team, slot, x, z }, ROOM_TTL);
    }
    return { tick };
  }
  if (action === 'poll') {
    const since = Math.max(0, body.since | 0), at = tickAt(info, now);
    if (since === 0 || body.beat) {
      await store.set(`seen:${c}:${team}`, now, ROOM_TTL);
      const other = await store.get(`seen:${c}:${1 - team}`) || info.startAt;
      if (now > info.startAt && now - other > GONE && await store.setNew(`dropped:${c}`, 1, ROOM_TTL))
        await store.push(`cmds:${c}`, { tick: at + DELAY, team: 1 - team, kind: 'leave' }, ROOM_TTL);
    }
    return { team, room: info, now, cmds: await store.range(`cmds:${c}`, since) };
  }
  if (action === 'finish') {
    const m = advance(newMatch(info), inOrder(await store.range(`cmds:${c}`, 0)), Math.min(tickAt(info, now), (MATCH + OVERTIME + 1) * 60));
    if (!m.g.over) return { pending: true };
    const winner = m.g.over.winner;
    if (await store.setNew(`done:${c}`, 1, ROOM_TTL))
      for (const [i, key] of [room.host, guest.name].entries()) {
        const u = await store.get(`user:${key}`);
        if (winner === i) { u.wins++; u.points += 30; } else if (winner === 1 - i) { u.losses++; u.points = Math.max(0, u.points - 15); }
        await store.set(`user:${key}`, u);
        await store.rank('board', u.points, key);
      }
    return { winner, me: publicUser(await store.get(`user:${me}`)) };
  }
  fail(400, 'Unknown request');
}

const publicUser = u => ({ name: u.name, points: u.points, wins: u.wins, losses: u.losses });

async function auth(store, { action, name, password }, ip) {
  if (await store.hit(`tries:${ip}`, 600) > 20) fail(429, 'Too many tries. Wait ten minutes.');
  if (typeof name !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(name)) fail(400, 'Name: 3 to 16 letters, numbers or _');
  if (typeof password !== 'string' || password.length < 6 || password.length > 100) fail(400, 'Password: at least 6 characters');
  const key = name.toLowerCase();
  if (action === 'register') {
    const salt = randomBytes(16), hash = await scrypt(password, salt, 32);
    const user = { name, salt: salt.toString('base64'), hash: hash.toString('base64'), points: 0, wins: 0, losses: 0 };
    if (!await store.setNew(`user:${key}`, user)) fail(409, 'That name is taken');
    await store.rank('board', 0, key);
  } else {
    const u = await store.get(`user:${key}`);
    const hash = await scrypt(password, u ? Buffer.from(u.salt, 'base64') : randomBytes(16), 32);
    if (!u || !timingSafeEqual(hash, Buffer.from(u.hash, 'base64'))) fail(401, 'Wrong name or password');
  }
  const token = randomBytes(24).toString('base64url');
  await store.set(`sess:${token}`, key, 90 * 86400);
  return { token, me: publicUser(await store.get(`user:${key}`)) };
}
