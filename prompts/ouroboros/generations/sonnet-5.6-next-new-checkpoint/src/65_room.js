// ---------------------------------------------------------------------------
// World 6: the child's bedroom. Units: metres. Origin = centre of the window we
// fly through; -z goes into the room. The marble is held at P6.
// ---------------------------------------------------------------------------
const ROOM = {};
const RM = { x0: -1.9, x1: 1.7, z0: -4.2, floor: -1.45, ceil: 1.15, back: 0.46, slopeZ: -2.35 };
const LAMP = V3(-0.50, -0.245, -3.82);
const WINB = { x0: 0.46, x1: 1.30, y0: -0.56, y1: 0.36 };
const LAMP_COL = new THREE.Color(1.0, 0.56, 0.23);
const MR = NEST[6];                                  // marble radius in metres
const HAND_AT = (x, y, z) => V3(P6.x + x * MR, P6.y + y * MR, P6.z + z * MR);

// ---- the child's pose ---
// The hand is turned so the fingers run off to one side (close in, the frame holds only part of the
// palm) and tipped a little up toward the lamp. The arm is built back from its wrist as a two bone
// chain, upper arm = forearm, and the child is placed wherever that puts the right shoulder.
const HAND_YAW = 62 * Math.PI / 180, HAND_PITCH = 11 * Math.PI / 180;
const handPoint = (x, y, z) => V3(x, y, z).applyEuler(new THREE.Euler(HAND_PITCH, HAND_YAW, 0, 'YXZ')).multiplyScalar(MR).add(P6);
const ARM = (() => {
  const L = 0.158, deg = Math.PI / 180;
  // azimuth is measured from "into the room" toward the left, elevation up from level
  const aim = (az, el) => V3(-Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), -Math.cos(az * deg) * Math.cos(el * deg));
  const W = handPoint(1.76, -3.13, 6.35);                      // wrist, inside the cuff
  const f = aim(57, 34), u = aim(57, -30);                   // forearm up to the hand, upper arm down and forward
  const E = W.clone().addScaledVector(f, -L), S = E.clone().addScaledVector(u, -L);
  const C = handPoint(1.31, -3.09, 5.2);                    // where the sleeve stops, a little past the joint
  return { W, E, S, C, f };
})();
// The body is modelled facing into the room around this right shoulder, then turned to face the lamp
// side and carried to where the arm needs the shoulder to be.
const BODY_TURN = 68 * Math.PI / 180, BODY_RSH = V3(-0.012, -0.343, -2.405);
const BODY_POS = ARM.S.clone().sub(BODY_RSH.clone().applyAxisAngle(V3(0, 1, 0), BODY_TURN)).setY(0);
const bodyToRoom = (x, y, z) => V3(x, y, z).applyAxisAngle(V3(0, 1, 0), BODY_TURN).add(BODY_POS);
const roomToBody = p => p.clone().sub(BODY_POS).applyAxisAngle(V3(0, 1, 0), -BODY_TURN);

// ------------------------------------------------------------ signed distance --
const sdSeg = (px, py, pz, ax, ay, az, bx, by, bz, ra, rb) => {
  const pax = px - ax, pay = py - ay, paz = pz - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = clamp01((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz));
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
};
const sdEll = (px, py, pz, rx, ry, rz) => {
  const k0 = Math.hypot(px / rx, py / ry, pz / rz), k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 === 0 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

// Surface nets over a box, skipping blocks that are clearly away from the surface.
function sdfMesh(sdf, mn, mx, cell) {
  const nx = Math.ceil((mx[0] - mn[0]) / cell) + 1, ny = Math.ceil((mx[1] - mn[1]) / cell) + 1, nz = Math.ceil((mx[2] - mn[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz);
  const B = 6, reach = B * cell * Math.sqrt(3) * 0.5 * 1.7;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const c = sdf(mn[0] + (bi + B / 2) * cell, mn[1] + (bj + B / 2) * cell, mn[2] + (bk + B / 2) * cell);
    const far = Math.abs(c) > reach;
    for (let k = bk; k < Math.min(bk + B, nz); k++) for (let j = bj; j < Math.min(bj + B, ny); j++) for (let i = bi; i < Math.min(bi + B, nx); i++)
      val[(k * ny + j) * nx + i] = far ? c : sdf(mn[0] + i * cell, mn[1] + j * cell, mn[2] + k * cell);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const off = corner.map(([i, j, k]) => (k * ny + j) * nx + i);
  const v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = (k * ny + j) * nx + i;
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[o + off[c]]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      x += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
      y += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
      z += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      n++;
    }
    vid[o] = pos.length / 3;
    pos.push(mn[0] + (i + x / n) * cell, mn[1] + (j + y / n) * cell, mn[2] + (k + z / n) * cell);
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  const sx = 1, sy = nx, sz = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = (k * ny + j) * nx + i;
    const a = val[o] < 0;
    if (a !== (val[o + sx] < 0)) quad(vid[o - sy - sz], vid[o - sz], vid[o], vid[o - sy], !a);
    if (a !== (val[o + sy] < 0)) quad(vid[o - sz - sx], vid[o - sx], vid[o], vid[o - sz], !a);
    if (a !== (val[o + sz] < 0)) quad(vid[o - sx - sy], vid[o - sy], vid[o], vid[o - sx], !a);
  }
  const nrm = new Float32Array(pos.length);
  const e = cell * 0.5;
  for (let p = 0; p < pos.length; p += 3) {
    const x = pos[p], y = pos[p + 1], z = pos[p + 2];
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nrm[p] = gx / l; nrm[p + 1] = gy / l; nrm[p + 2] = gz / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

// --------------------------------------------------------- procedural maps ----
function heightToNormal(canvas, strength) {
  const w = canvas.width, h = canvas.height;
  const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  const H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    const i = (y * w + x) * 4;
    out[i] = (-dx / l * 0.5 + 0.5) * 255; out[i + 1] = (dy / l * 0.5 + 0.5) * 255; out[i + 2] = (1 / l * 0.5 + 0.5) * 255; out[i + 3] = 255;
  }
  const t = dataTexture(out, w, h, { wrap: true });
  t.flipY = false;
  return t;
}
function drawCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
function mapFrom(canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false;
  return t;
}
function speckle(g, w, h, n, alpha, seed, size = 2) {
  const R = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${alpha * R()})` : `rgba(0,0,0,${alpha * R()})`;
    g.fillRect(R() * w, R() * h, 1 + R() * size, 1 + R() * size);
  }
}

function buildRoomTextures() {
  const T = {};
  // floor boards
  const floor = drawCanvas(1024, 1024, (g, w, h) => {
    const R = mulberry32(12);
    for (let i = 0; i < 8; i++) {
      let y = -R() * 400;
      while (y < h) {
        const len = 300 + R() * 500;
        const tone = 0.8 + R() * 0.4;
        g.fillStyle = `rgb(${138 * tone | 0},${92 * tone | 0},${54 * tone | 0})`;
        g.fillRect(i * 128, y, 128, len);
        for (let k = 0; k < 38; k++) {
          g.strokeStyle = `rgba(${R() < 0.5 ? '60,35,16' : '190,140,90'},${0.07 + R() * 0.16})`;
          g.lineWidth = 0.6 + R() * 2.2;
          const x = i * 128 + R() * 128;
          g.beginPath(); g.moveTo(x, y);
          for (let s = 1; s <= 8; s++) g.lineTo(x + Math.sin(s * 0.9 + k) * 3.5, y + len * s / 8);
          g.stroke();
        }
        g.fillStyle = 'rgba(25,12,5,0.8)'; g.fillRect(i * 128, y, 128, 2.5); g.fillRect(i * 128, y, 2, len);
        y += len;
      }
    }
    speckle(g, w, h, 9000, 0.12, 3);
  });
  T.floor = mapFrom(floor); T.floorN = heightToNormal(floor, 1.2);
  // painted wall with a faint printed pattern
  const wall = drawCanvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#8d9aa6'; g.fillRect(0, 0, w, h);
    const R = mulberry32(31);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '40,55,80'},0.035)`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 90, 20 + R() * 90, 0, 0, TAU); g.fill(); }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const px = x * 128 + (y % 2) * 64 + 32, py = y * 128 + 32;
      g.fillStyle = 'rgba(232,226,205,0.30)';
      g.beginPath(); g.arc(px, py, 7, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(232,226,205,0.20)'; g.lineWidth = 2; g.beginPath(); g.ellipse(px, py, 17, 5, -0.4, 0, TAU); g.stroke();
    }
    speckle(g, w, h, 40000, 0.07, 8);
  });
  T.wall = mapFrom(wall); T.wallN = heightToNormal(wall, 0.35);
  // knitted wool
  const knit = drawCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#404040'; g.fillRect(0, 0, w, h);
    const R = mulberry32(66);
    for (let y = -1; y < 33; y++) for (let x = 0; x < 24; x++) {
      const cx = x * (w / 24) + w / 48, cy = y * 16;
      for (const s of [-1, 1]) {
        const grd = g.createRadialGradient(cx + s * 4.5, cy + 8, 1, cx + s * 4.5, cy + 8, 11);
        grd.addColorStop(0, '#f0f0f0'); grd.addColorStop(1, 'rgba(80,80,80,0)');
        g.fillStyle = grd;
        g.save(); g.translate(cx + s * 4.5, cy + 8); g.rotate(s * -0.5); g.beginPath(); g.ellipse(0, 0, 4.6, 11.5, 0, 0, TAU); g.fill(); g.restore();
      }
    }
    for (let i = 0; i < 5200; i++) { g.strokeStyle = `rgba(255,255,255,${R() * 0.18})`; g.lineWidth = 0.7; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 14, y + (R() - 0.5) * 14); g.stroke(); }
  });
  T.knitN = heightToNormal(knit, 2.4);
  T.knit = mapFrom(drawCanvas(512, 512, (g, w, h) => { g.drawImage(knit, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, 0, w, h); }));
  // patchwork quilt
  const quiltC = drawCanvas(1024, 1024, (g, w, h) => {
    const R = mulberry32(404);
    const cols = ['#2f5f78', '#b4622c', '#d9c9a2', '#6b7f4e', '#8c3f45', '#37475f', '#c79a3e'];
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const px = x * w / 6, py = y * h / 6, s = w / 6;
      g.fillStyle = cols[(x * 3 + y * 5 + ((R() * 2) | 0)) % cols.length]; g.fillRect(px, py, s, s);
      const kind = (R() * 4) | 0;
      g.fillStyle = 'rgba(240,230,210,0.35)'; g.strokeStyle = 'rgba(240,230,210,0.30)'; g.lineWidth = 3;
      if (kind === 0) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { g.beginPath(); g.arc(px + 15 + i * 28, py + 15 + j * 28, 4, 0, TAU); g.fill(); }
      if (kind === 1) for (let i = 8; i < s; i += 22) { g.beginPath(); g.moveTo(px + i, py); g.lineTo(px + i, py + s); g.stroke(); }
      if (kind === 2) for (let i = 8; i < s; i += 30) { g.beginPath(); g.moveTo(px, py + i); g.lineTo(px + s, py + i); g.moveTo(px + i, py); g.lineTo(px + i, py + s); g.stroke(); }
      g.strokeStyle = 'rgba(245,238,220,0.75)'; g.lineWidth = 2.2; g.setLineDash([9, 7]); g.strokeRect(px + 9, py + 9, s - 18, s - 18); g.setLineDash([]);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 4; g.strokeRect(px, py, s, s);
    }
    speckle(g, w, h, 60000, 0.16, 5);
  });
  T.quilt = mapFrom(quiltC);
  T.weaveN = heightToNormal(drawCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#777'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { g.fillStyle = ((x + y) / 4) % 2 ? '#c8c8c8' : '#404040'; g.fillRect(x, y, 3, 3); }
    speckle(g, w, h, 4000, 0.4, 9, 1);
  }), 1.1);
  // furniture wood
  const wood = drawCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#9a6a3c'; g.fillRect(0, 0, w, h);
    const R = mulberry32(90);
    for (let k = 0; k < 240; k++) {
      g.strokeStyle = `rgba(${R() < 0.5 ? '70,40,18' : '200,150,95'},${0.08 + R() * 0.2})`; g.lineWidth = 0.7 + R() * 3;
      const x = R() * w; g.beginPath(); g.moveTo(x, 0);
      for (let s = 1; s <= 10; s++) g.lineTo(x + Math.sin(s * 0.7 + k * 0.13) * 6, h * s / 10);
      g.stroke();
    }
    speckle(g, w, h, 6000, 0.1, 4);
  });
  T.wood = mapFrom(wood); T.woodN = heightToNormal(wood, 0.6);
  // crayon drawings
  T.drawings = [0, 1, 2, 3, 4, 5].map(i => mapFrom(drawCanvas(384, 288, (g, w, h) => crayonDrawing(g, w, h, i))));
  return T;
}

function crayonDrawing(g, w, h, which) {
  const R = mulberry32(500 + which);
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 5000, 0.06, 2 + which);
  const stroke = (pts, color, width = 7) => {
    g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let pass = 0; pass < 3; pass++) {
      g.lineWidth = width * (0.45 + R() * 0.5); g.globalAlpha = 0.55;
      g.beginPath();
      pts.forEach(([x, y], i) => { const jx = x + (R() - 0.5) * 4, jy = y + (R() - 0.5) * 4; if (i) g.lineTo(jx, jy); else g.moveTo(jx, jy); });
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  const circle = (cx, cy, r, color, fill, rx = 1) => {
    if (fill) for (let y = -r; y < r; y += 5) { const half = Math.sqrt(r * r - y * y) * rx; stroke([[cx - half, cy + y], [cx + half, cy + y + (R() - 0.5) * 5]], fill, 6); }
    const pts = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU; pts.push([cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r]); }
    stroke(pts, color, 5);
  };
  const scribble = (x0, y0, x1, y1, color) => { for (let y = y0; y < y1; y += 7) stroke([[x0 + R() * 8, y + R() * 5], [x1 - R() * 8, y - 3 + R() * 6]], color, 7); };
  const star = (cx, cy, r, color) => { const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } stroke(pts, color, 4); };
  if (which === 0) { // the planet with a ring
    scribble(0, 0, w, h, 'rgba(38,52,110,0.65)');
    circle(190, 145, 62, '#c87820', '#e0a040');
    const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; pts.push([190 + Math.cos(a) * 130, 145 + Math.sin(a) * 28 - Math.cos(a) * 22]); }
    stroke(pts, '#f0d890', 8);
    for (let i = 0; i < 7; i++) star(30 + R() * 330, 25 + R() * 70, 10, '#ffe45a');
  } else if (which === 1) { // house and sun
    scribble(0, 220, w, h, '#4c9a3a'); circle(320, 55, 34, '#e8801a', '#ffcc22');
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; stroke([[320 + Math.cos(a) * 44, 55 + Math.sin(a) * 44], [320 + Math.cos(a) * 66, 55 + Math.sin(a) * 66]], '#ffb020', 5); }
    scribble(80, 135, 220, 225, '#c4503a'); stroke([[70, 135], [150, 62], [232, 135], [70, 135]], '#7a2a1a', 9); scribble(128, 170, 165, 225, '#5a3a22'); scribble(180, 152, 210, 180, '#ffe070');
  } else if (which === 2) { // boat and the sea
    scribble(0, 185, w, h, '#2a6ab0');
    stroke([[100, 170], [280, 170], [245, 215], [135, 215], [100, 170]], '#8a3a1a', 10); scribble(125, 178, 255, 212, '#a85228');
    stroke([[190, 170], [190, 55]], '#333', 6); stroke([[196, 62], [268, 150], [196, 150], [196, 62]], '#d03a30', 7); circle(60, 60, 28, '#e08020', '#ffd040');
  } else if (which === 3) { // rocket
    scribble(0, 0, w, h, 'rgba(25,30,70,0.7)'); stroke([[190, 40], [235, 105], [235, 200], [145, 200], [145, 105], [190, 40]], '#d8dce8', 11); scribble(150, 108, 230, 196, '#c0c8dc');
    circle(190, 128, 22, '#2a5a90', '#7ac0f0'); stroke([[145, 165], [108, 222], [145, 200]], '#d04030', 10); stroke([[235, 165], [272, 222], [235, 200]], '#d04030', 10);
    stroke([[165, 208], [175, 260], [190, 220], [205, 262], [216, 208]], '#ff9a20', 9); for (let i = 0; i < 12; i++) star(R() * w, R() * h * 0.9, 7, '#ffe45a');
  } else if (which === 4) { // a cat shape
    circle(190, 185, 62, '#3a3a3a', '#8a8a90', 1.25); circle(190, 100, 44, '#3a3a3a', '#8a8a90');
    stroke([[155, 75], [160, 30], [184, 60]], '#3a3a3a', 7); stroke([[196, 60], [222, 30], [226, 78]], '#3a3a3a', 7);
    circle(174, 95, 5, '#111', '#111'); circle(206, 95, 5, '#111', '#111'); stroke([[262, 200], [305, 175], [312, 130]], '#55555c', 12);
  } else { // a tree and a moon
    scribble(0, 230, w, h, '#58a040'); scribble(175, 150, 205, 235, '#6a4020'); circle(190, 110, 68, '#2a6a20', '#46902c');
    circle(60, 62, 30, '#c8b860', '#f4e890'); for (let i = 0; i < 8; i++) circle(150 + R() * 80, 75 + R() * 70, 8, '#a02018', '#d83028');
  }
}

// ------------------------------------------------------------------- helpers ---
function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geo;
}
// boxes get texture coordinates in metres on every face
function metricBox(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z / tile, y / tile);
    else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x / tile, z / tile);
    else uv.setXY(i, x / tile, y / tile);
  }
  return g;
}
function rbox(w, h, d, r) {   // rounded box
  const g = new THREE.BoxGeometry(w, h, d, 8, 8, 8);
  const p = g.attributes.position, n = g.attributes.normal, v = V3(), c = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
    v.sub(c).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return g;
}
function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m);
  return m;
}
function std(opts) { return new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, ...opts }); }
const lin3 = (r, g, b) => new THREE.Color().setRGB(r, g, b);

// ---------------------------------------------------------------- the shell ---
function buildShell(scene, T) {
  const wallMat = std({ map: T.wall, normalMap: T.wallN, roughness: 0.92, side: THREE.DoubleSide });
  const floorMat = std({ map: T.floor, normalMap: T.floorN, roughness: 0.48 });
  const ceilMat = std({ color: lin3(0.33, 0.35, 0.40), normalMap: T.wallN, roughness: 0.95, side: THREE.DoubleSide });
  const trim = std({ color: lin3(0.72, 0.68, 0.60), roughness: 0.45 });
  ROOM.trim = trim;
  const W2 = RM.x1 - RM.x0, D = -RM.z0 - 0.3;
  const plane = (w, h, mat, pos, rot, uvx, uvy) => {
    const g = scaleUV(new THREE.PlaneGeometry(w, h), uvx, uvy);
    const m = add(scene, g, mat, ...pos, false, true);
    m.rotation.set(...rot);
    return m;
  };
  plane(W2, D, floorMat, [(RM.x0 + RM.x1) / 2, RM.floor, -0.3 - D / 2], [-Math.PI / 2, 0, 0], W2 / 1.2, D / 1.2);
  // side walls
  const H = RM.ceil - RM.floor;
  plane(D, H, wallMat, [RM.x0, (RM.ceil + RM.floor) / 2, -0.3 - D / 2], [0, Math.PI / 2, 0], D / 1.1, H / 1.1);
  plane(D, H, wallMat, [RM.x1, (RM.ceil + RM.floor) / 2, -0.3 - D / 2], [0, -Math.PI / 2, 0], D / 1.1, H / 1.1);
  // flat ceiling, then the slope under the roof above the bed
  plane(W2, -RM.slopeZ - 0.3, ceilMat, [(RM.x0 + RM.x1) / 2, RM.ceil, (RM.slopeZ - 0.3) / 2], [Math.PI / 2, 0, 0], W2, 2);
  {
    const dy = RM.ceil - RM.back, dz = RM.slopeZ - RM.z0, len = Math.hypot(dy, dz);
    const m = plane(W2, len, ceilMat, [(RM.x0 + RM.x1) / 2, (RM.ceil + RM.back) / 2, (RM.slopeZ + RM.z0) / 2], [0, 0, 0], W2, len);
    m.rotation.set(Math.atan2(dz, dy), 0, 0);
    ROOM.slope = { dy, dz, len };
  }
  // wall with an opening: pieces around it, textured in metres
  const holedWall = (z, thick, x0, x1, y0, y1, top) => {
    const piece = (ax, bx, ay, by) => { if (bx - ax > 0.001 && by - ay > 0.001) add(scene, metricBox(bx - ax, by - ay, thick, 1.1), wallMat, (ax + bx) / 2, (ay + by) / 2, z, false, true); };
    piece(RM.x0, x0, RM.floor, top); piece(x1, RM.x1, RM.floor, top);
    piece(x0, x1, RM.floor, y0); piece(x0, x1, y1, top);
  };
  holedWall(-0.31, 0.02, -0.70, 0.70, -0.75, 0.75, RM.ceil);                  // window wall (inside face)
  holedWall(RM.z0 - 0.06, 0.12, WINB.x0, WINB.x1, WINB.y0, WINB.y1, RM.back);  // far wall
  // skirting
  add(scene, new THREE.BoxGeometry(W2, 0.09, 0.025), trim, (RM.x0 + RM.x1) / 2, RM.floor + 0.045, RM.z0 + 0.012);
  for (const x of [RM.x0 + 0.012, RM.x1 - 0.012]) add(scene, new THREE.BoxGeometry(0.025, 0.09, D), trim, x, RM.floor + 0.045, -0.3 - D / 2);

  // ---- window we enter by: reveal and painted sash ----
  const sash = std({ color: lin3(0.62, 0.58, 0.50), roughness: 0.38 });
  const reveal = std({ color: lin3(0.52, 0.46, 0.38), roughness: 0.6 });
  const bar = (w, h, d, mat, x, y, z) => add(scene, rbox(w, h, d, Math.min(w, h, d) * 0.2), mat, x, y, z);
  bar(0.04, 1.52, 0.30, reveal, -0.72, 0, -0.15); bar(0.04, 1.52, 0.30, reveal, 0.72, 0, -0.15);
  bar(1.48, 0.04, 0.30, reveal, 0, 0.77, -0.15); bar(1.60, 0.05, 0.40, reveal, 0, -0.775, -0.19);
  const zf = -0.14;
  bar(0.075, 1.50, 0.055, sash, -0.665, 0, zf); bar(0.075, 1.50, 0.055, sash, 0.665, 0, zf);
  bar(1.40, 0.075, 0.055, sash, 0, 0.715, zf); bar(1.40, 0.095, 0.060, sash, 0, -0.705, zf);
  // the casement stands open in the middle so there is a clear way through
  bar(0.035, 1.40, 0.04, sash, -0.40, 0, zf); bar(0.035, 1.40, 0.04, sash, 0.40, 0, zf);
  bar(0.27, 0.03, 0.03, sash, -0.53, 0.28, zf); bar(0.27, 0.03, 0.03, sash, 0.53, 0.28, zf);
  // ---- far window ----
  const wx = (WINB.x0 + WINB.x1) / 2, wy = (WINB.y0 + WINB.y1) / 2, ww = WINB.x1 - WINB.x0, wh = WINB.y1 - WINB.y0;
  const zb = RM.z0 - 0.02;
  bar(0.05, wh + 0.06, 0.07, sash, WINB.x0, wy, zb); bar(0.05, wh + 0.06, 0.07, sash, WINB.x1, wy, zb);
  bar(ww + 0.06, 0.05, 0.07, sash, wx, WINB.y1, zb); bar(ww + 0.12, 0.045, 0.16, sash, wx, WINB.y0, zb + 0.03);
  bar(0.025, wh, 0.03, sash, wx, wy, zb - 0.02); bar(ww, 0.022, 0.03, sash, wx, wy + 0.14, zb - 0.02);
}

function curtain(scene, T, x, y1, y0, z, width, color, folds, seed) {
  const g = new THREE.PlaneGeometry(width, y1 - y0, 60, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / width + 0.5, v = p.getY(i) / (y1 - y0) + 0.5;
    const gather = 1 - 0.30 * Math.exp(-Math.pow((v - 0.36) / 0.16, 2));
    p.setX(i, p.getX(i) * gather);
    p.setZ(i, Math.sin(u * TAU * folds + seed + 1.6 * Math.sin(u * 7.0 + seed)) * 0.028 * (1.2 - v * 0.5) + fbm2(u * 4 + seed, v * 3, 3) * 0.015);
  }
  g.computeVertexNormals();
  scaleUV(g, width * 6, (y1 - y0) * 6);
  add(scene, g, std({ color, normalMap: T.weaveN, roughness: 0.9, side: THREE.DoubleSide }), x, (y0 + y1) / 2, z);
}

// ------------------------------------------------------------------ furniture ---
function buildBed(scene, T) {
  const woodMat = std({ map: T.wood, normalMap: T.woodN, roughness: 0.4 });
  const x0 = -0.82, x1 = 0.55, z0 = -3.18, z1 = -1.72, top = -0.82;
  add(scene, metricBox(x1 - x0, 0.2, z1 - z0, 0.6), woodMat, (x0 + x1) / 2, top - 0.36, (z0 + z1) / 2);
  for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [z0 + 0.05, z1 - 0.05]) add(scene, metricBox(0.09, 0.62, 0.09, 0.4), woodMat, x, RM.floor + 0.31, z);
  add(scene, rbox(x1 - x0 - 0.05, 0.2, z1 - z0 - 0.05, 0.06), std({ color: lin3(0.55, 0.52, 0.46), normalMap: T.weaveN, roughness: 0.9 }), (x0 + x1) / 2, top - 0.235, (z0 + z1) / 2);
  // headboard against the left
  add(scene, rbox(0.07, 0.75, z1 - z0, 0.03), woodMat, x0 - 0.02, top + 0.0, (z0 + z1) / 2);
  // quilt: a soft grid that drapes over the sides, dented where the child sits
  const W2 = x1 - x0 + 0.34, D = z1 - z0 + 0.30;
  const g = new THREE.PlaneGeometry(W2, D, 200, 200);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  // distance in plan to the child's crossed legs (see buildChild), for the dent and contact shadow
  const toSeg = (x, z, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, h = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * h, z - az - dz * h);
  };
  const seat = bodyToRoom(-0.12, 0, -2.40);
  const toLegs = (wx, wz) => {
    const q = roomToBody(V3(wx, 0, wz)), x = q.x, z = q.z;
    return Math.min(
      toSeg(x, z, -0.19, -2.37, -0.40, -2.58), toSeg(x, z, -0.08, -2.37, 0.13, -2.58),
      toSeg(x, z, -0.40, -2.58, 0.02, -2.66), toSeg(x, z, 0.13, -2.58, -0.27, -2.66),
      toSeg(x, z, -0.19, -2.355, -0.08, -2.355) - 0.04);
  };
  const shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) + (x0 + x1) / 2, z = p.getZ(i) + (z0 + z1) / 2;
    const ox = Math.max(0, x0 - x, x - x1), oz = Math.max(0, z0 - z, z - z1), o = Math.hypot(ox, oz);
    let y = top - 0.045 + 0.035 * fbm2(x * 3.1, z * 3.1, 4) + 0.016 * fbm2(x * 9 + 4, z * 9, 3);
    y += 0.010 * Math.pow(Math.abs(Math.sin(x * 21) * Math.sin(z * 21)), 0.35);
    const dx = (x - seat.x) / 0.27, dz = (z - seat.z) / 0.22;
    const r = Math.hypot(dx, dz);
    // the quilt comes up to meet the legs and creases around them
    const dl = toLegs(x, z), sit = Math.exp(-Math.pow(Math.max(0, dl - 0.035) / 0.075, 2));
    y += (top - 0.038 - y) * sit;
    y += 0.011 * Math.exp(-Math.pow((dl - 0.125) / 0.035, 2)) * (0.5 + 1.1 * Math.abs(fbm2(Math.atan2(dz, dx) * 5, r * 2, 2)));
    const ao = 1 - 0.68 * Math.exp(-Math.pow(Math.max(0, dl - 0.045) / 0.088, 2));
    shade.set([ao, ao, ao], i * 3);
    if (o > 0) {
      const k = Math.min(1, o / 0.07);
      y -= k * k * 0.05 + Math.max(0, o - 0.03) * 2.3;
      const s = o > 0.07 ? 0.07 + (o - 0.07) * 0.12 : o;
      if (x < x0) x = x0 - s; else if (x > x1) x = x1 + s;
      if (z < z0) z = z0 - s; else if (z > z1) z = z1 + s;
      x += 0.018 * Math.sin(z * 26) * k; z += 0.018 * Math.sin(x * 26) * k;
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  scaleUV(g, W2 / 1.05, D / 1.05);
  g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  add(scene, g, new THREE.MeshPhysicalMaterial({ map: T.quilt, vertexColors: true, normalMap: T.weaveN, roughness: 0.92, sheen: 0.4, sheenColor: lin3(0.5, 0.4, 0.3), side: THREE.DoubleSide }));
  // pillow
  const pg = rbox(0.34, 0.13, 0.72, 0.062);
  const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); pp.setY(i, pp.getY(i) * (1 - 0.45 * Math.pow(Math.max(Math.abs(x) / 0.17, Math.abs(z) / 0.36), 4)) + 0.012 * fbm2(x * 14, z * 14, 3)); }
  pg.computeVertexNormals();
  const pm = add(scene, pg, new THREE.MeshPhysicalMaterial({ color: lin3(0.62, 0.58, 0.50), normalMap: T.weaveN, roughness: 0.95, sheen: 0.5, sheenColor: lin3(0.6, 0.55, 0.5) }), x0 + 0.24, top + 0.045, -2.62);
  pm.rotation.set(0, 0.08, -0.16);
  // rug
  const rug = add(scene, new THREE.CircleGeometry(0.8, 80), std({ map: T.quilt, normalMap: T.weaveN, color: lin3(0.5, 0.5, 0.55), roughness: 0.98 }), 0.85, RM.floor + 0.006, -2.2, false, true);
  rug.rotation.x = -Math.PI / 2; rug.scale.set(0.85, 1.15, 1);
}

function buildLamp(scene, T) {
  const woodMat = std({ map: T.wood, normalMap: T.woodN, roughness: 0.42 });
  const tx = LAMP.x - 0.02, tz = LAMP.z - 0.04, top = -0.62;
  add(scene, metricBox(0.55, 0.04, 0.40, 0.5), woodMat, tx, top, tz);
  add(scene, metricBox(0.50, 0.24, 0.36, 0.5), woodMat, tx, top - 0.14, tz);
  add(scene, new THREE.SphereGeometry(0.018, 16, 12), std({ color: lin3(0.5, 0.32, 0.08), metalness: 0.9, roughness: 0.3 }), tx, top - 0.14, tz + 0.19);
  for (const dx of [-0.24, 0.24]) for (const dz of [-0.16, 0.16]) add(scene, new THREE.CylinderGeometry(0.018, 0.013, top - RM.floor - 0.26, 10), woodMat, tx + dx, (top - 0.26 + RM.floor) / 2, tz + dz);
  // ceramic base
  const pts = [[0.001, 0], [0.065, 0], [0.078, 0.02], [0.088, 0.07], [0.070, 0.13], [0.030, 0.17], [0.022, 0.20], [0.018, 0.23], [0.001, 0.23]].map(([r, y]) => new THREE.Vector2(r, y));
  add(scene, new THREE.LatheGeometry(pts, 48), new THREE.MeshPhysicalMaterial({ color: lin3(0.08, 0.20, 0.25), roughness: 0.18, clearcoat: 0.8 }), LAMP.x, top + 0.02, LAMP.z);
  // the glowing shade
  const shadeMat = new THREE.ShaderMaterial({
    uniforms: { uBulbY: { value: LAMP.y - 0.02 } },
    vertexShader: `varying vec3 vP, vN, vW; varying vec2 vU; void main(){ vU=uv; vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + `uniform float uBulbY; varying vec3 vP, vN, vW; varying vec2 vU;
      void main(){
        float dy=vW.y-uBulbY;
        float g=exp(-dy*dy/0.0065);
        float weave=1.0+0.10*snoise(vec3(vU*vec2(260.0,60.0),1.0))+0.06*snoise(vec3(vU*vec2(60.0,220.0),2.0));
        vec3 V=normalize(cameraPosition-vW);
        float face=abs(dot(normalize(vN),V));
        vec3 col=mix(vec3(1.0,0.46,0.15)*1.5, vec3(1.0,0.76,0.45)*4.4, g*face)*weave*(0.62+0.38*face);
        if(!gl_FrontFacing) col=vec3(1.0,0.72,0.40)*3.2;
        float rim=step(vU.y,0.035)+step(0.965,vU.y);
        col*=1.0-0.55*clamp(rim,0.0,1.0);
        gl_FragColor=vec4(col,1.0);
      }`,
    side: THREE.DoubleSide,
  });
  add(scene, new THREE.CylinderGeometry(0.085, 0.130, 0.165, 56, 1, true), shadeMat, LAMP.x, LAMP.y + 0.005, LAMP.z, false, false);
}

function buildShelf(scene, T) {
  const woodMat = std({ map: T.wood, normalMap: T.woodN, roughness: 0.45 });
  const x = RM.x0 + 0.16, z0 = -3.9, z1 = -2.35;
  const levels = [-1.40, -0.98, -0.56, -0.14, 0.28];
  for (const y of levels) add(scene, metricBox(0.30, 0.028, z1 - z0, 0.5), woodMat, x, y, (z0 + z1) / 2);
  for (const z of [z0, z1]) add(scene, metricBox(0.30, 1.72, 0.03, 0.5), woodMat, x, -0.55, z);
  const R = mulberry32(210);
  const cols = [[0.35, 0.04, 0.03], [0.03, 0.10, 0.24], [0.45, 0.28, 0.04], [0.04, 0.17, 0.09], [0.40, 0.36, 0.28], [0.18, 0.05, 0.18], [0.03, 0.20, 0.22], [0.50, 0.16, 0.04]];
  const bookMats = cols.map(c => std({ color: lin3(...c), normalMap: T.weaveN, roughness: 0.62 }));
  const band = std({ color: lin3(0.60, 0.48, 0.20), roughness: 0.4, metalness: 0.3 });
  for (let l = 0; l < levels.length - 1; l++) {
    let z = z0 + 0.05;
    const gapStart = z0 + 0.25 + R() * 0.8;
    while (z < z1 - 0.1) {
      if (z > gapStart && z < gapStart + 0.34) { z = gapStart + 0.34; continue; }
      const t = 0.022 + R() * 0.035, h = 0.19 + R() * 0.15, d = 0.17 + R() * 0.07;
      const lean = R() < 0.08 ? 0.22 : 0;
      const mat = bookMats[(R() * bookMats.length) | 0];
      const m = add(scene, rbox(d, h, t, 0.004), mat, x + 0.03, levels[l] + 0.014 + h / 2, z + t / 2);
      m.rotation.x = lean;
      if (R() < 0.7) for (const f of [0.30, 0.36]) { const b = add(scene, new THREE.BoxGeometry(0.003, 0.007, t * 0.8), band, x + 0.03 + d / 2, levels[l] + 0.014 + h * (0.5 + f), z + t / 2, false, true); b.rotation.x = lean; }
      z += t + 0.002 + (lean ? 0.06 : 0);
    }
  }
  return { x, levels, z0, z1 };
}

function buildToys(scene, T, shelf) {
  const paint = (r, g, b) => new THREE.MeshPhysicalMaterial({ color: lin3(r, g, b), roughness: 0.32, clearcoat: 0.5 });
  const red = paint(0.50, 0.04, 0.03), blue = paint(0.03, 0.14, 0.42), yellow = paint(0.65, 0.38, 0.02), green = paint(0.05, 0.28, 0.10), white = paint(0.66, 0.62, 0.55);
  // a rocket on the top shelf
  const rk = new THREE.Group();
  const prof = [[0.001, 0], [0.045, 0.005], [0.058, 0.07], [0.055, 0.15], [0.038, 0.215], [0.001, 0.275]].map(([r, y]) => new THREE.Vector2(r, y));
  add(rk, new THREE.LatheGeometry(prof, 32), white);
  add(rk, new THREE.ConeGeometry(0.031, 0.07, 32), red, 0, 0.245, 0);
  add(rk, new THREE.SphereGeometry(0.022, 20, 14), blue, 0.045, 0.13, 0.015);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; const f = add(rk, rbox(0.055, 0.08, 0.012, 0.005), red, Math.cos(a) * 0.062, 0.035, Math.sin(a) * 0.062); f.rotation.y = -a; }
  rk.position.set(shelf.x + 0.05, shelf.levels[4] + 0.015, -2.95);
  scene.add(rk);
  // wooden blocks with simple shapes (no letters)
  const blockCols = [red, blue, yellow, green];
  const blocks = [[0.62, RM.floor + 0.045, -3.05, 0.3], [0.72, RM.floor + 0.045, -2.98, -0.5], [0.66, RM.floor + 0.135, -3.02, 0.9], [0.95, RM.floor + 0.045, -2.7, 0.15], [shelf.x + 0.06, shelf.levels[4] + 0.06, -2.55, 0.5]];
  blocks.forEach(([x, y, z, ry], i) => {
    const b = add(scene, rbox(0.088, 0.088, 0.088, 0.008), std({ map: T.wood, roughness: 0.45 }), x, y, z);
    b.rotation.y = ry;
    const shapes = [new THREE.CircleGeometry(0.026, 24), new THREE.CircleGeometry(0.030, 3), new THREE.CircleGeometry(0.028, 4), new THREE.RingGeometry(0.015, 0.028, 24)];
    const f = add(b, shapes[i % 4], blockCols[i % 4], 0, 0, 0.0446, false, true);
    f.rotation.z = Math.PI / 2;
    const s = add(b, shapes[(i + 1) % 4], blockCols[(i + 2) % 4], 0.0446, 0, 0, false, true);
    s.rotation.y = Math.PI / 2;
  });
  // a ball
  add(scene, new THREE.SphereGeometry(0.11, 48, 32), red, 1.05, RM.floor + 0.11, -3.55);
  const stripe = add(scene, new THREE.TorusGeometry(0.1092, 0.012, 12, 64), yellow, 1.05, RM.floor + 0.11, -3.55);
  stripe.rotation.set(1.2, 0.5, 0);
  // a toy boat
  const hull = new THREE.Shape();
  hull.moveTo(-0.10, 0); hull.lineTo(0.08, 0); hull.quadraticCurveTo(0.13, 0.02, 0.14, 0.05); hull.lineTo(-0.11, 0.05); hull.closePath();
  const hg = new THREE.ExtrudeGeometry(hull, { depth: 0.07, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  const boat = new THREE.Group();
  add(boat, hg, blue, 0, 0, -0.035);
  add(boat, new THREE.CylinderGeometry(0.004, 0.004, 0.15, 8), std({ map: T.wood }), 0, 0.12, 0);
  const sail = new THREE.Shape(); sail.moveTo(0.006, 0.07); sail.lineTo(0.085, 0.07); sail.lineTo(0.006, 0.19); sail.closePath();
  add(boat, new THREE.ShapeGeometry(sail), std({ color: lin3(0.7, 0.64, 0.5), side: THREE.DoubleSide }));
  boat.position.set(shelf.x + 0.05, shelf.levels[3] + 0.017, -3.05);
  boat.rotation.y = 1.9;
  scene.add(boat);
  // a teddy bear leaning by the pillow
  const bear = sdfMesh((x, y, z) => {
    let d = sdEll(x, y - 0.10, z, 0.085, 0.11, 0.075);
    d = smin(d, sdEll(x, y - 0.255, z, 0.075, 0.07, 0.07), 0.025);
    d = smin(d, sdEll(x, y - 0.235, z - 0.062, 0.035, 0.028, 0.035), 0.015);
    for (const s of [-1, 1]) {
      d = smin(d, sdEll(x - s * 0.06, y - 0.318, z, 0.030, 0.030, 0.018), 0.012);
      d = smin(d, sdSeg(x, y, z, s * 0.065, 0.16, 0.01, s * 0.125, 0.07, 0.055, 0.033, 0.027), 0.02);
      d = smin(d, sdSeg(x, y, z, s * 0.045, 0.04, 0.02, s * 0.095, 0.025, 0.13, 0.040, 0.035), 0.02);
    }
    return d + 0.0022 * noise2(x * 210 + z * 90, y * 210 - z * 130);
  }, [-0.18, -0.03, -0.12], [0.18, 0.36, 0.19], 0.0045);
  const fur = new THREE.MeshPhysicalMaterial({ color: lin3(0.20, 0.10, 0.045), roughness: 0.95, sheen: 1.0, sheenColor: lin3(0.75, 0.42, 0.18), sheenRoughness: 0.5 });
  const tb = add(scene, bear, fur, -0.56, -0.83, -2.93);
  tb.rotation.set(-0.12, 0.55, 0.05);
  for (const s of [-1, 1]) add(tb, new THREE.SphereGeometry(0.008, 12, 8), std({ color: lin3(0.01, 0.008, 0.006), roughness: 0.1 }), s * 0.027, 0.272, 0.064);
  add(tb, new THREE.SphereGeometry(0.011, 12, 8), std({ color: lin3(0.02, 0.012, 0.008), roughness: 0.25 }), 0, 0.243, 0.097);
}

// a lit ball painted with a custom surface (the globe and the mobile's worlds)
function worldBallMaterial(frag, uniforms = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uLamp: { value: LAMP }, uAlb: { value: PLANET.albedo }, ...uniforms },
    vertexShader: `varying vec3 vL, vN, vW; void main(){ vL=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + `uniform vec3 uLamp; uniform samplerCube uAlb; varying vec3 vL, vN, vW;
      ${frag}
      void main(){
        vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vW);
        vec3 L=uLamp-vW; float d2=dot(L,L); L=normalize(L);
        vec3 alb=surface(normalize(vL));
        vec3 warm=vec3(1.0,0.56,0.23)*(1.7/(0.5+d2*0.8));
        vec3 col=alb*(warm*max(dot(n,L)*0.85+0.15,0.0)+vec3(0.10,0.13,0.24)*(0.65+0.35*n.y)+vec3(0.07,0.045,0.03));
        vec3 H=normalize(L+V);
        col+=warm*pow(max(dot(n,H),0.0),90.0)*0.55;
        col+=vec3(0.25,0.35,0.6)*pow(1.0-max(dot(n,V),0.0),4.0)*0.12;
        gl_FragColor=vec4(col,1.0);
      }`,
  });
}

function buildGlobe(scene, T, shelf) {
  const g = new THREE.Group();
  const brass = std({ color: lin3(0.55, 0.36, 0.10), metalness: 0.95, roughness: 0.28 });
  const woodMat = std({ map: T.wood, roughness: 0.4 });
  add(g, new THREE.CylinderGeometry(0.075, 0.09, 0.028, 40), woodMat, 0, 0.014, 0);
  add(g, new THREE.CylinderGeometry(0.008, 0.012, 0.07, 12), brass, 0, 0.062, 0);
  const ball = new THREE.Group();
  ball.position.y = 0.215;
  const sphere = add(ball, new THREE.SphereGeometry(0.112, 72, 48), worldBallMaterial('vec3 surface(vec3 p){ vec4 a=textureCube(uAlb,p); vec3 c=a.rgb*a.rgb; vec3 sea=vec3(0.025,0.11,0.24); return mix(sea+c*1.4, c*2.1+0.015, a.a); }'));
  // turn the globe so the face we flew down onto looks into the room
  const site = V3(0.24, 0.80, 0.55).normalize();
  sphere.quaternion.setFromUnitVectors(site, V3(0.80, 0.18, 0.58).normalize());
  const ring = add(ball, new THREE.TorusGeometry(0.121, 0.0045, 10, 72, Math.PI * 1.25), brass);
  ring.rotation.set(0, 1.1, -1.95);
  g.add(ball);
  g.position.set(shelf.x + 0.04, -0.615 + 0.0, -2.58);
  // it stands on its own small table by the shelf, where the window light finds it
  add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.025, 40), woodMat, 0, -0.014, 0);
  add(g, new THREE.CylinderGeometry(0.022, 0.028, 0.80, 16), woodMat, 0, -0.43, 0);
  add(g, new THREE.CylinderGeometry(0.13, 0.15, 0.025, 40), woodMat, 0, -0.822, 0);
  g.position.set(-0.98, RM.floor + 0.835, -3.28);
  scene.add(g);
}

// ---- the mobile: the same solar system, turning above the bed ----
function buildMobile(scene) {
  const g = new THREE.Group();
  g.position.set(-0.30, 0.33, -3.12);
  const wire = std({ color: lin3(0.45, 0.35, 0.18), metalness: 0.9, roughness: 0.35 });
  const cyl = (a, b, r = 0.0016, mat = wire) => {
    const d = b.clone().sub(a);
    const m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 6), mat, 0, 0, 0, true, false);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
    return m;
  };
  const ceilY = 0.55;
  add(g, new THREE.CylinderGeometry(0.0009, 0.0009, ceilY, 4), wire, 0, ceilY / 2 + 0.02, 0, false, false);
  const sun = add(g, new THREE.SphereGeometry(0.060, 40, 28), worldBallMaterial('vec3 surface(vec3 p){ float n=fbm5(p*5.0); return vec3(0.95,0.52,0.06)*(1.0+0.35*n); }'), 0, 0, 0);
  sun.material = worldBallMaterial('vec3 surface(vec3 p){ float n=fbm5(p*5.0); return vec3(0.95,0.52,0.06)*(1.35+0.45*n); }');
  const planets = [
    { r: 0.15, a: 0.4, drop: 0.07, size: 0.022, frag: 'vec3 surface(vec3 p){ float n=fbm5(p*4.0); float c=voronoi3(p*5.0).x; return mix(vec3(0.34,0.16,0.08),vec3(0.55,0.40,0.28),smoothstep(-0.2,0.3,n))*(0.7+0.5*c); }' },
    { r: 0.25, a: 2.5, drop: 0.13, size: 0.040, frag: 'vec3 surface(vec3 p){ vec4 a=textureCube(uAlb,p); vec3 c=a.rgb*a.rgb; vec3 o=mix(vec3(0.02,0.13,0.34)+c, c*2.2+0.02, a.a); float cl=smoothstep(0.1,0.55,fbm5(p*3.0+vec3(fbm3(p*5.0)))); return mix(o,vec3(0.75),cl*0.7); }', moon: true },
    { r: 0.36, a: 4.3, drop: 0.10, size: 0.066, frag: 'vec3 surface(vec3 p){ float y=p.y+0.07*fbm5(p*3.0)+0.025*snoise(p*9.0); float b=sin(y*17.0)*0.5+sin(y*41.0)*0.3; vec3 c=mix(vec3(0.55,0.30,0.14),vec3(0.80,0.66,0.46),smoothstep(-0.4,0.4,b)); float spot=exp(-dot((p-normalize(vec3(0.7,-0.3,0.64)))*vec3(1.0,2.2,1.0),(p-normalize(vec3(0.7,-0.3,0.64)))*vec3(1.0,2.2,1.0))*38.0); return mix(c,vec3(0.50,0.12,0.05),spot); }' },
    { r: 0.43, a: 1.4, drop: 0.20, size: 0.050, ring: true, frag: 'vec3 surface(vec3 p){ float b=sin((p.y+0.03*fbm3(p*4.0))*24.0); return mix(vec3(0.62,0.48,0.26),vec3(0.82,0.72,0.48),smoothstep(-0.5,0.5,b)); }' },
  ];
  for (const pl of planets) {
    const end = V3(Math.cos(pl.a) * pl.r, -0.005 + pl.drop * 0.15, Math.sin(pl.a) * pl.r);
    cyl(V3(0, 0.055 + pl.drop * 0.1, 0), end);
    const at = end.clone(); at.y -= pl.drop;
    cyl(end, at, 0.0008);
    const ball = add(g, new THREE.SphereGeometry(pl.size, 40, 28), worldBallMaterial(pl.frag), at.x, at.y, at.z);
    ball.rotation.set(0.2, pl.a, 0.15);
    if (pl.moon) add(g, new THREE.SphereGeometry(0.012, 20, 14), worldBallMaterial('vec3 surface(vec3 p){ return vec3(0.42,0.40,0.37)*(0.8+0.5*fbm3(p*5.0)); }'), at.x + 0.062, at.y + 0.022, at.z);
    if (pl.ring) {
      const rg = new THREE.RingGeometry(pl.size * 1.35, pl.size * 2.2, 96, 8);
      const rm = worldBallMaterial('vec3 surface(vec3 p){ return vec3(0.0); }');
      const ringMat = new THREE.MeshStandardMaterial({ color: lin3(0.62, 0.50, 0.30), roughness: 0.6, side: THREE.DoubleSide, emissive: lin3(0.04, 0.028, 0.012) });
      const ring = add(g, rg, ringMat, at.x, at.y, at.z);
      ring.rotation.set(-1.25, 0.28, 0);
      rm.dispose();
    }
  }
  scene.add(g);
  ROOM.mobile = g;
}

// ---- glow-in-the-dark stars: the galaxy again, stuck to the sloping ceiling ----
function buildStars(scene) {
  const pts = [];
  const R = mulberry32(3030);
  const bright = (GAL.bright || []).slice();
  let ext = 1;
  for (const [x, z] of bright) ext = Math.max(ext, Math.hypot(x, z));
  const chosen = [];
  for (let i = 0; i < bright.length && chosen.length < 230; i++) {
    const [x, z, lum] = bright[i];
    if (chosen.some(c => Math.hypot(c[0] - x, c[1] - z) < ext * 0.022)) continue;
    chosen.push([x, z, lum]);
  }
  // the golden core and its bar
  for (let i = 0; i < 46; i++) {
    const a = i < 16 ? R() * TAU : GAL_BAR + (R() < 0.5 ? 0 : Math.PI) + gauss(R) * 0.14;
    const r = i < 16 ? Math.abs(gauss(R)) * ext * 0.05 : ext * (0.04 + R() * 0.18);
    chosen.push([Math.cos(a) * r, Math.sin(a) * r, 1.0]);
  }
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.44 : 1.0; if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vL; varying vec3 vC; void main(){ vL=position; vC=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vL; varying vec3 vC; void main(){ float r=length(vL.xy); gl_FragColor=vec4(vC*(1.25-0.6*r),1.0); }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, chosen.length);
  const { dy, dz, len } = ROOM.slope;
  const up = V3(0, dy / len, dz / len);                     // up the slope
  const normal = V3(0, -dz / len, dy / len);                // out of the slope, into the room
  const centre = V3(-0.12, (RM.ceil + RM.back) / 2, (RM.slopeZ + RM.z0) / 2);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(1, 0, 0), up, normal));
  const m = new THREE.Matrix4(), col = new THREE.Color();
  chosen.forEach(([x, z, lum], i) => {
    const u = clamp(x / ext, -1, 1) * 1.45, v = -clamp(z / ext, -1, 1) * len * 0.47;
    const s = 0.0085 + 0.009 * Math.pow(R(), 2) + (i % 17 === 0 ? 0.008 : 0);
    const p = centre.clone().add(V3(u, 0, 0)).addScaledVector(up, v).addScaledVector(normal, 0.012);
    const qq = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), R() * TAU));
    m.compose(p, qq, V3(s, s, s * 0.5));
    mesh.setMatrixAt(i, m);
    const warm = Math.hypot(x, z) < ext * 0.22;
    const k = 0.45 + R() * 0.45;
    col.setRGB(warm ? 1.0 * k : 0.42 * k, warm ? 0.78 * k : 0.95 * k, warm ? 0.34 * k : 0.66 * k);
    mesh.setColorAt(i, col);
  });
  mesh.frustumCulled = false;
  scene.add(mesh);
}

function buildDrawings(scene, T) {
  const pin = std({ color: lin3(0.6, 0.06, 0.04), roughness: 0.25 });
  const spots = [
    [0.02, -0.12, RM.z0 + 0.008, 0, 0.04, 0.22, 0], [0.24, 0.14, RM.z0 + 0.008, 0, -0.06, 0.20, 1], [-0.14, 0.17, RM.z0 + 0.008, 0, -0.03, 0.18, 3],
    [1.52, -0.12, RM.z0 + 0.008, 0, 0.05, 0.22, 2], [RM.x1 - 0.006, -0.05, -3.1, -Math.PI / 2, 0.04, 0.27, 4], [RM.x1 - 0.006, 0.22, -2.65, -Math.PI / 2, -0.07, 0.25, 5],
    [-1.02, 0.06, RM.z0 + 0.008, 0, 0.06, 0.21, 2],
  ];
  for (const [x, y, z, ry, roll, w, idx] of spots) {
    const g = new THREE.PlaneGeometry(w, w * 0.75, 12, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.007 * Math.pow(Math.abs(p.getY(i) / (w * 0.375) - 1) / 2, 2) + 0.0015 * Math.sin(p.getX(i) * 40));
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    g.computeVertexNormals();
    const m = add(scene, g, std({ map: T.drawings[idx], roughness: 0.85, side: THREE.DoubleSide }), x, y, z, false, true);
    m.rotation.set(0, ry, roll);
    const pm = add(m, new THREE.SphereGeometry(0.008, 12, 8), pin, 0, w * 0.34, 0.007, false, false);
    pm.scale.z = 0.7;
  }
}

// ---------------------------------------------------------------- the child ---
const HEAD_BODY = V3(-0.188, -0.133, -2.425);     // in body coordinates
const HEAD = bodyToRoom(HEAD_BODY.x, HEAD_BODY.y, HEAD_BODY.z);
function buildChild(scene, T) {
  const child = new THREE.Group();
  const breathe = new THREE.Group();
  child.position.copy(BODY_POS);
  child.rotation.y = BODY_TURN;
  child.add(breathe);
  scene.add(child);
  ROOM.breathe = breathe;
  const rsh = BODY_RSH, lsh = V3(-0.265, -0.353, -2.40);
  const elbow = roomToBody(ARM.E), wrist = roomToBody(ARM.W);
  const cuffAt = roomToBody(ARM.C), cuffDir = cuffAt.clone().sub(wrist).normalize();
  ROOM.wrist = ARM.W;
  const torso = (x, y, z) => {
    let d = sdSeg(x, y, z, -0.135, -0.745, -2.355, -0.14, -0.405, -2.405, 0.112, 0.103);
    d = smin(d, sdEll(x + 0.138, y + 0.420, z + 2.405, 0.135, 0.095, 0.082), 0.05);
    d = smin(d, sdSeg(x, y, z, lsh.x, lsh.y, lsh.z, rsh.x, rsh.y, rsh.z, 0.052, 0.052), 0.045);
    d = smin(d, sdSeg(x, y, z, -0.165, -0.320, -2.415, -0.185, -0.265, -2.42, 0.052, 0.040), 0.03);  // collar
    // right arm, raised to hold the marble to the light
    let arm = sdSeg(x, y, z, rsh.x, rsh.y, rsh.z, elbow.x, elbow.y, elbow.z, 0.048, 0.037);
    arm = smin(arm, sdSeg(x, y, z, elbow.x, elbow.y, elbow.z, wrist.x, wrist.y, wrist.z, 0.036, 0.0215), 0.016);
    arm = smin(arm, sdSeg(x, y, z, wrist.x, wrist.y, wrist.z, cuffAt.x, cuffAt.y, cuffAt.z, 0.0215, 0.0203), 0.006);
    d = smin(d, arm, 0.020);
    // left arm resting in the lap
    let la = sdSeg(x, y, z, lsh.x, lsh.y, lsh.z, -0.33, -0.575, -2.46, 0.048, 0.038);
    la = smin(la, sdSeg(x, y, z, -0.33, -0.575, -2.46, -0.19, -0.738, -2.62, 0.036, 0.027), 0.018);
    d = smin(d, la, 0.02);
    // folds in the wool
    const fold = noise2(x * 55 + z * 31, y * 70) * 0.0032 + noise2(x * 24 - z * 19, y * 22 + z * 7) * 0.0045;
    const nearElbow = Math.exp(-((x - elbow.x) ** 2 + (y - elbow.y) ** 2 + (z - elbow.z) ** 2) / 0.0022);
    return d + fold * 0.75 + nearElbow * 0.0028 * Math.sin((x * 1.1 + y * 0.8 + z * 0.7) * 230);
  };
  // bounds: the trunk and lap arm, stretched to take in the raised arm
  const lo = [-0.46, -0.87, -2.72], hi = [0.07, -0.20, -2.22];
  for (const p of [rsh, elbow, wrist, cuffAt]) [p.x, p.y, p.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - 0.07); hi[i] = Math.max(hi[i], v + 0.07); });
  const tg = sdfMesh(torso, lo, hi, 0.0042);
  // cut the open sleeve off at the cuff so the hand comes out of it
  {
    const ip = tg.index.array, q = tg.attributes.position, keep = [], v = V3();
    const past = i => v.fromBufferAttribute(q, i).sub(cuffAt).dot(cuffDir) > 0.001 && v.length() < 0.045;
    for (let i = 0; i < ip.length; i += 3) if (!(past(ip[i]) || past(ip[i + 1]) || past(ip[i + 2]))) keep.push(ip[i], ip[i + 1], ip[i + 2]);
    tg.setIndex(keep);
  }
  // texture coordinates for the knit, wrapped around the body
  const tp = tg.attributes.position, uv = new Float32Array(tp.count * 2);
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
    uv[i * 2] = (x + (z + 2.4) * 0.55) * 11; uv[i * 2 + 1] = (y + (z + 2.4) * 0.35) * 11;
  }
  tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const wool = new THREE.MeshPhysicalMaterial({ color: lin3(0.40, 0.095, 0.05), map: T.knit, normalMap: T.knitN, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.93, sheen: 0.8, sheenColor: lin3(0.85, 0.34, 0.18), sheenRoughness: 0.55 });
  add(breathe, tg, wool);
  // collar and cuff ribbing
  const collar = add(breathe, new THREE.TorusGeometry(0.041, 0.0095, 14, 60), wool, -0.181, -0.277, -2.419);
  collar.rotation.set(Math.PI / 2 - 0.05, -0.2, 0);
  const cuff = add(breathe, new THREE.TorusGeometry(0.0200, 0.0055, 12, 48), wool, 0, 0, 0);
  cuff.position.copy(cuffAt).addScaledVector(cuffDir, -0.002);
  cuff.quaternion.setFromUnitVectors(V3(0, 0, 1), cuffDir);
  // legs, crossed on the quilt
  const legs = (x, y, z) => {
    let d = sdEll(x + 0.135, y + 0.735, z + 2.355, 0.14, 0.085, 0.11);
    for (const [kx, fx] of [[-0.40, 0.02], [0.13, -0.27]]) {
      d = smin(d, sdSeg(x, y, z, kx < 0 ? -0.19 : -0.08, -0.745, -2.37, kx, -0.775, -2.58, 0.072, 0.052), 0.03);
      d = smin(d, sdSeg(x, y, z, kx, -0.775, -2.58, fx, -0.79, -2.66, 0.046, 0.032), 0.012);
    }
    return d + noise2(x * 48 + z * 21, y * 55 + z * 33) * 0.003;
  };
  const lg = sdfMesh(legs, [-0.50, -0.86, -2.76], [0.22, -0.62, -2.20], 0.0065);
  const SEAT = -0.045;   // settled down into the quilt
  add(child, lg, new THREE.MeshPhysicalMaterial({ color: lin3(0.035, 0.065, 0.16), roughness: 0.9, sheen: 0.5, sheenColor: lin3(0.2, 0.3, 0.55) })).position.y += SEAT;
  for (const fx of [0.025, -0.275]) add(child, new THREE.CapsuleGeometry(0.030, 0.05, 6, 16), std({ color: lin3(0.62, 0.55, 0.40), normalMap: T.weaveN }), fx, -0.792 + SEAT, -2.668).rotation.set(0, 0, Math.PI / 2);
  // neck and ears
  const skin = new THREE.MeshPhysicalMaterial({ color: lin3(0.52, 0.27, 0.17), roughness: 0.55, sheen: 0.25, sheenColor: lin3(0.8, 0.4, 0.3), emissive: lin3(0.018, 0.005, 0.002) });
  const neck = add(breathe, new THREE.CylinderGeometry(0.031, 0.036, 0.095, 32), skin, -0.186, -0.250, -2.422);
  neck.rotation.z = 0.04;
  const headG = new THREE.Group();
  headG.position.copy(HEAD_BODY);
  headG.rotation.set(-0.12, -0.50, -0.05, 'YXZ');  // turned and tipped toward what they are holding
  breathe.add(headG);
  ROOM.head = headG;
  const skull = new THREE.SphereGeometry(1, 64, 48);
  add(headG, skull, std({ color: lin3(0.045, 0.022, 0.010), roughness: 0.7 })).scale.set(0.0715, 0.083, 0.078);
  const jaw = add(headG, new THREE.SphereGeometry(0.056, 40, 28), skin, 0, -0.032, -0.018);
  jaw.scale.set(0.95, 0.82, 1.0);
  for (const s of [-1, 1]) {
    const ear = add(headG, new THREE.TorusGeometry(0.013, 0.0058, 12, 28), skin, s * 0.0715, -0.018, -0.004);
    ear.rotation.set(0, Math.PI / 2, 0); ear.scale.set(0.85, 1.25, 1);
  }
  buildHair(headG);
}

function buildHair(headG) {
  const R = mulberry32(909090);
  const N = 30000, SEG = 11;
  const pos = new Float32Array(N * SEG * 2 * 3), tan = new Float32Array(N * SEG * 2 * 3), par = new Float32Array(N * SEG * 2 * 4);
  const idx = new Uint32Array(N * (SEG - 1) * 6);
  const rx = 0.0735, ry = 0.0855, rz = 0.0805;
  const crown = V3(0.12, 0.93, 0.34).normalize();
  const p = V3(), d = V3(), n = V3(), g = V3(0, -1, 0), tmp = V3();
  let vi = 0, ii = 0, s = 0;
  const pts = Array.from({ length: SEG }, () => V3());
  // clumps: neighbouring strands share a lock direction and wave
  const clumps = Array.from({ length: 340 }, () => ({ c: V3(gauss(R), gauss(R), gauss(R)).normalize(), w: R() * TAU, k: 0.6 + R() * 0.8, tone: R() }));
  while (s < N) {
    n.set(gauss(R), gauss(R), gauss(R)).normalize();
    if (n.z < -0.30 && n.y < 0.52) continue;           // the face stays clear (we never see it)
    if (n.y < -0.42) continue;
    let best = clumps[0], bd = -2;
    for (let k = 0; k < 340; k++) { const dt = clumps[k].c.dot(n); if (dt > bd) { bd = dt; best = clumps[k]; } }
    const layer = R();
    p.set(n.x * rx, n.y * ry, n.z * rz).multiplyScalar(1.005);
    // away from the crown whorl, then down
    d.copy(n).sub(crown);
    d.addScaledVector(n, -d.dot(n)).normalize();
    const flyaway = R() < 0.045;
    const len = (0.075 + 0.075 * R()) * (n.y > 0.6 ? 1.35 : 1.0);
    const step = len / (SEG - 1);
    let travelled = 0;
    for (let i = 0; i < SEG; i++) {
      pts[i].copy(p);
      d.addScaledVector(g, 0.34);
      d.x += 0.10 * Math.sin(best.w + i * 0.55 * best.k) + (R() - 0.5) * (flyaway ? 0.7 : 0.10);
      d.z += 0.10 * Math.cos(best.w + i * 0.55 * best.k) + (R() - 0.5) * (flyaway ? 0.7 : 0.10);
      // draw the lock together
      tmp.set(best.c.x * rx, best.c.y * ry - travelled * 0.8, best.c.z * rz).sub(p);
      d.addScaledVector(tmp, 2.6 * (i / SEG));
      d.normalize();
      p.addScaledVector(d, step);
      travelled += step;
      const lift = 1.02 + layer * 0.13 + 0.02 * Math.sin(best.w * 3) + (flyaway ? 0.10 * i / SEG : 0);
      const yClamp = Math.max(p.y, -0.30 * ry);
      const q = Math.hypot(p.x / rx, yClamp / ry, p.z / rz);
      if (q < lift) { p.x *= lift / q; p.z *= lift / q; if (p.y > -0.30 * ry) p.y *= lift / q; }
      if (p.y < -0.052) { p.x *= 0.985; p.z *= 0.988; }    // the ends curl in
    }
    const tone = best.tone * 0.7 + R() * 0.3;
    const rnd = R();
    for (let i = 0; i < SEG; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(SEG - 1, i + 1)];
      tmp.copy(b).sub(a).normalize();
      for (let side = -1; side <= 1; side += 2) {
        pos.set([pts[i].x, pts[i].y, pts[i].z], vi * 3);
        tan.set([tmp.x, tmp.y, tmp.z], vi * 3);
        par.set([side, i / (SEG - 1), tone, layer + rnd * 0.001], vi * 4);
        vi++;
      }
      if (i < SEG - 1) { const k = vi - 2; idx.set([k, k + 1, k + 2, k + 1, k + 3, k + 2], ii); ii += 6; }
    }
    s++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('tang', new THREE.BufferAttribute(tan, 3));
  geo.setAttribute('par', new THREE.BufferAttribute(par, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uLamp: { value: LAMP }, uPx: { value: 0.001 }, uCentre: { value: HEAD } },
    vertexShader: `attribute vec3 tang; attribute vec4 par; uniform float uPx; varying vec3 vW, vT, vN; varying vec4 vPar; varying float vCov;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.0);
        vec3 T=normalize(mat3(modelMatrix)*tang);
        vec3 V=cameraPosition-w.xyz; float dist=length(V);
        vec3 side=normalize(cross(T,V));
        float width=0.00016*(1.0-0.75*par.y*par.y);
        float minW=dist*uPx*0.75;                       // never thinner than a pixel: fade instead
        vCov=clamp(width/max(minW,1e-7),0.35,1.0);
        w.xyz+=side*par.x*max(width,minW)*0.5;
        vW=w.xyz; vT=T; vPar=par;
        vN=normalize(mat3(modelMatrix)*(position/vec3(0.0735*0.0735,0.0855*0.0855,0.0805*0.0805)));
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: GLSL_HASH + `uniform vec3 uLamp, uCentre; varying vec3 vW, vT, vN; varying vec4 vPar; varying float vCov;
      void main(){
        if(vCov<0.999&&hash12(gl_FragCoord.xy+vPar.w*313.0)>vCov+0.25) discard;
        vec3 T=normalize(vT); vec3 V=normalize(cameraPosition-vW);
        vec3 Lv=uLamp-vW; float d2=dot(Lv,Lv); vec3 L=normalize(Lv);
        vec3 N=normalize(vN);
        vec3 base=mix(vec3(0.028,0.012,0.005),vec3(0.135,0.062,0.024),vPar.z);
        float depth=clamp(vPar.w*0.8+vPar.y*0.25,0.0,1.0);          // inner strands sit in shadow
        float ao=0.30+0.70*depth;
        float TL=dot(T,L), TV=dot(T,V);
        float sinTL=sqrt(max(1.0-TL*TL,0.0));
        float shift=(vPar.z-0.5)*0.12;
        float TH=dot(T,normalize(L+V));
        float s1=pow(sqrt(max(1.0-(TH+0.06+shift)*(TH+0.06+shift),0.0)),160.0);
        float s2=pow(sqrt(max(1.0-(TH-0.12+shift)*(TH-0.12+shift),0.0)),40.0);
        vec3 lampC=vec3(1.0,0.56,0.23)*(1.35/(0.45+d2*0.55));
        float side=clamp(dot(N,L)*0.65+0.55,0.0,1.0);
        vec3 col=base*lampC*sinTL*side*1.5*ao;
        col+=lampC*(s1*0.16+s2*base*3.2)*side*ao;
        // light from beyond shines through the outer strands: the halo
        float rim=pow(1.0-abs(dot(N,V)),2.0);
        float through=pow(max(dot(-V,L),0.0),3.0);
        col+=lampC*vec3(0.55,0.26,0.09)*rim*(0.35+1.7*through)*sinTL*depth*0.9;
        // cool dusk light from the window behind the viewer
        vec3 Lw=normalize(vec3(0.15,0.35,1.0));
        float TLw=dot(T,Lw);
        float THw=dot(T,normalize(Lw+V));
        col+=base*vec3(0.16,0.22,0.42)*sqrt(max(1.0-TLw*TLw,0.0))*ao*1.1;
        col+=vec3(0.10,0.14,0.26)*pow(sqrt(max(1.0-THw*THw,0.0)),70.0)*0.18*ao;
        col+=base*0.05;
        gl_FragColor=vec4(col,1.0);
      }`,
    side: THREE.DoubleSide,
  });
  ROOM.hairMat = mat;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  headG.add(mesh);
}

// ---------------------------------------------------------- the child's hand ---
// Built in marble radii around the marble; scaled into the room.
const FINGERS = [
  // base, middle joint, end joint, tip ; radii
  [[2.15, -2.05, -1.2], [2.35, -1.80, -3.35], [2.38, -0.45, -4.20], [2.20, 0.80, -3.85], [1.02, 0.86, 0.74, 0.62]],
  [[0.55, -2.20, -1.4], [0.58, -1.95, -3.75], [0.60, -0.50, -4.70], [0.50, 0.95, -4.35], [1.08, 0.90, 0.77, 0.64]],
  [[-1.10, -2.18, -1.3], [-1.22, -1.88, -3.50], [-1.30, -0.48, -4.35], [-1.25, 0.78, -3.95], [1.02, 0.86, 0.74, 0.61]],
  [[-2.62, -2.10, -0.8], [-2.95, -1.80, -2.65], [-3.08, -0.70, -3.35], [-2.90, 0.35, -3.10], [0.90, 0.74, 0.63, 0.54]],
];
const THUMB = [[1.9, -3.0, 3.1], [3.65, -2.35, 1.25], [4.15, -1.15, -0.35], [3.75, 0.05, -1.55], [1.65, 1.22, 0.98, 0.76]];

function handSDF(x, y, z) {
  // palm: a soft cupped pad
  let d = sdEll(x - 0.15, y + 2.55, z - 0.9, 3.35, 1.35, 3.1);
  d = smin(d, sdSeg(x, y, z, -2.4, -2.45, -0.7, 2.0, -2.35, -1.0, 0.95, 1.05), 0.9);    // ridge under the fingers
  d = smin(d, sdSeg(x, y, z, 1.2, -2.9, 3.2, 3.1, -2.45, 1.0, 1.55, 1.15), 0.8);        // thumb ball
  d = smin(d, sdSeg(x, y, z, -1.8, -2.8, 3.0, -2.6, -2.5, 0.2, 1.25, 0.95), 0.8);       // heel of the little finger
  d = smin(d, sdSeg(x, y, z, 0.3, -3.0, 2.9, 2.02, -3.156, 6.8, 1.95, 1.9), 1.0);       // wrist, running on into the sleeve
  d = smin(d, sdSeg(x, y, z, -1.7, -1.95, 1.35, 1.7, -1.92, 1.15, 1.30, 1.36), 0.75);  // cushion in front of the marble
  const finger = (f, k) => {
    const r = f[4];
    let a = sdSeg(x, y, z, ...f[0], ...f[1], r[0], r[1]);
    a = smin(a, sdSeg(x, y, z, ...f[1], ...f[2], r[1], r[2]), 0.18);
    a = smin(a, sdSeg(x, y, z, ...f[2], ...f[3], r[2], r[3]), 0.14);
    d = smin(d, a, k);
  };
  for (const f of FINGERS) finger(f, 0.28);
  finger(THUMB, 0.55);
  // the hollow the marble rests in
  const nest = Math.sqrt(x * x + y * y + z * z) - 1.012;
  d = smax(d, -nest, 0.55);
  return d;
}

function buildHand(scene) {
  const g = sdfMesh(handSDF, [-4.6, -5.4, -6.9], [6.2, 1.6, 7.6], 0.095);
  const p = g.attributes.position, n = g.attributes.normal;
  const extra = new Float32Array(p.count * 4);        // pad coords (xyz) and thickness
  const creaseA = new Float32Array(p.count);
  const pads = [...FINGERS, THUMB].map(f => {
    const a = V3(...f[2]), b = V3(...f[3]);
    const toMarble = a.clone().add(b).multiplyScalar(-0.5).normalize();
    return b.clone().lerp(a, 0.35).addScaledVector(toMarble, f[4][3]);
  });
  const joints = [];
  for (const f of [...FINGERS, THUMB]) {
    for (let j = 0; j < 3; j++) {
      if (j === 0 && f === THUMB) continue;
      const at = V3(...f[j]), nxt = V3(...f[j + 1]);
      const dir = j === 0 ? nxt.clone().sub(at).normalize() : nxt.clone().sub(V3(...f[j - 1])).normalize();
      joints.push({ at: j === 0 ? at.clone().lerp(nxt, 0.16) : at, dir, r: f[4][j] * 1.35 });
    }
  }
  const v = V3(), nv = V3(), t = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    nv.fromBufferAttribute(n, i);
    let best = 1e9, pad = pads[0];
    for (const q of pads) { const dd = q.distanceToSquared(v); if (dd < best) { best = dd; pad = q; } }
    extra[i * 4] = v.x - pad.x; extra[i * 4 + 1] = v.y - pad.y; extra[i * 4 + 2] = v.z - pad.z;
    // thickness: how far until we leave the hand going inward
    let th = 4;
    for (let s = 0.25; s < 4; s += 0.25) if (handSDF(v.x - nv.x * s, v.y - nv.y * s, v.z - nv.z * s) > 0) { th = s; break; }
    extra[i * 4 + 3] = th;
    let cr = 0;
    for (const j of joints) {
      t.copy(v).sub(j.at);
      const along = t.dot(j.dir);
      const radial = Math.sqrt(Math.max(0, t.lengthSq() - along * along));
      if (radial > j.r) continue;
      const w = 0.045 * noise2(v.x * 3.1, v.z * 3.1 + v.y);
      cr = Math.max(cr, Math.exp(-Math.pow((along + w * 0.5) / 0.085, 2)), 0.55 * Math.exp(-Math.pow((along - 0.23 + w * 0.7) / 0.070, 2)));
    }
    creaseA[i] = cr;
  }
  g.setAttribute('pad', new THREE.BufferAttribute(extra, 4));
  g.setAttribute('crease', new THREE.BufferAttribute(creaseA, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uLamp: { value: LAMP }, uMarble: { value: P6 }, uR: { value: MR }, uCaustic: { value: V3(0.46, -0.50, 0.73).normalize() }, uDetail: { value: 1 } },
    vertexShader: `attribute vec4 pad; attribute float crease; varying vec3 vO, vN, vW; varying vec4 vPad; varying float vCrease;
      void main(){ vO=position; vN=normalize(mat3(modelMatrix)*normal); vPad=pad; vCrease=crease; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform vec3 uLamp, uMarble, uCaustic; uniform float uR, uDetail;
      varying vec3 vO, vN, vW; varying vec4 vPad; varying float vCrease;
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0)); }
      // the three great lines of a palm, seen from above (x,z in marble radii)
      float palmLines(vec2 p){
        p+=vec2(snoise(vec3(p*1.3,0.0)),snoise(vec3(p*1.3,7.0)))*0.10;
        float life=min(min(seg(p,vec2(2.55,-0.75),vec2(1.35,0.20)),seg(p,vec2(1.35,0.20),vec2(0.75,1.55))),seg(p,vec2(0.75,1.55),vec2(0.85,3.4)));
        float head=min(min(seg(p,vec2(2.6,-0.85),vec2(0.9,-0.45)),seg(p,vec2(0.9,-0.45),vec2(-0.8,0.15))),seg(p,vec2(-0.8,0.15),vec2(-2.4,1.2)));
        float heart=min(min(seg(p,vec2(-3.1,-0.1),vec2(-1.5,-0.75)),seg(p,vec2(-1.5,-0.75),vec2(0.2,-1.15))),seg(p,vec2(0.2,-1.15),vec2(1.35,-1.55)));
        float minor=min(min(seg(p,vec2(-1.2,2.8),vec2(0.1,0.2)),seg(p,vec2(1.9,3.0),vec2(1.2,1.0))),min(seg(p,vec2(-2.9,2.2),vec2(-0.9,1.9)),min(seg(p,vec2(-0.9,1.9),vec2(0.5,2.3)),seg(p,vec2(-1.9,3.1),vec2(0.2,2.9)))));
        return 0.72*max(max(exp(-life*life/0.0050), exp(-head*head/0.0040)), max(exp(-heart*heart/0.0042), 0.45*exp(-minor*minor/0.002)));
      }
      float height(vec3 p, float lines){
        vec3 v=voronoi3(p*5.2);
        float cells=smoothstep(0.0,0.16,v.y-v.x);                 // the fine crazing of skin
        vec3 v2=voronoi3(p*12.0);
        float pores=-0.5*exp(-v2.x*v2.x*38.0)*step(0.6,v2.z);
        float pr=length(vPad.xyz);
        float ridge=sin((length(vPad.xyz*vec3(1.0,1.25,0.85))+0.10*snoise(p*2.2))*84.0)*(1.0-smoothstep(0.28,0.72,pr))*0.55;
        float flow=sin((p.z*1.0+p.x*0.35+0.22*snoise(p*0.9))*40.0)*0.18;
        // ridges only up close: from across the room they would read as corrugation
        float near=smoothstep(0.012,0.004,length(fwidth(p)));
        return cells*0.0014+pores*0.0032+ridge*0.0019*near+flow*0.0007*step(1.2,pr)-lines*0.038-vCrease*0.012+0.009*snoise(p*2.4)+0.0035*snoise(p*7.0);
      }
      void main(){
        vec3 p=vO;
        vec3 n=normalize(vN);
        float onPalm=smoothstep(0.1,0.65,n.y)*smoothstep(-2.4,-1.4,p.z)*(1.0-smoothstep(2.6,3.4,p.z))*smoothstep(-3.4,-2.4,p.y);
        float lines=onPalm>0.001?palmLines(p.xz)*onPalm:0.0;
        float foot=length(fwidth(p));
        float k=smoothstep(0.075,0.018,foot);
        float h0=height(p,lines);
        if(k>0.0){
          // bump from screen-space derivatives of the height
          vec3 dpx=dFdx(p), dpy=dFdy(p);
          float hx=dFdx(h0), hy=dFdy(h0);
          vec3 r1=cross(dpy,n), r2=cross(n,dpx);
          float det=dot(dpx,r1);
          vec3 grad=sign(det)*(hx*r1+hy*r2);
          n=normalize(abs(det)*n-grad*1.0*k*uDetail);
        }
        vec3 V=normalize(cameraPosition-vW);
        vec3 Lv=uLamp-vW; float d2=dot(Lv,Lv); vec3 L=normalize(Lv);
        vec3 lampC=vec3(1.0,0.62,0.34)*(2.15/(0.5+d2*0.55));
        // colour: warm child's skin, pinker pads and creases
        float blotch=fbm3(p*1.1), fine=snoise(p*6.5);
        vec3 alb=vec3(0.61,0.375,0.255);
        alb=mix(alb,vec3(0.63,0.30,0.21),smoothstep(0.0,0.55,blotch)*0.42+(1.0-smoothstep(0.2,1.3,length(vPad.xyz)))*0.28);
        alb=mix(alb,vec3(0.67,0.46,0.32),smoothstep(0.05,0.5,-blotch)*0.5);
        alb*=1.0+fine*0.07+snoise(p*19.0)*0.05*k;
        alb=mix(alb,vec3(0.42,0.18,0.14),clamp(lines*0.50+vCrease*0.50,0.0,1.0));
        float thick=vPad.w;
        // key from above and behind: soft, with colour bleeding past the terminator
        vec3 K=-uCaustic;
        float ndk=dot(n,K), ndl=dot(n,L), ndl0=dot(normalize(vN),L);
        vec3 wrapK=clamp((vec3(ndk)+vec3(0.55,0.30,0.20))/(1.0+vec3(0.55,0.30,0.20)),0.0,1.0);
        vec3 wrapL=clamp((vec3(ndl)+vec3(0.50,0.22,0.14))/(1.0+vec3(0.50,0.22,0.14)),0.0,1.0);
        // soft shadow and occlusion from the marble itself
        vec3 toM=(uMarble-vW)/uR; float dm=length(toM); vec3 dirM=toM/max(dm,1e-3);
        float occ=1.0-clamp(max(dot(n,dirM),0.0)/(dm*dm)*0.85,0.0,0.8);
        float shadowK=1.0-smoothstep(0.75,0.98,dot(dirM,K))*0.55*(1.0-smoothstep(2.0,4.5,dm));
        float cav=1.0-0.35*clamp(lines+vCrease,0.0,1.0);
        vec3 col=alb*(lampC*wrapL*0.78+vec3(1.0,0.76,0.54)*wrapK*0.66*shadowK)*cav;
        col+=alb*vec3(0.11,0.11,0.16)*(0.55+0.45*n.y)*cav;
        col+=alb*vec3(0.10,0.11,0.19)*max(dot(n,normalize(vec3(0.15,0.35,1.0))),0.0)*0.9;
        // light passing through thin flesh
        float back=pow(max(dot(-V,L)*0.5+0.5,0.0),3.0);
        col+=vec3(0.50,0.15,0.07)*lampC*exp(-thick*1.35)*(0.09+back*0.55)*(1.0-0.5*max(ndl0,0.0));
        // soft skin sheen, broken up by the texture
        vec3 H=normalize(L+V), HK=normalize(K+V);
        float fres=0.03+0.97*pow(1.0-max(dot(n,V),0.0),5.0);
        col+=lampC*(pow(max(dot(n,H),0.0),22.0)*0.055+pow(max(dot(n,H),0.0),110.0)*0.10)*(0.5+fres*4.0)*max(ndl+0.3,0.0)*cav;
        col+=vec3(1.0,0.74,0.50)*pow(max(dot(n,HK),0.0),34.0)*0.045*cav*shadowK;
        // peach fuzz catching the rim
        col+=lampC*vec3(0.9,0.55,0.35)*pow(1.0-abs(dot(normalize(vN),V)),4.0)*(0.10+0.35*back);
        col*=occ;
        vec2 under=(vW.xz-uMarble.xz)/uR-vec2(0.15,0.15);
        col*=1.0-0.48*exp(-dot(under,under)/1.5)*(1.0-smoothstep(-0.4,0.3,(vW.y-uMarble.y)/uR));
        // the marble is a lens: it throws a bright, coloured caustic on the palm
        vec3 q=(vW-uMarble)/uR;
        float s=dot(q,uCaustic);
        if(s>0.6){
          vec3 perp=q-uCaustic*s;
          float r=length(perp+vec3(snoise(q*3.0),snoise(q*3.0+5.0),snoise(q*3.0+9.0))*0.028);
          // the ball's shadow, with the light it gathered squeezed into a bright point inside it
          col*=1.0-0.46*(1.0-smoothstep(0.42,1.02,r))*smoothstep(0.70,1.05,s)*(1.0-smoothstep(2.3,3.3,s));
          float along=exp(-pow((s-1.38)/0.72,2.0));
          float ang=atan(perp.z,perp.x);
          float crescent=0.12+0.88*pow(0.5+0.5*cos(ang-1.25),3.0);
          vec3 spot;
          for(int i=0;i<3;i++){ float w=0.105+0.022*float(i)+abs(s-1.40)*0.13;
            spot[i]=exp(-r*r/(w*w*0.80))*2.0+exp(-r*r/(w*w*5.5))*0.36+exp(-pow((r-0.27-0.030*float(i))/0.085,2.0))*0.15*crescent; }
          vec3 tint=mix(vec3(1.0,0.70,0.30),vec3(1.0,0.94,0.74),1.0-smoothstep(0.05,0.30,r));
          col+=alb*spot*tint*along*vec3(5.8,4.0,2.2)*(0.82+0.18*snoise(q*9.0))*smoothstep(-0.25,0.35,dot(n,-uCaustic));
        }
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.copy(P6);
  mesh.scale.setScalar(MR);
  mesh.rotation.set(HAND_PITCH, HAND_YAW, 0, 'YXZ');
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  scene.add(mesh);
  ROOM.hand = mesh;
}

// ------------------------------------------------------------ rain on glass ----
function buildRainGlass() {
  ROOM.copyRT = makeRT(RW, RH);
  ROOM.copyMat = fsMaterial(`uniform sampler2D tex; uniform vec2 uTexel; varying vec2 vUv;
    void main(){ gl_FragColor=(texture2D(tex,vUv+uTexel*vec2(0.5,0.5))+texture2D(tex,vUv+uTexel*vec2(-0.5,0.5))+texture2D(tex,vUv+uTexel*vec2(0.5,-0.5))+texture2D(tex,vUv-uTexel*0.5))*0.25; }`,
    { tex: { value: null }, uTexel: { value: new THREE.Vector2(0, 0) } });
  const mat = new THREE.ShaderMaterial({
    uniforms: { tBehind: { value: ROOM.copyRT.texture }, uRes: { value: new THREE.Vector2(RW, RH) }, uTime: { value: 0 }, uFade: { value: 1 }, uFar: { value: 0 }, uSunDir: { value: SUN_DIR } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + /* glsl */`
      uniform sampler2D tBehind; uniform vec2 uRes; uniform float uTime, uFade, uFar; varying vec3 vW;
      // one layer of beads; returns surface slope (xy) and coverage (z)
      vec3 beads(vec2 p, float cell, float seed, float amount){
        vec2 g=p/cell; vec2 id=floor(g);
        vec3 best=vec3(0.0);
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
          vec2 c=id+vec2(float(i),float(j));
          float h=hash12(c+seed);
          if(h>amount) continue;
          vec2 o=c+0.2+0.6*hash22(c+seed*3.1);
          float r=0.16+0.26*hash12(c+seed*7.7);
          vec2 d=(g-o)/r; d.y*=0.86; d.y+=0.12*d.x*d.x*sign(d.y);
          float l=length(d)+0.07*snoise(vec3(d*2.0,h*40.0));
          if(l<1.0){ float z=sqrt(max(1.0-l*l,0.04)); best=vec3(d/ (z+0.35), smoothstep(1.0,0.86,l)); }
        }
        return best;
      }
      void main(){
        vec2 p=vW.xy;
        vec2 uv=gl_FragCoord.xy/uRes;
        float px=max(fwidth(p.x),fwidth(p.y));
        vec3 a=beads(p,0.034,1.0,0.27), b=beads(p,0.0125,19.0,0.25), c=beads(p,0.0052,57.0,0.17); c.z*=0.55;
        vec3 d=a.z>0.0?a:(b.z>0.0?b:c*smoothstep(0.0030,0.0010,px));
        // a few runs sliding down, one slide per half cycle
        float col_=floor(p.x/0.085);
        float h=hash11(col_+3.3);
        float trail=0.0;
        if(h>0.45){
          float x=(col_+0.5)*0.085+0.018*sin(p.y*23.0+h*40.0)+0.006*sin(p.y*71.0);
          float yy=0.75-fract(uTime/15.0+h*7.0)*1.9;
          vec2 q=(vec2(p.x-x,(p.y-yy)*0.72))/0.0085;
          float l=length(q);
          if(l<1.0){ float z=sqrt(max(1.0-l*l,0.04)); d=vec3(q/(z+0.35), smoothstep(1.0,0.85,l)); }
          trail=smoothstep(0.0055,0.001,abs(p.x-x))*smoothstep(yy,yy+0.04,p.y)*(1.0-smoothstep(yy+0.2,yy+0.55,p.y));
        }
        float mist=smoothstep(-0.35,0.55,snoise(vec3(p*3.5,1.0))+0.5*snoise(vec3(p*11.0,4.0)))*0.5+smoothstep(0.35,0.70,max(abs(p.x)/0.7,abs(p.y)/0.75))*0.5;
        mist*=1.0-trail;
        vec2 off=-d.xy*d.z*0.075;
        vec3 sharp=texture2D(tBehind,clamp(uv+off,0.001,0.999)).rgb;
        vec3 soft=vec3(0.0);
        for(int i=0;i<8;i++){ float an=float(i)*2.399, rr=sqrt((float(i)+0.5)/8.0)*0.011; soft+=texture2D(tBehind,uv+vec2(cos(an),sin(an)*1.78)*rr).rgb; }
        soft/=8.0;
        vec3 base=texture2D(tBehind,uv).rgb;
        vec3 glass=mix(base,soft*0.96+vec3(0.012,0.016,0.028),mist*0.62);
        vec3 V=normalize(cameraPosition-vW);
        vec3 R=reflect(-V,vec3(0.0,0.0,sign(V.z)));
        vec3 sky=duskSky(normalize(vec3(R.x,abs(R.y)+0.05,R.z)));
        glass+=sky*0.045;
        // inside each bead: the room upside down, a dark rim and a glint
        float rimK=smoothstep(0.40,1.20,length(d.xy));
        vec3 drop=sharp*(1.08-0.55*rimK*smoothstep(-0.6,0.6,d.y));
        vec2 gl=d.xy-vec2(-0.30,0.40);
        drop+=(vec3(1.0,0.66,0.34)*1.6)*exp(-dot(gl,gl)*70.0);
        drop+=(sharp*0.55+sky*0.025)*smoothstep(0.35,1.0,-d.y)*rimK;
        vec3 col=mix(glass,drop,d.z);
        // from across the street the room is the warmest light in the block
        col=col*(1.0+1.5*uFar)+vec3(1.0,0.52,0.18)*0.16*uFar;
        gl_FragColor=vec4(col,uFade);
      }`,
    transparent: true, depthWrite: false,
  });
  const g = new THREE.PlaneGeometry(1.40, 1.50);
  const m = new THREE.Mesh(g, mat);
  m.position.set(0, 0, -0.135);
  m.frustumCulled = false;
  ROOM.glass = m;
  ROOM.glassMat = mat;
  ROOM.glassScene = new THREE.Scene();
  ROOM.glassScene.add(m);
}

// ------------------------------------------------------------------- lights ----
function buildLights(scene) {
  const spot = new THREE.SpotLight(LAMP_COL, 5.2, 0, 1.25, 0.55, 2);
  spot.position.set(LAMP.x, LAMP.y + 0.04, LAMP.z);
  spot.target.position.set(LAMP.x + 0.35, -1.45, LAMP.z + 0.9);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.006; spot.shadow.radius = 5;
  spot.shadow.camera.near = 0.08; spot.shadow.camera.far = 6;
  scene.add(spot, spot.target);
  const up = new THREE.SpotLight(LAMP_COL, 2.2, 0, 1.1, 0.8, 2);
  up.position.copy(LAMP);
  up.target.position.set(LAMP.x + 0.15, 1.2, LAMP.z + 0.35);
  scene.add(up, up.target);
  const glow = new THREE.PointLight(LAMP_COL, 1.35, 0, 2);
  glow.position.set(LAMP.x + 0.02, LAMP.y + 0.02, LAMP.z + 0.16);
  scene.add(glow);
  const bounce = new THREE.PointLight(new THREE.Color(1.0, 0.62, 0.38), 0.55, 0, 2);
  bounce.position.set(0.5, 0.35, -2.3);
  scene.add(bounce);
  const dusk = new THREE.DirectionalLight(new THREE.Color(0.30, 0.42, 0.85), 0.55);
  dusk.position.set(0.2, 0.55, 1.5); dusk.target.position.set(0, -0.4, -2.5);
  scene.add(dusk, dusk.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.28, 0.34, 0.55), new THREE.Color(0.22, 0.11, 0.05), 0.55));
  ROOM.spot = spot;
}

function buildRoom() {
  const scene = new THREE.Scene();
  ROOM.scene = scene;
  const T = buildRoomTextures();
  ROOM.T = T;
  buildShell(scene, T);
  curtain(scene, T, -0.60, 0.80, -1.05, -0.40, 0.30, lin3(0.20, 0.055, 0.045), 3, 1.0);
  curtain(scene, T, 0.62, 0.80, -1.05, -0.40, 0.28, lin3(0.20, 0.055, 0.045), 3, 4.0);
  curtain(scene, T, WINB.x0 - 0.07, 0.40, -0.72, RM.z0 + 0.06, 0.15, lin3(0.45, 0.27, 0.07), 2.5, 2.0);
  curtain(scene, T, WINB.x1 + 0.09, 0.40, -0.72, RM.z0 + 0.06, 0.19, lin3(0.45, 0.27, 0.07), 2.5, 5.0);
  buildBed(scene, T);
  buildLamp(scene, T);
  const shelf = buildShelf(scene, T);
  buildToys(scene, T, shelf);
  buildGlobe(scene, T, shelf);
  buildMobile(scene);
  buildStars(scene);
  buildDrawings(scene, T);
  buildChild(scene, T);
  buildHand(scene);
  buildRainGlass();
  buildLights(scene);
}

// the room as the marble sees it: baked once for reflections and refraction
function bakeRoomEnv() {
  const cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.075, 30, cubeRT);
  cam.position.copy(P6);
  // stand-in for the city beyond the far window, only for this capture
  const R = mulberry32(5150);
  const night = new THREE.Group();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(WINB.x1 - WINB.x0, WINB.y1 - WINB.y0), new THREE.MeshBasicMaterial({ color: lin3(0.10, 0.09, 0.18) }));
  quad.position.set((WINB.x0 + WINB.x1) / 2, (WINB.y0 + WINB.y1) / 2, RM.z0 - 0.14);
  night.add(quad);
  for (let i = 0; i < 90; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.006 + R() * 0.008, 8), new THREE.MeshBasicMaterial({ color: R() < 0.7 ? lin3(2.6, 1.4, 0.45) : lin3(1.4, 1.7, 2.4) }));
    m.position.set(lerp(WINB.x0, WINB.x1, R()), WINB.y0 + 0.5 * R() * R() * (WINB.y1 - WINB.y0), RM.z0 - 0.12);
    night.add(m);
  }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.5), new THREE.MeshBasicMaterial({ color: lin3(0.09, 0.13, 0.30), side: THREE.DoubleSide }));
  front.position.set(0, 0, -0.05);
  night.add(front);
  ROOM.scene.add(night);
  ROOM.hand.visible = false;
  renderer.shadowMap.needsUpdate = true;
  cam.update(renderer, ROOM.scene);
  ROOM.hand.visible = true;
  ROOM.scene.remove(night);
  renderer.setRenderTarget(null);
  ROOM.env = cubeRT.texture;
}

function drawRoom(target, camera, t, anim) {
  const breath = Math.sin(TAU * anim / 3.75);
  ROOM.breathe.position.y = 0.0016 * breath;
  ROOM.head.rotation.x = -0.12 + 0.012 * Math.sin(TAU * anim / 7.5 + 1.0);
  ROOM.hand.position.copy(P6);
  ROOM.mobile.rotation.y = TAU * anim / 30 + 0.6;
  ROOM.hairMat.uniforms.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / RH;
  renderer.shadowMap.needsUpdate = true;
  renderer.setRenderTarget(target);
  renderer.render(ROOM.scene, camera);
  // the rain-beaded pane in front of everything, while we are still outside it
  if (camera.position.z > -0.135) {
    const fade = smooth(-0.11, 0.22, camera.position.z);
    if (fade > 0.002) {
      ROOM.copyMat.uniforms.tex.value = target.texture;
      fsPass(ROOM.copyMat, ROOM.copyRT);
      ROOM.glassMat.uniforms.uTime.value = anim;
      ROOM.glassMat.uniforms.uFade.value = fade;
      ROOM.glassMat.uniforms.uFar.value = smooth(1.2, 16, camera.position.length());
      renderer.setRenderTarget(target);
      renderer.render(ROOM.glassScene, camera);
    }
  }
}

W.room = { build: () => buildRoom(), bake: () => bakeRoomEnv(), draw: drawRoom };
