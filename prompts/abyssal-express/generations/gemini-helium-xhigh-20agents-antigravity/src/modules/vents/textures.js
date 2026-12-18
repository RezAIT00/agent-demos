import * as THREE from 'three';

// Fast deterministic tileable hash/value noise for procedural CanvasTextures
function hash2(ix, iy, period, seed) {
  let x = ((ix % period) + period) % period;
  let y = ((iy % period) + period) % period;
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileNoise(u, v, period, seed) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, period, seed);
  const b = hash2(ix + 1, iy, period, seed);
  const c = hash2(ix, iy + 1, period, seed);
  const d = hash2(ix + 1, iy + 1, period, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileFbm(u, v, basePeriod, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += tileNoise(u, v, p, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function heightToNormalData(heights, size, strength) {
  const data = new Uint8ClampedArray(size * size * 4);
  const at = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sobel filter for crisp rock fractures & columnar striations
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  return data;
}

function makeTexture(data, size, srgb, repeatX = 1, repeatY = 1, anisotropy = 4) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-detail tileable PBR textures for obsidian/basalt rock,
 * hydrothermal sulfide chimney crusts, and volumetric smoke billows.
 */
export function createVentTextures(seed = 9001, maxAniso = 4) {
  const aniso = Math.min(4, Math.max(1, maxAniso));

  // 1. Obsidian / Fractured Basalt (512x512)
  const bSize = 512;
  const bHeight = new Float32Array(bSize * bSize);
  const bColor = new Uint8ClampedArray(bSize * bSize * 4);
  const bRough = new Uint8ClampedArray(bSize * bSize * 4);

  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const n1 = tileFbm(u, v, 6, 4, seed + 11);
      const n2 = tileFbm(u + n1 * 0.14, v - n1 * 0.09, 12, 4, seed + 29);
      const ridged = 1.0 - Math.abs(tileFbm(u, v, 8, 3, seed + 53) * 2.0 - 1.0);
      const crack = Math.pow(Math.max(0, ridged), 6.0);
      const stria = tileFbm(u * 2.0, v * 0.35, 16, 3, seed + 71);
      const micro = tileNoise(u, v, 64, seed + 99);

      const h = Math.max(0, Math.min(1, n1 * 0.42 + n2 * 0.28 + stria * 0.18 + micro * 0.12 - crack * 0.42));
      const i = y * bSize + x;
      bHeight[i] = h;

      // Obsidian blue-charcoal base with subtle iron-rust & sulfur mineral flecks
      const rustMask = Math.max(0, tileFbm(u, v, 5, 3, seed + 131) - 0.56) * 2.2;
      const obsidianMask = Math.max(0, (0.45 - n2) * 2.0);
      let r = 18 + h * 26 + rustMask * 38 - obsidianMask * 6;
      let g = 20 + h * 25 + rustMask * 16 - obsidianMask * 4;
      let b = 26 + h * 29 + rustMask * 4 + obsidianMask * 5;
      // Dark cracks
      const crevice = 1.0 - crack * 0.55;
      r *= crevice;
      g *= crevice;
      b *= crevice;

      const idx = i * 4;
      bColor[idx] = Math.max(0, Math.min(255, Math.round(r)));
      bColor[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      bColor[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      bColor[idx + 3] = 255;

      // Wet glassy obsidian crevices (low roughness) vs matte weathered faces
      const rough = Math.max(0.14, Math.min(0.92, 0.72 - obsidianMask * 0.44 - crack * 0.24 + micro * 0.14));
      const rv = Math.round(rough * 255);
      bRough[idx] = rv;
      bRough[idx + 1] = rv;
      bRough[idx + 2] = rv;
      bRough[idx + 3] = 255;
    }
  }
  const bNormalData = heightToNormalData(bHeight, bSize, 4.6);

  // 2. Hydrothermal Sulfide Chimney Crust (512x512)
  const cSize = 512;
  const cHeight = new Float32Array(cSize * cSize);
  const cColor = new Uint8ClampedArray(cSize * cSize * 4);
  const cRough = new Uint8ClampedArray(cSize * cSize * 4);

  for (let y = 0; y < cSize; y++) {
    const v = y / cSize;
    for (let x = 0; x < cSize; x++) {
      const u = x / cSize;
      // Vertical mineral sinter flutes + horizontal growth banding
      const warp = tileFbm(u, v, 8, 3, seed + 211) * 0.08;
      const flute = tileFbm(u, (v + warp) * 0.25, 16, 4, seed + 223);
      const band = Math.sin((v + warp * 1.4) * Math.PI * 16.0) * 0.5 + 0.5;
      const bandFine = tileFbm(u * 0.4, v, 12, 3, seed + 241);
      const porous = tileFbm(u, v, 32, 3, seed + 263);
      const pit = porous < 0.34 ? (0.34 - porous) * 2.5 : 0;

      const h = Math.max(0, Math.min(1, flute * 0.45 + band * 0.18 + bandFine * 0.25 + porous * 0.12 - pit * 0.35));
      const i = y * cSize + x;
      cHeight[i] = h;

      // Soot-black iron sulfide + pyrite ochre + gossan rust + pale anhydrite mineral rings
      const soot = Math.max(0, 1.0 - flute * 1.4);
      const pyrite = Math.max(0, band * bandFine - 0.32) * 2.0;
      const rust = Math.max(0, tileFbm(u, v, 7, 3, seed + 277) - 0.44) * 1.85;
      const chalk = Math.max(0, Math.pow(band, 5.0) * bandFine - 0.35) * 1.9;

      let r = 24 + h * 34 + rust * 78 + pyrite * 96 + chalk * 125 - soot * 14;
      let g = 22 + h * 29 + rust * 36 + pyrite * 68 + chalk * 118 - soot * 14;
      let b = 22 + h * 25 + rust * 12 + pyrite * 20 + chalk * 98 - soot * 10;

      const occ = 0.62 + h * 0.38 - pit * 0.28;
      const idx = i * 4;
      cColor[idx] = Math.max(0, Math.min(255, Math.round(r * occ)));
      cColor[idx + 1] = Math.max(0, Math.min(255, Math.round(g * occ)));
      cColor[idx + 2] = Math.max(0, Math.min(255, Math.round(b * occ)));
      cColor[idx + 3] = 255;

      // Metallic pyrite flecks glinting against matte porous soot
      const rough = Math.max(0.22, Math.min(0.95, 0.86 - pyrite * 0.38 + pit * 0.15));
      const rv = Math.round(rough * 255);
      cRough[idx] = rv;
      cRough[idx + 1] = rv;
      cRough[idx + 2] = rv;
      cRough[idx + 3] = 255;
    }
  }
  const cNormalData = heightToNormalData(cHeight, cSize, 5.2);

  // 3. Billowing Volumetric Black-Smoker Puff Sprite (256x256)
  // R = internal billow density (for shading lit underside vs soot interior)
  // G = vertical underside bias helper / ridge turbulence
  // B = fine wispy ash structure
  // A = soft organic feathered alpha mask
  const sSize = 256;
  const sData = new Uint8ClampedArray(sSize * sSize * 4);
  for (let y = 0; y < sSize; y++) {
    const ny = (y / (sSize - 1)) * 2.0 - 1.0;
    const v = y / sSize;
    for (let x = 0; x < sSize; x++) {
      const nx = (x / (sSize - 1)) * 2.0 - 1.0;
      const u = x / sSize;
      const rad = Math.sqrt(nx * nx + ny * ny);

      // Multi-lobe domain-warped cumulus billow
      const wX = tileFbm(u, v, 4, 3, seed + 401) - 0.5;
      const wY = tileFbm(u + 0.37, v + 0.19, 4, 3, seed + 419) - 0.5;
      const lobe = tileFbm(u + wX * 0.18, v + wY * 0.18, 5, 4, seed + 433);
      const fine = tileFbm(u + wX * 0.08, v + wY * 0.08, 12, 3, seed + 457);

      const radialFalloff = Math.max(0, 1.0 - Math.pow(rad, 1.75));
      const sculpted = radialFalloff * (0.48 + 0.85 * lobe + 0.25 * fine);
      const alpha = Math.max(0, Math.min(1, (sculpted - 0.18) * 1.45));

      const billowHeight = Math.max(0, Math.min(1, 0.35 + lobe * 0.55 + fine * 0.22 - rad * 0.32));
      const ridge = Math.max(0, Math.min(1, (lobe - 0.3) * 1.65));

      const idx = (y * sSize + x) * 4;
      sData[idx] = Math.round(billowHeight * 255);
      sData[idx + 1] = Math.round(ridge * 255);
      sData[idx + 2] = Math.round(fine * 255);
      sData[idx + 3] = Math.round(alpha * alpha * (3.0 - 2.0 * alpha) * 255);
    }
  }
  const smokeTex = new THREE.DataTexture(sData, sSize, sSize, THREE.RGBAFormat);
  smokeTex.colorSpace = THREE.NoColorSpace;
  smokeTex.wrapS = THREE.ClampToEdgeWrapping;
  smokeTex.wrapT = THREE.ClampToEdgeWrapping;
  smokeTex.magFilter = THREE.LinearFilter;
  smokeTex.minFilter = THREE.LinearMipmapLinearFilter;
  smokeTex.generateMipmaps = true;
  smokeTex.needsUpdate = true;

  return {
    basaltMap: makeTexture(bColor, bSize, true, 1, 1, aniso),
    basaltNormal: makeTexture(bNormalData, bSize, false, 1, 1, aniso),
    basaltRough: makeTexture(bRough, bSize, false, 1, 1, aniso),
    chimneyMap: makeTexture(cColor, cSize, true, 1, 1, aniso),
    chimneyNormal: makeTexture(cNormalData, cSize, false, 1, 1, aniso),
    chimneyRough: makeTexture(cRough, cSize, false, 1, 1, aniso),
    smokeTex
  };
}
