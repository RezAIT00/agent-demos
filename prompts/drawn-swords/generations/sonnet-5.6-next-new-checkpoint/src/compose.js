// One frame of the film: choose the shot, pose the world, draw it in every style that is alive on
// this frame, join them along the cuts, and lay the lens and the impacts over the result.

let SCENE = null, CAMW = null, CAMT = null, VIEW = null, VG = null;

function initFilm() {
  initGL();
  SCENE = new THREE.Scene();
  buildWorld(SCENE);
  initFighters(SCENE);
  initFx(SCENE);
  initEyes();
  CAMW = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 3000);
  CAMT = CAMW.clone();
  VIEW = document.getElementById('view');
  VG = VIEW.getContext('2d');
}

// ---------------------------------------------------------------- posing
function frameState(sh, f, o = {}) {
  const df = o.exact ? f : drawingAt(sh, f);
  const poses = posesAt(sh, df);
  const past = (who) => (tau) => posesAt(sh, df - tau * FPS)[who];
  return { df, poses, pastA: past('A'), pastB: past('B') };
}
function swordSamples(sh, df, who, style) {
  const out = [];
  for (let i = 0; i <= 6; i++) {
    const p = posesAt(sh, df - i * 0.55)[who];
    if (p.sheath || p.noSword || p.hidden) return null;
    const S = skeleton3(who, p, style);
    out.push({ guard: S.sword.guard, tip: S.sword.tip });
  }
  return out;
}
const chestOf = (p) => [p.x, groundY3(p.x, p.z) + p.y + 1.05, p.z];

// ---------------------------------------------------------------- what is drawn over the world
function screenDir(cam, p, d) {
  const a = project(cam, p), b = project(cam, V.add(p, d));
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}
function fxOverlay(g, style, cam, sh, f) {
  let drew = false;
  const right = v3([1, 0, 0]).applyQuaternion(cam.quaternion).toArray();
  const up = v3([0, 1, 0]).applyQuaternion(cam.quaternion).toArray();
  // lines of speed behind a charge
  for (const [a, b, ang, amt] of sh.speed || []) {
    if (f < a || f > b) continue;
    const k = sstep(a, a + 4, f) * amt;
    if (style !== 'dead') focusLines(g, style, [W / 2, H * 0.52], k * (style === 'ink' ? 0.9 : 0.6), 300 + (f >> 1), 520);
    drew = true;
  }
  for (const c of CLASH) {
    const age = (f - c.f) / FPS;
    if (age < 0 || age > 1.15 || c.f < sh.f0) continue;
    const p = project(cam, c.p);
    if (p[2] > 1) continue;
    const k = clamp(pxPerMetre(cam, c.p) / 470, 0.28, 1.5);
    const ang = Math.atan2(-(up[1] * Math.sin(c.dir) + right[1] * Math.cos(c.dir)), Math.cos(c.dir));
    const seed = 900 + c.f;
    // the burst flares for two frames, then collapses to a core so the faces can be read
    const t = f - c.f;
    const shrink = lerp(1, 0.34, sstep(1.5, 5, t));
    if (!c.tick && (c.hero || c.burst || c.s > 0.9) && f <= c.f + c.stop + 4 && style !== 'dead') {
      focusLines(g, style, [p[0], p[1]], (c.hero ? 0.85 : 0.5) * (1 - clamp((f - c.f - c.stop) / 5)), seed + (f >> 1), 380 * k + 160);
    }
    if (!c.tick) ring3(g, style, cam, c.p, age, c.power);
    impactBurst(g, style, [p[0], p[1]], age * 1.15 + 0.01, c.s * k * shrink * (c.burst || 1) * (c.hero ? 0.82 : 0.72), seed, ang);
    // while the blades stay locked a small hard glint marks the point of contact
    if (!c.tick && t >= 4 && t <= c.stop + 4) {
      starGlint(g, [p[0], p[1]], 74 * k * (1 - 0.5 * clamp((t - c.stop) / 4)) * (1 + 0.12 * (t & 1)), style === 'ink' || style === 'dead' ? '#141016' : '#fffdf2', 0.95);
    }
    sparks3(g, style, cam, c.p, age + 0.012, c.power, seed + 7, Math.round(30 + c.s * 70));
    drew = true;
  }
  if (sh.id === 'thumb' && f >= 203 && f < 213) {
    // light runs up the little length of steel her thumb has freed
    const S = skeleton3('A', posesAt(sh, f).A, style);
    const p = project(cam, V.mad(S.sword.guard, S.sword.dir, 0.012 + (f - 203) * 0.004));
    const a = Math.sin(((f - 203) / 10) * Math.PI);
    glow(g, [p[0], p[1]], 150 * a, '#fff4c8', 0.8 * a);
    starGlint(g, [p[0], p[1]], 190 * a, '#ffffff', a);
    drew = true;
  }
  if (sh.id === 'E4' && f >= 866 && f < 890 && style === 'toon') {
    const S = skeleton3('A', posesAt(sh, f).A, style);
    const p = project(cam, S.headC);
    focusLines(g, style, [p[0], p[1]], 0.75 * sstep(866, 871, f), 70 + (f >> 1), 560, '#17101c');
    drew = true;
  }
  // the moment the rubber blade folds
  if (sh.id === 'rubber' && f >= 824 && f < 834 && style === 'toon') {
    const c = project(cam, CL.C4.p);
    const S = skeleton3('A', posesAt(sh, f).A, style);
    const t = project(cam, S.sword.tip);
    for (let i = 0; i < 3; i++) line(g, ellipsePts([t[0], t[1]], 60 + i * 38, 46 + i * 30, 0, 20, -0.9 + i * 0.1, 0.9), 9 - i * 2, '#17101c');
    drew = !!c;
  }
  return drew ? true : false;
}

function lensFor(style, cam) {
  const focus = V.dist(cam.pos, cam.look);
  if (style === 'paint') return { focus, aperture: 20, maxR: 9, bloom: 0.3, thresh: 0.74, rays: 0.75 };
  if (style === 'saku') return { focus, aperture: 15, maxR: 8, bloom: 0.34, thresh: 0.78, rays: 0.25 };
  if (style === 'grim') return { focus, aperture: 14, maxR: 7, bloom: 0.2, thresh: 0.8, rays: 0.3 };
  return null;
}

// impact frames: [frame] -> [world colour, fighter colour]
const IMPACT_FRAMES = {
  // each picture is held long enough to read, and no frame simply inverts the one before
  552: ['#fbf7ee', '#0a0608'], 553: ['#fbf7ee', '#0a0608'], 554: ['#e8431e', '#0a0608'],
  948: ['#0d1430', '#fff4dc'], 949: ['#0d1430', '#fff4dc'], 950: ['#c8402a', '#f6ecd0'],
  1272: ['#ffffff', '#07050a'], 1273: ['#ffffff', '#07050a'], 1274: ['#ffffff', '#c81e3c'],
};

// ---------------------------------------------------------------- one world render in one style
function renderWorld(sh, f, style, rt, o = {}) {
  const st = frameState(sh, o.poseF ?? f, o);
  const cam = o.cam || camAt(sh, f);
  setCamera(CAMW, cam);
  const wf = o.worldF ?? f;
  const ws = worldState(wf);
  setWorldState(ws, wf / FPS);
  setGrassForces(wf, st.poses);
  const time = st.df / FPS;
  const imp = !o.noImpact && IMPACT_FRAMES[f];
  SHARED.uImpact.value = imp ? 1 : 0;
  if (imp) { SHARED.uImpactCol.value.set(imp[0]); SHARED.uImpactCol2.value.set(imp[1]); }
  const camDist = V.dist(cam.pos, cam.look);
  const mid = [(st.poses.A.x + st.poses.B.x) / 2, 0.8, 0];
  const A = o.hideA ? Object.assign({}, st.poses.A, { hidden: 1 }) : st.poses.A;
  const B = o.hideB ? Object.assign({}, st.poses.B, { hidden: 1 }) : st.poses.B;
  renderStyle({
    scene: SCENE, camera: CAMW, phase: o.phase || lightPhase(wf), moon: ws.moon, style, time,
    bg: { canyon: ws.canyon, canyonW: ws.canyonW },
    shadow: { centre: mid, size: clamp(Math.max(camDist * 0.8, Math.abs(st.poses.A.x - st.poses.B.x) * 0.6 + 2), 3.2, 11) },
    boil: style === 'dead' ? (st.df >> 2) % 6 : style === 'toon' || style === 'ink' || style === 'grim' ? (st.df >> 1) % 6 : 0,
    build: () => {
      drawFighter('A', A, style, time, st.pastA);
      drawFighter('B', B, style, time, st.pastB);
      updateParticles(o.partF ?? wf, style, cam.pos);
      if (imp) for (const k of Object.keys(POOL)) POOL[k].mesh.count = 0;
      setWave(ws.wave, style);
      const moving = !o.noTrails && !imp;
      setTrail('A', moving && !o.hideA ? swordSamples(sh, st.df, 'A', style) : null, style, 1, 3 + (st.df % 7));
      setTrail('B', moving && !o.hideB ? swordSamples(sh, st.df, 'B', style) : null, style, 1, 11 + (st.df % 5));
    },
    effects: () => FX.scene,
    overlay: o.noOverlay ? null : (g) => fxOverlay(g, style, CAMW, sh, f),
    lens: imp || o.noLens ? null : () => lensFor(style, cam),
    lineScale: o.lineScale,
  }, rt);
  SHARED.uImpact.value = 0;
  return { st, cam };
}

// ---------------------------------------------------------------- cuts
const PLANES = new Map();
function cutPlane(clash) {
  let P = PLANES.get(clash.id);
  if (P) return P;
  const sh = shotAt(clash.f);
  const cam = camAt(sh, clash.f);
  setCamera(CAMT, cam);
  const right = v3([1, 0, 0]).applyQuaternion(CAMT.quaternion).toArray();
  const up = v3([0, 1, 0]).applyQuaternion(CAMT.quaternion).toArray();
  const D = V.add(V.mul(right, Math.cos(clash.dir)), V.mul(up, Math.sin(clash.dir)));
  let N = V.norm(V.cross(D, V.sub(cam.pos, clash.p)));
  const poses = posesAt(sh, clash.f);
  const def = chestOf(clash.attacker === 'A' ? poses.B : poses.A);
  if (V.dot(V.sub(def, clash.p), N) < 0) N = V.mul(N, -1);
  P = { p: clash.p, n: N };
  PLANES.set(clash.id, P);
  return P;
}
// join old and new along switch s, as seen by the camera now set in CAMW
function joinStyles(s, f, prev, next, out) {
  const u = GL.trans.uniforms;
  u.tPrev.value = prev.texture;
  u.tNew.value = next.texture;
  u.uInvViewProj.value.multiplyMatrices(CAMW.matrixWorld, CAMW.projectionMatrixInverse);
  u.uCamPos.value.copy(CAMW.position);
  u.uLineAmt.value = 1;
  if (s.kind === 'cut') {
    const clash = CL[s.clash];
    const P = cutPlane(clash);
    u.uP0.value.set(...P.p);
    u.uN.value.set(...P.n);
    const c = project(CAMW, P.p);
    u.uFrom.value.set(c[0] / W, 1 - c[1] / H);
    u.uReach.value = (f - s.f + 1) * 0.42;
    if (f < s.open0) u.uMode.value = 0;
    else {
      u.uMode.value = 1;
      u.uQ.value = clamp((f - s.open0 + 0.5) / (s.open1 - s.open0 + 1));
      const q = project(CAMW, V.mad(P.p, P.n, 0.4));
      let dx = (q[0] - c[0]) / W, dy = -(q[1] - c[1]) / H;
      const l = Math.hypot(dx, dy) || 1;
      u.uSlide.value.set((-dx / l) * 1.15, (-dy / l) * 1.15 - 0.35);
    }
  } else {
    u.uMode.value = 2;
    u.uP0.value.set(...s.p0);
    const k = clamp((f - s.f + 0.6) / (s.end - s.f + 0.6));
    u.uRadius.value = 0.015 * Math.pow(90 / 0.015, Math.pow(k, 0.85));
    u.uSeed.value = s.f * 0.013;
    u.uInkCol.value.set(s.to === 'grim' ? '#12080c' : s.to === 'saku' ? '#2a1448' : s.to === 'paint' ? '#3c2418' : '#0c0810');
  }
  pass(GL.trans, out);
  return out;
}

// ---------------------------------------------------------------- the lens over the finished picture
function postFor(sh, f, cam) {
  const post = { rings: [], aberr: 0, zoom: 0, expose: 1, centre: [0.5, 0.5] };
  setCamera(CAMT, cam);
  for (const c of CLASH) {
    const age = f - c.f;
    if (c.tick || age < 0 || age > 16 || c.f < sh.f0) continue;
    const p = project(CAMT, c.p);
    if (p[2] > 1) continue;
    const uv = [p[0] / W, 1 - p[1] / H];
    if (age >= (c.hero ? 3 : 0)) {
      post.rings.push({ v: [uv[0], uv[1], 0.04 + E.out3(age / 16) * 1.1 * (0.45 + c.power * 0.5), 0.045 + 0.02 * c.power], amp: 0.022 * (0.35 + c.power) * (1 - age / 16) });
    }
    if (age < 6) {
      post.aberr = Math.max(post.aberr, 0.011 * c.power * (1 - age / 6));
      post.centre = uv;
    }
    if (c.hero && age >= 3 && age < 8) { post.zoom = Math.max(post.zoom, 0.045 * (1 - (age - 3) / 5)); post.centre = uv; post.expose = 1 + 0.22 * (1 - (age - 3) / 5); }
  }
  // crash zooms smear toward their mark
  for (const [a, b] of [[262, 266], [546, 552], [1262, 1271]]) if (f >= a && f <= b) post.zoom = Math.max(post.zoom, 0.02 * inv(a, b, f));
  return post;
}
function present(rt, post, ctx = VG) {
  const u = GL.copy.uniforms;
  u.tSrc.value = rt.texture;
  for (let i = 0; i < 4; i++) {
    const r = post && post.rings[i];
    if (r) u.uRings.value[i].set(...r.v);
    u.uAmp.value[i] = r ? r.amp : 0;
  }
  u.uAberr.value = post ? post.aberr : 0;
  u.uZoom.value = post ? post.zoom : 0;
  u.uExpose.value = post ? post.expose : 1;
  u.uCentre.value.set(...(post ? post.centre : [0.5, 0.5]));
  pass(GL.copy, null);
  ctx.drawImage(GL.cv, 0, 0);
}

// ---------------------------------------------------------------- an ordinary shot
function composeWorld(sh, f) {
  const cam = camAt(sh, f);
  const { base, live } = stylesAt(f);
  let cur = target('S0');
  renderWorld(sh, f, base, cur, { cam });
  live.forEach((s, i) => {
    if (s.kind === 'eye') {
      // soaking out from the eyes of the one whose eyes opened
      const pose = posesAt(sh, drawingAt(sh, f)).B;
      const S = skeleton3('B', pose, s.to);
      s.p0 = V.mad(S.headC, S.hf, S.R0 * 0.9);
    }
    const nxt = target('S' + (i + 1));
    renderWorld(sh, f, s.to, nxt, { cam });
    cur = joinStyles(s, f, cur, nxt, target('J' + (i % 2)));
  });
  present(cur, postFor(sh, f, cam));
}

// ---------------------------------------------------------------- the duel of the last charge
function composeFinal(sh, f) {
  // each is drawn as the other saw them: a plane stands between the two
  const cam = camAt(sh, f);
  const a = target('S0'), b = target('S1');
  renderWorld(sh, f, 'paint', a, { cam, phase: 'dusk' });
  renderWorld(sh, f, 'wood', b, { cam, phase: 'dusk' });
  const u = GL.trans.uniforms;
  u.tPrev.value = a.texture;
  u.tNew.value = b.texture;
  u.uInvViewProj.value.multiplyMatrices(CAMW.matrixWorld, CAMW.projectionMatrixInverse);
  u.uCamPos.value.copy(CAMW.position);
  u.uMode.value = 0;
  u.uP0.value.set(0, 1.2, 0);
  u.uN.value.set(1, 0, 0);
  u.uFrom.value.set(0.5, 0.5);
  u.uReach.value = 9;
  u.uLineAmt.value = 1;
  pass(GL.trans, target('J0'));
  present(target('J0'), postFor(sh, f, cam));
}

// ---------------------------------------------------------------- the manga page
// Four blows, four panels, four cameras. A panel keeps moving until the next one lands.
const PANELS = [
  { on: 720, hold: 731, poly: [[26, 26], [1128, 26], [1022, 566], [26, 618]], cam: { pos: [-2.3, 0.42, 1.9], look: [0.0, 1.2, -0.1], fov: 44, roll: -0.12 }, at: [560, 320] },
  { on: 732, hold: 740, poly: [[1156, 26], [1894, 26], [1894, 690], [1048, 566]], cam: { pos: [1.6, 3.2, 1.5], look: [-0.1, 0.75, 0], fov: 38, roll: 0.16 }, at: [1470, 330] },
  { on: 741, hold: 749, poly: [[26, 646], [820, 606], [706, 1054], [26, 1054]], cam: { pos: [-0.05, 1.12, 1.15], look: [-0.06, 1.05, 0], fov: 40, roll: 0.22 }, at: [390, 840] },
  { on: 750, hold: 767, poly: [[848, 604], [1894, 718], [1894, 1054], [734, 1054]], cam: { pos: [3.0, 1.5, 1.15], look: [-0.25, 1.15, -0.1], fov: 34, roll: -0.05 }, at: [1330, 850] },
];
function composeManga(sh, f) {
  const page = cached('mangaPage', () => mkCanvas(W, H));
  const g = page.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#faf8f3';
  g.fillRect(0, 0, W, H);
  PANELS.forEach((P, i) => {
    if (f < P.on) return;
    const pf = Math.min(f, P.hold);
    const age = f - P.on;
    const push = 1 - E.out3(clamp(age / 3));
    const cam = Object.assign({}, P.cam, { shift: [vnoise(pf * 0.3, i) * 0.01 + (age < 6 ? Math.cos(age * 2.3) * 0.05 * (1 - age / 6) : 0), 0] });
    const rt = target('S0');
    renderWorld(sh, pf, 'ink', rt, { cam, noOverlay: true, noImpact: true });
    drawOverlay(rt, (o) => {
      // the lines of this blow, in this panel's own camera
      const c = project(CAMW, [0, 1.15, 0]);
      focusLines(o, 'ink', [c[0], c[1]], 0.8, 40 + i * 7 + (pf >> 1), 380);
      const tick = P.on;
      const a2 = (pf - tick) / FPS;
      const mid = project(CAMW, [-0.1, 1.18, 0]);
      impactBurst(o, 'ink', [mid[0], mid[1]], Math.min(a2, 0.1) + 0.02, 0.55, 500 + i, 0.4);
      sparks3(o, 'ink', CAMW, [-0.1, 1.18, 0], a2 + 0.02, 0.25, 520 + i, 46);
      return true;
    });
    present(rt, null, cached('mangaTmp', () => mkCanvas(W, H)).getContext('2d'));
    const tmp = cached('mangaTmp', () => mkCanvas(W, H));
    g.save();
    // the panel drops into its place
    const cx = P.poly.reduce((s, p) => s + p[0], 0) / 4, cy = P.poly.reduce((s, p) => s + p[1], 0) / 4;
    g.translate(cx, cy);
    g.scale(1 + push * 0.12, 1 + push * 0.12);
    g.translate(-cx, -cy);
    g.save();
    g.clip(pathOf(P.poly));
    g.drawImage(tmp, P.at[0] - W / 2, P.at[1] - H / 2);
    g.restore();
    line(g, P.poly, 11, '#0b0909', true);
    g.restore();
  });
  VG.drawImage(page, 0, 0);
}

// ---------------------------------------------------------------- the shattering
const SHARD_STYLES = ['saku', 'paint', 'ink', 'toon', 'wood', 'grim', 'dead'];
function shardLayout() {
  return cached('shards', () => {
    const r = RNG(4242);
    const c = [W / 2, H / 2 - 20];
    const spokes = 11;
    const rays = [];
    for (let i = 0; i < spokes; i++) rays.push((i / spokes) * TAU + (r() - 0.5) * 0.34);
    const radii = [0, 250, 560, 1500];
    const node = [];
    for (let j = 0; j < radii.length; j++) {
      node.push(rays.map((a, i) => (j === 0 ? c : at(c, a + (j === 3 ? 0 : (r() - 0.5) * 0.26), radii[j] * (j === 3 ? 1 : 0.72 + r() * 0.56)))));
    }
    const shards = [];
    let k = 0;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < spokes; i++) {
        const n = (i + 1) % spokes;
        const poly = j === 0 ? [c, node[1][i], node[1][n]] : [node[j][i], node[j + 1][i], node[j + 1][n], node[j][n]];
        const mx = poly.reduce((s, p) => s + p[0], 0) / poly.length, my = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        shards.push({ poly, m: [mx, my], style: SHARD_STYLES[(k * 3 + j) % 7], r: [r(), r(), r(), r(), r()] });
        k++;
      }
    }
    // the deadpan one that will matter later is a big one
    shards[spokes + 2].style = 'dead';
    return { c, shards };
  });
}
function composeShatter(sh, f) {
  const c = CL.C12;
  // the frozen instant of contact, seen by a camera that keeps swinging round it
  const cam = camAt(sh, f);
  const impact = f <= 1274;
  if (impact) {
    const rt = target('S0');
    renderWorld(sh, f, 'saku', rt, { cam, poseF: c.f, exact: true, noTrails: false });
    present(rt, postFor(sh, f, cam));
    return;
  }
  const { shards } = shardLayout();
  const age = f - 1275;
  const fallT = Math.max(0, (f - 1301) / FPS);
  const tiles = {};
  const needed = f >= 1322 ? [] : SHARD_STYLES;
  for (const style of needed) {
    const tile = cached('tile_' + style, () => mkCanvas(W, H));
    const rt = target('S0');
    // while they hang, every shard is the same moment, alive, in another hand
    const worldF = Math.min(f, 1275 + age * 0.12);
    renderWorld(sh, f, style, rt, { cam, poseF: c.f, exact: true, phase: 'dusk', worldF, partF: 1276 + age * 0.16, noImpact: true, noTrails: true });
    present(rt, null, tile.getContext('2d'));
    tiles[style] = tile;
  }
  // what is left when they have gone: the same field under the moon
  if (f >= 1301) {
    const behind = target('S0');
    const bsh = shotById('ending');
    renderWorld(bsh, 1325, 'paint', behind, { cam, phase: 'night', worldF: f, noImpact: true, noOverlay: true });
    present(behind, null);
  } else {
    VG.fillStyle = '#05030a';
    VG.fillRect(0, 0, W, H);
  }
  const crack = E.out3(clamp(age / 8));
  const drift = age < 0 ? 0 : E.out2(clamp(age / 26));
  const post = cached('shatterTmp', () => mkCanvas(W, H));
  for (const s of shards) {
    const tile = tiles[s.style];
    if (!tile) continue;
    const dx = s.m[0] - W / 2, dy = s.m[1] - H / 2;
    const dl = Math.hypot(dx, dy) || 1;
    const spread = crack * 8 + drift * (22 + s.r[0] * 60) + fallT * fallT * (240 + s.r[1] * 420);
    const fy = fallT * fallT * (900 + s.r[2] * 1300) - fallT * (120 * s.r[3]);
    const rot3 = (s.r[3] - 0.5) * (drift * 0.22 + fallT * fallT * 3.4);
    // tumbling: foreshorten across a tilted axis
    const tip = Math.cos((drift * 0.35 + fallT * fallT * (2.5 + s.r[4] * 3)) * (s.r[4] - 0.5) * 2);
    const sc = 1 + drift * (s.r[2] - 0.35) * 0.1 + fallT * (s.r[0] - 0.3) * 0.5;
    VG.save();
    VG.translate(s.m[0] + (dx / dl) * spread, s.m[1] + (dy / dl) * spread + fy);
    VG.rotate(rot3);
    VG.rotate(s.r[1] * TAU);
    VG.scale(sc, sc * (Math.abs(tip) < 0.12 ? 0.12 : tip));
    VG.rotate(-s.r[1] * TAU);
    VG.translate(-s.m[0], -s.m[1]);
    // thickness of the glass
    VG.translate(5 * crack, 9 * crack);
    fill(VG, s.poly, 'rgba(10,6,16,0.55)');
    VG.translate(-5 * crack, -9 * crack);
    VG.save();
    VG.clip(pathOf(s.poly));
    VG.drawImage(tile, 0, 0);
    VG.restore();
    line(VG, s.poly, 3 + 2 * (1 - drift), '#ffffff', true, 0.92 * (1 - fallT * 0.4));
    line(VG, s.poly.slice(0, 2), 8, '#ffffff', false, 0.28);
    VG.restore();
  }
  if (age >= 0 && age < 10) {
    VG.save();
    VG.globalAlpha = 1 - age / 10;
    glassCracks(VG, [W / 2, H / 2 - 20], 0.35 + age * 0.12, 11);
    glow(VG, [W / 2, H / 2 - 20], 420 * (1 + age * 0.2), '#fff4d8', 1 - age / 10);
    VG.restore();
  }
}

// ---------------------------------------------------------------- the ending
// a last falling piece of the deadpan hand passes over him, and what it covers stays that way
function composeEnding(sh, f) {
  composeWorld(sh, f);
  if (f > 1400) {
    // once the camera is far off, the brush would swallow B's two dots: set them down again on top
    const cam = camAt(sh, f);
    setCamera(CAMT, cam);
    const S = skeleton3('B', posesAt(sh, drawingAt(sh, f)).B, 'paint');
    const SH = Object.assign({}, S, { R0: S.R0 * 1.2 });
    const ppm = pxPerMetre(CAMT, SH.headC);
    if (ppm < 330) {
      for (const side of [-1, 1]) {
        const e = headWorld(SH, [0.9, -0.04, side * 0.34]);
        if (V.dot(V.norm(V.sub(e, SH.headC)), V.norm(V.sub(cam.pos, e))) < 0.12) continue;
        const q = project(CAMT, e);
        circle(VG, [q[0], q[1]], Math.max(2.6, ppm * 0.017), '#1b1a24', clamp((330 - ppm) / 60));
      }
    }
  }
  if (f < 1372 || f > 1396) return;
  const cam = camAt(sh, f);
  const rt = target('S2');
  renderWorld(sh, f, 'dead', rt, { cam, noOverlay: true, noImpact: true });
  const tile = cached('tile_dead', () => mkCanvas(W, H));
  present(rt, null, tile.getContext('2d'));
  const pose = posesAt(sh, drawingAt(sh, f)).B;
  const S = skeleton3('B', pose, 'dead');
  setCamera(CAMT, cam);
  const hp = project(CAMT, S.headC);
  const k = (f - 1372) / 24;
  const size = pxPerMetre(CAMT, S.headC) * 0.17;
  const cx = hp[0] + (k - 0.5) * size * 1.6, cy = hp[1] + (k - 0.5) * 1500;
  const a = (k - 0.5) * 3.4, flip = 0.4 + 0.6 * Math.abs(Math.cos((k - 0.5) * 7));
  const poly = [[-1.0, -1.05], [0.35, -1.55], [1.2, 0.1], [0.25, 1.45], [-0.95, 0.75]].map(([x, y]) => [cx + (x * flip * Math.cos(a) - y * Math.sin(a)) * size, cy + (x * flip * Math.sin(a) + y * Math.cos(a)) * size]);
  VG.save();
  VG.translate(7, 12);
  fill(VG, poly, 'rgba(10,6,24,0.4)');
  VG.restore();
  VG.save();
  VG.clip(pathOf(poly));
  VG.drawImage(tile, 0, 0);
  VG.restore();
  line(VG, poly, 4, '#ffffff', true, 0.95);
  starGlint(VG, poly[1], 46 * (1 - flip * 0.6), '#ffffff', 0.9);
}

// ---------------------------------------------------------------- frame f of the film
function drawFrame(f) {
  f = clamp(Math.round(f), 0, NF - 1);
  const sh = shotAt(f);
  SHARED.uImpact.value = 0;
  if (sh.id === 'E1') eyeShotE1(f);
  else if (sh.id === 'E2') eyeShotE2(f);
  else if (sh.id === 'E3') eyeShotE3(f);
  else if (sh.id === 'E4b') eyeShotE4b(f);
  else if (sh.id === 'E5') eyeShotE5(f);
  else if (sh.id === 'manga') composeManga(sh, f);
  else if (sh.id === 'final') composeFinal(sh, f);
  else if (sh.id === 'C12') composeShatter(sh, f);
  else if (sh.id === 'ending') composeEnding(sh, f);
  else composeWorld(sh, f);
}
