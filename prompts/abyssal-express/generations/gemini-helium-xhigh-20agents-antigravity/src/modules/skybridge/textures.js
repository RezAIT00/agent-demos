import * as THREE from 'three';

// Deterministic seeded textures for ABYSSAL EXPRESS Zone 6 Sky Viaduct, Clouds & Birds.
// Zero external assets — 100% procedural CanvasTexture generation.

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function tileableValueNoise(x, y, period, seed) {
  const fx = x * period;
  const fy = y * period;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x0 = ((ix % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((iy % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileableFbm(u, v, basePeriod, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += tileableValueNoise(u, v, p, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function setupTex(canvas, { repeatX = 1, repeatY = 1, srgb = true, wrap = THREE.RepeatWrapping, maxAniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

// 1. Sleek pearl-white architectural composite cladding (pylons + curved deck wing)
export function createWhiteCladdingTextures(seed, maxAniso = 8) {
  const size = 512;
  const rng = makeRng(seed + 11);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  // Base warm architectural pearl white
  actx.fillStyle = '#eceff3';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#5a5a5a';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  // Subtle composite panel variation (4x8 architectural grid)
  const cols = 4;
  const rows = 8;
  const cw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = (rng() - 0.5) * 14;
      const warm = (rng() - 0.5) * 5;
      const rv = Math.min(255, Math.max(0, Math.round(234 + d + warm)));
      const gv = Math.min(255, Math.max(0, Math.round(238 + d)));
      const bv = Math.min(255, Math.max(0, Math.round(244 + d - warm * 0.6)));
      actx.fillStyle = `rgb(${rv},${gv},${bv})`;
      actx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);

      const rg = Math.round(80 + rng() * 34);
      rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
      rctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);

      const bg = Math.round(145 + (rng() - 0.5) * 16);
      bctx.fillStyle = `rgb(${bg},${bg},${bg})`;
      bctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }

  // Fine surface micro-grain & subtle vertical rain streak patina
  const imgA = actx.getImageData(0, 0, size, size);
  const imgR = rctx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n = tileableFbm(u, v, 8, 3, seed + 17) - 0.5;
      const streak = (tileableValueNoise(u, v * 0.25, 24, seed + 29) - 0.5) * 6;
      const i = (y * size + x) * 4;
      const delta = n * 10 + streak;
      imgA.data[i] = Math.min(255, Math.max(0, imgA.data[i] + delta));
      imgA.data[i + 1] = Math.min(255, Math.max(0, imgA.data[i + 1] + delta));
      imgA.data[i + 2] = Math.min(255, Math.max(0, imgA.data[i + 2] + delta * 0.9));
      const rd = n * 24 - streak * 1.4;
      const rv = Math.min(255, Math.max(0, imgR.data[i] + rd));
      imgR.data[i] = imgR.data[i + 1] = imgR.data[i + 2] = rv;
    }
  }
  actx.putImageData(imgA, 0, 0);
  rctx.putImageData(imgR, 0, 0);

  // Recessed shadow-gap joints & subtle tie fasteners
  for (let r = 0; r <= rows; r++) {
    const y = Math.round(r * rh);
    actx.fillStyle = 'rgba(130,142,158,0.55)';
    actx.fillRect(0, y - 1, size, 2);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, y - 1, size, 2);
    rctx.fillStyle = '#c8c8c8';
    rctx.fillRect(0, y - 1, size, 2);
  }
  for (let c = 0; c <= cols; c++) {
    const x = Math.round(c * cw);
    actx.fillStyle = 'rgba(130,142,158,0.48)';
    actx.fillRect(x - 1, 0, 2, size);
    bctx.fillStyle = '#404040';
    bctx.fillRect(x - 1, 0, 2, size);
    rctx.fillStyle = '#c0c0c0';
    rctx.fillRect(x - 1, 0, 2, size);
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pts = [
        [c * cw + 12, r * rh + 10],
        [(c + 1) * cw - 12, r * rh + 10],
        [c * cw + 12, (r + 1) * rh - 10],
        [(c + 1) * cw - 12, (r + 1) * rh - 10]
      ];
      for (const [px, py] of pts) {
        actx.fillStyle = 'rgba(110,122,138,0.42)';
        actx.beginPath();
        actx.arc(px, py, 1.5, 0, Math.PI * 2);
        actx.fill();
        bctx.fillStyle = '#2a2a2a';
        bctx.beginPath();
        bctx.arc(px, py, 1.6, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  }

  return {
    map: setupTex(albedoCanvas, { srgb: true, maxAniso }),
    roughnessMap: setupTex(roughCanvas, { srgb: false, maxAniso }),
    bumpMap: setupTex(bumpCanvas, { srgb: false, maxAniso })
  };
}

// 2. Anodized brushed gunmetal steel (flutes, cross-braces, saddles, dampers, ribs)
export function createGunmetalTextures(seed, maxAniso = 8) {
  const size = 256;
  const rng = makeRng(seed + 43);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const actx = aCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rctx = rCanvas.getContext('2d');

  actx.fillStyle = '#28313d';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#585858';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const d = (rng() - 0.5) * 14;
    const br = Math.round(40 + d * 0.7);
    const bg = Math.round(49 + d * 0.8);
    const bb = Math.round(61 + d);
    actx.fillStyle = `rgb(${br},${bg},${bb})`;
    actx.fillRect(0, y, size, 1);

    const rg = Math.round(76 + rng() * 38);
    rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
    rctx.fillRect(0, y, size, 1);
  }

  // Subtle horizontal structural weld seams
  for (let k = 0; k < 4; k++) {
    const yy = k * (size / 4);
    actx.fillStyle = 'rgba(18,22,28,0.65)';
    actx.fillRect(0, yy, size, 2);
    actx.fillStyle = 'rgba(72,86,104,0.35)';
    actx.fillRect(0, yy + 2, size, 1);
  }

  return {
    map: setupTex(aCanvas, { srgb: true, maxAniso }),
    roughnessMap: setupTex(rCanvas, { srgb: false, maxAniso })
  };
}

// 3. Weathered marine concrete with wet tidal line near bottom UV (v = 0..0.38)
export function createMarineConcreteTextures(seed, maxAniso = 8) {
  const size = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const actx = aCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rctx = rCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = bCanvas.height = size;
  const bctx = bCanvas.getContext('2d');

  const imgA = actx.createImageData(size, size);
  const imgR = rctx.createImageData(size, size);
  const imgB = bctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    // Canvas y=0 is top (v=1), y=size-1 is bottom (v=0 submerged)
    const v = 1 - y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = tileableFbm(u, v, 8, 4, seed + 101);
      const n2 = tileableFbm(u, v * 0.5, 16, 3, seed + 137);
      const salt = tileableValueNoise(u, v * 0.3, 28, seed + 193);

      // Dry architectural concrete at top
      let r = 176 + (n1 - 0.5) * 44;
      let g = 178 + (n1 - 0.5) * 42;
      let b = 180 + (n1 - 0.5) * 40;
      let rough = 198 + (n2 - 0.5) * 45;
      let bump = 128 + (n1 - 0.5) * 80 + (n2 - 0.5) * 40;

      // Subtle vertical salt/water drips
      const drip = smoothstep(0.62, 0.92, salt) * (1 - smoothstep(0.55, 0.98, v));
      r -= drip * 22;
      g -= drip * 20;
      b -= drip * 16;

      // Wet dark tidal line band (v around 0.28..0.46)
      const wetEdge = 0.44 + (n2 - 0.5) * 0.08;
      const wet = 1 - smoothstep(wetEdge - 0.08, wetEdge + 0.06, v);
      r = r * (1 - wet * 0.52);
      g = g * (1 - wet * 0.48);
      b = b * (1 - wet * 0.44);
      rough = rough * (1 - wet * 0.62) + wet * 42;

      // Mossy/algae olive-teal fouling just below waterline (v < 0.34)
      const algae = (1 - smoothstep(0.24, 0.36, v + (n1 - 0.5) * 0.06)) * (0.45 + 0.55 * n2);
      r = r * (1 - algae * 0.55) + algae * 34;
      g = g * (1 - algae * 0.36) + algae * 58;
      b = b * (1 - algae * 0.50) + algae * 44;

      const idx = (y * size + x) * 4;
      imgA.data[idx] = Math.min(255, Math.max(0, r));
      imgA.data[idx + 1] = Math.min(255, Math.max(0, g));
      imgA.data[idx + 2] = Math.min(255, Math.max(0, b));
      imgA.data[idx + 3] = 255;

      const rv = Math.min(255, Math.max(0, rough));
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
      imgR.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, bump));
      imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
      imgB.data[idx + 3] = 255;
    }
  }
  actx.putImageData(imgA, 0, 0);
  rctx.putImageData(imgR, 0, 0);
  bctx.putImageData(imgB, 0, 0);

  // Subtle formwork seam rings
  for (let row = 1; row < 6; row++) {
    const yy = Math.round((row / 6) * size);
    actx.fillStyle = 'rgba(40,42,46,0.28)';
    actx.fillRect(0, yy, size, 2);
    bctx.fillStyle = 'rgba(40,40,40,0.5)';
    bctx.fillRect(0, yy, size, 2);
  }

  return {
    map: setupTex(aCanvas, { srgb: true, wrap: THREE.RepeatWrapping, maxAniso }),
    roughnessMap: setupTex(rCanvas, { srgb: false, wrap: THREE.RepeatWrapping, maxAniso }),
    bumpMap: setupTex(bCanvas, { srgb: false, wrap: THREE.RepeatWrapping, maxAniso })
  };
}

// 4. Braided steel cable striation bump map
export function createCableBumpTexture(maxAniso = 8) {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const strand = 0.5 + 0.5 * Math.sin((u * 6 + v * 10) * Math.PI * 2);
      const val = Math.round(90 + strand * 140);
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return setupTex(c, { repeatX: 2, repeatY: 48, srgb: false, maxAniso });
}

// 5. Maglev guideway deck surface (dark slate composite + crisp technical markings)
export function createDeckSurfaceTexture(seed, maxAniso = 8) {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#202731';
  ctx.fillRect(0, 0, w, h);

  // Longitudinal induction ribs
  const img = ctx.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const n = (tileableFbm(u, v, 16, 3, seed + 223) - 0.5) * 14;
      const rib = Math.sin(u * Math.PI * 64) * 3;
      const i = (y * w + x) * 4;
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + n + rib));
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + n + rib));
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + n + rib + 2));
    }
  }
  ctx.putImageData(img, 0, 0);

  // Clean subtle expansion joints across deck
  for (let y = 0; y < h; y += 128) {
    ctx.fillStyle = 'rgba(10,13,18,0.65)';
    ctx.fillRect(0, y, w, 3);
    ctx.fillStyle = 'rgba(120,138,160,0.22)';
    ctx.fillRect(0, y + 3, w, 1);
  }

  return setupTex(c, { repeatX: 1, repeatY: 16, srgb: true, maxAniso });
}

// 6. Soft warm-gold radial glow halo sprite (parapet uplights & pylon beacons)
export function createGlowSpriteTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 250, 232, 1.0)');
  g.addColorStop(0.16, 'rgba(255, 214, 138, 0.85)');
  g.addColorStop(0.42, 'rgba(255, 160, 74, 0.30)');
  g.addColorStop(0.75, 'rgba(255, 120, 48, 0.06)');
  g.addColorStop(1.0, 'rgba(255, 100, 40, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 7. Volumetric 2x2 Sunset Cloud Puff Atlas (1024x1024 linear RGBA)
//   Baked multi-octave cauliflower density + directional self-shadow light-march!
//   R = optical density (0..1)
//   G = directional sun-marched transmittance / sunlit crest intensity (0=deep shadow, 1=sunlit billow)
//   B = smooth internal vertical height (0=flat violet base, 1=amber crest)
//   A = FBM-eroded edge-safe alpha (guaranteed 0 well before cell border -> ZERO quad edges!)
export function createCloudAtlasTexture(seed) {
  const size = 1024;
  const half = size / 2;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);

  const cellSpecs = [
    { ox: 0,    oy: 0,    lobes: 11, flatBase: 0.24, seedOff: 19, stretchX: 1.05, stretchY: 0.72 },
    { ox: half, oy: 0,    lobes: 13, flatBase: 0.18, seedOff: 53, stretchX: 1.18, stretchY: 0.62 },
    { ox: 0,    oy: half, lobes: 14, flatBase: 0.30, seedOff: 97, stretchX: 0.94, stretchY: 0.80 },
    { ox: half, oy: half, lobes: 9,  flatBase: 0.20, seedOff: 149, stretchX: 1.24, stretchY: 0.56 }
  ];

  // Reusable density buffer per 512x512 cell so we can run a true 5-step directional shadow march!
  const densBuf = new Float32Array(half * half);
  const hgtBuf = new Float32Array(half * half);

  for (const spec of cellSpecs) {
    const rng = makeRng(seed + spec.seedOff * 37);
    const lobes = [];
    // Broad soft anvil base
    lobes.push({ cx: 0.50, cy: 0.56, rx: 0.26 * spec.stretchX, ry: 0.18 * spec.stretchY, w: 0.85 });
    lobes.push({ cx: 0.34, cy: 0.59, rx: 0.18 * spec.stretchX, ry: 0.14 * spec.stretchY, w: 0.72 });
    lobes.push({ cx: 0.66, cy: 0.58, rx: 0.19 * spec.stretchX, ry: 0.15 * spec.stretchY, w: 0.74 });
    // Towering sculpted cauliflower cumulus turrets
    for (let i = 0; i < spec.lobes; i++) {
      const f = i / Math.max(1, spec.lobes - 1);
      const cx = 0.25 + f * 0.50 + (rng() - 0.5) * 0.18;
      const arch = Math.sin(f * Math.PI);
      const cy = 0.58 - arch * (0.14 + rng() * 0.14) + (rng() - 0.5) * 0.08;
      const rx = 0.09 + rng() * 0.11;
      const ry = rx * (0.78 + rng() * 0.34);
      lobes.push({ cx, cy, rx, ry, w: 0.58 + rng() * 0.36 });
    }

    for (let ly = 0; ly < half; ly++) {
      const v = ly / (half - 1);
      const hNorm = 1.0 - v;
      for (let lx = 0; lx < half; lx++) {
        const u = lx / (half - 1);

        // Guaranteed radial envelope reaching 0 strictly before cell borders (radius 0.44 -> 0!)
        const ex = (u - 0.5) / 0.455;
        const ey = (v - 0.52) / 0.435;
        const r2 = ex * ex + ey * ey;
        if (r2 >= 1.0) {
          densBuf[ly * half + lx] = 0;
          hgtBuf[ly * half + lx] = hNorm;
          continue;
        }
        const radialMask = Math.pow(1.0 - r2, 1.35);

        // Domain-warped multi-octave cauliflower noise
        const wx = u + (tileableFbm(u, v, 3, 2, seed + spec.seedOff) - 0.5) * 0.12;
        const wy = v + (tileableFbm(u + 0.41, v + 0.23, 3, 2, seed + spec.seedOff + 7) - 0.5) * 0.12;
        const fbmBroad = tileableFbm(wx, wy, 4, 4, seed + spec.seedOff * 5);
        const fbmFine  = tileableFbm(wx, wy, 10, 3, seed + spec.seedOff * 13);
        // Fluffy billow ridges (inverted abs creates crisp cumulus puffs instead of flat smooth blobs)
        const billow = 1.0 - Math.abs(fbmBroad * 2.0 - 1.0);
        const detail = billow * 0.58 + fbmBroad * 0.30 + fbmFine * 0.18;

        // Smooth soft-max union of cumulus lobes
        let field = 0;
        for (let k = 0; k < lobes.length; k++) {
          const l = lobes[k];
          const dx = (u - l.cx) / l.rx;
          const dy = (v - l.cy) / l.ry;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1.0) {
            const fall = (1.0 - d2);
            const wf = fall * fall * l.w;
            field = 1.0 - (1.0 - field) * (1.0 - wf * 0.72);
          }
        }

        // Flattened warm cumulus condensation base with soft noise erosion
        const baseLine = spec.flatBase + (fbmBroad - 0.5) * 0.12;
        const bottomMask = smoothstep(baseLine - 0.08, baseLine + 0.20, hNorm);

        // Erode outer edge organically with FBM noise so edges look wispy & photographic
        const rawDensity = field * radialMask * bottomMask * (0.45 + detail * 0.85);
        const alpha = smoothstep(0.08, 0.48, rawDensity);
        densBuf[ly * half + lx] = alpha;
        hgtBuf[ly * half + lx] = Math.min(1, Math.max(0, (hNorm - baseLine) / Math.max(0.25, 0.90 - baseLine) * 0.78 + detail * 0.22));
      }
    }

    // 5-step directional self-shadow light-march toward upper-left-backlit sun vector (-0.55, -0.83 in canvas coords)
    const steps = 6;
    const stepX = -10.5;
    const stepY = -14.5;
    for (let ly = 0; ly < half; ly++) {
      for (let lx = 0; lx < half; lx++) {
        const iCell = ly * half + lx;
        const d = densBuf[iCell];
        const gx = spec.ox + lx;
        const gy = spec.oy + ly;
        const idx = (gy * size + gx) * 4;

        if (d <= 0.002) {
          img.data[idx] = 0;
          img.data[idx + 1] = 128;
          img.data[idx + 2] = Math.round(hgtBuf[iCell] * 255);
          img.data[idx + 3] = 0;
          continue;
        }

        let shadowAcc = 0;
        for (let s = 1; s <= steps; s++) {
          const sx = Math.round(lx + stepX * s * 0.48);
          const sy = Math.round(ly + stepY * s * 0.48);
          if (sx >= 0 && sx < half && sy >= 0 && sy < half) {
            shadowAcc += densBuf[sy * half + sx] * (1.15 - s * 0.12);
          }
        }
        // Beer-Lambert-like self-shadowing transmittance -> bright sunlit crests, deep purple creases!
        const directSun = Math.exp(-shadowAcc * 0.62);
        const hgt = hgtBuf[iCell];

        img.data[idx]     = Math.round(Math.min(1, d) * 255);
        img.data[idx + 1] = Math.round(Math.min(1, Math.max(0, directSun)) * 255);
        img.data[idx + 2] = Math.round(Math.min(1, Math.max(0, hgt)) * 255);
        img.data[idx + 3] = Math.round(Math.min(1, d) * 255);
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
