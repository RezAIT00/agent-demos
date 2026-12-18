import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Tileable 2D value noise helper (deterministic, seeded)
function makeTileNoise(gridSize, rng) {
  const g = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  return (u, v) => {
    const x = ((u % 1) + 1) % 1 * gridSize;
    const y = ((v % 1) + 1) % 1 * gridSize;
    const x0 = Math.floor(x) % gridSize;
    const y0 = Math.floor(y) % gridSize;
    const x1 = (x0 + 1) % gridSize;
    const y1 = (y0 + 1) % gridSize;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = g[y0 * gridSize + x0];
    const b = g[y0 * gridSize + x1];
    const c = g[y1 * gridSize + x0];
    const d = g[y1 * gridSize + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function makeFbm(baseGrid, octaves, rng) {
  const layers = [];
  for (let i = 0; i < octaves; i++) {
    layers.push(makeTileNoise(baseGrid << i, rng));
  }
  return (u, v) => {
    let sum = 0, amp = 0.5, norm = 0;
    for (let i = 0; i < layers.length; i++) {
      const freq = 1;
      sum += amp * layers[i](u * freq, v * freq);
      norm += amp;
      amp *= 0.5;
    }
    return sum / norm;
  };
}

function heightToNormalTexture(heightCanvas, strength = 2.8) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const dst = makeCanvas(w, h);
  const dstCtx = dst.getContext('2d');
  const out = dstCtx.createImageData(w, h);
  const d = out.data;

  const sample = (x, y) => {
    const xx = ((x % w) + w) % w;
    const yy = ((y % h) + h) % h;
    return src[(yy * w + xx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const i = (y * w + x) * 4;
      d[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  dstCtx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(dst);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function finalizeTexture(canvas, isColor = true, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

// 1. Weathered sunken oak ship hull planks + algae seams + barnacles
function buildWoodSet(rng, size = 512) {
  const colorC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const heightC = makeCanvas(size, size);
  const cCtx = colorC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const hCtx = heightC.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);

  const fbm = makeFbm(8, 4, rng);
  const fbmFine = makeFbm(16, 3, rng);
  const planks = 10;
  const plankOffsets = Array.from({ length: planks }, () => rng());
  const plankTones = Array.from({ length: planks }, () => 0.78 + rng() * 0.42);
  const buttJoints = Array.from({ length: planks }, () => [rng() * 0.4 + 0.1, rng() * 0.35 + 0.6]);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const pFloat = v * planks;
    const pIdx = Math.floor(pFloat) % planks;
    const pLocal = pFloat - Math.floor(pFloat);
    const seamDist = Math.min(pLocal, 1 - pLocal);
    const seam = seamDist < 0.048 ? (1 - seamDist / 0.048) : 0;
    const tone = plankTones[pIdx];
    const pOff = plankOffsets[pIdx];
    const joints = buttJoints[pIdx];

    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Butt joint vertical seam + oak peg nails
      let jointSeam = 0;
      let nailDip = 0;
      for (const j of joints) {
        const d = Math.abs(((u - j + 1.5) % 1) - 0.5);
        if (d < 0.008) jointSeam = Math.max(jointSeam, 1 - d / 0.008);
        if (d > 0.014 && d < 0.025 && (Math.abs(pLocal - 0.25) < 0.08 || Math.abs(pLocal - 0.75) < 0.08)) {
          nailDip = 1;
        }
      }

      const grainWave = Math.sin((v * 52 + fbm(u * 1.2 + pOff, v * 0.8) * 3.8) * Math.PI * 2) * 0.5 + 0.5;
      const fine = fbmFine(u * 2.5 + pOff, v * 1.5);
      const streak = fbm(u * 1.0, v * 3.0 + 0.3);
      const algaeMask = Math.max(0, (fbm(u * 2.2 + 0.7, v * 2.2 + 0.2) - 0.48) * 2.6 + seam * 0.45);
      const calcMask = Math.max(0, (fbmFine(u * 3.0 + 0.1, v * 3.0 + 0.9) - 0.68) * 3.4);

      // Rich sunken wet oak palette (not muddy black so underwater lighting reveals grain!)
      let R = (88 + grainWave * 30 + fine * 18) * tone;
      let G = (62 + grainWave * 22 + fine * 14) * tone;
      let B = (42 + grainWave * 14 + fine * 10) * tone;

      // Waterlogged darkening in vertical streaks
      const wet = 0.72 + streak * 0.36;
      R *= wet; G *= wet; B *= wet;

      // Green-teal underwater algae/biofilm
      const ag = Math.min(0.72, algaeMask * 0.62);
      R = R * (1 - ag) + 38 * ag;
      G = G * (1 - ag) + 86 * ag;
      B = B * (1 - ag) + 64 * ag;

      // Pale calcified salt / barnacle crust speckles
      const cm = Math.min(0.65, calcMask * 0.7);
      R = R * (1 - cm) + 178 * cm;
      G = G * (1 - cm) + 175 * cm;
      B = B * (1 - cm) + 158 * cm;

      // Deep caulking seams & nail heads
      const groove = Math.max(seam, jointSeam);
      if (groove > 0) {
        const gd = 1 - groove * 0.72;
        R *= gd; G *= gd; B *= gd;
      }
      if (nailDip) {
        R *= 0.45; G *= 0.45; B *= 0.48;
      }

      const hVal = Math.max(0, Math.min(1, 0.56 + (grainWave - 0.5) * 0.16 + (fine - 0.5) * 0.12 + calcMask * 0.22 - groove * 0.48 - nailDip * 0.25));
      const roughVal = Math.max(0.28, Math.min(0.98, 0.62 + ag * 0.25 + cm * 0.32 - (1 - groove) * 0.12 * (1 - streak)));

      const i = (y * size + x) * 4;
      cImg.data[i] = clamp255(R);
      cImg.data[i + 1] = clamp255(G);
      cImg.data[i + 2] = clamp255(B);
      cImg.data[i + 3] = 255;

      const rv = clamp255(roughVal * 255);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;

      const hv = clamp255(hVal * 255);
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hv;
      hImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  return {
    map: finalizeTexture(colorC, true),
    roughnessMap: finalizeTexture(roughC, false),
    normalMap: heightToNormalTexture(heightC, 3.2)
  };
}

// 2. Ornate stern transom wood with faded baroque gold relief moldings
function buildCarvedGoldSet(rng, size = 512) {
  const c = makeCanvas(size, size);
  const h = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const hCtx = h.getContext('2d');

  // Carved architectural coffered walnut paneling with subtle antique bronze filigree & verdigris recesses
  const fbm = makeFbm(8, 4, rng);
  const img = ctx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n = fbm(u * 3.0, v * 3.0);
      const bx = Math.abs(((u * 4) % 1) - 0.5);
      const by = Math.abs(((v * 4) % 1) - 0.5);
      const frame = (bx > 0.40 || by > 0.40) ? 1.0 : 0.0;
      const trim = (bx > 0.34 && bx < 0.39) || (by > 0.34 && by < 0.39) ? 1.0 : 0.0;
      const verd = Math.max(0, (n - 0.56) * 2.2);
      // Dark weathered walnut base + tarnished antique bronze molding
      let R = 58 + n * 24 + frame * 36 + trim * 62;
      let G = 41 + n * 18 + frame * 26 + trim * 44;
      let B = 27 + n * 12 + frame * 10 + trim * 16;
      R = R * (1 - verd * 0.48) + 42 * (verd * 0.48);
      G = G * (1 - verd * 0.48) + 84 * (verd * 0.48);
      B = B * (1 - verd * 0.48) + 74 * (verd * 0.48);
      const i = (y * size + x) * 4;
      img.data[i] = clamp255(R);
      img.data[i + 1] = clamp255(G);
      img.data[i + 2] = clamp255(B);
      img.data[i + 3] = 255;
      const hv = clamp255((0.4 + frame * 0.25 + trim * 0.32 + (n - 0.5) * 0.1) * 255);
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hv;
      hImg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  return {
    map: finalizeTexture(c, true),
    normalMap: heightToNormalTexture(h, 2.4)
  };
}

// 3. Tattered canvas sailcloth (with woven linen, faded crimson cross, alpha holes & frayed hem)
function buildSailSet(rng, size = 512) {
  const colorC = makeCanvas(size, size);
  const alphaC = makeCanvas(size, size);
  const cCtx = colorC.getContext('2d');
  const aCtx = alphaC.getContext('2d');

  const fbm = makeFbm(8, 4, rng);
  const fbmTear = makeFbm(6, 4, rng);
  const cImg = cCtx.createImageData(size, size);
  const aImg = aCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size; // 0 = top pinned edge, 1 = frayed bottom edge
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const weave = ((Math.sin(u * size * 1.45) * 0.5 + 0.5) * 0.5 + (Math.sin(v * size * 1.45) * 0.5 + 0.5) * 0.5);
      const panelSeam = Math.min(((u * 6) % 1), 1 - ((u * 6) % 1)) < 0.025 ? 1 : 0;
      const n = fbm(u * 2.0, v * 2.0);
      const tearNoise = fbmTear(u * 1.8 + 0.3, v * 1.6 + 0.5);

      // Aged damp cream-grey linen stained with sea algae near lower edge
      let R = 178 - n * 48 - weave * 18 - panelSeam * 26;
      let G = 166 - n * 40 - weave * 16 - panelSeam * 22;
      let B = 138 - n * 38 - weave * 14 - panelSeam * 18;

      // Subtle faded crimson Spanish Cross of Burgundy across center
      const d1 = Math.abs((u - 0.5) - (v - 0.45) * 0.9);
      const d2 = Math.abs((u - 0.5) + (v - 0.45) * 0.9);
      const inCross = (d1 < 0.055 || d2 < 0.055) && Math.abs(u - 0.5) < 0.31 && Math.abs(v - 0.45) < 0.30;
      if (inCross) {
        const fade = 0.55 * (1 - n * 0.45);
        R = R * (1 - fade) + 128 * fade;
        G = G * (1 - fade) + 34 * fade;
        B = B * (1 - fade) + 30 * fade;
      }

      // Mossy green-cyan staining along lower tears
      const moss = Math.max(0, (v - 0.38) * 1.35 * (0.4 + n * 0.9));
      const ms = Math.min(0.55, moss);
      R = R * (1 - ms) + 46 * ms;
      G = G * (1 - ms) + 92 * ms;
      B = B * (1 - ms) + 74 * ms;

      // Alpha: solid at top yardarm seam, jagged vertical shreds & bullet/rot holes lower down
      let alpha = 1.0;
      const edgeFade = Math.sin(u * Math.PI * 9 + tearNoise * 8.0) * 0.14;
      if (v > 0.62 + tearNoise * 0.34 + edgeFade) alpha = 0;
      // Vertical ribbon strips near bottom
      const shred = Math.sin(u * 38 + n * 4.2);
      if (v > 0.48 && shred < -0.58 && tearNoise > 0.32) alpha = 0;
      // Organic rot holes
      if (v > 0.14 && v < 0.85 && tearNoise > 0.72 + (1 - v) * 0.09) alpha = 0;
      // Frayed outer margins
      if (u < 0.03 + tearNoise * 0.05 || u > 0.97 - tearNoise * 0.05) {
        if (tearNoise > 0.42) alpha = 0;
      }
      // Keep very top edge attached cleanly to yardarm
      if (v < 0.035) alpha = 1.0;

      const i = (y * size + x) * 4;
      cImg.data[i] = clamp255(R);
      cImg.data[i + 1] = clamp255(G);
      cImg.data[i + 2] = clamp255(B);
      cImg.data[i + 3] = 255;

      const av = alpha > 0.5 ? 255 : 0;
      aImg.data[i] = aImg.data[i + 1] = aImg.data[i + 2] = av;
      aImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const map = finalizeTexture(colorC, true);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const alphaMap = finalizeTexture(alphaC, false);
  alphaMap.wrapS = alphaMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, alphaMap };
}

// 4. Colossal Dreadnought riveted rust-and-verdigris armor steel
function buildRustedSteelSet(rng, size = 512) {
  const colorC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const heightC = makeCanvas(size, size);
  const cCtx = colorC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const hCtx = heightC.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);

  const fbm = makeFbm(8, 4, rng);
  const fbmFine = makeFbm(16, 3, rng);

  const cols = 4;
  const rows = 8;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rF = v * rows;
    const rIdx = Math.floor(rF);
    const rLoc = rF - rIdx;
    const vSeam = Math.min(rLoc, 1 - rLoc);
    const hLine = vSeam < 0.032 ? (1 - vSeam / 0.032) : 0;
    const overlapStep = (rIdx % 2) * 0.05;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const uShift = u + (rIdx % 2) * 0.5 / cols;
      const cF = uShift * cols;
      const cIdx = Math.floor(cF);
      const cLoc = cF - cIdx;
      const cSeam = Math.min(cLoc, 1 - cLoc);
      const vLine = cSeam < 0.02 ? (1 - cSeam / 0.02) : 0;

      // Domed rivets flanking horizontal & vertical plate seams
      let rivet = 0;
      const rivetHorzY = Math.min(Math.abs(rLoc - 0.09), Math.abs(rLoc - 0.91));
      if (rivetHorzY < 0.032) {
        const rp = (uShift * 48) % 1;
        const dx = (rp - 0.5) * 0.045;
        const dy = rivetHorzY * 0.55;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 0.014) rivet = Math.max(rivet, 1 - d / 0.014);
      }
      const rivetVertX = Math.min(Math.abs(cLoc - 0.045), Math.abs(cLoc - 0.955));
      if (rivetVertX < 0.018) {
        const rp = (v * 48) % 1;
        const dy = (rp - 0.5) * 0.045;
        const dx = rivetVertX * 1.1;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 0.014) rivet = Math.max(rivet, 1 - d / 0.014);
      }

      const n = fbm(u * 2.2, v * 2.2);
      const fine = fbmFine(u * 4.0, v * 4.0);
      const plateShade = 0.88 + (((rIdx * 7 + cIdx * 13) % 11) / 11) * 0.24;

      // Vertical downward rust bleed streaks starting under seams & rivets
      const bleedNoise = fbm(u * 6.0, v * 1.2 + 0.17);
      const dripFactor = Math.max(0, (1 - rLoc) * 0.95 * (bleedNoise * 1.35 - 0.25)) + rivet * 0.45;
      const rustMask = Math.min(1, Math.max(0, (n - 0.36) * 2.1 + dripFactor * 0.72 + (hLine + vLine) * 0.5));
      // Verdigris / oxidized sea-green copper streaks
      const verdMask = Math.min(0.72, Math.max(0, (fbm(u * 3.0 + 0.61, v * 1.9 + 0.33) - 0.52) * 2.45));
      // Calcified barnacle blotches
      const barnMask = Math.min(0.65, Math.max(0, (fine - 0.72) * 3.4));

      // Naval steel slate-blue base
      let R = (68 + fine * 18) * plateShade;
      let G = (80 + fine * 20) * plateShade;
      let B = (88 + fine * 22) * plateShade;

      // Rich orange-oxide & deep iron-red rust blend
      const rm = rustMask * (0.45 + 0.55 * n);
      const rustR = 148 + fine * 44;
      const rustG = 68 + n * 28;
      const rustB = 34 + fine * 14;
      R = R * (1 - rm) + rustR * rm;
      G = G * (1 - rm) + rustG * rm;
      B = B * (1 - rm) + rustB * rm;

      // Verdigris patina
      R = R * (1 - verdMask * 0.55) + 52 * (verdMask * 0.55);
      G = G * (1 - verdMask * 0.55) + 126 * (verdMask * 0.55);
      B = B * (1 - verdMask * 0.55) + 114 * (verdMask * 0.55);

      // Barnacle speckles
      R = R * (1 - barnMask) + 186 * barnMask;
      G = G * (1 - barnMask) + 182 * barnMask;
      B = B * (1 - barnMask) + 165 * barnMask;

      const seamDark = Math.max(hLine, vLine);
      if (seamDark > 0) {
        const k = 1 - seamDark * 0.58;
        R *= k; G *= k; B *= k;
      }
      if (rivet > 0.2) {
        R += rivet * 18;
        G += rivet * 10;
        B += rivet * 4;
      }

      const hVal = Math.max(0, Math.min(1, 0.5 + overlapStep + rivet * 0.38 - seamDark * 0.42 + barnMask * 0.16 + (fine - 0.5) * 0.08));
      const roughVal = Math.max(0.24, Math.min(0.96, 0.42 + rm * 0.48 + barnMask * 0.25 + verdMask * 0.16));

      const i = (y * size + x) * 4;
      cImg.data[i] = clamp255(R);
      cImg.data[i + 1] = clamp255(G);
      cImg.data[i + 2] = clamp255(B);
      cImg.data[i + 3] = 255;

      const rv = clamp255(roughVal * 255);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;

      const hv = clamp255(hVal * 255);
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hv;
      hImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  return {
    map: finalizeTexture(colorC, true),
    roughnessMap: finalizeTexture(roughC, false),
    normalMap: heightToNormalTexture(heightC, 3.6)
  };
}

// 5. Submarine weathered steel pressure hull + weld lines + painted stencil markings
function buildSubSteelSet(rng, size = 512) {
  const base = buildRustedSteelSet(rng, size);
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.drawImage(base.map.image, 0, 0);
  // Subtle dark slate-olive overcoat + naval markings
  ctx.fillStyle = 'rgba(20, 46, 52, 0.46)';
  ctx.fillRect(0, 0, size, size);
  // Horizontal algae waterline band
  const g = ctx.createLinearGradient(0, size * 0.42, 0, size * 0.85);
  g.addColorStop(0, 'rgba(34, 88, 68, 0.0)');
  g.addColorStop(0.4, 'rgba(38, 92, 66, 0.35)');
  g.addColorStop(1, 'rgba(24, 62, 52, 0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Faint flaking white stencil numbers
  ctx.save();
  ctx.fillStyle = 'rgba(215, 224, 218, 0.52)';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('S-04', 44, 150);
  ctx.fillStyle = 'rgba(180, 62, 48, 0.38)';
  ctx.fillRect(28, 172, 180, 10);
  ctx.restore();

  return {
    map: finalizeTexture(c, true),
    roughnessMap: base.roughnessMap,
    normalMap: base.normalMap
  };
}

// 6. Encrusted barnacle & coralline algae cluster texture
function buildBarnacleSet(rng, size = 256) {
  const c = makeCanvas(size, size);
  const h = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const hCtx = h.getContext('2d');

  ctx.fillStyle = '#536258';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#303030';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 190; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 4 + rng() * 14;
    const col = rng() > 0.25 ? '#d0cbb9' : rng() > 0.5 ? '#c698aa' : '#e0d6be';
    const grad = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    grad.addColorStop(0, '#2a2e2c');
    grad.addColorStop(0.32, '#4c524a');
    grad.addColorStop(0.55, col);
    grad.addColorStop(1, '#687066');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const hGrad = hCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    hGrad.addColorStop(0, '#181818');
    hGrad.addColorStop(0.45, '#f0f0f0');
    hGrad.addColorStop(1, '#303030');
    hCtx.fillStyle = hGrad;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();
  }
  return {
    map: finalizeTexture(c, true),
    normalMap: heightToNormalTexture(h, 3.0)
  };
}

// 7. Algae ribbon alpha-tapered texture
function buildAlgaeTexture(rng) {
  const c = makeCanvas(64, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 256);

  // Soft translucent tapered undulating frond
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(34, 92, 62, 0.95)');
  g.addColorStop(0.45, 'rgba(46, 128, 78, 0.88)');
  g.addColorStop(0.85, 'rgba(58, 146, 92, 0.65)');
  g.addColorStop(1, 'rgba(66, 158, 108, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  for (let y = 0; y <= 256; y += 8) {
    const f = y / 256;
    const w = (1 - f * 0.82) * 20 + Math.sin(f * 14) * 3;
    ctx.lineTo(32 - w, y);
  }
  for (let y = 256; y >= 0; y -= 8) {
    const f = y / 256;
    const w = (1 - f * 0.82) * 20 - Math.sin(f * 12) * 3;
    ctx.lineTo(32 + w, y);
  }
  ctx.closePath();
  ctx.fill();

  // Central darker rib vein
  ctx.strokeStyle = 'rgba(20, 60, 42, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.quadraticCurveTo(32 + (rng() - 0.5) * 10, 128, 32, 240);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 8. Soft radial drifting silt particle sprite
function buildSiltTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(182, 214, 210, 0.72)');
  g.addColorStop(0.35, 'rgba(138, 180, 182, 0.36)');
  g.addColorStop(0.75, 'rgba(84, 130, 140, 0.10)');
  g.addColorStop(1, 'rgba(56, 98, 112, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 9. Aged bronze cannon patina texture
function buildBronzeSet(rng, size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const fbm = makeFbm(8, 3, rng);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x / size * 2.5, y / size * 2.5);
      const verd = Math.max(0, (n - 0.50) * 2.8);
      const R = (118 + n * 42) * (1 - verd * 0.65) + 64 * (verd * 0.65);
      const G = (94 + n * 34) * (1 - verd * 0.4) + 148 * (verd * 0.4);
      const B = (56 + n * 24) * (1 - verd * 0.55) + 124 * (verd * 0.55);
      const i = (y * size + x) * 4;
      img.data[i] = clamp255(R);
      img.data[i + 1] = clamp255(G);
      img.data[i + 2] = clamp255(B);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: finalizeTexture(c, true) };
}

// 10. Stratified reef limestone rock matching Zone 1 coral canyon walls
function buildLimestoneSet(rng, size = 256) {
  const c = makeCanvas(size, size);
  const h = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const hCtx = h.getContext('2d');
  const fbm = makeFbm(8, 4, rng);
  const fbmFine = makeFbm(16, 2, rng);
  const img = ctx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = fbm(u * 2.0, v * 2.0);
      const f = fbmFine(u * 3.0, v * 3.0);
      const strata = Math.sin((v * 9.0 + n * 1.4) * Math.PI * 2) * 0.5 + 0.5;
      const sandTop = Math.max(0, (0.38 - Math.abs(v - 0.15)) * 1.4);
      const moss = Math.max(0, (n - 0.54) * 2.0);
      let R = 78 + strata * 34 + f * 18 + sandTop * 46;
      let G = 98 + strata * 38 + f * 20 + sandTop * 44;
      let B = 102 + strata * 34 + f * 18 + sandTop * 32;
      R = R * (1 - moss * 0.35) + 46 * (moss * 0.35);
      G = G * (1 - moss * 0.35) + 84 * (moss * 0.35);
      B = B * (1 - moss * 0.35) + 72 * (moss * 0.35);
      const i = (y * size + x) * 4;
      img.data[i] = clamp255(R);
      img.data[i + 1] = clamp255(G);
      img.data[i + 2] = clamp255(B);
      img.data[i + 3] = 255;
      const hv = clamp255((0.35 + strata * 0.4 + f * 0.25) * 255);
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hv;
      hImg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  return {
    map: finalizeTexture(c, true),
    normalMap: heightToNormalTexture(h, 2.2)
  };
}

export function createWreckMaterials(rng) {
  const wood = buildWoodSet(rng, 512);
  const woodDeck = {
    map: wood.map.clone(),
    roughnessMap: wood.roughnessMap.clone(),
    normalMap: wood.normalMap.clone()
  };
  woodDeck.map.repeat.set(3, 2);
  woodDeck.roughnessMap.repeat.set(3, 2);
  woodDeck.normalMap.repeat.set(3, 2);
  woodDeck.map.needsUpdate = woodDeck.roughnessMap.needsUpdate = woodDeck.normalMap.needsUpdate = true;

  const gold = buildCarvedGoldSet(rng, 512);
  const sail = buildSailSet(rng, 512);
  const steel = buildRustedSteelSet(rng, 512);
  const steelHeavy = {
    map: steel.map.clone(),
    roughnessMap: steel.roughnessMap.clone(),
    normalMap: steel.normalMap.clone()
  };
  steelHeavy.map.repeat.set(4, 2);
  steelHeavy.roughnessMap.repeat.set(4, 2);
  steelHeavy.normalMap.repeat.set(4, 2);
  steelHeavy.map.needsUpdate = steelHeavy.roughnessMap.needsUpdate = steelHeavy.normalMap.needsUpdate = true;

  const subSteel = buildSubSteelSet(rng, 512);
  const barnacle = buildBarnacleSet(rng, 256);
  const limestone = buildLimestoneSet(rng, 256);
  const bronze = buildBronzeSet(rng, 256);
  const algaeTex = buildAlgaeTexture(rng);
  const siltTex = buildSiltTexture();

  // Animated billowing cloth shader extension on MeshStandardMaterial
  const sailUniforms = { uTime: { value: 0 } };
  const sailMat = new THREE.MeshStandardMaterial({
    map: sail.map,
    alphaMap: sail.alphaMap,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.90,
    metalness: 0.0,
    color: new THREE.Color(0xe2d9c2)
  });
  sailMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sailUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nattribute float aBillowPin;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float pin = aBillowPin;
        float w1 = sin(uTime * 1.15 + position.x * 0.42 + position.y * 0.28);
        float w2 = cos(uTime * 0.72 + position.x * 0.19 - position.y * 0.36);
        float ripple = sin(uTime * 2.1 + position.x * 1.15 + position.y * 0.65) * 0.22;
        transformed.z += (w1 * 0.85 + w2 * 0.45 + ripple) * pin;
        transformed.x += sin(uTime * 0.85 + position.y * 0.5) * 0.28 * pin;
        transformed.y += cos(uTime * 0.95 + position.x * 0.35) * 0.16 * pin;
      `);
  };

  // Animated pennant / ribbon cloth
  const pennantMat = sailMat.clone();
  pennantMat.color = new THREE.Color(0x9b463d);
  pennantMat.onBeforeCompile = sailMat.onBeforeCompile;

  // Animated undulating algae ribbons
  const algaeUniforms = { uTime: { value: 0 } };
  const algaeMat = new THREE.MeshStandardMaterial({
    map: algaeTex,
    alphaTest: 0.25,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0,
    emissive: new THREE.Color(0x0a2920),
    emissiveIntensity: 0.35
  });
  algaeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = algaeUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nattribute float aFlex;\nattribute float aPhase;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float sway = sin(uTime * 1.35 + aPhase + aFlex * 3.8);
        float sway2 = cos(uTime * 0.92 + aPhase * 1.7 + aFlex * 2.2);
        transformed.x += (sway * 0.65 + sway2 * 0.28) * aFlex;
        transformed.z += (sway2 * 0.48 - sway * 0.2) * aFlex;
      `);
  };

  const lanternGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffbe5f),
    emissive: new THREE.Color(0xff8c22),
    emissiveIntensity: 1.85,
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.9
  });

  const subGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x52d6c2),
    emissive: new THREE.Color(0x1aa898),
    emissiveIntensity: 1.2,
    roughness: 0.35
  });

  const woodHullMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    normalMap: wood.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: wood.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
    color: new THREE.Color(0xe2ccb4),
    side: THREE.DoubleSide
  });

  const woodDarkMat = new THREE.MeshStandardMaterial({
    map: woodDeck.map,
    normalMap: woodDeck.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: woodDeck.roughnessMap,
    color: new THREE.Color(0x7c6552),
    roughness: 0.94,
    metalness: 0.04,
    side: THREE.DoubleSide
  });

  const woodTrimMat = new THREE.MeshStandardMaterial({
    map: gold.map,
    normalMap: gold.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.56,
    metalness: 0.58,
    color: new THREE.Color(0xd2b374)
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x4b4642),
    roughness: 0.72,
    metalness: 0.72,
    normalMap: steel.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45)
  });

  const rustIronMat = new THREE.MeshStandardMaterial({
    map: steel.map,
    normalMap: steel.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: steel.roughnessMap,
    color: new THREE.Color(0x9a6b52),
    roughness: 0.84,
    metalness: 0.56
  });

  const dreadSteelMat = new THREE.MeshStandardMaterial({
    map: steelHeavy.map,
    normalMap: steelHeavy.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: steelHeavy.roughnessMap,
    roughness: 0.82,
    metalness: 0.62,
    side: THREE.DoubleSide
  });

  const dreadDarkMat = new THREE.MeshStandardMaterial({
    map: steel.map,
    normalMap: steel.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: steel.roughnessMap,
    color: new THREE.Color(0x52585c),
    roughness: 0.86,
    metalness: 0.55,
    side: THREE.DoubleSide
  });

  const dreadDeckMat = new THREE.MeshStandardMaterial({
    map: woodDeck.map,
    normalMap: woodDeck.normalMap,
    roughnessMap: woodDeck.roughnessMap,
    color: new THREE.Color(0x636c64),
    roughness: 0.94,
    metalness: 0.08
  });

  const subSteelMat = new THREE.MeshStandardMaterial({
    map: subSteel.map,
    normalMap: subSteel.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: subSteel.roughnessMap,
    roughness: 0.72,
    metalness: 0.65,
    side: THREE.DoubleSide
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    map: bronze.map,
    roughness: 0.44,
    metalness: 0.78
  });

  const ropeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x5c513e),
    roughness: 0.98,
    metalness: 0.0
  });

  const barnacleMat = new THREE.MeshStandardMaterial({
    map: barnacle.map,
    normalMap: barnacle.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: new THREE.Color(0x8a8f82),
    roughness: 0.95,
    metalness: 0.02
  });

  const coralPinkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x7d4c58),
    roughness: 0.92,
    metalness: 0.0
  });

  const coralOrangeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x8e573a),
    roughness: 0.92,
    metalness: 0.0
  });

  const coralTealMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x305852),
    roughness: 0.92,
    metalness: 0.0
  });

  const rockMat = new THREE.MeshStandardMaterial({
    map: limestone.map,
    normalMap: limestone.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    color: new THREE.Color(0x7c9698),
    roughness: 0.94,
    metalness: 0.02
  });

  return {
    woodHullMat,
    woodDarkMat,
    woodTrimMat,
    sailMat,
    pennantMat,
    algaeMat,
    lanternGlassMat,
    subGlowMat,
    ironMat,
    rustIronMat,
    dreadSteelMat,
    dreadDarkMat,
    dreadDeckMat,
    subSteelMat,
    bronzeMat,
    ropeMat,
    barnacleMat,
    coralPinkMat,
    coralOrangeMat,
    coralTealMat,
    rockMat,
    siltTex,
    sailUniforms,
    algaeUniforms
  };
}
