// Slots and crafting logic. OWNER: agent C.
import { ITEMS, GROUPS, RECIPES } from './items.js';
export const HOT = 10, SIZE = 40; // 0..9 = hotbar
export class Inventory {
  constructor(size = SIZE) { this.slots = Array(size).fill(null); this.sel = 0; this.version = 0; }
  get held() { return this.slots[this.sel]; }
  touch() { this.version++; }
  add(item, n = 1, extra) { // returns what did not fit
    const def = ITEMS[item]; if (!def) return 0; const max = def.max;
    if (max > 1) for (const s of this.slots) if (n > 0 && s && s.item === item && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; }
    for (let i = 0; i < this.slots.length && n > 0; i++) if (!this.slots[i]) { const k = Math.min(n, max); this.slots[i] = { item, n: k, ...(def.dur ? { dur: def.dur } : {}), ...extra }; n -= k; }
    this.touch(); return n;
  }
  fits(item) { const m = ITEMS[item]?.max || 0; return this.slots.some(s => !s || (s.item === item && s.n < m)); }
  count(key) { const set = key[0] === '@' ? GROUPS[key.slice(1)].items : [key]; let n = 0; for (const s of this.slots) if (s && set.includes(s.item)) n += s.n; return n; }
  take(key, n) { const set = key[0] === '@' ? GROUPS[key.slice(1)].items : [key]; for (let i = this.slots.length - 1; i >= 0 && n > 0; i--) { const s = this.slots[i]; if (s && set.includes(s.item)) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) this.slots[i] = null; } } this.touch(); return n === 0; }
  useSel(n = 1) { const s = this.held; if (!s) return; s.n -= n; if (s.n <= 0) this.slots[this.sel] = null; this.touch(); }
  wear(n = 1) { const s = this.held; if (!s || s.dur === undefined) return false; s.dur -= n; this.touch(); if (s.dur <= 0) { this.slots[this.sel] = null; return true; } return false; }
  canCraft(r) { return r.need.every(([k, n]) => this.count(k) >= n); }
  craft(r) { if (!this.canCraft(r)) return false; for (const [k, n] of r.need) this.take(k, n); return this.add(r.out, r.n) || true; }
  dump() { return { slots: this.slots, sel: this.sel }; }
  load(d) { this.slots = Array(this.slots.length).fill(null).map((_, i) => { const s = d.slots[i]; return s && ITEMS[s.item] ? { ...s } : null; }); this.sel = d.sel || 0; this.touch(); }
}
export { RECIPES };
