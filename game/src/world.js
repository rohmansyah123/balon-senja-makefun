// The world of Balon Senja: three dawns over a harbour town, each with its
// own stack of wind layers. A balloon has no rudder — the only steering is
// choosing which layer of air to ride, so every level is a different puzzle
// of updrafts, crosswinds and storm cells between the rooftops.

import { makeRng, range, pick } from './random.js';

export const WORLD_W = 5200;          // metres of town, left to right
export const CEILING = 560;           // metres above the harbour
export const GROUND = 0;

export const LEVELS = [
  {
    name: 'Harbour Dawn',
    brief: 'Six parcels for the waking harbour. Gentle layers, kind sky.',
    parcels: 6, par: 150, fuel: 100, storm: 2, birds: 3,
    sky: ['#2b1a5e', '#7a3b7d', '#e2703a', '#ffc46b'],
    sun: 0.16, town: '#3a2358', townFar: '#57356f',
    // wind layers, bottom to top: [topAltitude, wind m/s (+ = east)]
    layers: [[90, 6], [190, -9], [300, 13], [430, -14], [560, 18]],
  },
  {
    name: 'Market Morning',
    brief: 'The market wants its mail before the stalls open. Mind the towers.',
    parcels: 7, par: 170, fuel: 92, storm: 4, birds: 5,
    sky: ['#1d3a6e', '#3f6ea5', '#e8a15c', '#ffe3a3'],
    sun: 0.34, town: '#2c3a5e', townFar: '#47608c',
    layers: [[80, -11], [170, 15], [270, -17], [400, 20], [560, -12]],
  },
  {
    name: 'Storm Dusk',
    brief: 'Last post before the storm. Strong layers, black cells, no dawdling.',
    parcels: 8, par: 185, fuel: 86, storm: 7, birds: 6,
    sky: ['#14102e', '#3d2a5e', '#8c4a63', '#e88a4e'],
    sun: 0.08, town: '#241a40', townFar: '#3c2c5c',
    layers: [[70, 16], [160, -20], [260, 24], [390, -26], [560, 30]],
  },
];

const ROOF_WORDS = ['POST', 'KOPI', 'HOTEL', 'PASAR', 'BANK', 'TOKO', 'CAFE', 'BUKU'];

// Build one level deterministically from the seed.
export function buildLevel(index, seed) {
  const def = LEVELS[index];
  const rng = makeRng(seed * 7919 + index * 104729 + 13);

  // Rooftop skyline: towers of varying height across the whole town.
  const buildings = [];
  let x = -240;
  while (x < WORLD_W + 240) {
    const w = range(rng, 90, 190);
    const h = range(rng, 46, 215);
    buildings.push({
      x, w, h,
      hue: range(rng, -14, 14),
      word: rng() < 0.34 ? pick(rng, ROOF_WORDS) : null,
      lit: 0.25 + rng() * 0.6,
      seed: Math.floor(rng() * 1e9),
    });
    x += w + range(rng, 6, 42);
  }

  // Delivery rooftops: tall, flat, spread along the route, never too close.
  const targets = [];
  let guard = 0;
  while (targets.length < def.parcels && guard++ < 400) {
    const tx = range(rng, 420, WORLD_W - 320);
    if (targets.some((t) => Math.abs(t.x - tx) < 430)) continue;
    const base = buildings.reduce((best, b) =>
      Math.abs(b.x + b.w / 2 - tx) < Math.abs(best.x + best.w / 2 - tx) ? b : best, buildings[0]);
    targets.push({
      x: base.x + base.w / 2, y: base.h + 26, w: Math.max(74, base.w * 0.72),
      roofY: base.h, done: false, name: pick(rng, ROOF_WORDS),
    });
  }
  targets.sort((a, b) => a.x - b.x);

  // Mail satchels drift on little parachutes of their own; fly through one
  // to load it, then carry it to the lit rooftop.
  const satchels = targets.map((t, i) => ({
    x: clampX(t.x + range(rng, -950, -520) * (i % 2 ? 1 : -1) * -1),
    y: range(rng, 210, 420),
    taken: false, bob: rng() * 6.28,
  }));

  // Storm cells: black, crackling, and rude to envelopes.
  const storms = [];
  for (let i = 0; i < def.storm; i++) {
    storms.push({
      x: range(rng, 600, WORLD_W - 500), y: range(rng, 240, 460),
      r: range(rng, 78, 128), drift: range(rng, -3.5, 3.5), seed: rng() * 10,
    });
  }

  // Birds commute in loose skeins at rooftop height.
  const birds = [];
  for (let i = 0; i < def.birds; i++) {
    birds.push({
      x: range(rng, 300, WORLD_W - 300), y: range(rng, 130, 330),
      vx: (rng() < 0.5 ? -1 : 1) * range(rng, 9, 16), n: 3 + Math.floor(rng() * 4),
      phase: rng() * 6.28,
    });
  }

  // Decorative clouds in three parallax bands, plus early stars.
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: range(rng, -300, WORLD_W + 300), y: range(rng, 190, 540),
      s: range(rng, 0.6, 1.9), band: i % 3, warm: rng(),
    });
  }
  const stars = [];
  for (let i = 0; i < 130; i++) stars.push({ x: rng(), y: rng() * 0.55, tw: rng() * 6.28 });

  return { def, index, buildings, targets, satchels, storms, birds, clouds, stars };
}

function clampX(v) {
  return Math.max(180, Math.min(WORLD_W - 180, v));
}

// Wind (m/s, +east) at an altitude, with soft edges between layers so the
// balloon surges and settles instead of teleporting sideways.
export function windAt(level, altitude, time) {
  const layers = level.def.layers;
  let prevTop = 0, prevWind = layers[0][1];
  for (const [top, wind] of layers) {
    if (altitude <= top) {
      const blend = Math.min(1, Math.max(0, (altitude - (top - 34)) / 34));
      const base = prevWind + (wind - prevWind) * (altitude <= top - 34 ? 0 : blend);
      return base + Math.sin(time * 0.35 + altitude * 0.012) * 1.6;
    }
    prevTop = top; prevWind = wind;
  }
  return layers[layers.length - 1][1];
}

// Which named layer the balloon is riding, for the HUD ribbon.
export function layerIndex(level, altitude) {
  const layers = level.def.layers;
  for (let i = 0; i < layers.length; i++) if (altitude <= layers[i][0]) return i;
  return layers.length - 1;
}

// Highest rooftop under a point (for collision and gentle landings).
export function roofUnder(level, x) {
  let best = 0;
  for (const b of level.buildings) {
    if (x >= b.x - 6 && x <= b.x + b.w + 6 && b.h > best) best = b.h;
  }
  return best;
}
