// The fish of Lanternmere: ten original species in four rarity tiers.
// weight is kg range, price is coins per kg, strength drives the fight
// (stamina and how hard tension climbs), pattern is how render.js paints
// the fish so every species is recognisable on the line and in the log.
export const RARITY = [
  { name: 'Common', color: '#9fd8c9', bonus: 0 },
  { name: 'Uncommon', color: '#7ec8f7', bonus: 60 },
  { name: 'Rare', color: '#c39bf7', bonus: 180 },
  { name: 'Legendary', color: '#ffd166', bonus: 500 },
];

export const SPECIES = [
  { id: 'minnow', name: 'Pale Minnow', tier: 0, weight: [0.1, 0.5], price: 14, strength: 0.55,
    body: '#b8c9c2', belly: '#e8f0e9', fin: '#7fa393', pattern: 'plain', blurb: 'quick as a dropped stitch' },
  { id: 'perch', name: 'Reed Perch', tier: 0, weight: [0.3, 1.1], price: 18, strength: 0.8,
    body: '#7fae5a', belly: '#e6e3b8', fin: '#c96f3b', pattern: 'stripes', blurb: 'hides where the reeds sigh' },
  { id: 'dace', name: 'Silver Dace', tier: 0, weight: [0.2, 0.8], price: 16, strength: 0.7,
    body: '#aebfd0', belly: '#f2f6fa', fin: '#6f8aa5', pattern: 'plain', blurb: 'a coin that learned to swim' },
  { id: 'bream', name: 'Amber Bream', tier: 1, weight: [0.8, 2.4], price: 24, strength: 1.05,
    body: '#c98f3d', belly: '#f0d9a8', fin: '#8a5a24', pattern: 'scales', blurb: 'deep-bellied, dawn-coloured' },
  { id: 'pike', name: 'Lantern Pike', tier: 1, weight: [1.2, 3.6], price: 30, strength: 1.35,
    body: '#4e7d5a', belly: '#d9e6c8', fin: '#2f5240', pattern: 'spots', blurb: 'eyes like lit windows' },
  { id: 'trout', name: 'Ember Trout', tier: 1, weight: [0.7, 2.2], price: 34, strength: 1.2,
    body: '#b96a4a', belly: '#f6ddc4', fin: '#7c3f2a', pattern: 'spots', blurb: 'carries the sunrise on its flank' },
  { id: 'carp', name: 'Mirror Carp', tier: 2, weight: [2.0, 5.5], price: 42, strength: 1.6,
    body: '#d9b45c', belly: '#f7ecc8', fin: '#a37f2e', pattern: 'scales', blurb: 'each scale a small held sky' },
  { id: 'eel', name: 'Velvet Eel', tier: 2, weight: [1.0, 3.0], price: 55, strength: 1.75,
    body: '#4a4468', belly: '#9a92c4', fin: '#2c2846', pattern: 'plain', blurb: 'a ribbon tied by the dark' },
  { id: 'sturgeon', name: 'Glass Sturgeon', tier: 2, weight: [3.5, 8.0], price: 48, strength: 1.95,
    body: '#7d93a8', belly: '#dde8f0', fin: '#4c6378', pattern: 'ridges', blurb: 'armoured in river glass' },
  { id: 'koi', name: 'Dawn Koi', tier: 3, weight: [2.5, 6.5], price: 120, strength: 2.2,
    body: '#f2f0e6', belly: '#ffffff', fin: '#e4572e', pattern: 'patches', blurb: 'the lake keeps one promise' },
];

// Base tier weights; the Glass Lure and a golden hotspot both shift the
// odds toward the rare end of the lake.
const TIER_WEIGHTS = [62, 26, 9.5, 2.5];

export function tierOdds(lureLevel, onHotspot) {
  const w = TIER_WEIGHTS.slice();
  const shift = lureLevel * 0.45 + (onHotspot ? 0.8 : 0);
  w[0] = Math.max(18, w[0] - shift * 14);
  w[1] += shift * 5;
  w[2] += shift * 6;
  w[3] += shift * 3;
  const total = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / total);
}

/** Roll one hooked fish: species, weight and its coin value. */
export function rollFish(rng, lureLevel, onHotspot) {
  const odds = tierOdds(lureLevel, onHotspot);
  let roll = rng.next();
  let tier = 0;
  while (tier < 3 && roll > odds[tier]) { roll -= odds[tier]; tier += 1; }
  const pool = SPECIES.filter((s) => s.tier === tier);
  const species = pool[Math.floor(rng.next() * pool.length)];
  // Weight skews small; a perfect hook is rewarded in state.js, not here.
  const t = Math.pow(rng.next(), 1.35);
  const weight = Math.round((species.weight[0] + t * (species.weight[1] - species.weight[0])) * 100) / 100;
  const value = Math.max(2, Math.round(weight * species.price));
  return { species, weight, value };
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}
