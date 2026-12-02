// ── window / clock textures ──────────────────────────────────────────────────
const TEX = {};
function makeBuildingTextures() {
  const rnd = mulberry32(77);
  TEX.windows = canvasTex(1024, 256, (g) => {
    for (let c = 0; c < 4; c++) {
      g.save(); g.translate(c * 256, 0); g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
      const bg = g.createRadialGradient(130 + (c - 1.5) * 22, 150, 12, 128, 140, 215);
      bg.addColorStop(0, '#fff0bd'); bg.addColorStop(0.28, '#ffc766'); bg.addColorStop(0.68, '#e8872c'); bg.addColorStop(1, '#8a3c10');
      g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
      // back wall details
      g.fillStyle = 'rgba(120,52,16,0.42)';
      if (c === 0) { g.fillRect(150, 70, 56, 44); g.fillStyle = 'rgba(255,214,140,0.5)'; g.fillRect(157, 76, 42, 32);
        g.fillStyle = 'rgba(100,42,12,0.7)'; g.fillRect(52, 196, 150, 60);
        g.beginPath(); g.moveTo(62, 150); g.lineTo(104, 150); g.lineTo(94, 118); g.lineTo(72, 118); g.fill(); g.fillRect(80, 150, 6, 50);
        const lg = g.createRadialGradient(83, 142, 2, 83, 142, 60); lg.addColorStop(0, 'rgba(255,246,205,0.95)'); lg.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = lg; g.fillRect(20, 80, 130, 125); }
      if (c === 1) { g.fillStyle = 'rgba(72,40,10,0.82)';
        for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(128, 70 + k * 34); g.lineTo(176 + k * 9, 128 + k * 35); g.lineTo(80 - k * 9, 128 + k * 35); g.fill(); }
        g.fillStyle = '#fff7d0'; for (let k = 0; k < 26; k++) { g.beginPath(); g.arc(128 + (rnd() - 0.5) * (30 + k * 3), 100 + k * 5, 2.6, 0, TAU); g.fill(); }
        g.beginPath(); g.arc(128, 66, 7, 0, TAU); g.fill(); }
      if (c === 2) { g.fillStyle = 'rgba(92,40,10,0.75)'; g.fillRect(0, 205, 256, 51);
        g.fillRect(70, 150, 15, 58); g.fillRect(160, 168, 13, 40);
        for (const [x, y] of [[77, 138], [166, 156]]) { const f = g.createRadialGradient(x, y, 1, x, y, 30); f.addColorStop(0, 'rgba(255,255,225,1)'); f.addColorStop(0.2, 'rgba(255,225,140,0.8)'); f.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = f; g.fillRect(x - 32, y - 32, 64, 64); }
        g.fillStyle = 'rgba(110,50,14,0.6)'; g.beginPath(); g.arc(122, 188, 22, PI, 0); g.fill(); }
      if (c === 3) { g.fillStyle = 'rgba(58,26,6,0.85)'; g.fillRect(0, 212, 256, 44);
        g.beginPath(); g.ellipse(140, 190, 30, 27, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(118, 154, 18, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(103, 150); g.lineTo(104, 124); g.lineTo(118, 140); g.fill(); g.beginPath(); g.moveTo(119, 139); g.lineTo(134, 126); g.lineTo(134, 152); g.fill();
        g.strokeStyle = 'rgba(58,26,6,0.85)'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(164, 204); g.quadraticCurveTo(204, 208, 196, 170); g.stroke(); }
      // curtains
      for (const side of [0, 1]) {
        g.save(); if (side) { g.translate(256, 0); g.scale(-1, 1); }
        for (let f = 0; f < 5; f++) {
          g.fillStyle = f % 2 ? 'rgba(150,38,24,0.85)' : 'rgba(186,62,32,0.8)';
          g.beginPath(); g.moveTo(f * 11, 0); g.lineTo(f * 11 + 14, 0); g.bezierCurveTo(f * 13 + 20, 90, f * 5 + 8, 130, f * 4 + 6, 158);
          g.bezierCurveTo(f * 7 + 10, 190, f * 11 + 12, 220, f * 12 + 12, 256); g.lineTo(f * 8, 256); g.fill();
        }
        g.fillStyle = 'rgba(255,196,90,0.75)'; g.fillRect(0, 152, 34, 9);
        g.restore();
      }
      g.fillStyle = 'rgba(170,44,26,0.9)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 22);
      for (let k = 8; k >= 0; k--) g.quadraticCurveTo(k * 32 + 16, 52, k * 32, 22);
      g.fill();
      drawFrost(g, 256, 256, rnd, 0.82);
      g.restore();
    }
  });
  TEX.stained = canvasTex(512, 384, (g) => {
    const pal = ['#ffb63a', '#e8532a', '#2f6fd0', '#2f9d6a', '#ffd97a', '#a5388c', '#ff8a2a', '#ffcf5e'];
    // arched lancet window
    g.fillStyle = '#1a0f08'; g.fillRect(0, 0, 512, 384);
    g.save(); g.beginPath(); g.moveTo(14, 384); g.lineTo(14, 128); g.bezierCurveTo(14, 54, 80, 14, 128, 6); g.bezierCurveTo(176, 14, 242, 54, 242, 128); g.lineTo(242, 384); g.closePath(); g.clip();
    for (let y = 0; y < 12; y++) for (let x = 0; x < 6; x++) {
      const cx = x * 44 + (y % 2) * 22, cy = y * 34;
      g.fillStyle = (Math.abs(cx - 108) < 40 && y > 2 && y < 10) ? '#ffd774' : pal[Math.floor(rnd() * pal.length)];
      g.beginPath(); g.moveTo(cx, cy + 17); g.lineTo(cx + 22, cy - 1); g.lineTo(cx + 44, cy + 17); g.lineTo(cx + 22, cy + 35); g.closePath(); g.fill();
      g.strokeStyle = '#221208'; g.lineWidth = 4; g.stroke();
    }
    g.lineWidth = 9; g.strokeStyle = '#2a170a'; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 384); g.moveTo(0, 150); g.lineTo(256, 150); g.stroke();
    const gl = g.createRadialGradient(128, 220, 20, 128, 220, 230); gl.addColorStop(0, 'rgba(255,225,150,0.5)'); gl.addColorStop(1, 'rgba(60,20,0,0.35)'); g.fillStyle = gl; g.fillRect(0, 0, 256, 384);
    g.restore();
    // rose window
    g.save(); g.translate(384, 192);
    for (let ring = 3; ring >= 1; ring--) for (let k = 0; k < 12; k++) {
      g.fillStyle = pal[(k + ring * 3) % pal.length];
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, ring * 40, (k / 12) * TAU, ((k + 1) / 12) * TAU); g.closePath(); g.fill();
      g.strokeStyle = '#221208'; g.lineWidth = 5; g.stroke();
    }
    g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fill(); g.stroke(); g.restore();
  });
  TEX.clock = canvasTex(256, 256, (g) => {
    const bg = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    bg.addColorStop(0, '#fff5d6'); bg.addColorStop(1, '#e2c891');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#3a2814'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(128, 128, 86, 0, TAU); g.stroke();
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * TAU, big = k % 5 === 0, q = k % 15 === 0;
      g.lineWidth = q ? 11 : big ? 7 : 2;
      g.beginPath(); g.moveTo(128 + Math.sin(a) * (big ? 88 : 101), 128 - Math.cos(a) * (big ? 88 : 101)); g.lineTo(128 + Math.sin(a) * 108, 128 - Math.cos(a) * 108); g.stroke();
    }
    g.lineWidth = 2;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; g.beginPath(); g.arc(128 + Math.sin(a) * 40, 128 - Math.cos(a) * 40, 9, 0, TAU); g.stroke(); }
  });
}

function cellUV(geo, u0, v0, du, dv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * du, v0 + uv.getY(i) * dv);
  return geo;
}

// a framed, mullioned, snow-silled window facing +Z
function windowUnit(B, M, w, h, cell, { frame = 0x8a5833, shutters = 0, sillSnow = true } = {}) {
  B.add('winglow', cellUV(new THREE.PlaneGeometry(w, h), cell * 0.25, 0, 0.25, 1), 0xffffff, mm(M, M4([0, 0, 0.0016])));
  const t = Math.min(0.0085, w * 0.14);
  B.add('wood', Gbox(w + t * 2, t, 0.013, 0.002), frame, mm(M, M4([0, h / 2 + t / 2, 0.004])), 0.08);
  B.add('wood', Gbox(w + t * 2, t, 0.013, 0.002), frame, mm(M, M4([0, -h / 2 - t / 2, 0.004])), 0.08);
  for (const s of [-1, 1]) B.add('wood', Gbox(t, h, 0.013, 0.002), frame, mm(M, M4([s * (w / 2 + t / 2), 0, 0.004])), 0.08);
  B.add('wood', Gbox(0.0034, h, 0.005, 0.001), frame, mm(M, M4([0, 0, 0.004])));
  B.add('wood', Gbox(w, 0.0034, 0.005, 0.001), frame, mm(M, M4([0, h * 0.1, 0.004])));
  B.add('wood', Gbox(w + t * 3.4, 0.007, 0.017, 0.002), 0x6a4126, mm(M, M4([0, h / 2 + t + 0.003, 0.006])));
  B.add('wood', Gbox(w + t * 3.2, 0.0075, 0.024, 0.002), 0x9a6a42, mm(M, M4([0, -h / 2 - t - 0.002, 0.01])));
  if (sillSnow) {
    B.add('snow', Gblob(w / 2 + t * 1.3, 0.0095, 0.0125, { detail: 3, noise: 0.14, flat: 0.15, seed: cell + w * 100 }), 0xf4f7ff, mm(M, M4([0, -h / 2 - t + 0.0035, 0.012])));
    B.add('snow', Gblob(w / 2 + t * 1.4, 0.0055, 0.0095, { detail: 2, noise: 0.18, flat: 0.15, seed: w * 31 }), 0xf4f7ff, mm(M, M4([0, h / 2 + t + 0.0075, 0.007])));
  }
  if (shutters) {
    const sw = w * 0.44;
    for (const s of [-1, 1]) {
      const cx = s * (w / 2 + t + sw / 2 + 0.0025);
      B.add('wood', Gbox(sw, h + t, 0.0065, 0.0015), shutters, mm(M, M4([cx, 0, 0.004])), 0.1);
      for (const k of [-0.34, 0.34]) B.add('wood', Gbox(sw * 0.96, 0.0058, 0.004, 0.001), 0x1e3a24, mm(M, M4([cx, k * h, 0.0086])));
      for (let q = -1; q <= 1; q++) B.add('wood', Gbox(0.0013, h * 0.96, 0.001), 0x16301c, mm(M, M4([cx + q * sw * 0.25, 0, 0.0075])));
      // little carved heart
      for (const hx of [-1, 1]) B.add('matte', Gsph(0.0033, 8, 6), 0x1a120a, mm(M, M4([cx + hx * 0.0027, h * 0.09, 0.0074], [0, 0, 0], [1, 1, 0.35])));
      B.add('matte', Gcone(0.0054, 0.0085, 8), 0x1a120a, mm(M, M4([cx, h * 0.09 - 0.0058, 0.0074], [0, 0, PI], [1, 1, 0.25])));
    }
  }
}

function icicleRow(B, M, x0, x1, y, z, { step = 0.0105, big = 0.042, prob = 0.85 } = {}) {
  for (let x = x0; x <= x1; x += rr(step * 0.6, step * 1.45)) {
    if (RND() > prob) continue;
    const L = RND() < 0.16 ? rr(big * 0.65, big) : rr(0.005, big * 0.46);
    const rad = 0.0012 + L * 0.062;
    const g = new THREE.ConeGeometry(rad, L, 6, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = 0.5 - p.getY(i) / L;
      const k = 1 + 0.28 * Math.sin(u * 17 + x * 900) * (1 - u);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    g.computeVertexNormals();
    B.add('icicle', g, 0xcfe6ff, mm(M, M4([x, y - L / 2 + 0.001, z + rr(-0.0015, 0.0015)], [PI, 0, 0])));
  }
}

// Gable roof with shingle rows and a sculpted snow blanket. Ridge along local X.
function gableRoof(B, M, o) {
  const { len, span, H, rise, overE = 0.034, overG = 0.026, shingle = [0x5a3426, 0x472a20, 0x6a3e2a, 0x3d251d], snowT = 0.024, cover = 0.8, seed = 3 } = o;
  const p = Math.atan2(rise, span / 2);
  const L = (span / 2 + overE) / Math.cos(p);
  const hx = len / 2 + overG;
  for (const side of [1, -1]) {
    const X = V3(side, 0, 0), N = V3(0, Math.cos(p), side * Math.sin(p)), Vd = V3(0, -Math.sin(p), side * Math.cos(p));
    const S = new THREE.Matrix4().makeBasis(X, N, Vd).setPosition(0, H + rise, 0);
    const MS = mm(M, S);
    B.add('wood', Gbox(hx * 2 - 0.006, 0.012, L, 0.002), 0x3a2416, mm(MS, M4([0, -0.007, L / 2])));
    // shingles
    const sw = 0.0235, sh = 0.025;
    let row = 0;
    for (let v = L - sh * 0.5; v > 0.01; v -= sh * 0.78, row++) {
      for (let x = -hx + sw / 2 + (row % 2) * sw * 0.5; x < hx - sw * 0.35; x += sw) {
        B.add('wood', Gbox(sw * 0.9, 0.0052, sh * rr(0.95, 1.14), 0.0022, 1), pick(shingle), mm(MS, M4([x, 0.0024, v + rr(-0.0015, 0.002)], [-0.13, rr(-0.03, 0.03), rr(-0.04, 0.04)])), 0.14);
      }
    }
    // barge boards along the gable edges, with scalloped trim
    for (const ex of [-hx, hx]) {
      B.add('wood', Gbox(0.0095, 0.019, L, 0.002), 0x7a4a2a, mm(MS, M4([ex, -0.008, L / 2])), 0.06);
      for (let v = 0.014; v < L - 0.006; v += 0.0145) B.add('wood', Gsph(0.0058, 8, 6), 0x7a4a2a, mm(MS, M4([ex, -0.0185, v], [0, 0, 0], [0.72, 1, 1])));
    }
    // snow blanket
    const vend = (x) => L * (cover + 0.12 * (fbm(x * 38 + seed + side * 9, 1.7, seed * 0.37, 3) - 0.45) * 2);
    const snow = Gsurf((u, v, out) => {
      const x = lerp(-hx - 0.004, hx + 0.004, u);
      const ve = vend(x);
      const vv = v * ve;
      const edge = Math.min((hx + 0.004 - Math.abs(x)) / 0.024, (ve - vv) / 0.03);
      const prof = Math.sqrt(clamp(edge * (2 - clamp(edge, 0, 1)), 0, 1));
      const bumps = (fbm(x * 30 + seed, vv * 30 + side * 4, 0.5, 3) - 0.44) * 0.019 + (vnoise(x * 85 + seed, vv * 34, 2.5) - 0.5) * 0.0045;
      const th = snowT * (0.82 + 0.35 * v) * prof + bumps * prof;
      out.set(x, 0.0052 + th - (1 - prof) * 0.0025, vv);
    }, 72, 30, true);
    B.add('snow', snow, 0xf5f8ff, MS);
    icicleRow(B, M, -hx + 0.008, hx - 0.008, H + rise - Math.sin(p) * L - 0.004, side * (Math.cos(p) * L - 0.002));
  }
  // ridge snow
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const x = lerp(-hx - 0.002, hx + 0.002, i / 8);
    pts.push(V3(x, H + rise + 0.011 + (vnoise(i * 1.7 + seed, 0.5, 0.5) - 0.5) * 0.008, 0));
  }
  B.add('snow', Gtube(pts, (u) => snowT * (0.7 + 0.35 * vnoise(u * 11 + seed, 2.2, 0.7)) * (0.72 + 0.28 * Math.sin(PI * clamp(u * 5, 0, 0.5)) * Math.sin(PI * clamp((1 - u) * 5, 0, 0.5))), 48, 10), 0xf5f8ff, M);
  collRoof(mm(M, M4([0, H - overE * Math.tan(p) + 0.012, 0])), hx, span / 2 + overE, rise + overE * Math.tan(p) + 0.012);
}

function gableFill(B, M, x, H, span, rise, color, mat = 'plaster') {
  B.add(mat, Gprism([[-span / 2, 0], [span / 2, 0], [0, rise]], 0.012), color, mm(M, M4([x, H, 0], [0, PI / 2, 0])));
}

function beam(B, M, a, b, w, d, color) {
  // timber between two points lying in a plane of constant z (or x)
  const A = V3(...a), C = V3(...b);
  const len = A.distanceTo(C);
  const g = Gbox(w, len, d, Math.min(w, d) * 0.22, 1);
  B.add('wood', g, color, mm(M, M4Between(A, C)), 0.09);
}

function wreath(B, M, R) {
  const greens = [0x1f4a28, 0x2c5a2e, 0x173a22, 0x3a6632];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU + rr(-0.05, 0.05), r = R + rr(-0.0042, 0.0042);
    B.add('matte', Gcone(0.0027, rr(0.0085, 0.013), 5), pick(greens), mm(M, M4([Math.cos(a) * r, Math.sin(a) * r, rr(-0.001, 0.0045)], [rr(-0.5, 0.5), rr(-0.5, 0.5), a + rr(-0.9, 0.9)])), 0.15);
  }
  B.add('matte', Gtorus(R, 0.0045, 6, 28), 0x173420, M);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + 0.2;
    B.add('gloss', Gsph(0.0029, 8, 6), 0xb5121a, mm(M, M4([Math.cos(a) * R + rr(-0.003, 0.003), Math.sin(a) * R + rr(-0.003, 0.003), 0.0058])));
  }
  for (const s of [-1, 1]) {
    B.add('gloss', Gtorus(0.0062, 0.0023, 6, 16), 0xc4161c, mm(M, M4([s * 0.0066, -R + 0.001, 0.0075], [0, 0, s * 0.45], [1, 0.62, 1])));
    B.add('gloss', Gbox(0.0048, 0.019, 0.0016), 0xb01218, mm(M, M4([s * 0.0052, -R - 0.01, 0.007], [0, 0, s * 0.42])));
  }
  B.add('gloss', Gsph(0.0032, 8, 6), 0xd8202a, mm(M, M4([0, -R + 0.001, 0.0082])));
  B.add('metal', Gsph(0.0033, 10, 8), 0xe8b84a, mm(M, M4([0, -R - 0.0055, 0.009])));
}

// ── the cottage ──────────────────────────────────────────────────────────────
function buildCottage(B) {
  reseed(101);
  const P = PLACE.cottage;
  const W = 0.34, D = 0.245, H = 0.214, rise = 0.14;
  const base = gy(P.x, P.z) - 0.004;
  const M = M4([P.x, base, P.z], [0, P.yaw, 0], 1.13);
  PLACE.cottage.M = M;
  const timber = 0x4c2c19, plaster = 0xe6d3ac;
  B.add('plaster', Gbox(W - 0.004, H, D - 0.004, 0.003), plaster, mm(M, M4([0, H / 2, 0])));
  for (const s of [-1, 1]) gableFill(B, M, s * (W / 2 - 0.0075), H - 0.001, D - 0.006, rise - 0.004, plaster);

  // fieldstone foundation
  const stones = [0x7d756a, 0x8f8578, 0x6a645c, 0x9a8d7a, 0x75695a];
  const side = (x0, z0, x1, z1, yaw) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let rowi = 0; rowi < 2; rowi++) {
      let s = rowi * 0.012;
      while (s < len) {
        const w = Math.min(rr(0.022, 0.042), len - s + 0.008);
        const u = (s + w / 2) / len;
        B.add('stone', Gblob(w * 0.54, rr(0.0105, 0.013), 0.0105, { detail: 2, noise: 0.2, freq: 1.7, seed: s * 99 + rowi }), pick(stones), mm(M, M4([lerp(x0, x1, u), 0.008 + rowi * 0.019, lerp(z0, z1, u)], [0, yaw, rr(-0.08, 0.08)])), 0.1);
        s += w * 0.96;
      }
    }
  };
  side(-W / 2, D / 2, W / 2, D / 2, 0); side(-W / 2, -D / 2, W / 2, -D / 2, 0);
  side(-W / 2, -D / 2, -W / 2, D / 2, PI / 2); side(W / 2, -D / 2, W / 2, D / 2, PI / 2);

  // timber frame
  const zf = D / 2 + 0.001, t = 0.0135;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add('wood', Gbox(0.019, H, 0.019, 0.0035), timber, mm(M, M4([sx * W / 2, H / 2, sz * D / 2])), 0.08);
  for (const sz of [-1, 1]) {
    const z = sz * zf;
    beam(B, M, [-W / 2, 0.043, z], [W / 2, 0.043, z], t, 0.009, timber);
    beam(B, M, [-W / 2, H - 0.008, z], [W / 2, H - 0.008, z], t * 1.2, 0.011, timber);
  }
  for (const x of [-0.157, -0.0395, 0.0545, 0.159]) beam(B, M, [x, 0.043, zf], [x, H - 0.01, zf], 0.0105, 0.0085, timber);
  for (const [a, b] of [[-0.153, -0.044], [0.059, 0.155]]) {
    const mid = (a + b) / 2;
    beam(B, M, [a, 0.047, zf], [mid, 0.062, zf], 0.0075, 0.0068, timber);
    beam(B, M, [mid, 0.062, zf], [b, 0.047, zf], 0.0075, 0.0068, timber);
    beam(B, M, [a, H - 0.022, zf], [a + 0.022, H - 0.008, zf], 0.0066, 0.0068, timber);
    beam(B, M, [b, H - 0.022, zf], [b - 0.022, H - 0.008, zf], 0.0066, 0.0068, timber);
  }
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 + 0.0012);
    beam(B, M, [x, 0.043, -D / 2], [x, 0.043, D / 2], t, 0.009, timber);
    beam(B, M, [x, H - 0.004, -D / 2], [x, H - 0.004, D / 2], t * 1.25, 0.012, timber);
    for (const z of [-0.047, 0.047]) beam(B, M, [x, 0.043, z], [x, H, z], 0.0105, 0.0085, timber);
    for (const s of [-1, 1]) {
      beam(B, M, [x, 0.048, s * 0.115], [x, H - 0.02, s * 0.052], 0.0088, 0.0072, timber);
      beam(B, M, [x, H, s * 0.062], [x, H + rise * 0.47, s * 0.002], 0.0085, 0.0072, timber);
      beam(B, M, [x, H - 0.001, s * (D / 2)], [x, H + rise - 0.012, 0], 0.0115, 0.009, timber);
    }
    beam(B, M, [x, H, 0], [x, H + rise - 0.015, 0], 0.01, 0.0085, timber);
    beam(B, M, [x, H + rise * 0.5, -D * 0.245], [x, H + rise * 0.5, D * 0.245], 0.009, 0.0085, timber);
  }

  // front windows
  windowUnit(B, mm(M, M4([-0.0985, 0.119, zf + 0.002])), 0.07, 0.078, 1, { shutters: 0x2f5f3c });
  windowUnit(B, mm(M, M4([0.108, 0.119, zf + 0.002])), 0.056, 0.072, 0, { shutters: 0x2f5f3c });
  // side windows + attic windows
  for (const sx of [-1, 1]) {
    const R = M4([sx * (W / 2 + 0.003), 0, 0], [0, sx * PI / 2, 0]);
    windowUnit(B, mm(M, mm(R, M4([0.0, 0.12, 0]))), 0.07, 0.074, sx > 0 ? 2 : 3);
    const A = mm(M, mm(R, M4([0, H + rise * 0.3, 0.0035])));
    B.add('winglow', cellUV(new THREE.CircleGeometry(0.0225, 28), 0.5, 0, 0.25, 1), 0xffffff, A);
    B.add('wood', Gtorus(0.024, 0.0048, 8, 32), 0x8a5833, mm(A, M4([0, 0, 0.002])));
    B.add('wood', Gbox(0.046, 0.003, 0.004), 0x8a5833, mm(A, M4([0, 0, 0.003])));
    B.add('wood', Gbox(0.003, 0.046, 0.004), 0x8a5833, mm(A, M4([0, 0, 0.003])));
    B.add('snow', Gblob(0.027, 0.007, 0.011, { detail: 2, flat: 0.2, seed: sx }), 0xf4f7ff, mm(A, M4([0, -0.0255, 0.008])));
  }
  // back windows
  windowUnit(B, mm(M, M4([-0.09, 0.112, -zf - 0.002], [0, PI, 0])), 0.06, 0.06, 2);

  // arched plank door
  const dx = 0.0075, dw = 0.068, dh = 0.134;
  const arch = [[-dw / 2, 0], [dw / 2, 0]];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * PI; arch.push([Math.cos(a) * dw / 2, dh - dw / 2 + Math.sin(a) * dw / 2]); }
  B.add('wood', Gprism(arch, 0.011, 0.0015), 0x7c2e1d, mm(M, M4([dx, 0.026, zf + 0.0025])));
  for (let k = -2; k <= 2; k++) B.add('wood', Gbox(0.0016, dh - 0.016 - Math.abs(k) * 0.008, 0.002), 0x3d140c, mm(M, M4([dx + k * 0.012, 0.026 + (dh - 0.016 - Math.abs(k) * 0.008) / 2, zf + 0.0088])));
  for (const y of [0.049, 0.11]) {
    B.add('iron', Gbox(0.046, 0.0045, 0.003, 0.001), 0x1a1a1e, mm(M, M4([dx - 0.008, y, zf + 0.0098])));
    for (let k = 0; k < 4; k++) B.add('iron', Gsph(0.0016, 6, 5), 0x303036, mm(M, M4([dx - 0.028 + k * 0.012, y, zf + 0.0115])));
  }
  B.add('metal', Gsph(0.0042, 12, 8), 0xd9a844, mm(M, M4([dx + 0.021, 0.074, zf + 0.0135])));
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * PI;
    B.add('stone', Gbox(0.0132, 0.017, 0.015, 0.004), pick(stones), mm(M, M4([dx + Math.cos(a) * (dw / 2 + 0.0085), 0.026 + dh - dw / 2 + Math.sin(a) * (dw / 2 + 0.0085), zf + 0.003], [0, 0, a - PI / 2])), 0.12);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) B.add('stone', Gbox(0.015, 0.0205, 0.015, 0.004), pick(stones), mm(M, M4([dx + s * (dw / 2 + 0.0085), 0.035 + k * 0.0215, zf + 0.003])), 0.12);
  wreath(B, mm(M, M4([dx, 0.12, zf + 0.0105])), 0.0195);
  // steps
  B.add('stone', Gbox(0.095, 0.014, 0.03, 0.005), 0x8d8478, mm(M, M4([dx, 0.019, zf + 0.018])));
  B.add('stone', Gbox(0.112, 0.014, 0.028, 0.005), 0x7d756a, mm(M, M4([dx, 0.007, zf + 0.037])));
  B.add('snow', Gblob(0.022, 0.0055, 0.012, { detail: 2, flat: 0.1, seed: 5 }), 0xf4f7ff, mm(M, M4([dx - 0.032, 0.027, zf + 0.021])));

  // coach lamp beside the door
  const lx = dx + 0.052;
  B.add('iron', Gbox(0.003, 0.003, 0.013), 0x17171b, mm(M, M4([lx, 0.127, zf + 0.01])));
  B.add('iron', Gcone(0.0095, 0.008, 4), 0x17171b, mm(M, M4([lx, 0.1305, zf + 0.0165], [0, PI / 4, 0])));
  B.add('glow', Gbox(0.0078, 0.0115, 0.0078, 0.001), new THREE.Color(1.0, 0.62, 0.22).multiplyScalar(7), mm(M, M4([lx, 0.1208, zf + 0.0165])));
  B.add('iron', Gbox(0.0105, 0.0022, 0.0105), 0x17171b, mm(M, M4([lx, 0.1142, zf + 0.0165])));

  // roof
  gableRoof(B, M, { len: W, span: D, H, rise, overE: 0.036, overG: 0.028, snowT: 0.026, cover: 0.79, seed: 12 });
  icicleRow(B, M, -0.012, 0.012, H - 0.03, zf + 0.02, { step: 0.02, prob: 0.4 });

  // dormer
  const dmx = -0.082, zd = 0.102;
  const roofY = (z) => H + rise - Math.abs(z) * (rise / (D / 2));
  const y0 = roofY(zd) - 0.004;
  B.add('plaster', Gbox(0.072, 0.074, 0.082, 0.003), plaster, mm(M, M4([dmx, y0 + 0.022, zd - 0.034])));
  B.add('plaster', Gprism([[-0.036, 0], [0.036, 0], [0, 0.031]], 0.012), plaster, mm(M, M4([dmx, y0 + 0.058, zd + 0.001])));
  windowUnit(B, mm(M, M4([dmx, y0 + 0.032, zd + 0.009])), 0.037, 0.039, 2, { sillSnow: true });
  for (const s of [-1, 1]) {
    beam(B, M, [dmx + s * 0.036, y0 - 0.008, zd + 0.008], [dmx + s * 0.036, y0 + 0.058, zd + 0.008], 0.008, 0.008, timber);
    const a = Math.atan2(0.034, 0.04);
    B.add('wood', Gbox(0.058, 0.0085, 0.108, 0.002), 0x3f281b, mm(M, M4([dmx + s * 0.0235, y0 + 0.0748, zd - 0.03], [0, 0, -s * a])));
    B.add('wood', Gbox(0.06, 0.0092, 0.007, 0.002), 0x7a4a2a, mm(M, M4([dmx + s * 0.0235, y0 + 0.0745, zd + 0.0235], [0, 0, -s * a])));
    B.add('snow', Gblob(0.031, 0.0112, 0.056, { detail: 3, noise: 0.1, flat: 0.25, seed: 30 + s }), 0xf5f8ff, mm(M, M4([dmx + s * 0.0215, y0 + 0.0835, zd - 0.03], [0, 0, -s * a])));
  }
  B.add('snow', Gtube([V3(dmx, y0 + 0.099, zd + 0.021), V3(dmx, y0 + 0.103, zd - 0.025), V3(dmx, y0 + 0.098, zd - 0.075)], 0.0105, 12, 8), 0xf5f8ff, M);
  collRoof(mm(M, M4([dmx, y0 + 0.056, zd - 0.03], [0, PI / 2, 0])), 0.056, 0.05, 0.052);

  // stone chimney
  const chx = 0.102, chz = -0.046;
  const cy0 = roofY(chz) - 0.03, cy1 = H + rise + 0.072;
  B.add('stone', Gbox(0.052, cy1 - cy0, 0.044), 0x4a433c, mm(M, M4([chx, (cy0 + cy1) / 2, chz])));
  const chim = [0x8f8273, 0x776a5c, 0x9d8c78, 0x6c6054, 0x85685a];
  let r = 0;
  for (let y = cy0 + 0.008; y < cy1 - 0.004; y += 0.0166, r++) {
    for (const fz of [-1, 1]) {
      const split = r % 2 ? 0.38 : 0.62;
      for (const [a, b] of [[-0.031, -0.031 + 0.062 * split], [-0.031 + 0.062 * split, 0.031]]) B.add('stone', Gbox(b - a - 0.0025, 0.0148, 0.012, 0.004, 1), pick(chim), mm(M, M4([chx + (a + b) / 2, y, chz + fz * 0.0215])), 0.12);
    }
    for (const fx of [-1, 1]) B.add('stone', Gbox(0.012, 0.0148, 0.034 + (r % 2) * 0.004, 0.004, 1), pick(chim), mm(M, M4([chx + fx * 0.0255, y, chz])), 0.12);
  }
  B.add('stone', Gbox(0.078, 0.011, 0.07, 0.004), 0x9a9082, mm(M, M4([chx, cy1 + 0.004, chz])));
  for (const s of [-1, 1]) B.add('matte', Gcyl(0.0085, 0.0105, 0.024, 12), 0xa8502e, mm(M, M4([chx + s * 0.015, cy1 + 0.02, chz])));
  B.add('snow', Gblob(0.04, 0.012, 0.036, { detail: 3, noise: 0.18, flat: 0.15, seed: 8 }), 0xf5f8ff, mm(M, M4([chx, cy1 + 0.0115, chz])));
  for (const s of [-1, 1]) B.add('snow', Gblob(0.0108, 0.006, 0.0108, { detail: 2, flat: 0.1, seed: s }), 0xf5f8ff, mm(M, M4([chx + s * 0.015, cy1 + 0.034, chz])));
  // snow skirt where chimney meets roof
  B.add('snow', Gblob(0.045, 0.016, 0.03, { detail: 3, flat: 0.6, seed: 2 }), 0xf5f8ff, mm(M, M4([chx, roofY(chz) + 0.022, chz - 0.012], [-0.84, 0, 0])));
  collBox(mm(M, M4([chx, (cy0 + cy1) / 2 + 0.006, chz])), 0.036, (cy1 - cy0) / 2 + 0.01, 0.032);
  collBox(mm(M, M4([0, H / 2, 0])), W / 2 + 0.004, H / 2, D / 2 + 0.004);

  // woodpile and barrel
  const logC = [0x6a4526, 0x5a3a20, 0x7a5230];
  let rowN = 0;
  for (const n of [5, 4, 3]) {
    for (let k = 0; k < n; k++) {
      const z = -0.072 + (k + rowN * 0.5) * 0.019, y = 0.013 + rowN * 0.0165;
      const lr = rr(0.0083, 0.0099), ll = rr(0.044, 0.052);
      const LM = mm(M, M4([W / 2 + 0.034, y, z], [0, 0, PI / 2]));
      B.add('bark', Gcyl(lr, lr, ll, 12, true), pick(logC), LM, 0.12);
      for (const s of [-1, 1]) {
        B.add('wood', new THREE.CircleGeometry(lr, 14), 0xd7ab72, mm(LM, M4([0, s * ll / 2, 0], [-s * PI / 2, 0, 0])), 0.1);
        B.add('wood', Gtorus(lr * 0.55, 0.0006, 4, 16), 0x9a6c3c, mm(LM, M4([0, s * (ll / 2 + 0.0003), 0], [PI / 2, 0, 0])));
      }
    }
    rowN++;
  }
  B.add('snow', Gblob(0.03, 0.01, 0.046, { detail: 3, flat: 0.15, seed: 14 }), 0xf4f7ff, mm(M, M4([W / 2 + 0.034, 0.062, -0.034])));
  collBox(mm(M, M4([W / 2 + 0.034, 0.03, -0.034])), 0.03, 0.036, 0.05);
  const BM = mm(M, M4([-W / 2 - 0.004, 0, D / 2 + 0.028]));
  B.add('wood', Glathe([[0.0001, 0], [0.019, 0], [0.0225, 0.014], [0.0238, 0.029], [0.0225, 0.044], [0.019, 0.058], [0.0001, 0.058]], 24), 0x8a5a30, BM);
  for (const y of [0.009, 0.022, 0.037, 0.05]) B.add('iron', Gtorus(y === 0.009 || y === 0.05 ? 0.0213 : 0.0235, 0.0014, 5, 32), 0x2a2a30, mm(BM, M4([0, y, 0], [PI / 2, 0, 0])));
  B.add('snow', Gblob(0.0205, 0.0095, 0.0205, { detail: 3, flat: 0.15, seed: 4 }), 0xf4f7ff, mm(BM, M4([0, 0.0605, 0])));

  // drifts banked against the walls
  for (const [x, z, sx, sz] of [[-0.13, D / 2 + 0.018, 0.06, 0.024], [0.125, D / 2 + 0.018, 0.062, 0.024], [W / 2 + 0.012, 0.07, 0.025, 0.055], [-W / 2 - 0.012, -0.02, 0.026, 0.08], [0.02, -D / 2 - 0.012, 0.16, 0.024]]) {
    B.add('snow', Gblob(sx, 0.019, sz, { detail: 3, noise: 0.22, flat: 0.2, seed: x * 50 }), 0xf3f6ff, mm(M, M4([x, 0.006, z])));
  }
  VLIGHTS.cottageFront = V3(-0.095, 0.1, D / 2 + 0.065).applyMatrix4(M);
  VLIGHTS.cottageSide = V3(W / 2 + 0.07, 0.11, 0.0).applyMatrix4(M);
  VLIGHTS.cottageDoor = V3(lx, 0.118, zf + 0.03).applyMatrix4(M);
  VLIGHTS.cottageLookAt = V3(-0.06, 0.135, D / 2).applyMatrix4(M);
}

// ── the chapel ───────────────────────────────────────────────────────────────
function buildChapel(B) {
  reseed(202);
  const P = PLACE.chapel;
  const W = 0.165, D = 0.225, H = 0.178, rise = 0.118;
  const base = gy(P.x, P.z) - 0.008;
  const M = M4([P.x, base, P.z], [0, P.yaw, 0], 1.1);
  P.M = M;
  const wall = 0xc2b49c;
  const quo = [0x9c8d78, 0xad9c82, 0x8c7e6c];
  B.add('stone', Gbox(W, H, D, 0.003), wall, mm(M, M4([0, H / 2, 0])));
  for (const s of [-1, 1]) B.add('stone', Gprism([[-W / 2, 0], [W / 2, 0], [0, rise - 0.004]], 0.012), wall, mm(M, M4([0, H - 0.001, s * (D / 2 - 0.0065)])));
  gableRoof(B, mm(M, M4([0, 0, 0], [0, PI / 2, 0])), { len: D, span: W, H, rise, overE: 0.026, overG: 0.018, shingle: [0x303a50, 0x283044, 0x3a465c, 0x232a3c], snowT: 0.022, cover: 0.78, seed: 44 });
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const R = mm(M, M4([sx * (W / 2 + 0.0025), 0.098, -0.068 + k * 0.064], [0, sx * PI / 2, 0]));
      B.add('stained', cellUV(new THREE.PlaneGeometry(0.03, 0.078), 0, 0, 0.5, 1), 0xffffff, mm(R, M4([0, 0, 0.001])));
      B.add('stone', Gtorus(0.0175, 0.0042, 6, 20, PI), 0xddd0b8, mm(R, M4([0, 0.0225, 0.003])));
      for (const q of [-1, 1]) B.add('stone', Gbox(0.0065, 0.063, 0.009, 0.002), 0xd5c8b0, mm(R, M4([q * 0.0175, -0.0085, 0.002])));
      B.add('stone', Gbox(0.047, 0.008, 0.017, 0.002), 0xddd0b8, mm(R, M4([0, -0.043, 0.005])));
      B.add('snow', Gblob(0.023, 0.0065, 0.0095, { detail: 2, flat: 0.15, seed: k }), 0xf4f7ff, mm(R, M4([0, -0.0372, 0.007])));
      // buttress between windows
      if (k < 2) {
        const Q = mm(M, M4([sx * (W / 2 + 0.007), 0, -0.036 + k * 0.064]));
        B.add('stone', Gbox(0.017, 0.128, 0.016, 0.003), 0xa89a82, mm(Q, M4([0, 0.064, 0])), 0.08);
        B.add('snow', Gblob(0.0115, 0.0085, 0.011, { detail: 2, flat: 0.1, seed: k + sx }), 0xf4f7ff, mm(Q, M4([sx * 0.001, 0.131, 0])));
      }
    }
    for (let y = 0.012, i = 0; y < H - 0.008; y += 0.021, i++) for (const sz of [-1, 1]) B.add('stone', Gbox(i % 2 ? 0.026 : 0.019, 0.0176, i % 2 ? 0.019 : 0.026, 0.0035, 1), pick(quo), mm(M, M4([sx * (W / 2 - 0.004), y, sz * (D / 2 - 0.004)])), 0.1);
  }
  // rear rose window
  const RR = mm(M, M4([0, 0.19, -D / 2 - 0.002], [0, PI, 0]));
  B.add('stained', cellUV(new THREE.CircleGeometry(0.03, 32), 0.5, 0, 0.5, 1), 0xffffff, RR);
  B.add('stone', Gtorus(0.031, 0.0055, 8, 40), 0xddd0b8, RR);

  // bell tower
  const tz = D / 2 + 0.036, TW = 0.094, TH = 0.345;
  const T = mm(M, M4([0, 0, tz]));
  B.add('stone', Gbox(TW, TH, TW, 0.003), 0xc8baa2, mm(T, M4([0, TH / 2, 0])));
  for (let y = 0.012, i = 0; y < TH - 0.006; y += 0.0215, i++) for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add('stone', Gbox(i % 2 ? 0.026 : 0.018, 0.018, i % 2 ? 0.018 : 0.026, 0.0035, 1), pick(quo), mm(T, M4([sx * (TW / 2 - 0.004), y, sz * (TW / 2 - 0.004)])), 0.1);
  for (const y of [0.232, TH]) {
    B.add('stone', Gbox(TW + 0.018, 0.012, TW + 0.018, 0.003), 0xd8cbb2, mm(T, M4([0, y, 0])));
    B.add('snow', Gblob(TW * 0.58, 0.0075, 0.016, { detail: 3, flat: 0.15, seed: y * 90 }), 0xf4f7ff, mm(T, M4([0, y + 0.008, TW / 2 + 0.003])));
    for (const sx of [-1, 1]) B.add('snow', Gblob(0.014, 0.0072, TW * 0.55, { detail: 3, flat: 0.15, seed: sx }), 0xf4f7ff, mm(T, M4([sx * (TW / 2 + 0.003), y + 0.008, 0])));
  }
  // door
  const dw = 0.046, dh = 0.088;
  const arch = [[-dw / 2, 0], [dw / 2, 0]];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * PI; arch.push([Math.cos(a) * dw / 2, dh - dw / 2 + Math.sin(a) * dw / 2]); }
  B.add('wood', Gprism(arch, 0.009, 0.0012), 0x4a2a18, mm(T, M4([0, 0.02, TW / 2 + 0.002])));
  B.add('wood', Gbox(0.0016, dh - 0.004, 0.0018), 0x1c0e06, mm(T, M4([0, 0.02 + dh / 2, TW / 2 + 0.0072])));
  for (const s of [-1, 1]) B.add('metal', Gtorus(0.0036, 0.0009, 6, 14), 0xd9a844, mm(T, M4([s * 0.0075, 0.06, TW / 2 + 0.008])));
  B.add('stone', Gtorus(dw / 2 + 0.006, 0.0065, 8, 24, PI), 0xe0d3ba, mm(T, M4([0, 0.02 + dh - dw / 2, TW / 2 + 0.003])));
  for (const s of [-1, 1]) B.add('stone', Gbox(0.012, dh - dw / 2, 0.013, 0.003), 0xe0d3ba, mm(T, M4([s * (dw / 2 + 0.006), 0.02 + (dh - dw / 2) / 2, TW / 2 + 0.002])));
  B.add('stone', Gbox(0.082, 0.012, 0.028, 0.004), 0x91877a, mm(T, M4([0, 0.014, TW / 2 + 0.014])));
  B.add('stone', Gbox(0.096, 0.012, 0.026, 0.004), 0x827869, mm(T, M4([0, 0.004, TW / 2 + 0.031])));
  // lancet above the door
  const LW = mm(T, M4([0, 0.168, TW / 2 + 0.0024]));
  B.add('stained', cellUV(new THREE.PlaneGeometry(0.03, 0.062), 0, 0, 0.5, 1), 0xffffff, LW);
  B.add('stone', Gtorus(0.0172, 0.004, 6, 20, PI), 0xe0d3ba, mm(LW, M4([0, 0.017, 0.002])));
  for (const s of [-1, 1]) B.add('stone', Gbox(0.006, 0.05, 0.008, 0.002), 0xe0d3ba, mm(LW, M4([s * 0.0172, -0.008, 0.001])));
  B.add('stone', Gbox(0.045, 0.0075, 0.015, 0.002), 0xe0d3ba, mm(LW, M4([0, -0.035, 0.004])));
  B.add('snow', Gblob(0.021, 0.006, 0.0085, { detail: 2, flat: 0.15 }), 0xf4f7ff, mm(LW, M4([0, -0.0296, 0.006])));
  // clock faces (front and the two sides)
  const clocks = [];
  for (const [ry, ox, oz] of [[0, 0, 1], [PI / 2, 1, 0], [-PI / 2, -1, 0]]) {
    const CM = mm(T, M4([ox * (TW / 2 + 0.0018), 0.29, oz * (TW / 2 + 0.0018)], [0, ry, 0]));
    B.add('clock', new THREE.CircleGeometry(0.0315, 40), 0xffffff, mm(CM, M4([0, 0, 0.0014])));
    B.add('metal', Gtorus(0.0328, 0.0042, 10, 48), 0xd8a53c, mm(CM, M4([0, 0, 0.002])));
    B.add('stone', Gtorus(0.0398, 0.0038, 6, 40), 0xe0d3ba, CM);
    clocks.push(CM);
  }
  P.clocks = clocks;
  // belfry
  const by0 = TH + 0.006, bh = 0.075;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add('stone', Gbox(0.022, bh, 0.022, 0.003), 0xc8baa2, mm(T, M4([sx * (TW / 2 - 0.011), by0 + bh / 2, sz * (TW / 2 - 0.011)])), 0.05);
  const archHole = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.028, 0); s.lineTo(-0.025, 0); s.absarc(0, 0, 0.025, PI, 0, true); s.lineTo(0.028, 0); s.lineTo(0.028, 0.034); s.lineTo(-0.028, 0.034); s.closePath();
    return s;
  })();
  for (let k = 0; k < 4; k++) {
    const g = new THREE.ExtrudeGeometry(archHole, { depth: 0.011, bevelEnabled: false, curveSegments: 16 });
    B.add('stone', g, 0xd2c4aa, mm(T, mm(M4([0, 0, 0], [0, k * PI / 2, 0]), M4([0, by0 + 0.042, TW / 2 - 0.013]))));
    B.add('wood', Gbox(0.052, 0.006, 0.008, 0.002), 0x4a2e1a, mm(T, mm(M4([0, 0, 0], [0, k * PI / 2, 0]), M4([0, by0 + 0.008, TW / 2 - 0.008]))));
  }
  B.add('stone', Gbox(TW + 0.014, 0.011, TW + 0.014, 0.003), 0xd8cbb2, mm(T, M4([0, by0 + bh + 0.004, 0])));
  B.add('wood', Gbox(0.068, 0.007, 0.007), 0x3a2414, mm(T, M4([0, by0 + 0.061, 0])));
  P.bellM = mm(T, M4([0, by0 + 0.058, 0]));
  // soft glow inside the belfry
  B.add('glow', Gbox(0.03, 0.004, 0.03), new THREE.Color(1.0, 0.6, 0.22).multiplyScalar(2.4), mm(T, M4([0, by0 + 0.002, 0])));
  // spire
  const sy = by0 + bh + 0.009, sh = 0.152;
  const spire = new THREE.ConeGeometry(0.078, sh, 4, 8);
  B.add('wood', spire, 0x2c364c, mm(T, M4([0, sy + sh / 2, 0], [0, PI / 4, 0])));
  for (let k = 0; k < 4; k++) {
    const F = mm(T, M4([0, sy, 0], [0, k * PI / 2, 0]));
    const half = 0.078 * Math.SQRT1_2;
    const snow = Gsurf((u, v, out) => {
      const h0 = 0.3 + 0.26 * fbm(u * 6 + k * 3.7, 0.5, 2.2, 3);
      const t = lerp(h0, 0.985, v);
      const w = half * (1 - t);
      const edge = Math.min(v / 0.12, 1);
      out.set(lerp(-w, w, u) * 1.06, t * sh, w * 1.04 + 0.0045 * Math.sqrt(edge) + 0.0006);
    }, 16, 12, false);
    B.add('snow', snow, 0xf5f8ff, F);
    // spire ridge trim
    const c = 0.0555;
    B.add('metal', Gtube([V3(half, 0, half), V3(0, sh, 0)], 0.0022, 2, 5), 0x8a6a2c, F);
  }
  B.add('metal', Gsph(0.0092, 16, 12), 0xe5b648, mm(T, M4([0, sy + sh + 0.004, 0])));
  B.add('metal', Gbox(0.0048, 0.047, 0.0048, 0.0014), 0xeebc4c, mm(T, M4([0, sy + sh + 0.033, 0])));
  B.add('metal', Gbox(0.027, 0.0048, 0.0048, 0.0014), 0xeebc4c, mm(T, M4([0, sy + sh + 0.041, 0])));
  for (const [x, y] of [[0, 0.0575], [-0.0143, 0.041], [0.0143, 0.041]]) B.add('metal', Gsph(0.0036, 10, 8), 0xeebc4c, mm(T, M4([x, sy + sh + y, 0])));

  collBox(mm(M, M4([0, H / 2, 0])), W / 2 + 0.008, H / 2, D / 2 + 0.004);
  collBox(mm(T, M4([0, (by0 + bh) / 2, 0])), TW / 2 + 0.008, (by0 + bh + 0.012) / 2, TW / 2 + 0.008);
  const apex = V3(0, 0, 0).applyMatrix4(T);
  collCone(apex.x, base + sy * 1.1, apex.z, 0.068, 0.004, sh * 1.1);
  for (const [x, z, sx, sz] of [[-W / 2 - 0.012, 0, 0.028, 0.12], [W / 2 + 0.012, -0.02, 0.028, 0.1], [0, -D / 2 - 0.01, 0.1, 0.028]]) B.add('snow', Gblob(sx, 0.02, sz, { detail: 3, noise: 0.2, flat: 0.2, seed: x * 40 }), 0xf3f6ff, mm(M, M4([x, 0.008, z])));
  VLIGHTS.chapelDoor = V3(0.02, 0.1, tz + TW / 2 + 0.07).applyMatrix4(M);
  VLIGHTS.chapelSide = V3(-W / 2 - 0.07, 0.1, 0.01).applyMatrix4(M);
}
