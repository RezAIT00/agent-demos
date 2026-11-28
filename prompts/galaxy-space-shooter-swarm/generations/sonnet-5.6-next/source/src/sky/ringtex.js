// D2 ring texture: 1D radial profile (RGBA8, 2048x1). A = density (0..1), RGB = particle colour. Seeded: gaps, ringlets, dusty/icy colour drift.
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';

const cache = new Map();
let _dummy = null;

export function dummyRingTexture() {
  if (!_dummy) { _dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1, THREE.RGBAFormat); _dummy.needsUpdate = true; }
  return _dummy;
}

function h1(i, s) { return hash32(i | 0, s | 0) / 4294967296; }
function n1(x, freq, s) { const t = x * freq, i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); const a = h1(i, s), b = h1(i + 1, s); return a + (b - a) * u; }
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function ringTexture(r) {
  const key = String(r.seed >>> 0) + '|' + (r.color || []).map((v) => v.toFixed(2)).join(',');
  if (cache.has(key)) return cache.get(key);
  const W = 2048, data = new Uint8Array(W * 4);
  const rng = new Rng(hash32(r.seed >>> 0, 'ring'));
  const s1 = rng.int(1, 1e6), s2 = rng.int(1, 1e6), s3 = rng.int(1, 1e6), s4 = rng.int(1, 1e6), s5 = rng.int(1, 1e6);
  const gaps = [{ c: rng.range(0.55, 0.72), w: rng.range(0.025, 0.05) }];
  const ng = rng.int(2, 4);
  for (let i = 0; i < ng; i++) gaps.push({ c: rng.range(0.1, 0.95), w: rng.range(0.004, 0.016) });
  const base = r.color || [0.8, 0.72, 0.6];
  const zoneB = rng.range(0.28, 0.48), zoneC = rng.range(0.12, 0.2);
  for (let x = 0; x < W; x++) {
    const t = x / (W - 1);
    const edge = sstep(0.0, 0.035, t) * (1 - sstep(0.975, 1.0, t));
    // three macro zones (faint inner "C", dense "B", medium "A")
    const zone = t < zoneC ? 0.25 + 0.5 * sstep(0, zoneC, t) : t < zoneB ? 1.0 : 0.62;
    const macro = 0.45 + 0.75 * n1(t, 7, s1);
    const fine = 0.55 + 0.45 * n1(t, 70, s2) * (0.55 + 0.45 * n1(t, 260, s3));
    let dens = edge * zone * macro * fine;
    for (const g of gaps) { const u = (t - g.c) / g.w; dens *= 1 - 0.96 * Math.exp(-u * u); }
    dens = Math.min(Math.max(dens, 0), 1);
    const dust = n1(t, 11, s4), ice = n1(t, 26, s5);
    const w = 0.15 + 0.35 * ice;
    const k = 0.78 + 0.45 * dust;
    const o = x * 4;
    data[o] = Math.min(255, (base[0] * (1 - w) + w) * k * 255);
    data[o + 1] = Math.min(255, (base[1] * (1 - w) + w) * k * 255);
    data[o + 2] = Math.min(255, (base[2] * (1 - w) + w) * (0.9 + 0.2 * dust) * 255);
    data[o + 3] = Math.round(dens * 255);
  }
  const tex = new THREE.DataTexture(data, W, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false; tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}
