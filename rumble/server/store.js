// Upstash Redis over its REST address on Vercel; a plain in-memory copy for local tests.
export function redisStore(url, token) {
  const run = async (...cmd) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error('storage error');
    return j.result;
  };
  const ex = ttl => (ttl ? ['EX', ttl] : []);
  return {
    get: async k => JSON.parse(await run('GET', k)),
    set: (k, v, ttl) => run('SET', k, JSON.stringify(v), ...ex(ttl)),
    setNew: async (k, v, ttl) => (await run('SET', k, JSON.stringify(v), 'NX', ...ex(ttl))) === 'OK',
    push: async (k, v, ttl) => { await run('RPUSH', k, JSON.stringify(v)); await run('EXPIRE', k, ttl); },
    range: async (k, from) => (await run('LRANGE', k, from, -1)).map(s => JSON.parse(s)),
    rank: (k, score, member) => run('ZADD', k, score, member),
    top: async (k, n) => { const a = await run('ZRANGE', k, 0, n - 1, 'REV', 'WITHSCORES'); return Array.from({ length: a.length / 2 }, (_, i) => [a[i * 2], Number(a[i * 2 + 1])]); },
    hit: async (k, ttl) => { const n = await run('INCR', k); if (n === 1) await run('EXPIRE', k, ttl); return n; },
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
