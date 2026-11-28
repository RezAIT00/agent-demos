// WP-E procedural hull textures: panel-line albedo / tangent normal / roughness-metalness / emissive mask, all drawn on canvas. Tileable.
import * as THREE from 'three';
import { Rng } from '../core/rng.js';

let CACHE = null;
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;

function blurWrap(a, N, r) {
  const tmp = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let y = 0; y < N; y++) {
    const row = y * N; let acc = 0;
    for (let i = -r; i <= r; i++) acc += a[row + ((i + N) % N)];
    for (let x = 0; x < N; x++) { tmp[row + x] = acc * k; acc += a[row + ((x + r + 1) % N)] - a[row + ((x - r + N) % N)]; }
  }
  for (let x = 0; x < N; x++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += tmp[((i + N) % N) * N + x];
    for (let y = 0; y < N; y++) { a[y * N + x] = acc * k; acc += tmp[((y + r + 1) % N) * N + x] - tmp[((y - r + N) % N) * N + x]; }
  }
}

function heightToNormal(h, N, k) {
  const out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    const ym = ((y - 1 + N) % N) * N, yp = ((y + 1) % N) * N, y0 = y * N;
    for (let x = 0; x < N; x++) {
      const xm = (x - 1 + N) % N, xp = (x + 1) % N;
      const nx = -(h[y0 + xp] - h[y0 + xm]) * k, ny = -(h[yp + x] - h[ym + x]) * k;
      const il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const o = (y0 + x) * 4;
      out[o] = (nx * il * 0.5 + 0.5) * 255; out[o + 1] = (ny * il * 0.5 + 0.5) * 255; out[o + 2] = (il * 0.5 + 0.5) * 255; out[o + 3] = 255;
    }
  }
  return out;
}

function hexPath(g, cx, cy, r) {
  g.beginPath();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.closePath();
}

let DEFAULT_N = 2048;
/** Choose the hull texture resolution (call before the first ship is built). 2048 = hero quality, 1024 = low memory. */
export function setHullTextureSize(n) { DEFAULT_N = n; }
export function getHullTextures(N = DEFAULT_N) {
  if (CACHE && CACHE.N === N) return CACHE;
  CACHE = bake(N);
  return CACHE;
}

function bake(N) {
  const rng = new Rng(0x5eed1e);
  const S = N / 2048;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const cH = mk(), cA = mk(), cR = mk(), cE = mk();
  const H = cH.getContext('2d'), A = cA.getContext('2d'), R = cR.getContext('2d'), E = cE.getContext('2d');
  H.fillStyle = '#808080'; H.fillRect(0, 0, N, N);
  A.fillStyle = '#d6dae0'; A.fillRect(0, 0, N, N);
  R.fillStyle = rgb(255, 0.36 * 255, 0.04 * 255); R.fillRect(0, 0, N, N);
  E.fillStyle = '#000'; E.fillRect(0, 0, N, N);

  // ---- panel layout (recursive guillotine split, tile edges are seams) -----------------------------------------------
  const panels = [];
  const wr = new Rng(0x77aa31);
  const minS = 170 * S;
  const split = (x, y, w, h, d) => {
    const cx = w > minS * 2, cy = h > minS * 2;
    if ((!cx && !cy) || d >= 5 || (d >= 1 && rng.next() < 0.14 + d * 0.15)) { panels.push({ x, y, w, h }); return; }
    const vertical = cx && (!cy || (w / h) * (0.75 + rng.next() * 0.5) > 1);
    if (vertical) { const k = Math.round((rng.range(0.32, 0.68) * w) / 16) * 16; split(x, y, k, h, d + 1); split(x + k, y, w - k, h, d + 1); }
    else { const k = Math.round((rng.range(0.32, 0.68) * h) / 16) * 16; split(x, y, w, k, d + 1); split(x, y + k, w, h - k, d + 1); }
  };
  const cols = [0, 0.27, 0.5, 0.78, 1].map((v) => Math.round((v * N) / 16) * 16), rows = [0, 0.22, 0.5, 0.74, 1].map((v) => Math.round((v * N) / 16) * 16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) split(cols[i], rows[j], cols[i + 1] - cols[i], rows[j + 1] - rows[j], 0);

  const WHITE = [[238, 241, 245], [233, 237, 243], [228, 233, 240], [241, 243, 246]];
  const GRAPH = [[120, 126, 136], [132, 138, 148], [108, 113, 122]];
  const TITAN = [[160, 166, 174], [172, 178, 186], [146, 152, 160]];
  const jit = (c, a) => { const j = 1 + rng.range(-a, a); return [c[0] * j, c[1] * j, c[2] * j]; };

  for (const p of panels) {
    const rr = rng.next();
    const kind = rr < 0.89 ? 'white' : rr < 0.915 ? 'graph' : rr < 0.94 ? 'titan' : rr < 0.97 ? 'accent' : rr < 0.982 ? 'vent' : rr < 0.99 ? 'hex' : 'hatch';
    const { x, y, w, h } = p;
    let col, rough, metal;
    if (kind === 'white' || kind === 'hatch' || kind === 'hex') { col = jit(rng.pick(WHITE), 0.04); { const hj = wr.range(-0.04, 0.04); col = [col[0] * (1 + hj), col[1] * (1 + hj * 0.25), col[2] * (1 - hj)]; } rough = 0.30 + rng.next() * 0.1; metal = 0.0 + rng.next() * 0.1; }
    else if (kind === 'graph' || kind === 'vent') { col = jit(rng.pick(GRAPH), 0.12); rough = 0.46 + rng.next() * 0.14; metal = 0.2 + rng.next() * 0.2; }
    else if (kind === 'titan') { col = jit(rng.pick(TITAN), 0.08); rough = 0.3 + rng.next() * 0.1; metal = 0.7; }
    else { col = jit(rng.pick(GRAPH), 0.1); rough = 0.38; metal = 0.4; }
    A.fillStyle = rgb(col[0], col[1], col[2]); A.fillRect(x, y, w, h);
    R.fillStyle = rgb(255, rough * 255, metal * 255); R.fillRect(x, y, w, h);
    const lvl = 128 + rng.range(-7, 7);
    H.fillStyle = rgb(lvl, lvl, lvl); H.fillRect(x, y, w, h);
    // pillow shading inside panel (slightly domed)
    const gr = H.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
    gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)');
    H.fillStyle = gr; H.fillRect(x, y, w, h);
    // inner raised frame
    const ins = 9 * S;
    H.strokeStyle = rgb(lvl + 20, lvl + 20, lvl + 20); H.lineWidth = 3 * S; H.strokeRect(x + ins, y + ins, w - ins * 2, h - ins * 2);
    // rivets
    if (rng.next() < 0.6 && w > 120 * S && h > 120 * S) {
      const step = (38 + rng.range(0, 30)) * S, rv = 2.6 * S, ri = 20 * S;
      for (let px = x + ri; px < x + w - ri + 1; px += step) { for (const py of [y + ri, y + h - ri]) { H.fillStyle = rgb(210, 210, 210); H.beginPath(); H.arc(px, py, rv, 0, 7); H.fill(); A.fillStyle = 'rgba(0,0,0,0.35)'; A.beginPath(); A.arc(px, py, rv + 1.2 * S, 0, 7); A.fill(); } }
      for (let py = y + ri + step; py < y + h - ri - step * 0.5; py += step) { for (const px of [x + ri, x + w - ri]) { H.fillStyle = rgb(210, 210, 210); H.beginPath(); H.arc(px, py, rv, 0, 7); H.fill(); A.fillStyle = 'rgba(0,0,0,0.35)'; A.beginPath(); A.arc(px, py, rv + 1.2 * S, 0, 7); A.fill(); } }
    }
    if (kind === 'vent') {
      const n = Math.max(3, Math.floor(h / (22 * S))), st = (h - 40 * S) / n;
      for (let k = 0; k < n; k++) {
        const yy = y + 20 * S + k * st;
        H.fillStyle = rgb(36, 36, 36); H.fillRect(x + 22 * S, yy, w - 44 * S, st * 0.5);
        A.fillStyle = rgb(8, 9, 11); A.fillRect(x + 22 * S, yy, w - 44 * S, st * 0.5);
        R.fillStyle = rgb(255, 160, 255); R.fillRect(x + 22 * S, yy, w - 44 * S, st * 0.5);
        if (rng.next() < 0.5) { E.fillStyle = 'rgba(255,255,255,0.28)'; E.fillRect(x + 26 * S, yy + st * 0.18, w - 52 * S, st * 0.14); }
      }
    } else if (kind === 'hex') {
      const hr = 26 * S;
      H.strokeStyle = rgb(70, 70, 70); H.lineWidth = 2.4 * S; A.strokeStyle = 'rgba(40,50,70,0.55)'; A.lineWidth = 2.4 * S;
      H.save(); H.beginPath(); H.rect(x + ins * 1.5, y + ins * 1.5, w - ins * 3, h - ins * 3); H.clip();
      A.save(); A.beginPath(); A.rect(x + ins * 1.5, y + ins * 1.5, w - ins * 3, h - ins * 3); A.clip();
      for (let row = 0; row * hr * 1.5 < h + hr; row++) for (let cc = 0; cc * hr * 1.732 < w + hr; cc++) {
        const cx = x + cc * hr * 1.732 + (row % 2 ? hr * 0.866 : 0), cy = y + row * hr * 1.5;
        hexPath(H, cx, cy, hr * 0.96); H.stroke(); hexPath(A, cx, cy, hr * 0.96); A.stroke();
      }
      H.restore(); A.restore();
    } else if (kind === 'accent') {
      // glowing seam inset
      const gi = 24 * S;
      const cut = rng.next() < 0.5;
      const path = new Path2D();
      if (cut) { path.moveTo(x + gi, y + h - gi); path.lineTo(x + gi, y + gi); path.lineTo(x + w - gi, y + gi); } else path.rect(x + gi, y + gi, w - gi * 2, h - gi * 2);
      H.strokeStyle = rgb(60, 60, 60); H.lineWidth = 9 * S; H.lineJoin = 'round'; H.stroke(path);
      A.strokeStyle = 'rgba(0,0,0,0.5)'; A.lineWidth = 9 * S; A.lineJoin = 'round'; A.stroke(path);
      E.strokeStyle = 'rgba(255,255,255,0.95)'; E.lineWidth = 5.5 * S; E.lineJoin = 'round'; E.stroke(path);
      // status LEDs
      for (let k = 0; k < 3; k++) { E.fillStyle = 'rgba(255,255,255,0.9)'; E.beginPath(); E.arc(x + w - 44 * S - k * 20 * S, y + h - 40 * S, 4 * S, 0, 7); E.fill(); }
    } else if (kind === 'hatch') {
      const hx = x + w * 0.18, hy = y + h * 0.2, hw = w * 0.64, hh = h * 0.6;
      H.strokeStyle = rgb(30, 30, 30); H.lineWidth = 4 * S; H.strokeRect(hx, hy, hw, hh);
      H.fillStyle = rgb(150, 150, 150); H.fillRect(hx + hw * 0.4, hy + hh * 0.42, hw * 0.2, hh * 0.16);
      A.strokeStyle = 'rgba(0,0,0,0.5)'; A.lineWidth = 5 * S; A.strokeRect(hx, hy, hw, hh);
      A.fillStyle = 'rgba(20,24,30,0.85)'; A.fillRect(hx + hw * 0.4, hy + hh * 0.42, hw * 0.2, hh * 0.16);
      // hazard corner
      A.save(); A.beginPath(); A.rect(hx, hy + hh + 6 * S, hw, 12 * S); A.clip();
      for (let k = -4; k < 40; k++) { A.fillStyle = k % 2 ? 'rgba(255,150,30,0.9)' : 'rgba(20,20,22,0.9)'; A.save(); A.translate(hx + k * 16 * S, hy + hh + 6 * S); A.transform(1, 0, -0.6, 1, 0, 0); A.fillRect(0, 0, 16 * S, 12 * S); A.restore(); }
      A.restore();
    }
    // stencil labels
    if (kind !== 'vent' && rng.next() < 0.45 && w > 140 * S) {
      const rows = rng.int(1, 3);
      let gx = x + 30 * S, gy = y + h - 44 * S - rows * 14 * S;
      for (let rI = 0; rI < rows; rI++) {
        let cx = gx;
        const n = rng.int(3, 9);
        for (let k = 0; k < n && cx < x + w - 40 * S; k++) { const gw = rng.range(5, 18) * S; A.fillStyle = 'rgba(18,22,28,0.78)'; A.fillRect(cx, gy + rI * 14 * S, gw, 9 * S); cx += gw + 4 * S; }
      }
    }
    // chevron/stripe accents
    if (kind === 'white' && rng.next() < 0.05) {
      const sx = x + w * rng.range(0.1, 0.5), sw = w * rng.range(0.05, 0.14);
      A.fillStyle = rng.next() < 0.8 ? 'rgba(52,58,68,0.9)' : 'rgba(60,200,255,0.85)';
      A.fillRect(sx, y + 10 * S, sw, h - 20 * S);
      if (A.fillStyle.startsWith('rgba(60')) { E.fillStyle = 'rgba(255,255,255,0.08)'; E.fillRect(sx, y + 10 * S, sw, h - 20 * S); }
    }
    // groove outline (panel gap)
    H.strokeStyle = rgb(18, 18, 18); H.lineWidth = 6 * S; H.strokeRect(x, y, w, h);
    A.strokeStyle = 'rgba(0,0,0,0.62)'; A.lineWidth = 7 * S; A.strokeRect(x, y, w, h);
    R.strokeStyle = rgb(255, 190, 120); R.lineWidth = 6 * S; R.strokeRect(x, y, w, h);
    // bare-metal edge wear on the inner frame + paint chips along the borders
    if (kind !== 'vent') {
      if (wr.next() < 0.55) {
        const ew = 9 * S;
        A.strokeStyle = 'rgba(205,210,220,0.42)'; A.lineWidth = 2.4 * S; A.strokeRect(x + ew, y + ew, w - ew * 2, h - ew * 2);
        R.strokeStyle = rgb(255, 72, 255); R.lineWidth = 3 * S; R.strokeRect(x + ew, y + ew, w - ew * 2, h - ew * 2);
      }
      const nChips = wr.int(0, 3);
      for (let cI = 0; cI < nChips; cI++) {
        const cw = wr.range(8, 34) * S, chh = wr.range(4, 12) * S, side = wr.int(0, 3);
        const horizontal = side < 2;
        const cx = horizontal ? x + wr.range(10, Math.max(12, w - 40)) : (side === 2 ? x + 4 * S : x + w - 4 * S - chh);
        const cy = horizontal ? (side === 0 ? y + 4 * S : y + h - 4 * S - chh) : y + wr.range(10, Math.max(12, h - 40));
        const rw = horizontal ? cw : chh, rh = horizontal ? chh : cw;
        A.fillStyle = 'rgba(190,196,206,0.75)'; A.fillRect(cx, cy, rw, rh);
        R.fillStyle = rgb(255, 85, 250); R.fillRect(cx, cy, rw, rh);
        H.fillStyle = rgb(110, 110, 110); H.fillRect(cx, cy, rw, rh);
      }
    }
  }

  // ---- greebled tech patches over some panels: pipes, circuit traces, plate steps ----------------------------------------
  for (let k = 0; k < 60; k++) {
    const p = rng.pick(panels);
    if (p.w < 220 * S || p.h < 220 * S) continue;
    const typ = rng.int(0, 2);
    const x = p.x + rng.range(40, p.w - 160) * 1, y = p.y + rng.range(40, p.h - 140);
    if (typ === 0) { // pipe bundle
      const n = rng.int(2, 4), len = rng.range(120, 360) * S, horiz = rng.next() < 0.7;
      for (let i = 0; i < n; i++) {
        const o = i * 18 * S;
        const gx0 = horiz ? x : x + o, gy0 = horiz ? y + o : y, gx1 = horiz ? x + len : x + o, gy1 = horiz ? y + o : y + len;
        const grad = horiz ? H.createLinearGradient(0, gy0 - 8 * S, 0, gy0 + 8 * S) : H.createLinearGradient(gx0 - 8 * S, 0, gx0 + 8 * S, 0);
        grad.addColorStop(0, 'rgb(90,90,90)'); grad.addColorStop(0.5, 'rgb(215,215,215)'); grad.addColorStop(1, 'rgb(90,90,90)');
        H.strokeStyle = grad; H.lineWidth = 15 * S; H.lineCap = 'round'; H.beginPath(); H.moveTo(gx0, gy0); H.lineTo(gx1, gy1); H.stroke();
        A.strokeStyle = 'rgb(48,52,60)'; A.lineWidth = 15 * S; A.beginPath(); A.moveTo(gx0, gy0); A.lineTo(gx1, gy1); A.stroke();
        R.strokeStyle = rgb(255, 80, 255); R.lineWidth = 15 * S; R.beginPath(); R.moveTo(gx0, gy0); R.lineTo(gx1, gy1); R.stroke();
      }
    } else if (typ === 1) { // circuit traces
      E.strokeStyle = 'rgba(255,255,255,0.55)'; E.lineWidth = 2.5 * S; H.strokeStyle = rgb(60, 60, 60); H.lineWidth = 4 * S; E.lineCap = 'butt';
      let cx = x, cy = y;
      E.beginPath(); E.moveTo(cx, cy); H.beginPath(); H.moveTo(cx, cy);
      for (let i = 0; i < 7; i++) { if (i % 2) cy += rng.range(-40, 40) * S; else cx += rng.range(20, 70) * S; E.lineTo(cx, cy); H.lineTo(cx, cy); }
      E.stroke(); H.stroke();
      E.fillStyle = 'rgba(255,255,255,0.9)'; E.beginPath(); E.arc(cx, cy, 5 * S, 0, 7); E.fill();
    } else { // stepped plate
      const pw = rng.range(100, 240) * S, ph = rng.range(60, 140) * S;
      H.fillStyle = rgb(150, 150, 150); H.fillRect(x, y, pw, ph); H.strokeStyle = rgb(25, 25, 25); H.lineWidth = 4 * S; H.strokeRect(x, y, pw, ph);
      A.fillStyle = 'rgba(70,76,86,0.35)'; A.fillRect(x, y, pw, ph); A.strokeStyle = 'rgba(0,0,0,0.5)'; A.lineWidth = 4 * S; A.strokeRect(x, y, pw, ph);
      for (let i = 1; i < 4; i++) { H.fillStyle = rgb(95, 95, 95); H.fillRect(x + 10 * S, y + i * ph / 4 - 2 * S, pw - 20 * S, 4 * S); }
    }
  }

  // ---- wear: scratches along flow (u), grime streaks, grunge noise -----------------------------------------------------
  for (let i = 0; i < 380; i++) {
    const x = rng.range(0, N), y = rng.range(0, N), len = rng.range(30, 320) * S, a = rng.range(-0.1, 0.1) + (rng.next() < 0.15 ? 1.57 : 0);
    A.strokeStyle = rng.next() < 0.7 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.18)'; A.lineWidth = rng.range(0.6, 1.6) * S;
    A.beginPath(); A.moveTo(x, y); A.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); A.stroke();
    H.strokeStyle = 'rgba(0,0,0,0.12)'; H.lineWidth = 1 * S; H.beginPath(); H.moveTo(x, y); H.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); H.stroke();
  }
  for (let i = 0; i < 140; i++) { // soot / coolant streaks
    const x = rng.range(0, N), y = rng.range(0, N), len = rng.range(120, 520) * S, w = rng.range(6, 26) * S;
    const g = A.createLinearGradient(x, 0, x + len, 0); g.addColorStop(0, 'rgba(10,12,16,0)'); g.addColorStop(0.3, 'rgba(10,12,16,0.12)'); g.addColorStop(1, 'rgba(10,12,16,0)');
    A.fillStyle = g; A.fillRect(x, y, len, w);
  }
  // brushed micro grain in height
  for (let i = 0; i < 9000; i++) { const x = rng.range(0, N), y = rng.range(0, N), l = rng.range(6, 40) * S; H.strokeStyle = rng.next() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; H.lineWidth = 1; H.beginPath(); H.moveTo(x, y); H.lineTo(x + l, y); H.stroke(); }
  // low-frequency grunge (tileable value noise) multiplied onto albedo and roughness
  const gn = document.createElement('canvas'); gn.width = gn.height = 128;
  const gg = gn.getContext('2d'), gd = gg.createImageData(128, 128);
  const lat = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rng.next(); return a; };
  const l1 = lat(8), l2 = lat(16), l3 = lat(32);
  const vn = (l, n, x, y) => { const fx = x * n, fy = y * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0; const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); const a = l[(y0 % n) * n + (x0 % n)], b = l[(y0 % n) * n + ((x0 + 1) % n)], c = l[(((y0 + 1) % n)) * n + (x0 % n)], d = l[((y0 + 1) % n) * n + ((x0 + 1) % n)]; return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = x / 128, v = y / 128; const t = vn(l1, 8, u, v) * 0.5 + vn(l2, 16, u, v) * 0.3 + vn(l3, 32, u, v) * 0.2; const o = (y * 128 + x) * 4; const c = 165 + t * 90; gd.data[o] = gd.data[o + 1] = gd.data[o + 2] = c; gd.data[o + 3] = 255; }
  gg.putImageData(gd, 0, 0);
  A.globalCompositeOperation = 'multiply'; A.globalAlpha = 0.3; A.imageSmoothingEnabled = true; A.drawImage(gn, 0, 0, N, N);
  A.globalCompositeOperation = 'source-over'; A.globalAlpha = 1;

  // ---- derive normal map from the height canvas ------------------------------------------------------------------------
  const hd = H.getImageData(0, 0, N, N).data;
  const hf = new Float32Array(N * N);
  for (let i = 0; i < hf.length; i++) hf[i] = hd[i * 4] / 255;
  blurWrap(hf, N, Math.max(1, Math.round(1.4 * S)));
  const nrm = heightToNormal(hf, N, 7.5 * S);

  const mkTex = (src, srgb) => {
    const t = new THREE.CanvasTexture(src);
    t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  const normal = new THREE.DataTexture(nrm, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping; normal.minFilter = THREE.LinearMipmapLinearFilter; normal.magFilter = THREE.LinearFilter;
  normal.generateMipmaps = true; normal.anisotropy = 16; normal.colorSpace = THREE.NoColorSpace; normal.needsUpdate = true;
  return { N, albedo: mkTex(cA, true), orm: mkTex(cR, false), emissive: mkTex(cE, false), normal, canvases: { cA, cH, cR, cE } };
}
