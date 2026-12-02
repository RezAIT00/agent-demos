// Every texture is painted on a canvas at load time from seeded noise.
import * as THREE from 'three';
import { rng, TAU } from './math.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
// smooth value noise, tileable over (px, py) cells
function noiseGrid(R, px, py) {
  const g = new Float32Array(px * py);
  for (let i = 0; i < g.length; i++) g[i] = R();
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const at = (a, b) => g[(((b % py) + py) % py) * px + (((a % px) + px) % px)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
  };
}
function pixels(w, h, fn) {
  const [c, x] = canvas(w, h);
  const img = x.createImageData(w, h);
  const d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const col = fn(i / w, j / h, i, j);
    const o = (j * w + i) * 4;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = col.length > 3 ? col[3] : 255;
  }
  x.putImageData(img, 0, 0);
  return [c, x];
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function rosewood(seed) {
  const R = rng(seed);
  const n1 = noiseGrid(R, 64, 64), n2 = noiseGrid(R, 64, 64), n3 = noiseGrid(R, 256, 256);
  const [c] = pixels(1024, 256, (u, v) => {
    const warp = n1(u * 5, v * 6) * 1.7 + n2(u * 14, v * 11) * 0.35;
    const g = Math.sin((v * 11 + warp * 2.3 + u * 0.7) * TAU);
    const fine = n3(u * 40, v * 190);
    let col = mixc([124, 45, 24], [186, 82, 40], n1(u * 3 + 9, v * 4));
    col = mixc(col, [42, 12, 8], Math.pow(Math.max(0, g), 4) * 0.88);
    col = mixc(col, [222, 122, 62], Math.pow(Math.max(0, -g), 7) * 0.55);
    const pore = fine > 0.72 ? (fine - 0.72) * 2.2 : 0;
    return mixc(col, [20, 6, 4], pore);
  });
  return tex(c);
}

export function stageFloor() {
  const R = rng(77);
  const n1 = noiseGrid(R, 64, 64), n2 = noiseGrid(R, 128, 128), n3 = noiseGrid(R, 256, 256);
  const planks = 26;
  const offs = Array.from({ length: planks }, () => R());
  const tone = Array.from({ length: planks * 4 }, () => R());
  const [c] = pixels(2048, 2048, (u, v) => {
    const p = Math.floor(u * planks);
    const seg = Math.floor(v * 2.2 + offs[p] * 3);
    const t = tone[(p * 4 + (seg & 3)) % tone.length];
    const grain = Math.sin((u * planks * 3.1 + n1(u * 16, v * 3 + t * 9) * 2.6 + t * 7) * TAU);
    let col = mixc([48, 29, 18], [78, 49, 30], t * 0.8 + n2(u * 60, v * 8) * 0.25);
    col = mixc(col, [24, 14, 9], Math.pow(Math.max(0, grain), 6) * 0.55);
    col = mixc(col, [14, 9, 6], Math.max(0, n3(u * 256, v * 40) - 0.68) * 1.6);
    const fx = (u * planks) % 1, fy = (v * 2.2 + offs[p] * 3) % 1;
    if (fx < 0.022 || fy < 0.0022) col = mixc(col, [6, 4, 3], 0.85);
    return col;
  });
  const [rc] = pixels(1024, 1024, (u, v) => {
    const s = 108 + n1(u * 22, v * 22) * 62 + n3(u * 190, v * 24) * 32;
    return [s, s, s];
  });
  return { map: tex(c), rough: tex(rc, { srgb: false }) };
}

export function drumhead() {
  const R = rng(5);
  const n = noiseGrid(R, 256, 256), n2 = noiseGrid(R, 32, 32);
  const [c] = pixels(512, 512, (u, v) => {
    const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y) * 2;
    let col = mixc([222, 214, 196], [196, 187, 168], n(u * 256, v * 256) * 0.55 + n2(u * 9, v * 9) * 0.3);
    const wear = Math.exp(-r * r * 11) * (0.35 + 0.4 * n2(u * 22, v * 22));
    col = mixc(col, [132, 118, 98], wear * 0.75);
    if (r > 0.9 && r < 0.915) col = mixc(col, [90, 70, 48], 0.5);
    return col;
  });
  return tex(c);
}

// concentric lathe grooves for cymbals: colour variation, roughness and a bump map
export function latheRings(seed, base) {
  const R = rng(seed);
  const rings = Float32Array.from({ length: 700 }, () => R());
  const n = noiseGrid(R, 64, 64);
  const make = (fn) => pixels(1024, 1024, (u, v) => fn(Math.hypot(u - 0.5, v - 0.5) * 2, u, v))[0];
  const map = make((r, u, v) => {
    const g = rings[Math.floor(r * 330) % 700];
    const s = 0.82 + 0.26 * g + 0.14 * (n(u * 14, v * 14) - 0.5);
    return [base[0] * s, base[1] * s, base[2] * s];
  });
  const bump = make((r) => { const g = 128 + 100 * Math.sin(r * 640) * (0.4 + rings[Math.floor(r * 140) % 700]) * 0.6; return [g, g, g]; });
  const rough = make((r, u, v) => { const g = 70 + 90 * rings[Math.floor(r * 190) % 700] + 40 * n(u * 30, v * 30); return [g, g, g]; });
  return { map: tex(map), bump: tex(bump, { srgb: false }), rough: tex(rough, { srgb: false }) };
}

// tangent-space normal map from a painted height canvas
function heightToNormal(src, strength) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  const [c] = pixels(w, h, (u, v, i, j) => {
    const dx = (H(i + 2, j) - H(i - 2, j)) * strength, dy = (H(i, j + 2) - H(i, j - 2)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  });
  return c;
}

export function gongSkin() {
  const R = rng(808);
  const [bc, bx] = canvas(1024, 1024);
  bx.fillStyle = '#808080'; bx.fillRect(0, 0, 1024, 1024);
  // hammer marks: overlapping soft dimples
  for (let i = 0; i < 2600; i++) {
    const a = R() * TAU, r = Math.sqrt(R()) * 505;
    const x = 512 + Math.cos(a) * r, y = 512 + Math.sin(a) * r;
    if (r < 120) continue;
    const s = 9 + R() * 15;
    const g = bx.createRadialGradient(x, y, 0, x, y, s);
    const up = R() < 0.35;
    g.addColorStop(0, up ? 'rgba(210,210,210,0.55)' : 'rgba(40,40,40,0.6)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bx.fillStyle = g; bx.beginPath(); bx.arc(x, y, s, 0, TAU); bx.fill();
  }
  const n = noiseGrid(R, 64, 64), n2 = noiseGrid(R, 256, 256);
  const [mc] = pixels(1024, 1024, (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2;
    let col = mixc([212, 158, 84], [158, 108, 54], n(u * 9, v * 9));
    col = mixc(col, [104, 70, 36], Math.max(0, n(u * 21 + 3, v * 21) - 0.45) * 1.4);
    if (r < 0.2) col = mixc(col, [84, 54, 28], 0.62);
    if (r < 0.075) col = [236, 184, 98];
    if (Math.abs(r - 0.62) < 0.035) col = mixc(col, [240, 188, 102], 0.7);
    if (r > 0.88) col = mixc(col, [96, 64, 34], 0.5);
    const s = 0.9 + 0.2 * n2(u * 200, v * 200);
    return [col[0] * s, col[1] * s, col[2] * s];
  });
  return { map: tex(mc), normal: tex(heightToNormal(bc, 2.6), { srgb: false }), rough: tex(bc, { srgb: false }) };
}

export function brushed(seed, lo, hi) {
  const R = rng(seed);
  const a = noiseGrid(R, 256, 256), b = noiseGrid(R, 32, 32);
  const [c] = pixels(512, 512, (u, v) => { const g = lo + (hi - lo) * (0.55 * a(u * 24, v * 256) + 0.45 * b(u * 9, v * 9)); return [g, g, g]; });
  return tex(c, { srgb: false, repeat: true });
}

export function ballScuffs() {
  const R = rng(404);
  const [c, x] = canvas(512, 256);
  x.fillStyle = 'rgb(255,255,255)'; x.fillRect(0, 0, 512, 256);
  // roughness multiplier: mostly mirror, with fine scratches and a faint polishing band that shows the spin
  x.strokeStyle = 'rgba(0,0,0,1)';
  const [rc, rx] = canvas(512, 256);
  rx.fillStyle = 'rgb(112,112,112)'; rx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 160; i++) {
    const px = R() * 512, py = R() * 256, a = R() * TAU, l = 4 + R() * 26;
    rx.strokeStyle = `rgba(230,230,230,${0.15 + R() * 0.45})`;
    rx.lineWidth = 0.6 + R() * 0.8;
    rx.beginPath(); rx.moveTo(px, py); rx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l * 0.5); rx.stroke();
  }
  rx.fillStyle = 'rgba(210,210,210,0.35)'; rx.fillRect(0, 122, 512, 9);
  return tex(rc, { srgb: false });
}

export function netting() {
  const [c, x] = canvas(128, 128);
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath();
  x.moveTo(0, 0); x.lineTo(128, 128); x.moveTo(128, 0); x.lineTo(0, 128);
  x.stroke();
  x.fillStyle = '#fff';
  for (const [a, b] of [[64, 64], [0, 0], [128, 0], [0, 128], [128, 128]]) { x.beginPath(); x.arc(a, b, 8, 0, TAU); x.fill(); }
  return tex(c, { srgb: false, repeat: true, aniso: 16 });
}

export function glintSprite() {
  const [c] = pixels(256, 256, (u, v) => {
    const x = (u - 0.5) * 2, y = (v - 0.5) * 2, r = Math.hypot(x, y);
    let a = Math.exp(-r * r * 40) + 0.22 * Math.exp(-r * r * 7);
    a += 0.6 * Math.exp(-Math.abs(y) * 70) * Math.exp(-x * x * 3.2) + 0.4 * Math.exp(-Math.abs(x) * 70) * Math.exp(-y * y * 5);
    a *= Math.max(0, 1 - r);
    const g = Math.min(255, a * 255);
    return [g, g, g, 255];
  });
  return tex(c);
}

export function velvet() {
  const R = rng(909);
  const n = noiseGrid(R, 64, 64);
  const [c] = pixels(1024, 256, (u, v) => {
    const fold = 0.5 + 0.5 * Math.sin(u * TAU * 46 + n(u * 40, v * 3) * 3.4);
    const s = Math.pow(fold, 2.4) * (0.65 + 0.35 * n(u * 90, v * 9));
    return [8 + 34 * s, 3 + 6 * s, 4 + 8 * s];
  });
  return tex(c, { repeat: true });
}
