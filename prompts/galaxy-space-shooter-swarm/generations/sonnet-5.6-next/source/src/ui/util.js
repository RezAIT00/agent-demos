// WP-H UI helpers (pure, no DOM side effects)
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (x) => { x = sat(x); return x * x * (3 - 2 * x); };
export const TAU = Math.PI * 2;
export const C_LIGHT = 299792458;

const THIN = ' ';
export function fmtInt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, THIN); }

/** distance in metres -> { v:'1.24', u:'KM' } */
export function fmtDist(m) {
  m = Math.abs(m);
  if (!isFinite(m)) return { v: '—', u: '' };
  if (m < 1000) return { v: m < 100 ? m.toFixed(1) : m.toFixed(0), u: 'M' };
  if (m < 1e6) return { v: (m / 1e3).toFixed(m < 1e4 ? 2 : 1), u: 'KM' };
  if (m < 1e8) return { v: fmtInt(m / 1e3), u: 'KM' };               // 1 000 .. 99 999 km (never "MM": it reads as millimetres)
  if (m < 1.5e10) return { v: (m / 1e9).toFixed(2), u: 'GM' };
  return { v: (m / 1.495978707e11).toFixed(2), u: 'AU' };
}
export function distStr(m) { const d = fmtDist(m); return d.v + ' ' + d.u; }
export function fmtSpeed(v) {
  v = Math.abs(v);
  if (v < 1000) return { v: fmtInt(v), u: 'M/S' };
  if (v < 1e6) return { v: (v / 1e3).toFixed(v < 1e4 ? 2 : 1), u: 'KM/S' };
  return { v: (v / C_LIGHT).toFixed(v / C_LIGHT < 1 ? 3 : 2), u: 'C' };
}
export const pad2 = (n) => (n < 10 ? '0' : '') + n;
export const pad3 = (n) => (n < 10 ? '00' : n < 100 ? '0' : '') + n;

// ---- key names (KeyboardEvent.code -> keycap text) -------------------------------------------------------------------------------------------
const KEYNAME = { Space: 'SPACE', ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT', Tab: 'TAB', Escape: 'ESC', Enter: 'ENTER',
  Backspace: 'BKSP', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'M4', Mouse4: 'M5' };
export function keyLabel(c) { c = String(c); return KEYNAME[c] || (c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Numpad') ? 'NUM ' + c.slice(6) : c.toUpperCase()); }
/** first bound key of an input action as text, read live from engine.input.bindings (so tips / hints stay accurate after rebinding) */
export function bindLabel(engine, action, fallback = '?') { const b = engine && engine.input && engine.input.bindings && engine.input.bindings[action]; return b && b.length ? keyLabel(b[0]) : fallback; }

export function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
