// cards.js — the spice catalogue of Pasar Pagi: four suits, the card pool,
// the three rival merchants of the campaign, and the seeded deck builder.
// Every card is a market good with a coin cost, a selling power, a suit and
// one small market trick. Suits are told apart by colour AND shape, so a
// contract can be read at thumbnail size: clove is a violet flower, nutmeg a
// round amber seed, pepper a red triangle cluster, cinnamon a teal scroll.

export const SUITS = {
  clove:    { id: 'clove',    name: 'Clove',    local: 'Cengkeh',     shape: 'flower',   color: '#b388ff', deep: '#5e35b1', ink: '#2a1650' },
  nutmeg:   { id: 'nutmeg',   name: 'Nutmeg',   local: 'Pala',        shape: 'seed',     color: '#ffb74d', deep: '#e65100', ink: '#4a2400' },
  pepper:   { id: 'pepper',   name: 'Pepper',   local: 'Lada',        shape: 'triangle', color: '#ef5350', deep: '#b71c1c', ink: '#4a0d0d' },
  cinnamon: { id: 'cinnamon', name: 'Cinnamon', local: 'Kayu Manis',  shape: 'scroll',   color: '#4db6ac', deep: '#00695c', ink: '#06332e' },
};
export const SUIT_IDS = Object.keys(SUITS);

// Market tricks, resolved the moment a card is placed on a stall.
export const EFFECTS = {
  none:    { label: '',               text: '' },
  harvest: { label: 'Panen · Harvest', text: 'Draw 1 card' },
  bargain: { label: 'Tawar · Bargain', text: 'Next card costs 1 less' },
  vault:   { label: 'Simpan · Vault',  text: 'Shield +3 capital' },
  fresh:   { label: 'Segar · Fresh',   text: 'Restore 2 capital' },
  bold:    { label: 'Berani · Bold',   text: '+3 power if behind' },
  gossip:  { label: 'Gosip · Gossip',  text: 'Rival discards 1 card' },
};

// [name, local name, suit, cost, power, effect, flavour]
const POOL = [
  ['First Clove Bud', 'Kuncup Pertama', 'clove', 1, 3, 'harvest', 'Picked before the rooster.'],
  ['Smoked Clove', 'Cengkeh Asap', 'clove', 2, 5, 'none', 'The smoke sells it.'],
  ['Clove Garland', 'Untaian Cengkeh', 'clove', 3, 7, 'vault', 'Strung for a wedding.'],
  ['Grandmother’s Clove', 'Cengkeh Nenek', 'clove', 4, 9, 'bold', 'She never loses a bargain.'],
  ['Clove Oil Vial', 'Minyak Cengkeh', 'clove', 2, 4, 'bargain', 'One drop perfumes a stall.'],
  ['Nutmeg Seed', 'Biji Pala', 'nutmeg', 1, 3, 'bargain', 'Small, hard, priceless.'],
  ['Golden Mace', 'Fuli Emas', 'nutmeg', 2, 5, 'harvest', 'The lacy coat of the seed.'],
  ['Banda Nutmeg', 'Pala Banda', 'nutmeg', 3, 8, 'none', 'From the far islands.'],
  ['Nutmeg Crown', 'Mahkota Pala', 'nutmeg', 4, 10, 'vault', 'Fit for a harbour king.'],
  ['Cracked Nutmeg', 'Pala Retak', 'nutmeg', 1, 2, 'gossip', 'Everyone talks about it.'],
  ['Pepper Vine', 'Sulur Lada', 'pepper', 1, 3, 'none', 'Still warm from the vine.'],
  ['Black Pepper Sack', 'Karung Lada Hitam', 'pepper', 2, 6, 'bold', 'Heavy enough to argue with.'],
  ['White Pepper', 'Lada Putih', 'pepper', 3, 7, 'fresh', 'Washed in river water.'],
  ['Pepper Storm', 'Badai Lada', 'pepper', 4, 9, 'gossip', 'A sneeze clears the aisle.'],
  ['Pepper Pickle', 'Acar Lada', 'pepper', 2, 4, 'fresh', 'Bright, sour, alive.'],
  ['Cinnamon Quill', 'Gulungan Kayu Manis', 'cinnamon', 1, 3, 'fresh', 'Curled like a scroll.'],
  ['Cinnamon Bundle', 'Ikatan Kayu Manis', 'cinnamon', 2, 5, 'vault', 'Tied with banana fibre.'],
  ['Old Cinnamon Bark', 'Kulit Kayu Tua', 'cinnamon', 3, 7, 'harvest', 'Sweet after ten rains.'],
  ['Cinnamon Throne', 'Singgasana Kayu Manis', 'cinnamon', 4, 10, 'none', 'The stall everyone photographs.'],
  ['Cinnamon Tea', 'Teh Kayu Manis', 'cinnamon', 1, 2, 'bargain', 'Free cup, friendly price.'],
];

export const CARD_POOL = POOL.map(([name, local, suit, cost, power, effect, flavour], i) => ({
  id: i, name, local, suit, cost, power, effect, flavour,
}));

// The campaign: three merchants who hold the dawn market, weakest first.
// skill = how carefully the AI weighs contracts and replies (0..1).
export const RIVALS = [
  { name: 'Laras', title: 'the Clove Girl', capital: 22, skill: 0.35, hue: '#b388ff',
    taunt: 'My cloves woke before you did.', beaten: 'Take the stall. Dawn is yours.' },
  { name: 'Bimo', title: 'the Pepper Broker', capital: 26, skill: 0.65, hue: '#ef5350',
    taunt: 'Every price here answers to me.', beaten: 'Sharp dealing. The aisle is yours.' },
  { name: 'Nyai Ratna', title: 'Queen of the Dawn Market', capital: 30, skill: 0.92, hue: '#ffb74d',
    taunt: 'I have sold to sultans, child.', beaten: 'Then the market has a new name.' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDeck(rng, copies = 2) {
  const deck = [];
  for (let c = 0; c < copies; c++) for (const card of CARD_POOL) deck.push({ ...card, uid: `${card.id}-${c}-${deck.length}` });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
