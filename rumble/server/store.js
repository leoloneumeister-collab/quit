// Postgres (Neon on Vercel); a plain in-memory copy for local play.
// `query(text, params)` must resolve to an array of rows.
export function sqlStore(query) {
  let ready;
  const q = async (text, params) => {
    ready ||= (async () => {
      await query('CREATE TABLE IF NOT EXISTS kv (k text PRIMARY KEY, v jsonb NOT NULL, expires timestamptz)', []);
      await query('CREATE TABLE IF NOT EXISTS ranks (board text, member text, score int NOT NULL, PRIMARY KEY (board, member))', []);
      await query('DELETE FROM kv WHERE expires < now()', []);   // sweep old matches and logins
    })().catch(e => { ready = null; throw e; });
    await ready;
    return query(text, params);
  };
  const live = '(expires IS NULL OR expires > now())';
  const until = n => `CASE WHEN $${n}::int IS NULL THEN NULL ELSE now() + make_interval(secs => $${n}::int) END`;
  const put = 'ON CONFLICT (k) DO UPDATE SET v = excluded.v, expires = excluded.expires';
  return {
    get: async k => (await q(`SELECT v FROM kv WHERE k = $1 AND ${live}`, [k]))[0]?.v ?? null,
    set: async (k, v, ttl = null) => { await q(`INSERT INTO kv VALUES ($1, $2::jsonb, ${until(3)}) ${put}`, [k, JSON.stringify(v), ttl]); },
    // only if missing (or expired)
    setNew: async (k, v, ttl = null) => (await q(`INSERT INTO kv VALUES ($1, $2::jsonb, ${until(3)}) ${put} WHERE kv.expires < now() RETURNING k`, [k, JSON.stringify(v), ttl])).length > 0,
    // one row per list, appended in a single statement so two players can't overwrite each other
    push: async (k, v, ttl) => { await q(`INSERT INTO kv VALUES ($1, jsonb_build_array($2::jsonb), ${until(3)}) ON CONFLICT (k) DO UPDATE SET v = kv.v || excluded.v, expires = excluded.expires`, [k, JSON.stringify(v), ttl]); },
    range: async (k, from) => ((await q(`SELECT v FROM kv WHERE k = $1 AND ${live}`, [k]))[0]?.v ?? []).slice(from),
    rank: async (board, score, member) => { await q('INSERT INTO ranks VALUES ($1, $2, $3) ON CONFLICT (board, member) DO UPDATE SET score = excluded.score', [board, member, score]); },
    top: async (board, n) => (await q('SELECT member, score FROM ranks WHERE board = $1 ORDER BY score DESC, member LIMIT $2', [board, n])).map(r => [r.member, r.score]),
    // count tries inside a time window
    hit: async (k, ttl) => Number((await q(`INSERT INTO kv VALUES ($1, '1'::jsonb, ${until(2)}) ON CONFLICT (k) DO UPDATE SET
      v = CASE WHEN kv.expires < now() THEN '1'::jsonb ELSE to_jsonb((kv.v)::text::int + 1) END,
      expires = CASE WHEN kv.expires < now() THEN excluded.expires ELSE kv.expires END RETURNING v`, [k, ttl]))[0].v),
  };
}
export function memoryStore() {
  const kv = new Map(), lists = new Map(), ranks = new Map();
  const copy = v => (v === undefined ? null : JSON.parse(v));
  return {
    get: async k => copy(kv.get(k)),
    set: async (k, v) => { kv.set(k, JSON.stringify(v)); },
    setNew: async (k, v) => !kv.has(k) && !!kv.set(k, JSON.stringify(v)),
    push: async (k, v) => { (lists.get(k) || lists.set(k, []).get(k)).push(JSON.stringify(v)); },
    range: async (k, from) => (lists.get(k) || []).slice(from).map(s => JSON.parse(s)),
    rank: async (k, score, m) => { (ranks.get(k) || ranks.set(k, new Map()).get(k)).set(m, score); },
    top: async (k, n) => [...(ranks.get(k) || [])].sort((a, b) => b[1] - a[1]).slice(0, n),
    hit: async k => { const n = (copy(kv.get(k)) || 0) + 1; kv.set(k, String(n)); return n; },
  };
}
