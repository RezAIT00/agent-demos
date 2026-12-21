import fs from 'node:fs'; const N = 128, NN = N * N, S = 1.9, R = 7;
const K = []; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) K.push([x, y, Math.exp(-(x * x + y * y) / (2 * S * S))]);
function channel(seed) { let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const E = new Float64Array(NN), on = new Uint8Array(NN); const upd = (i, g) => { const x0 = i % N, y0 = (i / N) | 0; for (const [x, y, w] of K) E[((y0 + y + N) % N) * N + (x0 + x + N) % N] += g * w; };
  const tight = () => { let b = -1, v = -1; for (let i = 0; i < NN; i++) if (on[i] && E[i] > v) { v = E[i]; b = i; } return b; }, voidd = () => { let b = -1, v = 1e9; for (let i = 0; i < NN; i++) if (!on[i] && E[i] < v) { v = E[i]; b = i; } return b; };
  const n0 = (NN / 10) | 0; let c = 0; while (c < n0) { const i = (rnd() * NN) | 0; if (!on[i]) { on[i] = 1; upd(i, 1); c++; } }
  for (let it = 0; it < 4000; it++) { const t = tight(); on[t] = 0; upd(t, -1); const v = voidd(); on[v] = 1; upd(v, 1); if (v === t) break; }
  const rank = new Float64Array(NN); const on0 = on.slice(), E0 = E.slice(); for (let r = n0 - 1; r >= 0; r--) { const t = tight(); on[t] = 0; upd(t, -1); rank[t] = r; }
  on.set(on0); E.set(E0); for (let r = n0; r < NN; r++) { const v = voidd(); on[v] = 1; upd(v, 1); rank[v] = r; } return rank; }
const out = new Uint8Array(NN * 4); for (let c = 0; c < 4; c++) { const r = channel(1234567 + c * 777767); for (let i = 0; i < NN; i++) out[i * 4 + c] = Math.floor(r[i] / NN * 256); }
fs.mkdirSync('assets/render', { recursive: true }); fs.writeFileSync('assets/render/bluenoise128.bin', out); console.log('ok');
