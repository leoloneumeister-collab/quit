// Everything between matches: cards, upgrades, chests, currencies, daily rewards, quests. No DOM.
// Coins and diamonds are only ever earned by playing: there is no real-money purchase.
import { CARDS, DECK } from './sim.js';

export const rarity = id => (CARDS[id].cost <= 3 ? 'common' : CARDS[id].cost === 4 ? 'rare' : 'epic');
export const MAX = 9;
export const NEED = [2, 4, 8, 16, 30, 50, 80, 120];                 // copies for the next level
export const PRICE = [50, 120, 250, 500, 900, 1500, 2400, 3600];    // coins for the next level
export const CHESTS = {
  wood:   { name: 'Kiez Chest',   icon: '📦', coins: [40, 80],   gems: [0, 2],   stacks: 2, copies: [2, 4],  odds: { common: 75, rare: 20, epic: 5 },  buy: 20 },
  silver: { name: 'Spree Chest',  icon: '🧰', coins: [120, 220], gems: [2, 5],   stacks: 3, copies: [3, 7],  odds: { common: 60, rare: 28, epic: 12 }, buy: 60 },
  gold:   { name: 'Golden Bear',  icon: '👑', coins: [350, 600], gems: [6, 12],  stacks: 4, copies: [5, 12], odds: { common: 45, rare: 33, epic: 22 }, buy: 150 },
};
export const DISTRICTS = [[0, 'Wedding'], [150, 'Neukölln'], [350, 'Friedrichshain'], [600, 'Kreuzberg'], [900, 'Prenzlauer Berg'], [1300, 'Mitte']];
export const DAILY = [{ coins: 100 }, { gems: 10 }, { coins: 200 }, { chest: 'wood' }, { gems: 20 }, { coins: 400 }, { chest: 'gold' }];
const QUESTS = [
  { id: 'play', text: 'Play 3 matches', goal: 3, coins: 120 },
  { id: 'win', text: 'Win a match', goal: 1, gems: 10 },
  { id: 'deploy', text: 'Send 25 cards into battle', goal: 25, coins: 150 },
  { id: 'crown', text: 'Take 4 crowns', goal: 4, gems: 8 },
  { id: 'open', text: 'Open 2 chests', goal: 2, coins: 100 },
  { id: 'upgrade', text: 'Upgrade a card', goal: 1, gems: 6 },
];

const between = (rand, [a, b]) => a + Math.floor(rand() * (b - a + 1));

export function fresh() {
  const cards = {};
  for (const id of [...DECK, 'doner', 'punk', 'boar', 'fox']) cards[id] = { lvl: 1, copies: 0 };
  return { v: 1, coins: 200, gems: 30, trophies: 0, best: 0, xp: 0, wins: 0, games: 0, streak: 0, cards, deck: DECK.slice(),
    chests: [{ type: 'silver' }], daily: { day: '', n: 0 }, quests: { day: '', list: [] } };
}
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayBefore = key => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };

export function refreshQuests(s, today) {
  if (s.quests.day === today) return;
  const seed = [...today].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  s.quests = { day: today, list: [0, 1, 2].map(i => ({ id: QUESTS[(seed + i * 2 + (i === 2)) % QUESTS.length].id, n: 0, claimed: false })) };
  const seen = new Set(); // never the same quest twice
  for (const q of s.quests.list) { while (seen.has(q.id)) q.id = QUESTS[(QUESTS.findIndex(x => x.id === q.id) + 1) % QUESTS.length].id; seen.add(q.id); }
}
export const questInfo = id => QUESTS.find(q => q.id === id);
export function progress(s, id, n = 1) { for (const q of s.quests.list) if (q.id === id) q.n = Math.min(questInfo(id).goal, q.n + n); }
export function claimQuest(s, i) {
  const q = s.quests.list[i], info = q && questInfo(q.id);
  if (!q || q.claimed || q.n < info.goal) return null;
  q.claimed = true; s.coins += info.coins || 0; s.gems += info.gems || 0;
  const all = s.quests.list.every(x => x.claimed);
  if (all) s.chests.push({ type: 'silver', why: 'All quests done' });
  return { ...info, chest: all ? 'silver' : null };
}

export const dailyReady = (s, today) => s.daily.day !== today;
export function claimDaily(s, today, rand = Math.random) {
  if (!dailyReady(s, today)) return null;
  s.daily.n = s.daily.day === dayBefore(today) ? s.daily.n + 1 : 0;   // a missed day restarts the week
  s.daily.day = today;
  const r = DAILY[s.daily.n % 7];
  s.coins += r.coins || 0; s.gems += r.gems || 0;
  return { ...r, loot: r.chest ? open(s, r.chest, rand) : null };
}

function open(s, type, rand) {
  const c = CHESTS[type], loot = { type, coins: between(rand, c.coins), gems: between(rand, c.gems), cards: [] };
  const all = Object.keys(CARDS);
  for (let i = 0; i < c.stacks; i++) {
    let roll = rand() * 100, tier = 'epic';
    for (const k of ['common', 'rare', 'epic']) { if (roll < c.odds[k]) { tier = k; break; } roll -= c.odds[k]; }
    let pool = all.filter(id => rarity(id) === tier && !loot.cards.some(x => x.id === id));
    const locked = pool.filter(id => !s.cards[id]);
    if (i === 0 && locked.length) pool = locked;                      // every chest tends to bring someone new
    const id = pool[Math.floor(rand() * pool.length)];
    const isNew = !s.cards[id];
    const n = Math.max(1, Math.round(between(rand, c.copies) / (tier === 'epic' ? 2 : 1)));
    if (isNew) s.cards[id] = { lvl: 1, copies: 0 };
    s.cards[id].copies += n;
    loot.cards.push({ id, n, isNew });
  }
  s.coins += loot.coins; s.gems += loot.gems;
  return loot;
}
export function openChest(s, i, rand = Math.random) {
  const chest = s.chests[i];
  if (!chest) return null;
  s.chests.splice(i, 1); progress(s, 'open');
  return open(s, chest.type, rand);
}
export function buyChest(s, type, rand = Math.random) {
  if (s.gems < CHESTS[type].buy) return null;
  s.gems -= CHESTS[type].buy; progress(s, 'open');
  return open(s, type, rand);
}

export function canUpgrade(s, id) {
  const c = s.cards[id];
  return !!c && c.lvl < MAX && c.copies >= NEED[c.lvl - 1] && s.coins >= PRICE[c.lvl - 1];
}
export function upgrade(s, id) {
  if (!canUpgrade(s, id)) return false;
  const c = s.cards[id];
  s.coins -= PRICE[c.lvl - 1]; c.copies -= NEED[c.lvl - 1]; c.lvl++;
  s.xp += 20 * c.lvl; progress(s, 'upgrade');
  return true;
}
export const playerLevel = s => 1 + Math.floor(Math.sqrt(s.xp / 60));
export const district = trophies => DISTRICTS.filter(d => trophies >= d[0]).pop()[1];

export function toggleDeck(s, id) {
  if (!s.cards[id]) return false;
  const i = s.deck.indexOf(id);
  if (i >= 0) s.deck.splice(i, 1);
  else if (s.deck.length < 8) s.deck.push(id);
  else return false;
  return true;
}
export const levelsOf = s => Object.fromEntries(Object.entries(s.cards).map(([id, c]) => [id, c.lvl]));

// the rival draws 8 from all cards, with something for the air and something sturdy, at your average level
export function rival(s, rand = Math.random) {
  const all = Object.keys(CARDS), deck = [];
  const take = filter => { const pool = all.filter(id => !deck.includes(id) && filter(CARDS[id], id)); deck.push(pool[Math.floor(rand() * pool.length)]); };
  take(c => c.air); take(c => c.air); take(c => !c.spell && c.hp >= 900);
  while (deck.length < 8) take(c => !c.spell || !deck.includes('zap'));
  const avg = Math.max(1, Math.round(s.deck.reduce((a, id) => a + s.cards[id].lvl, 0) / s.deck.length));
  return { deck, levels: Object.fromEntries(deck.map(id => [id, avg])) };
}

export const CROWN_GOAL = 10, STREAK_GOAL = 3, PLAY_GOAL = 5;
// chests earned on top of the win chest; these never get lost to full slots
function bonus(s, list, type, why) { s.chests.push({ type, why }); list.push({ type, why }); }

// called once when a match ends
export function finishMatch(s, { winner, crowns, played }, rand = Math.random) {
  const won = winner === 0, lost = winner === 1, before = district(s.trophies), bestBefore = s.best;
  s.games++; if (won) s.wins++;
  s.streak = won ? s.streak + 1 : 0;
  const r = { won, trophies: won ? 30 : lost ? -Math.min(15, s.trophies) : 0, coins: (won ? 60 : 20) + crowns * 10 + (won ? Math.min(5, s.streak) * 10 : 0), xp: won ? 30 : 12, chest: null, district: null };
  s.trophies += r.trophies; s.best = Math.max(s.best, s.trophies); s.coins += r.coins; s.xp += r.xp;
  if (won && s.chests.length < 4) {
    const roll = rand(), type = roll < 0.1 ? 'gold' : roll < 0.4 ? 'silver' : 'wood';
    s.chests.push({ type }); r.chest = type;
  }
  if (district(s.trophies) !== before && won) r.district = district(s.trophies);
  r.bonus = [];
  const crownsBefore = s.crowns || 0; s.crowns = crownsBefore + crowns;
  if (Math.floor(s.crowns / CROWN_GOAL) > Math.floor(crownsBefore / CROWN_GOAL)) bonus(s, r.bonus, 'silver', `${CROWN_GOAL} crowns`);
  if (won && s.streak % STREAK_GOAL === 0) bonus(s, r.bonus, 'silver', `${STREAK_GOAL} wins in a row`);
  if (s.games % PLAY_GOAL === 0) bonus(s, r.bonus, 'wood', `${PLAY_GOAL} matches played`);
  if (playerLevel(s) > playerLevel({ xp: s.xp - r.xp })) bonus(s, r.bonus, 'wood', `Player level ${playerLevel(s)}`);
  if (district(s.best) !== district(bestBefore)) bonus(s, r.bonus, 'gold', `Reached ${district(s.best)}`);
  progress(s, 'play'); if (won) progress(s, 'win'); progress(s, 'crown', crowns); progress(s, 'deploy', played);
  return r;
}
