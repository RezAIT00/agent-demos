import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureTex(canvas, { repeatX = 1, repeatY = 1, srgb = true, clamp = false, aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function drawRivets(ctx, x0, y0, x1, y1, count, radius, dark = 'rgba(15,18,22,0.6)', light = 'rgba(255,255,255,0.28)') {
  for (let i = 0; i < count; i++) {
    const f = count === 1 ? 0.5 : i / (count - 1);
    const x = x0 + (x1 - x0) * f;
    const y = y0 + (y1 - y0) * f;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(x + 0.7, y + 0.7, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(x - 0.5, y - 0.5, radius * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHazardBand(ctx, x, y, w, h, stripeW = 18, c1 = '#f4ba0e', c2 = '#1b1f24') {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = c1;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = c2;
  for (let sx = x - h - stripeW; sx < x + w + stripeW; sx += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + stripeW, y + h);
    ctx.lineTo(sx + stripeW + h, y);
    ctx.lineTo(sx + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function addGrime(ctx, w, h, rand, intensity = 1.0) {
  // Subtle vertical saltwater streaks & micro wear
  for (let i = 0; i < Math.floor(140 * intensity); i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 18 + rand() * 85;
    const alpha = (0.025 + rand() * 0.055) * intensity;
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, `rgba(12, 22, 26, ${alpha})`);
    g.addColorStop(1, 'rgba(12, 22, 26, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 1 + rand() * 3.5, len);
  }
  // Tiny speckling
  for (let i = 0; i < Math.floor(650 * intensity); i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.45
      ? `rgba(22, 28, 34, ${0.05 + rand() * 0.08})`
      : `rgba(255, 248, 220, ${0.03 + rand() * 0.05})`;
    ctx.fillRect(x, y, s, s);
  }
}

export function createSubTextures(mulberry32, seed = 11011, maxAniso = 4) {
  const rand = mulberry32(seed);
  const aniso = Math.min(8, Math.max(1, maxAniso));

  // 1. Industrial Safety Yellow Hull (albedo + bump + roughness)
  const yc = makeCanvas(512, 512);
  const yctx = yc.getContext('2d');
  const yr = makeCanvas(512, 512);
  const yrctx = yr.getContext('2d');
  const yb = makeCanvas(512, 512);
  const ybctx = yb.getContext('2d');

  const yGrad = yctx.createLinearGradient(0, 0, 0, 512);
  yGrad.addColorStop(0, '#f5c518');
  yGrad.addColorStop(0.55, '#e8a80c');
  yGrad.addColorStop(1, '#c88208');
  yctx.fillStyle = yGrad;
  yctx.fillRect(0, 0, 512, 512);

  yrctx.fillStyle = '#5c5c5c'; // medium-gloss painted steel
  yrctx.fillRect(0, 0, 512, 512);
  ybctx.fillStyle = '#808080';
  ybctx.fillRect(0, 0, 512, 512);

  // Panel grid seams
  for (let py = 0; py <= 512; py += 128) {
    yctx.fillStyle = 'rgba(20, 22, 26, 0.52)';
    yctx.fillRect(0, py, 512, 3);
    yctx.fillStyle = 'rgba(255, 242, 180, 0.25)';
    yctx.fillRect(0, py + 3, 512, 2);
    ybctx.fillStyle = '#303030';
    ybctx.fillRect(0, py, 512, 3);
    yrctx.fillStyle = '#b0b0b0';
    yrctx.fillRect(0, py, 512, 4);
    drawRivets(yctx, 14, py + 12, 498, py + 12, 20, 1.9);
    drawRivets(yctx, 14, py + 116, 498, py + 116, 20, 1.9);
    drawRivets(ybctx, 14, py + 12, 498, py + 12, 20, 1.9, '#b0b0b0', '#e0e0e0');
  }
  for (let px = 0; px <= 512; px += 128) {
    yctx.fillStyle = 'rgba(20, 22, 26, 0.45)';
    yctx.fillRect(px, 0, 3, 512);
    ybctx.fillStyle = '#383838';
    ybctx.fillRect(px, 0, 3, 512);
  }

  // Dark titanium belly band & hazard stripe
  yctx.fillStyle = '#1f2832';
  yctx.fillRect(0, 400, 512, 112);
  drawHazardBand(yctx, 0, 384, 512, 18, 16, '#f4ba0e', '#1a1f25');
  drawHazardBand(yctx, 16, 148, 112, 16, 12, '#f4ba0e', '#1a1f25');

  // Maintenance hatches & stencil text
  yctx.strokeStyle = 'rgba(20, 22, 24, 0.72)';
  yctx.lineWidth = 3;
  yctx.strokeRect(272, 148, 96, 86);
  yctx.fillStyle = '#1b2026';
  yctx.font = 'bold 28px monospace';
  yctx.fillText('HADAL-01', 26, 102);
  yctx.font = 'bold 16px monospace';
  yctx.fillText('MAX DEPTH 4500M', 28, 228);
  yctx.fillStyle = '#f2b814';
  yctx.font = 'bold 18px monospace';
  yctx.fillText('CAUTION // HIGH PRESSURE', 26, 446);
  yctx.fillStyle = '#d9481e';
  yctx.fillRect(420, 40, 62, 14);
  yctx.fillStyle = '#ffffff';
  yctx.font = 'bold 10px monospace';
  yctx.fillText('RESCUE', 431, 51);

  addGrime(yctx, 512, 512, rand, 1.0);
  addGrime(yrctx, 512, 512, rand, 0.7);

  // 2. White & Crimson Research Bathysphere Hull
  const wc = makeCanvas(512, 512);
  const wctx = wc.getContext('2d');
  const wGrad = wctx.createLinearGradient(0, 0, 0, 512);
  wGrad.addColorStop(0, '#eef3f7');
  wGrad.addColorStop(0.65, '#d1dce6');
  wGrad.addColorStop(1, '#a9b8c7');
  wctx.fillStyle = wGrad;
  wctx.fillRect(0, 0, 512, 512);

  // Research orange-crimson accent band
  wctx.fillStyle = '#dc441c';
  wctx.fillRect(0, 212, 512, 42);
  wctx.fillStyle = '#172330';
  wctx.fillRect(0, 254, 512, 10);
  wctx.fillRect(0, 412, 512, 100);

  for (let py = 0; py <= 512; py += 128) {
    wctx.fillStyle = 'rgba(28, 42, 56, 0.35)';
    wctx.fillRect(0, py, 512, 2);
    drawRivets(wctx, 18, py + 10, 494, py + 10, 18, 1.5, 'rgba(30,40,55,0.45)', 'rgba(255,255,255,0.6)');
  }
  for (let px = 0; px <= 512; px += 128) {
    wctx.fillStyle = 'rgba(28, 42, 56, 0.28)';
    wctx.fillRect(px, 0, 2, 512);
  }
  wctx.fillStyle = '#19293b';
  wctx.font = 'bold 26px monospace';
  wctx.fillText('TRITON // AE', 24, 96);
  wctx.fillStyle = '#f8f9fa';
  wctx.font = 'bold 20px monospace';
  wctx.fillText('DEEP RESEARCH DIV.', 24, 240);
  wctx.fillStyle = '#20a0d8';
  wctx.fillRect(390, 44, 94, 28);
  wctx.fillStyle = '#ffffff';
  wctx.font = 'bold 14px monospace';
  wctx.fillText('HR-LABS', 404, 63);
  addGrime(wctx, 512, 512, rand, 0.55);

  // 3. Dark Brushed Titanium Frame
  const tc = makeCanvas(256, 256);
  const tctx = tc.getContext('2d');
  tctx.fillStyle = '#2d3743';
  tctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = rand() * 256;
    const x = rand() * 256;
    const w = 16 + rand() * 70;
    tctx.fillStyle = rand() > 0.5 ? 'rgba(180,200,220,0.06)' : 'rgba(10,14,18,0.14)';
    tctx.fillRect(x, y, w, 1.2);
  }
  tctx.strokeStyle = 'rgba(12,16,22,0.6)';
  tctx.lineWidth = 2;
  tctx.strokeRect(4, 4, 248, 248);
  tctx.beginPath();
  tctx.moveTo(0, 128); tctx.lineTo(256, 128);
  tctx.moveTo(128, 0); tctx.lineTo(128, 256);
  tctx.stroke();
  drawRivets(tctx, 14, 14, 242, 14, 8, 1.6);
  drawRivets(tctx, 14, 242, 242, 242, 8, 1.6);

  // 4. Hazard Chevron Stripe
  const hc = makeCanvas(256, 64);
  const hctx = hc.getContext('2d');
  drawHazardBand(hctx, 0, 0, 256, 64, 20, '#f7bf14', '#161b20');
  addGrime(hctx, 256, 64, rand, 0.7);

  // 5. Cockpit Warm Instrument Console (emissive + color)
  const cc = makeCanvas(512, 256);
  const cctx = cc.getContext('2d');
  cctx.fillStyle = '#181008';
  cctx.fillRect(0, 0, 512, 256);

  // Left sonar ring
  cctx.save();
  cctx.translate(105, 130);
  const sGrad = cctx.createRadialGradient(0, 0, 4, 0, 0, 82);
  sGrad.addColorStop(0, 'rgba(60, 245, 220, 0.35)');
  sGrad.addColorStop(0.7, 'rgba(20, 160, 155, 0.16)');
  sGrad.addColorStop(1, 'rgba(0, 20, 25, 0.9)');
  cctx.fillStyle = sGrad;
  cctx.beginPath(); cctx.arc(0, 0, 82, 0, Math.PI * 2); cctx.fill();
  cctx.strokeStyle = '#3ef5d8';
  cctx.lineWidth = 2;
  for (const r of [24, 50, 76]) {
    cctx.beginPath(); cctx.arc(0, 0, r, 0, Math.PI * 2); cctx.stroke();
  }
  cctx.beginPath(); cctx.moveTo(-80, 0); cctx.lineTo(80, 0); cctx.moveTo(0, -80); cctx.lineTo(0, 80); cctx.stroke();
  cctx.fillStyle = 'rgba(70, 255, 225, 0.45)';
  cctx.beginPath(); cctx.moveTo(0, 0); cctx.arc(0, 0, 76, -0.9, -0.25); cctx.closePath(); cctx.fill();
  // Sonar contact blips
  cctx.fillStyle = '#ffb84d';
  cctx.beginPath(); cctx.arc(32, -26, 4.5, 0, Math.PI * 2); cctx.fill();
  cctx.beginPath(); cctx.arc(-44, 18, 3.5, 0, Math.PI * 2); cctx.fill();
  cctx.restore();

  // Center warm amber depth & systems HUD
  cctx.fillStyle = '#ff9c2a';
  cctx.font = 'bold 28px monospace';
  cctx.fillText('DEPTH 3180m', 214, 58);
  cctx.fillStyle = '#ffd27a';
  cctx.font = 'bold 18px monospace';
  cctx.fillText('PRESS 32.1 MPa', 214, 88);
  cctx.fillStyle = '#4ef5b8';
  cctx.fillText('HULL OK // O2 98%', 214, 114);
  // Warm bar gauges
  for (let i = 0; i < 6; i++) {
    const bx = 214 + i * 28;
    const bh = 42 + Math.floor(rand() * 58);
    cctx.fillStyle = 'rgba(255, 160, 40, 0.2)';
    cctx.fillRect(bx, 136, 18, 86);
    cctx.fillStyle = i < 4 ? '#ffaa33' : '#3ef5d8';
    cctx.fillRect(bx, 222 - bh, 18, bh);
  }
  // Right artificial horizon & warm switch bank
  cctx.strokeStyle = '#ffaa44';
  cctx.lineWidth = 3;
  cctx.strokeRect(398, 36, 92, 92);
  cctx.fillStyle = 'rgba(255, 140, 40, 0.28)';
  cctx.fillRect(400, 82, 88, 44);
  cctx.beginPath(); cctx.moveTo(400, 82); cctx.lineTo(488, 82); cctx.stroke();
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      cctx.fillStyle = (r + c) % 3 === 0 ? '#45f5c5' : '#ffb838';
      cctx.fillRect(402 + c * 22, 146 + r * 24, 14, 12);
    }
  }

  // 6. Cargo Crate Texture
  const krc = makeCanvas(256, 256);
  const krctx = krc.getContext('2d');
  krctx.fillStyle = '#384654';
  krctx.fillRect(0, 0, 256, 256);
  for (let i = 16; i < 240; i += 20) {
    krctx.fillStyle = '#252f3a';
    krctx.fillRect(i, 24, 8, 208);
    krctx.fillStyle = '#4c5e6f';
    krctx.fillRect(i + 8, 24, 4, 208);
  }
  krctx.strokeStyle = '#e5a810';
  krctx.lineWidth = 10;
  krctx.strokeRect(5, 5, 246, 246);
  krctx.fillStyle = '#f2b814';
  krctx.fillRect(28, 92, 200, 72);
  krctx.fillStyle = '#181e24';
  krctx.font = 'bold 26px monospace';
  krctx.fillText('H-CARGO', 64, 130);
  krctx.font = 'bold 14px monospace';
  krctx.fillText('SECTOR 3 // PRESSURIZED', 38, 152);
  addGrime(krctx, 256, 256, rand, 0.85);

  // 7. Basalt Volcanic Ledge Rock
  const bc = makeCanvas(256, 256);
  const bctx = bc.getContext('2d');
  bctx.fillStyle = '#1a1e24';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 6 + rand() * 22;
    const shade = 20 + Math.floor(rand() * 34);
    bctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 6}, 0.55)`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  // Subtle mineral veins
  bctx.strokeStyle = 'rgba(210, 95, 32, 0.25)';
  bctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    bctx.beginPath();
    let vx = rand() * 256;
    let vy = rand() * 256;
    bctx.moveTo(vx, vy);
    for (let k = 0; k < 5; k++) {
      vx += (rand() - 0.5) * 44;
      vy += (rand() - 0.5) * 44;
      bctx.lineTo(vx, vy);
    }
    bctx.stroke();
  }

  // 8. Soft Halo Sprite (strobes, beacons, floodlight flares)
  const lc = makeCanvas(128, 128);
  const lctx = lc.getContext('2d');
  const lg = lctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  lg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  lg.addColorStop(0.16, 'rgba(255,245,220,0.88)');
  lg.addColorStop(0.42, 'rgba(255,205,140,0.28)');
  lg.addColorStop(0.75, 'rgba(255,180,90,0.06)');
  lg.addColorStop(1.0, 'rgba(255,180,90,0.0)');
  lctx.fillStyle = lg;
  lctx.fillRect(0, 0, 128, 128);

  // 9. Underwater Bubble Sprite
  const buc = makeCanvas(64, 64);
  const buctx = buc.getContext('2d');
  const bg = buctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  bg.addColorStop(0.0, 'rgba(210,245,255,0.08)');
  bg.addColorStop(0.62, 'rgba(180,235,255,0.22)');
  bg.addColorStop(0.84, 'rgba(230,250,255,0.78)');
  bg.addColorStop(0.95, 'rgba(255,255,255,0.45)');
  bg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  buctx.fillStyle = bg;
  buctx.beginPath(); buctx.arc(32, 32, 30, 0, Math.PI * 2); buctx.fill();
  // Specular glint
  buctx.fillStyle = 'rgba(255,255,255,0.92)';
  buctx.beginPath(); buctx.ellipse(22, 20, 6.5, 4.0, -0.55, 0, Math.PI * 2); buctx.fill();

  return {
    yellowHull: configureTex(yc, { srgb: true, aniso }),
    yellowRough: configureTex(yr, { srgb: false, aniso }),
    yellowBump: configureTex(yb, { srgb: false, aniso }),
    whiteHull: configureTex(wc, { srgb: true, aniso }),
    titanium: configureTex(tc, { repeatX: 2, repeatY: 2, srgb: true, aniso }),
    hazard: configureTex(hc, { repeatX: 3, repeatY: 1, srgb: true, aniso }),
    console: configureTex(cc, { srgb: true, clamp: true, aniso }),
    crate: configureTex(krc, { srgb: true, aniso }),
    basalt: configureTex(bc, { repeatX: 2, repeatY: 2, srgb: true, aniso }),
    halo: configureTex(lc, { srgb: true, clamp: true, aniso: 1 }),
    bubble: configureTex(buc, { srgb: true, clamp: true, aniso: 1 })
  };
}
