
// ------------------------------------------------------------------------------------------
// Leviathan construction
// ------------------------------------------------------------------------------------------
const whale = new THREE.Group(); whale.name = 'whale';
const PORT_U = 0.2, PORT_PHI = 90 * DEG;          // hero porthole (on +Z flank)
const EYE_U = 0.142, EYE_PHI = 101 * DEG;          // eyes (both flanks)
const ANT_U = 0.112;                               // dorsal antenna
const PORT = surfFrame(PORT_U, PORT_PHI);
const EYE_FR = [surfFrame(EYE_U, EYE_PHI), surfFrame(EYE_U, -EYE_PHI)];
const HERO_EYE = 0;                                // the +Z eye (sun behind the head in the finale)
const ANT_BASE = surfPoint(ANT_U, 0);
const ANT_H = 165;
const ANT_TIP = ANT_BASE.clone().add(V3(0, ANT_H + 6, 0));

function addAttr(geo, name, size, fill) {
  const n = geo.attributes.position.count, a = new Float32Array(n * size);
  for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = fill[k];
  geo.setAttribute(name, new THREE.BufferAttribute(a, size));
  return geo;
}
function strip(geo, keep = ['position', 'normal']) {
  for (const k of Object.keys(geo.attributes)) if (!keep.includes(k)) geo.deleteAttribute(k);
  return geo;
}
// metal-tagged static geometry merging for SURF_STRUCT meshes (attribute aM = metal, dirt)
function tagged(geo, mt, dirt = 0.5, crease = 0) {
  if (crease) geo = BGU.toCreasedNormals(geo.index ? geo.toNonIndexed() : geo, crease);
  strip(geo); addAttr(geo, 'aM', 2, [mt, dirt]); return geo.index ? geo.toNonIndexed() : geo;
}
const STRUCT_STATIC = { vtxHead: 'attribute vec2 aM;', vary: 'vInst = vec4(0.0, 0.0, aM.x, aM.y);', surf: SURF_STRUCT };
const STRUCT_INST = { vtxHead: 'attribute vec4 aInst;', vary: 'vInst = aInst;', surf: SURF_STRUCT };

function plateSize(u) { return clamp(bodyR(u) * 0.088, 4.0, 13.5); }
function perimeterAt(u) {
  let p = 0; const a = V3(), b = V3();
  surfPoint(u, 0, a);
  for (let i = 1; i <= 96; i++) { surfPoint(u, i / 96 * Math.PI * 2, b); p += a.distanceTo(b); a.copy(b); }
  return p;
}
function wrapPhi(p) { p = p % (Math.PI * 2); if (p > Math.PI) p -= Math.PI * 2; if (p < -Math.PI) p += Math.PI * 2; return p; }
const BAYS = [];
for (const s of [1, -1]) for (const uc of [0.300, 0.392, 0.484, 0.590]) BAYS.push({ u: uc, phi: s * 90 * DEG, du: 0.025, dphi: 15 * DEG, side: s });
function inBay(u, phi) { for (const b of BAYS) if (Math.abs(u - b.u) < b.du && Math.abs(wrapPhi(phi - b.phi)) < b.dphi) return b; return null; }

// ---- hull plates ---------------------------------------------------------------------------
function buildHullPlates() {
  const pos = [], nor = [], d1 = [], d2 = [], idx = [];
  const rng = new RNG(1234);
  const ringU = [];
  let u = 0.0009;
  while (u < 0.966) {
    ringU.push(u);
    const e = 1e-4;
    const dl = Math.max(surfPoint(u, Math.PI / 2).distanceTo(surfPoint(u + e, Math.PI / 2)), surfPoint(u, 0).distanceTo(surfPoint(u + e, 0))) / e;
    let du = plateSize(u) / dl;
    for (const ub of [U_OPEN0, U_OPEN1]) if (u < ub - 1e-6 && u + du * 1.35 > ub) du = ub - u;
    u += du;
  }
  const porthole = PORT.p, eyes = EYE_FR.map(f => f.p);
  const P = V3(), Q = V3();
  let plateCount = 0;
  for (let i = 0; i < ringU.length - 1; i++) {
    const u0 = ringU[i], u1 = ringU[i + 1], uc = (u0 + u1) / 2;
    const inOpen = uc > U_OPEN0 && uc < U_OPEN1;
    const per = perimeterAt(uc);
    let ph0, span, n;
    if (!inOpen) { n = Math.max(8, Math.round(per / plateSize(uc))); span = Math.PI * 2; ph0 = rng.range(0, 1) * span / n; }
    else { span = Math.PI * 2 - 2 * PHI_OPEN; n = Math.max(6, Math.round(per * span / (Math.PI * 2) / plateSize(uc))); ph0 = PHI_OPEN; }
    // irregular plate widths around each ring (breaks the brick-bond regularity)
    const wts = []; let wsum = 0;
    for (let j = 0; j < n; j++) { const w = rng.range(0.6, 1.45); wts.push(w); wsum += w; }
    const cum = [0]; for (let j = 0; j < n; j++) cum.push(cum[j] + wts[j] / wsum);
    for (let j = 0; j < n; j++) {
      const p0 = ph0 + span * cum[j], p1 = ph0 + span * cum[j + 1], pc = (p0 + p1) / 2;
      const C = surfPoint(uc, pc);
      if (C.distanceTo(porthole) < 9.5) continue;
      if (eyes.some(e => C.distanceTo(e) < 28)) continue;
      const W = surfPoint(u0, pc).distanceTo(surfPoint(u1, pc));
      const H = surfPoint(uc, p0).distanceTo(surfPoint(uc, p1));
      const seam = clamp(0.03 * Math.min(W, H), 0.12, 0.34);
      const gu = (seam / 2) / (W / (u1 - u0)), gp = (seam / 2) / (H / (p1 - p0));
      const NG = Math.min(W, H) > 7 ? 4 : 2;
      // material assignment
      const ph = wrapPhi(pc);
      const aph = Math.abs(ph);
      const bay = inBay(uc, pc);
      // counter-shaded like a real whale: dark gunmetal saddle, brass flanks, copper belly,
      // with dithered (not hard) boundaries, copper belts and a gilt band along the porthole line
      const r2 = rng.next();
      // zone boundaries wander smoothly along the body instead of dithering plate by plate
      // mt 0 = 'zoned' plate: the shader blends gunmetal saddle -> brass flank -> copper belly continuously
      let mt = 0;
      if (i % 13 === 6 && aph > 40 * DEG && aph < 132 * DEG) mt = 6;      // aged-bronze belts
      if (uc < 0.025) mt = 5;                                               // gilt snout
      if (bay) mt = 2;
      const seed = rng.next() * 100;
      const region = bay ? 1 : 0;
      const base = pos.length / 3;
      const fr = surfFrame(uc, pc);
      const lift0 = 0.06, lift1 = clamp(0.02 * W, 0.1, 0.28);
      const thick = 0.55;
      const grid = [];
      for (let a = 0; a <= NG; a++) {
        grid.push([]);
        for (let b = 0; b <= NG; b++) {
          const fa = a / NG, fb = b / NG;
          const uu = lerp(u0 + gu, u1 - gu, fa), pp = lerp(p0 + gp, p1 - gp, fb);
          surfPoint(uu, pp, P);
          const lift = lerp(lift0, lift1, fa) + 0.07 * Math.sin(Math.PI * fa) * Math.sin(Math.PI * fb);
          P.addScaledVector(fr.n, lift);
          grid[a].push(pos.length / 3);
          pos.push(P.x, P.y, P.z); nor.push(0, 0, 0);
          d1.push(fa * W, fb * H, W, H); d2.push(seed, mt, region, 0);
        }
      }
      for (let a = 0; a < NG; a++) for (let b = 0; b < NG; b++) {
        const i00 = grid[a][b], i10 = grid[a + 1][b], i01 = grid[a][b + 1], i11 = grid[a + 1][b + 1];
        idx.push(i00, i10, i01, i10, i11, i01);   // CCW seen from outside (tu x tp = outward)
      }
      // perimeter (CCW in (tu,tp)): b=0 edge a:0->NG, a=NG edge b:0->NG, b=NG edge a:NG->0, a=0 edge b:NG->0
      const per2 = [];
      for (let a = 0; a < NG; a++) per2.push([a, 0]);
      for (let b = 0; b < NG; b++) per2.push([NG, b]);
      for (let a = NG; a > 0; a--) per2.push([a, NG]);
      for (let b = NG; b > 0; b--) per2.push([0, b]);
      const ring = [];
      for (const [a, b] of per2) {
        const ti = grid[a][b];
        const tx = pos[ti * 3], ty = pos[ti * 3 + 1], tz = pos[ti * 3 + 2];
        const top = pos.length / 3;
        pos.push(tx, ty, tz); nor.push(0, 0, 0); d1.push(a / NG * W, b / NG * H, W, H); d2.push(seed, mt, region, 1);
        const bot = pos.length / 3;
        const dl = lerp(lift0, lift1, a / NG) + thick;
        pos.push(tx - fr.n.x * dl, ty - fr.n.y * dl, tz - fr.n.z * dl); nor.push(0, 0, 0); d1.push(a / NG * W, b / NG * H, W, H); d2.push(seed, mt, region, 1);
        ring.push([top, bot]);
      }
      for (let k = 0; k < ring.length; k++) {
        const [t0, b0] = ring[k], [t1, b1] = ring[(k + 1) % ring.length];
        idx.push(t0, b0, t1, b0, b1, t1);
      }
      plateCount++;
    }
  }
  // segmented doubler ring under the hero porthole flange: closes the gap left by the plates
  // removed around the porthole (8 riveted segments, conformed to the hull)
  {
    const e = 1e-4;
    const Lu = surfPoint(PORT_U + e, PORT_PHI).distanceTo(surfPoint(PORT_U - e, PORT_PHI)) / (2 * e);
    // the superellipse section is singular in phi at the flank, so map by arc length instead
    const NA = 4000, PH = 0.9, arc = [0];
    for (let i = 1; i <= NA; i++) arc.push(arc[i - 1] + surfPoint(PORT_U, PORT_PHI - PH + 2 * PH * i / NA).distanceTo(surfPoint(PORT_U, PORT_PHI - PH + 2 * PH * (i - 1) / NA)));
    const s0 = arc[NA / 2];
    const phiAt = (sv) => { const tgt = s0 + sv; let lo = 0, hi = NA; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arc[m] < tgt) lo = m; else hi = m; } const f = (tgt - arc[lo]) / Math.max(arc[hi] - arc[lo], 1e-9); return PORT_PHI - PH + 2 * PH * (lo + f) / NA; };
    const R0 = 3.4, R1 = 25.0, NS = 8, NR = 10, NT = 12;
    for (let k = 0; k < NS; k++) {
      const t0 = k / NS * Math.PI * 2, t1 = (k + 1) / NS * Math.PI * 2;
      const W = R1 - R0, H = (t1 - t0) * (R0 + R1) / 2;
      const seed = rng.next() * 100, grid = [];
      for (let a = 0; a <= NR; a++) {
        grid.push([]);
        const r = lerp(R0, R1, a / NR);
        for (let b = 0; b <= NT; b++) {
          const th = lerp(t0 + 0.004, t1 - 0.004, b / NT);
          surfPoint(PORT_U + r * Math.cos(th) / Lu, phiAt(r * Math.sin(th)), P);
          P.addScaledVector(PORT.n, 0.035);
          grid[a].push(pos.length / 3);
          pos.push(P.x, P.y, P.z); nor.push(0, 0, 0);
          d1.push(a / NR * W, b / NT * H, W, H); d2.push(seed, 0, 0, 0);
        }
      }
      for (let a = 0; a < NR; a++) for (let b = 0; b < NT; b++) {
        const i00 = grid[a][b], i10 = grid[a + 1][b], i01 = grid[a][b + 1], i11 = grid[a + 1][b + 1];
        idx.push(i00, i10, i01, i10, i11, i01);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aData', new THREE.Float32BufferAttribute(d1, 4));
  g.setAttribute('aData2', new THREE.Float32BufferAttribute(d2, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.plates = plateCount;
  return g;
}
const HULL_OPTS = { key: 'hull', props: { iridescence: 1.0, iridescenceIOR: 1.42, iridescenceThicknessRange: [220, 560] }, vtxHead: 'attribute vec4 aData; attribute vec4 aData2; varying vec4 vData;', fragHead: 'varying vec4 vData;', vary: 'vData = aData; vInst = aData2;', surf: SURF_HULL };

// ---- opening (rib-cage) plates with individual hinges --------------------------------------
const N_RIBS = 21;
const RIB_U = []; for (let i = 0; i < N_RIBS; i++) RIB_U.push(lerp(U_OPEN0, U_OPEN1, i / (N_RIBS - 1)));
const OPEN_ROWS = 6;
function buildOpeningPlates() {
  const pos = [], nor = [], d1 = [], d2 = [], hp = [], hd = [], dl = [], idx = [];
  const rng = new RNG(777);
  const P = V3();
  const ribHalfU = 2.6 / BODY_L;
  for (let k = 0; k < N_RIBS - 1; k++) {
    const u0 = RIB_U[k] + ribHalfU, u1 = RIB_U[k + 1] - ribHalfU;
    for (const side of [1, -1]) {
      for (let j = 0; j < OPEN_ROWS; j++) {
        // j = 0 at dorsal midline, OPEN_ROWS-1 at the outer edge
        const pa = PHI_OPEN * j / OPEN_ROWS, pb = PHI_OPEN * (j + 1) / OPEN_ROWS;
        const p0 = side > 0 ? pa : -pb, p1 = side > 0 ? pb : -pa;
        const uc = (u0 + u1) / 2, pc = (p0 + p1) / 2;
        const fr = surfFrame(uc, pc);
        const W = surfPoint(u0, pc).distanceTo(surfPoint(u1, pc));
        const H = surfPoint(uc, p0).distanceTo(surfPoint(uc, p1));
        const gp = 0.25 / (H / (p1 - p0)), gu = 0.2 / (W / (u1 - u0));
        // hinge on the outer edge (larger |phi|)
        const hingePhi = side > 0 ? p1 - gp : p0 + gp;
        const hA = surfPoint(u0, hingePhi).addScaledVector(fr.n, 0.4), hB = surfPoint(u1, hingePhi).addScaledVector(fr.n, 0.4);
        const axis = hB.clone().sub(hA).normalize().multiplyScalar(side); // rotate outward
        const hingeMid = hA.clone().add(hB).multiplyScalar(0.5);
        // staggered wave: outer rows first, front to back
        const delay = (OPEN_ROWS - 1 - j) * 0.20 + (uc - U_OPEN0) / (U_OPEN1 - U_OPEN0) * 2.3 + rng.range(0, 0.12);
        const seed = rng.next() * 100;
        const mt = 0; rng.next();
        const NG = 4, thick = 0.9;
        const grid = [];
        const addV = (x, y, z, fa, fb, edge) => {
          pos.push(x, y, z); nor.push(0, 0, 0); d1.push(fa * W, fb * H, W, H); d2.push(seed, mt, 0, edge);
          hp.push(hingeMid.x, hingeMid.y, hingeMid.z); hd.push(axis.x, axis.y, axis.z); dl.push(delay);
          return pos.length / 3 - 1;
        };
        for (let a = 0; a <= NG; a++) { grid.push([]); for (let b = 0; b <= NG; b++) {
          const fa = a / NG, fb = b / NG;
          surfPoint(lerp(u0 + gu, u1 - gu, fa), lerp(p0 + gp, p1 - gp, fb), P);
          P.addScaledVector(fr.n, 0.45 + 0.15 * Math.sin(Math.PI * fa) * Math.sin(Math.PI * fb));
          grid[a].push(addV(P.x, P.y, P.z, fa, fb, 0));
        } }
        // bottom face (inner side visible when open)
        const gridB = [];
        for (let a = 0; a <= NG; a++) { gridB.push([]); for (let b = 0; b <= NG; b++) {
          const ti = grid[a][b];
          gridB[a].push(addV(pos[ti * 3] - fr.n.x * thick, pos[ti * 3 + 1] - fr.n.y * thick, pos[ti * 3 + 2] - fr.n.z * thick, a / NG, b / NG, 0));
        } }
        for (let a = 0; a < NG; a++) for (let b = 0; b < NG; b++) {
          idx.push(grid[a][b], grid[a + 1][b], grid[a][b + 1], grid[a + 1][b], grid[a + 1][b + 1], grid[a][b + 1]);
          idx.push(gridB[a][b], gridB[a][b + 1], gridB[a + 1][b], gridB[a + 1][b], gridB[a][b + 1], gridB[a + 1][b + 1]);
        }
        const per2 = [];
        for (let a = 0; a < NG; a++) per2.push([a, 0]);
        for (let b = 0; b < NG; b++) per2.push([NG, b]);
        for (let a = NG; a > 0; a--) per2.push([a, NG]);
        for (let b = NG; b > 0; b--) per2.push([0, b]);
        const ring = per2.map(([a, b]) => {
          const ti = grid[a][b], bi = gridB[a][b];
          return [addV(pos[ti * 3], pos[ti * 3 + 1], pos[ti * 3 + 2], a / NG, b / NG, 1), addV(pos[bi * 3], pos[bi * 3 + 1], pos[bi * 3 + 2], a / NG, b / NG, 1)];
        });
        for (let q = 0; q < ring.length; q++) { const [t0, b0] = ring[q], [t1, b1] = ring[(q + 1) % ring.length]; idx.push(t0, b0, t1, b0, b1, t1); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aData', new THREE.Float32BufferAttribute(d1, 4));
  g.setAttribute('aData2', new THREE.Float32BufferAttribute(d2, 4));
  g.setAttribute('aHingeP', new THREE.Float32BufferAttribute(hp, 3));
  g.setAttribute('aHingeD', new THREE.Float32BufferAttribute(hd, 3));
  g.setAttribute('aDelay', new THREE.Float32BufferAttribute(dl, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const OPEN_T0 = 21.15, OPEN_DUR = 1.55, OPEN_ANGLE = 118 * DEG;
const OPEN_OPTS = Object.assign({}, HULL_OPTS, {
  key: 'open',
  vtxHead: HULL_OPTS.vtxHead + ' attribute vec3 aHingeP; attribute vec3 aHingeD; attribute float aDelay; uniform float uOpenT;',
  local: `
    float op = clamp((uOpenT - ${OPEN_T0.toFixed(3)} - aDelay) / ${OPEN_DUR.toFixed(3)}, 0.0, 1.0);
    op = op*op*(3.0-2.0*op);
    op = op + 0.06*sin(op*3.14159)*sin(op*9.0);
    float ang = op * ${OPEN_ANGLE.toFixed(4)};
    vec3 k = normalize(aHingeD); float c = cos(ang), s = sin(ang);
    vec3 v = lp - aHingeP;
    lp = aHingeP + v*c + cross(k, v)*s + k*dot(k, v)*(1.0-c);
    ln = ln*c + cross(k, ln)*s + k*dot(k, ln)*(1.0-c);
  `
});

// ---- inner shell ---------------------------------------------------------------------------
function buildInnerShell() {
  const NU = 300, NP = 128;
  const pos = [], idx = [];
  const P = V3();
  const ug = [];
  for (let i = 0; i <= NU; i++) ug.push(lerp(0.001, 0.966, Math.pow(i / NU, 1.0)));
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NP; j++) {
    const u = ug[i], ph = j / NP * Math.PI * 2;
    const fr = surfFrame(u, ph);
    P.copy(fr.p).addScaledVector(fr.n, -1.4);
    pos.push(P.x, P.y, P.z);
  }
  const holes = [{ p: PORT.p, r: 8.4 }, { p: EYE_FR[0].p, r: 25 }, { p: EYE_FR[1].p, r: 25 }];
  for (let i = 0; i < NU; i++) for (let j = 0; j < NP; j++) {
    const uc = (ug[i] + ug[i + 1]) / 2, pc = wrapPhi((j + 0.5) / NP * Math.PI * 2);
    if (uc > U_OPEN0 + 0.0015 && uc < U_OPEN1 - 0.0015 && Math.abs(pc) < PHI_OPEN - 0.4 * DEG) continue;
    const C = surfPoint(uc, pc);
    if (holes.some(h => C.distanceTo(h.p) < h.r)) continue;
    const a = i * (NP + 1) + j, b = a + 1, c = a + NP + 1, d = c + 1;
    idx.push(a, b, c, c, b, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---- generic sweep ------------------------------------------------------------------------
// path: array of {p, a, b} where a,b are section axes (unit); section: array of [x,y] in (a,b) coords (closed)
function sweep(path, section, closed = true) {
  const pos = [], idx = [];
  const ns = section.length;
  for (const f of path) for (const [x, y] of section) pos.push(f.p.x + f.a.x * x + f.b.x * y, f.p.y + f.a.y * x + f.b.y * y, f.p.z + f.a.z * x + f.b.z * y);
  const segs = closed ? ns : ns - 1;
  for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < segs; k++) {
    const a = i * ns + k, b = i * ns + (k + 1) % ns, c = a + ns, d = b + ns;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function ibeam(w, h, tf = 0.22, tw = 0.16) {
  // I-beam section centred at origin; x across (w), y radial (h); counter-clockwise
  const hw = w / 2, hh = h / 2, f = tf * h, wb = tw * w / 2;
  return [[-hw, -hh], [hw, -hh], [hw, -hh + f], [wb, -hh + f], [wb, hh - f], [hw, hh - f], [hw, hh], [-hw, hh], [-hw, hh - f], [-wb, hh - f], [-wb, -hh + f], [-hw, -hh + f]];
}
function roundSection(r, n = 10) { const s = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s.push([Math.cos(a) * r, Math.sin(a) * r]); } return s; }

// ---- ribs, vertebrae, dorsal fin, pleats, pipes -----------------------------------------
function buildStructures() {
  const parts = [];
  const rng = new RNG(99);
  // outer rib arches
  for (let k = 0; k < N_RIBS; k++) {
    const u = RIB_U[k];
    const path = [];
    const NPH = 72;
    for (let i = 0; i <= NPH; i++) {
      const ph = lerp(-118 * DEG, 118 * DEG, i / NPH);
      const fr = surfFrame(u, ph);
      const lift = 3.2 + 1.6 * Math.cos(ph * 0.9);
      path.push({ p: fr.p.clone().addScaledVector(fr.n, lift), a: fr.tu.clone(), b: fr.n.clone() });
    }
    parts.push(tagged(sweep(path, ibeam(4.6, 5.8)), 6, 0.55, 30 * DEG));
    // rivet heads along the rib flanges
    const rv = new THREE.SphereGeometry(0.28, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
    const rvs = [];
    for (let i = 0; i < NPH; i += 1) for (let q = 0; q < 3; q++) {
      const f = path[i], g = path[i + 1];
      const p = f.p.clone().lerp(g.p, q / 3);
      for (const sx of [-1.6, 1.6]) {
        const r = rv.clone();
        const m = new THREE.Matrix4().makeBasis(f.a, f.b, f.a.clone().cross(f.b)).setPosition(p.clone().addScaledVector(f.a, sx).addScaledVector(f.b, 2.9));
        r.applyMatrix4(m); rvs.push(r);
      }
    }
    parts.push(tagged(BGU.mergeGeometries(rvs.map(g => g.index ? g.toNonIndexed() : g)), 1, 0.7));
    // rib feet (bolted shoes)
    for (const ph of [-118 * DEG, 118 * DEG]) {
      const fr = surfFrame(u, ph);
      const shoe = new THREE.BoxGeometry(9, 3.2, 10);
      const m = new THREE.Matrix4().makeBasis(fr.tu, fr.n, fr.tp).setPosition(fr.p.clone().addScaledVector(fr.n, 1.4));
      shoe.applyMatrix4(m); parts.push(tagged(shoe, 4, 0.6));
    }
    // inner frames (visible inside the opening)
    const ipath = [];
    for (let i = 0; i <= 30; i++) {
      const ph = lerp(-PHI_OPEN - 2 * DEG, PHI_OPEN + 2 * DEG, i / 30);
      const fr = surfFrame(u, ph);
      ipath.push({ p: fr.p.clone().addScaledVector(fr.n, -4.5), a: fr.tu.clone(), b: fr.n.clone() });
    }
    parts.push(tagged(sweep(ipath, ibeam(2.6, 4.0)), 2, 0.3, 30 * DEG));
  }
  // longitudinal stringers along the open edges
  for (const ph of [-PHI_OPEN - 1.2 * DEG, PHI_OPEN + 1.2 * DEG, 0]) {
    const path = [];
    for (let i = 0; i <= 80; i++) {
      const u = lerp(U_OPEN0 - 0.004, U_OPEN1 + 0.004, i / 80);
      const fr = surfFrame(u, ph);
      path.push({ p: fr.p.clone().addScaledVector(fr.n, ph === 0 ? 6.5 : 1.2), a: fr.tp.clone(), b: fr.n.clone() });
    }
    parts.push(tagged(sweep(path, ph === 0 ? roundSection(1.5, 10) : ibeam(3.2, 2.6)), ph === 0 ? 1 : 4, 0.5));
  }
  // segmented spine vertebrae toward the tail
  for (let i = 0; i < 34; i++) {
    const u = lerp(0.575, 0.93, i / 33);
    const fr = surfFrame(u, 0);
    const s = bodyR(u) / RMAX;
    const w = 9 + 12 * s, h = 4 + 12 * s, l = 0.75 * plateSize(u) * 1.6;
    const g = new THREE.CylinderGeometry(w * 0.32, w * 0.5, h, 6, 1);
    g.scale(1, 1, 0.55); g.rotateY(Math.PI / 6);
    const sp = new THREE.ConeGeometry(w * 0.14, h * 0.9, 5); sp.translate(0, h * 0.9, 0);
    const m = new THREE.Matrix4().makeBasis(fr.tu.clone().negate(), fr.n, fr.tp.clone().negate()).setPosition(fr.p.clone().addScaledVector(fr.n, h * 0.35));
    g.applyMatrix4(m); sp.applyMatrix4(m);
    parts.push(tagged(g, i % 3 === 0 ? 1 : 0, 0.6), tagged(sp, 2, 0.3));
  }
  // dorsal fin: fan of stacked blades
  {
    const uc = 0.71;
    for (let i = 0; i < 9; i++) {
      const u = uc - 0.018 + i * 0.0045;
      const fr = surfFrame(u, 0);
      const hgt = 18 + 46 * Math.sin(Math.PI * (i + 0.5) / 9) * (1 - i / 14);
      const sh = new THREE.Shape();
      sh.moveTo(-8, 0); sh.quadraticCurveTo(-4, hgt * 0.6, 6 + hgt * 0.35, hgt); sh.quadraticCurveTo(4, hgt * 0.4, 10, 0); sh.lineTo(-8, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 1, curveSegments: 10 });
      g.translate(0, -2, -0.6);
      const m = new THREE.Matrix4().makeBasis(fr.tu.clone().negate(), fr.n, fr.tp.clone().negate()).setPosition(fr.p);
      g.applyMatrix4(m);
      parts.push(tagged(g, i % 2 ? 0 : 1, 0.5));
    }
  }
  // ventral pleats (throat grooves) as copper rails
  for (let k = 0; k < 26; k++) {
    const ph = Math.PI + (k - 12.5) * 3.0 * DEG;
    const path = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      const u = lerp(0.035, 0.47 - 0.05 * Math.abs(k - 12.5) / 12.5, t);
      const fr = surfFrame(u, ph);
      const taper = Math.sin(Math.PI * t) ** 0.4;
      path.push({ p: fr.p.clone().addScaledVector(fr.n, 0.8 * taper), a: fr.tp.clone().multiplyScalar(0.3 + 0.7 * taper), b: fr.n.clone().multiplyScalar(taper + 0.05) });
    }
    parts.push(tagged(sweep(path, [[-1.6, -0.8], [1.6, -0.8], [1.3, 1.3], [-1.3, 1.3]]), 1, 0.9));
  }
  // mouth line: a deep jaw seam with a heavy lip rail
  for (const s of [1, -1]) {
    const path = [], path2 = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const u = lerp(0.0015, 0.175, t);
      const ph = s * lerp(98, 116, Math.pow(t, 1.4)) * DEG;
      const fr = surfFrame(u, ph);
      path.push({ p: fr.p.clone().addScaledVector(fr.n, 0.8), a: fr.tp.clone(), b: fr.n.clone() });
      path2.push({ p: fr.p.clone().addScaledVector(fr.n, -0.2).addScaledVector(fr.tp, s * -3.2), a: fr.tp.clone(), b: fr.n.clone() });
    }
    parts.push(tagged(sweep(path, roundSection(1.8, 12)), 0, 0.4));
    parts.push(tagged(sweep(path2, roundSection(1.2, 8)), 2, 0.2));
  }
  // pipes along the flanks with flanges
  const pipeDefs = [[68, 0.11, 0.86, 2.4], [-68, 0.11, 0.86, 2.4], [134, 0.16, 0.72, 2.0], [-134, 0.16, 0.72, 2.0], [80, 0.48, 0.92, 1.5], [-80, 0.48, 0.92, 1.5], [36, 0.6, 0.9, 1.6], [-36, 0.6, 0.9, 1.6]];
  for (const [phd, ua, ub, r] of pipeDefs) {
    const path = [];
    const NPa = 140;
    for (let i = 0; i <= NPa; i++) {
      const u = lerp(ua, ub, i / NPa);
      const ph = (phd + 3 * Math.sin(u * 40)) * DEG;
      const fr = surfFrame(u, ph);
      path.push({ p: fr.p.clone().addScaledVector(fr.n, r + 1.6), a: fr.tp.clone(), b: fr.n.clone() });
    }
    parts.push(tagged(sweep(path, roundSection(r, 14)), 1, 0.7));
    for (let i = 4; i < NPa; i += 7) {
      const f = path[i];
      const fl = new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.9, 14);
      const tu = path[i + 1].p.clone().sub(f.p).normalize();
      const m = new THREE.Matrix4().makeBasis(f.a, tu, f.b.clone()).setPosition(f.p);
      // basis: y axis of cylinder -> pipe direction
      const xa = f.b.clone().cross(tu).normalize(), za = xa.clone().cross(tu).normalize();
      m.makeBasis(xa, tu, za).setPosition(f.p);
      fl.applyMatrix4(m); parts.push(tagged(fl, 0, 0.5));
      if (i % 14 === 4) {
        const br = new THREE.BoxGeometry(r * 0.8, r + 1.8, r * 0.8);
        br.translate(0, -(r + 1.6) / 2, 0);
        const m2 = new THREE.Matrix4().makeBasis(f.a, f.b, tu).setPosition(f.p);
        br.applyMatrix4(m2); parts.push(tagged(br, 2, 0.4));
      }
    }
  }
  // nose cone cap
  {
    const r0 = bodyR(0.0009);
    const g = new THREE.SphereGeometry(r0 * 1.05, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    g.rotateZ(-Math.PI / 2); g.scale(0.32, 1, 1); g.translate(HEAD_X - 0.0009 * BODY_L - 0.8, bodyDims(0.0009).yc, 0);
    parts.push(tagged(g, 0, 0.3));
  }
  return BGU.mergeGeometries(parts, false);
}

// ---- dorsal antenna ------------------------------------------------------------------------
function buildAntenna() {
  const parts = [];
  const b = ANT_BASE;
  const prof = [];
  const H = ANT_H;
  const pr = [[0, 0], [9, 0], [8.5, 3], [5.5, 6], [4.2, 10], [3.6, 40], [4.6, 42], [4.6, 45], [3.2, 47], [2.8, 80], [3.8, 82], [3.8, 85], [2.4, 87], [2.0, 120], [3.0, 122], [3.0, 124], [1.6, 126], [1.2, H], [0, H]];
  for (const [r, y] of pr) prof.push(new THREE.Vector2(r, y));
  const mast = new THREE.LatheGeometry(prof, 18); mast.translate(b.x, b.y - 2, b.z);
  parts.push(tagged(mast, 1, 0.6));
  // insulator stacks
  for (const y0 of [50, 90, 128]) for (let i = 0; i < 6; i++) {
    const d = new THREE.CylinderGeometry(2.8 - 0.25 * (y0 / 60), 2.8 - 0.25 * (y0 / 60), 0.6, 16);
    d.translate(b.x, b.y + y0 + i * 1.3, b.z); parts.push(tagged(d, 3, 0.1));
  }
  // yards
  for (const [y0, L0] of [[62, 60], [100, 44], [136, 28]]) {
    const y = new THREE.CylinderGeometry(0.9, 0.9, L0, 10); y.rotateX(Math.PI / 2); y.translate(b.x, b.y + y0, b.z);
    parts.push(tagged(y, 0, 0.5));
    for (const s of [-1, 1]) { const k = new THREE.SphereGeometry(2.0, 12, 8); k.translate(b.x, b.y + y0, b.z + s * L0 / 2); parts.push(tagged(k, 0, 0.2)); }
  }
  // toroid + sphere (strike terminal)
  const tor = new THREE.TorusGeometry(11, 2.6, 12, 36); tor.rotateX(Math.PI / 2); tor.translate(b.x, b.y + H - 6, b.z);
  parts.push(tagged(tor, 0, 0.2));
  const sph = new THREE.SphereGeometry(6.2, 24, 16); sph.translate(ANT_TIP.x, ANT_TIP.y, ANT_TIP.z);
  parts.push(tagged(sph, 5, 0.0));
  // guy wires
  for (const [ph, du] of [[40, 0.03], [-40, 0.03], [30, -0.035], [-30, -0.035]]) {
    const a = b.clone().add(V3(0, 104, 0));
    const c = surfPoint(ANT_U + du, ph * DEG);
    const len = a.distanceTo(c);
    const w = new THREE.CylinderGeometry(0.35, 0.35, len, 5);
    const dir = c.clone().sub(a).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir);
    w.applyQuaternion(q); w.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
    parts.push(tagged(w, 2, 0.1));
  }
  return BGU.mergeGeometries(parts, false);
}

// ---- portholes (instanced) ------------------------------------------------------------------
function buildPortholes() {
  const list = [];
  for (const s of [1, -1]) for (const phd of [79, 102]) {
    let u = 0.06;
    while (u < 0.85) {
      const ph = s * phd * DEG;
      const fr = surfFrame(u, ph);
      const okEye = EYE_FR.every(e => fr.p.distanceTo(e.p) > 40);
      const okPort = fr.p.distanceTo(PORT.p) > 18;
      if (okEye && okPort && !inBay(u, ph) && bodyR(u) > 40) list.push({ fr, r: phd === 79 ? 2.6 : 2.1, glow: 0.6 + 0.8 * hash1(u * 999 + s) });
      u += 0.0105 + 0.004 * hash1(u * 77 + phd);
    }
  }
  // frame geometry: lathe ring + bolt ring (unit radius 1 = glass radius)
  const prof = [[1.0, -0.2], [1.55, -0.2], [1.62, 0.25], [1.45, 0.55], [1.08, 0.55], [0.98, 0.35]].map(([r, z]) => new THREE.Vector2(r, z));
  const lathe = new THREE.LatheGeometry(prof, 28); lathe.rotateX(Math.PI / 2);
  const parts = [lathe];
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const bt = hexBolt(0.09, 0.2); bt.translate(1.3 * Math.cos(a), 1.3 * Math.sin(a), 0.6); parts.push(bt); }
  const frameGeo = finishGeo(parts, 40 * DEG);
  const glassGeo = new THREE.CircleGeometry(1.0, 32); glassGeo.translate(0, 0, 0.18);
  const frameMat = Object.assign({ key: 'portframe' }, STRUCT_INST);
  const frames = deformedMesh(frameGeo, frameMat, list.length);
  const glass = deformedMesh(glassGeo, { key: 'portglass', vtxHead: 'attribute vec4 aInst;', vary: 'vInst = aInst;', fragHead: 'uniform float uGlassScale;', uniforms: { uGlassScale: { value: 2.2 } }, surf: SURF_GLASS, props: { metalness: 1, roughness: 1, clearcoat: 1, clearcoatRoughness: 0.08 } }, list.length);
  glass.castShadow = false;
  const ai = new Float32Array(list.length * 4), ag = new Float32Array(list.length * 4);
  const m = new THREE.Matrix4();
  list.forEach((o, i) => {
    const x = o.fr.tu.clone().negate(), z = o.fr.n, y = z.clone().cross(x);
    m.makeBasis(x, y, z).scale(V3(o.r, o.r, o.r)).setPosition(o.fr.p.clone().addScaledVector(z, 0.25));
    frames.setMatrixAt(i, m); glass.setMatrixAt(i, m);
    ai.set([0, i * 1.37, i % 4 === 0 ? 1 : 0, 0.6], i * 4);
    ag.set([o.glow, hash1(i * 3.3), 0, 0], i * 4);
  });
  frames.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ai, 4));
  glass.geometry = glass.geometry.clone();
  glass.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ag, 4));
  return [frames, glass];
}
