// High-resolution procedural CanvasTexture PBR generators for FIRST LIGHT.
// Pure deterministic code — zero external assets.

import * as THREE from 'three';
import { createRng, fbm2, clamp } from './prng.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { srgb = false, repeatX = 1, repeatY = 1, anisotropy = 8, wrap = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// 1. Primary Titanium-Ceramic Hull Plating (1024x1024 seamless tile)
export function createHullPlateTextures(seed = 101) {
  const size = 1024;
  const rng = createRng(seed);

  const cMap = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);
  const cRough = makeCanvas(size, size);

  const gM = cMap.getContext('2d');
  const gB = cBump.getContext('2d');
  const gR = cRough.getContext('2d');

  // Base cool aerospace ceramic-titanium neutral
  gM.fillStyle = '#aeb6c0';
  gM.fillRect(0, 0, size, size);
  gB.fillStyle = '#808080';
  gB.fillRect(0, 0, size, size);
  gR.fillStyle = '#8a8a8a';
  gR.fillRect(0, 0, size, size);

  // Subtle multi-panel grid (recursive subdivision for natural aerospace patchwork)
  const panels = [];
  const rows = 8;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = 0;
    while (x < size) {
      const rem = size - x;
      const choices = [128, 192, 256, 320, 384].filter((w) => w <= rem);
      const w = choices.length ? choices[Math.floor(rng() * choices.length)] : rem;
      panels.push({ x, y: r * rh, w, h: rh });
      if (w >= 256 && rng() < 0.32) {
        // Horizontal half-split nested plate
        panels.pop();
        panels.push({ x, y: r * rh, w, h: rh / 2 });
        panels.push({ x, y: r * rh + rh / 2, w, h: rh / 2 });
      }
      x += w;
    }
  }

  for (const p of panels) {
    const shade = Math.floor(142 + (rng() - 0.45) * 56); // cooler aerospace steel-titanium
    const warm = Math.floor((rng() - 0.6) * 8);
    const cool = Math.floor(8 + rng() * 14);
    const rCol = clamp(shade + warm, 68, 224);
    const gCol = clamp(shade + Math.floor(warm * 0.4), 70, 226);
    const bCol = clamp(shade + cool, 74, 232);

    gM.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
    gM.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

  // Subtle panel height offset
    const bh = Math.floor(114 + rng() * 48);
    gB.fillStyle = `rgb(${bh},${bh},${bh})`;
    gB.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

    // Panel roughness variation (ceramic matte ~0.62 vs brushed bare metal ~0.32)
    const rv = Math.floor(rng() < 0.28 ? 82 + rng() * 38 : 132 + rng() * 58);
    gR.fillStyle = `rgb(${rv},${rv},${rv})`;
    gR.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

    // Brushed directional grain streaks inside each plate
    gM.save();
    gM.globalAlpha = 0.06;
    const horiz = rng() < 0.72;
    for (let s = 0; s < 14; s++) {
      gM.fillStyle = rng() < 0.5 ? '#ffffff' : '#1b2028';
      if (horiz) {
        const sy = p.y + 4 + rng() * (p.h - 8);
        gM.fillRect(p.x + 3, sy, p.w - 6, 1 + rng() * 2);
      } else {
        const sx = p.x + 4 + rng() * (p.w - 8);
        gM.fillRect(sx, p.y + 3, 1 + rng() * 2, p.h - 6);
      }
    }
    gM.restore();

    // Subtle accent maintenance hatch or dark panel on 14% of tiles
    if (rng() < 0.14) {
      gM.fillStyle = rng() < 0.7 ? 'rgba(54,62,74,0.68)' : 'rgba(196,88,38,0.62)';
      const hw = Math.min(p.w - 18, 22 + rng() * 38);
      const hh = Math.min(p.h - 14, 14 + rng() * 24);
      const hx = p.x + 8 + rng() * (p.w - hw - 16);
      const hy = p.y + 6 + rng() * (p.h - hh - 12);
      if (hw > 10 && hh > 8) {
        gM.fillRect(hx, hy, hw, hh);
        gB.fillStyle = '#505050';
        gB.fillRect(hx, hy, hw, hh);
        gR.fillStyle = '#b8b8b8';
        gR.fillRect(hx, hy, hw, hh);
      }
    }

    // Crisp panel bevel highlights & recessed seam trench
    gM.strokeStyle = 'rgba(20, 24, 32, 0.85)';
    gM.lineWidth = 3;
    gM.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);
    gM.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    gM.lineWidth = 1;
    gM.strokeRect(p.x + 3.5, p.y + 3.5, p.w - 7, p.h - 7);

    gB.strokeStyle = '#141414';
    gB.lineWidth = 3;
    gB.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);
    gR.strokeStyle = '#e6e6e6';
    gR.lineWidth = 3;
    gR.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);

    // Subtle edge grime / AO band along seams
    const gr = gM.createLinearGradient(p.x, p.y, p.x, p.y + 10);
    gr.addColorStop(0, 'rgba(18,22,28,0.22)');
    gr.addColorStop(1, 'rgba(18,22,28,0)');
    gM.fillStyle = gr;
    gM.fillRect(p.x + 3, p.y + 3, p.w - 6, 10);

    // Fastener / rivet lines around every panel perimeter
    const step = 16;
    gM.fillStyle = 'rgba(30, 35, 44, 0.62)';
    gB.fillStyle = '#d4d4d4';
    for (let rx = p.x + 9; rx < p.x + p.w - 7; rx += step) {
      gM.fillRect(rx, p.y + 6, 2, 2);
      gM.fillRect(rx, p.y + p.h - 8, 2, 2);
      gB.fillRect(rx, p.y + 6, 2, 2);
      gB.fillRect(rx, p.y + p.h - 8, 2, 2);
    }
    for (let ry = p.y + 14; ry < p.y + p.h - 10; ry += step) {
      gM.fillRect(p.x + 6, ry, 2, 2);
      gM.fillRect(p.x + p.w - 8, ry, 2, 2);
      gB.fillRect(p.x + 6, ry, 2, 2);
      gB.fillRect(p.x + p.w - 8, ry, 2, 2);
    }

    // Subtle technical micro-stencils on selected plates
    if (rng() < 0.22 && p.w >= 128 && p.h >= 48) {
      gM.save();
      gM.fillStyle = 'rgba(28,34,42,0.55)';
      gM.font = 'bold 9px monospace';
      gM.fillText(`TI-${10 + Math.floor(rng() * 89)}-${String.fromCharCode(65 + Math.floor(rng() * 24))}`, p.x + 12, p.y + 19);
      gM.restore();
    }
  }

  // Fine tileable FBM surface weathering / micro-wear pass
  const imgM = gM.getImageData(0, 0, size, size);
  const imgR = gR.getImageData(0, 0, size, size);
  const dM = imgM.data;
  const dR = imgR.data;
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = fbm2(x / 64, y / 64, 3, 16, seed + 55) - 0.5;
      const delta = n * 24;
      const rDelta = -n * 28;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const idx = ((y + dy) * size + (x + dx)) * 4;
          dM[idx] = clamp(dM[idx] + delta, 0, 255);
          dM[idx + 1] = clamp(dM[idx + 1] + delta, 0, 255);
          dM[idx + 2] = clamp(dM[idx + 2] + delta, 0, 255);
          const rv = clamp(dR[idx] + rDelta, 35, 240);
          dR[idx] = dR[idx + 1] = dR[idx + 2] = rv;
        }
      }
    }
  }
  gM.putImageData(imgM, 0, 0);
  gR.putImageData(imgR, 0, 0);

  return {
    map: finalizeTexture(cMap, { srgb: true }),
    bumpMap: finalizeTexture(cBump),
    roughnessMap: finalizeTexture(cRough),
  };
}

// 2. Dark Structural Frame / Ribbed Carbon-Steel Texture (512x512)
export function createDarkFrameTextures(seed = 202) {
  const size = 512;
  const rng = createRng(seed);
  const cM = makeCanvas(size, size);
  const cB = makeCanvas(size, size);
  const cR = makeCanvas(size, size);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');
  const gR = cR.getContext('2d');

  gM.fillStyle = '#313742';
  gM.fillRect(0, 0, size, size);
  gB.fillStyle = '#555555';
  gB.fillRect(0, 0, size, size);
  gR.fillStyle = '#a0a0a0';
  gR.fillRect(0, 0, size, size);

  // Ribbed industrial louver bands + cross-brace ribs
  for (let y = 0; y < size; y += 32) {
    const shade = 38 + Math.floor(rng() * 24);
    gM.fillStyle = `rgb(${shade},${shade + 5},${shade + 12})`;
    gM.fillRect(0, y + 3, size, 26);
    gB.fillStyle = '#b4b4b4';
    gB.fillRect(0, y + 3, size, 26);
    gM.fillStyle = '#181c23';
    gM.fillRect(0, y, size, 3);
    gB.fillStyle = '#181818';
    gB.fillRect(0, y, size, 3);
  }
  for (let x = 0; x < size; x += 64) {
    gM.fillStyle = 'rgba(20,24,30,0.65)';
    gM.fillRect(x, 0, 5, size);
    gM.fillStyle = 'rgba(130,145,165,0.22)';
    gM.fillRect(x + 5, 0, 2, size);
    gB.fillStyle = '#242424';
    gB.fillRect(x, 0, 5, size);
    gR.fillStyle = '#707070';
    gR.fillRect(x + 5, 0, 10, size);
  }
  // Fine rivet bolts along ribs
  gM.fillStyle = '#778290';
  gB.fillStyle = '#e5e5e5';
  for (let y = 14; y < size; y += 32) {
    for (let x = 16; x < size; x += 32) {
      gM.fillRect(x, y, 3, 3);
      gB.fillRect(x, y, 3, 3);
    }
  }

  // Occasional subtle hazard accent bar on edges
  gM.save();
  gM.globalAlpha = 0.25;
  for (let i = -size; i < size; i += 24) {
    gM.fillStyle = '#e08b20';
    gM.beginPath();
    gM.moveTo(i, 0);
    gM.lineTo(i + 10, 0);
    gM.lineTo(i - 2, 12);
    gM.lineTo(i - 12, 12);
    gM.closePath();
    gM.fill();
  }
  gM.restore();

  return {
    map: finalizeTexture(cM, { srgb: true }),
    bumpMap: finalizeTexture(cB),
    roughnessMap: finalizeTexture(cR),
  };
}

// 3. Crinkled Gold Kapton MLI Thermal Foil (512x512 seamless)
export function createMliFoilTextures(seed = 303) {
  const size = 512;
  const cM = makeCanvas(size, size);
  const cB = makeCanvas(size, size);
  const cR = makeCanvas(size, size);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');
  const gR = cR.getContext('2d');

  const imgM = gM.createImageData(size, size);
  const imgB = gB.createImageData(size, size);
  const imgR = gR.createImageData(size, size);
  const rng = createRng(seed);
  // Crinkle facets via ridged multifractal noise + tape grid
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = Math.abs(fbm2(x / 32, y / 32, 3, 16, seed) - 0.5) * 2.0;
      const n2 = Math.abs(fbm2(x / 10, y / 10, 2, 51.2, seed + 17) - 0.5) * 2.0;
      const crinkle = 1.0 - clamp(n1 * 0.7 + n2 * 0.45, 0, 1);
      const tape = (x % 128 < 4 || y % 128 < 4) ? 1 : 0;
      const idx = (y * size + x) * 4;
      if (tape) {
        imgM.data[idx] = 178;
        imgM.data[idx + 1] = 122;
        imgM.data[idx + 2] = 36;
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = 110;
        imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = 120;
      } else {
        const lum = 0.72 + crinkle * 0.36;
        imgM.data[idx] = clamp(232 * lum, 0, 255);
        imgM.data[idx + 1] = clamp(168 * lum, 0, 255);
        imgM.data[idx + 2] = clamp(52 * lum, 0, 255);
        const bv = clamp(crinkle * 255, 0, 255);
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
        const rv = clamp(55 + (1 - crinkle) * 95, 35, 190);
        imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
      }
      imgM.data[idx + 3] = 255;
      imgB.data[idx + 3] = 255;
      imgR.data[idx + 3] = 255;
    }
  }
  gM.putImageData(imgM, 0, 0);
  gB.putImageData(imgB, 0, 0);
  gR.putImageData(imgR, 0, 0);
  void rng;

  return {
    map: finalizeTexture(cM, { srgb: true }),
    bumpMap: finalizeTexture(cB),
    roughnessMap: finalizeTexture(cR),
  };
}

// 4. Hero Flank Nameplate & Livery ("FIRST LIGHT  /  ESV-01 · HELIOS") — 2048x512
export function createNameplateTextures({ mirrorText = false, seed = 404 } = {}) {
  const w = 2048;
  const h = 512;
  const rng = createRng(seed);

  const cM = makeCanvas(w, h);
  const cB = makeCanvas(w, h);
  const cR = makeCanvas(w, h);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');
  const gR = cR.getContext('2d');

  // Matching titanium armor base so nameplate integrates seamlessly onto hull flanks
  gM.fillStyle = '#a4adb8';
  gM.fillRect(0, 0, w, h);
  gB.fillStyle = '#808080';
  gB.fillRect(0, 0, w, h);
  gR.fillStyle = '#929292';
  gR.fillRect(0, 0, w, h);

  // Subtle vertical & horizontal armor sub-panels behind painted livery
  const cols = 12;
  const cw = w / cols;
  for (let i = 0; i < cols; i++) {
    const shade = 148 + Math.floor((rng() - 0.5) * 32);
    gM.fillStyle = `rgb(${shade},${shade + 6},${shade + 14})`;
    gM.fillRect(i * cw + 2, 2, cw - 4, h * 0.52 - 4);
    const shade2 = 136 + Math.floor((rng() - 0.5) * 32);
    gM.fillStyle = `rgb(${shade2},${shade2 + 6},${shade2 + 13})`;
    gM.fillRect(i * cw + 2, h * 0.52 + 2, cw - 4, h * 0.48 - 4);

    gM.strokeStyle = 'rgba(22,26,32,0.85)';
    gM.lineWidth = 4;
    gM.strokeRect(i * cw + 1, 1, cw - 2, h * 0.52 - 2);
    gM.strokeRect(i * cw + 1, h * 0.52 + 1, cw - 2, h * 0.48 - 2);
    gB.strokeStyle = '#181818';
    gB.lineWidth = 4;
    gB.strokeRect(i * cw + 1, 1, cw - 2, h * 0.52 - 2);
    gB.strokeRect(i * cw + 1, h * 0.52 + 1, cw - 2, h * 0.48 - 2);
  }

  // Dark charcoal livery band across upper-mid hull
  gM.fillStyle = '#202630';
  gM.fillRect(0, 56, w, 34);
  gM.fillStyle = '#d95322'; // Aerospace international orange stripe
  gM.fillRect(0, 96, w, 46);
  gM.fillStyle = '#f0ebe0'; // Off-white pinstripe
  gM.fillRect(0, 148, w, 12);

  // Diagonal chevron slash at bow-side end
  const drawChevron = (xBase, col) => {
    gM.fillStyle = col;
    gM.beginPath();
    gM.moveTo(xBase, 0);
    gM.lineTo(xBase + 84, 0);
    gM.lineTo(xBase - 36, h);
    gM.lineTo(xBase - 120, h);
    gM.closePath();
    gM.fill();
  };
  if (mirrorText) {
    drawChevron(165, '#d95322');
    drawChevron(260, '#202630');
  } else {
    drawChevron(w - 90, '#d95322');
    drawChevron(w - 185, '#202630');
  }

  // Paint typography — razor-sharp, industrial, unmistakable at 1080x1350!
  gM.save();
  gM.fillStyle = '#151a22';
  gM.font = '800 184px "Arial Black", Impact, "Helvetica Neue", sans-serif';
  gM.textBaseline = 'middle';
  gM.textAlign = 'center';
  // Slight subtle painted relief on roughness
  gR.fillStyle = '#6c6c6c';
  gR.font = '800 184px "Arial Black", Impact, "Helvetica Neue", sans-serif';
  gR.textBaseline = 'middle';
  gR.textAlign = 'center';

  const textX = mirrorText ? w * 0.56 : w * 0.44;
  gM.fillText('FIRST LIGHT', textX, 290);
  gR.fillText('FIRST LIGHT', textX, 290);

  // Secondary crisp registry block
  gM.fillStyle = '#d95322';
  gM.fillRect(textX - 590, 396, 180, 48);
  gM.fillStyle = '#f5f2eb';
  gM.font = 'bold 34px monospace';
  gM.textAlign = 'center';
  gM.fillText('ESV-01', textX - 500, 421);

  gM.fillStyle = '#202630';
  gM.textAlign = 'left';
  gM.font = 'bold 30px monospace';
  gM.fillText('HELIOS-CLASS DEEP SPACE ARK   //   SECTION 02-FWD   //   MASS 1.48M T', textX - 385, 421);

  // Tiny authentic stenciled caution markers
  gM.fillStyle = 'rgba(245,242,235,0.88)';
  gM.font = 'bold 20px monospace';
  gM.textAlign = 'left';
  gM.fillText('CAUTION: HIGH-ENERGY RCS ARRAY  |  NO TETHER ZONE  |  FRAME 108-152', 76, 74);

  // Slight weathered panel seam re-imprint over painted text so it looks genuinely painted across armor plates!
  gM.strokeStyle = 'rgba(18,22,28,0.68)';
  gM.lineWidth = 4;
  for (let i = 1; i < cols; i++) {
    gM.beginPath();
    gM.moveTo(i * cw, 0);
    gM.lineTo(i * cw, h);
    gM.stroke();
  }
  gM.beginPath();
  gM.moveTo(0, h * 0.52);
  gM.lineTo(w, h * 0.52);
  gM.stroke();

  // Micro-chips and edge wear speckles on painted stripes
  for (let s = 0; s < 360; s++) {
    const sx = rng() * w;
    const sy = 50 + rng() * 390;
    gM.fillStyle = rng() < 0.6 ? 'rgba(165,172,182,0.42)' : 'rgba(28,32,38,0.35)';
    gM.fillRect(sx, sy, 2 + rng() * 7, 1 + rng() * 3);
  }
  gM.restore();

  // Rivet rows across upper & lower flanges
  gM.fillStyle = 'rgba(24,28,36,0.72)';
  gB.fillStyle = '#e0e0e0';
  for (let x = 18; x < w; x += 24) {
    for (const ry of [12, 46, h * 0.52 - 10, h * 0.52 + 10, h - 14]) {
      gM.fillRect(x, ry, 3, 3);
      gB.fillRect(x, ry, 3, 3);
    }
  }

  return {
    map: finalizeTexture(cM, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    bumpMap: finalizeTexture(cB, { wrap: THREE.ClampToEdgeWrapping }),
    roughnessMap: finalizeTexture(cR, { wrap: THREE.ClampToEdgeWrapping }),
  };
}

// 5. Bow Registry & Chevrons ("FL-01") — 1024x512
export function createBowDecalTextures(seed = 454) {
  const w = 1024, h = 512;
  const rng = createRng(seed);
  const cM = makeCanvas(w, h);
  const cB = makeCanvas(w, h);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');

  gM.fillStyle = '#aeb6c0';
  gM.fillRect(0, 0, w, h);
  gB.fillStyle = '#808080';
  gB.fillRect(0, 0, w, h);

  // Orange bow chevron band
  gM.fillStyle = '#d95322';
  gM.fillRect(0, 60, w, 120);
  gM.fillStyle = '#202630';
  gM.fillRect(0, 195, w, 40);
  gM.fillStyle = '#f2eee6';
  gM.fillRect(0, 245, w, 16);

  // Big bold FL-01 hull code
  gM.fillStyle = '#191f28';
  gM.font = '900 185px "Arial Black", Impact, sans-serif';
  gM.textAlign = 'center';
  gM.textBaseline = 'middle';
  gM.fillText('FL-01', w * 0.5, 368);

  // Micro panel seams
  gM.strokeStyle = 'rgba(20,24,30,0.75)';
  gM.lineWidth = 4;
  gB.strokeStyle = '#181818';
  gB.lineWidth = 4;
  for (let x = 0; x <= w; x += 256) {
    gM.beginPath(); gM.moveTo(x, 0); gM.lineTo(x, h); gM.stroke();
    gB.beginPath(); gB.moveTo(x, 0); gB.lineTo(x, h); gB.stroke();
  }
  for (let s = 0; s < 140; s++) {
    gM.fillStyle = 'rgba(170,178,188,0.4)';
    gM.fillRect(rng() * w, 55 + rng() * 380, 3 + rng() * 8, 2);
  }
  return {
    map: finalizeTexture(cM, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    bumpMap: finalizeTexture(cB, { wrap: THREE.ClampToEdgeWrapping }),
  };
}

// 6. Hero Macro Weld Seam Plate Texture (2048x1024 — razor sharp at 1-4 m camera distance!)
export function createWeldPlateTextures(seed = 505) {
  const w = 2048, h = 1024;
  const rng = createRng(seed);
  const cM = makeCanvas(w, h);
  const cB = makeCanvas(w, h);
  const cR = makeCanvas(w, h);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');
  const gR = cR.getContext('2d');

  // Fine brushed raw titanium-6Al-4V aerospace plate
  gM.fillStyle = '#b4bcc6';
  gM.fillRect(0, 0, w, h);
  gB.fillStyle = '#848484';
  gB.fillRect(0, 0, w, h);
  gR.fillStyle = '#787878';
  gR.fillRect(0, 0, w, h);

  // Anisotropic brushed metal lines running along seam axis (X)
  for (let i = 0; i < 2400; i++) {
    const sy = rng() * h;
    const sx = rng() * w;
    const len = 40 + rng() * 340;
    const bright = rng() < 0.5;
    gM.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(20,25,32,0.07)';
    gM.fillRect(sx, sy, len, 1 + rng() * 1.5);
    gR.fillStyle = bright ? 'rgba(190,190,190,0.08)' : 'rgba(60,60,60,0.08)';
    gR.fillRect(sx, sy, len, 2);
  }

  // Heat-affected temper zone gradient along the seam edge (bottom y -> h)
  const temper = gM.createLinearGradient(0, h - 180, 0, h);
  temper.addColorStop(0.0, 'rgba(180,188,198,0)');
  temper.addColorStop(0.32, 'rgba(198,162,92,0.28)');  // straw-gold heat tint
  temper.addColorStop(0.58, 'rgba(128,88,142,0.40)');  // violet temper band
  temper.addColorStop(0.80, 'rgba(46,72,126,0.52)');   // cobalt steel blue
  temper.addColorStop(1.0, 'rgba(26,28,34,0.82)');     // scorched edge
  gM.fillStyle = temper;
  gM.fillRect(0, h - 180, w, 180);

  // Machinist scribe grid & sub-panel bevel lines
  gM.strokeStyle = 'rgba(22,26,34,0.7)';
  gM.lineWidth = 4;
  gB.strokeStyle = '#202020';
  gB.lineWidth = 4;
  for (let x = 256; x < w; x += 512) {
    gM.beginPath(); gM.moveTo(x, 0); gM.lineTo(x, h); gM.stroke();
    gB.beginPath(); gB.moveTo(x, 0); gB.lineTo(x, h); gB.stroke();
  }
  gM.beginPath(); gM.moveTo(0, 340); gM.lineTo(w, 340); gM.stroke();
  gB.beginPath(); gB.moveTo(0, 340); gB.lineTo(w, 340); gB.stroke();

  // Crisp micro-stencil right inside the macro close-up zone (v ~ 0.16..0.28, ~1.5 m from weld!)
  gM.fillStyle = 'rgba(20,25,34,0.88)';
  gM.font = 'bold 28px monospace';
  gM.fillText('FL-01  //  SEAM 14-W  ·  TI-6AL-4V  ·  TORQUE 420 kN', 96, h - 252);
  gM.fillStyle = 'rgba(217,86,36,0.92)';
  gM.fillRect(96, h - 294, 168, 22);
  gM.fillStyle = '#f4f0e6';
  gM.font = 'bold 16px monospace';
  gM.fillText('FIRST LIGHT', 112, h - 277);

  // Ruler tick marks along the weld flange (no text digits to stay valid from every camera angle!)
  gM.fillStyle = 'rgba(20,25,34,0.78)';
  for (let x = 32; x < w - 32; x += 16) {
    const major = (x % 128 === 0);
    gM.fillRect(x, h - 224, major ? 4 : 2, major ? 44 : 22);
    if (x % 64 === 0 && !major) {
      gM.fillRect(x, h - 210, 2, 30);
    }
  }

  // Painted orange/charcoal aerospace alignment band & micro-stencils
  gM.fillStyle = '#d95322';
  gM.fillRect(0, 120, w, 64);
  gM.fillStyle = '#1c222b';
  gM.fillRect(0, 198, w, 24);
  gM.fillStyle = '#f4f0e6';
  gM.font = 'bold 44px monospace';
  gM.fillText('FIRST LIGHT // ESV-01   ·   PANEL B-07   ·   TI-6AL-4V', 86, 166);

  gM.fillStyle = '#1b2028';
  gM.font = 'bold 34px monospace';
  gM.fillText('SEAM 14-W  |  WELD TORQUE 420 kN  |  MAG-LOCK VERIFIED', 92, 415);
  gM.fillStyle = '#b9411b';
  gM.font = 'bold 28px monospace';
  gM.fillText('▲  ARC WELD ZONE  —  PRESSURE BOUNDARY  —  CLEAR 2.5 M  ▲', 92, 745);

  // Alignment crosshairs
  const drawCross = (cx, cy) => {
    gM.strokeStyle = 'rgba(20,24,30,0.85)';
    gM.lineWidth = 4;
    gM.beginPath(); gM.arc(cx, cy, 26, 0, Math.PI * 2); gM.stroke();
    gM.beginPath(); gM.moveTo(cx - 42, cy); gM.lineTo(cx + 42, cy); gM.stroke();
    gM.beginPath(); gM.moveTo(cx, cy - 42); gM.lineTo(cx, cy + 42); gM.stroke();
  };
  drawCross(512, 560);
  drawCross(1024, 560);
  drawCross(1536, 560);

  // Subtle recessed washer counterbore rings aligned cleanly with physical 3D hex bolts
  // (no fake off-grid painted dots!)
  for (let x = 36; x < w - 20; x += 96) {
    for (const fy of [100, 310, 620, h - 110]) {
      gM.strokeStyle = 'rgba(28,34,44,0.34)';
      gM.lineWidth = 2;
      gM.beginPath(); gM.arc(x, fy, 11, 0, Math.PI * 2); gM.stroke();
    }
  }

  return {
    map: finalizeTexture(cM, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    bumpMap: finalizeTexture(cB, { wrap: THREE.ClampToEdgeWrapping }),
    roughnessMap: finalizeTexture(cR, { wrap: THREE.ClampToEdgeWrapping }),
  };
}

// 7. Window / Interior Deck Light Atlas (1024x512) — used for lit slits & hab strips
export function createWindowAtlasTexture(seed = 606) {
  const w = 1024, h = 512;
  const rng = createRng(seed);
  const cE = makeCanvas(w, h);
  const gE = cE.getContext('2d');
  gE.fillStyle = '#000000';
  gE.fillRect(0, 0, w, h);

  const deckRows = 12;
  const rowH = h / deckRows;
  for (let r = 0; r < deckRows; r++) {
    const y = r * rowH + rowH * 0.34;
    const wh = rowH * 0.30;
    for (let x = 8; x < w - 12; x += 18) {
      if (rng() < 0.24) continue; // unlit dark rooms add realism
      const warm = rng() < 0.72;
      const lum = 0.52 + rng() * 0.48;
      if (warm) {
        gE.fillStyle = `rgb(${Math.round(255 * lum)},${Math.round(196 * lum)},${Math.round(118 * lum)})`;
      } else {
        gE.fillStyle = `rgb(${Math.round(145 * lum)},${Math.round(215 * lum)},${Math.round(255 * lum)})`;
      }
      const ww = rng() < 0.25 ? 24 : 11;
      gE.fillRect(x, y, ww, wh);
      if (ww > 18) x += 12;
    }
  }
  return finalizeTexture(cE, { srgb: true });
}

// 8. Regenerative Engine Nozzle Metal (1024x512) — dense axial tubes & heat-blued gradient
export function createNozzleTextures(seed = 707) {
  const w = 1024, h = 512;
  const rng = createRng(seed);
  const cM = makeCanvas(w, h);
  const cB = makeCanvas(w, h);
  const cR = makeCanvas(w, h);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');
  const gR = cR.getContext('2d');

  // V gradient: throat (y=0) scorched obsidian -> mid iridescent bronze/indigo -> exit bell steel
  const gr = gM.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0.0, '#1e1d20');
  gr.addColorStop(0.28, '#3b3248');
  gr.addColorStop(0.54, '#5a4d42');
  gr.addColorStop(0.78, '#4a5058');
  gr.addColorStop(1.0, '#2a2e34');
  gM.fillStyle = gr;
  gM.fillRect(0, 0, w, h);

  gB.fillStyle = '#808080';
  gB.fillRect(0, 0, w, h);
  gR.fillStyle = '#707070';
  gR.fillRect(0, 0, w, h);

  // Fine regenerative cooling channels running radially down the bell (X repeating around circumference)
  for (let x = 0; x < w; x += 6) {
    gM.fillStyle = 'rgba(220,210,195,0.12)';
    gM.fillRect(x, 0, 2, h);
    gM.fillStyle = 'rgba(0,0,0,0.28)';
    gM.fillRect(x + 3, 0, 2, h);
    gB.fillStyle = '#d4d4d4';
    gB.fillRect(x, 0, 2, h);
    gB.fillStyle = '#282828';
    gB.fillRect(x + 3, 0, 2, h);
    gR.fillStyle = '#505050';
    gR.fillRect(x, 0, 2, h);
    gR.fillStyle = '#b4b4b4';
    gR.fillRect(x + 3, 0, 2, h);
  }

  // Circumferential hoop stiffener seams
  for (let y = 40; y < h; y += 64) {
    gM.fillStyle = 'rgba(20,22,26,0.75)';
    gM.fillRect(0, y, w, 6);
    gM.fillStyle = 'rgba(190,175,160,0.18)';
    gM.fillRect(0, y + 6, w, 3);
    gB.fillStyle = '#f2f2f2';
    gB.fillRect(0, y + 2, w, 4);
  }
  // Subtle soot streaks
  for (let s = 0; s < 160; s++) {
    gM.fillStyle = 'rgba(12,12,14,0.22)';
    gM.fillRect(rng() * w, h * 0.45 + rng() * h * 0.5, 4 + rng() * 14, 30 + rng() * 120);
  }

  return {
    map: finalizeTexture(cM, { srgb: true }),
    bumpMap: finalizeTexture(cB),
    roughnessMap: finalizeTexture(cR),
  };
}

// 9. Radiator Wing Panel Texture (512x512) — dark graphite fins with subtle thermal veins
export function createRadiatorTextures(seed = 808) {
  const size = 512;
  const cM = makeCanvas(size, size);
  const cB = makeCanvas(size, size);
  const cE = makeCanvas(size, size);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');
  const gE = cE.getContext('2d');

  gM.fillStyle = '#1b1f26';
  gM.fillRect(0, 0, size, size);
  gB.fillStyle = '#404040';
  gB.fillRect(0, 0, size, size);
  gE.fillStyle = '#000000';
  gE.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    gM.fillStyle = '#2d333e';
    gM.fillRect(0, y + 2, size, 10);
    gB.fillStyle = '#c8c8c8';
    gB.fillRect(0, y + 2, size, 10);
    gE.fillStyle = '#ff6a1c';
    gE.fillRect(10, y + 6, size - 20, 2.5);
  }
  // Structural vertical spine divider bars
  for (let x = 0; x < size; x += 128) {
    gM.fillStyle = '#5a6270';
    gM.fillRect(x, 0, 12, size);
    gB.fillStyle = '#f0f0f0';
    gB.fillRect(x, 0, 12, size);
    gE.fillStyle = '#000000';
    gE.fillRect(x, 0, 12, size);
  }
  void seed;

  return {
    map: finalizeTexture(cM, { srgb: true }),
    bumpMap: finalizeTexture(cB),
    emissiveMap: finalizeTexture(cE, { srgb: true }),
  };
}
