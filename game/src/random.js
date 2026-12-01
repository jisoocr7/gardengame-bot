// Mothlight Garden — seeded randomness. One job: deterministic numbers, so a
// season (weather, moths, sparkles) can be replayed exactly from its seed.

/** mulberry32: small, fast, deterministic PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roll an index from weights that sum to 1. */
export function weightedIndex(rng, weights) {
  const roll = rng();
  let acc = 0;
  for (let i = 0; i < weights.length; i += 1) {
    acc += weights[i];
    if (roll < acc) return i;
  }
  return weights.length - 1;
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
