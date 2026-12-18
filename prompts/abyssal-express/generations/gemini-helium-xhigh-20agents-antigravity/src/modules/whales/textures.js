import * as THREE from 'three';
import { clamp, fbmPeriodic, lerp, mulberry32, smoothstep } from './noise.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function setPixel(data, idx, r, g, b, a = 255) {
  data[idx] = clamp(r | 0, 0, 255);
  data[idx + 1] = clamp(g | 0, 0, 255);
  data[idx + 2] = clamp(b | 0, 0, 255);
  data[idx + 3] = a;
}

// Generate deterministic circular scar / barnacle ring stamps in UV space
function generateScars(seed, count, isHumpback) {
  const rng = mulberry32(seed);
  const rings = [];
  for (let i = 0; i < count; i++) {
    const typeRoll = rng();
    if (typeRoll < (isHumpback ? 0.58 : 0.42)) {
      // Barnacle ring scar or cookie-cutter bite oval
      rings.push({
        kind: rng() < 0.5 ? 'ring' : 'oval',
        u: 0.04 + rng() * 0.90,
        v: rng(),
        ru: 0.004 + rng() * 0.011,
        rv: 0.008 + rng() * 0.022,
        alpha: 0.25 + rng() * 0.45
      });
    } else {
      // Parallel or diagonal rake scars
      rings.push({
        kind: 'rake',
        u: 0.14 + rng() * 0.78,
        v: rng(),
        len: 0.03 + rng() * 0.065,
        ang: (rng() - 0.5) * 1.1,
        lines: 2 + Math.floor(rng() * 3),
        alpha: 0.22 + rng() * 0.34
      });
    }
  }
  return rings;
}

function paintScars(ctx, w, h, scars, colorRgba) {
  ctx.save();
  ctx.strokeStyle = colorRgba;
  ctx.fillStyle = colorRgba;
  for (const s of scars) {
    const cx = s.u * w;
    // Draw wrapped vertically so seam at v=0/1 is invisible
    for (const dyOff of [-h, 0, h]) {
      const cy = (1 - s.v) * h + dyOff;
      if (cy < -100 || cy > h + 100) continue;
      ctx.globalAlpha = s.alpha;
      if (s.kind === 'ring') {
        ctx.lineWidth = Math.max(1.2, s.ru * w * 0.28);
        ctx.beginPath();
        ctx.ellipse(cx, cy, s.ru * w, s.rv * h * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = s.alpha * 0.35;
        ctx.beginPath();
        ctx.ellipse(cx, cy, s.ru * w * 0.42, s.rv * h * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === 'oval') {
        ctx.beginPath();
        ctx.ellipse(cx, cy, s.ru * w * 0.85, s.rv * h * 0.48, 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === 'rake') {
        ctx.lineWidth = 1.6;
        const ca = Math.cos(s.ang);
        const sa = Math.sin(s.ang);
        const half = s.len * w * 0.5;
        for (let k = 0; k < s.lines; k++) {
          const off = (k - (s.lines - 1) * 0.5) * 6.5;
          const ox = -sa * off;
          const oy = ca * off;
          ctx.beginPath();
          ctx.moveTo(cx - ca * half + ox, cy - sa * half + oy);
          ctx.lineTo(cx + ca * half + ox, cy + sa * half + oy);
          ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

// Humpback body maps: u = 0 (rostrum tip) .. 1 (peduncle), v = 0/1 (ventral midline), 0.5 (dorsal midline)
export function createHumpbackBodyTextures(seed = 101, isCalf = false) {
  const W = 1024;
  const H = 512;
  const colorCanvas = makeCanvas(W, H);
  const bumpCanvas = makeCanvas(W, H);
  const roughCanvas = makeCanvas(W, H);

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  const cImg = cCtx.createImageData(W, H);
  const bImg = bCtx.createImageData(W, H);
  const rImg = rCtx.createImageData(W, H);

  const cd = cImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const pleatCount = 34;

  for (let py = 0; py < H; py++) {
    const v = 1.0 - py / (H - 1);
    const dv = Math.min(v, 1.0 - v); // 0 = ventral belly center, 0.5 = dorsal ridge center
    const absNorm = dv * 2.0;        // 0 = ventral, 0.5 = flank, 1.0 = dorsal

    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);
      const nMacro = fbmPeriodic(u, v, 6, 8, 4, seed + 11, false);
      const nDetail = fbmPeriodic(u, v, 24, 32, 3, seed + 47, false);
      const nSpeck = fbmPeriodic(u, v, 58, 72, 2, seed + 89, false);

      // Dramatic humpback countershading: pearl-white underside extending high up throat & lower flanks
      const bellyReach = isCalf ? 0.58 : 0.46;
      const counterEdge = bellyReach
        + (nMacro - 0.5) * 0.28
        + (nDetail - 0.5) * 0.12
        + Math.sin(u * 13.0 + seed * 0.17) * 0.05
        - smoothstep(0.55, 0.85, u) * 0.18;
      let bellyMask = 1.0 - smoothstep(counterEdge - 0.12, counterEdge + 0.10, absNorm);

      // Iconic white chin/throat splash and dark saddle mottling on belly
      const chinSplash = (1.0 - smoothstep(0.02, 0.36, u)) * (1.0 - smoothstep(0.28, 0.62, absNorm));
      bellyMask = clamp(Math.max(bellyMask, chinSplash * (0.72 + nMacro * 0.4)), 0, 1);

      // Dramatic organic dark marble smudges on ventral white belly
      const bellySmudge = smoothstep(0.58, 0.84, nMacro * 0.72 + nDetail * 0.28)
        * smoothstep(0.08, 0.52, u)
        * (1.0 - smoothstep(0.32, 0.50, absNorm));
      bellyMask *= (1.0 - bellySmudge * 0.38);

      // Ventral throat pleats (deep parallel longitudinal folds from u=0.04..0.56)
      const pleatU = smoothstep(0.025, 0.075, u) * (1.0 - smoothstep(0.45, 0.59, u));
      const pleatV = 1.0 - smoothstep(0.22, 0.45, absNorm);
      const pleatEnv = pleatU * pleatV;
      // Symmetric around ventral midline (v=0 and v=1)
      const vSym = dv; // 0..0.5
      const pleatWave = Math.cos(vSym * pleatCount * Math.PI * 2.0);
      const grooveDepth = smoothstep(-0.35, -0.92, pleatWave) * pleatEnv;
      const ridgeCrest = smoothstep(0.10, 0.88, pleatWave) * pleatEnv;

      // Mouthline seam wrapping from nose u=0.01 back to gape u=0.25 around flank
      const mouthV = lerp(0.28, 0.52, smoothstep(0.0, 0.23, u)) + Math.sin(u * 26.0) * 0.012;
      const mouthDist = Math.abs(absNorm - mouthV);
      const mouthCrease = (1.0 - smoothstep(0.005, 0.026, mouthDist)) * (1.0 - smoothstep(0.22, 0.27, u));

      // Subtle dorsal-flank pigment: deep ocean slate-blue with soft pale teal/silver marbling
      const dorsalBaseR = isCalf ? 38 : 28;
      const dorsalBaseG = isCalf ? 60 : 48;
      const dorsalBaseB = isCalf ? 78 : 66;
      const dMottle = smoothstep(0.40, 0.78, nMacro * 0.65 + nDetail * 0.35);
      let dR = lerp(dorsalBaseR, dorsalBaseR + 34, dMottle);
      let dG = lerp(dorsalBaseG, dorsalBaseG + 46, dMottle);
      let dB = lerp(dorsalBaseB, dorsalBaseB + 56, dMottle);

      // Subtle pale dorsal chevron/saddle sheen behind blowhole & dorsal hump
      const sheen = smoothstep(0.75, 0.98, absNorm) * (0.25 + 0.35 * nDetail) * (1.0 - smoothstep(0.12, 0.22, Math.abs(u - 0.50)));
      dR += sheen * 22;
      dG += sheen * 32;
      dB += sheen * 40;

      // Ventral pearl-ivory-cool-white (stays realistic, never clipping white)
      let vR = lerp(196, 232, nDetail * 0.55 + nSpeck * 0.45);
      let vG = lerp(212, 240, nDetail * 0.55 + nSpeck * 0.45);
      let vB = lerp(218, 242, nDetail * 0.55 + nSpeck * 0.45);

      // Subtle dark-slate grooves inside throat pleats (refined photoreal accordion folds, never blocky stripes!)
      vR = lerp(vR, 92, grooveDepth * 0.48) + ridgeCrest * 11;
      vG = lerp(vG, 118, grooveDepth * 0.46) + ridgeCrest * 12;
      vB = lerp(vB, 134, grooveDepth * 0.42) + ridgeCrest * 10;

      // Blend dorsal <-> ventral
      let r = lerp(dR, vR, bellyMask);
      let g = lerp(dG, vG, bellyMask);
      let b = lerp(dB, vB, bellyMask);

      // Subtle greenish diatom/algae warmth along lower jaw/flank seams
      const diatom = smoothstep(0.55, 0.85, nMacro) * smoothstep(0.05, 0.30, u) * (1.0 - smoothstep(0.5, 0.8, absNorm)) * 0.16;
      r = lerp(r, 148, diatom * 0.5);
      g = lerp(g, 166, diatom * 0.55);
      b = lerp(b, 138, diatom * 0.35);

      // Mouthline shadow crease
      r = lerp(r, 12, mouthCrease * 0.78);
      g = lerp(g, 18, mouthCrease * 0.78);
      b = lerp(b, 26, mouthCrease * 0.76);

      // Subtle skin pore speckle
      const pore = (nSpeck - 0.5) * 14;
      const idx = (py * W + px) * 4;
      setPixel(cd, idx, r + pore, g + pore, b + pore * 0.9);

      // Bump: refined silky throat pleats & skin ripples
      const bump = 128
        + ridgeCrest * 48
        - grooveDepth * 62
        - mouthCrease * 78
        + (nDetail - 0.5) * 26
        + (nSpeck - 0.5) * 14;
      setPixel(bd, idx, bump, bump, bump);

      // Roughness: wet glossy slate back (~0.28..0.38), slightly rougher grooves & belly (~0.42..0.58)
      const rough = lerp(74, 118, bellyMask * 0.55 + nDetail * 0.45) + grooveDepth * 62 + mouthCrease * 55;
      setPixel(rd, idx, rough, rough, rough);
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Paint distinctive circular barnacle ring scars, cookie-cutter bites, and rake scars
  const scars = generateScars(seed + 313, isCalf ? 26 : 58, true);
  paintScars(cCtx, W, H, scars, 'rgba(218, 226, 228, 0.85)');
  paintScars(bCtx, W, H, scars, 'rgba(195, 195, 195, 0.7)');

  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false),
    roughnessMap: finalizeTexture(roughCanvas, false)
  };
}

// Humpback pectoral fin: u = 0 (shoulder) .. 1 (tip), v = 0/1 leading edge, 0.25 ventral center, 0.5 trailing edge, 0.75 dorsal center
export function createHumpbackFlipperTextures(seed = 202, isCalf = false) {
  const W = 512;
  const H = 256;
  const colorCanvas = makeCanvas(W, H);
  const bumpCanvas = makeCanvas(W, H);
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const cImg = cCtx.createImageData(W, H);
  const bImg = bCtx.createImageData(W, H);
  const cd = cImg.data;
  const bd = bImg.data;

  for (let py = 0; py < H; py++) {
    const v = 1.0 - py / (H - 1);
    const isVentral = v < 0.5;
    const edgeDist = Math.min(Math.abs(v - 0.0), Math.abs(v - 0.5), Math.abs(v - 1.0)); // 0 at leading/trailing edges
    const leadingDist = Math.min(v, 1.0 - v);

    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);
      const n1 = fbmPeriodic(u, v, 8, 10, 4, seed + 23, false);
      const n2 = fbmPeriodic(u, v, 24, 24, 3, seed + 71, false);

      let r, g, b;
      if (isVentral) {
        // Gleaming creamy white underside with dark scalloped slate border patches
        const borderBand = (1.0 - smoothstep(0.02, 0.08 + n1 * 0.07, edgeDist)) * (1.0 - smoothstep(0.75, 0.98, u) * 0.5);
        const mott = smoothstep(0.62, 0.85, n1 * 0.7 + n2 * 0.3) * (1.0 - smoothstep(0.35, 0.95, u)) * 0.38;
        const darkMix = clamp(borderBand * 0.78 + mott, 0, 0.88);
        r = lerp(228, 28, darkMix);
        g = lerp(236, 42, darkMix);
        b = lerp(238, 56, darkMix);
      } else {
        // Dorsal topside: slate-charcoal with iconic white leading edge & bright tip starburst
        const tipWhite = smoothstep(0.45, 0.88, u + (n1 - 0.5) * 0.25);
        const leadWhite = (1.0 - smoothstep(0.02, 0.14 + n1 * 0.10, leadingDist));
        const whiteMix = clamp(Math.max(tipWhite * 0.75, leadWhite * 0.82) + (n1 - 0.5) * 0.25, 0, 1);
        r = lerp(isCalf ? 32 : 24, 214, whiteMix);
        g = lerp(isCalf ? 48 : 38, 224, whiteMix);
        b = lerp(isCalf ? 64 : 52, 228, whiteMix);
      }

      // Chalky barnacle patches clustered on leading edge bumps
      const knobWave = Math.sin(u * Math.PI * 16.0);
      const barnacleSpot = (1.0 - smoothstep(0.015, 0.065, leadingDist)) * smoothstep(0.45, 0.92, knobWave) * smoothstep(0.3, 0.7, n2);
      r = lerp(r, 218, barnacleSpot * 0.85);
      g = lerp(g, 214, barnacleSpot * 0.85);
      b = lerp(b, 200, barnacleSpot * 0.85);

      const idx = (py * W + px) * 4;
      setPixel(cd, idx, r + (n2 - 0.5) * 16, g + (n2 - 0.5) * 16, b + (n2 - 0.5) * 14);
      const bump = 128 + (n2 - 0.5) * 48 + barnacleSpot * 90;
      setPixel(bd, idx, bump, bump, bump);
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false)
  };
}

// Humpback fluke: u = 0 (port tip) .. 0.5 (notch) .. 1 (starboard tip), v = 0/1 leading edge, 0.25 ventral center, 0.5 trailing edge, 0.75 dorsal center
export function createHumpbackFlukeTextures(seed = 303) {
  const W = 512;
  const H = 256;
  const colorCanvas = makeCanvas(W, H);
  const bumpCanvas = makeCanvas(W, H);
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const cImg = cCtx.createImageData(W, H);
  const bImg = bCtx.createImageData(W, H);
  const cd = cImg.data;
  const bd = bImg.data;

  for (let py = 0; py < H; py++) {
    const v = 1.0 - py / (H - 1);
    const isVentral = v < 0.5;
    const trailDist = Math.abs(v - 0.5);

    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);
      const distCenter = Math.abs(u - 0.5) * 2.0; // 0 notch .. 1 wingtip
      const n1 = fbmPeriodic(u, v, 8, 8, 4, seed + 17, false);
      const n2 = fbmPeriodic(u, v, 24, 24, 3, seed + 61, false);
      // Radiating natural streak markings from peduncle notch
      const streak = fbmPeriodic(distCenter * 0.8 + 0.1, Math.atan2(v - 0.25, u - 0.5) * 0.15 + 0.5, 4, 26, 2, seed + 131, false);

      let r, g, b;
      if (isVentral) {
        // Unique whale ID fluke pattern: luminous white center bursting toward dark scarred margins
        const whiteField = smoothstep(0.28, 0.62, (1.0 - distCenter * 0.58) * 0.7 + n1 * 0.55 + streak * 0.22 - (1.0 - smoothstep(0.0, 0.16, trailDist)) * 0.45);
        r = lerp(24, 232, whiteField);
        g = lerp(36, 238, whiteField);
        b = lerp(50, 240, whiteField);
      } else {
        // Dorsal fluke: rich blue-slate with pale scarred streaks and crisp light trailing nicks
        const nick = (1.0 - smoothstep(0.0, 0.06, trailDist)) * smoothstep(0.65, 0.86, n2);
        const mott = smoothstep(0.45, 0.85, n1);
        r = lerp(20, 48, mott) + nick * 145;
        g = lerp(32, 68, mott) + nick * 145;
        b = lerp(46, 86, mott) + nick * 140;
      }

      const idx = (py * W + px) * 4;
      setPixel(cd, idx, r + (n2 - 0.5) * 14, g + (n2 - 0.5) * 14, b + (n2 - 0.5) * 14);
      const bump = 128 + (n2 - 0.5) * 38 + (streak - 0.5) * 26;
      setPixel(bd, idx, bump, bump, bump);
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  paintScars(cCtx, W, H, generateScars(seed + 555, 22, true), 'rgba(225,232,235,0.75)');
  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false)
  };
}

// Blue whale body maps: luminous dappled cerulean-slate with 64 fine ventral grooves & subtle sulphur-bottom sheen
export function createBlueWhaleTextures(seed = 404) {
  const W = 1024;
  const H = 512;
  const colorCanvas = makeCanvas(W, H);
  const bumpCanvas = makeCanvas(W, H);
  const roughCanvas = makeCanvas(W, H);
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const cImg = cCtx.createImageData(W, H);
  const bImg = bCtx.createImageData(W, H);
  const rImg = rCtx.createImageData(W, H);
  const cd = cImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const pleatCount = 84;

  for (let py = 0; py < H; py++) {
    const v = 1.0 - py / (H - 1);
    const dv = Math.min(v, 1.0 - v);
    const absNorm = dv * 2.0;

    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);
      const nMacro = fbmPeriodic(u, v, 8, 10, 4, seed + 19, false);
      const nMottle = fbmPeriodic(u, v, 20, 26, 3, seed + 53, false);
      const nFine = fbmPeriodic(u, v, 48, 60, 2, seed + 97, false);

      // Iconic blue-grey mottling (pale cerulean dapples across deeper slate-blue skin!)
      const dapple = smoothstep(0.36, 0.76, nMottle * 0.65 + nMacro * 0.35);
      const dorsalDark = smoothstep(0.18, 0.92, absNorm);

      let r = lerp(lerp(86, 134, dapple), lerp(36, 98, dapple), dorsalDark);
      let g = lerp(lerp(126, 178, dapple), lerp(68, 144, dapple), dorsalDark);
      let b = lerp(lerp(152, 200, dapple), lerp(96, 178, dapple), dorsalDark);

      // Subtle paler chevron / shoulder blaze (classic Balaenoptera musculus feature!)
      const chevron = smoothstep(0.35, 0.72, 1.0 - Math.abs(u - (0.30 + (1.0 - absNorm) * 0.08)) * 7.5) * 0.22;
      r += chevron * 38;
      g += chevron * 48;
      b += chevron * 50;

      // Subtle "sulphur-bottom" warm diatom tint along ventral belly & mid-flank
      const sulphur = (1.0 - smoothstep(0.18, 0.62, absNorm)) * smoothstep(0.15, 0.75, u) * (0.28 + 0.32 * nMacro);
      r = lerp(r, 148, sulphur * 0.38);
      g = lerp(g, 168, sulphur * 0.35);
      b = lerp(b, 142, sulphur * 0.22);

      // 84 super-fine ventral throat grooves extending past mid-body (u=0.04..0.58)
      const pleatEnv = smoothstep(0.02, 0.06, u) * (1.0 - smoothstep(0.46, 0.60, u)) * (1.0 - smoothstep(0.24, 0.44, absNorm));
      const pWave = Math.cos(dv * pleatCount * Math.PI * 2.0);
      const groove = smoothstep(-0.2, -0.9, pWave) * pleatEnv;
      const ridge = smoothstep(0.2, 0.9, pWave) * pleatEnv;

      r = lerp(r, 54, groove * 0.36) + ridge * 9;
      g = lerp(g, 88, groove * 0.34) + ridge * 11;
      b = lerp(b, 114, groove * 0.32) + ridge * 12;

      // Subtle mouthline crease
      const mouthV = lerp(0.26, 0.50, smoothstep(0.0, 0.22, u));
      const mouthCrease = (1.0 - smoothstep(0.004, 0.020, Math.abs(absNorm - mouthV))) * (1.0 - smoothstep(0.20, 0.25, u));
      r = lerp(r, 18, mouthCrease * 0.72);
      g = lerp(g, 32, mouthCrease * 0.72);
      b = lerp(b, 48, mouthCrease * 0.70);

      const idx = (py * W + px) * 4;
      setPixel(cd, idx, r + (nFine - 0.5) * 14, g + (nFine - 0.5) * 14, b + (nFine - 0.5) * 14);
      const bump = 128 + ridge * 58 - groove * 74 - mouthCrease * 85 + (nFine - 0.5) * 28;
      setPixel(bd, idx, bump, bump, bump);
      const rough = lerp(70, 112, nMottle * 0.5 + (1 - dorsalDark) * 0.5) + groove * 45;
      setPixel(rd, idx, rough, rough, rough);
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  paintScars(cCtx, W, H, generateScars(seed + 711, 24, false), 'rgba(205, 224, 232, 0.55)');

  return {
    map: finalizeTexture(colorCanvas, true),
    bumpMap: finalizeTexture(bumpCanvas, false),
    roughnessMap: finalizeTexture(roughCanvas, false)
  };
}

export function createBlueFinTexture(seed = 505) {
  const W = 256;
  const H = 128;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let py = 0; py < H; py++) {
    const v = 1.0 - py / (H - 1);
    const isVentral = v < 0.5;
    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);
      const n = fbmPeriodic(u, v, 8, 8, 3, seed, false);
      const r = isVentral ? lerp(110, 168, n) : lerp(34, 78, n);
      const g = isVentral ? lerp(146, 198, n) : lerp(64, 118, n);
      const b = isVentral ? lerp(168, 214, n) : lerp(92, 148, n);
      setPixel(d, (py * W + px) * 4, r, g, b);
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, true);
}
