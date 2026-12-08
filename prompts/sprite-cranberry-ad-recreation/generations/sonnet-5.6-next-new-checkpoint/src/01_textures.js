// ===================== procedural canvas textures =====================
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function toTex(c, { srgb = true, repeat = [1, 1], wrap = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  return t;
}
const TC = new Map();
const cached = (key, fn) => { if (!TC.has(key)) TC.set(key, fn()); return TC.get(key); };

// one knit stitch (a V made of two slanted ovals), as a height field tile
function stitchTile(cw, ch) {
  const [c, g] = canvas(cw, ch);
  g.fillStyle = '#555';
  g.fillRect(0, 0, cw, ch);
  g.filter = `blur(${Math.max(0.6, cw / 14)}px)`;
  for (let oy = -1; oy <= 1; oy++) {
    for (const [dx, rot] of [[0.28, -0.55], [0.72, 0.55]]) {
      g.save();
      g.translate(cw * dx, ch * (0.5 + oy));
      g.rotate(rot);
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(0, 0, cw * 0.2, ch * 0.62, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  g.filter = 'none';
  return c;
}
function heightToNormal(src, strength = 2) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = canvas(w, h);
  const out = g.createImageData(w, h);
  const at = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * strength;
      const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * w + x) * 4;
      out.data[i] = (nx / l) * 127 + 128;
      out.data[i + 1] = (ny / l) * 127 + 128;
      out.data[i + 2] = (1 / l) * 127 + 128;
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}
function knitNormalTex(repeat = [1, 1]) {
  const base = cached('knitNormalCanvas', () => {
    const [c, g] = canvas(256, 256);
    const tile = stitchTile(32, 32);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) g.drawImage(tile, x * 32, y * 32);
    const r = rng(5);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},128,0.12)`;
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
    return heightToNormal(c, 2.2);
  });
  const t = toTex(base, { srgb: false, repeat });
  return t;
}
// turn a small "one pixel per stitch" pattern into a knitted fabric colour map
function knitify(small, cell = 8, shade = 0.55) {
  const [c, g] = canvas(small.width * cell, small.height * cell);
  g.imageSmoothingEnabled = false;
  g.drawImage(small, 0, 0, c.width, c.height);
  const tile = stitchTile(cell, cell);
  const pat = g.createPattern(tile, 'repeat');
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = shade;
  g.fillStyle = pat;
  g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return c;
}
function speckle(g, w, h, n, alpha, seed = 3, maxS = 3.5) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${alpha * r()})` : `rgba(0,0,0,${alpha * r()})`;
    const s = 1 + r() * (maxS - 1);
    g.fillRect(r() * w, r() * h, s, s);
  }
}

// plain yarn colour with heathering
function yarnTex(color, { repeat = [6, 6], heather = 0.35, seed = 1 } = {}) {
  const [c, g] = canvas(64, 64);
  g.fillStyle = color;
  g.fillRect(0, 0, 64, 64);
  speckle(g, 64, 64, 900, heather * 0.62, seed, 1.4);
  return toTex(knitify(c, 8, 0.45), { repeat });
}

// pixel-art motifs ---------------------------------------------------------
function snowflakePx(g, x, y, r, color) {
  g.fillStyle = color;
  for (let i = -r; i <= r; i++) {
    g.fillRect(x + i, y, 1, 1);
    g.fillRect(x, y + i, 1, 1);
    if (Math.abs(i) <= r * 0.7) { g.fillRect(x + i, y + i, 1, 1); g.fillRect(x + i, y - i, 1, 1); }
  }
  const t = Math.round(r * 0.7);
  for (const [dx, dy] of [[t, 0], [-t, 0], [0, t], [0, -t]]) {
    g.fillRect(x + dx + (dy ? 1 : 0), y + dy + (dx ? 1 : 0), 1, 1);
    g.fillRect(x + dx - (dy ? 1 : 0), y + dy - (dx ? 1 : 0), 1, 1);
  }
}
function dotBand(g, y, w, color, step = 3, off = 0) {
  g.fillStyle = color;
  for (let x = off; x < w; x += step) g.fillRect(x, y, 1, 1);
}
function zigBand(g, y, w, color, amp = 3) {
  g.fillStyle = color;
  for (let x = 0; x < w; x++) {
    const k = x % (amp * 2);
    g.fillRect(x, y + (k < amp ? k : amp * 2 - k), 1, 1);
  }
}
function diamondBand(g, y, w, color, size = 5) {
  g.fillStyle = color;
  for (let x = size; x < w + size; x += size * 2) {
    for (let i = -size + 1; i < size; i++) {
      const hw = size - 1 - Math.abs(i);
      g.fillRect(x - hw, y + i + size - 1, 1, 1);
      g.fillRect(x + hw, y + i + size - 1, 1, 1);
    }
    g.fillRect(x, y + size - 1, 1, 1);
  }
}

// Santa emblem drawn at stitch resolution, centred on (cx, cy): hat on top, round face with holly, fur trim
function santaPx(g, cx, cy) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(cx + x), Math.round(cy + y), w, h); };
  const E = (x, y, rx, ry, c, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx + x, cy + y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  const Q = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(cx + p[0], cy + p[1]) : g.moveTo(cx + p[0], cy + p[1]))); g.closePath(); g.fill(); };
  const red = '#c81c28', white = '#e6e0d4', skin = '#e8a984', dark = '#2a1410', green = '#2f7a3c', gold = '#c89a30';
  // shoulders and mitts
  E(0, 8, 17, 11, red);
  E(-17, 6, 4, 5, white, 0.5);
  E(17, 6, 4, 5, white, -0.5);
  E(-19, 3, 2.6, 3, green, 0.5);
  // hat, flopping to one side
  Q([[-11, -10], [-7, -18], [1, -23], [10, -20], [17, -12], [14, -9], [9, -14], [11, -9]], red);
  E(16.5, -10, 3.4, 3.4, white);
  R(-12, -12, 24, 4, white);
  // face and beard
  E(0, 1, 11, 11, white);
  E(0, -4, 7, 5, skin);
  R(-5, -6, 3, 2, dark);
  R(2, -6, 3, 2, dark);
  E(0, -3, 2, 2, '#d9736a');
  E(1, 4, 4.5, 4, green);
  E(4, 2, 2.6, 3.2, '#1c5a2c', -0.6);
  E(0, 0.5, 6, 2, white);
  // belt rings and fur hem
  R(-14, 13, 28, 3, dark);
  g.strokeStyle = gold;
  g.lineWidth = 1.6;
  for (const x of [-4, 4]) { g.beginPath(); g.arc(cx + x, cy + 14.5, 3.2, 0, Math.PI * 2); g.stroke(); }
  Q([[-17, 17], [-8, 20], [8, 20], [17, 17], [15, 23], [0, 24], [-15, 23]], white);
  // frosty sprigs
  g.strokeStyle = white;
  g.lineWidth = 1.8;
  for (const [x, y, dir] of [[-19, -9, -0.75], [-12, -19, -0.2]]) {
    for (let k = -1; k <= 1; k++) {
      const a = dir + k * 0.8 - Math.PI / 2;
      g.beginPath();
      g.moveTo(cx + x, cy + y + 4);
      g.lineTo(cx + x + Math.cos(a) * 7, cy + y + 4 + Math.sin(a) * 7);
      g.stroke();
    }
  }
}

// torso texture of the matching "ugly sweaters": u = 0.5 is the middle of the chest
function santaSweaterTex() {
  return cached('santaSweater', () => {
    const w = 192, h = 128;
    const [c, g] = canvas(w, h);
    g.fillStyle = '#1f1b1e';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, 0.1, 11, 1.3);
    const white = '#d9d4cc';
    for (const y of [44, 48]) dotBand(g, y, w, white, 4, y === 48 ? 2 : 0);
    dotBand(g, 52, w, white, 2);
    g.save();
    g.translate(97, 80);
    g.scale(0.84, 0.84);
    santaPx(g, 0, 0);
    g.restore();
    // snowflakes flanking the emblem
    for (const x of [68, 126]) snowflakePx(g, x, 90, 4, white);
    dotBand(g, 108, w, white, 2);
    for (const y of [112, 116]) dotBand(g, y, w, white, 4, y === 116 ? 2 : 0);
    return toTex(knitify(c, 8, 0.5), { repeat: [1, 1] });
  });
}

// red hoodie with scattered white snowflakes
function snowflakeKnitTex() {
  return cached('snowflakeKnit', () => {
    const w = 128, h = 128;
    const [c, g] = canvas(w, h);
    g.fillStyle = '#c31f36';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2200, 0.2, 23);
    const white = '#f0dfe0';
    const pts = [[18, 20, 8], [62, 12, 5], [100, 34, 9], [40, 56, 6], [78, 66, 8], [14, 90, 7], [58, 104, 9], [112, 92, 6], [112, 4, 4], [30, 120, 4]];
    for (const [x, y, r] of pts) snowflakePx(g, x, y, r, white);
    for (let y = 6; y < h; y += 17) for (let x = (y % 34) / 2; x < w; x += 23) { g.fillStyle = white; g.fillRect(Math.round(x + 9), y + 3, 1, 1); }
    return toTex(knitify(c, 8, 0.5), { repeat: [1, 1] });
  });
}

// Fair Isle stocking, lime or burgundy
function stockingTex(variant) {
  return cached('stocking' + variant, () => {
    const w = 64, h = 128;
    const [c, g] = canvas(w, h);
    const lime = variant % 2 === 0;
    const base = lime ? '#7fae1f' : '#8e1522';
    const alt = lime ? '#8e1522' : '#7fae1f';
    const cream = '#e9dfc8';
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const band = (y, hh, col) => { g.fillStyle = col; g.fillRect(0, y, w, hh); };
    band(26, 13, cream);
    zigBand(g, 29, w, alt, 4);
    zigBand(g, 33, w, base, 4);
    band(42, 3, alt);
    dotBand(g, 49, w, cream, 4);
    for (let x = 8; x < w; x += 16) snowflakePx(g, x, 59, 5, cream);
    dotBand(g, 69, w, cream, 4, 2);
    band(74, 4, alt);
    band(81, 16, cream);
    diamondBand(g, 84, w, alt, 5);
    band(100, 3, base);
    band(106, 6, cream);
    zigBand(g, 107, w, alt, 3);
    speckle(g, w, h, 400, 0.15, 31 + variant);
    return toTex(knitify(c, 8, 0.45), { repeat: [1, 1] });
  });
}

// green checked scarf
function plaidTex() {
  return cached('plaid', () => {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#6f9a12';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(10,45,8,0.6)';
    for (let i = 0; i < 64; i += 16) { g.fillRect(i, 0, 8, 64); g.fillRect(0, i, 64, 8); }
    speckle(g, 64, 64, 700, 0.25, 41);
    return toTex(knitify(c, 8, 0.4), { repeat: [2, 2] });
  });
}

// grandma's cardigan: beige with chevron stripes
function cardiganTex() {
  return cached('cardiganBeige', () => {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#b09572';
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) { zigBand(g, y, 64, '#5b4a57', 4); zigBand(g, y + 1, 64, '#5b4a57', 4); zigBand(g, y + 7, 64, '#d8c6a4', 4); }
    speckle(g, 64, 64, 500, 0.22, 43);
    return toTex(knitify(c, 8, 0.45), { repeat: [2, 2] });
  });
}

// novelty cardigan/auntie sweater under the coat: red, green and cream diamonds
function uglyTex() {
  return cached('ugly', () => {
    const w = 192, h = 160;
    const [c, g] = canvas(w, h);
    g.fillStyle = '#231a1c';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, 0.1, 31, 1.3);
    const white = '#cfc8bc';
    for (const y of [34, 38]) dotBand(g, y, w, white, 4, y === 38 ? 2 : 0);
    zigBand(g, 46, w, '#2f7a3c', 3);
    dotBand(g, 56, w, '#b01c28', 2);
    g.save();
    g.translate(100, 98);
    g.scale(0.92, 0.92);
    santaPx(g, 0, 0);
    g.restore();
    for (let x = 12; x < w; x += 28) snowflakePx(g, x, 70, 5, white);
    for (const x of [48, 66, 138, 158]) snowflakePx(g, x, 100, 6, x % 4 ? '#c8283a' : '#3a8a48');
    zigBand(g, 120, w, white, 2);
    dotBand(g, 128, w, '#b01c28', 3);
    zigBand(g, 136, w, '#b01c28', 3);
    zigBand(g, 142, w, '#2f7a3c', 3);
    dotBand(g, 150, w, white, 3);
    return toTex(knitify(c, 8, 0.5), { repeat: [1, 1] });
  });
}
function bandsTex(stops, { noise = 0.2, cell = 8, shade = 0.45, seed = 51 } = {}) {
  const [c, g] = canvas(64, 128);
  let y = 0;
  for (const [h, col] of stops) { g.fillStyle = col; g.fillRect(0, y, 64, Math.ceil(h * 128)); y += Math.ceil(h * 128); }
  speckle(g, 64, 128, 900, noise, seed);
  return toTex(knitify(c, cell, shade), { repeat: [1, 1] });
}

// ---------- hard surfaces ----------
function mottleCanvas(base, spots, n, seed, size = 256) {
  const [c, g] = canvas(size, size);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = spots[(r() * spots.length) | 0];
    g.globalAlpha = 0.1 + r() * 0.35;
    g.beginPath();
    g.ellipse(r() * size, r() * size, 2 + r() * 22, 2 + r() * 14, r() * 3.14, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  speckle(g, size, size, 2500, 0.18, seed + 1);
  return c;
}
const brickTex = () => cached('brick', () => toTex(mottleCanvas('#bd6c32', ['#8a4420', '#da8a40', '#6a3016', '#e6a258'], 260, 61)));
const wallTex = () => cached('wall', () => toTex(mottleCanvas('#8f2018', ['#7a1613', '#9b2a1f', '#84201a'], 200, 67), { repeat: [3, 2] }));
const paintTex = (base, seed = 71) => cached('paint' + base, () => toTex(mottleCanvas(base, [base, '#ffffff', '#b9a58a'], 60, seed)));

function woodTex(base = '#9a5b2c', plank = true) {
  return cached('wood' + base + plank, () => {
    const [c, g] = canvas(512, 512);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    const r = rng(73);
    for (let i = 0; i < 520; i++) {
      const y = r() * 512;
      g.strokeStyle = r() > 0.5 ? 'rgba(60,28,8,0.22)' : 'rgba(255,205,150,0.14)';
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      const x0 = r() * 512;
      const len = 60 + r() * 300;
      g.moveTo(x0, y);
      g.bezierCurveTo(x0 + len * 0.3, y + r() * 8 - 4, x0 + len * 0.7, y + r() * 8 - 4, x0 + len, y);
      g.stroke();
    }
    if (plank) {
      for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(40,16,4,0.65)';
        g.fillRect((i * 512) / 6, 0, 3, 512);
        g.fillStyle = `rgba(${r() > 0.5 ? '255,220,170' : '40,15,0'},${0.05 + r() * 0.1})`;
        g.fillRect((i * 512) / 6, 0, 512 / 6, 512);
        g.fillStyle = 'rgba(40,16,4,0.6)';
        g.fillRect((i * 512) / 6, r() * 512, 512 / 6, 3);
      }
    }
    return toTex(c);
  });
}

function barkTex() {
  return cached('bark', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#8a5a32';
    g.fillRect(0, 0, 256, 256);
    const r = rng(79);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = r() > 0.35 ? 'rgba(35,16,6,0.75)' : 'rgba(220,170,110,0.5)';
      g.lineWidth = 2 + r() * 6;
      g.beginPath();
      let y = r() * 256, x = r() * 256;
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) g.lineTo((x += 20 + r() * 20), (y += r() * 14 - 7));
      g.stroke();
    }
    return toTex(c);
  });
}
function ringsTex() {
  return cached('rings', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#c89560';
    g.fillRect(0, 0, 256, 256);
    for (let i = 1; i < 12; i++) {
      g.strokeStyle = 'rgba(90,45,15,0.6)';
      g.lineWidth = 2 + (i % 3);
      g.beginPath();
      g.arc(128 + (i % 2) * 3, 128, i * 10, 0, Math.PI * 2);
      g.stroke();
    }
    return toTex(c);
  });
}

// gift wrap
function wrapTex(kind) {
  return cached('wrap' + kind, () => {
    const [c, g] = canvas(256, 256);
    const red = '#b9141c', green = '#3f8f27', lime = '#86b628', white = '#eee7da';
    if (kind === 'limeknit') {
      g.fillStyle = '#7cc02c';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#a6e04a';
      g.lineWidth = 7;
      for (let y = 0; y < 270; y += 26) { g.beginPath(); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + ((x / 16) % 2) * 11); g.stroke(); }
      speckle(g, 256, 256, 900, 0.12, 83);
      return toTex(c);
    }
    if (kind === 'diag') {
      g.fillStyle = '#7da02a';
      g.fillRect(0, 0, 256, 256);
      g.save();
      g.translate(128, 128);
      g.rotate(-Math.PI / 4);
      for (let x = -320; x < 320; x += 52) { g.fillStyle = red; g.fillRect(x, -320, 24, 640); g.fillStyle = white; g.fillRect(x + 30, -320, 4, 640); }
      g.restore();
    } else if (kind === 'stripes') {
      const cols = [red, white, green, red, lime, white];
      for (let y = 0, i = 0; y < 256; y += 24, i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(0, y, 256, 24); }
    } else if (kind === 'vstripes') {
      const cols = [red, red, white, green, red, lime];
      for (let x = 0, i = 0; x < 256; x += 20, i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(x, 0, 20, 256); }
    } else if (kind === 'flakes' || kind === 'whiteflakes') {
      g.fillStyle = kind === 'flakes' ? red : white;
      g.fillRect(0, 0, 256, 256);
      const [s, sg] = canvas(64, 64);
      const col = kind === 'flakes' ? white : red;
      for (const [x, y, r] of [[10, 12, 6], [42, 8, 4], [28, 34, 7], [56, 40, 5], [8, 52, 4], [46, 58, 4]]) snowflakePx(sg, x, y, r, col);
      g.imageSmoothingEnabled = false;
      g.drawImage(s, 0, 0, 256, 256);
    } else if (kind === 'chevron') {
      g.fillStyle = '#79ab2c';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#b6d45a';
      g.lineWidth = 12;
      for (let y = 0; y < 280; y += 36) { g.beginPath(); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + ((x / 32) % 2) * 18); g.stroke(); }
    } else if (kind === 'red') {
      g.fillStyle = red;
      g.fillRect(0, 0, 256, 256);
    }
    speckle(g, 256, 256, 900, 0.12, 83);
    return toTex(c);
  });
}

function basketballTex() {
  return cached('bball', () => {
    const [c, g] = canvas(512, 256);
    g.fillStyle = '#d4621c';
    g.fillRect(0, 0, 512, 256);
    speckle(g, 512, 256, 6000, 0.25, 89);
    g.strokeStyle = '#1c0e08';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, 128); g.lineTo(512, 128);
    for (const x of [0, 256, 512]) { g.moveTo(x, 0); g.lineTo(x, 256); }
    g.stroke();
    for (const x of [128, 384]) { g.beginPath(); g.ellipse(x, 128, 62, 150, 0, 0, Math.PI * 2); g.stroke(); }
    return toTex(c);
  });
}

// soft radial sprite and other particle textures
function glowTex(hard = 0.0) {
  return cached('glow' + hard, () => {
    const [c, g] = canvas(128, 128);
    const gr = g.createRadialGradient(64, 64, 64 * hard, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, hard ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.42)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return toTex(c, { wrap: false });
  });
}
function smokeTex() {
  return cached('smoke', () => {
    const [c, g] = canvas(256, 256);
    const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const dx = (x - 128) / 128, dy = (y - 128) / 128;
        const d = Math.hypot(dx, dy);
        let n = 0, a = 0.5, f = 0.025;
        for (let o = 0; o < 4; o++) { n += a * noise3(x * f, y * f, o * 7.3); a *= 0.5; f *= 2.1; }
        const al = clamp((1 - d) * 1.5) * smooth(0.28, 0.7, n);
        const i = (y * 256 + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = al * 255;
      }
    }
    g.putImageData(img, 0, 0);
    return toTex(c, { wrap: false });
  });
}
function sparkleTex() {
  return cached('sparkle', () => {
    const [c, g] = canvas(128, 128);
    g.translate(64, 64);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 20);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(-64, -64, 128, 128);
    g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.beginPath(); g.moveTo(-3, 0); g.lineTo(0, -62); g.lineTo(3, 0); g.fill();
    }
    return toTex(c, { wrap: false });
  });
}
function flakeTex() {
  return cached('flake', () => {
    const [c, g] = canvas(128, 128);
    g.translate(64, 64);
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -56); g.stroke();
      g.lineWidth = 5;
      for (const [y, l] of [[-24, 14], [-40, 11]]) { g.beginPath(); g.moveTo(-l, y - l * 0.7); g.lineTo(0, y); g.lineTo(l, y - l * 0.7); g.stroke(); }
    }
    return toTex(c, { wrap: false });
  });
}
