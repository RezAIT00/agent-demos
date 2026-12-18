import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, clamp = false, aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

// High-detail Blade-Runner-meets-BioShock tower window grid textures
export function createTowerWindowTextures(rng, variant = 'amber') {
  const W = 512;
  const H = 1024;
  const colC = makeCanvas(W, H);
  const emC = makeCanvas(W, H);
  const roughC = makeCanvas(W, H);
  const bumpC = makeCanvas(W, H);

  const cCtx = colC.getContext('2d');
  const eCtx = emC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  // Dark weathered titanium structural frame base
  cCtx.fillStyle = '#1f2833';
  cCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#999999';
  rCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, W, H);

  // Subtle vertical metal paneling streaks
  for (let i = 0; i < 64; i++) {
    const x = i * (W / 64);
    const shade = 26 + Math.floor(rng() * 18);
    cCtx.fillStyle = `rgb(${shade},${shade + 7},${shade + 14})`;
    cCtx.fillRect(x, 0, W / 64 - 1, H);
  }

  const rows = 44;
  const cols = 16;
  const cellH = H / rows;
  const cellW = W / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * cellH;
    // Heavy mechanical / structural bulkhead bands every ~7 floors
    const isMechBand = (r % 9 === 0) || (r % 9 === 4 && rng() < 0.4);
    if (isMechBand) {
      cCtx.fillStyle = '#2d3744';
      cCtx.fillRect(0, y, W, cellH);
      cCtx.fillStyle = '#141a21';
      cCtx.fillRect(0, y + cellH * 0.15, W, 3);
      cCtx.fillRect(0, y + cellH * 0.82, W, 3);
      bCtx.fillStyle = '#f0f0f0';
      bCtx.fillRect(0, y, W, cellH);
      rCtx.fillStyle = '#707070';
      rCtx.fillRect(0, y, W, cellH);

      // Louver slats + occasional warning strip LED band
      const hasStrip = rng() < 0.42;
      if (hasStrip) {
        const stripCol = variant === 'cyan'
          ? (rng() < 0.7 ? '#1fe4ff' : '#ffaa38')
          : (rng() < 0.72 ? '#ff9d2e' : '#1fe4ff');
        eCtx.fillStyle = stripCol;
        eCtx.fillRect(0, y + cellH * 0.46, W, 2.5);
        cCtx.fillStyle = stripCol;
        cCtx.fillRect(0, y + cellH * 0.46, W, 2.5);
        // Segmented gaps so it looks engineered
        eCtx.fillStyle = '#000000';
        for (let k = 0; k < cols; k += 2) {
          eCtx.fillRect(k * cellW + cellW * 0.82, y + cellH * 0.42, cellW * 0.25, cellH * 0.22);
        }
      }
      // Small brass/steel rivet dots
      bCtx.fillStyle = '#ffffff';
      for (let x = 8; x < W; x += 24) {
        bCtx.fillRect(x, y + 4, 2, 2);
        bCtx.fillRect(x, y + cellH - 6, 2, 2);
      }
      continue;
    }

    // Whole floor cluster probability for cohesive architecture
    const floorDensity = 0.28 + rng() * 0.56;
    const isOfficeCyan = (variant === 'cyan' ? rng() < 0.55 : rng() < 0.2);

    for (let c = 0; c < cols; c++) {
      const x = c * cellW;
      const padX = 3.5;
      const padY = 4.2;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      // Recessed dark window pane
      cCtx.fillStyle = '#0c141c';
      cCtx.fillRect(x + padX, y + padY, ww, wh);
      bCtx.fillStyle = '#404040';
      bCtx.fillRect(x + padX, y + padY, ww, wh);
      rCtx.fillStyle = '#262626';
      rCtx.fillRect(x + padX, y + padY, ww, wh);

      const lit = rng() < floorDensity;
      if (lit) {
        const bright = 0.48 + rng() * 0.52;
        let rr, gg, bb;
        if (isOfficeCyan || rng() < 0.14) {
          if (rng() < 0.65) {
            // Crisp cyan-aqua interior
            rr = Math.round(45 * bright);
            gg = Math.round(215 * bright);
            bb = Math.round(255 * bright);
          } else {
            // Cool pale ice-white
            rr = Math.round(180 * bright);
            gg = Math.round(230 * bright);
            bb = Math.round(255 * bright);
          }
        } else {
          // Warm gold / amber / sodium habitat interior
          const t = rng();
          if (t < 0.45) {
            rr = Math.round(255 * bright);
            gg = Math.round(186 * bright);
            bb = Math.round(78 * bright);
          } else if (t < 0.8) {
            rr = Math.round(255 * bright);
            gg = Math.round(145 * bright);
            bb = Math.round(48 * bright);
          } else {
            rr = Math.round(255 * bright);
            gg = Math.round(224 * bright);
            bb = Math.round(158 * bright);
          }
        }
        const grad = eCtx.createLinearGradient(x + padX, y + padY, x + padX, y + padY + wh);
        grad.addColorStop(0, `rgb(${Math.min(255, rr + 25)},${Math.min(255, gg + 20)},${Math.min(255, bb + 15)})`);
        grad.addColorStop(0.65, `rgb(${rr},${gg},${bb})`);
        grad.addColorStop(1, `rgb(${Math.round(rr * 0.45)},${Math.round(gg * 0.42)},${Math.round(bb * 0.4)})`);
        eCtx.fillStyle = grad;
        eCtx.fillRect(x + padX, y + padY, ww, wh);
        cCtx.fillStyle = `rgba(${rr},${gg},${bb},0.85)`;
        cCtx.fillRect(x + padX, y + padY, ww, wh);

        // Occasional horizontal blind / silhouette divider for rich interior realism
        if (rng() < 0.42) {
          eCtx.fillStyle = 'rgba(0,0,0,0.48)';
          const bh = wh * (0.2 + rng() * 0.3);
          eCtx.fillRect(x + padX, y + padY + wh - bh, ww, bh);
        }
        if (rng() < 0.55) {
          eCtx.fillStyle = 'rgba(0,0,0,0.38)';
          eCtx.fillRect(x + padX + ww * 0.48, y + padY, 2, wh);
        }
      }
    }
    // Floor slab ledge highlight
    cCtx.fillStyle = '#36414f';
    cCtx.fillRect(0, y, W, 2.5);
  }

  // Subtle vertical grime/water-stain streaks
  for (let i = 0; i < 40; i++) {
    const sx = rng() * W;
    const sw = 2 + rng() * 9;
    const grad = cCtx.createLinearGradient(sx, 0, sx, H);
    grad.addColorStop(0, 'rgba(6, 12, 18, 0.35)');
    grad.addColorStop(0.5, 'rgba(10, 18, 22, 0.12)');
    grad.addColorStop(1, 'rgba(6, 10, 16, 0.40)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(sx, 0, sw, H);
  }

  return {
    map: finalizeTexture(colC, { srgb: true }),
    emissiveMap: finalizeTexture(emC, { srgb: true }),
    roughnessMap: finalizeTexture(roughC, { srgb: false }),
    bumpMap: finalizeTexture(bumpC, { srgb: false })
  };
}

// Heavy riveted titanium / dark gunmetal pressure hull plates
export function createHullTextures(rng, tint = 'titanium') {
  const S = 512;
  const colC = makeCanvas(S, S);
  const bumpC = makeCanvas(S, S);
  const roughC = makeCanvas(S, S);

  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  const base = tint === 'brass'
    ? [102, 79, 50]
    : tint === 'basalt'
      ? [34, 36, 40]
      : [60, 70, 82];

  cCtx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = tint === 'brass' ? '#6e6e6e' : '#858585';
  rCtx.fillRect(0, 0, S, S);

  const plateRows = 8;
  const plateCols = 4;
  const ph = S / plateRows;
  const pw = S / plateCols;

  for (let r = 0; r < plateRows; r++) {
    const offset = (r % 2) * (pw * 0.5);
    for (let c = -1; c <= plateCols; c++) {
      const x = c * pw + offset;
      const y = r * ph;
      const delta = Math.round((rng() - 0.5) * 20);
      const rr = Math.max(8, Math.min(255, base[0] + delta));
      const gg = Math.max(8, Math.min(255, base[1] + delta));
      const bb = Math.max(8, Math.min(255, base[2] + delta + (tint === 'titanium' ? 2 : 0)));
      cCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
      cCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      const bv = 135 + Math.round((rng() - 0.5) * 35);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      const rv = (tint === 'brass' ? 95 : 120) + Math.round((rng() - 0.5) * 45);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      // Seam recess
      cCtx.strokeStyle = 'rgba(8,10,14,0.85)';
      cCtx.lineWidth = 3;
      cCtx.strokeRect(x + 1.5, y + 1.5, pw - 3, ph - 3);
      bCtx.strokeStyle = '#1d1d1d';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(x + 1.5, y + 1.5, pw - 3, ph - 3);

      // Crisp rivet rows around each plate edge
      for (let rx = x + 10; rx < x + pw - 8; rx += 16) {
        for (const ry of [y + 8, y + ph - 8]) {
          cCtx.fillStyle = 'rgba(180,195,210,0.32)';
          cCtx.beginPath(); cCtx.arc(rx, ry, 2.0, 0, Math.PI * 2); cCtx.fill();
          bCtx.fillStyle = '#f2f2f2';
          bCtx.beginPath(); bCtx.arc(rx, ry, 2.2, 0, Math.PI * 2); bCtx.fill();
        }
      }
      for (let ry = y + 20; ry < y + ph - 14; ry += 16) {
        for (const rx of [x + 8, x + pw - 8]) {
          cCtx.fillStyle = 'rgba(180,195,210,0.32)';
          cCtx.beginPath(); cCtx.arc(rx, ry, 2.0, 0, Math.PI * 2); cCtx.fill();
          bCtx.fillStyle = '#f2f2f2';
          bCtx.beginPath(); bCtx.arc(rx, ry, 2.2, 0, Math.PI * 2); bCtx.fill();
        }
      }
    }
  }

  // Brushed noise & subtle vertical rust/mineral streaks
  for (let i = 0; i < 600; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 6 + rng() * 32;
    cCtx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    cCtx.fillRect(x, y, len, 1.2);
  }
  for (let i = 0; i < 28; i++) {
    const x = rng() * S;
    const w = 2 + rng() * 7;
    const g = cCtx.createLinearGradient(x, 0, x, S * (0.4 + rng() * 0.6));
    const rustCol = tint === 'brass' ? '20, 62, 54' : '64, 42, 24'; // verdigris on brass, rust on titanium
    g.addColorStop(0, `rgba(${rustCol}, 0.28)`);
    g.addColorStop(1, `rgba(${rustCol}, 0.0)`);
    cCtx.fillStyle = g;
    cCtx.fillRect(x, 0, w, S);
  }

  return {
    map: finalizeTexture(colC, { repeatX: 2, repeatY: 2, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 2, repeatY: 2, srgb: false }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 2, srgb: false })
  };
}

// Industrial pipe striping & glowing expansion band texture
export function createPipeTextures(colorHex = '#ff6a18') {
  const W = 512;
  const H = 256;
  const colC = makeCanvas(W, H);
  const emC = makeCanvas(W, H);
  const cCtx = colC.getContext('2d');
  const eCtx = emC.getContext('2d');

  cCtx.fillStyle = '#252d36';
  cCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, W, H);

  // Glowing pressurized longitudinal core stripes
  const bands = [0.22, 0.50, 0.78];
  for (const b of bands) {
    const by = b * H;
    const grad = eCtx.createLinearGradient(0, by - 16, 0, by + 16);
    grad.addColorStop(0, '#000000');
    grad.addColorStop(0.32, colorHex);
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.68, colorHex);
    grad.addColorStop(1, '#000000');
    eCtx.fillStyle = grad;
    eCtx.fillRect(0, by - 16, W, 32);

    cCtx.fillStyle = colorHex;
    cCtx.fillRect(0, by - 10, W, 20);
  }

  // Dark bolted cage ribs across the glowing glass pipe jacket
  cCtx.fillStyle = '#1b222a';
  eCtx.fillStyle = '#000000';
  for (let x = 0; x < W; x += 64) {
    cCtx.fillRect(x, 0, 12, H);
    eCtx.fillRect(x, 0, 12, H);
    // Hazard chevrons near collars
    if ((x / 64) % 2 === 0) {
      cCtx.fillStyle = '#d49a1e';
      cCtx.fillRect(x + 12, 0, 5, H);
      cCtx.fillStyle = '#1b222a';
    }
  }

  return {
    map: finalizeTexture(colC, { repeatX: 6, repeatY: 1, srgb: true }),
    emissiveMap: finalizeTexture(emC, { repeatX: 6, repeatY: 1, srgb: true })
  };
}

// Interior golden plaza/botanical floor texture for inside geodesic domes
export function createInteriorParkTexture(rng) {
  const S = 512;
  const colC = makeCanvas(S, S);
  const emC = makeCanvas(S, S);
  const cCtx = colC.getContext('2d');
  const eCtx = emC.getContext('2d');

  cCtx.fillStyle = '#243a2e';
  cCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#141008';
  eCtx.fillRect(0, 0, S, S);

  const cx = S / 2;
  const cy = S / 2;
  // Concentric warm promenade rings & glowing pools
  const rings = [
    { r: S * 0.48, c: '#354839', e: '#1b1408' },
    { r: S * 0.42, c: '#b88644', e: '#784f18' },
    { r: S * 0.36, c: '#1f4232', e: '#0f2419' },
    { r: S * 0.25, c: '#d89b44', e: '#c48328' },
    { r: S * 0.18, c: '#26a8b8', e: '#148ea0' },
    { r: S * 0.10, c: '#ffe09b', e: '#ffbe55' }
  ];
  for (const rg of rings) {
    cCtx.fillStyle = rg.c;
    cCtx.beginPath(); cCtx.arc(cx, cy, rg.r, 0, Math.PI * 2); cCtx.fill();
    eCtx.fillStyle = rg.e;
    eCtx.beginPath(); eCtx.arc(cx, cy, rg.r, 0, Math.PI * 2); eCtx.fill();
  }

  // Radial golden promenade spokes
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cCtx.strokeStyle = '#ffd27a';
    cCtx.lineWidth = 6;
    cCtx.beginPath();
    cCtx.moveTo(cx + Math.cos(a) * S * 0.1, cy + Math.sin(a) * S * 0.1);
    cCtx.lineTo(cx + Math.cos(a) * S * 0.46, cy + Math.sin(a) * S * 0.46);
    cCtx.stroke();

    eCtx.strokeStyle = '#ffb845';
    eCtx.lineWidth = 6;
    eCtx.beginPath();
    eCtx.moveTo(cx + Math.cos(a) * S * 0.1, cy + Math.sin(a) * S * 0.1);
    eCtx.lineTo(cx + Math.cos(a) * S * 0.46, cy + Math.sin(a) * S * 0.46);
    eCtx.stroke();
  }

  // Warm streetlamps dots around terraces
  for (let i = 0; i < 72; i++) {
    const a = rng() * Math.PI * 2;
    const rad = S * (0.12 + rng() * 0.34);
    eCtx.fillStyle = '#ffe5a3';
    eCtx.beginPath();
    eCtx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 2.5, 0, Math.PI * 2);
    eCtx.fill();
  }

  return {
    map: finalizeTexture(colC, { srgb: true, clamp: true }),
    emissiveMap: finalizeTexture(emC, { srgb: true, clamp: true })
  };
}

// Razor-sharp holographic signage CanvasTexture
export function createSignTexture({
  title,
  subtitle = '',
  code = 'SEC-03',
  accent = '#28f0ff',
  secondary = '#ffaa38',
  bgAlpha = 0.72
}) {
  const W = 1024;
  const H = 320;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, W, H);

  // Dark translucent glass-holo backing panel with beveled corners
  const pad = 18;
  const cut = 34;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pad + cut, pad);
  ctx.lineTo(W - pad - cut, pad);
  ctx.lineTo(W - pad, pad + cut);
  ctx.lineTo(W - pad, H - pad - cut);
  ctx.lineTo(W - pad - cut, H - pad);
  ctx.lineTo(pad + cut, H - pad);
  ctx.lineTo(pad, H - pad - cut);
  ctx.lineTo(pad, pad + cut);
  ctx.closePath();

  const bgGrad = ctx.createLinearGradient(0, pad, 0, H - pad);
  bgGrad.addColorStop(0, `rgba(4, 18, 28, ${bgAlpha})`);
  bgGrad.addColorStop(0.5, `rgba(3, 12, 22, ${bgAlpha + 0.1})`);
  bgGrad.addColorStop(1, `rgba(5, 16, 26, ${bgAlpha})`);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Outer glowing border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.stroke();

  // Subtle inner hairline frame
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Scanlines inside clip
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let y = pad; y < H - pad; y += 6) {
    ctx.fillRect(pad, y, W - pad * 2, 2);
  }
  ctx.restore();

  // Top telemetry bar & chevron markers
  ctx.fillStyle = secondary;
  ctx.fillRect(54, 42, 130, 8);
  ctx.fillStyle = accent;
  ctx.fillRect(194, 42, 520, 4);
  ctx.font = 'bold 26px "Consolas", "Courier New", monospace';
  ctx.fillStyle = secondary;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, W - 56, 48);

  // Corner reticle L-brackets
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 4;
  const bLen = 28;
  // bottom-left
  ctx.beginPath(); ctx.moveTo(42, H - 72); ctx.lineTo(42, H - 42); ctx.lineTo(42 + bLen, H - 42); ctx.stroke();
  // bottom-right
  ctx.beginPath(); ctx.moveTo(W - 42, H - 72); ctx.lineTo(W - 42, H - 42); ctx.lineTo(W - 42 - bLen, H - 42); ctx.stroke();

  // Main hero title (crisp, bold, glowing halo)
  const titleSize = title.length > 16 ? 78 : title.length > 13 ? 90 : 102;
  ctx.font = `900 ${titleSize}px "Segoe UI", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText(title, W / 2, subtitle ? H * 0.48 : H * 0.54);
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, W / 2, subtitle ? H * 0.48 : H * 0.54);

  // Secondary subtitle line
  if (subtitle) {
    ctx.shadowColor = secondary;
    ctx.shadowBlur = 10;
    ctx.font = '700 32px "Consolas", "Courier New", monospace';
    ctx.fillStyle = secondary;
    ctx.fillText(subtitle, W / 2, H * 0.77);
  }

  // Bottom bar accent
  ctx.shadowBlur = 0;
  ctx.fillStyle = accent;
  ctx.fillRect(W * 0.2, H - 44, W * 0.6, 4);

  return finalizeTexture(c, { srgb: true, clamp: true });
}

// Radial volumetric glow sprite texture (additive halos around domes & beacons)
export function createGlowSpriteTexture(inner = 'rgba(255,235,190,1)', mid = 'rgba(255,155,40,0.45)', outer = 'rgba(255,90,0,0)') {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, inner);
  g.addColorStop(0.18, mid);
  g.addColorStop(0.55, outer.replace(/[\d.]+\)$/, '0.08)'));
  g.addColorStop(1.0, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return finalizeTexture(c, { srgb: true, clamp: true });
}
