// Seeded, deterministic random numbers. Never use Math.random anywhere in the film.
import { SEED } from './constants.js';

export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // final avalanche
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns a generator that is also callable: r() is the same as r.next(). */
export function rng(name = 'default') {
  const next = mulberry32(hashString(SEED + '/' + name));
  const r = () => next();
  r.next = next;
  r.range = (a, b) => a + (b - a) * next();
  r.int = (n) => Math.floor(next() * n);
  r.pick = (arr) => arr[Math.floor(next() * arr.length)];
  r.sign = () => (next() < 0.5 ? -1 : 1);
  r.normal = () => {
    const u = Math.max(next(), 1e-12);
    const v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return r;
}

/** Order-independent hash in [0,1) for per-instance variation: hash01(seed, i, j). */
export function hash01(...parts) {
  return hashString(SEED + '|' + parts.join('|')) / 4294967296;
}
