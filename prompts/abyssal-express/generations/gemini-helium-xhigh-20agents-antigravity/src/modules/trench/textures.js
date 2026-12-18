import * as THREE from 'three';
import { fbm2, ridged2, clamp, lerp } from './math.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureTex(canvas, { repeatX = 1, repeatY = 1, isColor = true, aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

// Seamless periodic noise helper
function periodicNoise(u, v, freqX, freqY, seed) {
  const x = u * freqX;
  const y = v * freqY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => {
    const wa = ((a % freqX) + freqX) % freqX;
    const wb = ((b % freqY) + freqY) % freqY;
    let n = Math.imul(wa, 374761393) + Math.imul(wb, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return lerp(
    lerp(h(ix, iy), h(ix + 1, iy), ux),
    lerp(h(ix, iy + 1), h(ix + 1, iy + 1), ux),
    uy
  );
}

function periodicFbm(u, v, baseX, baseY, seed, octaves = 4) {
  let val = 0, amp = 0.5, norm = 0;
  let fx = baseX, fy = baseY;
  for (let i = 0; i < octaves; i++) {
    val += amp * periodicNoise(u, v, fx, fy, seed + i * 251);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return val / norm;
}

// 1. Razor-sharp organic dark volcanic basalt & fractured rock strata texture set (ZERO grid tiling!)
export function createBasaltTextures(rng, maxAniso = 4) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bmpC = makeCanvas(S, S);
  const rghC = makeCanvas(S, S);
  const colCtx = colC.getContext('2d');
  const bmpCtx = bmpC.getContext('2d');
  const rghCtx = rghC.getContext('2d');
  const colImg = colCtx.createImageData(S, S);
  const bmpImg = bmpCtx.createImageData(S, S);
  const rghImg = rghCtx.createImageData(S, S);

  const seed = Math.floor(rng() * 1e6);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      // Domain-warped organic geological strata & jagged volcanic fractures
      const warpX = (periodicFbm(u, v, 3, 3, seed + 19, 3) - 0.5) * 0.22;
      const warpY = (periodicFbm(u, v, 3, 4, seed + 53, 3) - 0.5) * 0.16;
      const wu = u + warpX;
      const wv = v + warpY;

      const macro = periodicFbm(wu, wv, 4, 4, seed, 4);
      const mid = periodicFbm(wu, wv, 10, 10, seed + 91, 3);
      const micro = periodicFbm(u, v, 24, 24, seed + 211, 2);

      // Irregular ridged fracture veins (natural obsidian-basalt cleavage)
      const r1 = 1.0 - Math.abs(periodicFbm(wu, wv, 5, 5, seed + 149, 3) * 2.0 - 1.0);
      const r2 = 1.0 - Math.abs(periodicFbm(wu, wv, 11, 9, seed + 307, 2) * 2.0 - 1.0);
      const ridgeCrest = Math.pow(clamp(r1, 0, 1), 3.0) * 0.65 + Math.pow(clamp(r2, 0, 1), 4.0) * 0.35;
      const crack = Math.pow(clamp(1.0 - r1, 0, 1), 16.0);

      // Irregular warped horizontal sedimentary ledges (non-repeating phase blend)
      const strataA = Math.sin((wv * 5.0 + macro * 2.6) * Math.PI * 2.0) * 0.5 + 0.5;
      const strataB = Math.sin((wv * 11.0 + mid * 1.9 + wu * 1.0) * Math.PI * 2.0) * 0.5 + 0.5;
      const strata = Math.pow(strataA, 2.2) * 0.6 + strataB * 0.4;

      const height = clamp(macro * 0.36 + ridgeCrest * 0.30 + strata * 0.24 + micro * 0.10 - crack * 0.45, 0, 1);

      // Deep cool volcanic basalt with slate-indigo mineral planes & crisp wet ridges
      const baseR = lerp(12, 42, height) + ridgeCrest * 8;
      const baseG = lerp(20, 62, height) + ridgeCrest * 13 + crack * 5;
      const baseB = lerp(34, 92, height) + ridgeCrest * 22 + crack * 18;

      // Occasional icy-teal crystalline mineral glint in cleaved fractures
      const mineral = (ridgeCrest > 0.72 && mid > 0.54) ? (mid - 0.54) * 1.9 : 0;

      const idx = (y * S + x) * 4;
      colImg.data[idx] = clamp(baseR + mineral * 24, 0, 255);
      colImg.data[idx + 1] = clamp(baseG + mineral * 95, 0, 255);
      colImg.data[idx + 2] = clamp(baseB + mineral * 125, 0, 255);
      colImg.data[idx + 3] = 255;

      const bv = clamp(height * 255, 0, 255);
      bmpImg.data[idx] = bv;
      bmpImg.data[idx + 1] = bv;
      bmpImg.data[idx + 2] = bv;
      bmpImg.data[idx + 3] = 255;

      // Wet glassy basalt cleavage planes catch subtle moonlight/biolum sheen
      const rv = clamp((lerp(0.86, 0.34, ridgeCrest * 0.65 + strata * 0.25 + micro * 0.10) + crack * 0.12) * 255, 42, 255);
      rghImg.data[idx] = rv;
      rghImg.data[idx + 1] = rv;
      rghImg.data[idx + 2] = rv;
      rghImg.data[idx + 3] = 255;
    }
  }
  colCtx.putImageData(colImg, 0, 0);
  bmpCtx.putImageData(bmpImg, 0, 0);
  rghCtx.putImageData(rghImg, 0, 0);

  return {
    map: configureTex(colC, { repeatX: 1, repeatY: 1, isColor: true, aniso: maxAniso }),
    bumpMap: configureTex(bmpC, { repeatX: 1, repeatY: 1, isColor: false, aniso: maxAniso }),
    roughnessMap: configureTex(rghC, { repeatX: 1, repeatY: 1, isColor: false, aniso: maxAniso })
  };
}

// Helper: patch any MeshStandardMaterial with a crisp subtle deep-sea Fresnel rim glow so
// dark basalt cliffs, hexagonal columns, obsidian obelisks & ancient arches sculpt out of the abyss!
export function applyAbyssalRimShader(mat, {
  rimColor = new THREE.Color(0x1f7fa6),
  rimStrength = 0.28,
  rimPower = 2.6,
  fogFade = 0.0020
} = {}) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimColor.clone() };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uRimPower = { value: rimPower };
    shader.uniforms.uRimFog = { value: fogFade };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAbyssWPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 abyssWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          abyssWp = instanceMatrix * abyssWp;
        #endif
        abyssWp = modelMatrix * abyssWp;
        vAbyssWPos = abyssWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform float uRimPower;
        uniform float uRimFog;
        varying vec3 vAbyssWPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 abyssVD = normalize(vViewPosition);
        float abyssNdotV = clamp(abs(dot(normalize(normal), abyssVD)), 0.0, 1.0);
        float abyssFres = pow(1.0 - abyssNdotV, uRimPower);
        float abyssDist = length(cameraPosition - vAbyssWPos);
        float abyssHaze = exp(-abyssDist * uRimFog);
        // Subtle vertical depth modulation (strongest in deep trench, graceful fade near surface)
        float abyssDepth = smoothstep(-25.0, -210.0, vAbyssWPos.y);
        totalEmissiveRadiance += uRimColor * abyssFres * uRimStrength * abyssHaze * (0.28 + 0.72 * abyssDepth);`
      );
  };
  mat.customProgramCacheKey = () => `abyssal_rim_${rimColor.getHexString()}_${rimStrength.toFixed(2)}_${rimPower.toFixed(1)}`;
  return mat;
}

// 2. Abyssal basaltic silt floor with subtle tectonic fault veins
export function createFloorTextures(rng, maxAniso = 4) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bmpC = makeCanvas(S, S);
  const rghC = makeCanvas(S, S);
  const emC = makeCanvas(S, S);
  const colCtx = colC.getContext('2d');
  const bmpCtx = bmpC.getContext('2d');
  const rghCtx = rghC.getContext('2d');
  const emCtx = emC.getContext('2d');
  const colImg = colCtx.createImageData(S, S);
  const bmpImg = bmpCtx.createImageData(S, S);
  const rghImg = rghCtx.createImageData(S, S);
  const emImg = emCtx.createImageData(S, S);
  const seed = Math.floor(rng() * 1e6);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const n1 = periodicFbm(u, v, 5, 5, seed, 4);
      const n2 = periodicFbm(u, v, 14, 14, seed + 77, 3);
      // Deep-current ripples
      const ripple = Math.sin((u * 10 + v * 4 + n1 * 1.6) * Math.PI * 2) * 0.5 + 0.5;
      // Sharp tectonic crack vein
      const warp = periodicFbm(u, v, 4, 4, seed + 133, 3);
      const crackWave = Math.abs(Math.sin((u * 3 + v * 2 + warp * 1.8) * Math.PI));
      const crack = Math.pow(clamp(1 - crackWave, 0, 1), 22.0);
      const h = clamp(n1 * 0.5 + ripple * 0.25 + n2 * 0.25 - crack * 0.65, 0, 1);

      const idx = (y * S + x) * 4;
      colImg.data[idx] = clamp(lerp(9, 28, h), 0, 255);
      colImg.data[idx + 1] = clamp(lerp(16, 44, h) + crack * 26, 0, 255);
      colImg.data[idx + 2] = clamp(lerp(28, 66, h) + crack * 50, 0, 255);
      colImg.data[idx + 3] = 255;

      const bv = clamp(h * 255, 0, 255);
      bmpImg.data[idx] = bv;
      bmpImg.data[idx + 1] = bv;
      bmpImg.data[idx + 2] = bv;
      bmpImg.data[idx + 3] = 255;

      const rv = clamp(lerp(0.9, 0.42, n2 * 0.7 + crack * 0.5) * 255, 60, 255);
      rghImg.data[idx] = rv;
      rghImg.data[idx + 1] = rv;
      rghImg.data[idx + 2] = rv;
      rghImg.data[idx + 3] = 255;

      // Very faint cold turquoise mineral seepage inside the deepest cracks
      emImg.data[idx] = clamp(crack * 20, 0, 255);
      emImg.data[idx + 1] = clamp(crack * 185, 0, 255);
      emImg.data[idx + 2] = clamp(crack * 215, 0, 255);
      emImg.data[idx + 3] = 255;
    }
  }
  colCtx.putImageData(colImg, 0, 0);
  bmpCtx.putImageData(bmpImg, 0, 0);
  rghCtx.putImageData(rghImg, 0, 0);
  emCtx.putImageData(emImg, 0, 0);

  return {
    map: configureTex(colC, { repeatX: 18, repeatY: 6, isColor: true, aniso: maxAniso }),
    bumpMap: configureTex(bmpC, { repeatX: 18, repeatY: 6, isColor: false, aniso: maxAniso }),
    roughnessMap: configureTex(rghC, { repeatX: 18, repeatY: 6, isColor: false, aniso: maxAniso }),
    emissiveMap: configureTex(emC, { repeatX: 18, repeatY: 6, isColor: true, aniso: maxAniso })
  };
}

// 3. Cyclopean ancient monolith stone with carved ashlar seams, geometric glyphs & cyan veins
export function createMonolithTextures(rng, maxAniso = 4) {
  const W = 512, H = 1024;
  const colC = makeCanvas(W, H);
  const bmpC = makeCanvas(W, H);
  const emC = makeCanvas(W, H);
  const rghC = makeCanvas(W, H);
  const cCtx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const eCtx = emC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  // Base weathered dark diorite / blue-obsidian stone
  cCtx.fillStyle = '#151f2d';
  cCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, W, H);

  // Cyclopean ashlar stone block courses + mottling
  const rows = 14;
  const rowH = H / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = r % 2 === 0 ? 3 : 4;
    const colW = W / cols;
    for (let c = 0; c < cols; c++) {
      const shade = 20 + Math.floor(rng() * 18);
      const bTint = shade + 14 + Math.floor(rng() * 12);
      const gTint = shade + 8 + Math.floor(rng() * 8);
      cCtx.fillStyle = `rgb(${shade},${gTint},${bTint})`;
      cCtx.fillRect(c * colW + 2, y + 2, colW - 4, rowH - 4);

      const bv = 128 + Math.floor((rng() - 0.5) * 42);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(c * colW + 3, y + 3, colW - 6, rowH - 6);

      const rv = 110 + Math.floor(rng() * 80);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(c * colW + 2, y + 2, colW - 4, rowH - 4);
    }
    // Deep recessed mortar course line
    cCtx.fillStyle = '#080e16';
    cCtx.fillRect(0, y, W, 3);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, y, W, 4);
  }

  // Vertical weathering streaks & pitting
  for (let i = 0; i < 420; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const lw = 1 + rng() * 5;
    const lh = 8 + rng() * 85;
    cCtx.fillStyle = rng() > 0.5 ? 'rgba(6,12,20,0.28)' : 'rgba(56,88,118,0.12)';
    cCtx.fillRect(x, y, lw, lh);
    bCtx.fillStyle = rng() > 0.5 ? 'rgba(40,40,40,0.22)' : 'rgba(190,190,190,0.12)';
    bCtx.fillRect(x, y, lw, lh * 0.6);
  }

  // Recessed carved framing channels & central abyssal glyph spine
  const drawCarveLine = (x1, y1, x2, y2, width, glow = 1.0) => {
    // Stone groove shadow
    cCtx.strokeStyle = '#09141f';
    cCtx.lineWidth = width + 5;
    cCtx.beginPath(); cCtx.moveTo(x1, y1); cCtx.lineTo(x2, y2); cCtx.stroke();
    bCtx.strokeStyle = '#101010';
    bCtx.lineWidth = width + 6;
    bCtx.beginPath(); bCtx.moveTo(x1, y1); bCtx.lineTo(x2, y2); bCtx.stroke();
    rCtx.strokeStyle = '#282828';
    rCtx.lineWidth = width + 4;
    rCtx.beginPath(); rCtx.moveTo(x1, y1); rCtx.lineTo(x2, y2); rCtx.stroke();

    // Glowing turquoise-cyan mineral inlay
    const gCol = `rgba(38, 244, 232, ${clamp(glow, 0, 1)})`;
    eCtx.strokeStyle = gCol;
    eCtx.lineWidth = width;
    eCtx.lineCap = 'square';
    eCtx.beginPath(); eCtx.moveTo(x1, y1); eCtx.lineTo(x2, y2); eCtx.stroke();

    // Inner bright core
    eCtx.strokeStyle = `rgba(180, 255, 255, ${clamp(glow * 0.85, 0, 1)})`;
    eCtx.lineWidth = Math.max(1.2, width * 0.42);
    eCtx.beginPath(); eCtx.moveTo(x1, y1); eCtx.lineTo(x2, y2); eCtx.stroke();

    // Slight tinted reflection in albedo
    cCtx.strokeStyle = `rgba(48, 175, 195, ${0.45 * glow})`;
    cCtx.lineWidth = width;
    cCtx.beginPath(); cCtx.moveTo(x1, y1); cCtx.lineTo(x2, y2); cCtx.stroke();
  };

  // Outer stepped border circuits
  drawCarveLine(44, 20, 44, H - 20, 4, 0.85);
  drawCarveLine(W - 44, 20, W - 44, H - 20, 4, 0.85);
  drawCarveLine(76, 80, 76, H - 80, 2.2, 0.65);
  drawCarveLine(W - 76, 80, W - 76, H - 80, 2.2, 0.65);

  // Central double spine conduit
  drawCarveLine(W * 0.5 - 12, 30, W * 0.5 - 12, H - 30, 3.0, 0.9);
  drawCarveLine(W * 0.5 + 12, 30, W * 0.5 + 12, H - 30, 3.0, 0.9);

  // Ancient geometric stepped chevrons & concentric rune sigils along the shaft
  for (let i = 0; i < 6; i++) {
    const cy = 96 + i * 165;
    const span = 128;
    // Chevron bracket pointing up/down
    drawCarveLine(W * 0.5 - span, cy + 44, W * 0.5, cy - 34, 3.6, 0.95);
    drawCarveLine(W * 0.5 + span, cy + 44, W * 0.5, cy - 34, 3.6, 0.95);
    drawCarveLine(W * 0.5 - span * 0.65, cy + 72, W * 0.5, cy + 18, 2.4, 0.72);
    drawCarveLine(W * 0.5 + span * 0.65, cy + 72, W * 0.5, cy + 18, 2.4, 0.72);

    // Side branching circuit runes
    drawCarveLine(44, cy + 44, W * 0.5 - span, cy + 44, 2.4, 0.75);
    drawCarveLine(W - 44, cy + 44, W * 0.5 + span, cy + 44, 2.4, 0.75);

    // Circular/diamond glyph medallion at alternating bands
    if (i % 2 === 0) {
      eCtx.strokeStyle = 'rgba(55, 248, 238, 0.95)';
      eCtx.lineWidth = 4;
      eCtx.beginPath();
      eCtx.arc(W * 0.5, cy + 18, 34, 0, Math.PI * 2);
      eCtx.stroke();
      bCtx.strokeStyle = '#141414';
      bCtx.lineWidth = 8;
      bCtx.beginPath();
      bCtx.arc(W * 0.5, cy + 18, 34, 0, Math.PI * 2);
      bCtx.stroke();
      eCtx.fillStyle = 'rgba(180, 255, 255, 0.92)';
      eCtx.beginPath();
      eCtx.arc(W * 0.5, cy + 18, 9, 0, Math.PI * 2);
      eCtx.fill();
    } else {
      // Inscribed diamond & horizontal bar rune
      drawCarveLine(W * 0.5, cy - 18, W * 0.5 + 32, cy + 14, 3.0, 0.9);
      drawCarveLine(W * 0.5 + 32, cy + 14, W * 0.5, cy + 46, 3.0, 0.9);
      drawCarveLine(W * 0.5, cy + 46, W * 0.5 - 32, cy + 14, 3.0, 0.9);
      drawCarveLine(W * 0.5 - 32, cy + 14, W * 0.5, cy - 18, 3.0, 0.9);
      drawCarveLine(W * 0.5 - 52, cy + 14, W * 0.5 + 52, cy + 14, 2.2, 0.78);
    }

    // Small tick glyphs along margins
    for (let k = -2; k <= 2; k++) {
      const ty = cy + k * 24;
      if (ty > 30 && ty < H - 30) {
        drawCarveLine(44, ty, 64, ty, 1.8, 0.55);
        drawCarveLine(W - 44, ty, W - 64, ty, 1.8, 0.55);
      }
    }
  }

  // Organic mineral fracture veins cutting across weathered blocks
  for (let v = 0; v < 9; v++) {
    let px = rng() * W;
    let py = rng() * H;
    for (let seg = 0; seg < 10; seg++) {
      const nx = clamp(px + (rng() - 0.5) * 62, 6, W - 6);
      const ny = clamp(py + (rng() - 0.25) * 70, 6, H - 6);
      drawCarveLine(px, py, nx, ny, 1.6 + rng() * 1.4, 0.48 + rng() * 0.45);
      px = nx;
      py = ny;
    }
  }

  // Soft bloom-like glow halo baked slightly into emissive map
  const glowC = makeCanvas(W, H);
  const gCtx = glowC.getContext('2d');
  gCtx.drawImage(emC, 0, 0);
  gCtx.globalCompositeOperation = 'lighter';
  gCtx.filter = 'blur(5px)';
  gCtx.globalAlpha = 0.55;
  gCtx.drawImage(emC, 0, 0);
  gCtx.filter = 'none';
  gCtx.globalAlpha = 1;

  return {
    map: configureTex(colC, { repeatX: 1, repeatY: 1, isColor: true, aniso: maxAniso }),
    bumpMap: configureTex(bmpC, { repeatX: 1, repeatY: 1, isColor: false, aniso: maxAniso }),
    roughnessMap: configureTex(rghC, { repeatX: 1, repeatY: 1, isColor: false, aniso: maxAniso }),
    emissiveMap: configureTex(glowC, { repeatX: 1, repeatY: 1, isColor: true, aniso: maxAniso })
  };
}

// 4. Deep-sea industrial anchor caisson plating & riveted titanium concrete
export function createCaissonTextures(rng, maxAniso = 4) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bmpC = makeCanvas(S, S);
  const rghC = makeCanvas(S, S);
  const emC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const rCtx = rghC.getContext('2d');
  const eCtx = emC.getContext('2d');

  // Heavy marine reinforced concrete/titanium dark slate base
  cCtx.fillStyle = '#25313e';
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#a0a0a0';
  rCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  // Heavy bolted armor plate grid
  const step = 128;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const d = Math.floor((rng() - 0.5) * 16);
      cCtx.fillStyle = `rgb(${39 + d},${52 + d},${66 + d})`;
      cCtx.fillRect(x + 3, y + 3, step - 6, step - 6);

      const bv = 135 + Math.floor((rng() - 0.5) * 24);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 4, y + 4, step - 8, step - 8);

      const rv = 90 + Math.floor(rng() * 65);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 3, y + 3, step - 6, step - 6);

      // Corner rivets
      cCtx.fillStyle = '#566879';
      bCtx.fillStyle = '#dcdcdc';
      for (const rx of [x + 12, x + step - 12]) {
        for (const ry of [y + 12, y + step - 12]) {
          cCtx.beginPath(); cCtx.arc(rx, ry, 3.2, 0, Math.PI * 2); cCtx.fill();
          bCtx.beginPath(); bCtx.arc(rx, ry, 3.2, 0, Math.PI * 2); bCtx.fill();
        }
      }
      // Mid-seam rivets
      for (let m = 32; m < step; m += 32) {
        cCtx.beginPath(); cCtx.arc(x + m, y + 10, 2.2, 0, Math.PI * 2); cCtx.fill();
        cCtx.beginPath(); cCtx.arc(x + m, y + step - 10, 2.2, 0, Math.PI * 2); cCtx.fill();
      }
    }
  }

  // Deep-sea rust/silt streaks running down
  for (let i = 0; i < 160; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const w = 1.5 + rng() * 5;
    const h = 22 + rng() * 95;
    cCtx.fillStyle = rng() > 0.45 ? 'rgba(18, 28, 36, 0.34)' : 'rgba(62, 74, 62, 0.16)';
    cCtx.fillRect(x, y, w, h);
  }

  // Muted marine hazard chevron band near lower seam
  const bandY = 398;
  cCtx.save();
  cCtx.beginPath();
  cCtx.rect(0, bandY, S, 26);
  cCtx.clip();
  cCtx.fillStyle = '#182026';
  cCtx.fillRect(0, bandY, S, 26);
  cCtx.fillStyle = '#c88c2c';
  for (let x = -40; x < S + 40; x += 48) {
    cCtx.beginPath();
    cCtx.moveTo(x, bandY + 26);
    cCtx.lineTo(x + 22, bandY + 26);
    cCtx.lineTo(x + 38, bandY);
    cCtx.lineTo(x + 16, bandY);
    cCtx.closePath();
    cCtx.fill();
  }
  cCtx.restore();

  // Pressure port windows / illuminated engineering strip slots
  for (let x = 24; x < S; x += 128) {
    cCtx.fillStyle = '#0d1924';
    cCtx.fillRect(x, 196, 80, 14);
    eCtx.fillStyle = '#4adfff';
    eCtx.fillRect(x + 4, 199, 72, 8);
    // Tiny warm amber corner status dots
    eCtx.fillStyle = '#ffaa38';
    eCtx.fillRect(x + 6, 36, 10, 6);
    eCtx.fillRect(x + 64, 36, 10, 6);
  }

  // Recessed groove lines for sharp edges
  cCtx.strokeStyle = '#0d141c';
  cCtx.lineWidth = 4;
  bCtx.strokeStyle = '#202020';
  bCtx.lineWidth = 5;
  for (let k = 0; k <= S; k += step) {
    cCtx.beginPath(); cCtx.moveTo(0, k); cCtx.lineTo(S, k); cCtx.stroke();
    cCtx.beginPath(); cCtx.moveTo(k, 0); cCtx.lineTo(k, S); cCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, k); bCtx.lineTo(S, k); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(k, 0); bCtx.lineTo(k, S); bCtx.stroke();
  }

  return {
    map: configureTex(colC, { repeatX: 2, repeatY: 2, isColor: true, aniso: maxAniso }),
    bumpMap: configureTex(bmpC, { repeatX: 2, repeatY: 2, isColor: false, aniso: maxAniso }),
    roughnessMap: configureTex(rghC, { repeatX: 2, repeatY: 2, isColor: false, aniso: maxAniso }),
    emissiveMap: configureTex(emC, { repeatX: 2, repeatY: 2, isColor: true, aniso: maxAniso })
  };
}

// 5. Braided helical steel wire-rope cable texture
export function createCableTextures(maxAniso = 4) {
  const S = 256;
  const colC = makeCanvas(S, S);
  const bmpC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');

  cCtx.fillStyle = '#3a4a59';
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, S, S);

  for (let i = -S; i < S * 2; i += 24) {
    const gradC = cCtx.createLinearGradient(i, 0, i + 24, 24);
    gradC.addColorStop(0, '#1e2833');
    gradC.addColorStop(0.5, '#7c94aa');
    gradC.addColorStop(1, '#1e2833');
    cCtx.strokeStyle = gradC;
    cCtx.lineWidth = 14;
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i + S, S);
    cCtx.stroke();

    bCtx.strokeStyle = '#ececec';
    bCtx.lineWidth = 9;
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + S, S);
    bCtx.stroke();
    bCtx.strokeStyle = '#181818';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(i + 12, 0);
    bCtx.lineTo(i + S + 12, S);
    bCtx.stroke();
  }

  return {
    map: configureTex(colC, { repeatX: 28, repeatY: 1, isColor: true, aniso: maxAniso }),
    bumpMap: configureTex(bmpC, { repeatX: 28, repeatY: 1, isColor: false, aniso: maxAniso })
  };
}

// 6. Custom animated GLSL ShaderMaterial for pulsing turquoise-cyan bioluminescent mineral veins & runes
export function createBiolumVeinMaterial({
  baseColor = new THREE.Color(0x0b9fa8),
  peakColor = new THREE.Color(0x5afff6),
  pulseSpeed = 0.65,
  spatialFreq = 0.045,
  intensity = 2.1,
  additive = false
} = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: baseColor.clone() },
    uPeakColor: { value: peakColor.clone() },
    uSpeed: { value: pulseSpeed },
    uFreq: { value: spatialFreq },
    uIntensity: { value: intensity }
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #endif
        vWorldPos = wp.xyz;
        mat3 nm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          nm = nm * mat3(instanceMatrix);
        #endif
        vNormal = normalize(nm * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uPeakColor;
      uniform float uSpeed;
      uniform float uFreq;
      uniform float uIntensity;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(abs(dot(normalize(vNormal), viewDir)), 0.0, 1.0);
        float fres = pow(1.0 - ndotv, 1.8);

        // Slow hypnotic traveling mineral wave along world Z and Y
        float phaseA = sin(vWorldPos.y * uFreq * 1.4 - uTime * uSpeed * 1.3 + vWorldPos.z * uFreq * 0.65);
        float phaseB = sin(vWorldPos.z * uFreq * 0.42 - uTime * uSpeed * 0.7 + vWorldPos.x * uFreq * 0.5);
        float pulse = smoothstep(-0.35, 0.92, phaseA * 0.62 + phaseB * 0.38);

        // Crisp center-core luminance across vein strip
        float core = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float coreMask = smoothstep(0.0, 0.85, core);

        vec3 col = mix(uBaseColor, uPeakColor, pulse * 0.78 + coreMask * 0.35);
        float gain = uIntensity * (0.42 + 0.78 * pulse + 0.32 * fres) * (0.65 + 0.55 * coreMask);
        // Gentle underwater distance attenuation matching dark trench feel
        float d = length(cameraPosition - vWorldPos);
        float haze = exp(-d * 0.0014);
        gl_FragColor = vec4(col * gain * (0.35 + 0.65 * haze), 1.0);
      }
    `,
    transparent: additive,
    depthWrite: !additive,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false
  });
}

// 7. Soft volumetric additive floodlight beam shader for anchor caissons
export function createFloodBeamMaterial(color = new THREE.Color(0x5ae8ff)) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: color.clone() },
      uStrength: { value: 0.24 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewPos = cameraPosition - wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewPos;

      void main() {
        vec3 vd = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalW), vd)), 1.65);
        // vUv.y = 0 at narrow emitter tip, 1 at far wide end
        float along = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.75);
        float shimmer = 0.88 + 0.12 * sin(vUv.y * 12.0 - uTime * 0.9 + vUv.x * 6.283);
        float alpha = edge * along * shimmer * uStrength;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
}

// 8. Obsidian dark volcanic glass material with subtle cyan Fresnel rim glow
export function createObsidianMaterial(rng, maxAniso = 4) {
  const S = 256;
  const colC = makeCanvas(S, S);
  const bmpC = makeCanvas(S, S);
  const emC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const eCtx = emC.getContext('2d');

  cCtx.fillStyle = '#0c1622';
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  // Subtle conchoidal glassy ripples
  for (let i = 0; i < 42; i++) {
    const cx = rng() * S;
    const cy = rng() * S;
    const r = 14 + rng() * 58;
    const gr = cCtx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    gr.addColorStop(0, 'rgba(38, 72, 102, 0.18)');
    gr.addColorStop(1, 'rgba(8, 12, 20, 0)');
    cCtx.fillStyle = gr;
    cCtx.beginPath(); cCtx.arc(cx, cy, r, 0, Math.PI * 2); cCtx.fill();

    const br = bCtx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
    br.addColorStop(0, 'rgba(210,210,210,0.16)');
    br.addColorStop(1, 'rgba(60,60,60,0)');
    bCtx.fillStyle = br;
    bCtx.beginPath(); bCtx.arc(cx, cy, r, 0, Math.PI * 2); bCtx.fill();
  }

  // Sharp hairline turquoise obsidian fracture lines
  for (let k = 0; k < 6; k++) {
    const x0 = 28 + rng() * (S - 56);
    eCtx.strokeStyle = 'rgba(42, 240, 232, 0.85)';
    eCtx.lineWidth = 2.0;
    eCtx.beginPath();
    eCtx.moveTo(x0, 0);
    let x = x0;
    for (let y = 32; y <= S; y += 32) {
      x += (rng() - 0.5) * 18;
      eCtx.lineTo(x, y);
    }
    eCtx.stroke();
  }

  // Horizontal ancient ring rune bands
  for (const ry of [64, 128, 192]) {
    eCtx.strokeStyle = 'rgba(88, 250, 255, 0.72)';
    eCtx.lineWidth = 2.4;
    eCtx.beginPath(); eCtx.moveTo(0, ry); eCtx.lineTo(S, ry); eCtx.stroke();
  }

  return new THREE.MeshStandardMaterial({
    map: configureTex(colC, { repeatX: 1, repeatY: 2, isColor: true, aniso: maxAniso }),
    bumpMap: configureTex(bmpC, { repeatX: 1, repeatY: 2, isColor: false, aniso: maxAniso }),
    bumpScale: 0.45,
    emissive: new THREE.Color(0x28f2e8),
    emissiveMap: configureTex(emC, { repeatX: 1, repeatY: 2, isColor: true, aniso: maxAniso }),
    emissiveIntensity: 0.95,
    metalness: 0.86,
    roughness: 0.22,
    envMapIntensity: 1.5
  });
}

// Unused import sanity check marker (noise functions available for future texture variants)
export { fbm2, ridged2 };
