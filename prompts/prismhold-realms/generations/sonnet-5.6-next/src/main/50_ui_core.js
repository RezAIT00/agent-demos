// ---------------------------------------------------------------------------------------------
// UI CORE: icons painted in code (restyled per Lens), the HUD, toasts and shared widgets.
// ---------------------------------------------------------------------------------------------
const h = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e; };

// ---- item icons ------------------------------------------------------------------------------
const ICONS = {
  base: new Map(), styled: new Map(),
  // 16x16 pixel-art source for any item
  source(name) {
    let c = this.base.get(name);
    if (c) return c;
    const d = ITEMS[name];
    c = document.createElement('canvas');
    if (d.kind === 'block') this.blockIcon(c, d.block); else { c.width = c.height = 16; this.shapeIcon(c.getContext('2d', { willReadFrequently: true }), d.icon || ['lump', '#777', '#bbb'], name); }
    this.base.set(name, c);
    return c;
  },
  layerCanvas(v, face) {
    const set = PIXEL.get(), layer = PH.faceLayer(v, face), B = PH.BLOCKS[v & 1023];
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const x = c.getContext('2d'), img = x.createImageData(16, 16);
    img.data.set(set.data.subarray(layer * 1024, layer * 1024 + 1024));
    const tint = B.tint ? PH.hexRGB(PH.BIOMES[0][B.tint === 1 ? 'grass' : B.tint === 3 ? 'water' : 'foliage']) : null;
    const cut = PH.SPECS[layer].cut;
    for (let i = 0; i < img.data.length; i += 4) {
      if (tint) { const m = cut ? 1 : img.data[i + 3] / 255; for (let k = 0; k < 3; k++) img.data[i + k] = img.data[i + k] * (1 - m + m * tint[k] / 255); }
      if (!cut) img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  },
  blockIcon(c, id) {
    const B = PH.BLOCKS[id];
    const flat = B.r === PH.R.CROSS || B.r === PH.R.FLAT || B.r === PH.R.WALL || B.r === PH.R.CROP || B.r === PH.R.FIRE || B.name === 'torch' || B.name === 'spark_torch' || /_door$/.test(B.name) || B.name === 'glass_pane';
    if (flat) { c.width = c.height = 16; c.getContext('2d').drawImage(this.layerCanvas(/_door$/.test(B.name) ? id | (16 << 10) : id, 4), 0, 0); return; }
    c.width = c.height = 48;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const state = B.orient === 'facing' ? 4 : 0, v = id | (state << 10);
    const low = /_slab$/.test(B.name) || B.name === 'daylight_sensor' || B.name === 'bed' ? 0.5 : B.name === 'snow_layer' || B.name === 'moss_carpet' || B.name === 'pressure_plate' ? 0.14 : 1;
    const H = 21 * low, top = 24 - H;
    const face = (img, m, shadeAmt) => { x.save(); x.setTransform(...m); x.drawImage(img, 0, 0, 16, 16, 0, 0, 1, 1); if (shadeAmt) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(0,0,0,' + shadeAmt + ')'; x.fillRect(0, 0, 1, 1); } x.restore(); };
    const tmp = (f, sh) => { const t = this.layerCanvas(v, f); if (!sh) return t; const g = t.getContext('2d'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,' + sh + ')'; g.fillRect(0, 0, 16, 16); return t; };
    face(tmp(2, 0), [21, 10.5, -21, 10.5, 24, top + 1.5]);
    face(tmp(4, 0.22), [21, 10.5, 0, H, 3, top + 12]);
    face(tmp(0, 0.4), [21, -10.5, 0, H, 24, top + 22.5]);
  },
  shapeIcon(x, icon, name) {
    const [shape, a, b] = icon;
    const P = (px, py, col) => { x.fillStyle = col; x.fillRect(px, py, 1, 1); };
    const R = (px, py, w, hh, col) => { x.fillStyle = col; x.fillRect(px, py, w, hh); };
    const dk = PH.shade(a, -0.35), lt = PH.shade(b, 0.35), stick = '#6a4a24', stickL = '#9a7440';
    const handle = (len) => { for (let i = 0; i < len; i++) { P(3 + i, 12 - i, stickL); P(4 + i, 12 - i, stick); } };
    const disc = (cx, cy, r, c1, c2) => { for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) { const d = Math.hypot(z, y); if (d <= r + 0.2) P(cx + z, cy + y, d > r - 0.8 ? dk : (z + y < 0 ? c2 : c1)); } };
    const rng = PH.rng(PH.hashStr(name));
    switch (shape) {
      case 'sword': for (let i = 0; i < 9; i++) { P(6 + i, 9 - i, b); P(5 + i, 9 - i, a); P(6 + i, 10 - i, dk); } P(14, 1, lt); for (let i = -2; i <= 2; i++) { P(5 + i, 10 + i, a); P(4 + i, 10 + i, dk); } handle(3); P(2, 13, a); break;
      case 'pickaxe': handle(9); for (const [px, py] of [[5, 3], [6, 2], [7, 2], [8, 2], [9, 3], [10, 3], [11, 4], [12, 5], [12, 6], [13, 7], [13, 8], [14, 9]]) { P(px, py, b); P(px, py + 1, a); } break;
      case 'axe': handle(10); R(8, 2, 4, 2, b); R(7, 3, 3, 4, a); R(11, 4, 3, 4, b); R(10, 7, 3, 2, a); P(13, 8, dk); P(7, 7, dk); break;
      case 'shovel': handle(8); R(10, 2, 3, 2, b); R(9, 3, 5, 3, b); R(10, 6, 3, 1, a); P(13, 2, lt); P(9, 5, dk); break;
      case 'hoe': handle(10); R(7, 3, 6, 2, b); R(6, 4, 2, 3, a); P(13, 3, lt); break;
      case 'bow': for (const [px, py] of [[11, 1], [10, 2], [9, 2], [8, 3], [7, 3], [6, 4], [5, 5], [4, 6], [3, 7], [3, 8], [2, 9], [2, 10], [1, 11]]) { P(px, py, b); P(px + 1, py + 1, a); } for (let i = 0; i < 11; i++) P(2 + i, 12 - i, '#e8e8ee'); break;
      case 'crossbow': handle(9); for (const [px, py] of [[5, 2], [6, 3], [8, 4], [9, 5], [11, 6], [12, 8], [13, 10]]) R(px, py, 2, 2, b); for (let i = 0; i < 8; i++) P(5 + i, 3 + i, '#e8e8ee'); break;
      case 'spear': for (let i = 0; i < 11; i++) { P(2 + i, 13 - i, stickL); P(3 + i, 13 - i, stick); } R(12, 2, 2, 2, b); P(14, 1, lt); P(11, 2, a); P(13, 4, a); break;
      case 'arrow': for (let i = 0; i < 10; i++) P(3 + i, 12 - i, stickL); R(12, 2, 2, 2, b); P(14, 1, lt); P(11, 2, b); P(13, 4, b); for (const [px, py] of [[2, 11], [1, 12], [4, 13], [3, 14], [2, 13]]) P(px, py, '#e8e4d8'); break;
      case 'shield': R(3, 2, 10, 8, a); R(4, 10, 8, 2, a); R(5, 12, 6, 1, a); R(7, 13, 2, 1, a); R(7, 2, 2, 11, b); R(3, 5, 10, 2, b); R(3, 2, 10, 1, lt); break;
      case 'helmet': R(4, 3, 8, 2, b); R(3, 4, 10, 6, b); R(5, 7, 6, 4, 'rgba(0,0,0,0)'); x.clearRect(5, 8, 6, 3); R(3, 10, 2, 2, a); R(11, 10, 2, 2, a); R(4, 4, 3, 1, lt); R(3, 9, 10, 1, a); break;
      case 'chestplate': R(2, 2, 4, 3, b); R(10, 2, 4, 3, b); R(4, 4, 8, 9, b); R(2, 5, 2, 3, a); R(12, 5, 2, 3, a); R(6, 4, 4, 2, a); R(4, 11, 8, 2, a); R(5, 6, 2, 3, lt); break;
      case 'leggings': R(4, 2, 8, 4, b); R(4, 6, 3, 8, b); R(9, 6, 3, 8, b); R(4, 4, 8, 1, a); R(4, 13, 3, 1, a); R(9, 13, 3, 1, a); R(5, 6, 1, 5, lt); break;
      case 'boots': R(3, 5, 3, 7, b); R(10, 5, 3, 7, b); R(2, 10, 4, 3, b); R(10, 10, 4, 3, b); R(2, 12, 4, 1, dk); R(10, 12, 4, 1, dk); R(3, 5, 3, 1, a); R(10, 5, 3, 1, a); break;
      case 'stick': for (let i = 0; i < 11; i++) { P(3 + i, 13 - i, b); P(4 + i, 13 - i, a); } break;
      case 'ingot': for (let r = 0; r < 5; r++) R(3 + (4 - r), 6 + r, 8, 1, r < 2 ? b : a); R(7, 6, 7, 1, lt); R(3, 11, 8, 1, dk); for (let r = 0; r < 4; r++) P(11 + (3 - r), 8 + r, dk); break;
      case 'rawore': case 'lump': for (const [cx, cy, r] of [[6, 9, 3], [10, 7, 3], [9, 11, 2]]) disc(cx, cy, r, a, b); for (let k = 0; k < 6; k++) P(4 + rng.int(9), 5 + rng.int(8), lt); break;
      case 'gem': for (let r = 0; r < 6; r++) R(8 - r, 3 + r, r * 2 + 1, 1, r < 3 ? b : a); for (let r = 0; r < 5; r++) R(4 + r, 9 + r, 9 - r * 2, 1, r < 2 ? a : dk); R(6, 6, 2, 2, lt); P(8, 3, lt); break;
      case 'shard': for (let i = 0; i < 11; i++) { const w = i < 3 ? i + 1 : i > 8 ? 11 - i : 4; R(10 - Math.floor(i / 2) - (w >> 1), 2 + i, w, 1, i % 4 < 2 ? b : a); } P(10, 3, lt); P(9, 5, lt); break;
      case 'core': disc(8, 8, 5, a, b); disc(8, 8, 2, lt, '#ffffff'); P(2, 8, b); P(14, 8, b); P(8, 2, b); P(8, 14, b); break;
      case 'prism': { const cs = ['#ff6a8a', '#ffb84a', '#f4f06a', '#6af09a', '#5ac8ff', '#a87aff']; for (let r = 0; r < 12; r++) { const w = Math.min(r + 1, 9); for (let i = 0; i < w; i++) P(8 - (w >> 1) + i, 2 + r, cs[(i + r) % 6]); } P(8, 2, '#fff'); P(7, 5, '#fff'); break; }
      case 'dust': for (let k = 0; k < 44; k++) { const px = 3 + rng.int(10), py = 7 + rng.int(7); if (Math.hypot(px - 8, (py - 12) * 1.4) < 6.5) P(px, py, rng() < 0.4 ? b : rng() < 0.5 ? lt : a); } break;
      case 'ball': disc(8, 9, 4, a, b); P(6, 7, lt); P(7, 7, lt); break;
      case 'string': for (let i = 0; i < 12; i++) { P(2 + i, 8 + Math.round(Math.sin(i * 0.9) * 3), b); P(3 + i, 9 + Math.round(Math.sin(i * 0.9 + 2) * 3), a); } break;
      case 'feather': for (let i = 0; i < 11; i++) { P(3 + i, 13 - i, a); if (i > 2) { R(3 + i, 11 - i, 1, 2, b); R(4 + i, 13 - i, 2, 1, b); } } P(13, 2, lt); break;
      case 'hide': R(3, 4, 10, 9, a); R(2, 3, 3, 3, a); R(11, 3, 3, 3, a); R(2, 11, 3, 3, a); R(11, 11, 3, 3, a); R(5, 6, 6, 5, b); break;
      case 'bone': for (let i = 0; i < 8; i++) { P(4 + i, 11 - i, b); P(5 + i, 11 - i, a); } disc(3, 11, 1, b, lt); disc(5, 13, 1, b, lt); disc(11, 3, 1, b, lt); disc(13, 5, 1, b, lt); break;
      case 'paper': R(4, 2, 8, 12, b); R(4, 2, 8, 1, lt); for (let y = 5; y < 12; y += 2) R(6, y, 4, 1, a); R(11, 3, 1, 11, a); break;
      case 'book': R(3, 3, 10, 11, a); R(4, 2, 9, 11, a); R(5, 3, 7, 9, b); R(5, 5, 5, 1, a); R(5, 7, 5, 1, a); R(3, 4, 1, 10, dk); R(3, 13, 9, 1, '#fff8e0'); break;
      case 'egg': for (let y = 3; y < 14; y++) { const w = Math.round(Math.sin((y - 2) / 12 * Math.PI) * 4 + (y > 8 ? 0.8 : 0)); R(8 - w, y, w * 2, 1, y < 7 ? b : a); } P(6, 6, '#ffffff'); break;
      case 'apple': disc(6, 9, 4, a, b); disc(10, 9, 4, a, b); R(8, 2, 1, 4, stick); R(9, 2, 3, 2, '#4a8a2a'); P(5, 7, lt); break;
      case 'bread': for (let i = 0; i < 9; i++) { R(2 + i, 10 - Math.floor(i * 0.6), 4, 4, a); R(2 + i, 10 - Math.floor(i * 0.6), 4, 1, b); } for (const px of [5, 8, 11]) R(px, 14 - px + 1, 1, 3, lt); break;
      case 'meat': disc(7, 9, 4, a, b); disc(10, 7, 3, a, b); R(11, 3, 2, 3, '#f4ecd8'); disc(13, 3, 1, '#f4ecd8', '#fff'); P(6, 8, lt); break;
      case 'fish': for (let y = 5; y < 12; y++) { const w = 4 - Math.abs(y - 8); R(6 - w, y, w * 2 + 4, 1, y < 8 ? b : a); } R(12, 5, 2, 2, a); R(12, 10, 2, 2, a); R(11, 7, 2, 3, a); P(4, 7, '#101018'); break;
      case 'carrot': for (let i = 0; i < 9; i++) { const w = Math.max(1, 4 - Math.floor(i / 2.4)); R(10 - i, 5 + i, w, 2, i % 3 ? b : a); } R(10, 2, 1, 4, '#5a9a2a'); R(12, 3, 1, 3, '#4a8a1a'); R(13, 2, 2, 1, '#6aaa3a'); break;
      case 'potato': disc(7, 9, 4, a, b); disc(10, 8, 3, a, b); for (let k = 0; k < 4; k++) P(5 + rng.int(7), 7 + rng.int(5), dk); break;
      case 'beet': disc(8, 10, 4, a, b); R(7, 14, 2, 1, a); R(7, 3, 1, 4, '#a82848'); R(9, 3, 1, 4, '#a82848'); R(5, 2, 3, 2, '#4a8a2a'); R(9, 1, 3, 3, '#5a9a2a'); break;
      case 'berry': for (const [cx, cy] of [[6, 10], [10, 11], [9, 7]]) disc(cx, cy, 2, a, b); R(8, 2, 1, 3, '#4a7a1a'); R(9, 2, 4, 2, '#5a9a2a'); P(5, 9, lt); P(8, 6, lt); break;
      case 'slice': for (let r = 0; r < 7; r++) R(3 + r, 5 + r, 11 - r * 2 > 0 ? 11 - r : 1, 1, r === 0 ? a : b); R(3, 4, 11, 1, a); P(6, 7, '#101008'); P(9, 8, '#101008'); break;
      case 'bowl': R(3, 8, 10, 2, a); R(4, 10, 8, 2, a); R(5, 12, 6, 1, dk); R(4, 7, 8, 2, b); P(6, 7, lt); break;
      case 'pie': R(3, 8, 10, 4, a); R(2, 9, 12, 2, a); R(4, 6, 8, 3, b); R(3, 7, 10, 1, lt); R(4, 12, 8, 1, dk); break;
      case 'grain': for (let i = 0; i < 3; i++) { const bx = 5 + i * 3; R(bx, 7, 1, 8, a); for (let k = 0; k < 4; k++) { P(bx - 1, 3 + k * 1 + i, b); P(bx + 1, 3 + k + i, b); P(bx, 2 + k + i, lt); } } break;
      case 'seeds': for (const [px, py] of [[5, 6], [9, 5], [11, 9], [6, 11], [9, 12], [4, 9], [8, 8]]) { R(px, py, 2, 1, b); P(px, py + 1, a); } break;
      case 'bottle': case 'potion': R(7, 2, 2, 2, '#8a6030'); R(7, 4, 2, 2, '#cfe6ec'); disc(8, 10, 4, shape === 'potion' ? b : '#cfe6ec', shape === 'potion' ? lt : '#ffffff'); if (shape === 'potion') { R(6, 5, 4, 2, '#cfe6ec'); } P(6, 8, '#ffffff'); P(6, 9, '#ffffff'); break;
      case 'bucket': R(3, 5, 10, 2, '#d0d4dc'); R(4, 5, 8, 2, name === 'bucket' ? '#3a3c44' : b); for (let y = 7; y < 14; y++) R(3 + Math.floor((y - 6) / 3), y, 10 - Math.floor((y - 6) / 3) * 2, 1, a); R(5, 8, 1, 5, '#e8ecf4'); for (const [px, py] of [[3, 4], [4, 3], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [11, 3], [12, 4]]) P(px, py, '#8a8e98'); break;
      case 'wisp': disc(8, 9, 4, a, b); for (let k = 0; k < 8; k++) P(3 + rng.int(11), 2 + rng.int(5), b); P(7, 8, lt); break;
      case 'shell': for (let r = 0; r < 8; r++) { const w = r < 6 ? r + 2 : 12 - r; R(8 - w, 4 + r, w * 2, 1, a); } for (let i = -2; i <= 2; i++) for (let r = 1; r < 8; r++) P(8 + Math.round(i * r * 0.4), 12 - r, b); break;
      case 'mask': R(4, 2, 8, 9, b); R(5, 11, 6, 2, b); R(7, 13, 2, 1, b); R(5, 5, 2, 2, '#120c0a'); R(9, 5, 2, 2, '#120c0a'); R(5, 8, 1, 4, a); R(10, 8, 1, 4, a); R(7, 9, 2, 1, a); break;
      case 'comb': for (const [px, py] of [[4, 4], [8, 4], [6, 8], [10, 8], [4, 11], [8, 11]]) { R(px, py, 4, 3, b); R(px + 1, py + 1, 2, 1, a); P(px, py, lt); } break;
      case 'relic': if (name === 'heartwood') { disc(5, 6, 3, a, b); disc(11, 6, 3, a, b); for (let r = 0; r < 6; r++) R(3 + r, 8 + r, 11 - r * 2, 1, r < 2 ? b : a); R(8, 1, 1, 4, stick); R(9, 1, 3, 2, '#6aba3a'); } else { R(2, 9, 12, 4, a); for (const px of [2, 5, 8, 11]) { R(px, 4, 2, 6, b); P(px, 3, lt); } R(2, 11, 12, 1, lt); P(8, 10, '#fff'); } break;
      case 'horn': for (let i = 0; i < 11; i++) { const w = 1 + Math.floor(i / 2.5); const cy = 13 - i - Math.round(Math.sin(i / 10 * 3) * 2); R(2 + i, cy - w, 2, w + 1, i % 4 ? b : a); } break;
      case 'wing': for (let r = 0; r < 9; r++) { R(8 - Math.min(r + 1, 7), 3 + r, Math.min(r + 1, 7), 1, r % 2 ? a : b); R(9, 3 + r, Math.min(r + 1, 6), 1, r % 2 ? b : a); } R(8, 2, 1, 12, lt); P(5, 9, '#fff'); P(12, 9, '#fff'); break;
      case 'compass': disc(8, 8, 6, a, PH.shade(a, 0.25)); disc(8, 8, 4, '#e8e4d8', '#fffaf0'); for (let i = 0; i < 4; i++) { P(8 + i, 8 - i, b); P(8 - i, 8 + i, '#2a2a34'); } P(8, 8, '#101018'); break;
      case 'clock': disc(8, 8, 6, a, PH.shade(a, 0.25)); for (let y = -4; y <= 4; y++) for (let z = -4; z <= 4; z++) if (z * z + y * y <= 16) P(8 + z, 8 + y, y < 0 ? '#6ab0f0' : '#101838'); P(8, 5, '#ffe45a'); R(8, 5, 1, 4, '#fff'); R(8, 8, 3, 1, '#fff'); break;
      case 'map': R(2, 3, 12, 11, b); R(2, 3, 12, 1, lt); for (let k = 0; k < 22; k++) R(3 + rng.int(9), 5 + rng.int(7), 1 + rng.int(3), 1, rng() < 0.6 ? a : '#4a7ac0'); if (name === 'filled_map') { P(9, 8, '#d82818'); P(10, 9, '#d82818'); P(10, 8, '#d82818'); P(9, 9, '#d82818'); } break;
      case 'rod': for (let i = 0; i < 12; i++) P(2 + i, 13 - i, i < 4 ? b : a); R(13, 3, 1, 7, '#e8e8ee'); R(12, 10, 2, 2, '#d8342c'); break;
      case 'shears': for (let i = 0; i < 7; i++) { P(4 + i, 4 + i, b); P(11 - i, 4 + i, b); P(5 + i, 4 + i, a); P(12 - i, 4 + i, a); } disc(5, 12, 2, '#6a3c20', '#9a6a3a'); disc(11, 12, 2, '#6a3c20', '#9a6a3a'); break;
      case 'sparker': R(3, 8, 5, 4, a); R(9, 4, 4, 4, '#2a2a30'); R(4, 8, 3, 1, lt); for (const [px, py] of [[8, 6], [7, 4], [9, 2], [6, 6]]) P(px, py, b); break;
      case 'lead': for (let a2 = 0; a2 < 20; a2++) P(8 + Math.round(Math.cos(a2 / 20 * 6.28) * 5), 7 + Math.round(Math.sin(a2 / 20 * 6.28) * 4), b); R(8, 11, 1, 4, a); R(6, 14, 5, 1, a); break;
      case 'saddle': R(3, 6, 10, 4, b); R(2, 8, 2, 3, a); R(11, 4, 2, 3, a); R(3, 5, 3, 2, a); R(6, 10, 1, 4, dk); R(5, 13, 3, 1, '#d8b040'); R(4, 6, 8, 1, lt); break;
      case 'boat': R(1, 7, 14, 3, a); R(2, 10, 12, 2, a); R(4, 12, 8, 1, dk); R(2, 7, 12, 1, b); R(4, 8, 8, 1, b); R(7, 2, 1, 6, stick); R(8, 2, 4, 3, '#e8e4d8'); break;
      case 'cart': R(2, 5, 12, 6, a); R(3, 6, 10, 4, '#1a1c20'); R(2, 5, 12, 1, b); if (name === 'chest_cart') R(5, 3, 6, 5, '#aa7430'); disc(5, 12, 1, '#202228', '#6a6e78'); disc(11, 12, 1, '#202228', '#6a6e78'); break;
      default: disc(8, 9, 4, a, b);
    }
  },
  // restyle the pixel source for the active Lens
  draw(ctx, name, size, style) {
    const key = name + '|' + style + '|' + size;
    let c = this.styled.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = size;
      const x = c.getContext('2d', { willReadFrequently: true }), src = this.source(name);
      const block = src.width === 48, pad = Math.round(size * 0.06), s = size - pad * 2;
      const plain = (smooth) => { x.imageSmoothingEnabled = smooth; x.imageSmoothingQuality = 'high'; x.drawImage(src, pad, pad, s, s); };
      const mask = () => { const m = document.createElement('canvas'); m.width = m.height = size; const g = m.getContext('2d'); g.imageSmoothingEnabled = style !== 'classic'; g.drawImage(src, pad, pad, s, s); return m; };
      const silhouette = (col, dx, dy) => { const m = mask(), g = m.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, size, size); x.drawImage(m, dx, dy); };
      const edges = (col, w) => { for (const [dx, dy] of [[w, 0], [-w, 0], [0, w], [0, -w], [w, w], [-w, -w], [w, -w], [-w, w]]) silhouette(col, dx, dy); };
      const k = Math.max(1, Math.round(size / 32));
      if (style === 'photoreal') { x.filter = 'drop-shadow(0 ' + k * 2 + 'px ' + k * 2 + 'px rgba(0,0,0,.5))'; plain(true); x.filter = 'none'; x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, size, size); g.addColorStop(0, 'rgba(255,246,220,.28)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(10,20,50,.34)'); x.fillStyle = g; x.fillRect(0, 0, size, size); x.globalCompositeOperation = 'source-over'; }
      else if (style === 'neon') { x.shadowColor = '#40f0ff'; x.shadowBlur = k * 5; edges('#40f0ff', k); x.shadowBlur = 0; silhouette('#071020', 0, 0); x.globalAlpha = 0.5; plain(false); x.globalAlpha = 1; }
      else if (style === 'anime') { edges('#241830', k + 1); x.filter = 'saturate(1.45) brightness(1.08)'; plain(false); x.filter = 'none'; }
      else if (style === 'clay') { x.filter = 'drop-shadow(' + k * 2 + 'px ' + k * 3 + 'px ' + k + 'px rgba(60,30,10,.45))'; x.filter += ' blur(' + k * 0.8 + 'px) saturate(1.3)'; plain(true); x.filter = 'none'; }
      else if (style === 'watercolor') { x.globalAlpha = 0.45; x.filter = 'blur(' + k * 2 + 'px)'; plain(true); x.filter = 'none'; x.globalAlpha = 0.8; plain(true); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-over'; edges('rgba(80,70,90,.35)', k); x.globalCompositeOperation = 'source-over'; }
      else if (style === 'woodblock') { edges('#14100c', k + 1); x.filter = 'saturate(.75) contrast(1.15) sepia(.25)'; plain(false); x.filter = 'none'; }
      else if (style === 'blueprint') { edges('#eaf4ff', k); x.globalCompositeOperation = 'destination-out'; silhouette('#000', 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 0.35; x.filter = 'grayscale(1) brightness(2)'; plain(false); x.filter = 'none'; x.globalAlpha = 1; }
      else if (style === 'paper') { silhouette('rgba(60,40,20,.35)', k * 3, k * 3); edges('#fffdf6', k * 2); x.filter = 'saturate(.9) brightness(1.1)'; plain(false); x.filter = 'none'; }
      else {
        plain(false);
        if (style === 'console' || style === 'handheld' || style === 'ascii') {
          const low = document.createElement('canvas'); low.width = low.height = style === 'console' ? 20 : 16; const g = low.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, low.width, low.height);
          const img = g.getImageData(0, 0, low.width, low.height), D = img.data, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
          for (let i = 0; i < D.length; i += 4) {
            const px = (i / 4) % low.width, py = Math.floor(i / 4 / low.width), dz = B4[(px & 3) + (py & 3) * 4] / 16 - 0.5;
            if (style === 'console') for (let q = 0; q < 3; q++) D[i + q] = Math.round(Math.max(0, Math.min(255, D[i + q] + dz * 24)) / 32) * 32;
            else { const l = (D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11) / 255; if (style === 'handheld') { const pal = [[15, 36, 20], [48, 92, 48], [132, 168, 60], [200, 216, 112]][Math.max(0, Math.min(3, Math.floor(l * 3.6 + dz * 0.8)))]; D[i] = pal[0]; D[i + 1] = pal[1]; D[i + 2] = pal[2]; } }
            D[i + 3] = D[i + 3] > 100 ? 255 : 0;
          }
          x.clearRect(0, 0, size, size);
          if (style === 'ascii') {
            const ramp = ' .:-=+*#%@', cell = size / 8; x.font = 'bold ' + Math.round(cell * 1.35) + 'px PHTerm, monospace'; x.textBaseline = 'top';
            for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 8; gx++) { const i = ((gy * 2) * 16 + gx * 2) * 4; if (D[i + 3] < 100) continue; const l = (D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11) / 255; x.fillStyle = D[i] > D[i + 1] * 1.35 ? '#ffb040' : '#5aff8a'; x.fillText(ramp[Math.max(1, Math.min(9, Math.round(l * 10)))], gx * cell, gy * cell); }
          } else { g.putImageData(img, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(low, 0, 0, size, size); }
        }
      }
      this.styled.set(key, c);
    }
    ctx.drawImage(c, 0, 0);
  },
  element(name, size, style, parent) { const c = document.createElement('canvas'); c.width = c.height = size; c.className = 'icon'; this.draw(c.getContext('2d'), name, size, style); if (parent) parent.appendChild(c); return c; },
};

// ---- the HUD and screen framework ------------------------------------------------------------
const UI = {
  init(game) {
    this.game = game;
    const root = this.root = document.getElementById('ui');
    root.innerHTML = '';
    const hud = this.hud = h('div', 'hud', root);
    this.vignette = h('div', 'vignette', hud);
    this.cross = h('div', 'crosshair', hud);
    this.cross.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 4v6M12 14v6M4 12h6M14 12h6" fill="none"/></svg>';
    const bottom = h('div', 'hud-bottom', hud);
    this.effectsEl = h('div', 'effects', bottom);
    this.nameEl = h('div', 'held-name', bottom);
    this.status = h('canvas', 'status', bottom); this.status.width = 560; this.status.height = 62;
    this.xpbar = h('div', 'xpbar', bottom); this.xpfill = h('div', 'xpfill', this.xpbar); this.xplevel = h('span', 'xplevel', this.xpbar);
    const hb = this.hotbar = h('div', 'hotbar', bottom);
    this.hotSlots = [];
    this.offSlot = this.makeSlotView(hb); this.offSlot.el.classList.add('offhand');
    for (let i = 0; i < 9; i++) this.hotSlots.push(this.makeSlotView(hb));
    this.bossWrap = h('div', 'bossbars', hud);
    this.toasts = h('div', 'toasts', hud);
    this.chatLog = h('div', 'chatlog', hud);
    this.chatInput = h('input', 'chatinput', hud); this.chatInput.type = 'text'; this.chatInput.spellcheck = false; this.chatInput.autocomplete = 'off'; this.chatInput.style.display = 'none';
    this.goal = h('div', 'goal', hud);
    this.lensBadge = h('div', 'lensbadge', hud);
    this.debug = h('pre', 'debug', hud); this.debug.style.display = 'none';
    this.card = h('div', 'namecard', hud);
    this.fade = h('div', 'fade', root);
    this.screenHost = h('div', 'screens', root);
    this.tooltip = h('div', 'tooltip', root); this.tooltip.style.display = 'none';
    this.cursorEl = h('div', 'cursor-stack', root); this.cursorEl.style.display = 'none';
    this.screen = null; this.cache = {}; this.chatLines = []; this.debugOn = false; this.hidden = false;
    window.addEventListener('mousemove', (e) => {
      this.mouse = { x: e.clientX, y: e.clientY };
      if (this.cursorEl.style.display !== 'none') { this.cursorEl.style.left = e.clientX + 'px'; this.cursorEl.style.top = e.clientY + 'px'; }
      if (this.tooltip.style.display !== 'none') { this.tooltip.style.left = Math.min(window.innerWidth - this.tooltip.offsetWidth - 8, e.clientX + 16) + 'px'; this.tooltip.style.top = Math.max(8, e.clientY - 10) + 'px'; }
    });
  },
  get style() { return this.game.lens ? this.game.lens.id : 'classic'; },
  setSkin(lens) {
    document.body.className = 'lens-' + lens.id;
    this.lensBadge.textContent = (LENSES.indexOf(lens) + 1) + ' · ' + lens.name;
    this.lensBadge.classList.remove('show'); void this.lensBadge.offsetWidth; this.lensBadge.classList.add('show');
    this.cache = {};
    if (this.screen && this.screen.rebuild) this.screen.rebuild();
  },
  makeSlotView(parent) {
    const el = h('div', 'slot', parent);
    const cv = h('canvas', 'icon', el); cv.width = cv.height = 64;
    const count = h('span', 'count', el), dur = h('i', 'dur', el), durFill = h('b', '', dur);
    return { el, cv, count, dur, durFill, key: '' };
  },
  paintSlot(view, s) {
    const key = s ? s.name + ':' + s.n + ':' + (s.dur || '') + ':' + this.style + (s.ench ? 'e' : '') : '-' + this.style;
    if (view.key === key) return;
    view.key = key;
    const g = view.cv.getContext('2d'); g.clearRect(0, 0, 64, 64);
    view.count.textContent = s && s.n > 1 ? s.n : '';
    view.dur.style.display = 'none';
    view.el.classList.toggle('enchanted', !!(s && s.ench));
    if (!s) return;
    ICONS.draw(g, s.name, 64, this.style);
    const max = maxDurability(ITEMS[s.name]);
    if (max && s.dur < max) { view.dur.style.display = 'block'; const f = s.dur / max; view.durFill.style.width = (f * 100) + '%'; view.durFill.style.background = 'hsl(' + Math.round(f * 110) + ',90%,50%)'; }
  },
  describe(s) {
    const d = ITEMS[s.name];
    let html = '<b>' + d.label + '</b>';
    if (s.ench) for (const k in s.ench) html += '<br><i>' + RUNES[k].name + ' ' + ['I', 'II', 'III', 'IV', 'V'][s.ench[k] - 1] + '</i>';
    if (d.damage) html += '<br><small>Damage ' + d.damage + '</small>';
    if (d.armor) html += '<br><small>Armour ' + d.armor.points + '</small>';
    if (d.food) html += '<br><small>Food ' + d.food.hunger + '</small>';
    const max = maxDurability(d); if (max) html += '<br><small>Durability ' + Math.max(0, s.dur) + ' / ' + max + '</small>';
    if (d.potion) html += '<br><small>' + (d.potion.dur ? d.potion.dur + ' s' : 'Instant') + '</small>';
    return html;
  },
  showTip(html) { if (!html) { this.tooltip.style.display = 'none'; return; } this.tooltip.innerHTML = html; this.tooltip.style.display = 'block'; if (this.mouse) { this.tooltip.style.left = (this.mouse.x + 16) + 'px'; this.tooltip.style.top = (this.mouse.y - 10) + 'px'; } },
  toast(text, kind) {
    if (!this.toasts) return;
    const t = h('div', 'toast ' + (kind || ''), this.toasts, text);
    while (this.toasts.children.length > 5) this.toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 500); }, kind === 'milestone' ? 5200 : 3200);
  },
  chat(text, cls) {
    const l = h('div', 'chatline ' + (cls || ''), this.chatLog, text);
    this.chatLines.push(l); if (this.chatLines.length > 40) this.chatLines.shift().remove();
    setTimeout(() => l.classList.add('old'), 9000);
  },
  nameCard(title, subtitle, seconds) {
    this.card.innerHTML = ''; h('div', 'nc-title', this.card, title); h('div', 'nc-sub', this.card, subtitle || '');
    this.card.classList.add('show'); clearTimeout(this.cardT); this.cardT = setTimeout(() => this.card.classList.remove('show'), (seconds || 4) * 1000);
  },
  hideCard() { this.card.classList.remove('show'); },
  setHidden(v) { this.hidden = v; this.hud.style.visibility = v ? 'hidden' : 'visible'; },

  // heart-shards, loaves, shields and bubbles: original HUD glyphs drawn on a canvas
  drawStatus() {
    const p = this.game.player, cv = this.status, g = cv.getContext('2d');
    const armor = p.armorPoints();
    const key = [Math.ceil(p.hp), p.food, armor, Math.ceil(p.air / 30), p.mode, this.style, p.hurtT > 0 ? p.hurtT & 2 : 0, p.has('poison') ? 1 : 0, p.hp <= 4 ? (this.game.state.ticks >> 2) & 1 : 0].join();
    if (this.cache.status === key) return;
    this.cache.status = key;
    g.clearRect(0, 0, cv.width, cv.height);
    cv.style.display = p.mode === 'survival' ? 'block' : 'none';
    if (p.mode !== 'survival') return;
    const css = getComputedStyle(document.body);
    const col = (n, d) => (css.getPropertyValue(n).trim() || d);
    const hpC = p.has('poison') ? '#7ab82a' : col('--hp', '#e0344c'), foodC = col('--food', '#d8912c'), armC = col('--armor', '#b8c4d4'), airC = col('--air', '#5ac8ff'), empty = col('--pip-empty', 'rgba(0,0,0,.45)'), line = col('--pip-line', 'rgba(0,0,0,.85)');
    const blocky = this.style === 'classic' || this.style === 'handheld' || this.style === 'console';
    const shapes = {
      heart: [[10, 19], [2, 11], [1, 6], [4, 2], [8, 3], [10, 6], [12, 3], [16, 2], [19, 6], [18, 11]],
      loaf: [[2, 13], [3, 8], [7, 4], [13, 4], [17, 8], [18, 13], [16, 17], [4, 17]],
      guard: [[10, 19], [3, 13], [2, 3], [10, 1], [18, 3], [17, 13]],
      bubble: [[7, 3], [13, 3], [17, 7], [17, 13], [13, 17], [7, 17], [3, 13], [3, 7]],
    };
    const pip = (x, y, shape, fill, frac) => {
      const path = () => { g.beginPath(); shapes[shape].forEach(([a, b], i) => { const px = blocky ? Math.round(a / 3) * 3 : a, py = blocky ? Math.round(b / 3) * 3 : b; i ? g.lineTo(x + px, y + py) : g.moveTo(x + px, y + py); }); g.closePath(); };
      path(); g.fillStyle = empty; g.fill();
      if (frac > 0) { g.save(); g.beginPath(); g.rect(x, y, 20 * frac, 22); g.clip(); path(); g.fillStyle = fill; g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 4, y + 5, 4, 3); g.restore(); }
      path(); g.strokeStyle = line; g.lineWidth = this.style === 'neon' ? 1 : 2; g.stroke();
    };
    const shake = p.hp <= 4 ? 1 : 0;
    for (let i = 0; i < 10; i++) pip(4 + i * 22, 36 + (shake && ((this.game.state.ticks >> 2) + i) % 2 ? -2 : 0), 'heart', p.hurtT > 6 ? '#ffffff' : hpC, PH.clamp((p.hp - i * 2) / 2, 0, 1));
    for (let i = 0; i < 10; i++) pip(cv.width - 26 - i * 22, 36, 'loaf', foodC, PH.clamp((p.food - i * 2) / 2, 0, 1));
    if (armor > 0) for (let i = 0; i < 10; i++) pip(4 + i * 22, 10, 'guard', armC, PH.clamp((armor - i * 2) / 2, 0, 1));
    if (p.air < 299) for (let i = 0; i < 10; i++) if (p.air / 30 > i) pip(cv.width - 26 - i * 22, 10, 'bubble', airC, 1);
  },

  update(dt) {
    const g = this.game, p = g.player;
    if (!p) return;
    for (let i = 0; i < 9; i++) { this.paintSlot(this.hotSlots[i], p.inv.get(i)); this.hotSlots[i].el.classList.toggle('sel', i === p.sel); }
    this.paintSlot(this.offSlot, p.inv.get(40)); this.offSlot.el.style.display = p.inv.get(40) ? '' : 'none';
    this.hotbar.style.display = p.spectator ? 'none' : '';
    this.drawStatus();
    this.xpbar.style.display = p.mode === 'survival' ? '' : 'none';
    this.xpfill.style.width = (100 * p.xp / (8 + p.level * 2)) + '%';
    this.xplevel.textContent = p.level || '';
    const held = p.held();
    if ((held ? held.name : '') !== this.cache.held) { this.cache.held = held ? held.name : ''; this.nameEl.textContent = held ? ITEMS[held.name].label : ''; this.nameEl.classList.remove('show'); void this.nameEl.offsetWidth; if (held) this.nameEl.classList.add('show'); }
    const eff = [...p.effects].map(([k, v]) => k.replace(/_/g, ' ') + ' ' + Math.ceil(v.t / 20)).join('   ');
    if (eff !== this.cache.eff) { this.cache.eff = eff; this.effectsEl.textContent = eff; }
    this.cross.style.display = (this.screen || p.dead || p.spectator) ? 'none' : '';
    // damage, water and sleep veils
    let v = '';
    if (p.hurtT > 0) v = 'radial-gradient(ellipse at center, transparent 45%, rgba(190,0,10,' + (p.hurtT / 22).toFixed(2) + ') 100%)';
    else if (p.fire > 0) v = 'linear-gradient(transparent 60%, rgba(255,110,0,.35))';
    else if (p.has('darkness')) v = 'radial-gradient(ellipse at center, transparent 10%, rgba(0,0,0,.92) 70%)';
    else if (p.has('sleep')) v = 'radial-gradient(ellipse at center, transparent 20%, rgba(70,20,90,.6) 90%)';
    else if (p.has('slowness')) v = 'radial-gradient(ellipse at center, transparent 55%, rgba(170,220,255,.35) 100%)';
    if (v !== this.cache.vig) { this.cache.vig = v; this.vignette.style.background = v; }
    const sleepA = p.sleepingT > 0 ? Math.min(1, p.sleepingT / 40) : g.fadeAmount || 0;
    if (sleepA !== this.cache.fade) { this.cache.fade = sleepA; this.fade.style.opacity = sleepA; this.fade.style.display = sleepA > 0.001 ? 'block' : 'none'; }
    const goal = g.progress ? g.progress.goalText() : '';
    if (goal !== this.cache.goal) { this.cache.goal = goal; this.goal.innerHTML = goal ? '<small>Next</small> ' + goal : ''; }
    this.updateBossBars();
    if (this.debugOn) this.updateDebug(dt);
    if (this.screen && this.screen.update) this.screen.update(dt);
    const cs = p.cursor.s, ck = cs ? cs.name + cs.n + this.style : '';
    if (ck !== this.cache.cursor) { this.cache.cursor = ck; this.cursorEl.innerHTML = ''; if (cs) { ICONS.element(cs.name, 48, this.style, this.cursorEl); if (cs.n > 1) h('span', 'count', this.cursorEl, cs.n); this.cursorEl.style.display = 'block'; if (this.mouse) { this.cursorEl.style.left = this.mouse.x + 'px'; this.cursorEl.style.top = this.mouse.y + 'px'; } } else this.cursorEl.style.display = 'none'; }
  },
  updateBossBars() {
    const bars = this.game.bosses ? this.game.bosses.bars() : [];
    const key = bars.map(b => b.name + Math.round(b.frac * 200) + b.note).join();
    if (key === this.cache.boss) return;
    this.cache.boss = key; this.bossWrap.innerHTML = '';
    for (const b of bars) { const w = h('div', 'bossbar', this.bossWrap); h('div', 'bossname', w, b.name + (b.note ? ' — ' + b.note : '')); const track = h('div', 'bosstrack', w); const f = h('div', 'bossfill', track); f.style.width = (b.frac * 100) + '%'; if (b.color) f.style.background = b.color; }
  },
  updateDebug(dt) {
    this.fpsT = (this.fpsT || 0) + dt; this.frames = (this.frames || 0) + 1;
    if (this.fpsT < 0.4) return;
    const g = this.game, p = g.player, w = g.world, x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z);
    const fps = this.frames / this.fpsT; this.fpsT = 0; this.frames = 0;
    const info = GFX.r.info;
    this.debug.textContent = [
      'Prismhold  ' + fps.toFixed(0) + ' fps   ' + (1000 / Math.max(1, fps)).toFixed(1) + ' ms',
      'XYZ ' + p.x.toFixed(2) + ' / ' + p.y.toFixed(2) + ' / ' + p.z.toFixed(2) + '   facing ' + g.bearing(p.yaw + Math.PI),
      'chunk ' + (x >> 4) + ',' + (z >> 4) + '   dimension ' + ['Overworld', 'Cinder Deep', 'Pale Reach'][w.dim],
      'biome ' + PH.BIOMES[w.biomeAt(x, z)].label + (w.gen.caveBiome && w.gen.caveBiome(x, y, z) >= 0 && y < w.gen.heightAt(x, z) - 6 ? ' / ' + PH.BIOMES[w.gen.caveBiome(x, y, z)].label : ''),
      'light sky ' + w.skyLight(x, y, z) + ' block ' + w.blockLight(x, y, z),
      'time ' + g.state.time + '  day ' + (g.state.day + 1) + '  moon ' + g.state.moonPhase + '  weather ' + g.weather.kind,
      'chunks ' + w.chunks.size + '  drawn meshes ' + (w.stats.drawn || 0) + '  quads ' + w.stats.quads.toLocaleString(),
      'entities ' + g.entities.list.length + '  particles ' + g.fx.list.length,
      'draw calls ' + info.render.calls + '  triangles ' + info.render.triangles.toLocaleString(),
      'lens ' + g.lens.name + '   seed ' + g.state.seed,
      p.target ? 'target ' + PH.BLOCKS[w.id(p.target.x, p.target.y, p.target.z)].label + ' ' + p.target.x + ',' + p.target.y + ',' + p.target.z + ' state ' + (w.get(p.target.x, p.target.y, p.target.z) >> 10) : (p.targetEntity ? 'target ' + p.targetEntity.def.name + ' hp ' + p.targetEntity.hp.toFixed(0) : ''),
    ].join('\n');
  },

  isOpen() { return !!this.screen; },
  open(name, data) {
    if (!SCREENS[name]) return;
    if (this.screen) this.close(true);
    const el = h('div', 'screen screen-' + name, this.screenHost);
    const scr = { name, el, data: data || {} };
    this.screen = scr;
    SCREENS[name](scr, this);
    this.showTip(null);
    if (this.game.input) this.game.input.release();
    if (this.game.audio) this.game.audio.event('ui_open', null);
  },
  close(silent) {
    const s = this.screen; if (!s) return;
    this.screen = null;
    if (s.onClose) s.onClose();
    const p = this.game.player;
    if (p && p.cursor.s) { const left = p.inv.add(p.cursor.s, 0, 36); if (left > 0) p.dropStack(Object.assign(cloneStack(p.cursor.s), { n: left })); p.cursor.s = null; }
    s.el.remove();
    this.showTip(null);
    if (!silent && this.game.input) this.game.input.capture();
  },
};
const SCREENS = {};
