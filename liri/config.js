// Everything she might want to change lives here.
export default {
  name: 'Liri',
  tagline: 'Solo, a little shy, a lot of romance.',
  about: 'Placeholder. Ask Liri for two or three sentences in her own words.',

  // Empty url = button shows "soon". Paste her real links.
  links: [
    { label: 'OnlyFans', url: '' },
    { label: 'Instagram', url: '' },
    { label: 'TikTok', url: '' },
  ],

  // Drop non-explicit photos or videos into /photos and list them here,
  // e.g. 'photos/1.jpg' or 'photos/dance.mp4'. The first photo also goes on the big 3D card.
  photos: ['', '', '', '', '', ''],

  // Her cosplay outfits. Names are placeholders: swap in her real ones and add a photo path.
  // price is in Liri Dollars, hearts is the free way to unlock.
  cards: [
    { id: 'cat', title: 'Cat Ears', emoji: '🐱', rarity: 'Sweet', price: 200, hearts: 300, photo: '', colors: ['#ff7ab6', '#7a5cff'] },
    { id: 'maid', title: 'Maid Café', emoji: '☕', rarity: 'Sweet', price: 200, hearts: 300, photo: '', colors: ['#5ce1e6', '#5b4bff'] },
    { id: 'witch', title: 'Little Witch', emoji: '🔮', rarity: 'Rare', price: 500, hearts: 800, photo: '', colors: ['#9b5cff', '#2b1160'] },
    { id: 'bunny', title: 'Bunny', emoji: '🐰', rarity: 'Rare', price: 500, hearts: 800, photo: '', colors: ['#ff9a8b', '#ff4f9e'] },
    { id: 'kimono', title: 'Kimono Bloom', emoji: '🌸', rarity: 'Rare', price: 500, hearts: 800, photo: '', colors: ['#ff6a88', '#7b2a6b'] },
    { id: 'angel', title: 'Golden Angel', emoji: '👼', rarity: 'Legendary', price: 1200, hearts: 2000, photo: '', colors: ['#ffd36e', '#ff5d8f'] },
  ],
  odds: { Sweet: 30, Rare: 12, Legendary: 4 },

  dailyHearts: 100,
  // Mini game: short and hard, with tight limits
  game: {
    seconds: 10,
    maxPerRound: 15,   // hearts
    dailyCap: 30,      // hearts per day from the game
    paidRounds: 5,     // after this many rounds a day it is practice only
    chestScore: 12,    // score needed for a chest, one chest per day
  },
  visitMilestones: [3, 7, 30],

  // Example bundles. items: [name, price in Liri Dollars]
  bundles: [
    { id: 'starter', title: 'Starter Set', discount: 0.15, items: [['Cat Ears card', 200], ['Maid Café card', 200]] },
    { id: 'cosplay', title: 'Cosplay Night', discount: 0.25, items: [['Three rare cards', 1500], ['Behind the scenes set', 800]] },
    { id: 'wardrobe', title: 'Full Wardrobe', discount: 0.35, items: [['All six cards', 3100], ['Three photo sets', 2400], ['Video set', 1500]] },
  ],

  // Fixed rate, shown next to every price. No bonus tiers that blur the real cost.
  coinsPerEuro: 100,

  // Required in Germany/EU before going live.
  imprintUrl: '',
  privacyUrl: '',
};
