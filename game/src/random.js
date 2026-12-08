// A small seeded random source (mulberry32), so a screenshot scene staged
// with ?seed=N always plays out the same way. The live game seeds itself
// from Math.random; nothing in the rules reads the clock or the network.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [-spread, +spread] around zero, for kickoff jitter and shot error. */
export function jitter(random, spread) {
  return (random() * 2 - 1) * spread;
}
