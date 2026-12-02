// ============================================================================
//  The Taj Mahal complex — built on a finer half-unit voxel grid
// ============================================================================
const F = new Grid(344, 156, 442, -86, 0, -128, 0.5, true);
const TCX = 172, TCZ = 88;           // tomb centre sits on this cell boundary  -> world (0, -84)
const TAJ_Z = -84;
const J_TERR = 10, J_PLINTH = 21;     // terrace top, plinth top (fine units)
const FOUNTAINS = [];                 // world positions of fountain jets
const SCAFFOLD_DECKS = [];            // world positions on the gate scaffolding
const toWX = (lx) => lx * 0.5, toWZ = (lz) => TAJ_Z + lz * 0.5, toWY = (j) => j * 0.5;

function each(lx0, lx1, j0, j1, lz0, lz1, fn) {
  const i0 = Math.max(0, Math.floor(lx0 + TCX)), i1 = Math.min(F.nx, Math.ceil(lx1 + TCX));
  const k0 = Math.max(0, Math.floor(lz0 + TCZ)), k1 = Math.min(F.nz, Math.ceil(lz1 + TCZ));
  j0 = Math.max(0, j0); j1 = Math.min(F.ny, j1);
  for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) {
    const m = fn(i + 0.5 - TCX, j, k + 0.5 - TCZ);
    if (m > 0) F.set(i, j, k, m); else if (m < 0) F.set(i, j, k, 0);
  }
}
function archY(u, spring, a) {
  const Rr = 1.5 * a, xc = a - Rr, t = Rr * Rr - (Math.abs(u) - xc) ** 2;
  return t > 0 ? spring + Math.sqrt(t) : spring;
}
const callig = (a, b) => (hash3(Math.floor(a), Math.floor(b), 991) < 0.3 ? C.inlay : C.marble);
const pietra = (a, b) => { const h = hash3(Math.floor(a), Math.floor(b), 313); return h < 0.035 ? C.pietraR : h < 0.06 ? C.pietraG : C.marble; };
function profile(tab, h) { // smooth interpolation through [h, r] pairs
  if (h <= tab[0][0]) return tab[0][1];
  for (let n = 0; n < tab.length - 1; n++) {
    const a = tab[n], b = tab[n + 1];
    if (h <= b[0]) { const t = (h - a[0]) / (b[0] - a[0]); const s = t * t * (3 - 2 * t); return lerp(a[1], b[1], lerp(t, s, 0.5)); }
  }
  return -1;
}
const DOME = [[0, 19.6], [3, 21.7], [7, 23.3], [11, 23.9], [15, 23.4], [19, 21.9], [23, 19.4], [27, 16.2], [31, 12.4], [34.5, 8.6], [37.5, 5.6], [40.5, 3.3], [43.5, 1.7], [44.5, 1.2]];
const FINIAL = [[0, 2.1], [1, 1.3], [2, 2.7], [4, 2.8], [5, 1.3], [6, 2.3], [7.5, 2.2], [8.5, 1.0], [9.5, 1.7], [10.5, 1.0], [14, 0.9]];
const CH_DOME = [[0, 5.6], [2, 6.7], [4, 6.4], [6, 4.8], [8, 2.4], [9, 1.2]];
const MIN_DOME = [[0, 4.7], [2, 5.3], [4, 4.5], [6, 2.7], [7.5, 1.1]];

// -------- an octagonal chhatri (open domed kiosk) — dx,dz relative to its centre, y relative to its base
function chhatri(dx, y, dz, s, domeMat = C.marble, baseMat = C.marble, pillarMat = C.marble) {
  const ax = Math.abs(dx), az = Math.abs(dz), r = Math.hypot(dx, dz);
  const oct = (rad) => ax < rad && az < rad && ax + az < rad * 1.414;
  if (y < 2 * s) return oct(7 * s) ? baseMat : 0;
  if (y < 11 * s) {   // pillars on an octagon
    for (let p = 0; p < 8; p++) {
      const a = (p + 0.5) * TAU / 8, px = Math.cos(a) * 5.3 * s, pz = Math.sin(a) * 5.3 * s;
      if (Math.hypot(dx - px, dz - pz) < 0.95 * Math.max(1, s)) return pillarMat;
    }
    if (y >= 9 * s && oct(6 * s) && r > 4.2 * s) return pillarMat;  // little cusped lintel
    return 0;
  }
  if (y < 12.5 * s) return oct(8.2 * s) ? (y < 11.5 * s ? baseMat : domeMat) : 0;
  if (y < 14 * s) return oct(6.3 * s) ? domeMat : 0;
  const h = (y - 14 * s) / s;
  const dr = profile(CH_DOME, h);
  if (dr > 0) return r < dr * s ? domeMat : 0;
  if (h < 13) return r < (h < 11 ? 1.0 : 1.4) * Math.max(1, s * 0.8) ? C.gold : 0;
  return 0;
}

// -------- the mausoleum (y relative to plinth top)
function tomb(lx, y, lz) {
  const ax = Math.abs(lx), az = Math.abs(lz), r = Math.hypot(lx, lz);
  const w = Math.max(ax, az), u = Math.min(ax, az), ch = ax + az;
  // chhatris on the roof corners
  if (y >= 50 && y < 78) {
    const dx = ax - 28, dz = az - 28;
    if (Math.abs(dx) < 9 && Math.abs(dz) < 9) { const m = chhatri(dx, y - 50, dz, 1); if (m) return m; }
  }
  // guldasta pinnacles at pishtaq edges and corner junctions
  if (y < 73) {
    const pin = (pu, pw, top) => {
      if (Math.hypot(u - pu, w - pw) < 1.2 && y < top) return C.marble;
      if (Math.hypot(u - pu, w - pw) < 1.8 && y >= top && y < top + 2) return C.marble;
      if (Math.hypot(u - pu, w - pw) < 0.8 && y >= top + 2 && y < top + 3) return C.gold;
      return 0;
    };
    let m = pin(18, 51, 68); if (m) return m;
    m = pin(35, 49.5, 56); if (m) return m;
  }
  // drum, dome, lotus, finial
  if (y >= 50) {
    if (y < 66) {
      if (y >= 63 && r < 20.6) return y === 63 ? C.marbleLine : C.marble;
      if (r < 19.6) {
        if (r > 18.4 && y >= 52 && y < 60) {
          const ph = fract(Math.atan2(lz, lx) / TAU * 16 + 0.5);
          if (Math.abs(ph - 0.5) < 0.3 && y < 58 + 2 * Math.cos((ph - 0.5) * 9)) return C.marble2;
        }
        if (y === 60 || y === 61) return r > 18.4 ? callig(Math.atan2(lz, lx) * 30, y) : C.marble;
        return C.marble;
      }
    } else if (y < 111) {
      const h = y - 66 + 0.5;
      let dr = profile(DOME, h);
      if (h > 37 && h < 44) {
        const th = Math.atan2(lz, lx);
        const pet = Math.max(0, Math.cos(th * 8)) * 1.4 * Math.sin((h - 37) / 7 * Math.PI);
        if (r < dr + pet) return (h > 38 && r > dr - 0.6) ? C.marble2 : C.marble;
      }
      if (r < dr) return h > 36.5 && h < 37.5 ? C.marbleLine : C.marble;
      return 0;
    } else if (y < 132) {
      const h = y - 111 + 0.5;
      if (h < 14) { const fr = profile(FINIAL, h); return r < fr ? C.gold : 0; }
      // crescent finial top
      if (h < 20) {
        if (az < 1 && Math.abs(Math.hypot(lx, h - 17.5) - 2.2) < 0.75 && h > 15) return C.gold;
        if (r < 0.8 && h < 16) return C.gold;
      }
      return 0;
    }
  }
  // ---------- main block
  const body = (w < 50 && ch < 85 && y < 50);
  const pish = (u < 18 && w >= 38 && w < 52 && y < 62);
  // parapets
  if (y >= 50 && y < 52 && w < 50 && ch < 85 && (w >= 48 || ch >= 83) && !(u < 18 && w >= 38)) {
    const along = ch >= 83 ? (ax - az) : u;
    return (Math.floor(Math.abs(along) / 2) % 2 === 0) ? C.marble : 0;
  }
  if (y >= 62 && y < 64 && u < 18 && w >= 49 && w < 52) return (Math.floor(u / 2) % 2 === 0) ? C.marble : 0;
  if (!body && !pish) return 0;
  // iwan (central arched recess)
  if (u < 12 && w >= 44) {
    const ay = archY(u, 34, 12);
    if (y < ay) {
      if (w >= 45) return -1;
      // back wall of the iwan
      if (u < 5 && y < archY(u, 10, 5)) return C.window;
      if (u < 6 && y >= 17 && y < 27) return ((Math.floor(u) + y) % 2) ? C.marble2 : C.marbleLine;
      if (u < 5 && y >= 29 && y < archY(u, 35, 5)) return C.window;
      if (u < 9 && y >= 14 && y < 15) return C.marbleLine;
      return C.marble;
    }
    if (w >= 50) {
      if (y < ay + 1.3) return C.marbleLine;
      if (y < 51) return pietra(u, y);
    }
  }
  // pishtaq frame bands (outer surface)
  if (u < 18 && w >= 50) {
    if ((u >= 13 && u < 15 && y >= 2 && y < 55) || (u < 15 && y >= 52 && y < 55)) return callig(u, y);
    if ((u >= 16 && u < 17 && y < 57) || (u < 17 && y >= 56 && y < 57)) return C.marbleLine;
    if (y < 1) return C.marble2;
    return C.marble;
  }
  // side bays: two stacked arched niches
  if (u >= 18 && u < 35 && w >= 47) {
    const du = Math.abs(u - 26.5);
    const lo = y >= 1 && y < archY(du, 12, 6), hi = y >= 25 && y < archY(du, 36, 6);
    if (du < 6 && (lo || hi)) {
      if (w >= 48) return -1;
      if (du < 3 && ((lo && y < archY(du, 6, 3)) || (hi && y < archY(du, 30, 3)))) return C.window;
      return C.marble2;
    }
    if (w >= 49) {
      if (du >= 6 && du < 7 && ((y >= 1 && y < 23) || (y >= 25 && y < 46))) return C.marbleLine;
      if (du < 7 && (y === 22 || y === 45)) return C.marbleLine;
      if (du < 6 && ((y >= 22 && y < 23) || (y >= 45 && y < 46))) return C.marbleLine;
      if (du < 6 && y > 12 && y < 22 && y >= archY(du, 12, 6) + 0.5) return pietra(du + 40, y);
      if (y === 47 || y < 1) return y < 1 ? C.marble2 : C.marbleLine;
    }
  }
  // chamfered corners: stacked niches on the diagonal faces
  if (ch >= 81 && w < 50) {
    const s = Math.abs(ax - az);
    const lo = y >= 1 && y < archY(s * 0.75, 12, 6), hi = y >= 25 && y < archY(s * 0.75, 36, 6);
    if (s < 8 && (lo || hi)) {
      if (ch >= 82) return -1;
      if (s < 4 && ((lo && y < archY(s * 0.75, 6, 3)) || (hi && y < archY(s * 0.75, 30, 3)))) return C.window;
      return C.marble2;
    }
    if (ch >= 83) {
      if (s >= 8 && s < 9.4 && ((y >= 1 && y < 23) || (y >= 25 && y < 46))) return C.marbleLine;
      if (s < 9.4 && (y === 22 || y === 45 || y === 47)) return C.marbleLine;
    }
  }
  if (w >= 49 && y === 47) return C.marbleLine;
  return C.marble;
}

// -------- minaret (dx,dz relative to its axis, y relative to plinth top)
function minaret(dx, y, dz) {
  const r = Math.hypot(dx, dz), ax = Math.abs(dx), az = Math.abs(dz);
  if (y < 0) return 0;
  if (y < 4) return (ax < 7.5 && az < 7.5 && ax + az < 10.8) ? (y === 3 ? C.marbleLine : C.marble) : 0;
  if (y < 66) {
    const rr = 6.3 - 1.5 * (y / 66);
    for (const b of [20, 40, 60]) {
      if (y >= b - 2 && y < b) { if (r < rr + 1.2 + (y - b + 2) * 0.7) return C.marble2; }
      if (y === b) { if (r < rr + 2.7) return C.marble; }
      if (y === b + 1 || y === b + 2) { if (r < rr + 2.7 && r > rr + 1.7) return (Math.floor(Math.atan2(dz, dx) / TAU * 32 + 64) % 2 === 0 || y === b + 2) ? C.marble : 0; }
    }
    if (r < rr) {
      if (r > rr - 1.2) {
        if (y % 7 === 0) return C.marbleLine;
        const ph = fract(Math.atan2(dz, dx) / TAU * 8 + 0.5);
        if (Math.abs(ph - 0.5) < 0.05) return C.marbleLine;
      }
      return C.marble;
    }
    return 0;
  }
  if (y < 68) return r < 6.6 ? C.marble : 0;
  if (y < 76) {
    for (let p = 0; p < 8; p++) {
      const a = (p + 0.5) * TAU / 8;
      if (Math.hypot(dx - Math.cos(a) * 4.4, dz - Math.sin(a) * 4.4) < 0.9) return C.marble;
    }
    if (y >= 74 && r < 5.4 && r > 3.4) return C.marble;
    return 0;
  }
  if (y < 77) return r < 6.4 ? C.marble : 0;
  const h = y - 77 + 0.5;
  const dr = profile(MIN_DOME, h);
  if (dr > 0) return r < dr ? C.marble : 0;
  if (h < 12) return r < (h < 10 ? 0.8 : 1.2) ? C.gold : 0;
  return 0;
}

// -------- plinth (ty relative to terrace top)
function plinth(lx, ty, lz) {
  const ax = Math.abs(lx), az = Math.abs(lz), w = Math.max(ax, az), u = Math.min(ax, az);
  const H = J_PLINTH - J_TERR;
  // stair cut into the south face
  if (lz > 63 && ax < 5) { const top = (75 - lz) + 0.5; if (ty >= top) return -1; return (Math.floor(lz) % 2) ? C.marble2 : C.marble; }
  if (w >= 75 && w < 76 && (ty === H - 1 || ty === 0)) return C.marble2;     // cornice / base lip
  if (w >= 75) return 0;
  if (w >= 73.5 && ty >= 1 && ty < H - 1) {
    const du = Math.abs(u - 10 * Math.round(u / 10));
    if (du < 3.5 && ty < archY(du, 5, 3.5)) return w >= 74.2 ? -1 : C.marble2;
    if (du < 4.3 && ty < archY(du, 5, 3.5) + 1) return C.marbleLine;
  }
  if (ty === H - 1) { // floor pattern on top
    if (w > 72) return C.marbleLine;
    return ((Math.floor(ax / 5) + Math.floor(az / 5)) % 2) ? C.marble : C.marble2;
  }
  return C.marble;
}

// -------- mosque / jawab (mx>0 faces the tomb; y relative to terrace top)
function mosque(mx, y, mz) {
  const az = Math.abs(mz), ax = Math.abs(mx);
  // corner towers with chhatris
  {
    const dx = ax - 19, dz = az - 35;
    if (Math.abs(dx) < 9 && Math.abs(dz) < 9) {
      if (y < 34 && Math.abs(dx) < 3.6 && Math.abs(dz) < 3.6 && Math.abs(dx) + Math.abs(dz) < 5.2) return (y % 8 === 0) ? C.sandWhite : C.sand2;
      if (y >= 34) { const m = chhatri(dx, y - 34, dz, 0.62, C.marble, C.sand2, C.sand); if (m) return m; }
    }
  }
  // domes
  if (y >= 28) {
    const dc = (cx, cz, R0, tab, sc) => {
      const r = Math.hypot(mx - cx, mz - cz);
      if (y < 28 + 4 * sc) return r < R0 ? (y === 28 ? C.sandWhite : C.marble) : 0;
      const h = (y - 28 - 4 * sc + 0.5) / sc; const dr = profile(tab, h);
      if (dr > 0) return r < dr * sc ? C.marble : 0;
      if (h < 21) return r < (h < 18 ? 0.8 : 1.3) ? C.gold : 0;
      return 0;
    };
    let m = dc(-2, 0, 8.6, DOME, 0.38); if (m) return m;
    m = dc(-2, 22, 6.2, DOME, 0.27); if (m) return m;
    m = dc(-2, -22, 6.2, DOME, 0.27); if (m) return m;
  }
  const body = ax < 20 && az < 36 && y < 28;
  const pish = mx >= 12 && mx < 22 && az < 9 && y < 34;
  if (y >= 28 && y < 30 && ax < 20 && az < 36 && (ax >= 19 || az >= 35) && !pish) return (Math.floor((ax >= 19 ? az : ax) / 2) % 2) ? 0 : C.sand;
  if (y >= 34 && y < 36 && pish && mx >= 21) return (Math.floor(az / 2) % 2) ? 0 : C.sand;
  if (!body && !pish) return 0;
  if (az < 6 && y < archY(az, 16, 6) && mx >= 15) {
    if (mx >= 16) return -1;
    if (az < 2.5 && y < archY(az, 7, 2.5)) return C.window;
    return C.sand3;
  }
  if (mx >= 17 && mx < 19) {
    for (const c of [16, 27.5]) { const du = Math.abs(az - c); if (du < 4 && y < archY(du, 10, 4)) return C.sand3; }
  }
  if (mx >= 19) {
    if (az < 6.8 && y < archY(az, 16, 6) + 1.2 && mx >= 20) return C.sandWhite;
    if (mx >= 20 && ((az >= 7 && az < 8 && y < 31) || (az < 8 && y >= 30 && y < 31))) return C.sandWhite;
    // side arches
    for (const c of [16, 27.5]) {
      const du = Math.abs(az - c);
      if (du < 4 && y < archY(du, 10, 4)) return mx >= 19 && mx < 20 && y < 3 ? C.sand2 : -1;
      if (du < 4.8 && y < archY(du, 10, 4) + 1 && y < 17) return C.sandWhite;
      if (du < 5 && (y === 17 || y === 18) && mx >= 19) return C.sandWhite;
    }
    if (y === 26 || y === 0) return C.sandWhite;
    if (Math.abs(az - 9.5) < 0.6 || Math.abs(az - 21.5) < 0.6 || Math.abs(az - 33) < 0.6) return C.sandWhite;
  } else if (mx >= 16.5 && mx < 19 && az < 6 && y < archY(az, 16, 6)) {
    if (az < 2.5 && y < archY(az, 7, 2.5)) return C.window;
    return C.sand3;
  } else if (mx >= 16.5 && mx < 19) {
    for (const c of [16, 27.5]) { const du = Math.abs(az - c); if (du < 4 && y < archY(du, 10, 4)) return C.sand3; }
  }
  if ((ax >= 19 || az >= 35) && (y === 26 || y % 9 === 0)) return C.sandWhite;
  if (az >= 35 && (Math.abs(ax - 7) < 0.6 || Math.abs(ax - 14) < 0.6)) return C.sandWhite;
  return y < 1 ? C.sand2 : C.sand;
}
