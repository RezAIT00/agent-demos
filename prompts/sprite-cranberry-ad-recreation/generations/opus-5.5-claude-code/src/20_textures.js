// ============================================================================
//  PROCEDURAL TEXTURES (canvas-generated; no image files)
// ============================================================================
const texCache = new Map();
function ctex(key, fn) { if (!texCache.has(key)) texCache.set(key, fn()); return texCache.get(key); }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(canvas, { srgb = true, repeat = [1, 1], wrap = true, nearest = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = Math.min(8, MAX_ANISO);
  if (nearest) { t.magFilter = THREE.NearestFilter; }
  t.needsUpdate = true;
  return t;
}
// periodic value noise for tileable textures
function pnoise2(x, y, px, py, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a, b) => hash3(((a % px) + px) % px, ((b % py) + py) % py, seed);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
function pfbm(x, y, px, py, oct = 4, seed = 0) {
  let a = 0.5, s = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * pnoise2(x * f, y * f, px * f, py * f, seed + i); f *= 2; a *= 0.5; }
  return s;
}
// height (Float32Array w*h, 0..1) -> normal map canvas
function heightToNormalCanvas(hgt, w, h, strength = 2) {
  const c = mkCanvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = hgt[y * w + ((x - 1 + w) % w)], xr = hgt[y * w + ((x + 1) % w)];
    const yu = hgt[((y - 1 + h) % h) * w + x], yd = hgt[((y + 1) % h) * w + x];
    let nx = (xl - xr) * strength, ny = (yd - yu) * strength, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4;
    d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function canvasHeight(c) {
  const ctx = c.getContext('2d'), d = ctx.getImageData(0, 0, c.width, c.height).data, out = new Float32Array(c.width * c.height);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] / 255;
  return out;
}

// ---------- knit ----------
// stitch tile: V-shaped pair of legs. Returns {shade (canvas, multiply), height (canvas)}
function stitchTile(cw, ch) {
  return ctex(`stitch${cw}x${ch}`, () => {
    const shade = mkCanvas(cw, ch), hc = mkCanvas(cw, ch);
    for (const [cv, isH] of [[shade, false], [hc, true]]) {
      const x = cv.getContext('2d');
      x.fillStyle = isH ? '#000' : '#2a2a2a'; x.fillRect(0, 0, cw, ch);
      for (const s of [-1, 1]) {
        for (const oy of [-ch, 0, ch]) {
          x.save();
          x.translate(cw / 2 + s * cw * 0.22, ch * 0.5 + oy);
          x.rotate(s * -0.62);
          const g = x.createRadialGradient(0, -ch * 0.08, 0, 0, 0, ch * 0.62);
          if (isH) { g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#aaa'); g.addColorStop(1, '#000'); }
          else { g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#d9d9d9'); g.addColorStop(0.85, '#7a7a7a'); g.addColorStop(1, '#3a3a3a'); }
          x.fillStyle = g;
          x.beginPath(); x.ellipse(0, 0, cw * 0.26, ch * 0.62, 0, 0, TAU); x.fill();
          x.restore();
        }
      }
    }
    return { shade, hc };
  });
}
// colorAt(i, j, cols, rows) -> css color for stitch column i (0=left) row j (0=top)
function knitTex(key, cols, rows, colorAt, { cw = 16, ch = 14, normalStrength = 3.5, fuzz = 0.0 } = {}) {
  return ctex('knit:' + key, () => {
    const w = cols * cw, h = rows * ch;
    const c = mkCanvas(w, h), x = c.getContext('2d');
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { x.fillStyle = colorAt(i, j, cols, rows); x.fillRect(i * cw, j * ch, cw, ch); }
    const tile = stitchTile(cw, ch);
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = x.createPattern(tile.shade, 'repeat'); x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    // fibre noise
    const r = RNG(w + h + key.length);
    x.globalAlpha = 0.08;
    for (let k = 0; k < (w * h) / 60; k++) {
      x.strokeStyle = r() < 0.5 ? '#000' : '#fff';
      const px = r() * w, py = r() * h, a = r() * TAU, l = 2 + r() * 5;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
    x.globalAlpha = 1;
    const map = toTex(c);
    // normal map from tile, repeated
    const hgt = canvasHeight(tile.hc);
    const nc = heightToNormalCanvas(hgt, cw, ch, normalStrength);
    const nmap = toTex(nc, { srgb: false, repeat: [cols, rows] });
    return { map, normalMap: nmap, cols, rows };
  });
}
const css = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
function jitterColor(hex, amt, seedA, seedB) {
  const c = C(hex); const n = (hash3(seedA, seedB, 11) - 0.5) * amt;
  return css(clamp(c.r + n) * 255, clamp(c.g + n) * 255, clamp(c.b + n) * 255);
}
// pixel-art sprites for knit motifs
const SANTA_ART = [
  '.........WW..........',
  '........WWWW.........',
  '.......RRWWR.........',
  '......RRRRRRR........',
  '.....RRRRRRRRR.......',
  '....RRRRRRRRRRR......',
  '...WWWWWWWWWWWWW.....',
  '...WWWWWWWWWWWWW.....',
  '...SSSSSSSSSSSSS.....',
  '...SSKSSSSSSKSSS.....',
  '...SSSSSSRSSSSSS.....',
  '..WWSSSSSSSSSSSWW....',
  '..WWWWWWWWWWWWWWW....',
  '..WWWWWRRRRWWWWWW....',
  '...WWWWWWWWWWWWW.....',
  '...RRWWWWWWWWWRR.....',
  '..RRRRWWWWWWWRRRR....',
  '..RRRRRRWWWRRRRRR....',
  '..KKKKKKYYYKKKKKK....',
  '..RRRRRRRRRRRRRRR....',
  '..WWWWWWWWWWWWWWW....',
];
const ART_COL = { R: '#c8202a', W: '#f2efe6', S: '#e9b48e', K: '#151515', G: '#2f7d3a', Y: '#e2b43a', B: '#2a5bb0' };
function artAt(art, ox, oy, i, j) {
  const y = j - oy, x = i - ox;
  if (y < 0 || y >= art.length || x < 0 || x >= art[0].length) return null;
  const ch = art[y][x];
  return ch === '.' ? null : ART_COL[ch];
}
// Fair Isle helpers
function fairIsleRow(i, j, kind) {
  switch (kind) {
    case 'dots': return (i + (j % 2)) % 3 === 0;
    case 'diamond': { const m = (i % 8); const k = Math.abs(m - 4); return k === (j % 4) || k === 4 - (j % 4); }
    case 'zig': return ((i + j) % 6 === 0) || ((i - j + 60) % 6 === 0);
    case 'check': return (Math.floor(i / 2) + Math.floor(j / 2)) % 2 === 0;
    case 'cross': return (i % 6 === 3 && j % 4 !== 0) || (j % 4 === 2 && i % 6 >= 2 && i % 6 <= 4);
    default: return false;
  }
}

// ---------- garments ----------
function tSweaterKids(variant = 'mustard') {
  if (variant === 'teal') return knitTex('kidTeal', 64, 64, (i, j) => (j >= 20 && j <= 26) ? (fairIsleRow(i, j, 'diamond') ? '#f1ead8' : '#167a7a') : jitterColor('#1f8c8a', 0.04, i, j));
  if (variant === 'forest') return knitTex('kidForest', 64, 64, (i, j) => (j === 24 || j === 25) ? '#c8322e' : jitterColor('#2f5a34', 0.04, i, j));
  return knitTex('kidMustard', 64, 64, (i, j) => jitterColor(Math.floor(j / 7) % 3 === 0 ? '#23305a' : '#d39a2a', 0.04, i, j));
}
function tPlainKnit(key, hex, cols = 64, rows = 64, jit = 0.04) {
  return knitTex(key, cols, rows, (i, j) => jitterColor(hex, jit, i, j));
}
function tStripedKnit(key, a, b, period = 6, cols = 64, rows = 64) {
  return knitTex(key, cols, rows, (i, j) => jitterColor(Math.floor(j / period) % 2 ? a : b, 0.04, i, j));
}
function tAuntieSweater() {
  return knitTex('auntieKnit', 64, 64, (i, j) => {
    if (j >= 16 && j <= 18 && fairIsleRow(i, j, 'dots')) return '#e3b23c';
    if (j >= 40 && j <= 42 && fairIsleRow(i, j, 'dots')) return '#e3b23c';
    return jitterColor('#7a1f36', 0.04, i, j);
  });
}
function tScarfCheck() {
  return knitTex('scarf', 48, 48, (i, j) => (Math.floor(i / 6) + Math.floor(j / 6)) % 2 ? jitterColor('#6fb02a', 0.05, i, j) : jitterColor('#3f7f22', 0.05, i, j), { cw: 18, ch: 16 });
}
function tHeroHoodie() {
  return knitTex('heroKnit', 64, 80, (i, j) => {
    if (j >= 22 && j <= 30) return fairIsleRow(i, j, 'diamond') ? '#efe6d2' : '#1f5a3a';
    if (j === 20 || j === 32) return i % 2 ? '#efe6d2' : '#1f5a3a';
    return jitterColor('#2a6a44', 0.05, i, j);
  });
}
function tStockingKnit(base, alt) {
  return knitTex('stock' + base + alt, 40, 60, (i, j) => {
    if (j < 9) return jitterColor('#f1ede4', 0.05, i, j); // cuff
    if (j >= 14 && j <= 18) return fairIsleRow(i, j, 'zig') ? alt : '#f1ede4';
    if (j >= 26 && j <= 30) return fairIsleRow(i, j, 'diamond') ? '#f1ede4' : alt;
    if (j >= 38 && j <= 40) return fairIsleRow(i, j, 'dots') ? '#f1ede4' : base;
    if (j >= 48) return jitterColor(alt, 0.05, i, j); // toe/heel
    return jitterColor(base, 0.05, i, j);
  }, { cw: 14, ch: 12 });
}

// ---------- quilted vest ----------
function tQuilted() {
  return ctex('quilted', () => {
    const w = 512, h = 512, c = mkCanvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#ece6dc'; x.fillRect(0, 0, w, h);
    const hc = mkCanvas(w, h), hx = hc.getContext('2d');
    hx.fillStyle = '#000'; hx.fillRect(0, 0, w, h);
    const bands = 7;
    for (let b = 0; b < bands; b++) {
      const y0 = (b / bands) * h, y1 = ((b + 1) / bands) * h;
      const g = hx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, '#222'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, '#222');
      hx.fillStyle = g; hx.fillRect(0, y0, w, y1 - y0);
      const g2 = x.createLinearGradient(0, y0, 0, y1);
      g2.addColorStop(0, 'rgba(0,0,0,0.25)'); g2.addColorStop(0.45, 'rgba(255,255,255,0.08)'); g2.addColorStop(1, 'rgba(0,0,0,0.22)');
      x.fillStyle = g2; x.fillRect(0, y0, w, y1 - y0);
      // running stitch seam
      x.fillStyle = '#5a3a22';
      for (let sx = 4; sx < w; sx += 22) x.fillRect(sx, y1 - 3, 12, 4);
    }
    const r = RNG(5);
    x.globalAlpha = 0.05;
    for (let k = 0; k < 6000; k++) { x.fillStyle = r() < 0.5 ? '#000' : '#fff'; x.fillRect(r() * w, r() * h, 2, 2); }
    x.globalAlpha = 1;
    return { map: toTex(c), normalMap: toTex(heightToNormalCanvas(canvasHeight(hc), w, h, 3), { srgb: false }) };
  });
}

// ---------- bricks ----------
function tBrick() {
  return ctex('brick', () => {
    const w = 1024, h = 1024, c = mkCanvas(w, h), x = c.getContext('2d');
    const hc = new Float32Array(w * h);
    const rows = 12, bw = w / 4, bh = h / rows, mortar = 7;
    x.fillStyle = '#4a2214'; x.fillRect(0, 0, w, h);
    const r = RNG(77);
    const tones = ['#c9542c', '#d8663a', '#b84a28', '#e07842', '#c25a35', '#a94326', '#d26e44'];
    for (let j = 0; j < rows; j++) {
      const off = (j % 2) * bw / 2;
      for (let i = -1; i < 5; i++) {
        const x0 = i * bw + off + mortar / 2, y0 = j * bh + mortar / 2, ww = bw - mortar, hh = bh - mortar;
        const base = C(tones[Math.floor(r() * tones.length)]);
        const g = x.createLinearGradient(x0, y0, x0 + ww, y0 + hh);
        const l1 = base.clone().offsetHSL(0, 0, 0.05), l2 = base.clone().offsetHSL(0.01, 0, -0.06);
        g.addColorStop(0, '#' + l1.getHexString()); g.addColorStop(1, '#' + l2.getHexString());
        x.fillStyle = g; x.beginPath(); x.roundRect(x0, y0, ww, hh, 6); x.fill();
        // soot / grime
        for (let k = 0; k < 18; k++) {
          x.fillStyle = `rgba(${r() < 0.5 ? '40,15,5' : '255,210,170'},${0.05 + r() * 0.08})`;
          x.beginPath(); x.ellipse(x0 + r() * ww, y0 + r() * hh, 4 + r() * 30, 3 + r() * 10, r() * 3, 0, TAU); x.fill();
        }
        for (let yy = Math.max(0, y0 | 0); yy < Math.min(h, y0 + hh); yy++)
          for (let xx = Math.max(0, x0 | 0); xx < Math.min(w, x0 + ww); xx++) {
            const ex = Math.min(xx - x0, x0 + ww - xx), ey = Math.min(yy - y0, y0 + hh - yy);
            const e = Math.min(1, Math.min(ex, ey) / 7);
            hc[yy * w + xx] = 0.55 + 0.45 * e + 0.08 * pfbm(xx / 24, yy / 24, w / 24, h / 24, 3, 3);
          }
      }
    }
    return { map: toTex(c), normalMap: toTex(heightToNormalCanvas(hc, w, h, 6), { srgb: false }) };
  });
}

// ---------- wood ----------
function tWood(key, { base = '#a8743f', dark = '#6e4524', planks = 6, vertical = false, w = 1024, h = 1024, gap = true } = {}) {
  return ctex('wood:' + key, () => {
    const c = mkCanvas(w, h), x = c.getContext('2d'), hc = new Float32Array(w * h);
    const img = x.createImageData(w, h), d = img.data;
    const b = C(base), dk = C(dark);
    const r = RNG(key.length * 31);
    const tones = Array.from({ length: planks }, () => r.range(-0.08, 0.08));
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const u = vertical ? xx : yy, v = vertical ? yy : xx;
      const pl = Math.floor((u / (vertical ? w : h)) * planks);
      const pu = ((u / (vertical ? w : h)) * planks) % 1;
      const grain = Math.sin(v * 0.02 + pfbm(v / 90, u / 12, 64, 256, 4, pl) * 14 + pl * 7) * 0.5 + 0.5;
      let k = 0.25 + 0.55 * Math.pow(grain, 2.2) + tones[pl];
      const edge = gap ? smooth(0, 0.02, pu) * smooth(1, 0.98, pu) : 1;
      k = k * (0.55 + 0.45 * edge);
      const i = (yy * w + xx) * 4;
      d[i] = (lerp(b.r, dk.r, k)) ** (1 / 2.2) * 255; d[i + 1] = (lerp(b.g, dk.g, k)) ** (1 / 2.2) * 255; d[i + 2] = (lerp(b.b, dk.b, k)) ** (1 / 2.2) * 255; d[i + 3] = 255;
      hc[yy * w + xx] = 0.5 * edge + 0.1 * grain;
    }
    x.putImageData(img, 0, 0);
    return { map: toTex(c), normalMap: toTex(heightToNormalCanvas(hc, w, h, 3), { srgb: false }) };
  });
}

// ---------- clay skin micro-normal ----------
function tClayNormal() {
  return ctex('clayN', () => {
    const w = 512, h = 512, hc = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = pfbm(x / 32, y / 32, 16, 16, 4, 9) * 0.7 + pfbm(x / 6, y / 6, 512 / 6, 512 / 6, 2, 4) * 0.15;
      // thumb-print arcs
      v += 0.06 * Math.sin((Math.hypot(((x + 37) % 128) - 64, ((y + 11) % 128) - 64)) * 0.9);
      hc[y * w + x] = v;
    }
    return toTex(heightToNormalCanvas(hc, w, h, 2.5), { srgb: false, repeat: [3, 3] });
  });
}
function tFabricNormal() {
  return ctex('fabricN', () => {
    const w = 256, h = 256, hc = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hc[y * w + x] = 0.5 + 0.25 * Math.sin(x * 0.8) * Math.sin(y * 0.8) + 0.2 * pfbm(x / 8, y / 8, 32, 32, 3, 2);
    return toTex(heightToNormalCanvas(hc, w, h, 1.5), { srgb: false, repeat: [8, 8] });
  });
}

// ---------- foliage cards ----------
function tFirBranch() {
  return ctex('fir', () => {
    const w = 256, h = 512, c = mkCanvas(w, h), x = c.getContext('2d');
    const r = RNG(12);
    x.clearRect(0, 0, w, h);
    const drawBranch = (x0, y0, x1, y1, width, depth) => {
      x.strokeStyle = '#3a2a14'; x.lineWidth = width; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(len / 3.2);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      for (let i = 2; i < n; i++) {
        const t = i / n, px = lerp(x0, x1, t), py = lerp(y0, y1, t);
        for (const s of [-1, 1]) {
          const a = ang + s * (0.85 + r() * 0.25);
          const nl = (16 + r() * 8) * (1 - t * 0.45) * (depth ? 0.6 : 1);
          const g = 90 + r() * 70;
          x.strokeStyle = `rgb(${30 + r() * 30},${g},${35 + r() * 25})`;
          x.lineWidth = 2.6;
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * nl, py + Math.sin(a) * nl); x.stroke();
        }
      }
    };
    drawBranch(w / 2, h - 4, w / 2, 8, 4, 0);
    for (let i = 0; i < 5; i++) {
      const y = h - 70 - i * 80, s = i % 2 ? 1 : -1;
      drawBranch(w / 2, y, w / 2 + s * (70 - i * 6), y - 90, 2, 1);
      drawBranch(w / 2, y - 30, w / 2 - s * (60 - i * 6), y - 110, 2, 1);
    }
    return toTex(c, { wrap: false });
  });
}
function tFernFrond(color = '#3f9a2e') {
  return ctex('fern' + color, () => {
    const w = 256, h = 512, c = mkCanvas(w, h), x = c.getContext('2d');
    const base = C(color);
    x.strokeStyle = '#2f6b1f'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, h - 2); x.quadraticCurveTo(w / 2 + 10, h / 2, w / 2, 6); x.stroke();
    const n = 15;
    for (let i = 0; i < n; i++) {
      const t = i / n, y = lerp(h - 30, 20, t), len = lerp(105, 20, t);
      for (const s of [-1, 1]) {
        x.save(); x.translate(w / 2, y); x.rotate(s * 1.1 - s * 0.15);
        const g = x.createLinearGradient(0, 0, 0, -len);
        const l = base.clone().offsetHSL(0, 0, 0.12 * (1 - t));
        g.addColorStop(0, '#' + base.getHexString()); g.addColorStop(1, '#' + l.getHexString());
        x.fillStyle = g;
        x.beginPath(); x.ellipse(0, -len / 2, 10 * (1 - t * 0.5), len / 2, 0, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(20,60,10,0.6)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -len); x.stroke();
        x.restore();
      }
    }
    return toTex(c, { wrap: false });
  });
}

// ---------- gift wraps ----------
function tGift(kind) {
  return ctex('gift:' + kind, () => {
    const w = 512, h = 512, c = mkCanvas(w, h), x = c.getContext('2d');
    const red = '#c81e2a', green = '#2f9a3a', white = '#f4efe6', lime = '#8fd13a';
    if (kind === 'diag') {
      x.fillStyle = red; x.fillRect(0, 0, w, h);
      x.strokeStyle = lime; x.lineWidth = 26;
      for (let k = -w; k < w * 2; k += 70) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke(); }
      x.strokeStyle = white; x.lineWidth = 6;
      for (let k = -w + 35; k < w * 2; k += 70) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke(); }
    } else if (kind === 'stripes') {
      const cols = [red, white, green, white];
      for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % 4]; x.fillRect(0, (i * h) / 16, w, h / 16 + 1); }
    } else if (kind === 'vstripes') {
      const cols = [red, '#f3e2c0', green, '#f3e2c0'];
      for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % 4]; x.fillRect((i * w) / 16, 0, w / 16 + 1, h); }
    } else if (kind === 'snow') {
      x.fillStyle = red; x.fillRect(0, 0, w, h);
      x.strokeStyle = white; x.lineWidth = 5; x.lineCap = 'round';
      const r = RNG(3);
      for (let k = 0; k < 26; k++) {
        const cx = r() * w, cy = r() * h, s = 18 + r() * 16;
        for (let a = 0; a < 6; a++) {
          const an = (a * PI) / 3; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(an) * s, cy + Math.sin(an) * s); x.stroke();
          x.beginPath(); x.moveTo(cx + Math.cos(an) * s * 0.6, cy + Math.sin(an) * s * 0.6);
          x.lineTo(cx + Math.cos(an + 0.5) * s * 0.85, cy + Math.sin(an + 0.5) * s * 0.85); x.stroke();
        }
      }
    } else if (kind === 'greenzig') {
      x.fillStyle = lime; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#4fa52a'; x.lineWidth = 10;
      for (let y = 20; y < h; y += 46) { x.beginPath(); for (let xx = 0; xx <= w; xx += 32) x.lineTo(xx, y + ((xx / 32) % 2 ? 14 : -14)); x.stroke(); }
    } else if (kind === 'greenwhite') {
      for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#46b53a'; x.fillRect(0, (i * h) / 12, w, h / 12 + 1); }
    } else if (kind === 'gold') {
      x.fillStyle = '#c99a3a'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e8c46a'; for (let k = 0; k < 200; k++) x.fillRect((k * 53) % w, (k * 97) % h, 6, 6);
    } else if (kind === 'cardboard') {
      x.fillStyle = '#b48a58'; x.fillRect(0, 0, w, h);
      x.globalAlpha = 0.15; for (let y = 0; y < h; y += 6) { x.fillStyle = y % 12 ? '#8a6638' : '#d1a873'; x.fillRect(0, y, w, 3); } x.globalAlpha = 1;
    }
    return toTex(c);
  });
}
function tBauble(kind) {
  return ctex('bauble:' + kind, () => {
    const w = 256, h = 128, c = mkCanvas(w, h), x = c.getContext('2d');
    if (kind === 'redgold') { x.fillStyle = '#d6a02a'; x.fillRect(0, 0, w, h); x.fillStyle = '#b01822'; x.fillRect(0, h * 0.38, w, h * 0.24); }
    else if (kind === 'red') { x.fillStyle = '#b8141f'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8c060'; x.font = 'bold 40px Arial'; for (let i = 0; i < 3; i++) x.fillText('❄', 10 + i * 85, h * 0.62); }
    else if (kind === 'green') { x.fillStyle = '#2aa02a'; x.fillRect(0, 0, w, h); x.fillStyle = '#a8e060'; x.fillRect(0, h * 0.45, w, h * 0.08); }
    else if (kind === 'gold') { x.fillStyle = '#d8a83a'; x.fillRect(0, 0, w, h); }
    return toTex(c);
  });
}

// ---------- curtains / walls ----------
function tCurtain(hex, key) {
  return ctex('curtain:' + key, () => {
    const w = 512, h = 64, c = mkCanvas(w, h), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, w, 0), base = C(hex);
    for (let i = 0; i <= 16; i++) {
      const k = 0.5 + 0.5 * Math.sin((i / 16) * TAU * 4);
      const cc = base.clone().multiplyScalar(0.55 + 0.6 * k);
      g.addColorStop(i / 16, '#' + cc.getHexString());
    }
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    return toTex(c);
  });
}
function tWallpaper(hex, key, stripe = 0) {
  return ctex('wall:' + key, () => {
    const w = 512, h = 512, c = mkCanvas(w, h), x = c.getContext('2d');
    x.fillStyle = hex; x.fillRect(0, 0, w, h);
    const r = RNG(key.length);
    for (let k = 0; k < 4000; k++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},0.03)`; x.fillRect(r() * w, r() * h, 3, 3); }
    if (stripe) { x.fillStyle = 'rgba(0,0,0,0.06)'; for (let i = 0; i < w; i += 64) x.fillRect(i, 0, 24, h); }
    return toTex(c);
  });
}

// ---------- the can label (invented brand: "Frostberry") ----------
const BRAND = 'Frostberry';
function drawBrandWord(x, cx, cy, size, fill = '#fff', stroke = null) {
  x.save();
  x.translate(cx, cy);
  x.font = `800 ${size}px "Segoe UI","Trebuchet MS",Verdana,sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (stroke) { x.lineJoin = 'round'; x.strokeStyle = stroke; x.lineWidth = size * 0.1; x.strokeText(BRAND, 0, 0); }
  x.fillStyle = fill; x.fillText(BRAND, 0, 0);
  x.restore();
}
function drawBrandEmblem(x, cx, cy, s, ring = '#ffffff', berry = '#e8344a') {
  // original emblem: a ring holding a six-arm snowflake with one berry at its heart
  x.save(); x.translate(cx, cy); x.scale(s, s);
  x.strokeStyle = ring; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 34, 0, TAU); x.stroke();
  x.lineCap = 'round'; x.lineWidth = 4;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU; x.save(); x.rotate(a);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -26); x.moveTo(0, -15); x.lineTo(-7, -21); x.moveTo(0, -15); x.lineTo(7, -21); x.stroke();
    x.restore();
  }
  x.fillStyle = berry; x.beginPath(); x.arc(0, 0, 8, 0, TAU); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.arc(-2.5, -2.5, 2.5, 0, TAU); x.fill();
  x.restore();
}
function tCanLabel(variant = 'cran') {
  return ctex('can:' + variant, () => {
    const w = 1024, h = 512, c = mkCanvas(w, h), x = c.getContext('2d');
    let top, bot, word = '#ffffff', sub = 'sparkling', ring = '#ffffff';
    if (variant === 'cran') { top = '#d4243f'; bot = '#6e0c22'; }
    else if (variant === 'green') { top = '#2fae4a'; bot = '#0d5a2a'; sub = 'lime'; }
    else { top = '#e6e8ea'; bot = '#9aa0a6'; word = '#8a1a2a'; sub = 'zero'; ring = '#8a1a2a'; }
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bot);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = RNG(variant.length + 3);
    for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.06})`; x.beginPath(); x.arc(r() * w, r() * h, 4 + r() * 22, 0, TAU); x.fill(); }
    // two faces around the can
    for (const cx of [w * 0.25, w * 0.75]) {
      drawBrandEmblem(x, cx, h * 0.27, 1.6, ring);
      drawBrandWord(x, cx, h * 0.55, 74, word, variant === 'silver' ? null : 'rgba(40,0,10,0.35)');
      if (sub) { x.font = `600 40px "Segoe UI",Arial,sans-serif`; x.fillStyle = variant === 'silver' ? '#8a1a2a' : '#fff'; x.textAlign = 'center'; x.fillText(sub, cx, h * 0.72); }
      x.font = '18px Arial'; x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillText('12 FL OZ (355 mL)', cx - 120, h * 0.9);
    }
    return toTex(c);
  });
}

// ---------- TV pictures ----------
function drawCourt(x, w, h, { badge = false, players = [], crowd = true, t = 0 } = {}) {
  // arena crowd
  if (crowd) {
    const g = x.createLinearGradient(0, 0, 0, h * 0.45); g.addColorStop(0, '#2a1a1a'); g.addColorStop(1, '#5a3030');
    x.fillStyle = g; x.fillRect(0, 0, w, h * 0.45);
    const r = RNG(91);
    for (let k = 0; k < 500; k++) { x.fillStyle = r.pick(['#a33', '#ddd', '#3a3', '#c84', '#888', '#622', '#eee']); x.globalAlpha = 0.55; x.beginPath(); x.arc(r() * w, r() * h * 0.42, 3 + r() * 4, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
  }
  // floor
  const fg = x.createLinearGradient(0, h * 0.42, 0, h); fg.addColorStop(0, '#c99b5e'); fg.addColorStop(1, '#e2bb7e');
  x.fillStyle = fg; x.fillRect(0, h * 0.42, w, h * 0.58);
  x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 4;
  x.beginPath(); x.ellipse(w * 0.5, h * 0.75, w * 0.32, h * 0.16, 0, 0, TAU); x.stroke();
  x.beginPath(); x.moveTo(0, h * 0.5); x.lineTo(w, h * 0.5); x.stroke();
  x.fillStyle = '#2e9a4a'; x.beginPath(); x.moveTo(0, h * 0.55); x.lineTo(w * 0.18, h * 0.62); x.lineTo(0, h * 0.7); x.fill();
  for (const p of players) {
    x.fillStyle = p.c; x.beginPath(); x.ellipse(p.x * w, p.y * h, 10, 26, 0, 0, TAU); x.fill();
    x.fillStyle = '#5a3520'; x.beginPath(); x.arc(p.x * w, p.y * h - 32, 8, 0, TAU); x.fill();
  }
  if (badge) {
    x.save(); x.translate(w * 0.5, h * 0.22);
    x.fillStyle = '#d6246a'; x.beginPath(); x.ellipse(0, 0, w * 0.2, h * 0.13, 0, 0, TAU); x.fill();
    x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke();
    drawBrandEmblem(x, 0, -h * 0.06, 0.9);
    drawBrandWord(x, 0, h * 0.035, h * 0.07, '#fff', '#7a1a40');
    x.font = `600 ${h * 0.035}px "Segoe UI",Arial`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('sparkling', 0, h * 0.085);
    x.restore();
  }
}
function tTV(kind) {
  return ctex('tv:' + kind, () => {
    const w = 1024, h = 576, c = mkCanvas(w, h), x = c.getContext('2d');
    if (kind === 'badge') drawCourt(x, w, h, { badge: true, players: [{ x: 0.2, y: 0.62, c: '#e8e2c8' }, { x: 0.78, y: 0.6, c: '#b0202a' }] });
    else drawCourt(x, w, h, { players: [{ x: 0.3, y: 0.55, c: '#e8e2c8' }, { x: 0.62, y: 0.6, c: '#b0202a' }, { x: 0.8, y: 0.66, c: '#e8e2c8' }] });
    return toTex(c, { wrap: false });
  });
}

// ---------- sprites ----------
function tSoft() {
  return ctex('soft', () => {
    const s = 128, c = mkCanvas(s, s), x = c.getContext('2d');
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    return toTex(c, { wrap: false });
  });
}
function tSmoke() {
  return ctex('smoke', () => {
    const s = 256, c = mkCanvas(s, s), x = c.getContext('2d'), img = x.createImageData(s, s), d = img.data;
    for (let y = 0; y < s; y++) for (let xx = 0; xx < s; xx++) {
      const dx = xx / s - 0.5, dy = y / s - 0.5, r = Math.hypot(dx, dy) * 2;
      const n = pfbm(xx / 32, y / 32, 8, 8, 5, 21);
      const a = clamp((1 - r) * 1.4) * clamp(n * 1.6 - 0.15);
      const i = (y * s + xx) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255;
    }
    x.putImageData(img, 0, 0);
    return toTex(c, { wrap: false });
  });
}
function tSnowflake() {
  return ctex('snowflake', () => {
    const s = 128, c = mkCanvas(s, s), x = c.getContext('2d');
    x.translate(s / 2, s / 2); x.strokeStyle = '#fff'; x.lineCap = 'round'; x.shadowColor = '#fff'; x.shadowBlur = 6;
    for (let a = 0; a < 6; a++) {
      x.save(); x.rotate((a * PI) / 3);
      x.lineWidth = 6; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -54); x.stroke();
      x.lineWidth = 4;
      for (const k of [0.45, 0.72]) { x.beginPath(); x.moveTo(0, -54 * k); x.lineTo(14, -54 * k - 14); x.moveTo(0, -54 * k); x.lineTo(-14, -54 * k - 14); x.stroke(); }
      x.restore();
    }
    return toTex(c, { wrap: false });
  });
}
function tHolly() {
  return ctex('hollyglass', () => {
    const w = 512, h = 256, c = mkCanvas(w, h), x = c.getContext('2d');
    x.clearRect(0, 0, w, h);
    const r = RNG(8);
    for (let k = 0; k < 9; k++) {
      const cx = (k % 3) * 170 + 60 + r() * 30, cy = Math.floor(k / 3) * 85 + 40 + r() * 10;
      x.fillStyle = '#2f9a3a';
      for (const s of [-1, 1]) {
        x.save(); x.translate(cx, cy); x.rotate(s * 0.9);
        x.beginPath(); x.moveTo(0, 0);
        for (let i = 0; i <= 6; i++) { const t = i / 6; x.lineTo(s * t * 38, -Math.sin(t * PI) * 12 - (i % 2 ? 4 : 0)); }
        for (let i = 6; i >= 0; i--) { const t = i / 6; x.lineTo(s * t * 38, Math.sin(t * PI) * 10 + (i % 2 ? 4 : 0)); }
        x.fill(); x.restore();
      }
      x.fillStyle = '#d0142a';
      for (const [dx, dy] of [[-6, 6], [7, 4], [0, -4]]) { x.beginPath(); x.arc(cx + dx, cy + dy, 9, 0, TAU); x.fill(); }
    }
    return toTex(c);
  });
}
