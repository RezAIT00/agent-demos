import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Brushed champagne brass (color + roughness + bump)
 */
export function createBrushedBrassTextures(rand) {
  const w = 512, h = 512;
  const colC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const cc = colC.getContext('2d');
  const rc = roughC.getContext('2d');
  const bc = bumpC.getContext('2d');

  cc.fillStyle = '#c89b52';
  cc.fillRect(0, 0, w, h);
  rc.fillStyle = '#424242';
  rc.fillRect(0, 0, w, h);
  bc.fillStyle = '#808080';
  bc.fillRect(0, 0, w, h);

  // Fine horizontal anisotropic brushing lines
  for (let i = 0; i < 2400; i++) {
    const y = rand() * h;
    const x = rand() * w;
    const len = 30 + rand() * 200;
    const d = (rand() - 0.5) * 44;
    const r = Math.min(255, Math.max(0, 200 + d));
    const g = Math.min(255, Math.max(0, 155 + d * 0.8));
    const b = Math.min(255, Math.max(0, 82 + d * 0.55));
    cc.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.16 + rand() * 0.16})`;
    cc.fillRect(x, y, len, 1);

    const rv = Math.min(255, Math.max(25, 62 + (rand() - 0.5) * 58)) | 0;
    rc.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    rc.fillRect(x, y, len, 1);

    const bv = Math.min(255, Math.max(0, 128 + d * 1.4)) | 0;
    bc.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
    bc.fillRect(x, y, len, 1);
  }

  return {
    map: finalizeTexture(colC, { repeatX: 2, repeatY: 2, srgb: true }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 2, srgb: false }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 2, repeatY: 2, srgb: false })
  };
}

/**
 * Matte 2x2 diagonal twill carbon fiber
 */
export function createCarbonTextures() {
  const w = 256, h = 256;
  const colC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const cc = colC.getContext('2d');
  const bc = bumpC.getContext('2d');
  const rc = roughC.getContext('2d');

  const cell = 8;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const ix = (x / cell) | 0;
      const iy = (y / cell) | 0;
      const diag = (ix + iy) % 4;
      const isWarp = diag < 2;

      if (isWarp) {
        const g = cc.createLinearGradient(x, y, x + cell, y);
        g.addColorStop(0, '#14171c');
        g.addColorStop(0.5, '#2b3038');
        g.addColorStop(1, '#12151a');
        cc.fillStyle = g;
        cc.fillRect(x, y, cell, cell);

        bc.fillStyle = '#a8a8a8';
        bc.fillRect(x, y + 1, cell, cell - 2);
        rc.fillStyle = '#5a5a5a';
        rc.fillRect(x, y, cell, cell);
      } else {
        const g = cc.createLinearGradient(x, y, x, y + cell);
        g.addColorStop(0, '#111418');
        g.addColorStop(0.5, '#22262e');
        g.addColorStop(1, '#0e1014');
        cc.fillStyle = g;
        cc.fillRect(x, y, cell, cell);

        bc.fillStyle = '#606060';
        bc.fillRect(x + 1, y, cell - 2, cell);
        rc.fillStyle = '#8a8a8a';
        rc.fillRect(x, y, cell, cell);
      }
      cc.strokeStyle = 'rgba(0,0,0,0.45)';
      cc.lineWidth = 0.8;
      cc.strokeRect(x, y, cell, cell);
    }
  }

  return {
    map: finalizeTexture(colC, { repeatX: 6, repeatY: 6, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 6, repeatY: 6, srgb: false }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 6, repeatY: 6, srgb: false })
  };
}

/**
 * Dark oiled American walnut veneer
 */
export function createWalnutTextures(rand) {
  const w = 512, h = 512;
  const colC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const cc = colC.getContext('2d');
  const bc = bumpC.getContext('2d');
  const rc = roughC.getContext('2d');

  cc.fillStyle = '#331d11';
  cc.fillRect(0, 0, w, h);
  bc.fillStyle = '#808080';
  bc.fillRect(0, 0, w, h);
  rc.fillStyle = '#6e6e6e';
  rc.fillRect(0, 0, w, h);

  // Flowing longitudinal grain lines
  for (let i = 0; i < 160; i++) {
    const baseX = (i / 160) * w;
    const tone = Math.sin(i * 0.23 + rand() * 0.5) * 0.5 + 0.5;
    const r = (36 + tone * 46 + rand() * 14) | 0;
    const g = (19 + tone * 24 + rand() * 8) | 0;
    const b = (11 + tone * 12 + rand() * 5) | 0;
    cc.strokeStyle = `rgba(${r},${g},${b},${0.45 + rand() * 0.35})`;
    cc.lineWidth = 2 + rand() * 5;
    cc.beginPath();
    const waveFreq = 0.008 + rand() * 0.012;
    const waveAmp = 4 + rand() * 12;
    const phase = rand() * Math.PI * 2;
    for (let y = 0; y <= h; y += 8) {
      const px = baseX + Math.sin(y * waveFreq + phase) * waveAmp;
      if (y === 0) cc.moveTo(px, y);
      else cc.lineTo(px, y);
    }
    cc.stroke();

    const bv = (90 + tone * 75) | 0;
    bc.strokeStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bc.lineWidth = 2.5;
    bc.beginPath();
    for (let y = 0; y <= h; y += 16) {
      const px = baseX + Math.sin(y * waveFreq + phase) * waveAmp;
      if (y === 0) bc.moveTo(px, y);
      else bc.lineTo(px, y);
    }
    bc.stroke();

    const rv = (88 + (1 - tone) * 58) | 0;
    rc.strokeStyle = `rgba(${rv},${rv},${rv},0.28)`;
    rc.lineWidth = 3;
    rc.beginPath();
    for (let y = 0; y <= h; y += 16) {
      const px = baseX + Math.sin(y * waveFreq + phase) * waveAmp;
      if (y === 0) rc.moveTo(px, y);
      else rc.lineTo(px, y);
    }
    rc.stroke();
  }

  // Plank seam accent
  cc.fillStyle = 'rgba(12,6,3,0.45)';
  for (let px = 128; px < w; px += 128) cc.fillRect(px, 0, 2, h);

  return {
    map: finalizeTexture(colC, { repeatX: 2, repeatY: 2, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 2, repeatY: 2, srgb: false }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 2, srgb: false })
  };
}

/**
 * Stitched luxury cognac or espresso leather with ribbed channels & thread stitch lines
 */
export function createLeatherTextures(rand, baseHex = '#6c3b20', seamHex = '#2a150b', stitchHex = '#dfb882') {
  const w = 512, h = 512;
  const colC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const cc = colC.getContext('2d');
  const bc = bumpC.getContext('2d');
  const rc = roughC.getContext('2d');

  const base = new THREE.Color(baseHex);
  const br = (base.r * 255) | 0;
  const bg = (base.g * 255) | 0;
  const bb = (base.b * 255) | 0;

  cc.fillStyle = baseHex;
  cc.fillRect(0, 0, w, h);
  bc.fillStyle = '#909090';
  bc.fillRect(0, 0, w, h);
  rc.fillStyle = '#8c8c8c';
  rc.fillRect(0, 0, w, h);

  // Subtle buttery pebbled calfskin grain
  for (let i = 0; i < 4800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.8 + rand() * 1.6;
    const d = (rand() - 0.5) * 14;
    cc.fillStyle = `rgba(${Math.max(0, Math.min(255, br + d)) | 0},${Math.max(0, Math.min(255, bg + d * 0.7)) | 0},${Math.max(0, Math.min(255, bb + d * 0.5)) | 0},0.16)`;
    cc.beginPath();
    cc.arc(x, y, r, 0, Math.PI * 2);
    cc.fill();

    const bv = (128 + d * 1.4) | 0;
    bc.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
    bc.beginPath();
    bc.arc(x, y, r * 0.75, 0, Math.PI * 2);
    bc.fill();
  }

  // Soft wide Italian saddle-leather pleats + delicate crisp French stitch lines
  const ribCount = 6;
  const ribH = h / ribCount;
  for (let i = 0; i < ribCount; i++) {
    const y0 = i * ribH;
    const pg = bc.createLinearGradient(0, y0, 0, y0 + ribH);
    pg.addColorStop(0.0, 'rgba(65,65,65,0.55)');
    pg.addColorStop(0.14, 'rgba(165,165,165,0.32)');
    pg.addColorStop(0.5, 'rgba(205,205,205,0.32)');
    pg.addColorStop(0.86, 'rgba(165,165,165,0.32)');
    pg.addColorStop(1.0, 'rgba(65,65,65,0.55)');
    bc.fillStyle = pg;
    bc.fillRect(0, y0, w, ribH);

    // Subtle matte cushion crown shade
    const cg = cc.createLinearGradient(0, y0, 0, y0 + ribH);
    cg.addColorStop(0.0, 'rgba(0,0,0,0.22)');
    cg.addColorStop(0.16, 'rgba(255,210,170,0.03)');
    cg.addColorStop(0.5, 'rgba(255,210,170,0.06)');
    cg.addColorStop(0.84, 'rgba(255,210,170,0.02)');
    cg.addColorStop(1.0, 'rgba(0,0,0,0.22)');
    cc.fillStyle = cg;
    cc.fillRect(0, y0, w, ribH);

    // Fine crease line
    cc.fillStyle = seamHex;
    cc.globalAlpha = 0.65;
    cc.fillRect(0, y0, w, 1.5);

    // Delicate fine French stitching flanking crease
    cc.fillStyle = stitchHex;
    cc.globalAlpha = 0.55;
    for (let sx = 6; sx < w; sx += 14) {
      cc.fillRect(sx, y0 + 5, 5, 1.0);
      if (y0 > 2) cc.fillRect(sx, y0 - 6, 5, 1.0);
    }
    cc.globalAlpha = 1.0;

    // Higher base roughness for buttery semi-matte finish (no plastic glare!)
    const rg = rc.createLinearGradient(0, y0, 0, y0 + ribH);
    rg.addColorStop(0.0, 'rgba(225,225,225,0.65)');
    rg.addColorStop(0.5, 'rgba(155,155,155,0.55)');
    rg.addColorStop(1.0, 'rgba(225,225,225,0.65)');
    rc.fillStyle = rg;
    rc.fillRect(0, y0, w, ribH);
  }

  return {
    map: finalizeTexture(colC, { repeatX: 1, repeatY: 1, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 1, repeatY: 1, srgb: false }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 1, repeatY: 1, srgb: false })
  };
}

/**
 * Luxury dark slate/terrazzo aisle deck with inlaid brushed brass pin-lines
 */
export function createFloorTextures(rand) {
  const w = 512, h = 512;
  const colC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const cc = colC.getContext('2d');
  const rc = roughC.getContext('2d');
  const bc = bumpC.getContext('2d');

  cc.fillStyle = '#181a1f';
  cc.fillRect(0, 0, w, h);
  rc.fillStyle = '#5c5c5c';
  rc.fillRect(0, 0, w, h);
  bc.fillStyle = '#808080';
  bc.fillRect(0, 0, w, h);

  // Subtle woven dark basalt / terrazzo mineral flecks
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 1 + rand() * 2.5;
    const bright = rand() > 0.9 ? 76 + rand() * 36 : 16 + rand() * 26;
    cc.fillStyle = `rgba(${bright | 0},${(bright + 2) | 0},${(bright + 7) | 0},0.36)`;
    cc.fillRect(x, y, s, s * (1 + rand()));
    const rv = (50 + rand() * 78) | 0;
    rc.fillStyle = `rgba(${rv},${rv},${rv},0.25)`;
    rc.fillRect(x, y, s, s);
  }

  // Subtle architectural tile seams + inlaid hairline brass fillets
  for (let y = 0; y < h; y += 128) {
    cc.fillStyle = 'rgba(0,0,0,0.55)';
    cc.fillRect(0, y, w, 3);
    cc.fillStyle = 'rgba(182,138,68,0.48)';
    cc.fillRect(0, y + 3, w, 1.5);
    bc.fillStyle = '#383838';
    bc.fillRect(0, y, w, 3);
  }

  // Longitudinal brass trim rails flanking the center carpet runner
  cc.fillStyle = '#ba8e48';
  cc.fillRect(42, 0, 5, h);
  cc.fillRect(w - 47, 0, 5, h);
  rc.fillStyle = '#2d2d2d';
  rc.fillRect(42, 0, 5, h);
  rc.fillRect(w - 47, 0, 5, h);

  // Plush dark herringbone acoustic runner down center
  cc.fillStyle = '#1f232c';
  cc.fillRect(52, 0, w - 104, h);
  for (let y = -16; y < h + 16; y += 12) {
    cc.strokeStyle = 'rgba(54,60,72,0.38)';
    cc.lineWidth = 2;
    cc.beginPath();
    cc.moveTo(52, y);
    cc.lineTo(w / 2, y + 14);
    cc.lineTo(w - 52, y);
    cc.stroke();
  }
  rc.fillStyle = '#c8c8c8';
  rc.fillRect(52, 0, w - 104, h);

  return {
    map: finalizeTexture(colC, { repeatX: 1, repeatY: 9, srgb: true }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 1, repeatY: 9, srgb: false }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 1, repeatY: 9, srgb: false })
  };
}

/**
 * Subtle curved glass streak / condensation grain texture
 */
export function createGlassStreakTexture(rand) {
  const w = 512, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 650; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 28 + rand() * 140;
    const v = (108 + rand() * 115) | 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.06 + rand() * 0.14})`;
    ctx.fillRect(x, y, len, 1 + (rand() > 0.85 ? 1 : 0));
  }
  return finalizeTexture(c, { repeatX: 2, repeatY: 1, srgb: false });
}

/**
 * Soft radial reading-lamp halo glow map
 */
export function createHaloTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255,244,218,1.0)');
  g.addColorStop(0.28, 'rgba(255,204,132,0.72)');
  g.addColorStop(0.65, 'rgba(255,158,74,0.16)');
  g.addColorStop(1.0, 'rgba(255,140,60,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Etched brushed-brass doorway signage plate
 */
export function createSignTexture(title, subtitle) {
  const c = makeCanvas(512, 96);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181412';
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = '#c89b52';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.strokeStyle = 'rgba(200,155,82,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(12, 12, 488, 72);

  ctx.fillStyle = '#ffdba0';
  ctx.font = '600 30px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 38);

  ctx.fillStyle = '#c9a366';
  ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dynamic holographic cockpit telemetry CanvasTexture controller.
 * Pre-samples the track elevation curve so the bathymetry profile is 100% genuine.
 */
export function createCockpitHudController(track) {
  const w = 1024, h = 420;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  // Precompute normalized elevation curve across the whole track
  const samples = [];
  for (let i = 0; i <= 64; i++) {
    const s = i / 64;
    const p = track.TRACK_CURVE.getPointAt(s);
    samples.push({ s, y: p.y });
  }

  let lastKey = '';

  const zoneColors = {
    coral:     { accent: '#48ecff', warm: '#ffcb74', name: 'CORAL REEF CANYON' },
    kelp:      { accent: '#4dffb4', warm: '#ffd17a', name: 'KELP CATHEDRAL' },
    vents:     { accent: '#ff9645', warm: '#ffd98e', name: 'HADAL VENT CITY' },
    leviathan: { accent: '#758cff', warm: '#ff82c8', name: 'ABYSSAL TRENCH' },
    breach:    { accent: '#7bf2ff', warm: '#ffe69e', name: 'BREACH ASCENT' },
    harbor:    { accent: '#ffc266', warm: '#ff8e58', name: 'SUNSET SKY-BRIDGE' }
  };

  function draw({ t, s, depth, y, speedKmh, zone }) {
    const key = `${Math.round(t * 15)}`;
    if (key === lastKey) return;
    lastKey = key;

    const zc = zoneColors[zone] || zoneColors.coral;
    const pressureAtm = y < 0 ? 1.0 + depth * 0.1008 : Math.max(0.98, 1.0 - y * 0.00012);
    const pressureBar = (pressureAtm * 1.01325).toFixed(1);
    const hullTemp = y >= 0 ? (19.4 - y * 0.01).toFixed(1) : (zone === 'vents' ? (18.2 + Math.sin(t * 1.7) * 3.1).toFixed(1) : Math.max(1.8, 22.0 - depth * 0.06).toFixed(1));
    const depthRounded = Math.round(depth);
    const yRounded = Math.round(y);
    const depthStr = y >= -0.5
      ? (yRounded === 0 ? '0 m' : `+${yRounded} m`)
      : `-${depthRounded} m`;
    const speedStr = `${Math.round(speedKmh)}`;

    ctx.clearRect(0, 0, w, h);

    // Rich dark-translucent smoked-glass backing so telemetry pops cleanly over bright sky or hull
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, 'rgba(6, 20, 34, 0.72)');
    bg.addColorStop(0.5, 'rgba(8, 22, 36, 0.62)');
    bg.addColorStop(1.0, 'rgba(4, 14, 24, 0.78)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Outer technical reticle frame
    ctx.strokeStyle = zc.accent;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.globalAlpha = 1;

    // Corner brackets
    ctx.strokeStyle = '#ffcb74';
    ctx.lineWidth = 4;
    const bl = 26;
    for (const [cx, cy, dx, dy] of [[14, 14, 1, 1], [w - 14, 14, -1, 1], [14, h - 14, 1, -1], [w - 14, h - 14, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * bl, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * bl);
      ctx.stroke();
    }

    // Header bar
    ctx.fillStyle = zc.accent;
    ctx.font = '700 18px "Segoe UI", system-ui, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ABYSSAL EXPRESS // MAGLEV-01 TELEMETRY', 42, 52);

    ctx.fillStyle = '#ffdb99';
    ctx.textAlign = 'right';
    ctx.fillText(`SECTOR: ${zc.name}`, w - 42, 52);

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(42, 68);
    ctx.lineTo(w - 42, 68);
    ctx.stroke();

    // Left Hero Readout: DEPTH
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(180,230,255,0.75)';
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(y >= 0 ? 'ALTITUDE' : 'DEPTH', 48, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 68px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(depthStr, 46, 174);

    // Depth vertical bar meter
    const barFrac = y >= 0 ? 0.04 : Math.min(1, depth / 360);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(48, 194, 240, 10);
    ctx.fillStyle = zc.accent;
    ctx.fillRect(48, 194, 240 * barFrac, 10);

    // Right Hero Readout: SPEED
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,220,165,0.82)';
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('MAGLEV VELOCITY', w - 48, 108);
    ctx.fillStyle = '#ffebcc';
    ctx.font = '700 72px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(speedStr, w - 134, 174);
    ctx.font = '600 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffcb74';
    ctx.fillText('km/h', w - 48, 168);

    const spdFrac = Math.min(1, speedKmh / 560);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(w - 288, 194, 240, 10);
    ctx.fillStyle = '#ffcb74';
    ctx.fillRect(w - 288 + 240 * (1 - spdFrac), 194, 240 * spdFrac, 10);

    // Center Sonar / Attitude Ring
    const rx = w / 2, ry = 160, rad = 64;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.strokeStyle = zc.accent;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, rad * 0.65, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, rad * 0.32, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-rad - 8, 0); ctx.lineTo(rad + 8, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -rad - 8); ctx.lineTo(0, rad + 8); ctx.stroke();

    // Rotating sonar sweep wedge
    const ang = (t * 2.1) % (Math.PI * 2);
    const sg = ctx.createRadialGradient(0, 0, 4, 0, 0, rad);
    sg.addColorStop(0, zc.accent);
    sg.addColorStop(1, 'rgba(72,236,255,0)');
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rad, ang - 0.55, ang);
    ctx.closePath();
    ctx.fill();

    // Contact blip (whale or Leviathan echo!)
    if (zone === 'kelp' || zone === 'leviathan') {
      const bx = Math.sin(t * 0.9) * 28;
      const by = -18 + Math.cos(t * 1.1) * 14;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = zone === 'leviathan' ? '#ff6ec7' : '#6bffb8';
      ctx.beginPath(); ctx.arc(bx, by, zone === 'leviathan' ? 7 : 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(bx, by, 10 + ((t * 18) % 12), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Bottom metrics strip: PRESSURE | HULL TEMP | INTEGRITY | PASSENGERS
    ctx.textAlign = 'left';
    const metrics = [
      ['PRESSURE', `${pressureBar} bar (${pressureAtm.toFixed(1)} atm)`],
      ['EXT. TEMP', `${hullTemp} °C`],
      ['CANOPY SEAL', 'NOMINAL 100%'],
      ['MAGLEV GAP', '18.4 mm LOCK']
    ];
    metrics.forEach(([label, val], idx) => {
      const mx = 48 + idx * 238;
      ctx.fillStyle = 'rgba(175,215,240,0.68)';
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(label, mx, 250);
      ctx.fillStyle = idx === 2 ? '#78ffbe' : '#f2f7ff';
      ctx.font = '700 20px "Segoe UI", system-ui, monospace';
      ctx.fillText(val, mx, 276);
    });

    // Live Bathymetry Profile Graph across whole 6.1 km route
    const gx = 48, gy = 300, gw = w - 96, gh = 86;
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = 'rgba(140,210,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(gx, gy, gw, gh);

    // Sea-level line (Y = 0)
    const mapY = (elev) => gy + 18 + ((-elev) / 365) * (gh - 24);
    const y0Line = mapY(0);
    ctx.strokeStyle = 'rgba(110, 225, 255, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(gx, y0Line);
    ctx.lineTo(gx + gw, y0Line);
    ctx.stroke();
    ctx.setLineDash([]);

    // Elevation curve
    ctx.strokeStyle = zc.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    samples.forEach((pt, idx) => {
      const px = gx + pt.s * gw;
      const py = mapY(pt.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Traversed glowing trail fill
    ctx.fillStyle = zc.accent;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    let started = false;
    samples.forEach((pt) => {
      if (pt.s <= s + 0.01) {
        const px = gx + Math.min(s, pt.s) * gw;
        const py = mapY(pt.y);
        if (!started) { ctx.moveTo(px, gy + gh); ctx.lineTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      }
    });
    ctx.lineTo(gx + s * gw, mapY(y));
    ctx.lineTo(gx + s * gw, gy + gh);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Live train marker dot
    const tx = gx + s * gw;
    const ty = mapY(y);
    ctx.fillStyle = '#ffcb74';
    ctx.beginPath(); ctx.arc(tx, ty, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tx, ty, 11 + Math.sin(t * 6) * 2, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = 'rgba(200,235,255,0.65)';
    ctx.font = '600 11px "Segoe UI", system-ui, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('00m SEA LEVEL', gx + 6, y0Line - 4);
    ctx.textAlign = 'right';
    ctx.fillText('BREACH @ 37.5s', gx + gw - 6, y0Line - 4);

    tex.needsUpdate = true;
  }

  return { texture: tex, draw };
}

/**
 * Crisp static-ish side cockpit display wing textures
 */
export function createSideWingTexture(side = 'left') {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(6,16,26,0.68)';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = side === 'left' ? '#ffcb74' : '#5beaff';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = side === 'left' ? '#ffcb74' : '#5beaff';
  ctx.font = '700 22px "Segoe UI", system-ui, monospace';
  ctx.fillText(side === 'left' ? 'PROPULSION // MAGLEV' : 'BIO-SCANNER // EXTERIOR', 26, 44);

  if (side === 'left') {
    const bars = [0.92, 0.87, 0.94, 0.89, 0.96, 0.84];
    bars.forEach((v, i) => {
      const bx = 32 + i * 74;
      ctx.fillStyle = 'rgba(255,203,116,0.16)';
      ctx.fillRect(bx, 74, 48, 128);
      ctx.fillStyle = '#ffbe5c';
      ctx.fillRect(bx, 74 + 128 * (1 - v), 48, 128 * v);
      ctx.fillStyle = '#dce8f5';
      ctx.font = '600 13px monospace';
      ctx.fillText(`C${i + 1}`, bx + 14, 224);
    });
  } else {
    // Stylized hydrophone waveform + ring matrix
    ctx.strokeStyle = '#5beaff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 28; x < 484; x += 6) {
      const u = (x - 28) / 456;
      const amp = Math.sin(u * Math.PI) * (36 * Math.sin(u * 26) + 18 * Math.cos(u * 53));
      const py = 148 + amp;
      if (x === 28) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#b4f3ff';
    ctx.font = '600 16px monospace';
    ctx.fillText('HYDROPHONE ARRAY · 4.2 kHz CLEAR', 28, 222);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
