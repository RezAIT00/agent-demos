// Seeded, deterministic RNG + hashing. Use this everywhere instead of Math.random() (capture must be reproducible).
export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
/** Mix any number of ints/strings into a uint32. */
export function hash32(...vals) {
  let h = 0x9e3779b9;
  for (const v of vals) {
    let x = typeof v === 'string' ? hashString(v) : (v | 0) ^ Math.floor((v - Math.trunc(v)) * 4294967296);
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); x ^= x >>> 16;
    h = Math.imul(h ^ x, 0x01000193) >>> 0; h = (h ^ (h >>> 15)) >>> 0;
  }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export class Rng {
  constructor(seed = 1) { this.seed = seed >>> 0; this._f = mulberry32(this.seed); }
  next() { return this._f(); }                       // [0,1)
  range(a, b) { return a + (b - a) * this._f(); }    // [a,b)
  int(a, b) { return Math.floor(this.range(a, b + 1)); } // inclusive
  chance(p) { return this._f() < p; }
  pick(arr) { return arr[Math.floor(this._f() * arr.length)]; }
  gauss() { let u = 0, v = 0; while (u === 0) u = this._f(); while (v === 0) v = this._f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  fork(label) { return new Rng(hash32(this.seed, String(label))); } // independent stream
}
