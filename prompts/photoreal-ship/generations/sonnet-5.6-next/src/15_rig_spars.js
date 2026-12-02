// ---------------------------------------------------------------------------
// Masts, tops, bowsprit and yards.
// ---------------------------------------------------------------------------
const MASTS = {
  fore: { x0: 15.6, rake: 0.040, top: 18.6, cap: 20.55, tm: 29.1, tmcap: 30.5, tg: 36.6, truck: 42.8, r: 0.40, topW: 1.72, nShroud: 6 },
  main: { x0: -0.95, rake: 0.046, top: 19.9, cap: 21.95, tm: 31.3, tmcap: 32.75, tg: 39.4, truck: 45.4, r: 0.43, topW: 1.86, nShroud: 6 },
  mizzen: { x0: -20.0, rake: 0.052, top: 17.1, cap: 18.9, tm: 26.2, tmcap: 27.5, tg: 32.7, truck: 38.1, r: 0.32, topW: 1.42, nShroud: 5 },
};
const TOPMAST_OFF = 0.55, TGMAST_OFF = 0.90;
// x of a mast section at height y (0 = lower mast, 1 = topmast, 2 = topgallant/royal pole)
const mastXAt = (m, y, sec = 0) => MASTS[m].x0 - (y - 2.5) * MASTS[m].rake + (sec === 1 ? TOPMAST_OFF : sec === 2 ? TGMAST_OFF : 0);
const mastPt = (m, y, sec = 0, dz = 0, dx = 0) => V3(mastXAt(m, y, sec) + dx, y, dz);

// yards: [hoisted height, lowered height, length, radius, mast section]
const YARDS = [
  { id: 'fore_course', mast: 'fore', lvl: 0, yH: 17.05, yL: 17.05, L: 21.6, r: 0.225, sec: 0 },
  { id: 'fore_topsail', mast: 'fore', lvl: 1, yH: 27.5, yL: 21.35, L: 17.4, r: 0.185, sec: 1 },
  { id: 'fore_tgallant', mast: 'fore', lvl: 2, yH: 35.0, yL: 31.25, L: 12.5, r: 0.13, sec: 2 },
  { id: 'fore_royal', mast: 'fore', lvl: 3, yH: 40.9, yL: 37.7, L: 9.2, r: 0.095, sec: 2 },
  { id: 'main_course', mast: 'main', lvl: 0, yH: 18.3, yL: 18.3, L: 23.8, r: 0.25, sec: 0 },
  { id: 'main_topsail', mast: 'main', lvl: 1, yH: 29.6, yL: 22.8, L: 19.2, r: 0.20, sec: 1 },
  { id: 'main_tgallant', mast: 'main', lvl: 2, yH: 37.7, yL: 33.55, L: 13.9, r: 0.14, sec: 2 },
  { id: 'main_royal', mast: 'main', lvl: 3, yH: 43.7, yL: 40.4, L: 10.2, r: 0.10, sec: 2 },
  { id: 'mizzen_course', mast: 'mizzen', lvl: 0, yH: 15.6, yL: 15.6, L: 17.4, r: 0.185, sec: 0 },
  { id: 'mizzen_topsail', mast: 'mizzen', lvl: 1, yH: 24.5, yL: 19.7, L: 14.2, r: 0.155, sec: 1 },
  { id: 'mizzen_tgallant', mast: 'mizzen', lvl: 2, yH: 31.1, yL: 28.2, L: 10.4, r: 0.115, sec: 2 },
  { id: 'mizzen_royal', mast: 'mizzen', lvl: 3, yH: 36.6, yL: 33.9, L: 7.8, r: 0.085, sec: 2 },
];
const YARD_BY_ID = Object.fromEntries(YARDS.map(y => [y.id, y]));
const yardBelow = Y => (Y.lvl === 0 ? null : YARDS.find(q => q.mast === Y.mast && q.lvl === Y.lvl - 1));

const BOWSPRIT = { heel: V3(28.4, 4.15, 0), cap: V3(41.9, 7.45, 0), jbStart: V3(39.3, 7.05, 0), jbEnd: V3(47.9, 8.95, 0), striker: V3(42.1, 4.55, 0) };
const bowspritAt = x => { const a = BOWSPRIT.heel, b = x <= 41.9 ? BOWSPRIT.cap : BOWSPRIT.jbEnd, s = x <= 41.9 ? a : BOWSPRIT.jbStart; const t = (x - s.x) / (b.x - s.x); return V3(x, lerp(s.y, b.y, t), 0); };
const SPANKER = { boomA: () => V3(mastXAt('mizzen', 6.55) - 0.36, 6.55, 0), boomLen: 13.2, gaffA: () => V3(mastXAt('mizzen', 13.7) - 0.34, 13.7, 0), gaffLen: 9.4, gaffRise: 0.52 };

function mastTube(G, m, y0, y1, r0, r1, sec, mat, radial = 28) {
  const pts = []; for (let i = 0; i <= 10; i++) pts.push(mastPt(m, lerp(y0, y1, i / 10), sec));
  G.tube(pts, s => lerp(r0, r1, Math.pow(s, 1.4)), radial, { mat, up: V3(0, 0, 1) });
}

function buildTop(G, m) {
  const M = MASTS[m], y = M.top, cx = mastXAt(m, y), W = M.topW, rr = M.r * 0.9;
  // D-shaped platform with lubber's holes either side of the mast
  const planks = Math.floor((2 * W) / 0.2);
  for (let i = 0; i < planks; i++) {
    const z = -W + 0.1 + i * 0.2;
    const front = Math.sqrt(Math.max(0, 1 - Math.pow(z / (W + 0.06), 2))) * 1.55 + 0.25;
    const back = -0.62;
    if (Math.abs(z) > rr + 0.03 && Math.abs(z) < 0.95) {
      G.box(front - 0.34, 0.06, 0.18, mT(cx + (front + 0.34) / 2, y, z), { mat: MAT.SPAR });
      G.box(Math.abs(back) - 0.36, 0.06, 0.18, mT(cx + (back - 0.36) / 2, y, z), { mat: MAT.SPAR });
    } else if (Math.abs(z) <= rr + 0.03) {
      G.box(front - rr - 0.12, 0.06, 0.18, mT(cx + rr + 0.12 + (front - rr - 0.12) / 2, y, z), { mat: MAT.SPAR });
    } else G.box(front - back, 0.06, 0.18, mT(cx + (front + back) / 2, y, z), { mat: MAT.SPAR });
  }
  const rim = [V3(cx - 0.66, y + 0.06, -W)];
  for (let i = 0; i <= 20; i++) { const z = lerp(-W, W, i / 20); rim.push(V3(cx + Math.sqrt(Math.max(0, 1 - Math.pow(z / (W + 0.06), 2))) * 1.55 + 0.27, y + 0.06, z)); }
  rim.push(V3(cx - 0.66, y + 0.06, W));
  sweepRect(G, rim, 0.12, 0.12, { mat: MAT.BLACKWOOD });
  sweepRect(G, [V3(cx - 0.66, y + 0.06, -W), V3(cx - 0.66, y + 0.06, 0), V3(cx - 0.66, y + 0.06, W)], 0.14, 0.12, { mat: MAT.BLACKWOOD });
  // trestle trees and crosstrees under the platform
  for (const z of [-rr - 0.06, rr + 0.06]) G.box(2.1, 0.2, 0.13, mT(cx + 0.35, y - 0.13, z), { mat: MAT.BLACKWOOD });
  for (const dx of [-0.42, 0.95]) G.box(0.16, 0.13, W * 2 - 0.1, mT(cx + dx, y - 0.09, 0), { mat: MAT.BLACKWOOD });
  // cheeks beneath the trestle trees
  for (const z of [-rr + 0.02, rr - 0.02]) G.prism([V3(cx - 0.3, y - 0.22, z), V3(cx + 0.36, y - 0.22, z), V3(cx + 0.14, y - 1.55, z), V3(cx - 0.2, y - 1.55, z)], V3(0, 0, Math.sign(z) * 0.09), { mat: MAT.SPAR });
}

function buildCrosstrees(G, m) {
  const M = MASTS[m], y = M.tm, cx = mastXAt(m, y, 1);
  for (const z of [-0.24, 0.24]) G.box(1.05, 0.14, 0.09, mT(cx + 0.18, y - 0.08, z), { mat: MAT.BLACKWOOD });
  for (const dx of [-0.2, 0.56]) sweepRect(G, [V3(cx + dx - 0.12, y, -1.12), V3(cx + dx, y, 0), V3(cx + dx - 0.12, y, 1.12)], 0.09, 0.075, { mat: MAT.BLACKWOOD });
}

function buildCap(G, x0, x1, y, w) {
  G.box(Math.abs(x1 - x0) + w * 2.1, 0.26, w * 2.3, mT((x0 + x1) / 2, y, 0), { mat: MAT.BLACKWOOD, bevel: 0.05 });
  G.box(Math.abs(x1 - x0) + w * 2.2, 0.04, w * 2.38, mT((x0 + x1) / 2, y + 0.07, 0), { mat: MAT.IRON });
}

function buildSpars(G, rustList) {
  for (const m of Object.keys(MASTS)) {
    const M = MASTS[m];
    const base = m === 'mizzen' ? poopY(M.x0) : sheerY(M.x0);
    mastTube(G, m, base - 0.05, M.cap + 0.05, M.r, M.r * 0.80, 0, MAT.SPAR);
    // partners, mast coat and iron bands
    G.lathe([[M.r + 0.2, 0], [M.r + 0.17, 0.13], [M.r + 0.035, 0.32], [M.r, 0.34]], 28, mT(mastXAt(m, base + 0.1), base + 0.1, 0), { mat: MAT.TARP });
    for (let y = base + 2.1; y < M.top - 2.2; y += 2.05) G.add(new THREE.CylinderGeometry(M.r * lerp(1, 0.82, y / M.cap) + 0.014, M.r * lerp(1, 0.82, y / M.cap) + 0.016, 0.1, 28, 1, true), mT(mastXAt(m, y), y, 0), { mat: MAT.IRON });
    // topmast, topgallant-and-royal pole
    mastTube(G, m, M.top - 1.5, M.tmcap + 0.05, M.r * 0.60, M.r * 0.46, 1, MAT.SPAR, 22);
    mastTube(G, m, M.tm - 1.2, M.truck, M.r * 0.40, M.r * 0.15, 2, MAT.SPAR, 16);
    for (const [y, sec, r] of [[M.tg, 2, 0.13], [M.truck - 0.9, 2, 0.07]]) G.add(new THREE.TorusGeometry(r, 0.025, 6, 20), mAt(mastPt(m, y, sec), Math.PI / 2), { mat: MAT.IRON });
    G.add(new THREE.SphereGeometry(0.13, 16, 10), new THREE.Matrix4().compose(mastPt(m, M.truck + 0.05, 2), new THREE.Quaternion(), V3(1, 0.62, 1)), { mat: MAT.GILT });
    buildTop(G, m);
    buildCrosstrees(G, m);
    buildCap(G, mastXAt(m, M.cap, 0), mastXAt(m, M.cap, 1), M.cap, M.r * 0.72);
    buildCap(G, mastXAt(m, M.tmcap, 1), mastXAt(m, M.tmcap, 2), M.tmcap, M.r * 0.42);
    // fids
    G.box(0.14, 0.12, M.r * 2.1, mT(mastXAt(m, M.top + 0.05, 1), M.top + 0.07, 0), { mat: MAT.IRON });
  }
  // ---- bowsprit, jib-boom and dolphin striker ----
  const B = BOWSPRIT;
  G.tube([B.heel, V3().lerpVectors(B.heel, B.cap, 0.5), B.cap], s => lerp(0.42, 0.30, s), 24, { mat: MAT.BLACKWOOD });
  G.tube([B.jbStart.clone().add(V3(0, 0.34, 0)), V3().lerpVectors(B.jbStart, B.jbEnd, 0.55).add(V3(0, 0.16, 0)), B.jbEnd], s => lerp(0.19, 0.095, s), 16, { mat: MAT.SPAR });
  buildCap(G, B.cap.x - 0.05, B.cap.x + 0.02, B.cap.y, 0.26);
  for (const x of [31.6, 34.4, 37.4]) { const p = bowspritAt(x); G.add(new THREE.TorusGeometry(lerp(0.42, 0.30, (x - 28.4) / 13.5) + 0.016, 0.036, 8, 24), mAlong(p, V3().subVectors(B.cap, B.heel)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), { mat: MAT.IRON }); }
  G.tube([B.cap.clone().add(V3(0, -0.22, 0)), B.striker], s => lerp(0.1, 0.055, s), 10, { mat: MAT.BLACKWOOD });
  // gammoning lashing the bowsprit down to the knee of the head
  for (let i = 0; i < 7; i++) {
    const x = 31.0 + i * 0.11, p = bowspritAt(x);
    G.tube([V3(x, p.y + 0.43, 0), V3(x, p.y + 0.15, 0.43), V3(x - 0.15, p.y - 1.1, 0.19), V3(x - 0.2, p.y - 1.3, 0), V3(x - 0.15, p.y - 1.1, -0.19), V3(x, p.y + 0.15, -0.43), V3(x, p.y + 0.43, 0)], 0.033, 6, { mat: MAT.HEMP });
  }
}

function buildYardGeo(Y) {
  const G = new Geo();
  const L = Y.L, r = Y.r;
  const pts = []; for (let i = 0; i <= 40; i++) pts.push(V3(0, 0, (i / 40 - 0.5) * L));
  const rad = s => { const q = Math.abs(s * 2 - 1); return r * (1 - 0.56 * Math.pow(q, 2.1)); };
  G.tube(pts, rad, 20, { mat: MAT.BLACKWOOD, up: V3(0, 1, 0) });
  for (const e of [-1, 1]) {
    G.cyl(V3(0, 0, e * (L / 2 - 0.02)), V3(0, 0, e * (L / 2 + 0.2)), r * 0.34, r * 0.3, 12, { mat: MAT.SPAR });
    for (const z of [L / 2 - 0.06, L / 2 - 0.55]) G.add(new THREE.TorusGeometry(rad((z / L) + 0.5) + 0.008, 0.016, 6, 22), mT(0, 0, e * z), { mat: MAT.IRON });
    // stud-sail boom irons and sheave hole
    G.box(0.04, r * 0.7, 0.12, mT(0, r * 0.62, e * (L / 2 - 0.3)), { mat: MAT.IRON });
  }
  for (const z of [-0.42, 0, 0.42]) G.add(new THREE.TorusGeometry(r + 0.01, z === 0 ? 0.04 : 0.022, 8, 26), mT(0, 0, z), { mat: MAT.IRON });
  // jackstay the sail is bent to
  const jk = []; for (let i = 0; i <= 40; i++) { const z = (i / 40 - 0.5) * L * 0.94; jk.push(V3(rad(z / L + 0.5) * 0.55, rad(z / L + 0.5) * 0.9, z)); }
  G.tube(jk, 0.014, 6, { mat: MAT.IRON });
  // parrel to the mast
  const off = Y.r + (Y.sec === 0 ? MASTS[Y.mast].r : Y.sec === 1 ? MASTS[Y.mast].r * 0.55 : MASTS[Y.mast].r * 0.3) + 0.08;
  for (const z of [-0.2, 0.2]) G.tube([V3(0, 0, z), V3(-off * 0.8, 0.02, z * 1.25), V3(-off - 0.02, 0.02, z * 0.4)], 0.045, 8, { mat: MAT.IRON });
  G.box(0.14, 0.14, 0.3, mT(-off + 0.04, 0.02, 0), { mat: MAT.LEATHER, tint: [0.09, 0.05, 0.025] });
  return G.build();
}
const yardOffset = Y => Y.r + (Y.sec === 0 ? MASTS[Y.mast].r : Y.sec === 1 ? MASTS[Y.mast].r * 0.55 : MASTS[Y.mast].r * 0.3) + 0.08;

// pose of a yard for a given height and brace angle
function yardPose(Y, y, beta, out) {
  const o = out || { c: V3(), d: V3(), n: V3(), y: 0, beta: 0, L: Y.L, r: Y.r };
  const off = yardOffset(Y);
  const cb = Math.cos(beta), sb = Math.sin(beta);
  o.n.set(cb, 0, sb); o.d.set(-sb, 0, cb);
  o.c.set(mastXAt(Y.mast, y, Y.sec) + off * cb, y, off * sb);
  o.y = y; o.beta = beta;
  return o;
}
const onYard = (pose, u, up = 0, fwd = 0, out) => (out || V3()).copy(pose.c).addScaledVector(pose.d, u * pose.L / 2).addScaledVector(pose.n, fwd).setY(pose.c.y + up);
