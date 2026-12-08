// Seeded, deterministic simulation of a negative cloud-to-ground first stroke:
// stepped leader -> unconnected upward streamers -> rolling-sphere attachment ->
// return stroke. The film, the live page and stats.mjs all run this same file.
// Units: metres, microseconds. y is up, the ground is y = 0.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function gauss(R) {
  const u = Math.max(1e-9, R()), v = R();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function randUnit(R) {
  const z = 2 * R() - 1, a = 2 * Math.PI * R(), s = Math.sqrt(Math.max(0, 1 - z * z));
  return [s * Math.cos(a), z, s * Math.sin(a)];
}
function perpRandom(R, d) {
  let p = cross(d, randUnit(R));
  if (len(p) < 1e-3) p = cross(d, [1, 0, 0]);
  return norm(p);
}

export const PARAMS = {
  cloudBase: 1550,
  peakCurrent: 30,            // kA, first return stroke
  stepIntervalMin: 20,        // us between successive step events of the whole leader
  stepIntervalMax: 50,
  stepMedian: 52,             // m
  stepSigma: 0.36,            // log-normal
  stepMin: 10,
  stepMax: 200,
  turnSigma: 0.30,            // random deflection per step (sets tortuosity)
  meander: 1.0,               // large-scale wander of the field
  branchProb: 0.42,
  leadScale: 190,             // m: how strongly the lowest tips take the next step
  trunkBoost: 1.0,
  stepFloor: 0.85,            // steps are shared: side tips keep stepping too
  maxTips: 26,
  streamerSpeed: 1.0e5,       // m/s upward connecting leader
  finalLeaderSpeed: 2.2e5,    // m/s downward leader in the final approach
  returnSpeed: 1.15e8,        // m/s near the ground (about c/3)
};

export const strikingDistance = (iKA) => 10 * Math.pow(iKA, 0.65);

// Smooth value noise: pockets of space charge make the channel meander at the
// scale of a few hundred metres.
function lattice(ix, iy, iz, s) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(iz | 0, 1274126177) ^ Math.imul(s | 0, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}
function noise3(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const m = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => lattice(ix + i, iy + j, iz + k, s);
  return m(m(m(c(0, 0, 0), c(1, 0, 0), u), m(c(0, 1, 0), c(1, 1, 0), u), v), m(m(c(0, 0, 1), c(1, 0, 1), u), m(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

// Ambient field direction for a negative leader: pushed from the cloud's negative
// charge, pulled to its positive image under the ground, plus the induced charge on
// tall grounded points, which only matters in the last couple of hundred metres.
function fieldDir(p, env) {
  // pull toward the positive charge induced under the town
  // (aimed a little above the ground so the path stays high until it is close)
  const aim = [env.groundTarget[0], 20 + 0.2 * Math.hypot(p[0] - env.groundTarget[0], p[2] - env.groundTarget[2]), env.groundTarget[2]];
  const g = norm(sub(aim, p));
  // repulsion from the cloud's negative charge
  const q = norm(sub(p, env.charge));
  // the vertical field strengthens as the ground nears
  const far = Math.min(1, Math.hypot(p[0] - env.groundTarget[0], p[2] - env.groundTarget[2]) / 260);
  const down = 0.1 + 1.25 * Math.exp(-p[1] / 190) * (1 - 0.6 * far);
  let e = add(add(mul(g, 1.0), mul(q, 0.16)), [0, -down, 0]);
  const meander = env.meander * Math.min(1, Math.max(0, (p[1] - 90) / 220));
  const k = 1 / 230;
  e = add(e, mul([
    noise3(p[0] * k, p[1] * k, p[2] * k, env.seed + 1),
    noise3(p[0] * k, p[1] * k, p[2] * k, env.seed + 2) * 0.35,
    noise3(p[0] * k, p[1] * k, p[2] * k, env.seed + 3),
  ], meander));
  // induced charge on tall grounded points matters only in the last hundreds of metres
  for (const o of env.objects) {
    const d = sub(o.tip, p), l = len(d);
    if (l < 360) e = add(e, mul(d, (o.sharp * 0.55 * (1 - l / 360)) / Math.max(l, 1)));
  }
  return norm(e);
}

/**
 * Run the whole discharge.
 * opts: { seed, objects:[{id, tip:[x,y,z], sharp, inceptionFactor, maxStreamer}],
 *         start:[x,y,z], charge:[x,y,z], groundTarget:[x,y,z] }
 */
export function simulateStrike(opts) {
  const P = { ...PARAMS, ...(opts.params || {}) };
  const R = makeRng(opts.seed * 7919 + 17);
  const env = {
    seed: opts.seed,
    meander: P.meander,
    charge: opts.charge,
    groundTarget: opts.groundTarget,
    objects: opts.objects,
  };
  const r = strikingDistance(P.peakCurrent);

  const nodes = [{ p: opts.start.slice(), parent: -1, t: 0, br: 0, len: 0 }];
  const branches = [{
    id: 0, tip: 0, dir: norm(sub(opts.groundTarget, opts.start)), alive: true, born: 0,
    vigor: 1, parentBranch: -1, root: 0, stalled: Infinity, length: 0, budget: Infinity, order: 0,
  }];
  const events = [];
  const upward = new Map(); // object id -> streamer
  let t = 0;
  let winner = null;
  let winnerNode = -1;
  let winnerBranch = 0;
  let tLaunch = 0;
  let guard = 0;

  const addNode = (p, parent, time, br, l) => {
    nodes.push({ p, parent, t: time, br, len: l });
    return nodes.length - 1;
  };

  while (!winner && guard++ < 4000) {
    t += P.stepIntervalMin + (P.stepIntervalMax - P.stepIntervalMin) * R();

    let yMin = Infinity;
    for (const b of branches) if (b.alive) yMin = Math.min(yMin, nodes[b.tip].p[1]);

    // which tip takes this step: field-weighted, strongly favouring the leading tips
    let total = 0;
    const w = branches.map((b) => {
      if (!b.alive) return 0;
      const y = nodes[b.tip].p[1];
      const lead = Math.exp(-(y - yMin) / P.leadScale);
      const v = (P.stepFloor + lead) * b.vigor * (b.order === 0 ? P.trunkBoost : 1);
      total += v;
      return v;
    });
    let x = R() * total, bi = 0;
    for (; bi < w.length; bi++) { x -= w[bi]; if (x <= 0 && w[bi] > 0) break; }
    if (bi >= w.length) bi = 0;
    const b = branches[bi];
    const tipI = b.tip;
    const p = nodes[tipI].p;

    const E = fieldDir(p, env);
    if (nodes[tipI].p[1] <= yMin + 1) b.vigor = Math.max(b.vigor, 0.9);
    // side branches splay outward and down; only a tip that takes the lead
    // starts to feel the town's pull
    const leading = nodes[tipI].p[1] <= yMin + 1 && nAliveLead(branches, nodes, p);
    const side = b.order === 0 || leading ? E : norm(add(add(mul(E, 0.3), mul(b.bias, 0.8)), [0, -0.62, 0]));
    let d = norm(add(add(mul(b.dir, 0.52), mul(side, 0.55)), mul(randUnit(R), P.turnSigma)));
    if (d[1] > 0.25) { d[1] = 0.25; d = norm(d); }
    let L = Math.exp(Math.log(P.stepMedian) + P.stepSigma * gauss(R));
    L = Math.min(P.stepMax, Math.max(P.stepMin, L));
    const near = Math.min(1, 0.28 + 0.72 * Math.max(0, p[1] - 80) / 500);
    L = Math.max(P.stepMin, L * near);
    const np = add(p, mul(d, L));
    if (np[1] < 8) np[1] = 8;
    const ni = addNode(np, tipI, t, bi, L);
    b.tip = ni; b.dir = d; b.length += L; b.last = t;
    events.push({ t, node: ni, branch: bi, newBranch: false, y: np[1] });

    // branching: a side tip leaves the previous node
    let nAlive = 0;
    for (const bb of branches) if (bb.alive) nAlive++;
    const pb = P.branchProb * (b.order === 0 ? 1.25 : 0.5) * (p[1] > 220 ? 1 : 0.4);
    if (R() < pb && nAlive < P.maxTips && branches.length < 140 && b.order < 3) {
      const axis = perpRandom(R, d);
      const ang = (28 + 40 * R()) * Math.PI / 180;
      let bd = norm(add(mul(d, Math.cos(ang)), mul(axis, Math.sin(ang))));
      if (bd[1] > 0.05) bd[1] = -Math.abs(bd[1]);
      bd = norm(bd);
      const id = branches.length;
      const L2 = Math.max(P.stepMin, L * (0.55 + 0.3 * R()));
      const bn = addNode(add(tipI === 0 ? p : p, mul(bd, L2)), tipI, t, id, L2);
      branches.push({
        id, tip: bn, dir: bd, alive: true, born: t, vigor: (0.7 + 0.5 * R()) * (b.order === 0 ? 1.0 : 0.8),
        parentBranch: bi, root: tipI, stalled: Infinity, length: L2,
        budget: (140 + 800 * R() * R()) * (b.order === 0 ? 1 : 0.55), order: b.order + 1,
        bias: norm([bd[0], 0, bd[2]]),
      });
      events.push({ t, node: bn, branch: id, newBranch: true, y: nodes[bn].p[1] });
    }

    // stalling: branches that fall behind or use up their length stop and fade
    yMin = Infinity;
    for (const bb of branches) if (bb.alive) yMin = Math.min(yMin, nodes[bb.tip].p[1]);
    let lowestId = 0, lowestY = Infinity;
    for (const bb of branches) if (bb.alive && nodes[bb.tip].p[1] < lowestY) { lowestY = nodes[bb.tip].p[1]; lowestId = bb.id; }
    for (const bb of branches) {
      if (!bb.alive || bb.id === lowestId || bb.id === 0 && nodes[bb.tip].p[1] < yMin + 300) continue;
      if (bb.length > bb.budget || nodes[bb.tip].p[1] > yMin + 520) { bb.alive = false; bb.stalled = t; }
    }

    // rolling sphere: does any tip now come within r of a grounded object?
    const checkNodes = [ni];
    if (events.length && events[events.length - 1].newBranch) checkNodes.push(events[events.length - 1].node);
    for (const ci of checkNodes) {
      const q = nodes[ci].p;
      let nearest = null, nearestD = r;
      for (const o of opts.objects) {
        const dd = dist(q, o.tip);
        // unconnected upward leaders start earlier from the sharpest points
        if (!upward.has(o.id) && dd <= r * o.inceptionFactor && o.inceptionFactor > 1) {
          upward.set(o.id, { object: o, t0: t, toward: ci });
        }
        // two points inside the sphere at once: the nearer one is touched first
        if (dd <= nearestD) { nearest = o; nearestD = dd; }
      }
      if (!winner && nearest) { winner = nearest; winnerNode = ci; winnerBranch = nodes[ci].br; tLaunch = t; }
      if (!winner && q[1] <= r) {
        winner = { id: 'ground', tip: [q[0], 0, q[2]], sharp: 0, ground: true };
        winnerNode = ci; winnerBranch = nodes[ci].br; tLaunch = t;
      }
    }
  }

  // ---- the race to connect ----
  const tipObj = winner.tip;
  const down = [{ p: nodes[winnerNode].p.slice(), t: tLaunch }];
  const up = [{ p: tipObj.slice(), t: tLaunch }];
  const Rc = makeRng(opts.seed * 104729 + 5);
  let tc = tLaunch;
  let dn = nodes[winnerNode].p.slice();
  let un = tipObj.slice();
  let lastDownIdx = winnerNode;
  let nextDown = tc + 28 + 12 * Rc();
  let guard2 = 0;
  let upDir = norm(sub(dn, un));
  upDir = norm(add(upDir, [0, 0.8, 0]));
  while (dist(dn, un) > 14 && guard2++ < 400) {
    const gap = dist(dn, un);
    const dtU = Math.min(24, Math.max(4, (gap - 12) / (P.streamerSpeed + P.finalLeaderSpeed) * 1e6));
    tc += dtU;
    // upward streamer: continuous, tortuous, in short pieces
    const toD = norm(sub(dn, un));
    upDir = norm(add(add(mul(upDir, 0.45), mul(toD, 0.7)), mul(randUnit(Rc), 0.36)));
    const adv = Math.min(P.streamerSpeed * dtU * 1e-6, gap * 0.5);
    un = add(un, mul(upDir, adv));
    up.push({ p: un.slice(), t: tc });
    if (tc >= nextDown && dist(dn, un) > 16) {
      const interval = tc - (down[down.length - 1].t);
      let L = Math.min(P.finalLeaderSpeed * interval * 1e-6, dist(dn, un) * 0.55);
      L = Math.max(P.stepMin, L);
      const toU = norm(sub(un, dn));
      const dd = norm(add(add(toU, mul(randUnit(Rc), 0.42)), [0, -0.15, 0]));
      dn = add(dn, mul(dd, L));
      const ni = addNode(dn.slice(), lastDownIdx, tc, winnerBranch, L);
      events.push({ t: tc, node: ni, branch: winnerBranch, newBranch: false, y: dn[1], final: true });
      lastDownIdx = ni;
      down.push({ p: dn.slice(), t: tc });
      nextDown = tc + 28 + 22 * Rc();
    }
  }
  const tAttach = tc + dist(dn, un) / (P.streamerSpeed + P.finalLeaderSpeed) * 1e6;
  const junction = mul(add(dn, un), 0.5);
  const jn = addNode(junction.slice(), lastDownIdx, tAttach, winnerBranch, dist(junction, dn));
  up.push({ p: junction.slice(), t: tAttach });
  branches[winnerBranch].tip = jn;

  // ---- other upward leaders that never connect ----
  const streamers = [];
  const Rs = makeRng(opts.seed * 31337 + 3);
  for (const [id, s] of upward) {
    if (id === winner.id) continue;
    const o = s.object;
    const pts = [{ p: o.tip.slice(), t: s.t0 }];
    let q = o.tip.slice();
    let target = nodes[s.toward].p;
    let dir = norm(add(norm(sub(target, q)), [0, 2.4, 0]));
    let tt = s.t0, length = 0;
    const maxL = o.maxStreamer * (0.85 + 0.35 * Rs());
    const life = Math.max(200, tAttach - s.t0);
    while (tt < tAttach && length < maxL * 1.1) {
      tt += 12;
      let best = Infinity;
      for (const e of events) {
        if (e.t > tt) break;
        const dd = dist(nodes[e.node].p, q);
        if (dd < best) { best = dd; target = nodes[e.node].p; }
      }
      // an unconnected upward leader creeps at first and quickens as the
      // downward leader closes (positive upward leaders: 1e4 to 1e5 m/s)
      const u = Math.min(1, (tt - s.t0) / life);
      const speed = Math.min(P.streamerSpeed, (maxL / (life * 1e-6)) * (0.45 + 1.65 * u * u));
      const adv = speed * 12e-6;
      dir = norm(add(add(mul(dir, 0.55), mul(add(norm(sub(target, q)), [0, 1.7, 0]), 0.26)), mul(randUnit(Rs), 0.34)));
      q = add(q, mul(dir, adv));
      length += adv;
      pts.push({ p: q.slice(), t: tt });
    }
    // short forks near the head
    const forks = [];
    for (let i = 2; i < pts.length - 1; i += 3) {
      if (Rs() < 0.5) {
        let fp = pts[i].p.slice();
        let fd = norm(add(perpRandom(Rs, dir), [0, 0.8, 0]));
        const f = [{ p: fp.slice(), t: pts[i].t }];
        const n = 1 + Math.floor(Rs() * 3);
        for (let k = 0; k < n; k++) {
          fd = norm(add(fd, mul(randUnit(Rs), 0.4)));
          fp = add(fp, mul(fd, 0.9 + Rs() * 1.2));
          f.push({ p: fp.slice(), t: pts[i].t + (k + 1) * 10 });
        }
        forks.push(f);
      }
    }
    streamers.push({ id, object: o, pts, forks, length, t0: s.t0 });
  }

  const sim = {
    params: P,
    seed: opts.seed,
    strikingDistance: r,
    nodes,
    branches,
    events,
    winner,
    winnerNode,
    junction,
    down,
    up,
    streamers,
    tLaunch,
    tAttach,
    objects: opts.objects,
  };
  buildChannel(sim, makeRng(opts.seed * 6151 + 11));
  return sim;
}

// Is this the single lowest live tip?
function nAliveLead(branches, nodes, p) {
  for (const b of branches) if (b.alive && nodes[b.tip].p[1] < p[1] - 0.5) return false;
  return true;
}

// Midpoint-displacement tortuosity below the step scale, deterministic.
function tortuous(R, a, b, levels, amp) {
  let pts = [a, b];
  for (let l = 0; l < levels; l++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const d = sub(q, p), L = len(d);
      const off = mul(perpRandom(R, norm(d)), L * amp * gauss(R));
      out.push(add(mul(add(p, q), 0.5), off), q);
    }
    pts = out;
  }
  return pts;
}

// Return-stroke front speed (m/us) against height: about c/3, slowing with height.
export function returnSpeedAt(P, h) {
  return P.returnSpeed * 1e-6 * Math.exp(-Math.max(0, h) / 4200);
}

/**
 * Build the drawable channel: fine segments, each with the time it was made,
 * the time the return-stroke wave reaches it and its share of the current.
 * kind: 0 main channel, 1 dead branch, 2 winning upward leader, 3 unconnected streamer
 */
function buildChannel(sim, R) {
  const { nodes, branches, params: P } = sim;
  // main channel: junction back to the root
  const jIdx = nodes.length - 1;
  const main = new Set();
  const mainPath = [];
  for (let i = jIdx; i >= 0; i = nodes[i].parent) { main.add(i); mainPath.push(i); }

  const arr = new Float64Array(nodes.length).fill(-1); // return-stroke arrival, us after attach
  const arc = new Float64Array(nodes.length);
  const share = new Float32Array(nodes.length);
  const children = nodes.map(() => []);
  for (let i = 1; i < nodes.length; i++) children[nodes[i].parent].push(i);

  arr[jIdx] = 0; arc[jIdx] = 0; share[jIdx] = 1;
  for (let k = 1; k < mainPath.length; k++) {
    const i = mainPath[k], prev = mainPath[k - 1];
    const L = dist(nodes[i].p, nodes[prev].p);
    const h = (nodes[i].p[1] + nodes[prev].p[1]) / 2;
    arr[i] = arr[prev] + L / returnSpeedAt(P, h);
    arc[i] = arc[prev] + L;
    share[i] = Math.exp(-Math.max(0, nodes[i].p[1]) / 2600) * 0.35 + 0.65;
  }
  // branches light as the wave passes their junction, weaker and fading along them
  const walk = (i, bArc) => {
    for (const c of children[i]) {
      if (main.has(c)) continue;
      const L = dist(nodes[c].p, nodes[i].p);
      const h = (nodes[c].p[1] + nodes[i].p[1]) / 2;
      arr[c] = arr[i] + L / (returnSpeedAt(P, h) * 0.8);
      arc[c] = arc[i] + L;
      share[c] = (main.has(i) ? share[i] * 0.38 : share[i] * 0.93) * Math.exp(-L / 900);
      walk(c, bArc + L);
    }
  };
  for (const i of mainPath) walk(i, 0);

  const segs = [];
  const pushStep = (a, b, tBorn, arrA, arrB, shA, shB, kind, stall, arcA, arcB, twig) => {
    const L = dist(a, b);
    // the short side twigs of a streamer crinkle at the metre scale too
    const levels = twig ? 3 : L > 40 ? 4 : L > 18 ? 3 : L > 7 ? 2 : 1;
    const pts = tortuous(R, a, b, levels, twig ? 0.21 : kind === 3 ? 0.16 : 0.14);
    const n = pts.length - 1;
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n;
      segs.push({
        a: pts[k], b: pts[k + 1], born: tBorn, kind, stall,
        arrA: arrA < 0 ? -1 : arrA + (arrB - arrA) * u0,
        arrB: arrB < 0 ? -1 : arrA + (arrB - arrA) * u1,
        shA: shA + (shB - shA) * u0, shB: shA + (shB - shA) * u1,
        arcA: arcA + (arcB - arcA) * u0, arcB: arcA + (arcB - arcA) * u1,
        tipA: u0, tipB: u1, twig: !!twig,
      });
    }
  };
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i], pr = nodes[n.parent];
    const isMain = main.has(i);
    const br = branches[n.br];
    const stall = isMain ? Infinity : Math.min(br ? br.stalled : Infinity, sim.tAttach);
    pushStep(pr.p, n.p, n.t, arr[n.parent], arr[i], share[n.parent], share[i], isMain ? 0 : 1, stall,
      arc[n.parent], arc[i]);
  }
  // winning upward leader: wave runs from the junction down to the rod
  const up = sim.up;
  let a2 = 0, s = 0;
  for (let k = up.length - 1; k > 0; k--) {
    const p = up[k].p, q = up[k - 1].p;
    const L = dist(p, q);
    const na = a2 + L / returnSpeedAt(P, p[1]);
    pushStep(q, p, up[k].t, na, a2, 1, 1, 2, Infinity, s + L, s);
    a2 = na; s += L;
  }
  sim.upArrival = a2;
  for (const st of sim.streamers) {
    for (let k = 1; k < st.pts.length; k++) {
      pushStep(st.pts[k - 1].p, st.pts[k].p, st.pts[k].t, -1, -1, 0, 0, 3, sim.tAttach, 0, 0);
    }
    for (const f of st.forks) {
      for (let k = 1; k < f.length; k++) {
        pushStep(f[k - 1].p, f[k].p, f[k].t, -1, -1, 0, 0, 3, f[k].t + 90, 0, 0, true);
      }
    }
  }
  sim.segments = segs;
  sim.mainPath = mainPath;
  sim.mainSet = main;
  sim.arrival = arr;
}

// Luminosity of a piece of channel, dt microseconds after the return-stroke front
// passes it, at height h. Returns [hot (blue-white) , afterglow (orange)].
export function returnLight(dt, h) {
  if (dt <= 0) return [0, 0];
  const rise = 0.35 + Math.max(0, h) * 0.0011;
  const r = 1 - Math.exp(-dt / rise);
  const hot = r * r * (0.78 * Math.exp(-dt / 55) + 0.22 * Math.exp(-dt / 900));
  const glow = r * (Math.exp(-dt / 38000) * 0.55 + Math.exp(-dt / 160000) * 0.45) * (1 - Math.exp(-dt / 220));
  return [hot, glow];
}

// Leader statistics for the record.
export function leaderStats(sim) {
  const { nodes, events, branches } = sim;
  const steps = [];
  const turns = [];
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    steps.push(dist(n.p, nodes[n.parent].p));
    const pr = nodes[n.parent];
    if (pr.parent >= 0 && pr.br === n.br) {
      const a = norm(sub(pr.p, nodes[pr.parent].p)), b = norm(sub(n.p, pr.p));
      turns.push(Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180 / Math.PI);
    }
  }
  const times = [...new Set(events.map((e) => e.t))].sort((a, b) => a - b);
  const intervals = [];
  for (let i = 1; i < times.length; i++) if (!events.find((e) => e.t === times[i] && e.final)) intervals.push(times[i] - times[i - 1]);
  const stat = (v) => {
    const s = v.slice().sort((a, b) => a - b);
    return {
      n: s.length, mean: s.reduce((a, b) => a + b, 0) / s.length,
      median: s[s.length >> 1], min: s[0], max: s[s.length - 1],
      p10: s[Math.floor(s.length * 0.1)], p90: s[Math.floor(s.length * 0.9)],
    };
  };
  // main channel
  const path = sim.mainPath.slice().reverse();
  let along = 0;
  for (let i = 1; i < path.length; i++) along += dist(nodes[path[i]].p, nodes[path[i - 1]].p);
  const top = nodes[0].p, bot = sim.junction;
  const straight = dist(top, bot);
  const vertical = top[1] - bot[1];
  const T = sim.tAttach * 1e-6;
  // descent speed from the cloud base down
  let tBase = 0;
  for (const i of path) if (nodes[i].p[1] <= sim.params.cloudBase) { tBase = nodes[i].t; break; }
  const speedBelow = (sim.params.cloudBase - bot[1]) / ((sim.tAttach - tBase) * 1e-6);
  const branchLengths = branches.filter((b) => b.id > 0 && !sim.mainSet.has(b.tip)).map((b) => b.length);
  let total = 0;
  for (const s of steps) total += s;
  return {
    steps: stat(steps), intervals: stat(intervals), turns: stat(turns),
    descentSpeed: vertical / T, speedBelowCloud: speedBelow,
    speed3d: along / T,
    duration: sim.tAttach, tCloudBase: tBase,
    branchCount: branches.length - 1,
    longBranches: branchLengths.filter((l) => l > 150).length,
    tortuosity: along / straight, mainLength: along, totalLength: total,
    junctionHeight: bot[1],
  };
}
