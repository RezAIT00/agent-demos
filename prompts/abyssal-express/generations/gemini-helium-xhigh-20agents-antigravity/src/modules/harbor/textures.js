import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureRepeat(tex, rx = 1, ry = 1, srgb = true, aniso = 8) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates 4 distinct architectural skyscraper curtain-wall texture sets.
 * Each set has { map, emissiveMap, roughnessMap }.
 * Baked vertical sunset reflection gradient gives towers rich golden-hour sheen
 * from every camera angle, while emissiveMap supplies believable clustered warm office lights.
 */
export function createFacadeTextureSets(rng) {
  const themes = [
    {
      name: 'champagne_glass',
      glassTop: '#1d3654',
      glassMid: '#3a5c78',
      glassBot: '#7d5b49',
      sunBand: 'rgba(255, 198, 128, 0.42)',
      mullion: '#9eaab5',
      spandrel: '#2b3b4e',
      cols: 22,
      rows: 42,
      emissivePalette: ['#ffd496', '#ffbc70', '#fff0d1', '#ffdca8', '#cfe8ff'],
      litChance: 0.36,
      diagrid: false,
      louvers: false
    },
    {
      name: 'obsidian_bronze',
      glassTop: '#111a28',
      glassMid: '#242e3f',
      glassBot: '#5c3c31',
      sunBand: 'rgba(255, 152, 86, 0.46)',
      mullion: '#635347',
      spandrel: '#1b1d24',
      cols: 18,
      rows: 38,
      emissivePalette: ['#ffb76b', '#ff9d4f', '#ffe0a6', '#ffd28e'],
      litChance: 0.44,
      diagrid: false,
      louvers: true
    },
    {
      name: 'pearl_coastal',
      glassTop: '#264b68',
      glassMid: '#4c7592',
      glassBot: '#947c6e',
      sunBand: 'rgba(255, 224, 172, 0.36)',
      mullion: '#cfd6dc',
      spandrel: '#b6bec4',
      cols: 20,
      rows: 34,
      emissivePalette: ['#ffe6bc', '#ffd394', '#fff6e0', '#b8ecff'],
      litChance: 0.30,
      diagrid: false,
      louvers: true
    },
    {
      name: 'diagrid_future',
      glassTop: '#142c47',
      glassMid: '#285272',
      glassBot: '#6b5357',
      sunBand: 'rgba(255, 180, 118, 0.38)',
      mullion: '#b9c6d4',
      spandrel: '#203245',
      cols: 22,
      rows: 44,
      emissivePalette: ['#ffe0a8', '#ffba73', '#9ae7ff', '#fff2d8'],
      litChance: 0.38,
      diagrid: true,
      louvers: false
    }
  ];

  return themes.map((th) => {
    const W = 512, H = 1024;
    const cMap = makeCanvas(W, H);
    const ctxM = cMap.getContext('2d');
    const cEmi = makeCanvas(W, H);
    const ctxE = cEmi.getContext('2d');
    const cRgh = makeCanvas(W, H);
    const ctxR = cRgh.getContext('2d');

    // Sky/sunset vertical gradient base in glass
    const g = ctxM.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.0, th.glassTop);
    g.addColorStop(0.45, th.glassMid);
    g.addColorStop(0.80, th.glassBot);
    g.addColorStop(1.0, '#2a2224');
    ctxM.fillStyle = g;
    ctxM.fillRect(0, 0, W, H);

    // Subtle golden-hour cloud/horizon specular streak reflected on curtain wall
    const streak = ctxM.createLinearGradient(0, H * 0.25, W, H * 0.72);
    streak.addColorStop(0.0, 'rgba(255, 210, 150, 0.0)');
    streak.addColorStop(0.38, th.sunBand);
    streak.addColorStop(0.54, 'rgba(255, 232, 188, 0.26)');
    streak.addColorStop(0.75, 'rgba(255, 160, 96, 0.14)');
    streak.addColorStop(1.0, 'rgba(255, 160, 96, 0.0)');
    ctxM.fillStyle = streak;
    ctxM.fillRect(0, 0, W, H);

    ctxE.fillStyle = '#000000';
    ctxE.fillRect(0, 0, W, H);

    // Default shiny glass roughness (dark = low roughness)
    ctxR.fillStyle = '#262626';
    ctxR.fillRect(0, 0, W, H);

    const cw = W / th.cols;
    const rh = H / th.rows;

    // Mechanical dark sky-lobby bands (1-2 per tile)
    const mechRows = new Set([Math.floor(th.rows * 0.34), Math.floor(th.rows * 0.72)]);

    for (let r = 0; r < th.rows; r++) {
      const y = r * rh;
      const isMech = mechRows.has(r);
      // Coherent floorplate occupancy so offices glow in realistic clusters
      const floorBias = isMech ? 0.0 : (0.12 + rng() * 0.75);
      let bandLit = rng() < 0.45;
      const bandColor = th.emissivePalette[Math.floor(rng() * th.emissivePalette.length)];

      if (isMech) {
        ctxM.fillStyle = '#141920';
        ctxM.fillRect(0, y, W, rh);
        ctxR.fillStyle = '#b0b0b0';
        ctxR.fillRect(0, y, W, rh);
        // Horizontal louver slats
        ctxM.fillStyle = '#2d3540';
        for (let ly = 2; ly < rh; ly += 4) {
          ctxM.fillRect(0, y + ly, W, 1.5);
        }
        // Subtle safety strip in mechanical floor
        if (rng() < 0.55) {
          ctxE.fillStyle = 'rgba(255, 196, 118, 0.28)';
          ctxE.fillRect(0, y + rh * 0.45, W, 2.5);
        }
        continue;
      }

      for (let c = 0; c < th.cols; c++) {
        const x = c * cw;
        if (rng() < 0.22) bandLit = rng() < th.litChance * (0.5 + floorBias);
        const cellLit = bandLit && rng() < 0.72;

        // Slight per-pane glass reflection variation
        const tint = (rng() - 0.5) * 18;
        if (tint > 0) {
          ctxM.fillStyle = `rgba(255, 224, 180, ${(tint / 255).toFixed(3)})`;
        } else {
          ctxM.fillStyle = `rgba(8, 22, 42, ${(-tint / 180).toFixed(3)})`;
        }
        ctxM.fillRect(x + 2, y + 4, cw - 4, rh - 8);

        if (cellLit) {
          const col = rng() < 0.75 ? bandColor : th.emissivePalette[Math.floor(rng() * th.emissivePalette.length)];
          const brightness = 0.55 + rng() * 0.45;
          ctxE.save();
          ctxE.globalAlpha = brightness;
          ctxE.fillStyle = col;
          ctxE.fillRect(x + 3, y + 6, cw - 6, rh - 12);
          // Interior blind / desk silhouette stripe for realism
          ctxE.fillStyle = 'rgba(28, 16, 8, 0.45)';
          const blindH = (rh - 12) * (0.15 + rng() * 0.35);
          ctxE.fillRect(x + 3, y + 6, cw - 6, blindH);
          // Bright ceiling tube strip
          ctxE.fillStyle = '#fff5e0';
          ctxE.fillRect(x + 5, y + 8, cw - 10, 2);
          ctxE.restore();

          // Warm lit interior faintly visible in diffuse map too
          ctxM.save();
          ctxM.globalAlpha = 0.34;
          ctxM.fillStyle = col;
          ctxM.fillRect(x + 3, y + 6, cw - 6, rh - 12);
          ctxM.restore();
        }
      }

      // Floorplate spandrel beam
      ctxM.fillStyle = th.spandrel;
      ctxM.fillRect(0, y, W, 6);
      ctxM.fillStyle = 'rgba(255, 220, 175, 0.22)';
      ctxM.fillRect(0, y + 5, W, 1.5);
      ctxR.fillStyle = '#8c8c8c';
      ctxR.fillRect(0, y, W, 6);

      if (th.louvers && r % 2 === 0) {
        ctxM.fillStyle = 'rgba(215, 200, 185, 0.28)';
        ctxM.fillRect(0, y + rh * 0.52, W, 2);
      }
    }

    // Vertical mullions & sun-catching titanium fins
    for (let c = 0; c < th.cols; c++) {
      const x = c * cw;
      const major = c % 4 === 0;
      const mw = major ? 4.5 : 2;
      ctxM.fillStyle = th.mullion;
      ctxM.fillRect(x - mw * 0.5, 0, mw, H);
      ctxR.fillStyle = major ? '#686868' : '#7a7a7a';
      ctxR.fillRect(x - mw * 0.5, 0, mw, H);
    }

    // Optional futuristic diagrid exoskeleton overlay
    if (th.diagrid) {
      ctxM.save();
      ctxM.strokeStyle = 'rgba(220, 226, 234, 0.85)';
      ctxM.lineWidth = 6;
      const stepX = W / 4;
      const stepY = H / 8;
      for (let i = -8; i <= 12; i++) {
        ctxM.beginPath();
        ctxM.moveTo(i * stepX, 0);
        ctxM.lineTo(i * stepX + H * 0.5, H);
        ctxM.stroke();
        ctxM.beginPath();
        ctxM.moveTo(i * stepX, 0);
        ctxM.lineTo(i * stepX - H * 0.5, H);
        ctxM.stroke();
      }
      ctxM.restore();

      ctxE.save();
      ctxE.strokeStyle = 'rgba(255, 202, 130, 0.14)';
      ctxE.lineWidth = 2;
      for (let i = -8; i <= 12; i++) {
        ctxE.beginPath();
        ctxE.moveTo(i * stepX, 0);
        ctxE.lineTo(i * stepX + H * 0.5, H);
        ctxE.stroke();
      }
      ctxE.restore();
    }

    // Subtle sunset-lit vertical sky atrium ribbon on one side of the tile
    if (th.name === 'diagrid_future') {
      ctxE.fillStyle = 'rgba(255, 208, 132, 0.55)';
      ctxE.fillRect(W * 0.48, 0, 5, H);
    }

    return {
      map: configureRepeat(new THREE.CanvasTexture(cMap), 1, 1, true),
      emissiveMap: configureRepeat(new THREE.CanvasTexture(cEmi), 1, 1, true),
      roughnessMap: configureRepeat(new THREE.CanvasTexture(cRgh), 1, 1, false)
    };
  });
}

/**
 * Coastal granite/travertine promenade & seawall paving texture.
 */
export function createPromenadeTexture(rng) {
  const S = 512;
  const cMap = makeCanvas(S, S);
  const ctx = cMap.getContext('2d');
  const cRgh = makeCanvas(S, S);
  const ctxR = cRgh.getContext('2d');

  ctx.fillStyle = '#9a8f84';
  ctx.fillRect(0, 0, S, S);
  ctxR.fillStyle = '#a8a8a8';
  ctxR.fillRect(0, 0, S, S);

  const cols = 8, rows = 16;
  const cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 132 + Math.floor((rng() - 0.5) * 28);
      const warm = Math.floor(rng() * 14);
      ctx.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.5)},${shade - 6})`;
      ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      const rg = 130 + Math.floor(rng() * 60);
      ctxR.fillStyle = `rgb(${rg},${rg},${rg})`;
      ctxR.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }
  // Fine surface grain
  for (let i = 0; i < 4500; i++) {
    const x = rng() * S, y = rng() * S;
    const v = rng() > 0.5 ? 'rgba(255,240,220,0.08)' : 'rgba(30,24,20,0.09)';
    ctx.fillStyle = v;
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(cMap), 10, 10, true),
    roughnessMap: configureRepeat(new THREE.CanvasTexture(cRgh), 10, 10, false)
  };
}

/**
 * Stratified coastal basalt cliff texture for headland and sea stacks.
 */
export function createCliffRockTexture(rng) {
  const S = 512;
  const cMap = makeCanvas(S, S);
  const ctx = cMap.getContext('2d');
  const cBump = makeCanvas(S, S);
  const ctxB = cBump.getContext('2d');

  ctx.fillStyle = '#47423e';
  ctx.fillRect(0, 0, S, S);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);

  // Horizontal stratified sedimentary / basalt layers
  for (let y = 0; y < S; y += 6) {
    const h = 4 + rng() * 14;
    const base = 52 + Math.floor(rng() * 38);
    const warm = Math.floor(rng() * 18);
    ctx.fillStyle = `rgba(${base + warm},${base + Math.floor(warm * 0.55)},${base - 4},0.72)`;
    ctx.fillRect(0, y, S, h);

    const b = 70 + Math.floor(rng() * 120);
    ctxB.fillStyle = `rgba(${b},${b},${b},0.6)`;
    ctxB.fillRect(0, y, S, h);
  }
  // Vertical cleavage cracks
  for (let i = 0; i < 65; i++) {
    let x = rng() * S;
    ctx.strokeStyle = `rgba(24, 20, 18, ${(0.25 + rng() * 0.4).toFixed(2)})`;
    ctx.lineWidth = 1 + rng() * 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 32; y <= S; y += 32) {
      x += (rng() - 0.5) * 14;
      ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctxB.strokeStyle = 'rgba(20,20,20,0.5)';
    ctxB.lineWidth = ctx.lineWidth;
    ctxB.stroke();
  }
  // Warm golden lichen speckles
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rng() < 0.6 ? 'rgba(130, 128, 76, 0.16)' : 'rgba(220, 198, 165, 0.08)';
    ctx.fillRect(rng() * S, rng() * S, 2 + rng() * 4, 2 + rng() * 3);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(cMap), 3, 2, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(cBump), 3, 2, false)
  };
}

/**
 * Crisp white-and-crimson lighthouse tower band texture with porthole windows.
 */
export function createLighthouseTexture(rng) {
  const W = 512, H = 512;
  const cMap = makeCanvas(W, H);
  const ctx = cMap.getContext('2d');
  const cEmi = makeCanvas(W, H);
  const ctxE = cEmi.getContext('2d');

  ctxE.fillStyle = '#000';
  ctxE.fillRect(0, 0, W, H);

  const bands = 5;
  const bh = H / bands;
  for (let i = 0; i < bands; i++) {
    // Classic alternating white and crimson (top white/crimson, bottom white)
    ctx.fillStyle = i % 2 === 1 ? '#b82528' : '#efe7da';
    ctx.fillRect(0, i * bh, W, bh + 1);
    // Subtle band edge weathering
    ctx.fillStyle = 'rgba(40,28,22,0.12)';
    ctx.fillRect(0, (i + 1) * bh - 4, W, 4);
  }
  // Vertical weathering streaks
  for (let i = 0; i < 240; i++) {
    const x = rng() * W;
    const h = 40 + rng() * 140;
    const y = rng() * H;
    ctx.fillStyle = 'rgba(60, 48, 38, 0.05)';
    ctx.fillRect(x, y, 2 + rng() * 3, h);
  }
  // Dark coastal salt grime near base
  const grime = ctx.createLinearGradient(0, H * 0.85, 0, H);
  grime.addColorStop(0, 'rgba(35,32,26,0)');
  grime.addColorStop(1, 'rgba(35,32,26,0.42)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, H * 0.85, W, H * 0.15);

  // Small arched porthole windows on alternating faces
  for (let i = 0; i < 4; i++) {
    const wy = H * (0.22 + i * 0.19);
    const wx = ((i * 0.31 + 0.12) % 1.0) * W;
    ctx.fillStyle = '#241c18';
    ctx.fillRect(wx - 7, wy - 12, 14, 24);
    ctx.fillStyle = '#ffd080';
    ctx.fillRect(wx - 4.5, wy - 9, 9, 18);
    ctxE.fillStyle = '#ffbe66';
    ctxE.fillRect(wx - 4.5, wy - 9, 9, 18);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(cMap), 1, 1, true),
    emissiveMap: configureRepeat(new THREE.CanvasTexture(cEmi), 1, 1, true)
  };
}

/**
 * Etched diagrid glass texture for the curved Arrival Terminal canopy vault.
 */
export function createTerminalGlassTexture() {
  const S = 512;
  const cMap = makeCanvas(S, S);
  const ctx = cMap.getContext('2d');
  const cAlpha = makeCanvas(S, S);
  const ctxA = cAlpha.getContext('2d');

  // Warm sunset-tinted reflective cyan-gold skylight glass
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0.0, '#7ab0cc');
  g.addColorStop(0.5, '#d8c2a8');
  g.addColorStop(1.0, '#a6bcd0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  ctxA.fillStyle = '#484848'; // translucent glass panes
  ctxA.fillRect(0, 0, S, S);

  // Crisp steel diagrid lines (opaque)
  ctx.strokeStyle = '#dde4ec';
  ctx.lineWidth = 10;
  ctxA.strokeStyle = '#f2f2f2';
  ctxA.lineWidth = 10;
  const step = S / 4;
  for (let i = -4; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step + S, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step - S, S); ctx.stroke();
    ctxA.beginPath(); ctxA.moveTo(i * step, 0); ctxA.lineTo(i * step + S, S); ctxA.stroke();
    ctxA.beginPath(); ctxA.moveTo(i * step, 0); ctxA.lineTo(i * step - S, S); ctxA.stroke();
  }
  // Fine horizontal purlins
  ctx.strokeStyle = 'rgba(180,192,204,0.85)';
  ctx.lineWidth = 4;
  ctxA.strokeStyle = '#bcbcbc';
  ctxA.lineWidth = 4;
  for (let y = 0; y <= S; y += step * 0.5) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
    ctxA.beginPath(); ctxA.moveTo(0, y); ctxA.lineTo(S, y); ctxA.stroke();
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(cMap), 6, 4, true),
    alphaMap: configureRepeat(new THREE.CanvasTexture(cAlpha), 6, 4, false)
  };
}

/**
 * Soft radial additive glow sprite texture for beacons, lamps, and sun glints.
 */
export function createGlowSpriteTexture() {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.16, 'rgba(255,244,218,0.88)');
  g.addColorStop(0.42, 'rgba(255,198,128,0.30)');
  g.addColorStop(1.0, 'rgba(255,140,64,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft horizon-glow billboard texture behind the central skyline.
 */
export function createCityHazeTexture() {
  const W = 512, H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  // Pure elliptical radial falloff so all 4 card edges fade smoothly to 0.0 (zero visible seam!)
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W * 0.5, H * 0.55);
  ctx.scale(1.0, 0.5);
  const g = ctx.createRadialGradient(0, 0, 12, 0, 0, W * 0.48);
  g.addColorStop(0.0, 'rgba(255, 192, 118, 0.34)');
  g.addColorStop(0.38, 'rgba(255, 166, 94, 0.20)');
  g.addColorStop(0.72, 'rgba(255, 138, 72, 0.06)');
  g.addColorStop(1.0, 'rgba(255, 128, 62, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(-W * 0.5, -H, W, H * 2);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
