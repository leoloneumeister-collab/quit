import pg from 'pg';
import { randomBytes, createHash, createHmac, createCipheriv, createDecipheriv, scrypt as sc, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(sc);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
const q = async (text, args) => (await pool.query(text, args)).rows;
const one = async (text, args) => (await q(text, args))[0];

const SCHEMA = `
create table if not exists users(
  id uuid primary key default gen_random_uuid(), email text unique not null, name text not null, pass text not null,
  status text not null default 'new' check (status in ('new','pending','approved','rejected')),
  reason text, created timestamptz not null default now(), decided timestamptz);
create table if not exists sessions(
  hash text primary key, user_id uuid references users on delete cascade, admin boolean not null default false, expires timestamptz not null);
create table if not exists id_images(
  user_id uuid primary key references users on delete cascade, data bytea not null, created timestamptz not null default now());
create table if not exists trips(
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users on delete cascade,
  hash text unique not null, token bytea not null, state text not null default 'active' check (state in ('active','help','arrived','ended')),
  started timestamptz not null default now(), due timestamptz not null, closed timestamptz,
  lat double precision, lng double precision, acc real, pos_at timestamptz);
create unique index if not exists one_open_trip on trips(user_id) where state in ('active','help');
create table if not exists watchers(
  trip_id uuid references trips on delete cascade, id text, name text not null, seen timestamptz not null default now(), primary key(trip_id,id));
create table if not exists limits(key text primary key, n int not null, until timestamptz not null);`;
let ready;
const init = () => ready ??= (async () => {
  const c = await pool.connect();
  try { await c.query('begin'); await c.query('select pg_advisory_xact_lock(7241)'); await c.query(SCHEMA); await c.query('commit'); }
  catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
})().catch(e => { ready = null; throw e; });

class Err extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const sha = s => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(24).toString('base64url');
const key = () => { const k = Buffer.from(process.env.DATA_KEY || '', 'hex'); if (k.length !== 32) throw new Error('DATA_KEY fehlt'); return k; };
/* aad bindet den Inhalt an seinen Besitzer */
const seal = (buf, aad) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv).setAAD(Buffer.from(aad)); const d = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]); };
const open = (b, aad) => { const d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)).setAAD(Buffer.from(aad)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); };
const hashPw = async (pw, salt = randomBytes(16).toString('hex')) => `${salt}:${(await scrypt(pw, salt, 64)).toString('hex')}`;
const checkPw = async (pw, stored) => timingSafeEqual(Buffer.from(await hashPw(pw, stored.split(':')[0])), Buffer.from(stored));
const DUMMY = '00000000000000000000000000000000:' + '0'.repeat(128);
const same = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

/* IP-Adressen landen nur als Hash in der Datenbank */
async function limit(what, who, max, minutes) {
  const k = createHmac('sha256', key()).update(what + '|' + who).digest('hex');
  const r = await one(`insert into limits values($1,1,now()+make_interval(mins=>$2)) on conflict(key) do update set
    n=case when limits.until<now() then 1 else limits.n+1 end,
    until=case when limits.until<now() then excluded.until else limits.until end returning n`, [k, minutes]);
  if (r.n > max) throw new Err(429, 'Zu viele Versuche. Bitte warte ein paar Minuten.');
}
async function tidy() {
  await q(`update trips set state='ended',closed=now(),lat=null,lng=null,acc=null,pos_at=null where state in ('active','help') and due<now()-interval '4 hours'`);
  await q(`delete from trips where closed<now()-interval '1 day'`);
  await q(`with x as (delete from id_images where created<now()-interval '30 days' returning user_id)
    update users set status='new' where status='pending' and id in (select user_id from x)`);
  await q('delete from sessions where expires<now()');
  await q('delete from limits where until<now()');
}
async function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Err(415, 'Falsches Format.');
  let b = req.body;
  if (b === undefined) { const parts = []; let n = 0; for await (const c of req) { n += c.length; if (n > 4e6) throw new Err(413, 'Zu groß.'); parts.push(c); } b = Buffer.concat(parts).toString(); }
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { throw new Err(400, 'Falsches Format.'); } }
  if (!b || typeof b !== 'object') throw new Err(400, 'Falsches Format.');
  return b;
}
const cookie = (req, n) => (req.headers.cookie || '').split(/; */).find(c => c.startsWith(n + '='))?.slice(n.length + 1);
const secure = process.env.VERCEL ? ' Secure;' : '';
const setCookie = (res, n, v, days) => res.setHeader('Set-Cookie', `${n}=${v}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${days * 86400}`);
async function login(res, userId) {
  const t = token(), days = userId ? 30 : 1;
  await q(`insert into sessions values($1,$2,$3,now()+make_interval(days=>$4))`, [sha(t), userId, !userId, days]);
  setCookie(res, userId ? 'sid' : 'adm', t, days);
}
async function user(req) {
  const t = cookie(req, 'sid');
  const u = t && await one('select u.* from sessions s join users u on u.id=s.user_id where s.hash=$1 and s.expires>now() and not s.admin', [sha(t)]);
  if (!u) throw new Err(401, 'Bitte logg dich ein.');
  return u;
}
async function admin(req) {
  const t = cookie(req, 'adm');
  if (!t || !await one('select 1 from sessions where hash=$1 and admin and expires>now()', [sha(t)])) throw new Err(401, 'Bitte logg dich ein.');
}
const LIVE = `state in ('active','help') and due>now()-interval '4 hours'`;
async function me(u) {
  const t = await one(`select id,token,state,due,started,extract(epoch from now()-pos_at)::int age from trips where user_id=$1 and ${LIVE}`, [u.id]);
  const trip = t && { token: open(t.token, u.id).toString(), state: t.state, due: t.due, started: t.started, age: t.age,
    watchers: (await q(`select name, seen>now()-interval '40 seconds' as here from watchers where trip_id=$1 order by seen desc limit 20`, [t.id])) };
  return { name: u.name, email: u.email, status: u.status, reason: u.reason, trip: trip || null, now: new Date() };
}
async function watched(req, b) {
  const t = str(b.token, 64);
  const r = t && await one(`select t.*,u.name,extract(epoch from now()-t.pos_at)::int age,(t.due<now()) late,(${LIVE}) live
    from trips t join users u on u.id=t.user_id where t.hash=$1`, [sha(t)]);
  if (!r) throw new Err(404, 'Dieser Link ist nicht mehr gültig.');
  return r;
}

const routes = {
  'POST register': async (req, res, ip) => {
    const b = await body(req);
    const email = str(b.email, 200).toLowerCase(), name = str(b.name, 40), pw = typeof b.password === 'string' ? b.password : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Err(400, 'Bitte prüfe deine E-Mail-Adresse.');
    if (!name) throw new Err(400, 'Wie heißt du? Dein Vorname reicht.');
    if (pw.length < 10 || pw.length > 200) throw new Err(400, 'Das Passwort braucht mindestens 10 Zeichen.');
    if (b.woman !== true) throw new Err(400, 'Bisgleich ist nur für Frauen ab 18.');
    await limit('register', ip, 10, 60);
    const u = await one('insert into users(email,name,pass) values($1,$2,$3) on conflict(email) do nothing returning *', [email, name, await hashPw(pw)]);
    if (!u) throw new Err(409, 'Mit dieser E-Mail gibt es schon ein Konto. Logg dich ein.');
    await login(res, u.id); return me(u);
  },
  'POST login': async (req, res, ip) => {
    const b = await body(req), email = str(b.email, 200).toLowerCase(), pw = typeof b.password === 'string' ? b.password.slice(0, 200) : '';
    await limit('login-ip', ip, 30, 15); await limit('login', ip + '|' + email, 8, 15);
    const u = await one('select * from users where email=$1', [email]);
    if (!await checkPw(pw, u?.pass || DUMMY) || !u) throw new Err(401, 'E-Mail oder Passwort stimmt nicht.');
    await login(res, u.id); return me(u);
  },
  'POST logout': async (req, res) => { const t = cookie(req, 'sid'); if (t) await q('delete from sessions where hash=$1', [sha(t)]); setCookie(res, 'sid', '', 0); return {}; },
  'GET me': async req => me(await user(req)),
  'POST delete': async (req, res) => { const u = await user(req); await body(req); await q('delete from users where id=$1', [u.id]); setCookie(res, 'sid', '', 0); return {}; },
  'POST id': async req => {
    const u = await user(req), b = await body(req);
    if (!['new', 'rejected'].includes(u.status)) throw new Err(409, 'Dein Ausweis liegt schon vor.');
    if (b.consent !== true) throw new Err(400, 'Bitte stimme der Prüfung zu.');
    await limit('id', u.id, 10, 60);
    const img = Buffer.from(typeof b.image === 'string' ? b.image : '', 'base64');
    if (img.length < 1000 || img.length > 2e6 || img.readUIntBE(0, 3) !== 0xffd8ff) throw new Err(400, 'Dieses Bild konnten wir nicht lesen.');
    const r = await one(`with x as (update users set status='pending',reason=null where id=$1 and status in ('new','rejected') returning id)
      insert into id_images(user_id,data) select id,$2 from x on conflict(user_id) do update set data=excluded.data,created=now() returning user_id`, [u.id, seal(img, u.id)]);
    if (!r) throw new Err(409, 'Dein Ausweis liegt schon vor.');
    return me({ ...u, status: 'pending', reason: null });
  },
  'POST trip': async req => {
    const u = await user(req), b = await body(req), m = Number(b.minutes);
    if (u.status !== 'approved') throw new Err(403, 'Dein Konto ist noch nicht bestätigt.');
    if (!Number.isInteger(m) || m < 5 || m > 180) throw new Err(400, 'Bitte wähle eine Dauer.');
    await tidy();
    const t = token();
    await q(`insert into trips(user_id,hash,token,due) select id,$2,$3,now()+make_interval(mins=>$4) from users where id=$1 and status='approved'
      on conflict do nothing`, [u.id, sha(t), seal(Buffer.from(t), u.id), m]);
    return me(u);
  },
  'POST position': async req => {
    const u = await user(req), b = await body(req), { lat, lng } = b, age = Math.max(0, Math.min(3600, Number(b.age) || 0));
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180) || typeof lat !== 'number' || typeof lng !== 'number') throw new Err(400, 'Ungültiger Standort.');
    await q(`update trips set lat=$2,lng=$3,acc=$4,pos_at=now()-make_interval(secs=>$5) where user_id=$1 and ${LIVE}
      and (pos_at is null or pos_at<now()-make_interval(secs=>$5))`, [u.id, lat, lng, Math.min(1e5, Math.max(0, Number(b.acc) || 0)), age]);
    return me(u);
  },
  'POST state': async req => {
    const u = await user(req), b = await body(req);
    if (b.state === 'arrived') await q(`update trips set state='arrived',closed=now(),lat=null,lng=null,acc=null,pos_at=null where user_id=$1 and state in ('active','help')`, [u.id]);
    else if (b.state === 'help' || b.state === 'active') await q(`update trips set state=$2 where user_id=$1 and ${LIVE}`, [u.id, b.state]);
    else throw new Err(400, 'Unbekannter Status.');
    return me(u);
  },
  'POST extend': async req => { const u = await user(req); await body(req); await q(`update trips set due=greatest(due,now())+interval '10 minutes' where user_id=$1 and ${LIVE} and due<now()+interval '3 hours'`, [u.id]); return me(u); },

  /* Begleitung: kein Konto, nur der Link */
  'POST watch': async (req, res, ip) => {
    const b = await body(req), t = await watched(req, b);
    const id = str(b.id, 40), name = str(b.name, 30);
    if (t.live && id && name) {
      await limit('watch', ip, 600, 10);
      await q(`insert into watchers select $1::uuid,$2::text,$3::text where (select count(*) from watchers where trip_id=$1::uuid)<20 or exists(select 1 from watchers where trip_id=$1::uuid and id=$2::text)
        on conflict(trip_id,id) do update set seen=now(),name=excluded.name`, [t.id, sha(id), name]);
    }
    const state = t.live ? t.state : t.state === 'arrived' ? 'arrived' : 'ended';
    return { name: t.name, state, due: t.due, late: t.live && t.late, closed: t.closed, now: new Date(),
      pos: t.live && t.lat !== null ? { lat: t.lat, lng: t.lng, acc: t.acc, age: t.age } : null };
  },

  'POST admin/login': async (req, res, ip) => {
    const b = await body(req); await limit('admin', ip, 8, 15); await limit('admin-all', '', 60, 60);
    const pw = process.env.ADMIN_PASSWORD || '';
    if (pw.length < 16 || typeof b.password !== 'string' || !same(b.password, pw)) throw new Err(401, 'Das Passwort stimmt nicht.');
    await login(res, null); return {};
  },
  'POST admin/logout': async (req, res) => { const t = cookie(req, 'adm'); if (t) await q('delete from sessions where hash=$1', [sha(t)]); setCookie(res, 'adm', '', 0); return {}; },
  'GET admin/users': async req => {
    await admin(req); await tidy();
    return { pending: await q(`select u.id,u.name,u.email,i.created from users u join id_images i on i.user_id=u.id where u.status='pending' order by i.created limit 100`),
      approved: await q(`select id,name,email,decided from users where status='approved' order by decided desc limit 500`) };
  },
  'GET admin/image': async (req, res) => {
    await admin(req);
    const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
    const r = /^[0-9a-f-]{36}$/.test(id) && await one('select data from id_images where user_id=$1', [id]);
    if (!r) throw new Err(404, 'Kein Bild.');
    res.setHeader('Content-Type', 'image/jpeg'); res.end(open(r.data, id)); return null;
  },
  'POST admin/decide': async req => {
    await admin(req);
    const b = await body(req), id = str(b.id, 36);
    if (!/^[0-9a-f-]{36}$/.test(id) || typeof b.ok !== 'boolean') throw new Err(400, 'Ungültig.');
    const reason = b.ok ? null : str(b.reason, 200) || 'Wir konnten dich damit nicht bestätigen.';
    /* Entscheidung und Löschen des Ausweises in einem Schritt */
    const r = await one(`with u as (update users set status=$2,reason=$3,decided=now() where id=$1 and status=any($4) returning id),
      d as (delete from id_images where user_id in (select id from u)),
      t as (update trips set state='ended',closed=now(),lat=null,lng=null,acc=null,pos_at=null where not $5 and user_id in (select id from u) and state in ('active','help'))
      select id from u`, [id, b.ok ? 'approved' : 'rejected', reason, b.ok ? ['pending'] : ['pending', 'approved'], b.ok]);
    if (!r) throw new Err(409, 'Hier ist schon entschieden.');
    return {};
  },
  'GET cron': async req => {
    if (!process.env.CRON_SECRET || !same(req.headers.authorization || '', 'Bearer ' + process.env.CRON_SECRET)) throw new Err(401, 'Nein.');
    await tidy(); return {};
  }
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const send = (code, data) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(data)); };
  try {
    const url = new URL(req.url, 'http://x');
    const path = url.pathname.replace(/^\/api\/?/, '').replace(/^index$/, '') || url.searchParams.get('p') || '';
    const run = Object.hasOwn(routes, `${req.method} ${path}`) && routes[`${req.method} ${path}`];
    if (!run) throw new Err(404, 'Nicht gefunden.');
    if (req.method === 'POST') { let host; try { host = new URL(req.headers.origin).host; } catch {} if (host !== req.headers.host) throw new Err(403, 'Nicht erlaubt.'); }
    await init();
    const out = await run(req, res, req.headers['x-real-ip'] || req.socket?.remoteAddress || '');
    if (out) send(200, out);
  } catch (e) {
    if (e instanceof Err) return send(e.code, { error: e.message });
    console.error(e.message);
    send(500, { error: 'Da ist etwas schiefgelaufen. Bitte versuch es noch einmal.' });
  }
}
