/* =====================================================================
   Procedural textures
   ===================================================================== */
function periodicNoise2(size, period, rnd) {
  const g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * period, iy = Math.floor(fy); let ty = fy - iy; ty = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * period, ix = Math.floor(fx); let tx = fx - ix; tx = tx * tx * (3 - 2 * tx);
      const x1 = (ix + 1) % period, y1 = (iy + 1) % period;
      const a = g[iy * period + ix], b = g[iy * period + x1], c = g[y1 * period + ix], d = g[y1 * period + x1];
      out[y * size + x] = lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
    }
  }
  return out;
}

/* tileable RGBA noise: r fbm low, g fbm mid, b fine grain, a ridged */
function makeNoiseTexture() {
  const S = 512, rnd = rand(77);
  const data = new Uint8Array(S * S * 4);
  const sets = [[4, 8, 16, 32, 64], [8, 16, 32, 64, 128], [64, 128, 256], [6, 12, 24, 48, 96]];
  sets.forEach((periods, ch) => {
    const acc = new Float32Array(S * S); let amp = 1, tot = 0;
    for (const p of periods) {
      const n = periodicNoise2(S, p, rnd);
      for (let i = 0; i < acc.length; i++) acc[i] += amp * (ch === 3 ? 1 - Math.abs(n[i] * 2 - 1) : n[i]);
      tot += amp; amp *= 0.55;
    }
    for (let i = 0; i < acc.length; i++) data[i * 4 + ch] = clamp((acc[i] / tot - 0.5) * 1.5 + 0.5, 0, 1) * 255;
  });
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
function makeNoise3Texture() {
  const S = 48, rnd = rand(91);
  const grid = (p) => { const g = new Float32Array(p * p * p); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const octs = [[6, 0.55], [12, 0.30], [24, 0.15]].map(([p, a]) => ({ p, a, g: grid(p) }));
  const data = new Uint8Array(S * S * S);
  for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const o of octs) {
      const p = o.p, fx = x / S * p, fy = y / S * p, fz = z / S * p;
      const ix = fx | 0, iy = fy | 0, iz = fz | 0, tx = fx - ix, ty = fy - iy, tz = fz - iz;
      const at = (a, b, c) => o.g[((c % p) * p + (b % p)) * p + (a % p)];
      const c00 = lerp(at(ix, iy, iz), at(ix + 1, iy, iz), tx), c10 = lerp(at(ix, iy + 1, iz), at(ix + 1, iy + 1, iz), tx);
      const c01 = lerp(at(ix, iy, iz + 1), at(ix + 1, iy, iz + 1), tx), c11 = lerp(at(ix, iy + 1, iz + 1), at(ix + 1, iy + 1, iz + 1), tx);
      v += o.a * lerp(lerp(c00, c10, ty), lerp(c01, c11, ty), tz);
    }
    data[(z * S + y) * S + x] = clamp((v - 0.5) * 1.6 + 0.5, 0, 1) * 255;
  }
  const t = new THREE.Data3DTexture(data, S, S, S);
  t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* decorative tooling primitives (never letters) */
function fleuron(g, x, y, s, rot) {
  g.save(); g.translate(x, y); g.rotate(rot || 0);
  for (let k = 0; k < 4; k++) {
    g.rotate(PI / 2);
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(s * 0.45, -s * 0.25, s * 0.55, -s * 0.85, 0, -s);
    g.bezierCurveTo(-s * 0.55, -s * 0.85, -s * 0.45, -s * 0.25, 0, 0);
    g.stroke();
    g.beginPath(); g.arc(0, -s * 0.62, s * 0.09, 0, TAU); g.fill();
    g.beginPath(); g.arc(s * 0.5, -s * 0.5, s * 0.07, 0, TAU); g.fill();
  }
  g.beginPath(); g.arc(0, 0, s * 0.14, 0, TAU); g.fill();
  g.restore();
}
function scroll(g, x, y, s, sx, sy) {
  g.save(); g.translate(x, y); g.scale(sx, sy);
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(s * 0.5, 0.02 * s, s * 0.9, s * 0.15, s, s * 0.55);
  g.bezierCurveTo(s * 1.05, s * 0.85, s * 0.65, s * 0.9, s * 0.62, s * 0.65);
  g.bezierCurveTo(s * 0.6, s * 0.48, s * 0.8, s * 0.47, s * 0.8, s * 0.6);
  g.stroke();
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(0.02 * s, s * 0.5, s * 0.15, s * 0.9, s * 0.55, s);
  g.bezierCurveTo(s * 0.85, s * 1.05, s * 0.9, s * 0.65, s * 0.65, s * 0.62);
  g.stroke();
  g.beginPath(); g.moveTo(s * 0.08, s * 0.08); g.quadraticCurveTo(s * 0.5, s * 0.25, s * 0.4, s * 0.5);
  g.quadraticCurveTo(s * 0.25, s * 0.45, s * 0.5, s * 0.4); g.stroke();
  for (const [a, b, r] of [[0.32, 0.14, 0.04], [0.14, 0.32, 0.04], [0.52, 0.28, 0.025], [0.28, 0.52, 0.025]]) {
    g.beginPath(); g.arc(a * s, b * s, r * s, 0, TAU); g.fill();
  }
  g.restore();
}

/* Spine atlas: 16 designs side by side. R = gilt, G = relief shade, B = label panel. */
function makeSpineAtlas() {
  const CW = 96, H = 512, N = 16, W = CW * N;
  const rnd = rand(5150);
  const gilt = newCanvas(W, H), shade = newCanvas(W, H), label = newCanvas(W, H);
  const gg = gilt.getContext('2d'), gs = shade.getContext('2d'), gl = label.getContext('2d');
  gg.fillStyle = '#000'; gg.fillRect(0, 0, W, H);
  gl.fillStyle = '#000'; gl.fillRect(0, 0, W, H);
  gs.fillStyle = 'rgb(128,128,128)'; gs.fillRect(0, 0, W, H);
  for (let d = 0; d < N; d++) {
    const x = d * CW;
    gg.strokeStyle = gg.fillStyle = '#fff'; gg.lineWidth = 2.2;
    const nb = 3 + Math.floor(rnd() * 3);
    const bands = [];
    for (let i = 0; i <= nb; i++) bands.push(40 + (H - 80) * (i / nb) + (rnd() - 0.5) * 14);
    const raised = rnd() < 0.7;
    for (const by of bands) {
      if (raised) {
        const grd = gs.createLinearGradient(0, by - 11, 0, by + 11);
        grd.addColorStop(0, 'rgb(128,128,128)'); grd.addColorStop(0.35, 'rgb(205,205,205)'); grd.addColorStop(0.65, 'rgb(150,150,150)'); grd.addColorStop(1, 'rgb(55,55,55)');
        gs.fillStyle = grd; gs.fillRect(x, by - 11, CW, 22);
      }
      const style = Math.floor(rnd() * 3);
      if (style === 0) { gg.fillRect(x + 2, by - 13, CW - 4, 2.5); gg.fillRect(x + 2, by + 11, CW - 4, 2.5); }
      else if (style === 1) { gg.fillRect(x + 2, by - 1.5, CW - 4, 3); gg.fillRect(x + 2, by - 15, CW - 4, 1.5); gg.fillRect(x + 2, by + 14, CW - 4, 1.5); }
      else for (let k = 6; k < CW - 4; k += 10) { gg.beginPath(); gg.arc(x + k, by + 13, 2.4, 0, TAU); gg.fill(); gg.beginPath(); gg.arc(x + k, by - 13, 2.4, 0, TAU); gg.fill(); }
    }
    const labelAt = rnd() < 0.75 ? 1 : -1;
    for (let i = 0; i < nb; i++) {
      const y0 = bands[i] + 18, y1 = bands[i + 1] - 18, cy = (y0 + y1) / 2, hh = y1 - y0;
      if (hh < 18) continue;
      if (i === labelAt) {
        gl.fillStyle = '#fff'; gl.fillRect(x + 8, y0 + 2, CW - 16, hh - 4);
        gg.strokeRect(x + 11, y0 + 5, CW - 22, hh - 10);
        /* abstract tooled rows, deliberately not letters */
        for (let r = 0; r < 3; r++) {
          const ry = cy - 14 + r * 14;
          for (let k = x + 20; k < x + CW - 22; k += 9) { gg.beginPath(); gg.arc(k + 3, ry, 2.2, 0, TAU); gg.fill(); }
          gg.fillRect(x + 22, ry + 5, CW - 44, 1.2);
        }
      } else if (rnd() < 0.62) {
        const s = Math.min(hh * 0.36, CW * 0.26);
        fleuron(gg, x + CW / 2, cy, s, rnd() < 0.5 ? 0 : PI / 4);
        if (rnd() < 0.5) for (const sx of [1, -1]) for (const sy of [1, -1]) scroll(gg, x + CW / 2 - sx * (CW / 2 - 9), cy - sy * (hh / 2 - 6), 14, sx, sy);
      }
    }
    gg.fillRect(x + 2, 14, CW - 4, 2); gg.fillRect(x + 2, H - 18, CW - 4, 3);
  }
  const a = gg.getImageData(0, 0, W, H).data, b = gs.getImageData(0, 0, W, H).data, c = gl.getImageData(0, 0, W, H).data;
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { data[i * 4] = a[i * 4]; data[i * 4 + 1] = b[i * 4]; data[i * 4 + 2] = c[i * 4]; data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(8, MAXANISO); t.needsUpdate = true;
  return t;
}

function canvasTex(c, opts) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = Math.min(16, MAXANISO);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = !(opts && opts.noFlip);
  t.needsUpdate = true;
  return t;
}

/* Hero book tooling: gilt mask for cover and spine (white = gold leaf). */
function makeHeroCover() {
  const W = 768, H = 1088, c = newCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  const frame = (m, lw) => { g.lineWidth = lw; g.strokeRect(m, m, W - 2 * m, H - 2 * m); };
  frame(26, 9); frame(46, 2.5); frame(104, 5); frame(118, 2);
  for (let x = 66; x <= W - 66; x += 24) { for (const y of [75, H - 75]) { g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); } }
  for (let y = 99; y <= H - 99; y += 24) { for (const x of [75, W - 75]) { g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); } }
  g.lineWidth = 4;
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const x = sx > 0 ? 130 : W - 130, y = sy > 0 ? 130 : H - 130;
    scroll(g, x, y, 150, sx, sy); scroll(g, x + sx * 26, y + sy * 26, 70, sx, sy);
    fleuron(g, x - sx * 55, y - sy * 55, 22, PI / 4);
  }
  const cx = W / 2, cy = H / 2;
  for (const [r, lw] of [[196, 4], [180, 2], [118, 5], [52, 3]]) { g.lineWidth = lw; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); }
  for (let k = 0; k < 16; k++) {
    g.save(); g.translate(cx, cy); g.rotate(k * TAU / 16); g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(30, -82, 24, -108, 0, -114); g.bezierCurveTo(-24, -108, -30, -82, 0, -56); g.stroke();
    g.beginPath(); g.arc(0, -149, 9, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(0, -122); g.lineTo(0, -138); g.stroke();
    g.beginPath(); g.moveTo(-20, -168); g.quadraticCurveTo(0, -152, 20, -168); g.stroke();
    g.restore();
  }
  fleuron(g, cx, cy, 46, 0); fleuron(g, cx, cy, 28, PI / 4);
  for (const dy of [-1, 1]) { g.lineWidth = 4; fleuron(g, cx, cy + dy * 272, 38, 0); for (const sx of [1, -1]) scroll(g, cx + sx * 40, cy + dy * 272, 80, sx, dy); }
  return canvasTex(c);
}
function makeHeroSpine() {
  const W = 256, H = 1088, c = newCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  const bands = [70, 250, 430, 658, 838, 1018];
  for (const y of bands) {
    g.fillRect(6, y - 26, W - 12, 7); g.fillRect(6, y + 19, W - 12, 7);
    for (let x = 18; x < W - 10; x += 22) { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
  }
  g.lineWidth = 3.5;
  for (let i = 0; i < bands.length - 1; i++) {
    const y0 = bands[i] + 40, y1 = bands[i + 1] - 40, cy = (y0 + y1) / 2;
    g.strokeRect(22, y0, W - 44, y1 - y0);
    fleuron(g, W / 2, cy, Math.min(48, (y1 - y0) * 0.34), i === 2 ? 0 : PI / 4);
    for (const sx of [1, -1]) for (const sy of [1, -1]) scroll(g, sx > 0 ? 32 : W - 32, sy > 0 ? y0 + 10 : y1 - 10, 40, sx, sy);
  }
  return canvasTex(c);
}

/* The last page: aged paper, deckled edge, and the film's only words. */
function makeLastPage() {
  const W = 1600, H = 2048;
  const c = newCanvas(W, H), g = c.getContext('2d');
  const rnd = rand(1729);
  g.fillStyle = 'rgb(224,205,164)'; g.fillRect(0, 0, W, H);
  /* mottling */
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, y = rnd() * H, r = 60 + rnd() * 300;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() < 0.55;
    grd.addColorStop(0, dark ? 'rgba(150,112,62,0.085)' : 'rgba(246,234,200,0.10)');
    grd.addColorStop(1, 'rgba(150,112,62,0)');
    g.fillStyle = grd; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  /* fibres */
  g.lineWidth = 1.1;
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * W, y = rnd() * H, a = rnd() * TAU, l = 4 + rnd() * 20;
    g.strokeStyle = rnd() < 0.5 ? `rgba(120,88,46,${0.05 + rnd() * 0.14})` : `rgba(255,246,218,${0.08 + rnd() * 0.18})`;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 6, y + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  /* foxing */
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * H, r = 1.5 + Math.pow(rnd(), 3) * 17;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(128,72,30,${0.14 + rnd() * 0.22})`); grd.addColorStop(1, 'rgba(128,72,30,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  /* toned edges */
  for (const [x0, y0, x1, y1] of [[0, 0, 230, 0], [W, 0, W - 230, 0], [0, 0, 0, 230], [0, H, 0, H - 230]]) {
    const grd = g.createLinearGradient(x0, y0, x1, y1);
    grd.addColorStop(0, 'rgba(105,62,24,0.48)'); grd.addColorStop(0.35, 'rgba(120,76,32,0.17)'); grd.addColorStop(1, 'rgba(120,76,32,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
  }
  /* ---- the handwriting ---- */
  const ink = newCanvas(W, H), k = ink.getContext('2d');
  const probe = (font) => { k.font = font; return k.measureText('you are here.').width; };
  const base = probe('200px monospace-none, serif');
  let family = '"Segoe Script"';
  if (Math.abs(probe('200px "Segoe Script", serif') - base) < 1) family = '"Ink Free"';
  if (family === '"Ink Free"' && Math.abs(probe('200px "Ink Free", serif') - base) < 1) family = 'cursive';
  let size = 260;
  k.font = `${size}px ${family}, cursive`;
  const mw = k.measureText('you are here.').width;
  size = Math.floor(size * (W * 0.76) / mw);
  k.font = `${size}px ${family}, cursive`;
  k.textBaseline = 'alphabetic'; k.textAlign = 'left';
  const tw = k.measureText('you are here.').width;
  const tx = (W - tw) / 2, ty = H * 0.50;
  k.fillStyle = 'rgb(66,36,16)'; k.strokeStyle = 'rgb(66,36,16)';
  k.fillText('you are here.', tx, ty);
  k.lineWidth = Math.max(2, size * 0.011); k.lineJoin = 'round';
  k.strokeText('you are here.', tx, ty);
  /* uneven ink load */
  k.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 420; i++) {
    const x = tx + rnd() * tw, y = ty - size * 0.7 + rnd() * size, r = 12 + rnd() * 60;
    const grd = k.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, rnd() < 0.6 ? 'rgba(34,15,5,0.55)' : 'rgba(128,82,40,0.40)'); grd.addColorStop(1, 'rgba(60,30,10,0)');
    k.fillStyle = grd; k.fillRect(x - r, y - r, r * 2, r * 2);
  }
  k.globalCompositeOperation = 'source-over';
  /* bleed into the fibres, then the crisp stroke on top */
  g.save(); g.globalCompositeOperation = 'multiply';
  g.filter = 'blur(7px)'; g.globalAlpha = 0.30; g.drawImage(ink, 0, 0);
  g.filter = 'blur(2px)'; g.globalAlpha = 0.45; g.drawImage(ink, 0, 0);
  g.filter = 'none'; g.globalAlpha = 0.96; g.drawImage(ink, 0, 0);
  g.restore();
  /* feathering: tiny capillaries leaving the strokes */
  const id = k.getImageData(0, 0, W, H).data;
  g.strokeStyle = 'rgba(70,38,16,0.30)'; g.lineWidth = 1.2;
  let made = 0;
  for (let i = 0; i < 400000 && made < 2600; i++) {
    const x = Math.floor(tx - 10 + rnd() * (tw + 20)), y = Math.floor(ty - size + rnd() * size * 1.5);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const al = id[(y * W + x) * 4 + 3];
    if (al > 30 && al < 225) { const a = rnd() * TAU, l = 2 + rnd() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); made++; }
  }
  /* specks */
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(66,36,16,${0.25 + rnd() * 0.5})`; g.beginPath(); g.arc(tx + rnd() * tw, ty + (rnd() - 0.6) * size * 1.4, 0.8 + rnd() * 2.6, 0, TAU); g.fill(); }

  /* deckled edge in alpha */
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const edge = (len, seed) => {
    const r = rand(seed), a = new Float32Array(len);
    let v = 0;
    const lo = []; for (let i = 0; i <= 24; i++) lo.push(r());
    for (let i = 0; i < len; i++) {
      v = v * 0.86 + (r() - 0.5) * 6.5;
      const u = i / len * 24, j = u | 0, ff = u - j;
      a[i] = 16 + lerp(lo[j], lo[Math.min(24, j + 1)], ff * ff * (3 - 2 * ff)) * 22 + v;
    }
    return a;
  };
  const eT = edge(W, 3), eB = edge(W, 4), eL = edge(H, 5), eR = edge(H, 6);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = Math.min(y - eT[x], H - 1 - y - eB[x], x - eL[y], W - 1 - x - eR[y]);
    const i = (y * W + x) * 4;
    if (m < 9) {
      const s = sat(m / 9);
      d[i] = lerp(240, d[i], s); d[i + 1] = lerp(224, d[i + 1], s); d[i + 2] = lerp(186, d[i + 2], s);
    }
    d[i + 3] = m < 0 ? 0 : (m < 1.5 ? 180 : 255);
  }
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) out.set(d.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(16, MAXANISO); t.needsUpdate = true;
  t.userData.family = family;
  return t;
}
