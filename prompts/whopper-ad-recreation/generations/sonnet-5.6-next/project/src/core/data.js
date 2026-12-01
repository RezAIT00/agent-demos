// Measured numeric data (camera drift, title boxes). Numbers only.
export const DATA = {};
export async function loadData() {
  for (const n of ['motion', 'textbox', 'orbit', 'endtext', 'rew', 'man', 'grade']) DATA[n] = await (await fetch(`./src/data/${n}.json`)).json();
}
// per-frame 2D camera transform [s, tx, ty] relative to the reference frame of a shot
// per-shot tone curve (27 numbers: 9 knots for each of R, G, B); identity when a shot has none
const IDENT = Array.from({ length: 27 }, (_, i) => (i % 9) / 8);
export function curveFor(frame) {
  const e = DATA.grade && DATA.grade.find((c) => frame >= c.from && frame <= c.to);
  return e ? e.lut : IDENT;
}
// canvas-2D transform for a measured camera move (includes roll)
export function setView2D(g, v) {
  const c = Math.cos(v.rot || 0) * v.s, s = Math.sin(v.rot || 0) * v.s;
  g.setTransform(c, s, -s, c, v.tx, v.ty);
}
export function camXform(name, f) {
  const m = DATA.motion[name];
  const keys = Object.keys(m.frames).map(Number);
  const a = Math.min(...keys), b = Math.max(...keys);
  const v = m.frames[String(Math.max(a, Math.min(b, f)))];
  return { s: v[0], tx: v[1], ty: v[2], rot: v[3] };
}
