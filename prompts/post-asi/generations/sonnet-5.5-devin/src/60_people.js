/* ============================ tiny people + robots ============================ */
function patchCrowd(shader) {
  patchGlow(shader);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float mask;\nattribute vec3 aT1;\nattribute vec3 aT2;\nattribute vec3 aT3;')
    .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mask < 0.5 ? vec3(1.0) : (mask < 1.5 ? aT1 : (mask < 2.5 ? aT2 : aT3));');
}
const crowdMat = (() => { const m = voxMat({ rough: 0.8 }); m.onBeforeCompile = patchCrowd; m.customProgramCacheKey = () => 'crowd'; return m; })();
const SKINS = [0xf1c8a0, 0xe0a878, 0xc68642, 0x8d5524, 0x6b3f1d, 0xf6d7b8];
const SHIRTS = [0xff5a5a, 0xffb22e, 0x2fb5ff, 0x55d36b, 0xb06bff, 0xffffff, 0xff7fb0, 0x23c9b4, 0xf2e04a, 0x3f66ff, 0xff8a3a, 0xe8e8f0];
const PANTS = [0x2c3a5a, 0x4a3a2c, 0x3a3f4a, 0xd8cfbf, 0x2a4a3a, 0x6a3a4a];
const lin3 = h => HEX(h);

function personVB(pose) {
  const vb = new VB(8, 15, 9);
  const SK = TN(0xffffff, 3), SH = TN(0xffffff, 1), PA = TN(0xffffff, 2), HAIR = V(0x3a2a20), SHOE = V(0x2a2a30);
  const limb = (x, y0, y1, z, c) => vb.box(x, y0, z, x + 1, y1, z + 2, c);
  if (pose === 3) {                         // sitting
    vb.box(1, 3, 3, 5, 7, 5, SH); vb.box(1, 7, 3, 5, 10, 5, SK); vb.box(1, 9, 3, 5, 10, 5, HAIR); vb.box(1, 9, 3, 5, 10, 4, HAIR);
    vb.box(1, 2, 3, 5, 4, 5, PA); vb.box(1, 2, 5, 3, 4, 8, PA); vb.box(3, 2, 5, 5, 4, 8, PA);
    vb.box(1, 0, 8, 3, 3, 9, SHOE); vb.box(3, 0, 8, 5, 3, 9, SHOE); vb.box(1, 0, 7, 3, 2, 8, PA); vb.box(3, 0, 7, 5, 2, 8, PA);
    vb.box(0, 4, 4, 1, 7, 5, SH); vb.box(5, 4, 4, 6, 7, 5, SH); vb.box(0, 3, 5, 1, 4, 7, SK); vb.box(5, 3, 5, 6, 4, 7, SK);
    return vb;
  }
  const f = pose === 1 ? 1 : 0;
  vb.box(1, 0, 3 - f, 3, 4, 5 - f, PA); vb.box(3, 0, 3 + f, 5, 4, 5 + f, PA);          // legs
  vb.box(1, 0, 3 - f, 3, 1, 5 - f + 0, SHOE); vb.box(3, 0, 3 + f, 5, 1, 5 + f, SHOE);
  vb.box(1, 4, 3, 5, 8, 5, SH);                                                          // torso
  if (pose === 2) { vb.box(0, 4, 3, 1, 7, 5, SH); vb.box(5, 4, 3, 6, 7, 5, SH); vb.box(0, 7, 3, 1, 11, 5, SK); vb.box(5, 7, 3, 6, 11, 5, SK); }
  else { vb.box(0, 4, 3 + f, 1, 8, 5 + f, SH); vb.box(5, 4, 3 - f, 6, 8, 5 - f, SH); vb.box(0, 3, 3 + f, 1, 4, 5 + f, SK); vb.box(5, 3, 3 - f, 6, 4, 5 - f, SK); }
  vb.box(1, 8, 3, 5, 11, 5, SK); vb.box(1, 10, 3, 5, 11, 5, HAIR); vb.box(1, 9, 3, 5, 11, 4, HAIR);
  return vb;
}
function robotVB(pose) {
  const vb = new VB(8, 15, 9), W = V(0xf4f6fa), O = V(0xff8a3a), G = V(0x9aa3b2), VIS = V(0x5fe9ff, 3), D = V(0x2a2f3a);
  const f = pose === 1 ? 1 : 0;
  vb.box(1, 0, 3 - f, 3, 4, 5 - f, W); vb.box(3, 0, 3 + f, 5, 4, 5 + f, W); vb.box(1, 2, 3 - f, 3, 3, 5 - f, O); vb.box(3, 2, 3 + f, 5, 3, 5 + f, O);
  vb.box(1, 4, 3, 5, 8, 5, W); vb.box(2, 6, 4, 4, 7, 5, O); vb.box(1, 7, 3, 5, 8, 5, G);
  if (pose === 2) { vb.box(0, 5, 3, 1, 8, 5, W); vb.box(5, 5, 3, 6, 8, 5, W); vb.box(0, 8, 3, 1, 11, 5, G); vb.box(5, 8, 3, 6, 11, 5, G); }
  else if (pose === 3) { vb.box(0, 5, 3, 1, 7, 7, W); vb.box(5, 5, 3, 6, 7, 7, W); vb.box(0, 5, 6, 6, 9, 9, V(0xc08850)); }
  else { vb.box(0, 4, 3 + f, 1, 8, 5 + f, W); vb.box(5, 4, 3 - f, 6, 8, 5 - f, W); vb.box(0, 3, 3 + f, 1, 4, 5 + f, O); vb.box(5, 3, 3 - f, 6, 4, 5 - f, O); }
  vb.box(1, 8, 3, 5, 11, 5, W); vb.box(2, 9, 5, 4, 10, 6, VIS); vb.box(1, 11, 3, 2, 12, 4, O); vb.box(2, 8, 3, 4, 9, 5, G);
  return vb;
}
class Crowd {
  constructor(vbs, cap, s = 0.3, mat = crowdMat, piv = [3, 0, 4.5]) {
    this.cap = cap; this.meshes = []; this.n = new Int32Array(vbs.length);
    vbs.forEach(vb => {
      const g = meshVB(vb, { s, px: piv[0], py: piv[1], pz: piv[2], jit: 0.03 }).solid;
      for (const k of ['aT1', 'aT2', 'aT3']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(g, mat, cap); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.add(m); this.meshes.push(m);
    });
  }
  begin() { this.n.fill(0); }
  add(pose, x, y, z, yaw, sc, pitch, c1, c2, c3, roll) {
    const m = this.meshes[pose], i = this.n[pose]++; if (i >= this.cap) { this.n[pose]--; return; }
    TMP.e.set(pitch || 0, yaw, roll || 0, 'YXZ'); TMP.q.setFromEuler(TMP.e); TMP.v.set(x, y, z); TMP.s.set(sc, sc, sc); TMP.m.compose(TMP.v, TMP.q, TMP.s); TMP.m.toArray(m.instanceMatrix.array, i * 16);
    const g = m.geometry.attributes; g.aT1.array.set(c1, i * 3); g.aT2.array.set(c2, i * 3); g.aT3.array.set(c3, i * 3);
  }
  end() { this.meshes.forEach((m, k) => { m.count = this.n[k]; m.instanceMatrix.needsUpdate = true; const g = m.geometry.attributes; g.aT1.needsUpdate = g.aT2.needsUpdate = g.aT3.needsUpdate = true; }); }
}
const PEOPLE = new Crowd([0, 1, 2, 3].map(personVB), 1100);
const ROBOTS = new Crowd([0, 1, 2, 3].map(robotVB), 260);
const AGENTS = [];
const pr = rng(8080);
const pcol = () => [lin3(pick(pr, SHIRTS)), lin3(pick(pr, PANTS)), lin3(pick(pr, SKINS))];
const RC = [lin3(0xff8a3a), lin3(0xf4f6fa), lin3(0xf4f6fa)];
function addAgent(fn, robot = false, cols = null) { robot = robot || !!fn.robot; AGENTS.push({ fn, robot, cols: cols || (robot ? RC : pcol()) }); }
const gY = (x, z) => { const g = groundMax(x, z, 0); return g < -900 ? 0 : g; };
/* ---- behaviours (all periodic in LOOP seconds) ---- */
const smoothTurn = (v, k = 5) => 0.5 - 0.5 * Math.tanh(k * v);
function polyLen(pts) { let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; } return { L, seg }; }
function polyAt(pts, info, s) {
  s = clamp(s, 0, info.L); let i = 0; while (i < info.seg.length - 1 && s > info.seg[i]) { s -= info.seg[i]; i++; }
  const f = info.seg[i] > 0 ? s / info.seg[i] : 0, a = pts[i], b = pts[i + 1];
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), Math.atan2(b[0] - a[0], b[1] - a[1])];
}
function stroll(pts, phase = 0, y0 = null, k = 1, robot = false, carry = false) {
  const info = polyLen(pts);
  const f = t => {
    const a = TAU * (k * t / LOOP + phase), s = info.L * (0.5 + 0.5 * Math.sin(a)), v = Math.cos(a);
    const [x, z, yaw0] = polyAt(pts, info, s);
    const yaw = yaw0 + Math.PI * smoothTurn(v, 7);
    const step = Math.floor(t * 4 + phase * 8) & 1;
    const gy = y0 === null ? gY(x, z) : y0;
    return [x, gy + 0.05 + 0.04 * Math.abs(Math.sin(a * 24)) * (Math.abs(v) > 0.15 ? 1 : 0), z, yaw, Math.abs(v) < 0.12 ? 0 : (carry ? 3 : step), 1];
  };
  f.robot = robot; return f;
}
function still(x, z, yaw, pose = 0, y0 = null, bob = 0.0, ph0 = 0) {
  const gy = y0 === null ? gY(x, z) : y0;
  return t => [x, gy + 0.05 + bob * Math.abs(sinT(t, 2, ph0)), z, yaw + 0.08 * sinT(t, 1, ph0), pose, 1];
}
function dancer(x, z, y0, ph0 = 0, spread = 0) {
  return t => { const b = Math.abs(Math.sin(TAU * (2 * t / LOOP * 4 + ph0))); const a = TAU * (t / LOOP + ph0) * 1; return [x + spread * Math.sin(a), y0 + 0.9 * b, z + spread * Math.cos(a * 2), yaw0(a), Math.floor(t * 4 + ph0 * 4) % 2 ? 2 : 0, 1]; };
}
const yaw0 = a => Math.PI + 0.55 * Math.sin(a * 2);
function circler(cx, cz, r, laps, phase, y0 = null, pose = 1) {
  return t => { const a = TAU * (laps * t / LOOP + phase), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; return [x, (y0 ?? gY(x, z)) + 0.05, z, Math.atan2(-Math.sin(a) * laps, Math.cos(a) * laps) , Math.floor(t * 6 + phase * 10) & 1, 1]; };
}
function updatePeople(t) {
  PEOPLE.begin(); ROBOTS.begin();
  for (const a of AGENTS) {
    const r = a.fn(t), C = a.robot ? ROBOTS : PEOPLE;
    C.add(r[4], r[0], r[1], r[2], r[3], r[5] ?? 1, r[6] || 0, a.cols[0], a.cols[1], a.cols[2]);
  }
  PEOPLE.end(); ROBOTS.end();
}
onTime(updatePeople);
