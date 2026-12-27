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

  // Drop non-explicit photos into /photos and list them here, e.g. 'photos/1.jpg'.
  // The first one also goes on the big 3D card.
  photos: ['', '', '', '', '', ''],

  cards: [
    { title: 'First Date', rarity: 'Sweet', price: 200, colors: ['#ff7ab6', '#7a5cff'] },
    { title: 'Movie Night', rarity: 'Rare', price: 500, colors: ['#5ce1e6', '#5b4bff'] },
    { title: 'Golden Hour', rarity: 'Legendary', price: 1200, colors: ['#ffd36e', '#ff5d8f'] },
  ],

  // Fixed rate, shown next to every price. No bonus tiers that blur the real cost.
  coinsPerEuro: 100,

  // Required in Germany/EU before going live.
  imprintUrl: '',
  privacyUrl: '',
};
