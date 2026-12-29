/** Deterministic randomness (mulberry32). Scenes must use this, never Math.random(). */
export class Rng {
  constructor(seed) {
    this.state = seed >>> 0;
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(lo, hi) {
    return lo + (hi - lo) * this.next();
  }

  /** Integer in [lo, hi], both ends included. */
  int(lo, hi) {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  chance(p) {
    return this.next() < p;
  }
}

/** FNV-1a. Used to derive independent streams from one seed, and to accept words as seeds. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function deriveSeed(seed, label) {
  return hash(`${seed >>> 0}:${label}`);
}

export function freshSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function formatSeed(seed) {
  return (seed >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/** Up to eight hex digits are read as a seed value. Anything else is hashed. Blank gives null. */
export function parseSeed(text) {
  const value = text.trim().replace(/^0x/i, '');
  if (!value) return null;
  return /^[0-9a-f]{1,8}$/i.test(value) ? parseInt(value, 16) >>> 0 : hash(value);
}
