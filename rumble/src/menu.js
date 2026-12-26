// The screens between matches.
import { CARDS } from './sim.js';
import { TIPS } from './roster.js';
import { ABILITY, POWER } from './abilities.js';
import { portrait, preview } from './preview.js';
import * as M from './meta.js';
import { openShow } from './chest.js';
import { createOnline } from './online.js';

export const BASE_TIP = { pips: '3 quick little fighters', brolly: 'Tough tank that soaks damage', slinger: 'Long range, also hits flyers', taxi: 'Fast, rams towers only',
  drones: '3 weak flying shooters', golem: 'Slow giant, hits towers only', hydrant: 'Water blasts hit ground groups', zap: 'Lightning from your towers, weaker on towers' };
export const tip = id => ABILITY[id].text;
const kind = id => BASE_TIP[id] || TIPS[CARDS[id].role];
export const icon = id => CARDS[id].spell ? '<em>⚡</em>' : `<img src="${portrait(id)}" alt="">`;

export function createMenu({ sound, onBattle, onDuel }) {
  const root = document.getElementById('menu'), body = document.getElementById('mBody'), modal = document.getElementById('modal');
  let tab = 'battle', filter = 'all', state = load();
  function load() {
    try { const s = JSON.parse(localStorage.getItem('clashberlin')); if (s && s.v === 1) { for (const id of Object.keys(s.cards)) if (!CARDS[id]) delete s.cards[id]; s.deck = s.deck.filter(id => s.cards[id]); return s; } } catch { /* no storage: play without saving */ }
    return M.fresh();
  }
  const save = () => { try { localStorage.setItem('clashberlin', JSON.stringify(state)); } catch { /* private mode */ } };
  function card(id, extra = '') {
    const c = CARDS[id], own = state.cards[id];
    const need = own && own.lvl < M.MAX ? M.NEED[own.lvl - 1] : 0;
    return `<button class="tile ${M.rarity(id)} ${own ? '' : 'locked'} ${extra}" data-card="${id}">
      <i>${c.cost}</i><b>${icon(id)}</b><span>${c.name}</span>
      ${own ? `<small>Lv ${own.lvl}</small><div class="bar"><div style="width:${need ? Math.min(100, own.copies / need * 100) : 100}%"></div></div>` : '<small>🔒 in chests</small>'}
      ${own && M.canUpgrade(state, id) ? '<u>⬆</u>' : ''}</button>`;
  }
  const deckStrip = () => `<div class="grid four">${state.deck.map(id => card(id)).join('')}${'<div class="tile empty">+</div>'.repeat(8 - state.deck.length)}</div>`;

  // don't repaint the Friends tab while someone is typing in it
  const net = createOnline({ deck: () => state.deck.slice(), onStart: onDuel, onChange: () => { if (tab === 'friends' && !root.hidden && !body.contains(document.activeElement?.closest('input'))) render(); } });
  const VIEWS = {
    friends: () => net.view(),
    battle() {
      const lvl = M.playerLevel(state), next = M.DISTRICTS.find(d => d[0] > state.trophies);
      return `<div class="hero"><h1>BERLIN<br>FIGHTS</h1>
        <p class="district">📍 ${M.district(state.trophies)}</p>
        <p>${next ? `${next[0] - state.trophies} 🏆 to ${next[1]}` : 'Top district. Hold it.'}</p>
        <button class="big" id="battle" ${state.deck.length === 8 ? '' : 'disabled'}>BATTLE</button>
        <p>${state.deck.length === 8 ? `Player level ${lvl} · ${state.wins} wins in ${state.games} matches${state.streak > 1 ? ` · 🔥 ${state.streak} streak` : ''}` : 'Your deck needs 8 cards. Go to Cards.'}</p></div>`;
    },
    cards() {
      const ids = Object.keys(CARDS).filter(id => filter === 'all' || (filter === 'owned') === !!state.cards[id]).sort((a, b) => !!state.cards[b] - !!state.cards[a] || CARDS[a].cost - CARDS[b].cost);
      const avg = state.deck.length ? (state.deck.reduce((a, id) => a + CARDS[id].cost, 0) / state.deck.length).toFixed(1) : '0';
      return `<h2>Your deck <small>${state.deck.length}/8 · avg mana ${avg}</small></h2>${deckStrip()}
        <h2>Collection <small>${Object.keys(state.cards).length}/${Object.keys(CARDS).length}</small></h2>
        <div class="chips">${['all', 'owned', 'locked'].map(f => `<button data-filter="${f}" class="${f === filter ? 'on' : ''}">${f}</button>`).join('')}</div>
        <div class="grid four">${ids.map(id => card(id, state.deck.includes(id) ? 'inDeck' : '')).join('')}</div>`;
    },
    chests() {
      const slots = Array.from({ length: Math.max(4, state.chests.length) }, (_, i) => {
        const c = state.chests[i];
        if (!c) return '<div class="slot empty">Win a match to fill this slot</div>';
        const info = M.CHESTS[c.type];
        return `<button class="slot" data-open="${i}"><b>${info.icon}</b><span>${info.name}</span><small>${c.why || 'OPEN'}</small></button>`;
      }).join('');
      const way = (text, have, goal, type) => `<div class="quest"><div><b>${text}</b><div class="bar"><div style="width:${have / goal * 100}%"></div></div><small>${have}/${goal}</small></div><span>${M.CHESTS[type].icon}</span></div>`;
      const next = M.DISTRICTS.find(d => d[0] > state.best);
      const ways = way('Crowns taken', (state.crowns || 0) % M.CROWN_GOAL, M.CROWN_GOAL, 'silver') + way('Wins in a row', state.streak % M.STREAK_GOAL, M.STREAK_GOAL, 'silver')
        + way('Matches played', state.games % M.PLAY_GOAL, M.PLAY_GOAL, 'wood') + way('All 3 daily quests', state.quests.list.filter(q => q.claimed).length, 3, 'silver')
        + (next ? way(`Reach ${next[1]}`, state.best, next[0], 'gold') : '');
      return `<h2>Your chests</h2><div class="grid two">${slots}</div><h2>Ways to earn chests <small>plus winning, player level ups and daily days 4 and 7</small></h2>${ways}<h2>Shop <small>diamonds are only earned by playing</small></h2>
        <div class="grid three">${Object.entries(M.CHESTS).map(([k, c]) => `<button class="slot" data-buy="${k}" ${state.gems < c.buy ? 'disabled' : ''}><b>${c.icon}</b><span>${c.name}</span><small>💎 ${c.buy}</small></button>`).join('')}</div>`;
    },
    daily() {
      const today = M.dayKey(), ready = M.dailyReady(state, today);
      const upto = ready ? (state.daily.day === M.dayKey(new Date(Date.now() - 86400000)) ? (state.daily.n + 1) % 7 : 0) : state.daily.n % 7;
      const label = r => r.coins ? `🪙 ${r.coins}` : r.gems ? `💎 ${r.gems}` : M.CHESTS[r.chest].icon;
      return `<h2>Daily reward</h2><div class="grid four">${M.DAILY.map((r, i) => `<div class="day ${i < upto || (!ready && i === upto) ? 'done' : ''} ${ready && i === upto ? 'today' : ''}"><small>Day ${i + 1}</small><b>${label(r)}</b></div>`).join('')}</div>
        <button class="big wide" id="claim" ${ready ? '' : 'disabled'}>${ready ? 'Claim today' : 'Come back tomorrow'}</button>
        <h2>Today's quests</h2>${state.quests.list.map((q, i) => { const info = M.questInfo(q.id), done = q.n >= info.goal;
          return `<div class="quest"><div><b>${info.text}</b><div class="bar"><div style="width:${q.n / info.goal * 100}%"></div></div><small>${q.n}/${info.goal} · ${info.coins ? `🪙 ${info.coins}` : `💎 ${info.gems}`}</small></div>
          <button data-quest="${i}" ${done && !q.claimed ? '' : 'disabled'}>${q.claimed ? '✓' : 'Claim'}</button></div>`; }).join('')}`;
    },
  };

  function render() {
    M.refreshQuests(state, M.dayKey());
    const badge = { daily: M.dailyReady(state, M.dayKey()) || state.quests.list.some(q => !q.claimed && q.n >= M.questInfo(q.id).goal),
      chests: state.chests.length > 0, cards: Object.keys(state.cards).some(id => M.canUpgrade(state, id)) };
    document.getElementById('wallet').innerHTML = `<span>⭐ ${M.playerLevel(state)}</span><span>🏆 ${state.trophies}</span><span>🪙 ${state.coins}</span><span>💎 ${state.gems}</span>`;
    body.innerHTML = VIEWS[tab]();
    for (const b of root.querySelectorAll('[data-tab]')) { b.classList.toggle('on', b.dataset.tab === tab); b.classList.toggle('dot', !!badge[b.dataset.tab]); }
    save();
  }

  let stopView = null;
  const still = () => { stopView?.(); stopView = null; };
  function popup(html) { still(); modal.innerHTML = `<div class="sheet">${html}</div>`; modal.hidden = false; }
  const close = () => { still(); modal.hidden = true; render(); };

  function detail(id) {
    const c = CARDS[id], own = state.cards[id], lvl = own?.lvl || 1, k = (1 + 0.08 * (lvl - 1)) * (POWER[id] || 1), up = own && lvl < M.MAX;
    const stats = c.spell ? [['Damage', Math.round(c.dmg * k)], ['Radius', c.area]]
      : [['Health', Math.round(c.hp * k)], ['Damage', Math.round(c.dmg * k)], ['Per second', Math.round(c.dmg * k / c.rate)], ['Range', c.range < 1 ? 'melee' : c.range], ['Speed', c.speed >= 2.5 ? 'fast' : c.speed >= 1.5 ? 'medium' : 'slow'], ['Count', c.count]];
    popup(`<div class="art ${M.rarity(id)}">${c.spell ? icon(id) : '<canvas id="view" width="420" height="420"></canvas>'}</div><h2>${c.name}</h2><p class="power">★ ${tip(id)}</p><p>${kind(id)} · ${M.rarity(id)} · ${c.cost} mana${own ? ` · Level ${lvl}` : ''}</p>
      <div class="stats">${stats.map(([n, v]) => `<div><small>${n}</small><b>${v}</b></div>`).join('')}</div>
      ${own ? `${up ? `<p>Cards ${own.copies}/${M.NEED[lvl - 1]}</p><button class="big wide" data-up="${id}" ${M.canUpgrade(state, id) ? '' : 'disabled'}>Upgrade 🪙 ${M.PRICE[lvl - 1]}</button>` : '<p>Max level</p>'}
      <button class="wide alt" data-deck="${id}" ${!state.deck.includes(id) && state.deck.length >= 8 ? 'disabled' : ''}>${state.deck.includes(id) ? 'Remove from deck' : state.deck.length >= 8 ? 'Deck full: remove one first' : 'Add to deck'}</button>` : '<p>🔒 Find this one in chests.</p>'}
      <button class="wide alt" data-close>Close</button>`);
    if (!c.spell) stopView = preview(document.getElementById('view'), id);
  }
  function showLoot(loot, title = M.CHESTS[loot.type].name) {
    still();
    openShow(modal, loot, { title, icon, sound, onDone: close });
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    e.preventDefault();
    const d = b.dataset;
    sound.start(); sound.play('pick');
    if (d.net) { b.blur(); return net.click(d.net, b); }
    if (d.tab) { tab = d.tab; body.scrollTop = 0; render(); if (tab === 'friends') net.refresh(); }
    else if (b.id === 'battle') onBattle();
    else if (d.filter) { filter = d.filter; render(); }
    else if (d.card) detail(d.card);
    else if ('close' in d) close();
    else if (d.up && M.upgrade(state, d.up)) { sound.play('win'); save(); detail(d.up); }
    else if (d.deck) { M.toggleDeck(state, d.deck); close(); }
    else if (d.open !== undefined) { const l = M.openChest(state, Number(d.open)); if (l) { save(); showLoot(l); } }
    else if (d.buy) { const l = M.buyChest(state, d.buy); if (l) { save(); showLoot(l); } }
    else if (b.id === 'claim') { const r = M.claimDaily(state, M.dayKey()); if (r) { save(); if (r.loot) showLoot(r.loot, 'Daily chest'); else { sound.play('win'); render(); } } }
    else if (d.quest !== undefined) { const r = M.claimQuest(state, Number(d.quest)); if (r) { sound.play(r.chest ? 'chest' : 'win'); render(); } }
  });
  return {
    show() { root.hidden = false; if (net.invited && !this.opened) { tab = 'friends'; net.refresh(); } this.opened = true; render(); },
    hide() { still(); root.hidden = true; modal.hidden = true; },
    get open() { return !root.hidden; },
    match(seed) { const r = M.rival(state); return { decks: [state.deck.slice(), r.deck], levels: [M.levelsOf(state), r.levels] }; },
    finish(result) { const r = M.finishMatch(state, result); save(); return r; },
  };
}
