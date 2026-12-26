// 42 more Berliners. Stats come from the role and the cost, so no card is hand-inflated.
const ROLE = {
  swarm:  c => ({ count: 3, hp: 75 * c, dmg: 20 * c, rate: 1.0, range: 0.5, speed: 2.2, r: 0.3 }),
  fighter:c => ({ count: 1, hp: 220 * c, dmg: 40 * c, rate: 1.2, range: 0.6, speed: 1.7, r: 0.45 }),
  tank:   c => ({ count: 1, hp: 340 * c, dmg: 30 * c, rate: 1.4, range: 0.6, speed: 1.2, r: 0.6 }),
  ranged: c => ({ count: 1, hp: 100 * c, dmg: 30 * c, rate: 1.1, range: 5, speed: 1.4, r: 0.4, shot: 'bolt', air: true }),
  splash: c => ({ count: 1, hp: 115 * c, dmg: 26 * c, rate: 1.5, range: 4, speed: 1.2, r: 0.5, shot: 'glob', splash: 1.6 }),
  runner: c => ({ count: 1, hp: 250 * c, dmg: 55 * c, rate: 1.4, range: 0.6, speed: 3.0, r: 0.55, towersOnly: true }),
  giant:  c => ({ count: 1, hp: 440 * c, dmg: 32 * c, rate: 1.8, range: 0.7, speed: 1.0, r: 0.8, towersOnly: true }),
  flyer:  c => ({ count: 1, hp: 80 * c, dmg: 23 * c, rate: 1.0, range: 2.0, speed: 2.2, r: 0.45, shot: 'bolt', air: true, flying: true }),
  flock:  c => ({ count: 3, hp: 29 * c, dmg: 10 * c, rate: 0.9, range: 1.6, speed: 2.6, r: 0.3, shot: 'bolt', air: true, flying: true }),
};
export const TIPS = { swarm: '3 quick little fighters', fighter: 'All-round brawler', tank: 'Tough, soaks damage', ranged: 'Long range, also hits flyers',
  splash: 'Hits ground groups', runner: 'Fast, attacks towers only', giant: 'Huge and slow, towers only', flyer: 'Flies and shoots', flock: '3 weak flyers that shoot' };

const h = (coat, pants, hat, hatColor, tool, more = {}) => ({ rig: 'human', coat, pants, hat, hatColor, tool, ...more });
const b = (color, belly, more = {}) => ({ rig: 'beast', color, belly, ...more });
const v = (kind, color, roof) => ({ rig: 'vehicle', kind, color, roof });
const f = (kind, color, accent) => ({ rig: 'flyer', kind, color, accent });

const LIST = [
  ['doner', 'Döner Chef', 3, 'fighter', h('#f4f1e8', '#2a2d3a', 'chef', '#ffffff', 'doner', { beard: '#2b1c12' })],
  ['punk', 'Kreuzberg Punk', 3, 'fighter', h('#24252e', '#8b1f2b', 'mohawk', '#ff2fa0', 'bat')],
  ['raver', 'Techno Raver', 3, 'swarm', h('#141418', '#141418', 'headphones', '#39ff9c', 'glowstick', { glasses: true })],
  ['bouncer', 'Door Boss', 5, 'tank', h('#101014', '#101014', 'none', '#000000', 'none', { wide: 1.4, beard: '#1a1a1a', glasses: true })],
  ['builder', 'Rubble Woman', 4, 'fighter', h('#5d7a9a', '#4a3f38', 'scarf', '#c94f3d', 'hammer')],
  ['drummer', 'Prussian Drummer', 3, 'swarm', h('#1f4fae', '#f1ead6', 'tall', '#14151c', 'drum')],
  ['guard', 'Grenadier', 4, 'ranged', h('#b7262f', '#f1ead6', 'tall', '#d9b23a', 'musket')],
  ['post', 'Postwoman', 2, 'ranged', h('#ffd21f', '#2a2d3a', 'cap', '#ffd21f', 'parcel')],
  ['sweep', 'Chimney Sweep', 3, 'fighter', h('#17181f', '#17181f', 'tophat', '#17181f', 'broom')],
  ['courier', 'Bike Courier', 3, 'runner', h('#2fd2e8', '#22242e', 'helmet', '#ff7a2a', 'parcel', { ride: 'bike' })],
  ['skater', 'Tempelhof Skater', 2, 'runner', h('#7ddc3f', '#3b4a7a', 'beanie', '#e8332a', 'none', { ride: 'board' })],
  ['painter', 'Street Artist', 4, 'splash', h('#9a6bff', '#2a2d3a', 'hood', '#6b3fc9', 'spray')],
  ['busker', 'Busker', 3, 'ranged', h('#a8603a', '#3b4a7a', 'cap', '#5a3a22', 'guitar', { beard: '#7a4a22' })],
  ['spaeti', 'Späti Owner', 4, 'splash', h('#3f8f5f', '#40342c', 'none', '#000000', 'bottle', { apron: '#e8e2d0', beard: '#2b1c12' })],
  ['baker', 'Schrippe Baker', 3, 'ranged', h('#f4f1e8', '#8a7a60', 'chef', '#f4f1e8', 'bread', { apron: '#c9973c' })],
  ['knight', 'Knight of Cölln', 5, 'tank', h('#aab2c4', '#5b6274', 'knight', '#aab2c4', 'sword', { shield: true })],
  ['jester', 'Court Jester', 2, 'swarm', h('#e8332a', '#ffd21f', 'jester', '#2fb45a', 'staff')],
  ['organ', 'Organ Grinder', 4, 'splash', h('#6a3f7a', '#2a2d3a', 'tophat', '#3a2a45', 'organ')],
  ['tourist', 'Lost Tourist', 2, 'fighter', h('#ff8fb0', '#c9b58a', 'cap', '#ffffff', 'camera', { pack: '#e8332a' })],
  ['worker', 'Road Worker', 4, 'fighter', h('#ff7a1a', '#3a3f4f', 'helmet', '#ffd21f', 'wrench')],
  ['fire', 'Firefighter', 5, 'splash', h('#a81f22', '#23242c', 'helmet', '#d8dde8', 'hose', { pack: '#ffd21f' })],
  ['police', 'Night Police', 3, 'fighter', h('#1d3a6e', '#14213f', 'cap', '#1d3a6e', 'bat')],
  ['prof', 'Professor', 4, 'ranged', h('#5a4a3a', '#3a3230', 'none', '#000000', 'book', { glasses: true, beard: '#e8e8f0' })],
  ['boxer', 'Wedding Boxer', 2, 'fighter', h('#f2c49c', '#e8332a', 'none', '#000000', 'gloves', { wide: 1.15 })],
  ['lady', 'White Lady', 4, 'flyer', h('#eef4ff', '#eef4ff', 'hood', '#dce8ff', 'lantern', { ghost: true })],
  ['boar', 'Wild Boar', 4, 'runner', b('#5a3f30', '#8a6a52', { tusks: true, mane: '#2e1f18' })],
  ['fox', 'City Fox', 2, 'runner', b('#e8701f', '#fff1dc', { size: 0.75, ears: 'pointy', tail: 'bushy' })],
  ['elephant', 'Zoo Elephant', 7, 'giant', b('#8d97ab', '#b3bccd', { size: 1.55, trunk: true, ears: 'huge', tusks: true })],
  ['hippo', 'Zoo Hippo', 6, 'tank', b('#8a6f8f', '#c9a2b8', { size: 1.3, snout: 'wide' })],
  ['dackel', 'Dachshund Pack', 2, 'swarm', b('#8a4a22', '#c9813f', { size: 0.55, long: true, ears: 'flop' })],
  ['raccoon', 'Raccoons', 3, 'swarm', b('#7c808c', '#d6d9e0', { size: 0.6, ears: 'pointy', tail: 'striped', mask: true })],
  ['bus', 'Double Decker', 6, 'giant', v('bus', '#ffd21f', '#f4f1e8')],
  ['ubahn', 'U-Bahn Car', 5, 'runner', v('tram', '#ffc400', '#2a2d3a')],
  ['rickshaw', 'Rickshaw', 2, 'runner', v('rickshaw', '#e8332a', '#2fd2e8')],
  ['truck', 'Wurst Truck', 5, 'splash', v('truck', '#e8332a', '#ffffff')],
  ['engine', 'Fire Engine', 6, 'tank', v('truck', '#c81e1e', '#c8ced9')],
  ['sweeper', 'Street Sweeper', 4, 'tank', v('car', '#ff7a1a', '#f4f1e8')],
  ['airlift', 'Raisin Bomber', 5, 'flyer', f('plane', '#aab4c4', '#2b4a72')],
  ['zeppelin', 'Zeppelin', 6, 'flyer', f('zeppelin', '#c9cfdc', '#8b93a8')],
  ['balloon', 'World Balloon', 4, 'flyer', f('balloon', '#2f7fe8', '#f4f1e8')],
  ['angel', 'Victory Angel', 5, 'flyer', f('angel', '#ffd23a', '#ffe680')],
  ['crows', 'Crow Gang', 3, 'flock', f('bird', '#23242e', '#ffb02e')],
  ['swans', 'Spree Swans', 4, 'flock', f('bird', '#f4f6ff', '#ff8a1f')],
];
export const ROSTER = Object.fromEntries(LIST.map(([id, name, cost, role, look]) => [id, { name, cost, role, look, ...ROLE[role](cost) }]));
