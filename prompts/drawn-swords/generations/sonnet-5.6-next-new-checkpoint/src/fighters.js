// The two swordfighters: a pose drives a 3D skeleton, and the bodies, clothes, hair and swords
// are lofted around it every frame. Each style builds its own version of the same people.
// Local space: +x forward, +y up, +z the fighter's right. A faces +x, B faces -x.

const BODY3 = {
  A: { hip: 0.85, torso: 0.49, neck: 0.075, headR: 0.118, sw: 0.162, ua: 0.29, fa: 0.265, th: 0.43, sh: 0.42, blade: 0.76, grip: 0.24, hipW: 0.082 },
  B: { hip: 1.05, torso: 0.62, neck: 0.1, headR: 0.123, sw: 0.215, ua: 0.37, fa: 0.34, th: 0.53, sh: 0.52, blade: 1.18, grip: 0.33, hipW: 0.098 },
};

const POSE_NUM = ['x', 'y', 'z', 'yaw', 'hx', 'hy', 'lean', 'roll', 'twist', 'head', 'headY', 'two', 'a', 'bz', 'broll', 'eyes', 'brow', 'look', 'lookY', 'pupil', 'yawn', 'mie', 'bend', 'wob', 'pop', 'flare', 'bladeLen', 'squash', 'noto', 'tailDrop'];
const POSE_VEC = ['fR', 'fL', 'hand', 'off'];

function pose3(who, o) {
  const A = who === 'A';
  return Object.assign({
    x: A ? -2.04 : 2.04, y: 0, z: 0, yaw: 0, hx: 0, hy: 0.04, lean: 0.04, roll: 0, twist: A ? 0.18 : 0.12, head: 0, headY: 0,
    fR: A ? [0.2, 0, 0.13] : [0.2, 0, 0.16], fL: A ? [-0.18, 0, -0.12] : [-0.18, 0, -0.14],
    hand: A ? [0.27, 0.86, 0.07] : [0.24, 1.08, 0.14], off: A ? [0.02, 0.8, -0.22] : [0.02, 1.0, -0.28],
    two: 0, a: -0.32, bz: 0, broll: 0, eyes: 1, brow: -0.2, mouth: '', look: 0, lookY: 0, pupil: 1, yawn: 0, mie: 0,
    bend: 0, wob: 0, pop: 0, sheath: 0, flare: 0, bladeLen: 1, squash: 1, noto: 1, noSword: 0, hidden: 0, smile: 0, tail: 1, tailDrop: 0,
  }, o);
}
function mixPose(p, q, t) {
  const out = Object.assign({}, t < 0.5 ? p : q);
  for (const k of POSE_NUM) out[k] = p[k] + (q[k] - p[k]) * t;
  for (const k of POSE_VEC) out[k] = V.lerp(p[k], q[k], t);
  return out;
}

// two-bone reach; limbs stretch a little rather than let go (as drawn animation does)
function ik3(S, T, a, b, pole) {
  const d = V.sub(T, S);
  const dist3 = V.len(d) || 1e-4;
  let k = 1;
  if (dist3 > (a + b) * 0.998) k = dist3 / ((a + b) * 0.998);
  a *= k; b *= k;
  const L = clamp(dist3, Math.abs(a - b) + 1e-3, a + b - 1e-4);
  const u = V.mul(d, 1 / dist3);
  const x = (a * a - b * b + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const p = V.norm(V.sub(pole, V.mul(u, V.dot(pole, u))));
  return { j: V.add(V.mad(S, u, x), V.mul(p, h)), e: V.mad(S, u, L) };
}

const yawOf = (who, P) => (who === 'A' ? 0 : Math.PI) + (P.yaw || 0);
const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
function bladeDirLocal(P) {
  const c = Math.cos(P.a), s = Math.sin(P.a);
  return [c * Math.cos(P.bz), -s, c * Math.sin(P.bz)];
}

function skeleton3(who, P, style) {
  const B = BODY3[who];
  const yaw = yawOf(who, P);
  const R = (v) => rotY(v, yaw);
  const root = [P.x, groundY3(P.x, P.z) + P.y, P.z];
  const wld = (v) => V.add(root, R(v));
  const hip = wld([P.hx, B.hip - P.hy, 0]);
  let up = [Math.sin(P.lean), Math.cos(P.lean), 0];
  let fwd = [Math.cos(P.lean), -Math.sin(P.lean), 0];
  up = V.rot(up, [1, 0, 0], P.roll);
  fwd = V.rot(fwd, [1, 0, 0], P.roll);
  let right = V.cross(fwd, up);
  fwd = V.rot(fwd, up, -P.twist);
  right = V.rot(right, up, -P.twist);
  up = R(up); fwd = R(fwd); right = R(right);
  const neck = V.mad(hip, up, B.torso);
  const waist = V.mad(hip, up, B.torso * 0.3);
  const chest = V.mad(hip, up, B.torso * 0.68);
  const headScale = style === 'toon' ? 1.55 : style === 'dead' ? 1.22 : style === 'grim' ? 0.96 : 1;
  let hu = V.norm(V.lerp(up, [0, 1, 0], 0.6));
  let hf = V.norm(V.sub(fwd, V.mul(hu, V.dot(fwd, hu))));
  // the head turns back toward the opponent against the shoulders
  hf = V.rot(hf, hu, P.twist * 0.75 - P.headY);
  const hr = V.norm(V.cross(hf, hu));
  hf = V.rot(hf, hr, -P.head);
  hu = V.rot(hu, hr, -P.head);
  const R0 = B.headR * headScale;
  const headC = V.mad(V.mad(neck, hu, B.neck * (style === 'toon' ? 0.4 : 1) + R0 * 0.8), hf, 0.016);
  const sw = B.sw * (style === 'toon' ? 0.9 : style === 'dead' ? 0.72 : style === 'grim' ? 1.08 : 1);
  const shR = V.add(V.mad(neck, up, -0.055), V.mul(right, sw));
  const shL = V.sub(V.mad(neck, up, -0.055), V.mul(right, sw));
  const side = R([0, 0, 1]);
  const hipR = V.mad(hip, side, B.hipW);
  const hipL = V.mad(hip, side, -B.hipW);
  const foot = (f) => {
    const w = wld([f[0], 0, f[2]]);
    w[1] = groundY3(w[0], w[2]) + f[1] + P.y + 0.072;
    return w;
  };
  const legR = ik3(hipR, foot(P.fR), B.th, B.sh, R([1, 0.12, 0.2]));
  const legL = ik3(hipL, foot(P.fL), B.th, B.sh, R([1, 0.12, -0.2]));

  // sword and arms
  const bladeLen = B.blade * P.bladeLen;
  const mouth = V.add(V.add(V.mad(hip, up, 0.085), V.mul(right, -0.145)), V.mul(fwd, 0.085));
  const scabDir = V.norm(V.add(V.add(V.mul(fwd, -1), V.mul(up, -0.46)), V.mul(right, -0.1)));
  let dir = V.norm(R(bladeDirLocal(P)));
  let handR, handL, guard;
  if (P.sheath) {
    dir = scabDir;
    guard = V.mad(mouth, scabDir, -bladeLen * (1 - P.noto) - 0.008);
    handR = V.mad(guard, dir, -0.075);
    handL = V.mad(mouth, scabDir, 0.05);
  } else {
    handR = wld(P.hand);
    handL = P.two > 0.5 ? V.mad(handR, dir, -0.14) : wld(P.off);
  }
  const pole = (s) => V.add(V.add(V.mul(fwd, -0.4), V.mul(up, -0.75)), V.mul(right, 0.75 * s));
  const armR = ik3(shR, handR, B.ua, B.fa, pole(1));
  const armL = ik3(shL, handL, B.ua, B.fa, pole(-1));
  if (!P.sheath) guard = V.mad(armR.e, dir, 0.072);
  let flat = V.cross(dir, [0, 1, 0]);
  if (V.len(flat) < 0.15) flat = right;
  flat = V.rot(V.norm(flat), dir, P.broll);
  const edge = V.norm(V.cross(flat, dir));
  const tip = V.mad(guard, dir, bladeLen);

  return {
    who, P, B, yaw, R, root, wld, hip, up, fwd, right, neck, waist, chest, headC, hf, hu, hr, R0, shR, shL, hipR, hipL,
    legR, legL, armR, armL, mouth, scabDir, sword: { guard, dir, flat, edge, len: bladeLen, tip },
  };
}

// ---------------------------------------------------------------- hanging, whipping things
const backWind = (S) => { const b = S.R([-0.72, 0, 0]); return [b[0], 0.07, b[2] - 0.5]; };
function chain(anchorAt, t, n, L, o) {
  const p0 = anchorAt(0);
  const pts = [p0];
  const wind = o.wind || [-1, 0.06, -0.3];
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const tau = 0.03 + (o.tau || 0.16) * u;
    let lag = V.mul(V.sub(anchorAt(tau), p0), (o.drag ?? 0.7) / tau);
    const ll = V.len(lag);
    if (ll > 5) lag = V.mul(lag, 5 / ll);
    let d = [0, -(o.grav ?? 1), 0];
    d = V.mad(d, wind, (o.windK ?? 0.7) * (1 + 0.45 * Math.sin(t * 5.3 - i * 0.55 + (o.seed || 0))));
    d = V.add(d, lag);
    if (o.dir0) d = V.mad(d, o.dir0, (o.stiff ?? 2) * (1 - u) * (1 - u));
    d = V.norm(d);
    const fl = (o.flutter ?? 0.2) * u;
    d = V.norm([d[0] + Math.sin(t * 9.1 - i * 0.9 + (o.seed || 0) * 1.7) * fl * 0.35, d[1] + Math.sin(t * 11.3 - i * 1.15 + (o.seed || 0) * 3) * fl, d[2] + Math.sin(t * 7.7 - i * 0.75 + (o.seed || 0)) * fl]);
    let p = V.mad(pts[i - 1], d, L);
    if (o.collide) p = o.collide(p);
    p[1] = Math.max(p[1], groundY3(p[0], p[2]) + 0.015);
    pts.push(p);
  }
  return pts;
}
function pushOut(p, a, b, r) {
  const ab = V.sub(b, a);
  const t = clamp(V.dot(V.sub(p, a), ab) / (V.dot(ab, ab) || 1));
  const c = V.mad(a, ab, t);
  const d = V.sub(p, c);
  const l = V.len(d);
  return l < r && l > 1e-5 ? V.mad(c, d, r / l) : p;
}
// a tapered strand of hair or cord along points
function strand(mb, pts, wide, thick, o = {}) {
  const path = curve3(pts, o.n || Math.max(8, pts.length * 2));
  mb.loft(path, (u) => [Math.max(0.0012, along(wide, u)), Math.max(0.001, along(thick, u))], { id: o.id || 1, sides: o.sides || 6, caps: 2, side: o.side });
}

// ---------------------------------------------------------------- head
// unit direction (x front, y up, z right) -> point on the sculpted head, in head radii
function headShape(d, who, style) {
  if (style === 'dead') return [d[0] * 0.94, d[1] * 1.1, d[2] * 0.92];
  if (style === 'toon') {
    const k = clamp(-d[1]);
    return [d[0] * 0.92, d[1] * 0.98, d[2] * 0.98 * (1 + 0.1 * Math.sin(Math.PI * clamp(k * 1.4))) * (1 - 0.2 * k * k)];
  }
  const chin = who === 'B' ? 0.24 : 0.1;
  let x = d[0] * 0.95, y = d[1] * 1.06, z = d[2] * 0.86;
  const k = clamp(-d[1]);
  z *= 1 - (who === 'B' ? 0.34 : 0.44) * Math.pow(k, 1.5) * (d[0] > -0.2 ? 1 : 0.5);
  if (x < 0) x *= 1 - 0.3 * k;
  if (d[1] < 0 && d[0] > 0) y *= 1 + chin * smooth(d[0] * 1.4) * k;
  if (x > 0.7) x = 0.7 + (x - 0.7) * 0.45;
  if (x > 0) {
    const sharp = style === 'grim' ? 1.35 : style === 'wood' ? 1.25 : 1;
    x += (who === 'B' ? 0.2 : 0.13) * sharp * Math.exp(-(((y + 0.36) / 0.1) ** 2) - (z / 0.085) ** 2);
    x += 0.06 * sharp * Math.exp(-(((y + 0.18) / 0.2) ** 2) - (z / 0.07) ** 2);
    x -= 0.075 * Math.exp(-(((Math.abs(z) - 0.33) / 0.17) ** 2) - ((y + 0.05) / 0.13) ** 2);
    if (style === 'grim') x += 0.04 * Math.exp(-(((y - 0.2) / 0.08) ** 2) - ((Math.abs(z) - 0.3) / 0.22) ** 2);
  }
  return [x, y, z];
}
function headWorld(S, p, k = 1) {
  const R = S.R0 * k;
  return [S.headC[0] + (S.hf[0] * p[0] + S.hu[0] * p[1] + S.hr[0] * p[2]) * R, S.headC[1] + (S.hf[1] * p[0] + S.hu[1] * p[1] + S.hr[1] * p[2]) * R, S.headC[2] + (S.hf[2] * p[0] + S.hu[2] * p[1] + S.hr[2] * p[2]) * R];
}
const dirHead = (th, ph) => [Math.sin(th) * Math.cos(ph), -Math.cos(th), Math.sin(th) * Math.sin(ph)];

function buildHead(m, S, style) {
  const who = S.who;
  const NT = 44, NP = 60;
  const mb = m('face');
  const grid = [], local = [];
  for (let i = 0; i <= NT; i++) {
    const th = 0.001 + (i / NT) * (Math.PI - 0.002);
    const row = [];
    for (let j = 0; j <= NP; j++) {
      const ph = -Math.PI + (j / NP) * TAU;
      const p = headShape(dirHead(th, ph), who, style);
      local.push(p);
      row.push(headWorld(S, p));
    }
    grid.push(row);
  }
  const start = mb.c;
  mb.sheet(grid, { id: 1, flip: true });
  const fs = style === 'toon' ? 0.92 : style === 'dead' ? 0.95 : 1;
  for (let k = start, n = 0; k < mb.c; k++, n++) {
    const p = local[n];
    mb.uv[k * 2] = 0.5 - p[2] / (2 * fs);
    mb.uv[k * 2 + 1] = 0.5 + p[1] / (2.2 * fs);
    mb.f[k] = clamp((p[0] - 0.12) / 0.3);
  }
  if (style !== 'dead') {
    for (const s of [-1, 1]) {
      m('skin').ball(headWorld(S, [-0.06, -0.12, s * (style === 'toon' ? 0.98 : 0.84)]), [S.R0 * 0.12, S.R0 * 0.2, S.R0 * 0.09], { id: 1 + (s > 0), frame: [S.hf, S.hu, S.hr], lat: 8, lon: 10 });
    }
  }
  if (style === 'toon') m('skin').ball(headWorld(S, [0.95, -0.34, 0]), [S.R0 * 0.2, S.R0 * 0.17, S.R0 * 0.2], { id: 2, lat: 10, lon: 14 });
}

// the cap of hair that covers the skull down to the hairline
function hairCap(mb, S, style, k, seed) {
  const who = S.who;
  const NP = 56, NT = 18;
  const yMin = (ph) => {
    const a = Math.abs(ph);
    const front = style === 'toon' ? 0.66 : who === 'B' ? 0.64 : 0.5;
    if (a < 0.65) return front;
    if (a < 1.2) return lerp(front, 0.05, smooth((a - 0.65) / 0.55));
    if (a < 1.9) return lerp(0.05, -0.28, smooth((a - 1.2) / 0.7));
    return lerp(-0.28, -0.62, smooth((a - 1.9) / 0.8));
  };
  const grid = [];
  for (let i = 0; i <= NT; i++) {
    const row = [];
    for (let j = 0; j <= NP; j++) {
      const ph = -Math.PI + (j / NP) * TAU;
      const y0 = yMin(ph) + (noise3(j * 0.5, seed, 0) * 0.05);
      const y = lerp(y0, 1, Math.pow(i / NT, 0.9));
      const th = Math.acos(clamp(-y, -1, 1));
      const d = dirHead(Math.min(th, Math.PI - 0.002), ph);
      const p = headShape(d, who, style);
      const bump = style === 'dead' || style === 'toon' ? 1 : 1 + noise3(ph * 9 + seed, i * 0.25, 0) * 0.018;
      const grow = (i === 0 ? 1.015 : k * bump);
      row.push(headWorld(S, p, grow));
    }
    grid.push(row);
  }
  mb.sheet(grid, { id: 1, flip: true });
}

// the fringe as one mass with a ragged lower edge, the way hair is drawn
function fringe(mb, S, style, o) {
  const NP = 72, NT = 10;
  const grid = [];
  const sway = o.sway;
  for (let i = 0; i <= NT; i++) {
    const k = i / NT;
    const row = [];
    for (let j = 0; j <= NP; j++) {
      const s = j / NP;
      const ph = lerp(o.from, o.to, s);
      const c = s * o.clumps + 0.17;
      const n = Math.floor(c), tooth = 1 - Math.abs((c - n) - 0.5) * 2;
      const side = smooth((Math.abs(ph) - 0.72) / 0.4);
      const tip = lerp(o.hi(s), o.lo(s) - hash2(n, o.seed) * 0.13, Math.pow(tooth, 1.7)) - side * o.sides;
      const y = lerp(0.97, tip, k);
      const p = headShape(dirHead(Math.acos(clamp(-y, -1, 1)), ph), S.who, style);
      const grow = 1.095 + 0.075 * Math.sin(Math.PI * k * 0.85) + tooth * 0.03 * k;
      let q = headWorld(S, p, grow);
      q = V.mad(q, sway, k * k * 0.4);
      q = V.mad(q, [-0.01, 0, -0.004], k * k * (1 + Math.sin(o.t * 5 + ph * 4)));
      row.push(q);
    }
    grid.push(row);
  }
  mb.sheet(grid, { id: 1, flip: true });
}

function buildHair(m, S, style, t, past) {
  const who = S.who, B = S.B, R0 = S.R0;
  const hm = m(who === 'A' ? 'hair' : 'hairB');
  hairCap(hm, S, style, style === 'dead' ? 1.04 : 1.085, who === 'A' ? 3 : 8);
  const simple = style === 'dead', toon = style === 'toon', grim = style === 'grim';
  const at = (p, k = 1) => headWorld(S, p, k);
  const wind = Math.sin(t * 4.3) * 0.5 + Math.sin(t * 7.1) * 0.3;
  const lag = (tau) => V.sub(past(tau).headC, S.headC);
  const sway = lag(0.1);
  const lock = (pts, w, th, id = 2, flex = 1) => {
    const world = pts.map((p, i) => {
      const u = i / (pts.length - 1);
      let q = at(p);
      q = V.mad(q, sway, u * u * 0.55 * flex);
      q = V.mad(q, [-0.014, 0, -0.006], u * u * (1 + wind) * flex);
      return q;
    });
    strand(hm, world, w.map((v) => v * R0), th.map((v) => v * R0), { id, n: 10, sides: 6, side: S.hr });
  };
  if (who === 'A') {
    if (toon) {
      for (const [z, y1, x1] of [[-0.55, 0.4, 0.8], [-0.12, 0.34, 0.98], [0.34, 0.46, 0.9]]) lock([[0.4, 1.02, z * 0.6], [1.0, 0.82, z], [x1, y1, z * 1.35]], [0.34, 0.26, 0.01], [0.14, 0.12, 0.01]);
    } else if (simple) {
      lock([[0.5, 0.98, 0.0], [0.96, 0.6, -0.2], [0.96, 0.28, -0.34]], [0.1, 0.08, 0.01], [0.04, 0.03, 0.01]);
    } else {
      const r = RNG(61);
      fringe(hm, S, style, { from: -1.2, to: 1.2, clumps: grim ? 8 : 6, seed: 5, sway, t, sides: 0.5, hi: (u) => 0.42, lo: (u) => 0.2 - 0.12 * Math.exp(-(((u - 0.53) / 0.07) ** 2)) });
      for (const z of [-0.46, 0.06, 0.52]) lock([[0.5, 0.98, z * 0.6], [1.02, 0.66, z * 0.9], [1.06, 0.36, z * 1.04 + 0.04], [0.98, 0.06, z * 1.1 - 0.02]], [0.075, 0.09, 0.06, 0.003], [0.03, 0.028, 0.018, 0.002], 2, 1.6);
      for (let i = 0; i < 6; i++) {
        const z = (r() - 0.5) * 1.5;
        lock([[0.3, 1.06, z * 0.5], [0.8, 1.0, z * 0.9], [1.12, 0.62 + r() * 0.2, z * 1.2], [1.14, 0.3 + r() * 0.3, z * 1.34]], [0.035, 0.034, 0.022, 0.003], [0.018, 0.016, 0.01, 0.002], 2, 2.6);
      }
      for (const s of [-1, 1]) {
        lock([[0.42, 0.72, s * 0.7], [0.62, 0.1, s * 0.92], [0.5, -0.62, s * 0.88], [0.42, -1.42, s * 0.8]], [0.13, 0.12, 0.07, 0.004], [0.05, 0.045, 0.026, 0.002], 4, 2.2);
        lock([[0.2, 0.8, s * 0.76], [0.18, 0.12, s * 0.99], [0.0, -0.58, s * 0.86]], [0.17, 0.12, 0.004], [0.06, 0.04, 0.002], 3, 1.4);
      }
      for (let i = 0; i < 7; i++) {
        const z = (i / 6 - 0.5) * 1.5;
        lock([[-0.6, 0.3, z * 0.9], [-0.92, -0.24, z], [-0.82 - r() * 0.2, -0.86 - r() * 0.2, z * 0.86]], [0.2, 0.15, 0.004], [0.08, 0.05, 0.002], 3, 1.5);
      }
    }
    // the tail tied high at the crown, bound with red cord
    const root = (tau) => headWorld(past(tau), [-0.72, 0.72, 0]);
    const dir0 = V.norm(V.add(V.mul(S.hf, -1), V.mul(S.hu, 0.65)));
    const col = (p) => V.dist(p, S.headC) < R0 * 1.2 ? V.mad(S.headC, V.norm(V.sub(p, S.headC)), R0 * 1.2) : pushOut(p, S.waist, S.neck, 0.15);
    const L = simple ? 0.03 : toon ? 0.038 : 0.05;
    const main = chain(root, t, 9, L, { dir0, stiff: 2.6, grav: 1, wind: backWind(S), windK: 0.75 + S.P.flare, seed: 1, collide: col, flutter: 0.2 });
    strand(hm, main, simple ? [0.022, 0.016, 0.004] : toon ? [0.06, 0.07, 0.003] : [0.034, 0.048, 0.034, 0.003], simple ? [0.022, 0.016, 0.004] : [0.026, 0.028, 0.02, 0.002], { id: 5, n: 18, sides: 10 });
    if (!simple && !toon) {
      for (let k = 0; k < (grim ? 7 : 4); k++) {
        const side = ((k % 3) - 1) * 0.6, lift = (k % 2) - 0.5;
        const c = chain(root, t, 8, L * (0.85 + (k % 4) * 0.12), { dir0: V.norm(V.add(dir0, V.add(V.mul(S.hr, side), V.mul(S.hu, lift * 0.6)))), stiff: 2.2, wind: backWind(S), windK: 0.7 + S.P.flare + k * 0.06, seed: 4 + k, collide: col, flutter: 0.34 });
        strand(hm, c, [0.014, 0.016, 0.01, 0.001], [0.008, 0.008, 0.005, 0.001], { id: 6, n: 14 });
      }
    }
    const cm = m('cord');
    const tie = curve3(main, 18);
    cm.loft([tie[1], tie[2], tie[3]], () => [R0 * 0.34, R0 * 0.3], { id: 1, sides: 12, cap0: 0.3, cap1: 0.3 });
    for (let k = 0; k < 2; k++) {
      const c = chain((tau) => V.mad(headWorld(past(tau), [-0.92, 0.78, 0]), S.hr, (k - 0.5) * 0.05), t, 11, simple ? 0.026 : 0.043, { dir0: V.norm(V.add(dir0, V.mul(S.hr, (k - 0.5) * 1.2))), stiff: 1.4, wind: backWind(S), windK: 1.25 + S.P.flare, grav: 0.8, seed: 12 + k * 5, flutter: 0.5, collide: col });
      strand(cm, c, toon ? [0.014, 0.012, 0.01] : [0.007, 0.0065, 0.005], toon ? [0.012, 0.01, 0.008] : [0.0045, 0.004, 0.003], { id: 2 + k, n: 22, sides: 6 });
    }
  } else {
    const pm = m('pony');
    if (!simple && !toon) {
      fringe(hm, S, style, { from: -1.05, to: 1.15, clumps: grim ? 6 : 5, seed: 23, sway, t, sides: 0.42, hi: (u) => 0.58 - u * 0.14, lo: (u) => 0.46 - u * 0.3 });
      for (const [z, len] of [[-0.66, 0.7], [-0.5, 0.35], [0.7, 0.5], [0.14, 0.2]]) {
        lock([[0.48, 0.99, z * 0.4], [0.98, 0.68, z * 0.82], [1.0 - Math.abs(z) * 0.4, 0.26, z * 1.14], [0.9 - Math.abs(z) * 0.5, 0.2 - len * 0.82, z * 1.18]], [0.1, 0.12, 0.08, 0.004], [0.05, 0.045, 0.028, 0.002], 4, 2);
      }
      for (const s of [-1, 1]) lock([[0.3, 0.5, s * 0.88], [0.34, -0.1, s * 0.94], [0.26, -0.62, s * 0.88]], [0.09, 0.07, 0.003], [0.035, 0.025, 0.002], 5, 1.6);
    } else if (toon) {
      lock([[0.5, 1.0, -0.1], [1.05, 0.78, -0.3], [1.0, 0.4, -0.62]], [0.26, 0.2, 0.01], [0.12, 0.1, 0.01]);
    }
    if (S.P.tail > 0.5 || S.P.tailDrop > 0) {
      // once cut, the tail leaves the head and drops
      const drop = S.P.tail > 0.5 ? 0 : S.P.tailDrop;
      const root = (tau) => { const p = headWorld(past(tau), [-0.5, 0.96, 0]); if (!drop) return p; const y = Math.max(groundY3(p[0], p[2]) + 0.05, p[1] - 2.2 * drop * drop - 0.25 * drop); return [p[0] + 0.35 * drop, y, p[2] + 0.12 * drop]; };
      const dir0 = V.norm(V.add(V.mul(S.hf, -0.75), V.mul(S.hu, 1)));
      const col = (p) => { let q = V.dist(p, S.headC) < R0 * 1.28 ? V.mad(S.headC, V.norm(V.sub(p, S.headC)), R0 * 1.28) : p; return pushOut(q, S.waist, S.neck, 0.19); };
      const L = simple ? 0.04 : toon ? 0.045 : 0.072;
      // a cut tail never sinks into the ground: it lands and lies there as a length of hair
      const lie = (pts, off) => {
        if (!drop) return pts;
        const land = clamp((drop - 0.4) / 0.25), r0 = root(0);
        return pts.map((q, i) => {
          const x = r0[0] + i * L * 0.95, z = r0[2] + Math.sin(i * 0.75 + off * 9) * 0.035 + off * i * 0.09;
          const v = V.lerp(q, [x, groundY3(x, z) + 0.075, z], land);
          v[1] = Math.max(v[1], groundY3(v[0], v[2]) + 0.055);
          return v;
        });
      };
      const main = lie(chain(root, t, 11, L, { dir0, stiff: 1.9, grav: 1, wind: backWind(S), windK: 0.7 + S.P.flare, seed: 31, collide: col, flutter: 0.14, tau: 0.22 }), 0);
      pm.ball(V.mad(root(0), dir0, 0.015), [R0 * 0.34, R0 * 0.3, R0 * 0.34], { id: 1 });
      strand(pm, main, simple ? [0.03, 0.04, 0.003] : toon ? [0.05, 0.095, 0.003] : [0.04, 0.068, 0.052, 0.004], simple ? [0.03, 0.04, 0.003] : [0.034, 0.054, 0.038, 0.003], { id: 2, n: 22, sides: 12 });
      if (!simple && !toon) {
        for (let k = 0; k < (grim ? 8 : 5); k++) {
          const c = chain(root, t, 10, L * (0.92 + (k % 3) * 0.09), { dir0: V.norm(V.add(dir0, V.add(V.mul(S.hr, ((k % 3) - 1) * 0.3), V.mul(S.hf, (k % 2) * -0.3)))), stiff: 1.7, wind: backWind(S), windK: 0.72 + S.P.flare + k * 0.035, seed: 31 + k * 0.4, collide: col, flutter: 0.2, tau: 0.22 });
          strand(pm, lie(c, (k - 2) * 0.1), [0.022, 0.032, 0.02, 0.001], [0.014, 0.018, 0.01, 0.001], { id: 2, n: 18 });
        }
      }
      const tie = curve3(main, 22);
      m('cord').loft([tie[1], tie[2]], () => [R0 * 0.36, R0 * 0.33], { id: 1, sides: 12, cap0: 0.2, cap1: 0.2 });
    }
  }
}

// ---------------------------------------------------------------- hands, feet, sword
function buildHand(m, S, wrist, elbow, gripAxis, role, style, side) {
  const k = S.who === 'B' ? 1.18 : 1;
  const fwdA = V.norm(V.sub(wrist, elbow));
  const mb = m(role);
  if (style === 'toon') {
    const c = V.mad(wrist, fwdA, 0.018);
    const mm = m('inner');
    mm.ball(c, [0.052 * k, 0.052 * k, 0.052 * k], { id: 2 + side, lat: 12, lon: 16 });
    const across = V.norm(V.cross(fwdA, gripAxis || S.up));
    for (let i = -1; i <= 1; i++) {
      const a = V.add(V.mad(c, fwdA, 0.03), V.mul(across, i * 0.028));
      strand(mm, [a, V.add(a, V.add(V.mul(fwdA, 0.03), V.mul(across, i * 0.012))), V.add(a, V.add(V.mul(fwdA, gripAxis ? 0.02 : 0.055), V.mul(across, i * 0.02)))], [0.017, 0.017, 0.015], [0.017, 0.017, 0.015], { id: 3 + side, n: 6 });
    }
    mm.loft([V.mad(wrist, fwdA, -0.035), V.mad(wrist, fwdA, -0.005)], (u) => [0.034 * k + u * 0.006, 0.034 * k + u * 0.006], { id: 4, sides: 14, cap0: 0.2, cap1: 0.2 });
    return;
  }
  if (style === 'dead') { mb.ball(V.mad(wrist, fwdA, 0.012), [0.03 * k, 0.03 * k, 0.03 * k], { id: 1 + side }); return; }
  const axis = gripAxis ? V.norm(gripAxis) : V.norm(V.cross(fwdA, S.fwd));
  let knuck = V.sub(fwdA, V.mul(axis, V.dot(fwdA, axis)));
  knuck = V.len(knuck) < 0.2 ? S.fwd : V.norm(knuck);
  const across = V.norm(V.cross(axis, knuck));
  const palm = V.mad(wrist, fwdA, 0.008);
  mb.ball(V.mad(palm, across, 0.012 * side * -1), [0.034 * k, 0.04 * k, 0.026 * k], { id: 1 + side, frame: [knuck, axis, across], lat: 8, lon: 10 });
  for (let i = 0; i < 4; i++) {
    const along3 = (i - 1.5) * 0.0175 * k;
    const base = V.add(palm, V.add(V.mul(axis, along3), V.mul(knuck, 0.024 * k)));
    if (gripAxis) {
      strand(mb, [base, V.add(base, V.add(V.mul(knuck, 0.014 * k), V.mul(across, 0.016 * side * k))), V.add(base, V.add(V.mul(knuck, -0.002), V.mul(across, 0.036 * side * k))), V.add(base, V.add(V.mul(knuck, -0.024 * k), V.mul(across, 0.03 * side * k)))],
        [0.0098 * k, 0.0095 * k, 0.0085 * k], [0.0098 * k, 0.0095 * k, 0.0085 * k], { id: 3 + (i % 2), n: 9, sides: 6 });
    } else {
      const spread = (i - 1.5) * 0.006;
      strand(mb, [base, V.add(base, V.add(V.mul(knuck, 0.03 * k), V.mul(axis, spread))), V.add(base, V.add(V.mul(knuck, 0.054 * k), V.add(V.mul(axis, spread * 2), V.mul(across, 0.012 * side))))],
        [0.0095 * k, 0.0085 * k, 0.007 * k], [0.0095 * k, 0.0085 * k, 0.007 * k], { id: 3 + (i % 2), n: 6, sides: 6 });
    }
  }
  const tb = V.add(palm, V.add(V.mul(axis, 0.035 * k), V.mul(across, 0.006 * side)));
  strand(mb, [tb, V.add(tb, V.add(V.mul(knuck, 0.022 * k), V.mul(across, 0.022 * side))), V.add(tb, V.add(V.mul(knuck, 0.026 * k), V.mul(across, 0.038 * side)))], [0.013 * k, 0.011 * k, 0.008 * k], [0.013 * k, 0.011 * k, 0.008 * k], { id: 5, n: 8, sides: 6 });
}

function buildSword(m, S, style, t) {
  const who = S.who, B = S.B, P = S.P;
  if (P.noSword) return;
  const { guard, dir, flat, edge, len } = S.sword;
  const toon = style === 'toon', dead = style === 'dead';
  const grip = m(who === 'A' ? 'grip' : 'grip2');
  const g0 = V.mad(guard, dir, -B.grip);
  grip.loft([g0, V.lerp(g0, guard, 0.5), guard], (u) => [(toon ? 0.027 : dead ? 0.015 : 0.0165) * (1 + Math.sin(u * Math.PI) * -0.1), toon ? 0.022 : 0.0135], { id: 1, sides: 12, side: edge, cap0: 0.4, cap1: 0 });
  if (!dead) {
    m('guard').loft([V.mad(g0, dir, -0.018), V.mad(g0, dir, 0.006)], () => [0.021 * (toon ? 1.5 : 1), 0.018 * (toon ? 1.5 : 1)], { id: 2, sides: 12, side: edge, cap0: 0.6, cap1: 0.2 });
  }
  const gr = (who === 'B' ? 0.052 : 0.046) * (toon ? 1.4 : 1);
  m('guard').loft([V.mad(guard, dir, -0.006), V.mad(guard, dir, 0.007)], () => [gr, gr * 0.86], { id: 1, sides: 24, side: edge, cap0: 0.12, cap1: 0.12 });
  // the blade: gently curved, or limp as a noodle when the cartoon takes hold
  const blade = (P.sheath ? Math.min(len, len * (1 - P.noto) + 0.0) : len);
  if (blade < 0.02) return;
  const sori = dead ? 0 : (who === 'B' ? 0.045 : 0.028);
  const N = 40;
  const path = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    let p = V.mad(guard, dir, 0.008 + u * blade);
    p = V.mad(p, edge, -sori * u * u);
    if (P.bend || P.wob) {
      const k = u * u;
      p = V.mad(p, [0, -1, 0], P.bend * 0.52 * k * len);
      p = V.mad(p, dir, -P.bend * 0.18 * k * u * len);
      p = V.mad(p, flat, Math.sin(u * 8 - t * 34) * P.wob * 0.11 * u);
      p = V.mad(p, edge, Math.sin(u * 5.5 - t * 27) * P.wob * 0.07 * u);
    }
    path.push(p);
  }
  const w = (who === 'B' ? 0.021 : 0.0175) * (toon ? 1.7 : 1);
  const taperTip = (u) => (u > 0.93 ? Math.max(0.04, 1 - ((u - 0.93) / 0.07) ** 1.6) : 1);
  m('steel').loft(path, (u) => [w * (1 - u * 0.2) * taperTip(u), (dead ? 0.006 : toon ? 0.009 : 0.0048) * (1 - u * 0.35) * taperTip(u)], { id: 1, sides: dead ? 8 : 8, side: edge, cap0: 0, cap1: 0.3 });
  if (!toon && !dead) m('guard').loft([V.mad(guard, dir, 0.006), V.mad(guard, dir, 0.045)], () => [w * 1.14, 0.0068], { id: 3, sides: 10, side: edge, cap0: 0, cap1: 0.1 });
}

function buildScabbard(m, S, style) {
  const { mouth, scabDir, B } = S;
  const L = B.blade + 0.035;
  const side = V.norm(V.cross(scabDir, S.right));
  const pts = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(V.mad(V.mad(mouth, scabDir, u * L), side, 0.028 * u * u)); }
  const k = style === 'toon' ? 1.45 : style === 'dead' ? 0.8 : 1;
  m('sheath').loft(pts, (u) => [(0.023 - u * 0.006) * k, (0.016 - u * 0.004) * k], { id: 1, sides: 12, cap0: 0.15, cap1: 0.7, side: S.up });
  m('guard').loft([pts[0], V.lerp(pts[0], pts[1], 0.5)], () => [0.025 * k, 0.018 * k], { id: 2, sides: 12, side: S.up, cap0: 0.2, cap1: 0.2 });
  m('cord').loft([pts[2], V.lerp(pts[2], pts[3], 0.45)], () => [0.026 * k, 0.019 * k], { id: 3, sides: 12, side: S.up, cap0: 0.2, cap1: 0.2 });
}

// ---------------------------------------------------------------- bodies
function torsoLoft(mb, S, rx, ry, o = {}) {
  const pts = [V.mad(S.hip, S.up, -0.065), V.mad(S.hip, S.up, 0.03), S.waist, S.chest, V.mad(S.neck, S.up, -0.045), V.mad(S.neck, S.up, 0.012)];
  const path = curve3(pts, 36);
  const grim = o.style === 'grim';
  mb.loft(path, (u, a) => {
    const f = grim ? 1 + noise3(u * 9, a * 2.4, 2) * 0.06 : 1;
    return [along(rx, u) * f + (o.grow || 0), along(ry, u) * f + (o.grow || 0)];
  }, { id: o.id || 1, sides: 40, side: S.right, cap0: o.cap0 ?? 0.7, cap1: o.cap1 ?? 0.6, skip: o.skip, arc: o.arc });
}

// a ring that stops short of closing across the chest
const openFront = (gap) => [Math.PI / 2 + gap, Math.PI / 2 + TAU - gap];
// sloping shoulders, so the arms grow out of the body
function yoke(mb, S, r) {
  const mid = V.add(V.mad(S.neck, S.up, -0.048), V.mul(S.fwd, -0.022));
  mb.loft(curve3([V.lerp(S.shL, mid, 0.04), V.lerp(S.shL, mid, 0.55), mid, V.lerp(S.shR, mid, 0.55), V.lerp(S.shR, mid, 0.04)], 20), (u) => { const v = along(r, u); return [v, v * 0.9]; }, { id: 2, sides: 20, cap0: 1, cap1: 1, side: S.fwd });
}
const limb = (mb, pts, radii, o = {}) => {
  const path = curve3(pts, o.n || 14);
  mb.loft(path, (u, a) => {
    let r = along(radii, u);
    if (o.folds) r *= 1 + noise3(u * 11 + o.seed, a * 2.2, o.seed) * o.folds;
    if (o.pleat) r *= 1 + Math.sin(a * 9) * o.pleat * smooth(u * 1.6);
    if (o.muscle) r *= 1 + Math.max(0, Math.sin(u * Math.PI * 2)) * o.muscle;
    return [r, r * (o.flat || 1)];
  }, { id: o.id || 1, sides: o.sides || 18, cap0: o.cap0 ?? 1, cap1: o.cap1 ?? 1 });
};
const bent = (a, j, e, k = 0.12) => [a, V.lerp(a, j, 1 - k), V.lerp(V.lerp(a, j, 1 - k), V.lerp(j, e, k), 0.5), V.lerp(j, e, k), e];

function skirt(m, S, style, t, past) {
  const who = S.who;
  const mb = m(who === 'A' ? 'coat' : 'top');
  const panels = who === 'A' ? [[0.2, 1.45], [1.7, 2.95], [3.3, 4.55], [4.86, 6.1]] : [[3.5, 4.5], [4.9, 5.9]];
  const long = who === 'A' ? (style === 'toon' ? 0.068 : style === 'dead' ? 0.056 : 0.088) : 0.062;
  const caps = [[S.hipR, S.legR.j, 0.132], [S.hipL, S.legL.j, 0.132], [S.legR.j, S.legR.e, 0.1], [S.legL.j, S.legL.e, 0.1]];
  const collide = (p) => { for (const [a, b, r] of caps) p = pushOut(p, a, b, r); return p; };
  panels.forEach(([a0, a1], k) => {
    const cols = [];
    for (let c = 0; c <= 4; c++) {
      const th = lerp(a0, a1, c / 4);
      const radial = V.add(V.mul(S.right, Math.cos(th)), V.mul(S.fwd, Math.sin(th)));
      const anchor = (tau) => { const s = past(tau); return V.add(V.mad(s.hip, s.up, 0.075), V.add(V.mul(s.right, Math.cos(th) * 0.128), V.mul(s.fwd, Math.sin(th) * 0.098))); };
      cols.push(chain(anchor, t, 5, long, { dir0: V.norm(V.add([0, -1, 0], V.mul(radial, 0.55))), stiff: 3.2, grav: 1, wind: backWind(S), windK: 0.34 + S.P.flare * 0.8, drag: 0.55, seed: k * 3 + c * 0.7, flutter: 0.1 + S.P.flare * 0.2, collide }));
    }
    const grid = [];
    for (let i = 0; i <= 5; i++) grid.push(cols.map((col) => col[i]));
    mb.sheet(grid, { id: 2 + (k % 2), flip: true });
  });
}

function buildBodyA(m, S, style, t, past) {
  const B = S.B, toon = style === 'toon', dead = style === 'dead', grim = style === 'grim';
  const folds = grim ? 0.13 : style === 'saku' || style === 'paint' || style === 'ink' ? 0.05 : 0;
  if (dead) {
    torsoLoft(m('coat'), S, [0.092, 0.1, 0.085, 0.092, 0.08, 0.04], [0.07, 0.076, 0.065, 0.07, 0.062, 0.035]);
    m('sash').loft([V.mad(S.waist, S.up, -0.02), V.mad(S.waist, S.up, 0.02)], () => [0.092, 0.072], { id: 1, sides: 24, side: S.right, cap0: 0.1, cap1: 0.1 });
  } else {
    torsoLoft(m('inner'), S, [0.105, 0.118, 0.096, 0.128, 0.11, 0.05], [0.082, 0.09, 0.075, 0.1, 0.08, 0.042], { style });
    torsoLoft(m('coat'), S, toon ? [0.11, 0.13, 0.12, 0.14, 0.118, 0.06] : [0.12, 0.132, 0.104, 0.144, 0.126, 0.064], toon ? [0.095, 0.115, 0.105, 0.115, 0.095, 0.05] : [0.098, 0.105, 0.083, 0.117, 0.096, 0.055], { style, id: 2, cap0: 0, cap1: 0, arc: (u) => openFront(Math.max(0, u - 0.54) * 1.45) });
    // high collar, open at the throat
    m('coat').loft([V.mad(S.neck, S.up, -0.015), V.mad(S.neck, S.up, 0.055)], (u) => [0.064 + u * 0.008, 0.056 + u * 0.01], { id: 3, sides: 26, side: S.right, cap0: 0, cap1: 0, skip: (u, a) => Math.abs(a - Math.PI / 2) < 0.75 });
    yoke(m('coat'), S, [0.05, 0.056, 0.05, 0.056, 0.05]);
    // sash, knot and its two ends
    m('sash').loft([V.mad(S.waist, S.up, -0.045), V.mad(S.waist, S.up, 0.042)], () => [0.116, 0.095], { id: 1, sides: 28, side: S.right, cap0: 0, cap1: 0 });
    const knot = (s) => V.add(V.add(s.waist, V.mul(s.fwd, 0.095)), V.mul(s.right, -0.062));
    m('sash').ball(knot(S), [0.03, 0.026, 0.03], { id: 2, lat: 8, lon: 10 });
    for (let k = 0; k < 2; k++) {
      const c = chain((tau) => knot(past(tau)), t, 6, 0.052, { dir0: [0, -1, 0], stiff: 2, wind: backWind(S), windK: 0.6 + S.P.flare, seed: 50 + k * 9, flutter: 0.3, collide: (p) => pushOut(pushOut(p, S.hipL, S.legL.j, 0.11), S.hipR, S.legR.j, 0.11) });
      m('sash').ribbon(c, (u) => 0.04 * (1 - u * 0.35), () => V.add(S.right, V.mul(S.fwd, k - 0.5)), { id: 3 + k });
    }
    skirt(m, S, style, t, past);
  }
  for (const [side, sh, arm] of [[0, S.shR, S.armR], [1, S.shL, S.armL]]) {
    const wrist = arm.e, elbow = arm.j;
    if (toon) {
      limb(m('coat'), [sh, elbow, V.lerp(elbow, wrist, 0.6)], [0.044, 0.036, 0.04], { id: 4 + side });
      limb(m('skin'), [V.lerp(elbow, wrist, 0.55), wrist], [0.024, 0.022], { id: 4 + side });
    } else if (dead) {
      limb(m('coat'), [sh, elbow, V.lerp(elbow, wrist, 0.4)], [0.026, 0.022, 0.021], { id: 4 + side });
      limb(m('skin'), [V.lerp(elbow, wrist, 0.35), wrist], [0.016, 0.015], { id: 4 + side });
    } else {
      limb(m('coat'), bent(sh, elbow, V.lerp(elbow, wrist, 0.36)), [0.048, 0.05, 0.051, 0.058, 0.066], { id: 4 + side, folds, seed: side * 3, cap0: 0.5, cap1: 0 });
      limb(m('wrap'), [V.lerp(elbow, wrist, 0.12), V.lerp(elbow, wrist, 0.6), wrist], [0.039, 0.033, 0.026], { id: 6 + side, cap1: 0.2, muscle: grim ? 0.12 : 0 });
    }
    const holding = !S.P.noSword && (side === 0 || S.P.two > 0.5 || S.P.sheath);
    buildHand(m, S, wrist, elbow, holding ? (side === 1 && S.P.sheath ? S.scabDir : S.sword.dir) : null, 'skin', style, side === 0 ? 1 : -1);
  }
  for (const [side, hip, leg] of [[0, S.hipR, S.legR], [1, S.hipL, S.legL]]) {
    const knee = leg.j, ank = leg.e;
    const toe = V.norm(V.add(S.R([1, 0, side ? -0.2 : 0.2]), [0, 0, 0]));
    const sole = V.mad(ank, [0, 1, 0], -0.04);
    if (toon) {
      limb(m('trouser'), [hip, knee, ank], [0.042, 0.034, 0.03], { id: 1 + side });
      m('boot').ball(V.mad(V.mad(sole, toe, 0.05), [0, 1, 0], 0.012), [0.105, 0.058, 0.07], { id: 1 + side, frame: [toe, [0, 1, 0], V.cross(toe, [0, 1, 0])], lat: 12, lon: 16 });
    } else if (dead) {
      limb(m('trouser'), [hip, knee, ank], [0.027, 0.022, 0.02], { id: 1 + side });
      m('boot').ball(V.mad(sole, toe, 0.045), [0.062, 0.032, 0.038], { id: 1 + side, frame: [toe, [0, 1, 0], V.cross(toe, [0, 1, 0])] });
    } else {
      limb(m('trouser'), bent(hip, knee, V.lerp(knee, ank, 0.38)), [0.092, 0.07, 0.062, 0.064, 0.058], { id: 1 + side, folds, seed: 7 + side * 3, cap1: 0.2 });
      limb(m('boot'), [V.lerp(knee, ank, 0.26), V.lerp(knee, ank, 0.62), ank], [0.056, 0.048, 0.04], { id: 1 + side, cap0: 0.15, muscle: grim ? 0.08 : 0 });
      m('guard').loft([V.lerp(knee, ank, 0.25), V.lerp(knee, ank, 0.31)], () => [0.059, 0.059], { id: 4, sides: 18, cap0: 0.1, cap1: 0.1 });
      strand(m('boot'), [V.mad(ank, [0, 1, 0], -0.008), V.mad(sole, toe, 0.055), V.mad(V.mad(sole, toe, 0.125), [0, 1, 0], -0.006)], [0.044, 0.045, 0.028], [0.044, 0.033, 0.02], { id: 3 + side, n: 8, sides: 14 });
      m('sheath').ball(V.mad(V.mad(sole, toe, 0.052), [0, 1, 0], -0.026), [0.095, 0.016, 0.047], { id: 5, frame: [toe, [0, 1, 0], V.cross(toe, [0, 1, 0])] });
    }
  }
}

function buildBodyB(m, S, style, t, past) {
  const B = S.B, toon = style === 'toon', dead = style === 'dead', grim = style === 'grim';
  const folds = grim ? 0.13 : style === 'saku' || style === 'paint' || style === 'ink' ? 0.05 : 0;
  if (dead) {
    torsoLoft(m('top'), S, [0.11, 0.115, 0.095, 0.11, 0.095, 0.048], [0.08, 0.085, 0.075, 0.085, 0.07, 0.04]);
  } else {
    torsoLoft(m('skin'), S, [0.12, 0.13, 0.118, 0.158, 0.145, 0.066], [0.088, 0.095, 0.085, 0.118, 0.1, 0.055], { style });
    torsoLoft(m('top'), S, [0.142, 0.15, 0.136, 0.18, 0.17, 0.088], [0.11, 0.115, 0.102, 0.137, 0.12, 0.076], { style, id: 2, cap0: 0, cap1: 0, arc: (u) => openFront(Math.max(0, u - 0.36) * 1.2) });
    yoke(m('top'), S, [0.072, 0.076, 0.062, 0.076, 0.072]);
    // the dark bands of the crossed collar
    for (const s of [-1, 1]) {
      const at3 = (h, x, f) => V.add(V.add(V.mad(S.hip, S.up, B.torso * h), V.mul(S.right, x)), V.mul(S.fwd, f));
      m('sash2').ribbon(curve3([at3(0.98, s * 0.062, 0.062), at3(0.8, s * 0.07, 0.137), at3(0.58, s * 0.03, 0.145), at3(0.34, -s * 0.035, 0.115)], 14), () => 0.038, () => S.right, { id: 3 + (s > 0) });
    }
  }
  m('sash2').loft([V.mad(S.waist, S.up, -0.062), V.mad(S.waist, S.up, 0.034)], () => (dead ? [0.108, 0.084] : [0.15, 0.115]), { id: 1, sides: 28, side: S.right, cap0: 0, cap1: 0 });
  if (!dead) {
    const knot = (s) => V.add(V.add(s.waist, V.mul(s.fwd, 0.11)), V.mul(s.right, 0.05));
    m('sash2').ball(knot(S), [0.034, 0.028, 0.034], { id: 2 });
    for (let k = 0; k < 2; k++) {
      const c = chain((tau) => knot(past(tau)), t, 6, 0.072, { dir0: [0, -1, 0], stiff: 2.4, wind: backWind(S), windK: 0.4 + S.P.flare, seed: 70 + k * 9, flutter: 0.22, collide: (p) => pushOut(pushOut(p, S.hipL, S.legL.j, 0.15), S.hipR, S.legR.j, 0.15) });
      m('sash2').ribbon(c, (u) => 0.052, () => V.add(S.right, V.mul(S.fwd, k - 0.5)), { id: 3 + k });
    }
    // seat of the hakama
    m('hakama').loft(curve3([V.mad(S.hip, S.up, -0.17), V.mad(S.hip, S.up, -0.03), V.mad(S.waist, S.up, -0.04)], 8), (u, a) => { const f = 1 + Math.sin(a * 11) * 0.035; return [along([0.15, 0.165, 0.147], u) * f, along([0.115, 0.125, 0.11], u) * f]; }, { id: 3, sides: 44, side: S.right, cap0: 0.4, cap1: 0 });
  }
  for (const [side, sh, arm] of [[0, S.shR, S.armR], [1, S.shL, S.armL]]) {
    const wrist = arm.e, elbow = arm.j;
    if (toon) {
      limb(m('top'), [sh, elbow, V.lerp(elbow, wrist, 0.5)], [0.052, 0.044, 0.062], { id: 4 + side, cap1: 0.2 });
      limb(m('skin'), [V.lerp(elbow, wrist, 0.4), wrist], [0.027, 0.025], { id: 4 + side });
    } else if (dead) {
      limb(m('top'), [sh, elbow, V.lerp(elbow, wrist, 0.4)], [0.03, 0.026, 0.025], { id: 4 + side });
      limb(m('skin'), [V.lerp(elbow, wrist, 0.35), wrist], [0.018, 0.017], { id: 4 + side });
    } else {
      limb(m('top'), bent(sh, elbow, V.lerp(elbow, wrist, 0.44)), [0.064, 0.07, 0.082, 0.09, 0.1], { id: 4 + side, folds: folds * 1.2, seed: 5 + side, cap0: 0.5, cap1: 0 });
      // the hanging bag of the sleeve
      const a0 = V.lerp(sh, elbow, 0.5), a1 = V.lerp(elbow, wrist, 0.42);
      const lagv = V.sub(past(0.09).armR.j, S.armR.j);
      const grid = [];
      for (let i = 0; i <= 4; i++) {
        const k = i / 4;
        const row = [];
        for (let j = 0; j <= 6; j++) {
          const u = j / 6;
          const p = u < 0.55 ? V.lerp(a0, elbow, u / 0.55) : V.lerp(elbow, a1, (u - 0.55) / 0.45);
          const drop = k * (0.07 + 0.16 * Math.sin(Math.PI * clamp(u * 0.85 + 0.1)));
          row.push([p[0] + lagv[0] * k * 0.7 - k * 0.025 * (1 + Math.sin(t * 6 + u * 4)), p[1] - drop + lagv[1] * k * 0.5, p[2] + lagv[2] * k * 0.7]);
        }
        grid.push(row);
      }
      m('top').sheet(grid, { id: 6 + side });
      limb(m('skin'), [V.lerp(elbow, wrist, 0.2), V.lerp(elbow, wrist, 0.55), wrist], [0.047, 0.04, 0.03], { id: 4 + side, muscle: grim ? 0.2 : 0.06 });
      m('wrap').loft([V.lerp(elbow, wrist, 0.62), V.lerp(elbow, wrist, 0.96)], (u) => [0.042 - u * 0.008, 0.042 - u * 0.008], { id: 1 + side, sides: 18, cap0: 0.1, cap1: 0.1 });
    }
    const holding = !S.P.noSword && (side === 0 || S.P.two > 0.5);
    buildHand(m, S, wrist, elbow, holding ? S.sword.dir : null, 'skin', style, side === 0 ? 1 : -1);
  }
  for (const [side, hip, leg] of [[0, S.hipR, S.legR], [1, S.hipL, S.legL]]) {
    const knee = leg.j, ank = leg.e;
    const toe = S.R(V.norm([1, 0, side ? -0.24 : 0.24]));
    const sole = V.mad(ank, [0, 1, 0], -0.048);
    const frame = [toe, [0, 1, 0], V.cross(toe, [0, 1, 0])];
    if (toon) {
      limb(m('hakama'), [hip, knee, V.lerp(knee, ank, 0.75)], [0.07, 0.07, 0.092], { id: 1 + side, cap1: 0.15 });
      limb(m('skin'), [V.lerp(knee, ank, 0.7), ank], [0.028, 0.026], { id: 1 + side });
      m('sandal').ball(V.mad(sole, toe, 0.06), [0.12, 0.04, 0.072], { id: 1 + side, frame });
      m('skin').ball(V.mad(V.mad(sole, toe, 0.07), [0, 1, 0], 0.042), [0.088, 0.044, 0.055], { id: 3 + side, frame });
    } else if (dead) {
      limb(m('hakama'), [hip, knee, ank], [0.034, 0.032, 0.036], { id: 1 + side });
      m('sandal').ball(V.mad(sole, toe, 0.05), [0.075, 0.025, 0.045], { id: 1 + side, frame });
    } else {
      const hem = V.lerp(knee, ank, 0.84);
      limb(m('hakama'), bent(hip, knee, hem), [0.104, 0.108, 0.112, 0.12, 0.128], { id: 1 + side, pleat: 0.075, folds: folds * 0.9, seed: 20 + side, sides: 44, cap1: 0, n: 20 });
      limb(m('inner'), [V.lerp(knee, ank, 0.6), ank], [0.05, 0.04], { id: 1 + side });
      strand(m('inner'), [ank, V.mad(sole, toe, 0.06), V.mad(sole, toe, 0.13)], [0.045, 0.048, 0.034], [0.042, 0.032, 0.022], { id: 3 + side, n: 8, sides: 12 });
      m('sandal').ball(V.mad(V.mad(sole, toe, 0.05), [0, 1, 0], -0.018), [0.125, 0.018, 0.062], { id: 1 + side, frame });
      for (const s of [-1, 1]) strand(m('sash2'), [V.add(V.mad(sole, toe, 0.025), V.mul(frame[2], s * 0.046)), V.mad(V.mad(sole, toe, 0.075), [0, 1, 0], 0.034), V.add(V.mad(sole, toe, 0.115), [0, -0.004, 0])], [0.008, 0.008, 0.007], [0.008, 0.008, 0.007], { id: 5, n: 6 });
    }
  }
  // the scarf: a loose wrap round the throat and two long tails on the wind
  const sc = m('scarf');
  const ring = [];
  const rr = dead ? 0.045 : toon ? 0.085 : 0.078;
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * TAU;
    ring.push(V.add(V.add(V.mad(S.neck, S.up, 0.012 + Math.sin(a) * -0.02 + Math.sin(a * 3) * 0.006), V.mul(S.right, Math.cos(a) * rr)), V.mul(S.fwd, Math.sin(a) * rr * 0.86 + 0.006)));
  }
  sc.loft(ring, (u) => [0.034 + Math.sin(u * 19) * 0.006, 0.03], { id: 1, sides: 10, cap0: 0, cap1: 0, side: S.up });
  const root = (tau) => { const s = past(tau); return V.add(V.mad(s.neck, s.up, 0.014), V.add(V.mul(s.fwd, -0.075), V.mul(s.right, 0.03))); };
  const col = (p) => pushOut(pushOut(p, S.hip, S.neck, 0.19), S.neck, S.headC, S.R0 * 1.3);
  for (let k = 0; k < 2; k++) {
    const c = chain(root, t, k ? 10 : 13, dead ? 0.036 : toon ? 0.062 : 0.095, { dir0: V.norm(V.add(V.mul(S.fwd, -1), V.add(V.mul(S.up, 0.15 - k * 0.5), V.mul(S.right, (k - 0.5) * 0.8)))), stiff: 2.2, grav: 0.55 + k * 0.2, wind: backWind(S), windK: 1.15 + S.P.flare, drag: 0.8, tau: 0.26, seed: 90 + k * 17, flutter: 0.42, collide: col });
    const path = curve3(c, 30);
    sc.ribbon(path, (u) => (dead ? 0.04 : 0.13) * (0.62 + u * 0.3 + Math.sin(u * 7 + k) * 0.07) * (u > 0.94 ? 0.7 : 1), (u) => [Math.sin(u * 3.4 + t * 3 + k) * 0.55, 1, Math.cos(u * 2.6 + t * 2.2)], { id: 2 + k });
  }
}

// eyes on stalks (the cartoon's one big take)
function buildPop(m, S, pop) {
  for (const s of [-1, 1]) {
    const base = headWorld(S, [0.82, -0.04, s * 0.34]);
    const end = V.add(V.mad(base, S.hf, 0.03 + pop * 0.5), V.add(V.mul(S.hu, pop * 0.2), V.mul(S.hr, s * pop * 0.17)));
    limb(m('skin'), [base, V.lerp(base, end, 0.5), end], [0.036, 0.02, 0.028], { id: 3 });
    const r = 0.048 + pop * 0.05;
    m('inner').ball(end, [r, r * 1.15, r], { id: 5 + (s > 0), lat: 16, lon: 22 });
    m('hair').ball(V.mad(end, S.hf, r * 0.88), [r * 0.36, r * 0.42, r * 0.36], { id: 7, lat: 10, lon: 14 });
    m('inner').ball(V.add(V.mad(end, S.hf, r * 1.2), V.add(V.mul(S.hu, r * 0.16), V.mul(S.hr, -r * 0.1))), [r * 0.12, r * 0.12, r * 0.12], { id: 8 });
  }
}

// ---------------------------------------------------------------- assembly
const ROLES = {
  A: {
    coat: { kind: 0, back: 'coatIn', pattern: 1, pat2: [14, 7, 0], side: 'double' }, inner: { kind: 0 }, trouser: { kind: 0, pattern: 2, pat2: [9, 14, 0] }, boot: { kind: 0 },
    wrap: { kind: 0, pattern: 3, pat2: [3, 9, 0] }, skin: { kind: 1 }, face: { kind: 1, face: true, role: 'skin' }, hair: { kind: 2 }, cord: { kind: 0 }, sash: { kind: 0, side: 'double' },
    sheath: { kind: 3 }, grip: { kind: 0, pattern: 2, pat2: [4, 11, 0] }, guard: { kind: 3 }, steel: { kind: 3 },
  },
  B: {
    top: { kind: 0, back: 'inner', pattern: 2, pat2: [11, 9, 0], side: 'double' }, hakama: { kind: 0, pattern: 3, pat2: [12, 7, 0], side: 'double' }, skin: { kind: 1 }, face: { kind: 1, face: true, role: 'skin' },
    hairB: { kind: 2 }, pony: { kind: 2 }, scarf: { kind: 0, pattern: 1, pat2: [2, 14, 0], side: 'double' }, sash2: { kind: 0, side: 'double' }, sandal: { kind: 0 }, wrap: { kind: 0, pattern: 3, pat2: [3, 7, 0] },
    inner: { kind: 0 }, grip2: { kind: 0, pattern: 2, pat2: [4, 13, 0] }, guard: { kind: 3 }, steel: { kind: 3 }, cord: { kind: 0 },
  },
};
const FIG = {};

function initFighters(scene) {
  for (const who of ['A', 'B']) {
    const group = new THREE.Group();
    const parts = {};
    let idx = 0;
    for (const [name, o] of Object.entries(ROLES[who])) {
      const mat = surface(o.role || name, { kind: o.kind, id: (who === 'A' ? 108 : 176) + idx * 4, back: o.back, pattern: o.pattern, pat2: o.pat2, face: o.face, side: o.side === 'double' ? THREE.DoubleSide : THREE.FrontSide, fog: 0.35, line: 1, char: 1, fill: o.face ? 1 : o.kind === 1 ? 0.85 : 0.55 });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      mesh.layers.enable(1);
      mesh.frustumCulled = false;
      group.add(mesh);
      parts[name] = { mesh, mat };
      idx++;
    }
    scene.add(group);
    FIG[who] = { group, parts };
  }
}

// pose: the drawing to hold; past(tau): the pose tau seconds earlier, for follow-through.
function drawFighter(who, pose, style, t, past) {
  const fig = FIG[who];
  fig.group.visible = !pose.hidden;
  const S = skeleton3(who, pose, style);
  if (pose.hidden) return S;
  const memo2 = new Map();
  const hist = (tau) => {
    if (!past || tau <= 0) return S;
    const k = Math.round(tau * 24) / 24;
    if (k === 0) return S;
    let s = memo2.get(k);
    if (!s) { s = skeleton3(who, past(k), style); memo2.set(k, s); }
    return s;
  };
  const bufs = {};
  const m = (role) => {
    if (!bufs[role]) {
      if (!fig.parts[role]) throw new Error('no material for role ' + role + ' on ' + who);
      bufs[role] = new MB();
    }
    return bufs[role];
  };
  if (who === 'A') { buildBodyA(m, S, style, t, hist); buildScabbard(m, S, style); } else buildBodyB(m, S, style, t, hist);
  limb(m('skin'), [V.mad(S.neck, S.up, -0.03), V.lerp(S.neck, S.headC, 0.7)], style === 'dead' ? [0.022, 0.022] : [who === 'B' ? 0.056 : 0.042, who === 'B' ? 0.052 : 0.038], { id: 2 });
  // a head that has been touched by the deadpan hand stays that way, whatever the body wears
  const SH = pose.faceStyle ? Object.assign({}, S, { R0: S.R0 * 1.2 }) : S;
  buildHead(m, SH, pose.faceStyle || style);
  buildHair(m, SH, pose.faceStyle || style, t, hist);
  buildSword(m, S, style, t);
  if (style === 'toon' && pose.pop > 0.02) buildPop(m, S, pose.pop);
  // squash and stretch belong to the cartoon only
  if (style === 'toon' && pose.squash !== 1) {
    const k = pose.squash, w = 1 / Math.sqrt(k);
    const base = [S.root[0], S.root[1], S.root[2]];
    for (const b of Object.values(bufs)) {
      for (let i = 0; i < b.p.length; i += 3) {
        b.p[i] = base[0] + (b.p[i] - base[0]) * w;
        b.p[i + 1] = base[1] + (b.p[i + 1] - base[1]) * k;
        b.p[i + 2] = base[2] + (b.p[i + 2] - base[2]) * w;
      }
    }
  }
  for (const [name, part] of Object.entries(fig.parts)) {
    const b = bufs[name];
    part.mesh.visible = !!b && b.c > 0;
    if (!part.mesh.visible) continue;
    part.mesh.geometry.dispose();
    part.mesh.geometry = b.geometry();
  }
  fig.parts.face.mat.uniforms.uFaceTex.value = faceTexture(who, pose.faceStyle || style, pose.pop > 0.02 ? Object.assign({}, pose, { eyes: -1 }) : pose);
  return S;
}
