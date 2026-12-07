// All lettering, generated in code from system fonts: a signed-distance monospace atlas
// for the neuron plaques, the engraving atlas of the 4,096 tokens, floor and head
// plaques, and helpers for words of light and captions.
import * as THREE from 'three';

export const SERIF = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
export const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const MONO = 'Consolas, "Cascadia Mono", "SF Mono", Menlo, "DejaVu Sans Mono", monospace';

export function tokenDisplay(s) {
  if (s === '') return '∅';
  const t = s.replace(/\n/g, '¶').replace(/\r/g, '');
  if (t.startsWith(' ')) return t.trim() === '' ? '␣' : t.slice(1);
  return /^\p{L}/u.test(t) ? '·' + t : t;
}

// ---------------------------------------------------------------- distance fields
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}

function edt(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x];
  }
}

export const GLYPH_COLS = 16, GLYPH_ROWS = 8;
const EXTRA = '·…¶—–’‘“”∅␣▸×°éèêàâçöüäîïôûñæœ•→↵½£';
export const GLYPHS = [' ', ...Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)), ...EXTRA];
const GLYPH_INDEX = new Map(GLYPHS.map((g, i) => [g, i]));
export const glyph = (c) => GLYPH_INDEX.get(c) ?? GLYPH_INDEX.get('·');

export function monoAtlas() {
  const cw = 40, ch = 72, S = 4, pad = 5;
  const W = GLYPH_COLS * cw, H = GLYPH_ROWS * ch;
  const out = new Uint8Array(W * H);
  const c = document.createElement('canvas');
  c.width = cw * S; c.height = ch * S;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `600 ${(ch - 2 * pad) * S * 0.86}px ${MONO}`;
  const adv = g.measureText('M').width;
  const sx = Math.min(1, (cw - pad) * S / adv);
  for (let i = 1; i < GLYPHS.length; i++) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(sx, 0, 0, 1, c.width / 2, 0);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    g.font = `600 ${(ch - 2 * pad) * S * 0.86}px ${MONO}`;
    g.fillText(GLYPHS[i], 0, ch * S * 0.72);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const inside = new Float64Array(c.width * c.height), outside = new Float64Array(c.width * c.height);
    for (let k = 0; k < inside.length; k++) {
      const on = px[k * 4 + 3] > 127;
      outside[k] = on ? 0 : 1e12; inside[k] = on ? 1e12 : 0;
    }
    edt(outside, c.width, c.height); edt(inside, c.width, c.height);
    const col = i % GLYPH_COLS, row = Math.floor(i / GLYPH_COLS);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const k = (y * S + 2) * c.width + (x * S + 2);
      const dist = (Math.sqrt(outside[k]) - Math.sqrt(inside[k])) / S;      // >0 outside, in atlas px
      out[(row * ch + y) * W + col * cw + x] = Math.max(0, Math.min(255, Math.round(128 - dist * 24)));
    }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- neuron plaque pages
export const PAGE_COLS = 44, PAGE_ROWS = 7, PAGES_PER_ROW = 32;

export const fmtPct = (p) => (p >= 0.00995 ? (100 * p).toFixed(1) : (100 * p).toFixed(2)) + '%';

export const fmtAct = (a) => (a >= 0 ? '+' : '−') + Math.abs(a).toFixed(3);

export function plaqueLines(layer, neuron, act, contexts) {
  const head = `L${layer + 1} · NEURON ${String(neuron).padStart(4, '0')}`;
  const val = `a = ${fmtAct(act).replace('−', '-')}`;
  const lines = [{ text: head + ' '.repeat(Math.max(1, PAGE_COLS - 2 - head.length - val.length)) + val, mark: null }, { text: '', mark: null }];
  for (const c of contexts.slice(0, 5)) {
    const [, before, token, after] = c;
    let b = before, a = after;
    const room = PAGE_COLS - 4 - token.length;
    if (b.length + a.length > room) {
      const kb = Math.max(0, Math.min(b.length, Math.round(room * 0.72)));
      b = b.slice(b.length - kb);
      a = a.slice(0, Math.max(0, room - kb));
    }
    lines.push({ text: '…' + b + token + a, mark: [1 + [...b].length, 1 + [...b].length + [...token].length] });
  }
  return lines;
}

// one RG8 texel per character: glyph index, flags (1 = the firing token)
export function plaquePages(data, table) {
  const W = PAGE_COLS * PAGES_PER_ROW, H = PAGE_ROWS * Math.ceil(8192 / PAGES_PER_ROW);
  const buf = new Uint8Array(W * H * 2);
  const write = (layer, neuron, act) => {
    const id = layer * 1024 + neuron;
    const x0 = (id % PAGES_PER_ROW) * PAGE_COLS, y0 = Math.floor(id / PAGES_PER_ROW) * PAGE_ROWS;
    const lines = plaqueLines(layer, neuron, act, table[id]);
    for (let r = 0; r < PAGE_ROWS; r++) {
      const chars = [...(lines[r]?.text ?? '')];
      const mark = lines[r]?.mark;
      for (let c = 0; c < PAGE_COLS; c++) {
        const o = ((y0 + r) * W + x0 + c) * 2;
        const col = c - 1;
        const ch = col >= 0 && col < chars.length ? chars[col] : ' ';
        buf[o] = glyph(ch);
        buf[o + 1] = mark && col >= mark[0] && col < mark[1] ? 255 : 0;
      }
    }
  };
  const n = data.n, f = data.focus;
  for (let l = 0; l < 8; l++) for (let i = 0; i < 1024; i++) write(l, i, data.mlp[(l * n + f) * 1024 + i]);
  const t = new THREE.DataTexture(buf, W, H, THREE.RGFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- engraving atlases
export const TOKEN_ATLAS = { cols: 32, rows: 128, cw: 256, ch: 64 };

function canvasTexture(c, mip = true) {
  const t = new THREE.CanvasTexture(c);
  t.format = THREE.RedFormat;
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function tokenAtlas(labels) {
  const { cols, rows, cw, ch } = TOKEN_ATLAS;
  const c = document.createElement('canvas');
  c.width = cols * cw; c.height = rows * ch;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const widths = new Float32Array(labels.length);
  for (let i = 0; i < labels.length; i++) {
    const s = tokenDisplay(labels[i]);
    let size = 48;
    g.font = `700 ${size}px ${SERIF}`;
    let w = g.measureText(s).width;
    if (w > cw - 18) { size = Math.floor(size * (cw - 18) / w); g.font = `700 ${size}px ${SERIF}`; w = g.measureText(s).width; }
    const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * ch + ch / 2 + 2;
    g.fillText(s, x, y);
    widths[i] = Math.min(1, (w + 14) / cw);
  }
  return { texture: canvasTexture(c), widths };
}

export const PLATE_ATLAS = { cols: 4, rows: 21, cw: 1024, ch: 192 };

// cells 0..63: "LAYER l · HEAD h"; 64..71: "LAYER l"; 72..79: storey numbers
export function plateAtlas() {
  const { cols, rows, cw, ch } = PLATE_ATLAS;
  const c = document.createElement('canvas');
  c.width = cols * cw; c.height = rows * ch;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const cell = (i, draw) => {
    g.save();
    g.translate((i % cols) * cw, Math.floor(i / cols) * ch);
    g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
    draw();
    g.restore();
  };
  for (let l = 0; l < 8; l++) for (let h = 0; h < 8; h++) {
    cell(l * 8 + h, () => {
      g.font = `700 98px ${SERIF}`;
      g.fillText(`LAYER ${l + 1} · HEAD ${h + 1}`, cw / 2, ch / 2 + 4, cw - 110);
      g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(20, 20, cw - 40, ch - 40);
      for (const x of [44, cw - 44]) { g.beginPath(); g.arc(x, ch / 2, 9, 0, 7); g.fill(); }
    });
  }
  const stencil = (text, size) => {
    g.font = `800 ${size}px ${SANS}`;
    g.fillText(text, cw / 2, ch / 2 + 8, cw - 40);
    g.fillStyle = '#000';
    for (let x = 30; x < cw; x += 74) g.fillRect(x, 0, 7, ch);     // stencil bridges
    g.fillStyle = '#fff';
  };
  for (let l = 0; l < 8; l++) cell(64 + l, () => stencil(`LAYER ${l + 1}`, 150));
  for (let l = 0; l < 8; l++) cell(72 + l, () => stencil(`0${l + 1}`, 170));
  return canvasTexture(c);
}

// crisp white-on-transparent word for words of light, labels and captions
export function wordCanvas(text, { px = 160, font = SERIF, weight = 600, pad = 24 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `${weight} ${px}px ${font}`;
  const w = Math.ceil(g.measureText(text).width) + pad * 2;
  const h = Math.ceil(px * 1.36) + pad * 2;
  c.width = w; c.height = h;
  // an opaque black ground: a transparent canvas would upload un-premultiplied (hard edges)
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.font = `${weight} ${px}px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.fillText(text, w / 2, h / 2);
  return c;
}

export function wordTexture(text, opts) {
  const c = wordCanvas(text, opts);
  const t = canvasTexture(c);
  t.flipY = true;
  return { texture: t, aspect: c.width / c.height };
}
