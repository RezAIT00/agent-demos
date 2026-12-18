import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1, clamp = false, aniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

// Brushed pearl-titanium aerospace hull material maps (albedo, roughness, bump)
export function createTitaniumMaps(rng) {
  const w = 1024;
  const h = 512;
  const cCol = makeCanvas(w, h);
  const cRgh = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);

  const gCol = cCol.getContext('2d');
  const gRgh = cRgh.getContext('2d');
  const gBmp = cBmp.getContext('2d');

  // Sleek cool pearl-titanium vertical gradient
  const grad = gCol.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#dce6ef');
  grad.addColorStop(0.32, '#c8d6e3');
  grad.addColorStop(0.65, '#aebfcc');
  grad.addColorStop(1.0, '#8091a1');
  gCol.fillStyle = grad;
  gCol.fillRect(0, 0, w, h);

  gRgh.fillStyle = '#3d3d3d'; // ~0.24 roughness base
  gRgh.fillRect(0, 0, w, h);

  gBmp.fillStyle = '#808080';
  gBmp.fillRect(0, 0, w, h);

  // Fine directional horizontal brushed streaks
  for (let i = 0; i < 2400; i++) {
    const y = rng() * h;
    const x = rng() * w;
    const len = 40 + rng() * 240;
    const light = rng() > 0.5;
    gCol.fillStyle = light ? `rgba(255,255,255,${0.02 + rng() * 0.045})` : `rgba(30,45,60,${0.015 + rng() * 0.04})`;
    gCol.fillRect(x, y, len, 1);

    const rv = Math.floor(40 + rng() * 44);
    gRgh.fillStyle = `rgb(${rv},${rv},${rv})`;
    gRgh.fillRect(x, y, len, 1);

    const bv = light ? 136 : 120;
    gBmp.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    gBmp.fillRect(x, y, len, 1);
  }

  // Aerospace panel seam lines
  const panelXs = [128, 384, 640, 896];
  for (const px of panelXs) {
    gCol.fillStyle = 'rgba(22,34,48,0.42)';
    gCol.fillRect(px, 0, 2, h);
    gCol.fillStyle = 'rgba(240,248,255,0.28)';
    gCol.fillRect(px + 2, 0, 1, h);

    gRgh.fillStyle = '#999999';
    gRgh.fillRect(px, 0, 2, h);

    gBmp.fillStyle = '#383838';
    gBmp.fillRect(px, 0, 2, h);

    // Recessed flush micro-fasteners flanking seams
    for (let ry = 22; ry < h; ry += 38) {
      for (const dx of [-8, 9]) {
        gCol.fillStyle = 'rgba(40,56,74,0.42)';
        gCol.beginPath(); gCol.arc(px + dx, ry, 1.5, 0, Math.PI * 2); gCol.fill();
        gBmp.fillStyle = '#484848';
        gBmp.beginPath(); gBmp.arc(px + dx, ry, 1.5, 0, Math.PI * 2); gBmp.fill();
      }
    }
  }

  // Horizontal structural lap seam
  for (const py of [104, 340]) {
    gCol.fillStyle = 'rgba(20,30,44,0.34)';
    gCol.fillRect(0, py, w, 2);
    gCol.fillStyle = 'rgba(235,246,255,0.24)';
    gCol.fillRect(0, py + 2, w, 1);
    gBmp.fillStyle = '#444444';
    gBmp.fillRect(0, py, w, 2);
  }

  // Slight tonal sheen variation between neighboring panels
  for (let i = 0; i < panelXs.length; i++) {
    const x0 = panelXs[i];
    const x1 = i + 1 < panelXs.length ? panelXs[i + 1] : w;
    const tint = (i % 2 === 0) ? 'rgba(255,255,255,0.03)' : 'rgba(10,20,32,0.03)';
    gCol.fillStyle = tint;
    gCol.fillRect(x0, 0, x1 - x0, h);
  }

  return {
    map: finalizeTexture(cCol, { srgb: true }),
    roughnessMap: finalizeTexture(cRgh, { srgb: false }),
    bumpMap: finalizeTexture(cBmp, { srgb: false })
  };
}

// Crisp diagonal 2x2 twill obsidian carbon fiber texture set
export function createCarbonMaps() {
  const s = 256;
  const cCol = makeCanvas(s, s);
  const cRgh = makeCanvas(s, s);
  const cBmp = makeCanvas(s, s);

  const gCol = cCol.getContext('2d');
  const gRgh = cRgh.getContext('2d');
  const gBmp = cBmp.getContext('2d');

  gCol.fillStyle = '#11161d';
  gCol.fillRect(0, 0, s, s);
  gRgh.fillStyle = '#606060';
  gRgh.fillRect(0, 0, s, s);
  gBmp.fillStyle = '#666666';
  gBmp.fillRect(0, 0, s, s);

  const cell = 16;
  for (let y = 0; y < s; y += cell) {
    for (let x = 0; x < s; x += cell) {
      const ix = (x / cell) | 0;
      const iy = (y / cell) | 0;
      const phase = (ix + iy) % 4;
      const isWarp = phase < 2;

      if (isWarp) {
        const g = gCol.createLinearGradient(x, y, x + cell, y);
        g.addColorStop(0.0, '#10151c');
        g.addColorStop(0.5, '#252f3b');
        g.addColorStop(1.0, '#0f141a');
        gCol.fillStyle = g;
        gCol.fillRect(x, y, cell, cell);

        gRgh.fillStyle = '#3f3f3f';
        gRgh.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        gBmp.fillStyle = '#aaaaaa';
        gBmp.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      } else {
        const g = gCol.createLinearGradient(x, y, x, y + cell);
        g.addColorStop(0.0, '#0d1218');
        g.addColorStop(0.5, '#1d2530');
        g.addColorStop(1.0, '#0c1016');
        gCol.fillStyle = g;
        gCol.fillRect(x, y, cell, cell);

        gRgh.fillStyle = '#747474';
        gRgh.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        gBmp.fillStyle = '#484848';
        gBmp.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
  }

  return {
    map: finalizeTexture(cCol, { srgb: true, repeatX: 16, repeatY: 6 }),
    roughnessMap: finalizeTexture(cRgh, { srgb: false, repeatX: 16, repeatY: 6 }),
    bumpMap: finalizeTexture(cBmp, { srgb: false, repeatX: 16, repeatY: 6 })
  };
}

// High-resolution transparent side livery panel per car — crisp typography & door details
// Always oriented left-to-right from the viewer standing outside either side.
export function createLiveryTexture({ carCode, carLabel, isLead, isTail }) {
  const w = 2048;
  const h = 384;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Subtle metallic lower accent wave stripe
  const stripeGrad = ctx.createLinearGradient(0, 0, w, 0);
  stripeGrad.addColorStop(0.0, 'rgba(0,224,255,0.0)');
  stripeGrad.addColorStop(0.06, 'rgba(0,224,255,0.92)');
  stripeGrad.addColorStop(0.5, 'rgba(130,248,255,1.0)');
  stripeGrad.addColorStop(0.94, 'rgba(0,224,255,0.92)');
  stripeGrad.addColorStop(1.0, 'rgba(0,224,255,0.0)');

  ctx.fillStyle = stripeGrad;
  ctx.fillRect(0, 300, w, 9);
  // Crisp thin graphite shoulder accent band
  ctx.fillStyle = 'rgba(10,20,34,0.88)';
  ctx.fillRect(0, 274, w, 20);
  // Micro cyan hairline above graphite band
  ctx.fillStyle = 'rgba(52,232,255,0.65)';
  ctx.fillRect(48, 266, w - 96, 3);

  // Subtle oblique aero slash motifs
  ctx.save();
  ctx.fillStyle = 'rgba(0,210,245,0.22)';
  for (let i = 0; i < 4; i++) {
    const bx = 285 + i * 28;
    ctx.beginPath();
    ctx.moveTo(bx, 300);
    ctx.lineTo(bx + 18, 274);
    ctx.lineTo(bx + 30, 274);
    ctx.lineTo(bx + 12, 300);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Flush plug doors (except very front/rear tip areas)
  const doorPositions = isLead ? [230] : isTail ? [w - 390] : [200, w - 360];
  for (const dx of doorPositions) {
    // Dark inset gasket seam
    ctx.strokeStyle = 'rgba(8,14,22,0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(dx, 28, 160, 330, 18);
    ctx.stroke();

    // Inner bright titanium bezel highlight
    ctx.strokeStyle = 'rgba(220,240,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(dx + 5, 33, 150, 320, 15);
    ctx.stroke();

    // Small glazed vertical door vision slit
    ctx.fillStyle = 'rgba(8,24,38,0.88)';
    ctx.beginPath();
    ctx.roundRect(dx + 52, 54, 56, 118, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,225,255,0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Glowing door status bar + tactile actuator button
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(dx + 122, 198, 10, 48);
    ctx.strokeStyle = 'rgba(20,32,46,0.9)';
    ctx.fillStyle = 'rgba(180,210,235,0.7)';
    ctx.beginPath();
    ctx.arc(dx + 127, 268, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tiny safety stencil below window
    ctx.fillStyle = 'rgba(195,222,240,0.8)';
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PRESSURE SEAL', dx + 26, 200);
    ctx.fillStyle = '#38e8ff';
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('AUTO', dx + 56, 224);
  }

  // Hero dark backdrop band right behind wordmark for unmistakable readability
  const titleCenterX = isLead ? 980 : isTail ? 1050 : w * 0.5;
  ctx.save();
  ctx.fillStyle = 'rgba(9,17,28,0.78)';
  ctx.beginPath();
  ctx.moveTo(titleCenterX - 510, 74);
  ctx.lineTo(titleCenterX + 510, 74);
  ctx.lineTo(titleCenterX + 485, 212);
  ctx.lineTo(titleCenterX - 535, 212);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,232,255,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Sharp custom wing/wave icon emblem left of title
  const emblemX = titleCenterX - 442;
  const emblemY = 143;
  ctx.save();
  ctx.strokeStyle = '#00eaff';
  ctx.fillStyle = '#00eaff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(emblemX - 46, emblemY + 20);
  ctx.lineTo(emblemX - 4, emblemY - 28);
  ctx.lineTo(emblemX + 42, emblemY - 28);
  ctx.lineTo(emblemX + 10, emblemY + 8);
  ctx.lineTo(emblemX + 48, emblemY + 8);
  ctx.lineTo(emblemX + 26, emblemY + 28);
  ctx.lineTo(emblemX - 18, emblemY + 28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Main wide-tracked wordmark: ABYSSAL EXPRESS
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = '800 76px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#f2f9ff';
  const mainText = 'ABYSSAL EXPRESS';
  const letterSpacing = 4.5;
  let totalW = 0;
  for (const ch of mainText) totalW += ctx.measureText(ch).width + letterSpacing;
  let cx = titleCenterX - totalW * 0.5 + 34;
  for (const ch of mainText) {
    ctx.fillText(ch, cx, 134);
    cx += ctx.measureText(ch).width + letterSpacing;
  }

  // Sub-line technical badge: AE-01  ·  400 KM/H  ·  HADAL MAGLEV
  ctx.font = '700 26px "Consolas", "Segoe UI", monospace';
  ctx.fillStyle = '#38ecff';
  ctx.fillText(`${carCode}  //  400 KM/H  //  HADAL DEPTH CLASS`, titleCenterX - 332, 186);
  ctx.restore();

  // Large crisp car code badge near front/rear edge
  ctx.save();
  const badgeX = isLead ? w - 410 : isTail ? 200 : w - 580;
  ctx.fillStyle = '#0c1623';
  ctx.fillRect(badgeX, 92, 182, 92);
  ctx.strokeStyle = '#00eaff';
  ctx.lineWidth = 4;
  ctx.strokeRect(badgeX, 92, 182, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 50px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(carCode, badgeX + 91, 131);

  ctx.fillStyle = '#5eefff';
  ctx.font = '700 18px "Consolas", monospace';
  ctx.fillText(carLabel, badgeX + 91, 166);
  ctx.restore();

  // Fine lower safety & telemetry stencils along bottom band
  ctx.fillStyle = 'rgba(220,238,255,0.82)';
  ctx.font = '600 17px "Consolas", monospace';
  ctx.fillText('CAUTION: SUPERCONDUCTING EM FIELD', 440, 338);
  ctx.fillText('MAX DEPTH 420M  ·  TITANIUM-CARBON MONOCOQUE', w - 890, 338);

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

// Emissive mask for crisp glowing livery elements (cyan stripe, AE-01 outline, door bars)
export function createLiveryEmissiveTexture({ carCode, isLead, isTail }) {
  const w = 2048;
  const h = 384;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Glowing cyan waistline stripe
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0.0, '#000000');
  g.addColorStop(0.05, '#00b8d9');
  g.addColorStop(0.5, '#76f8ff');
  g.addColorStop(0.95, '#00b8d9');
  g.addColorStop(1.0, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 300, w, 9);
  ctx.fillStyle = '#0d7388';
  ctx.fillRect(48, 266, w - 96, 3);

  const doorPositions = isLead ? [230] : isTail ? [w - 390] : [200, w - 360];
  for (const dx of doorPositions) {
    ctx.fillStyle = '#00f6ff';
    ctx.fillRect(dx + 122, 198, 10, 48);
  }

  // Subtle glow on emblem & AE-0x tag
  const titleCenterX = isLead ? 980 : isTail ? 1050 : w * 0.5;
  const emblemX = titleCenterX - 442;
  const emblemY = 143;
  ctx.fillStyle = '#00e6ff';
  ctx.beginPath();
  ctx.moveTo(emblemX - 46, emblemY + 20);
  ctx.lineTo(emblemX - 4, emblemY - 28);
  ctx.lineTo(emblemX + 42, emblemY - 28);
  ctx.lineTo(emblemX + 10, emblemY + 8);
  ctx.lineTo(emblemX + 48, emblemY + 8);
  ctx.lineTo(emblemX + 26, emblemY + 28);
  ctx.lineTo(emblemX - 18, emblemY + 28);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#008ea8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(titleCenterX - 510, 74);
  ctx.lineTo(titleCenterX + 510, 74);
  ctx.lineTo(titleCenterX + 485, 212);
  ctx.lineTo(titleCenterX - 535, 212);
  ctx.closePath();
  ctx.stroke();

  // Gentle illuminated sub-text so name glows subtly in pitch-black Leviathan trench
  ctx.textBaseline = 'middle';
  ctx.font = '800 76px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#2d687d';
  const mainText = 'ABYSSAL EXPRESS';
  const letterSpacing = 4.5;
  let totalW = 0;
  for (const ch of mainText) totalW += ctx.measureText(ch).width + letterSpacing;
  let cx = titleCenterX - totalW * 0.5 + 34;
  for (const ch of mainText) {
    ctx.fillText(ch, cx, 134);
    cx += ctx.measureText(ch).width + letterSpacing;
  }

  ctx.font = '700 26px "Consolas", "Segoe UI", monospace';
  ctx.fillStyle = '#00d8f5';
  ctx.fillText(`${carCode}  //  400 KM/H  //  HADAL DEPTH CLASS`, titleCenterX - 332, 186);

  const badgeX = isLead ? w - 410 : isTail ? 200 : w - 580;
  ctx.strokeStyle = '#00e6ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(badgeX, 92, 182, 92);

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

// Maglev induction skirt copper-cyan cooling louvers & stencil texture
export function createSkirtMaps() {
  const w = 512;
  const h = 192;
  const cCol = makeCanvas(w, h);
  const cEmi = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);

  const gCol = cCol.getContext('2d');
  const gEmi = cEmi.getContext('2d');
  const gBmp = cBmp.getContext('2d');

  gCol.fillStyle = '#141a22';
  gCol.fillRect(0, 0, w, h);
  gEmi.fillStyle = '#000000';
  gEmi.fillRect(0, 0, w, h);
  gBmp.fillStyle = '#707070';
  gBmp.fillRect(0, 0, w, h);

  // Diagonal cooling vents & recessed induction coils
  for (let x = 22; x < w - 22; x += 26) {
    gCol.fillStyle = '#070a0f';
    gCol.fillRect(x, 34, 14, 72);
    // Warm copper coil glint behind louvers
    gCol.fillStyle = '#8b5733';
    gCol.fillRect(x + 2, 42, 4, 56);
    gBmp.fillStyle = '#202020';
    gBmp.fillRect(x, 34, 14, 72);
  }

  // Segmented superconducting cyan coil bar along bottom edge
  for (let x = 16; x < w - 16; x += 48) {
    gCol.fillStyle = '#0c4e5c';
    gCol.fillRect(x, 134, 38, 22);
    gEmi.fillStyle = '#00f0ff';
    gEmi.fillRect(x + 2, 137, 34, 16);
    gBmp.fillStyle = '#d0d0d0';
    gBmp.fillRect(x, 134, 38, 22);
  }

  // Top brushed trim line
  gCol.fillStyle = '#4e5d6d';
  gCol.fillRect(0, 10, w, 8);
  gCol.fillStyle = '#7f93a8';
  gCol.fillRect(0, 118, w, 5);

  // Subtle amber warning chevron endcaps
  gCol.fillStyle = '#e3a13b';
  gCol.fillRect(8, 136, 5, 18);
  gCol.fillRect(w - 13, 136, 5, 18);

  return {
    map: finalizeTexture(cCol, { srgb: true, clamp: true }),
    emissiveMap: finalizeTexture(cEmi, { srgb: true, clamp: true }),
    bumpMap: finalizeTexture(cBmp, { srgb: false, clamp: true })
  };
}

// Subtle ceramic dot-matrix frit texture along glass canopy edges
export function createGlassFritTexture() {
  const w = 512;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Thin ceramic dark tint border along bottom sill & top spine edges
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(6,12,18,0.85)');
  grad.addColorStop(0.08, 'rgba(8,20,30,0.38)');
  grad.addColorStop(0.24, 'rgba(18,46,64,0.06)');
  grad.addColorStop(0.76, 'rgba(18,46,64,0.06)');
  grad.addColorStop(0.92, 'rgba(8,18,26,0.45)');
  grad.addColorStop(1.0, 'rgba(6,10,16,0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Ceramic frit dot pattern along upper and lower transitions
  ctx.fillStyle = 'rgba(8,12,18,0.68)';
  for (let x = 0; x < w; x += 8) {
    for (let row = 0; row < 5; row++) {
      const r = 2.4 - row * 0.42;
      if (r <= 0.3) continue;
      ctx.beginPath(); ctx.arc(x + (row % 2) * 4, 8 + row * 7, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + (row % 2) * 4, h - 8 - row * 7, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  return finalizeTexture(canvas, { srgb: true, repeatX: 2, repeatY: 1, clamp: true });
}

// Elastomer ribbed bellows texture
export function createBellowsTexture() {
  const w = 256;
  const h = 128;
  const cCol = makeCanvas(w, h);
  const cBmp = makeCanvas(w, h);
  const gCol = cCol.getContext('2d');
  const gBmp = cBmp.getContext('2d');

  for (let x = 0; x < w; x++) {
    const wave = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 16);
    const v = Math.floor(14 + wave * 34);
    gCol.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    gCol.fillRect(x, 0, 1, h);
    const b = Math.floor(40 + wave * 195);
    gBmp.fillStyle = `rgb(${b},${b},${b})`;
    gBmp.fillRect(x, 0, 1, h);
  }
  return {
    map: finalizeTexture(cCol, { srgb: true, repeatX: 1, repeatY: 1 }),
    bumpMap: finalizeTexture(cBmp, { srgb: false, repeatX: 1, repeatY: 1 })
  };
}
