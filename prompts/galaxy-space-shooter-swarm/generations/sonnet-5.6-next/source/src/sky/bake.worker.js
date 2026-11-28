// D2 farbody map baker (Web Worker, bundled inline via `import makeWorker from './bake.worker.js?worker'`).
// Samples WP-B's pure-JS terrain function on an equirect grid -> RGBA8 albedo (sqrt-encoded) + normalised height, and an optional emissive map, so the far-body
// matches the real Planet's continents / oceans / poles / biomes at hand-over. Biome classification mirrors terrain-fn's pickBiome() but with the slope measured
// at the TEXEL scale (the real one uses a 6 m slope, which would paint every rugged world as bare rock from afar).
import { createTerrainFn, BIOMES, BIOME } from '../world/planet/terrain-fn.js';

function classify(type, A, seaLevel, temp, hum, hs, slope, aux) {
  const t = type;
  if (seaLevel != null && hs < 0) {
    if (t === 'lava') return BIOME.LAVA;
    return hs < -A * 0.06 ? BIOME.DEEP_OCEAN : BIOME.SHALLOWS;
  }
  if (t === 'lava') {
    if (slope > 0.55) return BIOME.VOLCANIC;
    if (aux > 0.82 && hs > A * 0.2) return BIOME.LAVA;
    return hum > 0.55 && temp < 0.45 ? BIOME.ROCK : BIOME.VOLCANIC;
  }
  if (t === 'crystal') return aux > 0.7 || slope > 0.45 ? BIOME.CRYSTAL : (temp < 0.3 ? BIOME.SNOW : (hum > 0.5 ? BIOME.FUNGAL : BIOME.ROCK));
  if (t === 'barren') return slope > 0.5 ? BIOME.ROCK : BIOME.REGOLITH;
  if (t === 'toxic') return slope > 0.6 ? BIOME.ROCK : (hum > 0.45 ? (hs < A * 0.01 ? BIOME.SWAMP : BIOME.TOXIC) : BIOME.TOXIC);
  if (t === 'ice') return slope > 0.65 ? BIOME.ROCK : (hs > A * 0.5 ? BIOME.SNOW : BIOME.ICE);
  if (t === 'desert') {
    if (slope > 0.7) return BIOME.MESA;
    if (aux > 0.85) return BIOME.SALT_FLAT;
    return hs > A * 0.45 ? BIOME.ROCK : (hum > 0.5 ? BIOME.SAVANNA : BIOME.DESERT);
  }
  if (hs < 12 && seaLevel != null) return BIOME.BEACH;
  if (slope > 0.62) return BIOME.ROCK;
  if (temp < 0.20 || hs > A * 0.78) return BIOME.SNOW;
  if (temp < 0.30) return hum > 0.4 ? BIOME.TAIGA : BIOME.TUNDRA;
  if (t === 'jungle' && temp > 0.45 && hum > 0.40) return BIOME.JUNGLE;
  if (temp > 0.72 && hum < 0.30) return BIOME.DESERT;
  if (temp > 0.60 && hum < 0.48) return BIOME.SAVANNA;
  if (temp > 0.65 && hum > 0.60) return BIOME.JUNGLE;
  if (hum > 0.50) return BIOME.FOREST;
  return BIOME.GRASSLAND;
}

self.onmessage = (e) => {
  const m = e.data;
  try {
    const T = createTerrainFn(m.desc);
    const w = m.w, h = m.h, N = w * h;
    const H = new Float32Array(N), TE = new Float32Array(N), HU = new Float32Array(N), AX = new Float32Array(N);
    const minH = T.minHeight, span = Math.max(T.maxHeight - T.minHeight, 1);
    const texel = (2 * Math.PI * T.radius) / w;
    const lamMin = texel * 1.6;
    const out = { h: 0, temp: 0, hum: 0, aux: 0 };
    for (let j = 0; j < h; j++) {
      const lat = ((j + 0.5) / h - 0.5) * Math.PI, cl = Math.cos(lat), y = Math.sin(lat);
      for (let i = 0; i < w; i++) {
        const lon = ((i + 0.5) / w - 0.5) * 2 * Math.PI;
        T.sample(cl * Math.cos(lon), y, cl * Math.sin(lon), lamMin, out);
        const k = j * w + i; H[k] = out.h; TE[k] = out.temp; HU[k] = out.hum; AX[k] = out.aux;
      }
    }
    const alb = new Uint8Array(N * 4);
    let emis = null;
    const sea0 = T.seaLevel == null ? 0 : T.seaLevel, A = T.amplitude;
    for (let j = 0; j < h; j++) {
      const lat = ((j + 0.5) / h - 0.5) * Math.PI, dx = Math.max(texel * Math.cos(lat), texel * 0.15), dy = texel;
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        const gx = (H[j * w + ((i + 1) % w)] - H[j * w + ((i + w - 1) % w)]) / (2 * dx);
        const gy = (H[Math.min(h - 1, j + 1) * w + i] - H[Math.max(0, j - 1) * w + i]) / (2 * dy);
        const slope = 1 - 1 / Math.sqrt(1 + gx * gx + gy * gy);
        const id = classify(T.type, A, T.seaLevel, TE[k], HU[k], H[k] - sea0, slope * 1.6, AX[k]);
        const B = BIOMES[id], c = B.color, o = k * 4;
        alb[o] = Math.round(255 * Math.sqrt(c[0])); alb[o + 1] = Math.round(255 * Math.sqrt(c[1])); alb[o + 2] = Math.round(255 * Math.sqrt(c[2]));
        alb[o + 3] = Math.max(0, Math.min(255, Math.round(((H[k] - minH) / span) * 255)));
        if (B.emissive) {
          if (!emis) emis = new Uint8Array(N * 4);
          emis[o] = Math.min(255, Math.round((B.emissive[0] * 255) / 32)); emis[o + 1] = Math.min(255, Math.round((B.emissive[1] * 255) / 32)); emis[o + 2] = Math.min(255, Math.round((B.emissive[2] * 255) / 32)); emis[o + 3] = 255;
        }
      }
    }
    const tr = [alb.buffer]; if (emis) tr.push(emis.buffer);
    self.postMessage({ id: m.id, w, h, alb, emis, minH, span, sea: T.seaLevel, amp: T.amplitude }, tr);
  } catch (err) {
    self.postMessage({ id: m.id, error: String((err && err.stack) || err) });
  }
};
