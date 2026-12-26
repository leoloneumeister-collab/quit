// The Friends tab and the live match against another person.
import { newMatch, advance, inOrder, mirror, flipEvent } from './netplay.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } };

export function createOnline({ deck, onStart, onChange }) {
  let token = read('cb-token'), me = null, board = null, invite = null, message = '', busy = false, available = null;
  let code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();

  async function api(action, data) {
    const r = await fetch('/api/game', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, token, ...data }) });
    const j = await r.json();
    if (!r.ok) { if (r.status === 401 && token) { token = null; me = null; write('cb-token', null); } throw new Error(j.error); }
    return j;
  }
  async function refresh() {
    try {
      board = (await api('leaderboard')).top; available = true;
      if (token) me = await api('me');
    } catch (e) { if (available === null) available = false; else message = e.message; }
    onChange();
  }
  async function attempt(fn) {
    if (busy) return;
    busy = true; message = '';
    try { await fn(); } catch (e) { message = e.message || 'No connection'; }
    busy = false; onChange();
  }

  function view() {
    if (available === null) return '<p class="note">Connecting…</p>';
    if (!available) return '<h2>Play with friends</h2><p class="note">This copy of the game is offline. Friend matches and the leaderboard work on the online version.</p>';
    const table = `<h2>Leaderboard</h2><div class="board">${board.length ? board.map((p, i) => `<div class="${me && p.name === me.name ? 'me' : ''}"><b>${i + 1}</b><span>${esc(p.name)}</span><small>${p.wins}W ${p.losses}L</small><b>${p.points}</b></div>`).join('') : '<p class="note">Nobody yet.</p>'}</div>`;
    const note = message ? `<p class="note warn">${esc(message)}</p>` : '';
    if (!me) return `<h2>Log in</h2><form id="login"><input name="name" placeholder="Player name" autocomplete="username" maxlength="16"><input name="password" type="password" placeholder="Password (6+)" autocomplete="current-password">
      <button class="big wide" data-net="login">Log in</button><button class="wide alt" data-net="register">Create account</button></form><p class="note">Pick a nickname, not your real name. It shows on the leaderboard.</p>${note}${table}`;
    return `<h2>${esc(me.name)} <small>${me.points} points · ${me.wins}W ${me.losses}L</small></h2>${note}
      ${code && !invite ? `<button class="big wide" data-net="join">Join match ${esc(code)}</button>` : ''}
      ${invite ? `<div class="invite"><small>Your invite code</small><b>${invite}</b><p>Waiting for your friend…</p></div><button class="big wide" data-net="share">Send invite</button><button class="wide alt" data-net="cancel">Cancel</button>`
        : `<button class="big wide" data-net="create">Invite a friend</button><form id="join"><input name="code" placeholder="Friend's code" maxlength="6" autocapitalize="characters"><button class="wide alt" data-net="code">Join</button></form>`}
      <p class="note">Friend matches use level 1 cards for both players, so only skill and deck count.</p>${table}<button class="wide alt" data-net="logout">Log out</button>`;
  }

  async function waitForFriend(c) {
    while (invite === c) {
      try { const r = await api('poll', { code: c, since: 0 }); if (!r.waiting && invite === c) return begin(c, r); } catch { /* keep waiting */ }
      await new Promise(f => setTimeout(f, 2000));
    }
  }
  function begin(c, r) {
    invite = null; code = '';
    onStart(session(c, r));
  }
  const share = async () => {
    const url = `${location.origin}/?room=${invite}`;
    try { await (navigator.share ? navigator.share({ title: 'Berlin Fights', text: 'Fight me!', url }) : navigator.clipboard.writeText(url)); if (!navigator.share) message = 'Link copied'; }
    catch { message = url; }
    onChange();
  };

  // one live match
  function session(c, first) {
    const team = first.team, room = first.room, cmds = [], cache = new WeakMap(), events = [];
    let offset = first.now - Date.now(), match = newMatch(room), stopped = false, timer = 0, beats = 0, newest = 0, result = null;
    const serverTick = () => (Date.now() + offset - room.startAt) * 60 / 1000;
    const collect = g => { for (const e of g.events) events.push(team ? flipEvent(e) : e); g.events.length = 0; };
    async function poll() {
      try {
        const sent = Date.now(), r = await api('poll', { code: c, since: cmds.length, beat: beats++ % 6 === 0 });
        offset += (r.now - (sent + Date.now()) / 2 - offset) * 0.2;
        newest = Math.max(newest, (r.now - room.startAt) * 60 / 1000);
        if (r.cmds.length) {
          const late = r.cmds.some(x => x.tick < match.tick);
          cmds.push(...r.cmds);
          if (late) match = advance(newMatch(room), inOrder(cmds), match.tick);   // replay so both phones agree again
          else match.next = inOrder(cmds).filter(x => x.tick < match.tick).length;
        }
      } catch { /* try again */ }
      if (!stopped) timer = setTimeout(poll, 400);
    }
    poll();
    return {
      team, names: room.names,
      get game() { return match.g; },
      get countdown() { return Math.max(0, Math.ceil((room.startAt - Date.now() - offset) / 1000)); },
      get lagging() { return serverTick() - match.tick > 120; },
      // run the match up to just behind the server's clock, but never far past what we have heard
      update() {
        const goal = Math.min(Math.floor(serverTick()) - 12, Math.floor(newest) + 60);
        if (goal > match.tick) advance(match, inOrder(cmds), Math.min(goal, match.tick + 600), collect);
        return events.splice(0);
      },
      view: () => (team ? mirror(cache, match.g) : match.g),
      play(slot, x, z) { api('cmd', { code: c, slot, x: team ? -x : x, z: team ? -z : z }).catch(() => {}); },
      leave() { api('cmd', { code: c, kind: 'leave' }).then(() => new Promise(f => setTimeout(f, 800))).then(() => this.finish()).catch(() => {}); this.stop(); },
      async finish() {
        if (result) return result;
        for (let i = 0; i < 6; i++) {
          try { const r = await api('finish', { code: c }); if (!r.pending) { me = r.me; refresh(); return (result = r); } } catch { /* retry */ }
          await new Promise(f => setTimeout(f, 700));
        }
        return null;
      },
      stop() { stopped = true; clearTimeout(timer); },
    };
  }

  function click(what, el) {
    const form = el.closest('form'), field = n => form.elements[n].value.trim();
    if (what === 'login' || what === 'register') attempt(async () => {
      const r = await api(what, { name: field('name'), password: form.elements.password.value });
      token = r.token; me = r.me; write('cb-token', token); board = (await api('leaderboard')).top;
    });
    if (what === 'logout') { token = null; me = null; invite = null; write('cb-token', null); onChange(); }
    if (what === 'create') attempt(async () => { invite = (await api('create', { deck: deck() })).code; waitForFriend(invite); });
    if (what === 'cancel') { invite = null; onChange(); }
    if (what === 'share') share();
    if (what === 'join' || what === 'code') attempt(async () => {
      const c = (what === 'code' ? field('code') : code).toUpperCase();
      const r = await api('join', { code: c, deck: deck() });
      begin(c, r);
    });
  }
  return { view, click, refresh, get invited() { return !!code; } };
}
