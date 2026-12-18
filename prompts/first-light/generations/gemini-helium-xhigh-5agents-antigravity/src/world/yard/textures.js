import * as THREE from 'three';
import { createRng } from './rng.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, { repeatX = 1, repeatY = 1, srgb = false, aniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Heavy orbital structural panel PBR set: riveted gunmetal/ceramic plates,
 * subtle panel seams, oil/thermal weathering streaks, corner bolts, wear edges.
 */
function buildHullPanelSet(seed, baseRgb, accentRgb, repeatX = 2, repeatY = 2) {
  const size = 512;
  const rng = createRng(seed);
  const cMap = makeCanvas(size, size);
  const cRough = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);

  const gM = cMap.getContext('2d');
  const gR = cRough.getContext('2d');
  const gB = cBump.getContext('2d');

  // Base fill
  gM.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  gM.fillRect(0, 0, size, size);
  gR.fillStyle = 'rgb(138,138,138)';
  gR.fillRect(0, 0, size, size);
  gB.fillStyle = 'rgb(128,128,128)';
  gB.fillRect(0, 0, size, size);

  // Subtle multi-panel grid
  const cols = 4;
  const rows = 4;
  const pw = size / cols;
  const ph = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * pw;
      const y = r * ph;
      const tone = (rng() - 0.5) * 26;
      const rr = Math.max(0, Math.min(255, Math.round(baseRgb[0] + tone)));
      const gg = Math.max(0, Math.min(255, Math.round(baseRgb[1] + tone)));
      const bb = Math.max(0, Math.min(255, Math.round(baseRgb[2] + tone * 1.05)));
      gM.fillStyle = `rgb(${rr},${gg},${bb})`;
      gM.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      const roughV = Math.round(112 + rng() * 68);
      gR.fillStyle = `rgb(${roughV},${roughV},${roughV})`;
      gR.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      // Raised bevel feel in bump
      const bV = Math.round(122 + rng() * 34);
      gB.fillStyle = `rgb(${bV},${bV},${bV})`;
      gB.fillRect(x + 3, y + 3, pw - 6, ph - 6);

      // Occasional inset access hatch
      if (rng() < 0.35) {
        const hx = x + 16 + rng() * (pw * 0.25);
        const hy = y + 18 + rng() * (ph * 0.25);
        const hw = pw * (0.28 + rng() * 0.22);
        const hh = ph * (0.26 + rng() * 0.2);
        gM.strokeStyle = 'rgba(12,15,20,0.65)';
        gM.lineWidth = 2;
        gM.strokeRect(hx, hy, hw, hh);
        gB.strokeStyle = 'rgb(40,40,40)';
        gB.lineWidth = 3;
        gB.strokeRect(hx, hy, hw, hh);
      }

      // Occasional accent stripe / thermal patch
      if (accentRgb && rng() < 0.24) {
        gM.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},0.78)`;
        if (rng() < 0.5) gM.fillRect(x + 6, y + 8, pw - 12, 10);
        else gM.fillRect(x + 8, y + 6, 8, ph - 12);
      }

      // Seam grooves
      gM.strokeStyle = 'rgba(8,10,14,0.75)';
      gM.lineWidth = 3;
      gM.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
      gM.strokeStyle = 'rgba(215,225,235,0.16)';
      gM.lineWidth = 1;
      gM.strokeRect(x + 3.5, y + 3.5, pw - 7, ph - 7);

      gB.strokeStyle = 'rgb(28,28,28)';
      gB.lineWidth = 4;
      gB.strokeRect(x, y, pw, ph);

      // Corner rivets
      const riv = [
        [x + 8, y + 8], [x + pw - 8, y + 8],
        [x + 8, y + ph - 8], [x + pw - 8, y + ph - 8],
        [x + pw * 0.5, y + 8], [x + pw * 0.5, y + ph - 8],
        [x + 8, y + ph * 0.5], [x + pw - 8, y + ph * 0.5],
      ];
      for (const [rx, ry] of riv) {
        gM.fillStyle = 'rgba(18,22,28,0.6)';
        gM.beginPath();
        gM.arc(rx, ry, 2.0, 0, Math.PI * 2);
        gM.fill();
        gM.fillStyle = 'rgba(220,230,240,0.22)';
        gM.beginPath();
        gM.arc(rx - 0.6, ry - 0.6, 1.0, 0, Math.PI * 2);
        gM.fill();

        gB.fillStyle = 'rgb(235,235,235)';
        gB.beginPath();
        gB.arc(rx, ry, 2.1, 0, Math.PI * 2);
        gB.fill();
      }
    }
  }

  // Fine brushed scratches + micro grime streaks
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 8 + rng() * 55;
    const horiz = rng() < 0.7;
    const alpha = 0.03 + rng() * 0.07;
    const dark = rng() < 0.62;
    gM.strokeStyle = dark ? `rgba(10,12,15,${alpha})` : `rgba(225,235,245,${alpha})`;
    gM.lineWidth = rng() < 0.25 ? 2 : 1;
    gM.beginPath();
    gM.moveTo(x, y);
    gM.lineTo(x + (horiz ? len : (rng() - 0.5) * 4), y + (horiz ? (rng() - 0.5) * 3 : len));
    gM.stroke();
    gR.strokeStyle = dark ? `rgba(220,220,220,${alpha * 2.2})` : `rgba(65,65,65,${alpha * 2})`;
    gR.beginPath();
    gR.moveTo(x, y);
    gR.lineTo(x + (horiz ? len : 0), y + (horiz ? 0 : len));
    gR.stroke();
  }

  return {
    map: finalizeTex(cMap, { repeatX, repeatY, srgb: true }),
    roughnessMap: finalizeTex(cRough, { repeatX, repeatY, srgb: false }),
    bumpMap: finalizeTex(cBump, { repeatX, repeatY, srgb: false }),
  };
}

/**
 * Yellow / gunmetal industrial hazard chevron strip texture.
 */
function buildHazardTexture(seed) {
  const c = makeCanvas(512, 128);
  const g = c.getContext('2d');
  const rng = createRng(seed);
  g.fillStyle = '#c88d1e';
  g.fillRect(0, 0, 512, 128);

  g.fillStyle = '#1f2329';
  const step = 64;
  for (let x = -128; x < 640; x += step) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 32, 0);
    g.lineTo(x + 32 - 64, 128);
    g.lineTo(x - 64, 128);
    g.closePath();
    g.fill();
  }
  // Borders
  g.fillStyle = '#252a32';
  g.fillRect(0, 0, 512, 14);
  g.fillRect(0, 114, 512, 14);
  // Wear speckles
  for (let i = 0; i < 650; i++) {
    g.fillStyle = rng() < 0.6 ? 'rgba(30,32,36,0.28)' : 'rgba(220,210,190,0.16)';
    g.fillRect(rng() * 512, rng() * 128, 2 + rng() * 5, 1 + rng() * 3);
  }
  return finalizeTex(c, { repeatX: 2, repeatY: 1, srgb: true });
}

/**
 * Industrial brushed truss metal with riveted gusset bands.
 */
function buildTrussMetalSet(seed) {
  const cM = makeCanvas(256, 256);
  const cR = makeCanvas(256, 256);
  const gM = cM.getContext('2d');
  const gR = cR.getContext('2d');
  const rng = createRng(seed);

  gM.fillStyle = '#5c6672';
  gM.fillRect(0, 0, 256, 256);
  gR.fillStyle = 'rgb(112,112,112)';
  gR.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const y = rng() * 256;
    const v = 74 + Math.round(rng() * 48);
    gM.fillStyle = `rgba(${v},${v + 4},${v + 10},0.22)`;
    gM.fillRect(0, y, 256, 1 + rng() * 2);
    const rv = 80 + Math.round(rng() * 90);
    gR.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    gR.fillRect(0, y, 256, 1 + rng() * 2);
  }
  // Welded collar bands
  for (const by of [64, 192]) {
    gM.fillStyle = 'rgba(24,28,34,0.45)';
    gM.fillRect(0, by - 5, 256, 10);
    gM.fillStyle = 'rgba(200,210,220,0.18)';
    gM.fillRect(0, by - 7, 256, 2);
  }
  return {
    map: finalizeTex(cM, { repeatX: 1, repeatY: 4, srgb: true }),
    roughnessMap: finalizeTex(cR, { repeatX: 1, repeatY: 4, srgb: false }),
  };
}

/**
 * Gold Kapton MLI crinkled foil texture for cryo tanks & hero welding drone belly.
 */
function buildGoldFoilSet(seed) {
  const size = 256;
  const cM = makeCanvas(size, size);
  const cB = makeCanvas(size, size);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');
  const rng = createRng(seed);

  gM.fillStyle = '#c4922c';
  gM.fillRect(0, 0, size, size);
  gB.fillStyle = 'rgb(128,128,128)';
  gB.fillRect(0, 0, size, size);

  for (let i = 0; i < 360; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 8 + rng() * 22;
    const sides = 3 + Math.floor(rng() * 3);
    const bright = rng();
    const r = Math.round(165 + bright * 80);
    const g = Math.round(115 + bright * 70);
    const b = Math.round(25 + bright * 35);
    gM.fillStyle = `rgba(${r},${g},${b},0.34)`;
    const bv = Math.round(50 + bright * 180);
    gB.fillStyle = `rgba(${bv},${bv},${bv},0.42)`;

    gM.beginPath();
    gB.beginPath();
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2 + rng() * 0.6;
      const rr = rad * (0.55 + rng() * 0.65);
      const px = cx + Math.cos(ang) * rr;
      const py = cy + Math.sin(ang) * rr;
      if (s === 0) { gM.moveTo(px, py); gB.moveTo(px, py); }
      else { gM.lineTo(px, py); gB.lineTo(px, py); }
    }
    gM.closePath(); gM.fill();
    gB.closePath(); gB.fill();
  }
  return {
    map: finalizeTex(cM, { repeatX: 2, repeatY: 2, srgb: true }),
    bumpMap: finalizeTex(cB, { repeatX: 2, repeatY: 2, srgb: false }),
  };
}

/**
 * Thermal radiator panel texture: fine micro-channel louver lines & copper manifolds.
 */
function buildRadiatorSet() {
  const cM = makeCanvas(256, 512);
  const cB = makeCanvas(256, 512);
  const gM = cM.getContext('2d');
  const gB = cB.getContext('2d');

  gM.fillStyle = '#151f2e';
  gM.fillRect(0, 0, 256, 512);
  gB.fillStyle = 'rgb(90,90,90)';
  gB.fillRect(0, 0, 256, 512);

  for (let y = 0; y < 512; y += 6) {
    gM.fillStyle = y % 12 === 0 ? '#1d2d44' : '#0f1622';
    gM.fillRect(0, y, 256, 4);
    gB.fillStyle = y % 12 === 0 ? 'rgb(190,190,190)' : 'rgb(55,55,55)';
    gB.fillRect(0, y, 256, 4);
  }
  // Vertical heat pipes
  for (const x of [16, 68, 128, 188, 240]) {
    gM.fillStyle = '#4a5565';
    gM.fillRect(x - 3, 0, 6, 512);
    gM.fillStyle = '#925a34';
    gM.fillRect(x - 1, 0, 2, 512);
    gB.fillStyle = 'rgb(245,245,245)';
    gB.fillRect(x - 3, 0, 6, 512);
  }
  // Outer frame
  gM.strokeStyle = '#6d7886';
  gM.lineWidth = 10;
  gM.strokeRect(0, 0, 256, 512);
  return {
    map: finalizeTex(cM, { repeatX: 1, repeatY: 1, srgb: true }),
    bumpMap: finalizeTex(cB, { repeatX: 1, repeatY: 1, srgb: false }),
  };
}

/**
 * Photovoltaic solar array cell matrix.
 */
function buildSolarTexture() {
  const c = makeCanvas(256, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#0e1930';
  g.fillRect(0, 0, 256, 512);

  for (let y = 0; y < 512; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      g.fillStyle = ((x / 64 + y / 32) % 2 === 0) ? '#152748' : '#11203b';
      g.fillRect(x + 2, y + 2, 60, 28);
      g.strokeStyle = 'rgba(130,175,230,0.32)';
      g.lineWidth = 1;
      for (let gx = x + 12; gx < x + 60; gx += 12) {
        g.beginPath();
        g.moveTo(gx, y + 2);
        g.lineTo(gx, y + 30);
        g.stroke();
      }
    }
  }
  // Busbar dividers
  g.fillStyle = '#738196';
  g.fillRect(0, 252, 256, 8);
  g.fillRect(126, 0, 4, 512);
  return finalizeTex(c, { repeatX: 2, repeatY: 4, srgb: true });
}

/**
 * Observation cupola window deck strip (both albedo and emissive).
 */
function buildWindowStripSet(seed) {
  const cM = makeCanvas(512, 128);
  const cE = makeCanvas(512, 128);
  const gM = cM.getContext('2d');
  const gE = cE.getContext('2d');
  const rng = createRng(seed);

  gM.fillStyle = '#232a33';
  gM.fillRect(0, 0, 512, 128);
  gE.fillStyle = '#000000';
  gE.fillRect(0, 0, 512, 128);

  const cols = 16;
  const rows = 3;
  const cw = 512 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rng() < 0.72;
      const warm = rng() < 0.65;
      const x = c * cw + 4;
      const y = r * ch + 7;
      const w = cw - 8;
      const h = ch - 14;
      if (lit) {
        const lum = 0.45 + rng() * 0.55;
        const col = warm
          ? `rgb(${Math.round(255 * lum)},${Math.round(205 * lum)},${Math.round(130 * lum)})`
          : `rgb(${Math.round(150 * lum)},${Math.round(215 * lum)},${Math.round(255 * lum)})`;
        gM.fillStyle = col;
        gM.fillRect(x, y, w, h);
        gE.fillStyle = col;
        gE.fillRect(x, y, w, h);
      } else {
        gM.fillStyle = '#121922';
        gM.fillRect(x, y, w, h);
      }
      // Subtle mullion
      gM.fillStyle = '#1b2028';
      gM.fillRect(x + w * 0.5 - 0.8, y, 1.6, h);
      gE.fillStyle = '#000000';
      gE.fillRect(x + w * 0.5 - 0.8, y, 1.6, h);
    }
  }
  return {
    map: finalizeTex(cM, { repeatX: 1, repeatY: 1, srgb: true }),
    emissiveMap: finalizeTex(cE, { repeatX: 1, repeatY: 1, srgb: true }),
  };
}

/**
 * Stenciled industrial signage panel (e.g. "BAY 01", "SLIPWAY A-04", "WD-07").
 */
export function makeSignTexture(topText, subText = '', { bg = '#272f39', fg = '#d6d4cc', stripe = '#cf9124', width = 512, height = 192 } = {}) {
  const c = makeCanvas(width, height);
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, width, height);

  // Subtle grime border
  g.strokeStyle = 'rgba(220,225,232,0.18)';
  g.lineWidth = 6;
  g.strokeRect(8, 8, width - 16, height - 16);

  // Hazard stripe bar along left & bottom
  g.fillStyle = stripe;
  g.fillRect(14, 14, 18, height - 28);
  g.fillRect(14, height - 24, width - 28, 10);

  g.fillStyle = fg;
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(height * 0.42)}px "Consolas", "Arial Narrow", "Segoe UI", sans-serif`;
  g.fillText(topText, 50, subText ? height * 0.39 : height * 0.48);

  if (subText) {
    g.fillStyle = stripe;
    g.font = `600 ${Math.round(height * 0.17)}px "Consolas", monospace`;
    g.fillText(subText, 52, height * 0.72);
  }
  return finalizeTex(c, { repeatX: 1, repeatY: 1, srgb: true });
}

/**
 * Perforated metal grating alpha map for catwalk decks.
 */
function buildGratingTexture() {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  for (let i = 0; i <= 128; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
  }
  g.lineWidth = 2;
  for (let i = -128; i < 256; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
  }
  return finalizeTex(c, { repeatX: 16, repeatY: 2, srgb: false });
}

/**
 * High-resolution micro-panel armor texture dedicated to the hero welding drone WD-07
 * (macro 0-5 s shot): fine hairline titanium seams, hex fasteners, subtle soot scuffs,
 * safety orange accents, and crisp painted micro-stencils.
 */
function buildDroneArmorSet(seed) {
  const size = 1024;
  const rng = createRng(seed);
  const cM = makeCanvas(size, size);
  const cR = makeCanvas(size, size);
  const cB = makeCanvas(size, size);
  const gM = cM.getContext('2d');
  const gR = cR.getContext('2d');
  const gB = cB.getContext('2d');

  // Industrial orbital-safety amber-yellow base
  gM.fillStyle = '#c89026';
  gM.fillRect(0, 0, size, size);
  gR.fillStyle = 'rgb(118,118,118)';
  gR.fillRect(0, 0, size, size);
  gB.fillStyle = 'rgb(128,128,128)';
  gB.fillRect(0, 0, size, size);

  // Subtle multi-panel variation across 8x8 fine panels
  const n = 8;
  const pw = size / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const x = c * pw;
      const y = r * pw;
      const tone = (rng() - 0.5) * 20;
      const rr = Math.round(200 + tone);
      const gg = Math.round(144 + tone * 0.8);
      const bb = Math.round(38 + tone * 0.4);
      gM.fillStyle = `rgb(${rr},${gg},${bb})`;
      gM.fillRect(x + 2, y + 2, pw - 4, pw - 4);

      const rv = Math.round(102 + rng() * 58);
      gR.fillStyle = `rgb(${rv},${rv},${rv})`;
      gR.fillRect(x + 2, y + 2, pw - 4, pw - 4);

      // Fine hairline panel seam
      gM.strokeStyle = 'rgba(26,24,20,0.48)';
      gM.lineWidth = 2;
      gM.strokeRect(x + 1, y + 1, pw - 2, pw - 2);
      gM.strokeStyle = 'rgba(255,235,190,0.22)';
      gM.lineWidth = 1;
      gM.strokeRect(x + 3, y + 3, pw - 6, pw - 6);

      gB.strokeStyle = 'rgb(52,52,52)';
      gB.lineWidth = 3;
      gB.strokeRect(x + 1, y + 1, pw - 2, pw - 2);

      // Micro hex fasteners in corners
      for (const [fx, fy] of [[x + 9, y + 9], [x + pw - 9, y + 9], [x + 9, y + pw - 9], [x + pw - 9, y + pw - 9]]) {
        gM.fillStyle = 'rgba(28,30,34,0.65)';
        gM.beginPath(); gM.arc(fx, fy, 2.5, 0, Math.PI * 2); gM.fill();
        gB.fillStyle = 'rgb(225,225,225)';
        gB.beginPath(); gB.arc(fx, fy, 2.5, 0, Math.PI * 2); gB.fill();
      }
      // Subtle micro-wear & heat-scorch patina near seams
      if (rng() < 0.35) {
        gM.fillStyle = 'rgba(42,36,28,0.14)';
        gM.fillRect(x + 6, y + 6, pw * (0.2 + rng() * 0.4), 6 + rng() * 14);
      }
    }
  }
  // Fine brushed scratches
  for (let i = 0; i < 900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 10 + rng() * 44;
    const ang = rng() * Math.PI * 2;
    gM.strokeStyle = rng() < 0.55 ? 'rgba(42,32,18,0.10)' : 'rgba(255,244,210,0.14)';
    gM.lineWidth = 1;
    gM.beginPath();
    gM.moveTo(x, y);
    gM.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    gM.stroke();
  }
  return {
    map: finalizeTex(cM, { repeatX: 0.45, repeatY: 0.45, srgb: true }),
    roughnessMap: finalizeTex(cR, { repeatX: 0.45, repeatY: 0.45, srgb: false }),
    bumpMap: finalizeTex(cB, { repeatX: 0.45, repeatY: 0.45, srgb: false }),
  };
}

/**
 * Builds and caches all shared yard materials.
 */
export function createYardMaterials(seed = 1337) {
  const darkHull = buildHullPanelSet(seed + 11, [54, 62, 72], [190, 130, 38], 2, 2);
  const lightHull = buildHullPanelSet(seed + 23, [168, 168, 162], [65, 80, 96], 2, 2);
  const midHull = buildHullPanelSet(seed + 37, [98, 107, 118], [130, 74, 48], 2, 2);
  const droneArmor = buildDroneArmorSet(seed + 113);
  const trussMetal = buildTrussMetalSet(seed + 41);
  const hazardTex = buildHazardTexture(seed + 53);
  const goldFoil = buildGoldFoilSet(seed + 67);
  const radiatorSet = buildRadiatorSet();
  const solarTex = buildSolarTexture();
  const windowSet = buildWindowStripSet(seed + 89);
  const gratingAlpha = buildGratingTexture();

  const mats = {
    hullDark: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkHull.map,
      roughnessMap: darkHull.roughnessMap,
      bumpMap: darkHull.bumpMap,
      bumpScale: 0.35,
      metalness: 0.72,
      roughness: 0.72,
    }),
    hullMid: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: midHull.map,
      roughnessMap: midHull.roughnessMap,
      bumpMap: midHull.bumpMap,
      bumpScale: 0.3,
      metalness: 0.65,
      roughness: 0.68,
    }),
    hullCeramic: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lightHull.map,
      roughnessMap: lightHull.roughnessMap,
      bumpMap: lightHull.bumpMap,
      bumpScale: 0.22,
      metalness: 0.22,
      roughness: 0.62,
    }),
    trussSteel: new THREE.MeshStandardMaterial({
      color: 0xc2cbd4,
      map: trussMetal.map,
      roughnessMap: trussMetal.roughnessMap,
      metalness: 0.82,
      roughness: 0.56,
    }),
    trussDark: new THREE.MeshStandardMaterial({
      color: 0x5c6673,
      map: trussMetal.map,
      roughnessMap: trussMetal.roughnessMap,
      metalness: 0.84,
      roughness: 0.6,
    }),
    hazard: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hazardTex,
      metalness: 0.32,
      roughness: 0.64,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xd4dbe2,
      metalness: 0.96,
      roughness: 0.16,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xb87042,
      metalness: 0.88,
      roughness: 0.32,
    }),
    pipeWhite: new THREE.MeshStandardMaterial({
      color: 0xcac6bc,
      metalness: 0.28,
      roughness: 0.52,
    }),
    pipeOrange: new THREE.MeshStandardMaterial({
      color: 0xb86a2e,
      metalness: 0.42,
      roughness: 0.55,
    }),
    goldFoil: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: goldFoil.map,
      bumpMap: goldFoil.bumpMap,
      bumpScale: 0.45,
      metalness: 0.92,
      roughness: 0.28,
    }),
    radiator: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: radiatorSet.map,
      bumpMap: radiatorSet.bumpMap,
      bumpScale: 0.25,
      metalness: 0.72,
      roughness: 0.42,
      side: THREE.DoubleSide,
    }),
    solar: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: solarTex,
      metalness: 0.85,
      roughness: 0.22,
      side: THREE.DoubleSide,
    }),
    windows: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: windowSet.map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: windowSet.emissiveMap,
      emissiveIntensity: 1.85,
      metalness: 0.65,
      roughness: 0.18,
    }),
    grating: new THREE.MeshStandardMaterial({
      color: 0x626b75,
      alphaMap: gratingAlpha,
      alphaTest: 0.45,
      metalness: 0.78,
      roughness: 0.58,
      side: THREE.DoubleSide,
    }),
    cargoPainted: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.35,
      roughness: 0.62,
    }),
    glassDark: new THREE.MeshStandardMaterial({
      color: 0x0c1622,
      metalness: 0.92,
      roughness: 0.08,
    }),
    floodWarm: new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffdfad,
      emissiveIntensity: 2.8,
      roughness: 0.2,
    }),
    floodCool: new THREE.MeshStandardMaterial({
      color: 0xe8f6ff,
      emissive: 0x9cdfff,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    }),
    beaconRed: new THREE.MeshStandardMaterial({
      color: 0xff5a4e,
      emissive: 0xff2b1e,
      emissiveIntensity: 3.4,
      roughness: 0.25,
    }),
    beaconAmber: new THREE.MeshStandardMaterial({
      color: 0xffc660,
      emissive: 0xff9a1a,
      emissiveIntensity: 3.1,
      roughness: 0.25,
    }),
    beaconCyan: new THREE.MeshStandardMaterial({
      color: 0x9ce8ff,
      emissive: 0x35c9ff,
      emissiveIntensity: 3.2,
      roughness: 0.25,
    }),
    droneBodyYellow: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.48,
      roughness: 0.42,
      map: droneArmor.map,
      roughnessMap: droneArmor.roughnessMap,
      bumpMap: droneArmor.bumpMap,
      bumpScale: 0.025,
    }),
    droneBodySlate: new THREE.MeshStandardMaterial({
      color: 0x3a434f,
      metalness: 0.78,
      roughness: 0.42,
      map: darkHull.map,
      roughnessMap: darkHull.roughnessMap,
      bumpMap: darkHull.bumpMap,
      bumpScale: 0.05,
    }),
    ceramicNozzle: new THREE.MeshStandardMaterial({
      color: 0xdedad0,
      metalness: 0.12,
      roughness: 0.72,
    }),
    // Soft additive sprite texture for weld halo & subtle beacon pinpoint glint
    glowSpriteMap: buildGlowSpriteTexture(),
  };

  return mats;
}

function buildGlowSpriteTexture() {
  const s = 128;
  const c = makeCanvas(s, s);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.18, 'rgba(210,242,255,0.85)');
  grad.addColorStop(0.45, 'rgba(110,195,255,0.28)');
  grad.addColorStop(1.0, 'rgba(40,120,255,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
