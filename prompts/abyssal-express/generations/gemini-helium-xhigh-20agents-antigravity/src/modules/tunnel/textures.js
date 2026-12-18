import * as THREE from 'three';
import { mulberry32 } from '../../shared/track.js';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, isSRGB = false, anisotropy = 8, wrapS = THREE.RepeatWrapping, wrapT = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Brushed aerospace titanium PBR map set (ribs, collars, cradles, breach helices)
export function createTitaniumTextures(seed = 101) {
  const rng = mulberry32(seed);
  const w = 512, h = 512;

  const albedoC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const aCtx = albedoC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  // Bright machined aerospace titanium base (reads crisp & metallic even under deep-sea lighting)
  aCtx.fillStyle = '#7b8fa1';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Subtle anisotropic brushed grain
  for (let y = 0; y < h; y += 2) {
    const shade = (rng() - 0.5) * 22;
    const r = Math.round(122 + shade);
    const g = Math.round(142 + shade);
    const b = Math.round(158 + shade);
    aCtx.fillStyle = `rgb(${r},${g},${b})`;
    aCtx.fillRect(0, y, w, 2);

    const rv = Math.round(86 + (rng() - 0.5) * 34);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, w, 2);

    const bv = Math.round(128 + (rng() - 0.5) * 26);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, w, 2);
  }

  // Slight tonal weathering streaks / salt patina
  for (let i = 0; i < 60; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const sw = 18 + rng() * 90;
    const sh = 6 + rng() * 28;
    const dark = rng() > 0.45;
    aCtx.fillStyle = dark ? 'rgba(20, 30, 42, 0.14)' : 'rgba(130, 160, 185, 0.08)';
    aCtx.fillRect(x, y, sw, sh);
    rCtx.fillStyle = dark ? 'rgba(180, 180, 180, 0.18)' : 'rgba(55, 55, 55, 0.16)';
    rCtx.fillRect(x, y, sw, sh);
  }

  // Welded panel seams + recessed groove shadows
  const seamsX = [0, 128, 256, 384];
  const seamsY = [0, 256];
  for (const sx of seamsX) {
    aCtx.fillStyle = 'rgba(16, 22, 30, 0.72)';
    aCtx.fillRect(sx, 0, 3, h);
    aCtx.fillStyle = 'rgba(145, 170, 192, 0.22)';
    aCtx.fillRect(sx + 3, 0, 2, h);

    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(sx, 0, 3, h);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(sx, 0, 3, h);
  }
  for (const sy of seamsY) {
    aCtx.fillStyle = 'rgba(18, 24, 32, 0.65)';
    aCtx.fillRect(0, sy, w, 3);
    bCtx.fillStyle = '#282828';
    bCtx.fillRect(0, sy, w, 3);
  }

  // Rivet rows flanking panel seams
  for (const sx of seamsX) {
    for (let y = 16; y < h; y += 32) {
      for (const ox of [-9, 12]) {
        const rx = (sx + ox + w) % w;
        aCtx.fillStyle = 'rgba(20, 28, 36, 0.65)';
        aCtx.beginPath(); aCtx.arc(rx, y, 2.8, 0, Math.PI * 2); aCtx.fill();
        aCtx.fillStyle = 'rgba(155, 178, 198, 0.5)';
        aCtx.beginPath(); aCtx.arc(rx - 0.6, y - 0.6, 1.5, 0, Math.PI * 2); aCtx.fill();
        bCtx.fillStyle = '#f0f0f0';
        bCtx.beginPath(); bCtx.arc(rx, y, 2.5, 0, Math.PI * 2); bCtx.fill();
      }
    }
  }

  return {
    map: finalizeTexture(albedoC, { isSRGB: true }),
    roughnessMap: finalizeTexture(roughC),
    bumpMap: finalizeTexture(bumpC)
  };
}

// Heavy marine concrete / dark gunmetal seabed pylon texture set
export function createPylonConcreteTextures(seed = 202) {
  const rng = mulberry32(seed);
  const w = 512, h = 512;

  const albedoC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const aCtx = albedoC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  aCtx.fillStyle = '#4d5f6e';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#a8a8a8';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Formwork pour bands & vertical marine bio-fouling streaks
  for (let y = 0; y < h; y += 64) {
    const d = Math.round((rng() - 0.5) * 18);
    aCtx.fillStyle = `rgb(${78 + d},${96 + d},${110 + d})`;
    aCtx.fillRect(0, y, w, 62);
    aCtx.fillStyle = 'rgba(10, 15, 20, 0.72)';
    aCtx.fillRect(0, y + 62, w, 2);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, y + 62, w, 3);
  }
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 2 + rng() * 14;
    const v = rng();
    aCtx.fillStyle = v > 0.6
      ? `rgba(22, 46, 44, ${0.08 + rng() * 0.14})`
      : `rgba(75, 92, 105, ${0.06 + rng() * 0.08})`;
    aCtx.fillRect(x, y, r * 0.7, r * 3.5);
    bCtx.fillStyle = v > 0.5 ? 'rgba(165,165,165,0.2)' : 'rgba(95,95,95,0.2)';
    bCtx.fillRect(x, y, r * 0.5, r * 0.5);
  }

  // Tie-rod pockets
  for (let y = 32; y < h; y += 64) {
    for (let x = 32; x < w; x += 64) {
      aCtx.fillStyle = '#12181f';
      aCtx.beginPath(); aCtx.arc(x, y, 3.5, 0, Math.PI * 2); aCtx.fill();
      bCtx.fillStyle = '#181818';
      bCtx.beginPath(); bCtx.arc(x, y, 3.5, 0, Math.PI * 2); bCtx.fill();
    }
  }

  return {
    map: finalizeTexture(albedoC, { isSRGB: true, repeatX: 2, repeatY: 6 }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 6 }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 2, repeatY: 6 })
  };
}

// Maglev induction guideway deck grating + recessed coil plates
export function createDeckTextures(seed = 303) {
  const rng = mulberry32(seed);
  const w = 512, h = 512;

  const albedoC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const aCtx = albedoC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  aCtx.fillStyle = '#141c26';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, w, h);

  // Transverse induction stator laminations (along U = cross-deck, V = along track)
  for (let y = 0; y < h; y += 16) {
    const alt = (y / 16) % 2 === 0;
    aCtx.fillStyle = alt ? '#1d2938' : '#111923';
    aCtx.fillRect(0, y, w, 13);
    aCtx.fillStyle = '#090e14';
    aCtx.fillRect(0, y + 13, w, 3);
    rCtx.fillStyle = alt ? '#565656' : '#969696';
    rCtx.fillRect(0, y, w, 13);
    bCtx.fillStyle = alt ? '#b5b5b5' : '#404040';
    bCtx.fillRect(0, y, w, 13);
  }

  // Longitudinal crisp brushed maintenance tracks
  for (const x of [36, 118, 394, 476]) {
    aCtx.fillStyle = '#2d3d4f';
    aCtx.fillRect(x - 10, 0, 20, h);
    aCtx.fillStyle = '#48b8d6';
    aCtx.globalAlpha = 0.25;
    aCtx.fillRect(x - 2, 0, 4, h);
    aCtx.globalAlpha = 1;
    rCtx.fillStyle = '#383838';
    rCtx.fillRect(x - 10, 0, 20, h);
  }

  // Subtle surface micro-grain
  for (let i = 0; i < 600; i++) {
    const x = rng() * w, y = rng() * h;
    aCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    aCtx.fillRect(x, y, 2 + rng() * 6, 1 + rng() * 3);
  }

  return {
    map: finalizeTexture(albedoC, { isSRGB: true }),
    roughnessMap: finalizeTexture(roughC),
    bumpMap: finalizeTexture(bumpC)
  };
}

// High-resolution stenciled emergency bulkhead depth ring texture
// Repeated around circumference so text reads cleanly from top, left, right, and chase views
export function createDepthStencilTexture({ depthLabel, sectorLabel, subLabel, accentColor = '#3ce6ff', warningColor = '#ffaa28' }) {
  const w = 2048, h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // Deep gunmetal armor base
  ctx.fillStyle = '#18212b';
  ctx.fillRect(0, 0, w, h);

  // Brushed band shading
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#10171f');
  grad.addColorStop(0.14, '#243241');
  grad.addColorStop(0.5, '#1b2632');
  grad.addColorStop(0.86, '#243241');
  grad.addColorStop(1.0, '#0e141c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Hazard chevron borders top & bottom
  const drawChevrons = (y0, bandH) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y0, w, bandH);
    ctx.clip();
    ctx.fillStyle = '#121820';
    ctx.fillRect(0, y0, w, bandH);
    ctx.fillStyle = warningColor;
    for (let x = -bandH; x < w + bandH; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y0 + bandH);
      ctx.lineTo(x + 28, y0 + bandH);
      ctx.lineTo(x + 28 + bandH * 0.75, y0);
      ctx.lineTo(x + bandH * 0.75, y0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  drawChevrons(14, 34);
  drawChevrons(h - 48, 34);

  // Accent luminous pin-stripes
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 56, w, 6);
  ctx.fillRect(0, h - 62, w, 6);

  // Repeat stenciled depth callout 4x evenly around the collar drum
  const panels = 4;
  const pw = w / panels;
  for (let i = 0; i < panels; i++) {
    const cx = i * pw;

    // Panel divider seam + flange bolts
    ctx.fillStyle = '#090e13';
    ctx.fillRect(cx, 62, 6, h - 124);
    ctx.fillStyle = '#415266';
    ctx.fillRect(cx + 6, 62, 2, h - 124);
    for (let by = 92; by < h - 80; by += 56) {
      ctx.fillStyle = '#0a0f15';
      ctx.beginPath(); ctx.arc(cx + 22, by, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6c8296';
      ctx.beginPath(); ctx.arc(cx + 21, by - 1, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a0f15';
      ctx.beginPath(); ctx.arc(cx + pw - 22, by, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6c8296';
      ctx.beginPath(); ctx.arc(cx + pw - 23, by - 1, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Crisp illuminated industrial stencil typography
    const mx = cx + pw * 0.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Sector header
    ctx.fillStyle = accentColor;
    ctx.font = '700 32px "Consolas", "Courier New", monospace';
    ctx.fillText(sectorLabel, mx, 118);

    // Subtle dark backing plate for giant depth stamp
    ctx.fillStyle = 'rgba(8, 13, 18, 0.72)';
    ctx.fillRect(cx + 52, 152, pw - 104, 188);
    ctx.strokeStyle = 'rgba(130, 175, 200, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx + 52, 152, pw - 104, 188);

    // Giant crisp depth readout
    ctx.fillStyle = '#edf8ff';
    ctx.font = '900 132px "Arial Black", "Segoe UI", sans-serif';
    ctx.fillText(depthLabel, mx, 250);

    // Bottom spec readout
    ctx.fillStyle = warningColor;
    ctx.font = '700 28px "Consolas", "Courier New", monospace';
    ctx.fillText(subLabel, mx, 392);
  }

  return finalizeTexture(canvas, { isSRGB: true, anisotropy: 16 });
}

// Emissive mask matching the stencil lettering so depth numbers glow subtly inside dark zones
export function createDepthEmissiveTexture({ depthLabel, sectorLabel, accentColor = '#3ce6ff', warningColor = '#ffaa28' }) {
  const w = 2048, h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 56, w, 6);
  ctx.fillRect(0, h - 62, w, 6);

  const panels = 4;
  const pw = w / panels;
  for (let i = 0; i < panels; i++) {
    const mx = i * pw + pw * 0.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentColor;
    ctx.font = '700 32px "Consolas", "Courier New", monospace';
    ctx.fillText(sectorLabel, mx, 118);

    ctx.fillStyle = '#c8eeff';
    ctx.font = '900 132px "Arial Black", "Segoe UI", sans-serif';
    ctx.fillText(depthLabel, mx, 250);

    ctx.fillStyle = warningColor;
    ctx.globalAlpha = 0.55;
    ctx.font = '700 28px "Consolas", "Courier New", monospace';
    ctx.fillText(subLabelSafe(depthLabel), mx, 392);
    ctx.globalAlpha = 1;
  }

  return finalizeTexture(canvas, { isSRGB: true, anisotropy: 8 });
}

function subLabelSafe(depthLabel) {
  return `DEPTH SEAL // ${depthLabel}`;
}

// Crisp wide horizontal bulkhead side placard texture (e.g. "-100m", "-200m", "-320m")
// Designed for a 2.4:1 flat/curved armored panel mounted upright on BOTH outer flanks of a bulkhead!
export function createSidePlacardTextures({ depthLabel, sectorLabel, subLabel, accentColor = '#3ce6ff', warningColor = '#ffaa28' }) {
  const w = 1024, h = 420;
  const albedoC = makeCanvas(w, h);
  const emissiveC = makeCanvas(w, h);
  const aCtx = albedoC.getContext('2d');
  const eCtx = emissiveC.getContext('2d');

  // Anodized gunmetal backing plate
  const g = aCtx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2a3a4a');
  g.addColorStop(0.5, '#1e2b38');
  g.addColorStop(1, '#273645');
  aCtx.fillStyle = g;
  aCtx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Top & bottom hazard chevron borders
  const drawChevrons = (y0, bandH) => {
    aCtx.save();
    aCtx.beginPath();
    aCtx.rect(0, y0, w, bandH);
    aCtx.clip();
    aCtx.fillStyle = '#141c24';
    aCtx.fillRect(0, y0, w, bandH);
    aCtx.fillStyle = warningColor;
    for (let x = -bandH; x < w + bandH; x += 56) {
      aCtx.beginPath();
      aCtx.moveTo(x, y0 + bandH);
      aCtx.lineTo(x + 24, y0 + bandH);
      aCtx.lineTo(x + 24 + bandH * 0.72, y0);
      aCtx.lineTo(x + bandH * 0.72, y0);
      aCtx.closePath();
      aCtx.fill();
    }
    aCtx.restore();
  };
  drawChevrons(10, 28);
  drawChevrons(h - 38, 28);

  // Luminous border accent lines
  aCtx.fillStyle = accentColor;
  aCtx.fillRect(0, 46, w, 6);
  aCtx.fillRect(0, h - 52, w, 6);
  eCtx.fillStyle = accentColor;
  eCtx.fillRect(0, 46, w, 6);
  eCtx.fillRect(0, h - 52, w, 6);

  // Crisp inner readout frame + corner rivets
  aCtx.fillStyle = 'rgba(10, 16, 22, 0.78)';
  aCtx.fillRect(36, 98, w - 72, 212);
  aCtx.strokeStyle = 'rgba(155, 198, 224, 0.45)';
  aCtx.lineWidth = 4;
  aCtx.strokeRect(36, 98, w - 72, 212);

  for (const bx of [22, w - 22]) {
    for (const by of [80, 160, 260, 340]) {
      aCtx.fillStyle = '#10161d';
      aCtx.beginPath(); aCtx.arc(bx, by, 7, 0, Math.PI * 2); aCtx.fill();
      aCtx.fillStyle = '#9bb2c7';
      aCtx.beginPath(); aCtx.arc(bx - 1, by - 1, 4, 0, Math.PI * 2); aCtx.fill();
    }
  }

  // Crisp stenciled industrial typography (readable from huge distance!)
  for (const [ctx, isEmissive] of [[aCtx, false], [eCtx, true]]) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = accentColor;
    ctx.font = '700 32px "Consolas", "Courier New", monospace';
    ctx.fillText(sectorLabel, w * 0.5, 76);

    ctx.fillStyle = isEmissive ? '#c8eeff' : '#f4fbff';
    ctx.font = '900 184px "Arial Black", "Segoe UI", sans-serif';
    ctx.fillText(depthLabel, w * 0.5, 212);

    ctx.fillStyle = warningColor;
    ctx.globalAlpha = isEmissive ? 0.6 : 1.0;
    ctx.font = '700 28px "Consolas", "Courier New", monospace';
    ctx.fillText(subLabel, w * 0.5, 340);
    ctx.globalAlpha = 1.0;
  }

  return {
    map: finalizeTexture(albedoC, { isSRGB: true, anisotropy: 16, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    emissiveMap: finalizeTexture(emissiveC, { isSRGB: true, anisotropy: 8, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping })
  };
}

// Clean radial dark steel plating for the breach wave-deflector collar
export function createBreachArmorTextures(seed = 404) {
  const rng = mulberry32(seed);
  const w = 512, h = 512;
  const albedoC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const aCtx = albedoC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  aCtx.fillStyle = '#5c7082';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#4a4a4a'; // wet specular maritime steel
  rCtx.fillRect(0, 0, w, h);

  // Heavy radial-feel plate seams
  for (let x = 0; x < w; x += 64) {
    aCtx.fillStyle = '#25313d';
    aCtx.fillRect(x, 0, 3, h);
    aCtx.fillStyle = 'rgba(220, 238, 250, 0.35)';
    aCtx.fillRect(x + 3, 0, 2, h);
  }
  for (let y = 0; y < h; y += 128) {
    aCtx.fillStyle = '#131a21';
    aCtx.fillRect(0, y, w, 4);
  }

  // Wet sea-spray sheen patches
  for (let i = 0; i < 120; i++) {
    const x = rng() * w, y = rng() * h;
    const rad = 8 + rng() * 34;
    rCtx.fillStyle = rng() > 0.35 ? 'rgba(28,28,28,0.35)' : 'rgba(145,145,145,0.28)';
    rCtx.beginPath(); rCtx.arc(x, y, rad, 0, Math.PI * 2); rCtx.fill();
  }

  return {
    map: finalizeTexture(albedoC, { isSRGB: true, repeatX: 4, repeatY: 2 }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 4, repeatY: 2 })
  };
}
