// WP-D1 names.js - deterministic procedural names. PURE (no three, no DOM) so it runs under plain Node.
import { Rng } from '../core/rng.js';

const A = ['Al', 'Ar', 'As', 'Au', 'Ba', 'Bel', 'Cae', 'Cal', 'Cas', 'Cor', 'Cyr', 'Dae', 'Del', 'Dra', 'Eir', 'El', 'Er', 'Ev', 'Fal', 'Fen', 'Gal', 'Gor', 'Hal', 'Hel',
  'Hy', 'Ith', 'Ix', 'Jan', 'Kal', 'Kep', 'Kor', 'Kyr', 'Lan', 'Lor', 'Lum', 'Mar', 'Mer', 'Mir', 'Mor', 'Nal', 'Nef', 'Nor', 'Nyx', 'Ob', 'Or', 'Pal', 'Per', 'Pol',
  'Qua', 'Rav', 'Rho', 'Sal', 'Sel', 'Sir', 'Syl', 'Tal', 'Tar', 'Tel', 'Thal', 'Tor', 'Ul', 'Um', 'Vael', 'Val', 'Ven', 'Ver', 'Vor', 'Wyn', 'Xan', 'Yar', 'Zan', 'Zeph', 'Zor'];
const B = ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'ei', 'io', 'an', 'ar', 'el', 'en', 'er', 'in', 'ir', 'on', 'or', 'un', 'ur', 'ath', 'eth', 'ith', 'oth', 'ald', 'arn', 'eld', 'orn'];
const C = ['a', 'ia', 'is', 'os', 'us', 'ix', 'on', 'ar', 'ion', 'ora', 'ara', 'ula', 'ene', 'ys', 'ax', 'ex', 'um', 'ae', 'eon', 'ides', 'ium', 'ona', 'eth', 'ith', 'or', 'ea', 'ova', 'ine', 'yra', 'ora'];
const GREEK = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda', 'Sigma', 'Tau', 'Omega', 'Nu', 'Xi', 'Rho', 'Psi'];
const CATALOG = ['HD', 'GJ', 'HIP', 'TOI', 'LHS', 'GL', 'KOI', 'WISE'];
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];

export function romanize(n) { return ROMAN[n] || String(n); }

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function tidy(s) {
  s = s.replace(/(.)\1\1+/g, '$1$1').replace(/([aeiou])\1/gi, (m, v) => (v === 'e' || v === 'o' ? m : v));
  return cap(s.toLowerCase());
}

/** One pronounceable word, 4-10 letters. */
export function syllableName(r) {
  for (let tries = 0; tries < 8; tries++) {
    const s = r.pick(A), m = r.chance(0.5) ? r.pick(B) : '', e = r.pick(C);
    const w = tidy(s + m + e);
    if (w.length >= 4 && w.length <= 10) return w;
  }
  return tidy(r.pick(A) + r.pick(C));
}

/** Star name; `used` is a Set that guarantees uniqueness across the galaxy. */
export function starName(r, used) {
  for (let tries = 0; tries < 40; tries++) {
    const k = r.next();
    let n;
    if (k < 0.12) n = `${r.pick(CATALOG)} ${r.int(100, 99999)}`;
    else if (k < 0.34) n = `${r.pick(GREEK)} ${syllableName(r)}`;
    else n = syllableName(r);
    if (!used.has(n)) { used.add(n); return n; }
  }
  let n = `${syllableName(r)} ${r.int(2, 999)}`;
  while (used.has(n)) n += 'x';
  used.add(n);
  return n;
}

/** Planet name inside a system: ~40% get their own name, the rest are `<Star> <Roman>`. */
export function planetName(r, star, index, taken) {
  let n;
  if (r.chance(0.4)) { for (let i = 0; i < 12; i++) { n = syllableName(r); if (!taken.has(n)) break; } }
  if (!n || taken.has(n)) n = `${star} ${romanize(index + 1)}`;
  while (taken.has(n)) n += '′';
  taken.add(n);
  return n;
}

export function moonName(r, planet, index, taken) {
  let n;
  if (r.chance(0.45)) { for (let i = 0; i < 12; i++) { n = syllableName(r); if (!taken.has(n)) break; } }
  if (!n || taken.has(n)) n = `${planet} ${String.fromCharCode(97 + (index % 26))}`;
  while (taken.has(n)) n += '′';
  taken.add(n);
  return n;
}

export const GREEK_LETTERS = GREEK;
export { Rng };
