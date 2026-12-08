// Townspeople: a posed skeleton clothed with signed-distance volumes.
import { SDF } from './sdf.js';
import { M, Mesh } from './mesh.js';
import { v3, lin, Rand } from '../util.js';

const mat = (id, color, rough = 0.8, param = 0, seed = 0) => ({ id, color, rough, param, seed });

const SKINS = [0xc99a7e, 0xb98568, 0xd6a98c, 0x8f6249, 0xc08e70, 0xdcb79c];
const COATS = [0x2d3a52, 0x5a2a28, 0x34453a, 0x6a5438, 0x1f2024, 0x7a6a58, 0x3b2f45, 0x814a24, 0x31505a, 0x9a8a6a];
const TROUSERS = [0x1c1e24, 0x2a2622, 0x33384a, 0x3d3a34, 0x24282c];
const HAIRS = [0x1a120c, 0x3a2414, 0x6b4423, 0x2a2a2a, 0x8a8078, 0x7a3a18];
const SCARVES = [0x8c2f24, 0xc08a2e, 0x2f6b6a, 0xd8d0bc, 0x4a5a8a];

// two-bone inverse kinematics
function ik(a, c, l1, l2, pole) {
  let d = v3.sub(c, a);
  let L = v3.len(d);
  const dir = v3.mul(d, 1 / (L || 1));
  L = Math.min(L, l1 + l2 - 0.005);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let p = v3.sub(pole, v3.mul(dir, v3.dot(pole, dir)));
  p = v3.norm(p);
  const mid = v3.add(a, v3.add(v3.mul(dir, x), v3.mul(p, h)));
  const end = v3.add(a, v3.mul(dir, L));
  return [mid, end];
}

/**
 * spec: height, pose{...}, coat, trousers, skin, hair, hat, skirt, scarf, long (coat length),
 * hood, coatOverHead, female, seed
 */
export function buildPerson(spec) {
  const R = new Rand(spec.seed || 1);
  const H = spec.height || 1.74;
  const s = H / 1.74;
  const female = spec.female ?? R.chance(0.45);
  const skin = mat(M.SKIN, lin(spec.skin ?? R.pick(SKINS)), 0.45, 0, R.f());
  const coat = spec.raincoat
    ? mat(M.LEATHER, lin(spec.coat), 0.42, 2, R.f() * 100)
    : mat(M.WOOL, lin(spec.coat ?? R.pick(COATS)), 0.86, 0, R.f() * 100);
  const trou = mat(M.CLOTH, lin(spec.trousers ?? R.pick(TROUSERS)), 0.8, 0, R.f() * 10);
  const hairM = mat(M.HAIR, lin(spec.hair ?? R.pick(HAIRS)), 0.5, 0, R.f());
  const boot = mat(M.LEATHER, lin(spec.boot ?? 0x1a120d), 0.35, 0, R.f());
  const young = (spec.height || 1.74) < 1.4;
  const lip = mat(M.SKIN, lin(young ? 0xa87462 : 0x9a5a50), 0.45, 1);
  const scarfM = mat(M.WOOL, lin(spec.scarfColor ?? R.pick(SCARVES)), 0.9, 1, R.f() * 10);
  const hatM = mat(spec.hatLeather ? M.LEATHER : M.WOOL, lin(spec.hatColor ?? R.pick(COATS)), 0.8, 0, 3);
  const button = mat(M.GILT, lin(0x8a6a30), 0.35);
  const P = spec.pose || {};

  const hip = v3.mul(P.hip || [0, 0.93, 0], s);
  const lean = P.lean || 0;
  const twist = P.twist || 0;
  const torsoUp = v3.norm([Math.sin(P.side || 0), Math.cos(lean), Math.sin(lean)]);
  const chest = v3.add(hip, v3.mul(torsoUp, 0.37 * s));
  const neck = v3.add(hip, v3.mul(torsoUp, 0.58 * s));
  const right = v3.norm([Math.cos(twist), 0, -Math.sin(twist)]);
  const fwd = v3.norm(v3.cross(right, torsoUp));
  const shoulderW = (female ? 0.165 : 0.19) * s;
  const shL = v3.add(v3.add(neck, v3.mul(torsoUp, -0.07 * s)), v3.mul(right, shoulderW));
  const shR = v3.add(v3.add(neck, v3.mul(torsoUp, -0.07 * s)), v3.mul(right, -shoulderW));
  const hipL = v3.add(hip, [0.085 * s, -0.03 * s, 0]);
  const hipR = v3.add(hip, [-0.085 * s, -0.03 * s, 0]);

  const footL = v3.mul(P.footL || [0.11, 0.07, 0.02], s);
  const footR = v3.mul(P.footR || [-0.11, 0.07, -0.02], s);
  const [kneeL, ankL] = ik(hipL, footL, 0.43 * s, 0.43 * s, P.kneePole || [0, 0, 1]);
  const [kneeR, ankR] = ik(hipR, footR, 0.43 * s, 0.43 * s, P.kneePole || [0, 0, 1]);

  const handL = v3.mul(P.handL || [0.27, 0.86, 0.03], s);
  const handR = v3.mul(P.handR || [-0.27, 0.86, 0.03], s);
  const [elbL, wrL] = ik(shL, handL, 0.3 * s, 0.27 * s, P.elbowL || [0.5, -0.2, -1]);
  const [elbR, wrR] = ik(shR, handR, 0.3 * s, 0.27 * s, P.elbowR || [-0.5, -0.2, -1]);

  const headYaw = P.headYaw || 0, headPitch = P.headPitch || 0;
  const hf = v3.norm([Math.sin(headYaw) * Math.cos(headPitch), Math.sin(headPitch), Math.cos(headYaw) * Math.cos(headPitch)]);
  const hr = v3.norm(v3.cross([0, 1, 0], hf));
  const hu = v3.norm(v3.cross(hf, hr));
  // children carry proportionally bigger heads
  const hs = s * (spec.headScale || 1);
  const head = v3.add(neck, v3.add(v3.mul(torsoUp, 0.15 * hs), v3.mul(hf, 0.012 * hs)));
  const hp = (x, y, z) => v3.add(head, v3.add(v3.add(v3.mul(hr, x * hs), v3.mul(hu, y * hs)), v3.mul(hf, z * hs)));
  const headRot = [headYaw, -headPitch, 0];

  const g = new SDF();
  const wide = female ? 0.9 : 1.0;
  // torso
  g.cone(v3.add(hip, [0, 0.02, 0]), chest, 0.145 * s * wide, 0.157 * s * wide, coat, 0.05);
  g.cone(chest, v3.add(neck, v3.mul(torsoUp, -0.08 * s)), 0.157 * s * wide, 0.125 * s, coat, 0.06);
  g.cone(shL, shR, 0.076 * s, 0.076 * s, coat, 0.07);
  if (female) g.ellipsoid(v3.add(chest, v3.mul(fwd, 0.06 * s)), [0.11 * s, 0.08 * s, 0.08 * s], coat, 0.06);
  // coat skirt or skirt
  const len = spec.long ?? R.range(0.18, 0.45);
  if (spec.skirt) {
    const sk = mat(M.CLOTH, lin(spec.skirtColor ?? R.pick(COATS)), 0.8, 0, 4);
    const bottom = v3.add(v3.lerp(kneeL, kneeR, 0.5), [0, -0.12 * s, 0]);
    g.cone(v3.add(hip, [0, 0.02, 0]), bottom, 0.14 * s, 0.23 * s, sk, 0.05);
    g.ellipsoid(v3.add(bottom, [0, -0.24 * s, 0]), [0.55 * s, 0.235 * s, 0.55 * s], sk, 0.006, null, true);
  } else {
    const flare = P.flare || [0, 0, 0];
    const bottom = v3.add(v3.add(hip, [0, -len * s, 0]), flare);
    const hemR = (spec.flareR ?? 0.14 + len * 0.2) * s;
    g.cone(v3.add(hip, [0, 0.06, 0]), bottom, 0.147 * s * wide, hemR, coat, 0.05);
    // trim the rounded end into a hem
    g.ellipsoid(v3.add(bottom, [0, -hemR * 1.05, 0]), [hemR * 2.4, hemR * 1.04, hemR * 2.4], coat, 0.006, null, true);
  }
  // legs
  g.cone(hipL, kneeL, 0.083 * s, 0.056 * s, trou, 0.025);
  g.cone(kneeL, ankL, 0.056 * s, 0.042 * s, trou, 0.015);
  g.cone(hipR, kneeR, 0.083 * s, 0.056 * s, trou, 0.025);
  g.cone(kneeR, ankR, 0.056 * s, 0.042 * s, trou, 0.015);
  // boots
  const toe = P.toe || [0, 0, 1];
  for (const [ank, td] of [[ankL, P.toeL || toe], [ankR, P.toeR || toe]]) {
    const t = v3.norm(td);
    g.cone(v3.add(ank, [0, 0.09 * s, 0]), ank, 0.05 * s, 0.052 * s, boot, 0.008);
    g.cone(v3.add(ank, [0, -0.025 * s, 0]), v3.add(ank, v3.add(v3.mul(t, 0.14 * s), [0, -0.035 * s, 0])), 0.052 * s, 0.04 * s, boot, 0.02);
    g.cone(v3.add(ank, [0, -0.062 * s, 0]), v3.add(ank, v3.add(v3.mul(t, 0.15 * s), [0, -0.062 * s, 0])), 0.016 * s, 0.014 * s, mat(M.RUBBER, lin(0x0e0c0a), 0.6), 0.006);
  }
  if (spec.wellies) {
    // tall rubber boots with a rolled top
    for (const [knee, ank] of [[kneeL, ankL], [kneeR, ankR]]) {
      const top = v3.lerp(ank, knee, 0.68);
      g.cone(top, ank, 0.062 * s, 0.054 * s, boot, 0.008);
      const d = v3.norm(v3.sub(knee, ank));
      g.cone(top, v3.add(top, v3.mul(d, 0.022 * s)), 0.067 * s, 0.067 * s, boot, 0.003);
    }
  }
  // arms
  for (const [sh, el, wr, side] of [[shL, elbL, wrL, 1], [shR, elbR, wrR, -1]]) {
    g.cone(sh, el, 0.07 * s, 0.056 * s, coat, 0.03);
    g.cone(el, wr, 0.056 * s, 0.043 * s, coat, 0.012);
    // cuff
    const d = v3.norm(v3.sub(wr, el));
    g.cone(v3.add(wr, v3.mul(d, -0.035 * s)), wr, 0.05 * s, 0.049 * s, coat, 0.004);
    // hand
    if (spec.mittens) {
      const mitt = mat(M.WOOL, lin(spec.mittenColor ?? 0x3a2420), 0.86, 0, 3);
      const mid = v3.add(wr, v3.mul(d, 0.05 * s));
      g.cone(wr, mid, 0.03 * s, 0.037 * s, mitt, 0.012);
      g.sphere(v3.add(mid, v3.mul(d, 0.01 * s)), 0.034 * s, mitt, 0.02);
      g.cone(v3.add(wr, v3.mul(d, 0.018 * s)), v3.add(mid, [side * 0.04 * s, 0.008 * s, 0.008 * s]), 0.015 * s, 0.013 * s, mitt, 0.008);
      continue;
    }
    const palm = v3.add(wr, v3.mul(d, 0.045 * s));
    g.cone(wr, palm, 0.026 * s, 0.032 * s, skin, 0.012);
    let across = v3.cross(d, [0, 0, 1]);
    if (v3.len(across) < 0.2) across = v3.cross(d, [1, 0, 0]);
    across = v3.norm(across);
    const curl = v3.norm(v3.cross(across, d));
    for (let f = 0; f < 4; f++) {
      const base = v3.add(palm, v3.mul(across, (f - 1.5) * 0.017 * s));
      const mid = v3.add(base, v3.mul(d, 0.04 * s));
      const tip = v3.add(mid, v3.add(v3.mul(d, 0.022 * s), v3.mul(curl, 0.014 * s * side)));
      g.cone(base, mid, 0.0095 * s, 0.0085 * s, skin, 0.004);
      g.cone(mid, tip, 0.0085 * s, 0.0075 * s, skin, 0.003);
    }
    g.cone(v3.add(wr, v3.mul(across, 0.028 * s * side)), v3.add(palm, v3.add(v3.mul(across, 0.05 * s * side), v3.mul(d, 0.015 * s))), 0.012 * s, 0.009 * s, skin, 0.008);
  }
  // neck and head
  { const s = hs;
  if (spec.hood) {
    g.ellipsoid(hp(0, 0.028, -0.026), [0.112 * s, 0.127 * s, 0.122 * s], coat, 0.02, headRot);
    g.cone(hp(0, -0.04, -0.07), v3.add(neck, v3.mul(torsoUp, -0.05 * s)), 0.07 * s, 0.12 * s, coat, 0.05);
    g.ellipsoid(hp(0, -0.004, 0.082), [0.083 * s, 0.104 * s, 0.088 * s], coat, 0.012, headRot, true);
    // stitched brim round the face, a little forward at the top, and the peak behind
    g.cone(hp(0, 0.085, -0.095), hp(0, 0.112, -0.15), 0.052 * s, 0.012 * s, coat, 0.045);
    const rim = (a) => hp(Math.cos(a) * 0.087, Math.sin(a) * 0.108 - 0.002, 0.056 + 0.024 * Math.max(0, Math.sin(a)));
    for (let i = 0; i < 18; i++) {
      const a0 = (i / 18) * Math.PI * 2, a1 = ((i + 1) / 18) * Math.PI * 2;
      g.cone(rim(a0), rim(a1), 0.012 * s, 0.012 * s, coat, 0.006);
    }
  }
  g.cone(v3.add(neck, v3.mul(torsoUp, -0.04 * s)), head, 0.05 * s, 0.048 * s, skin, 0.01);
  g.ellipsoid(hp(0, 0.012, -0.005), [0.077 * s, 0.098 * s, 0.092 * s], skin, 0.018, headRot);
  g.ellipsoid(hp(0, -0.042, 0.022), [0.055 * s, 0.047 * s, 0.062 * s], skin, 0.03, headRot); // jaw
  g.sphere(hp(0, -0.075, 0.062), 0.017 * s, skin, 0.02); // chin
  for (const sx of [-1, 1]) {
    g.sphere(hp(sx * 0.04, -0.018, 0.058), (young ? 0.017 : 0.022) * s, skin, 0.028); // cheekbones
    g.sphere(hp(sx * 0.031, 0.012, 0.09), 0.0165 * s, skin, 0.012, true); // eye sockets
    g.cone(hp(sx * 0.014, 0.033, 0.083), hp(sx * 0.052, 0.028, 0.07), 0.009 * s, 0.006 * s, skin, 0.012); // brow
    g.cone(hp(sx * 0.019, 0.0205, 0.081), hp(sx * 0.043, 0.019, 0.078), 0.0046 * s, 0.0042 * s, skin, 0.003); // upper lid
    g.cone(hp(sx * 0.02, 0.0025, 0.08), hp(sx * 0.042, 0.003, 0.078), 0.0038 * s, 0.0034 * s, skin, 0.003); // lower lid
    g.ellipsoid(hp(sx * 0.079, -0.004, -0.004), [0.012 * s, 0.028 * s, 0.019 * s], skin, 0.008, headRot); // ears
    g.sphere(hp(sx * 0.082, -0.004, 0.0), 0.0095 * s, skin, 0.006, true);
  }
  g.cone(hp(0, 0.018, 0.088), hp(0, -0.022, 0.108), 0.0085 * s, 0.0125 * s, skin, 0.012); // nose
  for (const sx of [-1, 1]) g.sphere(hp(sx * 0.011, -0.027, 0.095), 0.0085 * s, skin, 0.008);
  {
    const w = young ? 0.6 : 1;
    g.cone(hp(-0.021 * w, -0.048, 0.083), hp(0.021 * w, -0.048, 0.083), 0.0065 * s * w, 0.0065 * s * w, lip, 0.007);
    g.cone(hp(-0.017 * w, -0.058, 0.08), hp(0.017 * w, -0.058, 0.08), 0.0068 * s * w, 0.0068 * s * w, lip, 0.006);
  }
  for (const sx of [-1, 1]) g.cone(hp(sx * 0.016, 0.031, 0.093), hp(sx * 0.048, 0.027, 0.08), 0.0042 * s, 0.003 * s, hairM, 0.003);

  // hair
  if (!spec.bald && !spec.hood) {
    g.ellipsoid(hp(0, 0.036, -0.016), [0.088 * s, 0.092 * s, 0.098 * s], hairM, 0.008, headRot);
    g.ellipsoid(hp(0, -0.012, -0.045), [0.074 * s, 0.076 * s, 0.062 * s], hairM, 0.02, headRot);
    g.ellipsoid(hp(0, -0.018, 0.07), [0.062 * s, 0.072 * s, 0.05 * s], hairM, 0.008, headRot, true);
    if (female && spec.longHair !== false) {
      for (const sx of [-1, 0, 1]) g.cone(hp(sx * 0.062, 0.005, -0.045), hp(sx * 0.07, -0.19, -0.055), 0.038 * s, 0.026 * s, hairM, 0.03);
    }
  }
  if (spec.hood) {
    // a lock of wet hair under the hood's edge
    g.cone(hp(-0.04, 0.078, 0.068), hp(0.035, 0.07, 0.078), 0.014 * s, 0.01 * s, hairM, 0.006);
  }
  const hatKind = spec.hat ?? (R.chance(0.45) ? R.pick(['brim', 'cap', 'beanie']) : null);
  if (hatKind && !spec.hood) {
    if (hatKind === 'brim') {
      g.ellipsoid(hp(0, 0.075, -0.008), [0.152 * s, 0.011 * s, 0.158 * s], hatM, 0.006, headRot);
      g.cone(hp(0, 0.08, -0.008), hp(0, 0.155, -0.014), 0.088 * s, 0.072 * s, hatM, 0.012);
      g.cone(hp(-0.001, 0.092, -0.008), hp(-0.001, 0.103, -0.009), 0.09 * s, 0.089 * s, mat(M.LEATHER, lin(0x140e0a), 0.45), 0.001);
    } else if (hatKind === 'cap') {
      g.ellipsoid(hp(0, 0.072, -0.012), [0.097 * s, 0.055 * s, 0.108 * s], hatM, 0.008, headRot);
      g.ellipsoid(hp(0, 0.06, 0.095), [0.068 * s, 0.008 * s, 0.05 * s], hatM, 0.006, headRot);
    } else {
      g.ellipsoid(hp(0, 0.06, -0.01), [0.092 * s, 0.083 * s, 0.1 * s], scarfM, 0.006, headRot);
      g.sphere(hp(0, 0.15, -0.012), 0.028 * s, scarfM, 0.008);
    }
  }
  }
  // collar, scarf, buttons, belt, pockets
  for (let i = 0; i < 10; i++) {
    const a0 = (i / 10) * Math.PI * 2, a1 = ((i + 1) / 10) * Math.PI * 2;
    const ring = (a) => v3.add(v3.add(neck, v3.mul(torsoUp, -0.025 * s)), v3.add(v3.mul(right, Math.cos(a) * 0.062 * s), v3.mul(fwd, Math.sin(a) * 0.062 * s)));
    g.cone(ring(a0), ring(a1), 0.022 * s, 0.022 * s, spec.scarf ? scarfM : coat, 0.012);
  }
  if (spec.scarf) {
    const a = v3.add(neck, v3.add(v3.mul(torsoUp, -0.05 * s), v3.mul(fwd, 0.09 * s)));
    g.cone(a, v3.add(a, v3.add(v3.mul(torsoUp, -0.26 * s), v3.mul(fwd, 0.068 * s))), 0.027 * s, 0.021 * s, scarfM, 0.01);
  }
  for (let i = 0; i < 4; i++) {
    const c = v3.add(v3.add(hip, v3.mul(torsoUp, (0.06 + i * 0.11) * s)), v3.mul(fwd, (0.152 - (i === 3 ? 0.012 : 0)) * s * wide));
    g.sphere(c, 0.0135 * s, button, 0.002);
  }
  if (!spec.raincoat) g.cone(v3.add(hip, [-0.0001, 0.07 * s, 0]), v3.add(hip, [0.0001, 0.095 * s, 0]), 0.154 * s * wide, 0.154 * s * wide, boot, 0.003);
  if (!spec.hood) {
    const lapel = mat(coat.id, v3.mul(coat.color, 0.7), coat.rough, coat.param, coat.seed + 3);
    for (const sx of [-1, 1]) {
      const top = v3.add(neck, v3.add(v3.mul(torsoUp, -0.06 * s), v3.add(v3.mul(fwd, 0.108 * s), v3.mul(right, sx * 0.06 * s))));
      const low = v3.add(chest, v3.add(v3.mul(torsoUp, -0.02 * s), v3.add(v3.mul(fwd, 0.158 * s * wide), v3.mul(right, sx * 0.012 * s))));
      g.cone(top, low, 0.018 * s, 0.008 * s, lapel, 0.004);
    }
    // pocket flaps
    for (const sx of [-1, 1]) {
      const c = v3.add(hip, v3.add(v3.mul(torsoUp, 0.0), v3.add(v3.mul(fwd, 0.138 * s * wide), v3.mul(right, sx * 0.08 * s))));
      g.cone(v3.add(c, v3.mul(right, -0.03 * s)), v3.add(c, v3.mul(right, 0.03 * s)), 0.011 * s, 0.011 * s, lapel, 0.003);
    }
  }

  if (spec.raincoat) {
    // storm placket, patch pockets with flaps and a stitched hem
    const seam = mat(coat.id, v3.mul(coat.color, 0.5), coat.rough, coat.param, coat.seed + 5);
    const len2 = spec.long ?? 0.3;
    const hemR = (spec.flareR ?? 0.14 + len2 * 0.2) * s;
    const bottom = v3.add(v3.add(hip, [0, -len2 * s, 0]), P.flare || [0, 0, 0]);
    const front = (u, r) => v3.add(u, v3.mul(fwd, r));
    g.cone(front(v3.add(neck, v3.mul(torsoUp, -0.09 * s)), 0.126 * s), front(chest, 0.158 * s * wide), 0.011 * s, 0.011 * s, seam, 0.003);
    g.cone(front(chest, 0.158 * s * wide), front(v3.add(hip, [0, 0.02, 0]), 0.15 * s * wide), 0.011 * s, 0.011 * s, seam, 0.003);
    g.cone(front(v3.add(hip, [0, 0.02, 0]), 0.15 * s * wide), front(v3.add(bottom, [0, 0.03 * s, 0]), hemR * 0.97), 0.011 * s, 0.011 * s, seam, 0.003);
    for (const sx of [-1, 1]) {
      const c = v3.add(v3.lerp(hip, bottom, 0.35), v3.add(v3.mul(fwd, 0.148 * s), v3.mul(right, sx * 0.1 * s)));
      g.cone(v3.add(c, v3.mul(right, -0.045 * s)), v3.add(c, v3.mul(right, 0.045 * s)), 0.016 * s, 0.016 * s, seam, 0.004);
    }
    // side seams, a yoke across the shoulders and folds where the cloth gathers
    for (const sx of [-1, 1]) {
      const side = (u, r) => v3.add(u, v3.mul(right, sx * r));
      g.cone(side(chest, 0.17 * s * wide), side(v3.add(hip, [0, 0.03, 0]), 0.155 * s * wide), 0.009 * s, 0.009 * s, seam, 0.003);
      g.cone(side(v3.add(hip, [0, 0.03, 0]), 0.155 * s * wide), side(v3.add(bottom, [0, 0.02 * s, 0]), hemR * 0.99), 0.009 * s, 0.009 * s, seam, 0.003);
      g.cone(side(v3.add(neck, v3.mul(torsoUp, -0.06 * s)), 0.07 * s), side(v3.add(chest, v3.add(v3.mul(torsoUp, 0.05 * s), v3.mul(fwd, -0.12 * s))), 0.06 * s), 0.008 * s, 0.008 * s, seam, 0.003);
      for (let k = 0; k < 3; k++) {
        const a = v3.add(side(v3.lerp(hip, bottom, 0.1 + 0.27 * k), 0.15 * s), v3.mul(fwd, (0.03 - 0.05 * k) * s));
        g.cone(a, v3.add(a, v3.add(v3.mul(fwd, -0.09 * s), [0, -0.045 * s, 0])), 0.013 * s, 0.002 * s, coat, 0.012);
      }
    }
    for (let i = 0; i < 22; i++) {
      const a0 = (i / 22) * Math.PI * 2, a1 = ((i + 1) / 22) * Math.PI * 2;
      const ring = (a) => v3.add(bottom, v3.add([0, 0.012 * s, 0], v3.add(v3.mul(right, Math.cos(a) * hemR * 0.98), v3.mul(fwd, Math.sin(a) * hemR * 0.98))));
      g.cone(ring(a0), ring(a1), 0.01 * s, 0.01 * s, seam, 0.003);
    }
  }

  if (spec.coatOverHead) {
    // a second coat held up over head and shoulders
    const c2 = mat(M.WOOL, lin(spec.coatOverHead), 0.85, 0, 7);
    const top = v3.add(head, [0, 0.17 * s, 0.01]);
    g.ellipsoid(v3.add(top, [0, 0, 0]), [0.24 * s, 0.04 * s, 0.18 * s], c2, 0.03);
    g.cone(top, v3.add(handL, [0, 0.03, 0.01]), 0.04 * s, 0.025 * s, c2, 0.05);
    g.cone(top, v3.add(handR, [0, 0.03, 0.01]), 0.04 * s, 0.025 * s, c2, 0.05);
    g.cone(v3.add(top, [0, -0.02, -0.12 * s]), v3.add(neck, [0, -0.05 * s, -0.3 * s]), 0.09 * s, 0.05 * s, c2, 0.06);
    g.ellipsoid(v3.add(neck, [0, 0.07 * s, -0.19 * s]), [0.22 * s, 0.2 * s, 0.035 * s], c2, 0.05, [0, -0.7, 0]);
  }

  const eyes = [];
  for (const sx of [-1, 1]) eyes.push({ p: hp(sx * 0.031, 0.0115, young ? 0.0695 : 0.0712), r: (young ? 0.0102 : 0.0112) * hs, look: hf });

  return { sdf: g, eyes, head, handL: wrL, handR: wrR, neck, hip };
}

// cloth wrinkles: layered sines, larger on coats
export function clothFolds(x, y, z, m) {
  if (!m) return 0;
  if (m.id === M.WOOL || m.id === M.CLOTH) {
    const a = Math.sin(x * 61 + Math.sin(y * 23) * 2.2 + z * 17) * Math.sin(y * 31 + z * 43 + Math.sin(x * 19) * 1.7);
    const b = Math.sin(y * 13 + Math.sin(x * 29 + z * 31) * 1.4);
    return a * 0.0035 + b * 0.002;
  }
  if (m.id === M.LEATHER && m.param === 2) {
    // oilskin creases: fewer and sharper than wool
    return Math.sin(y * 47 + Math.sin(x * 21 + z * 25) * 2.6) * Math.sin(x * 17 - z * 23 + y * 9) * 0.0045;
  }
  if (m.id === M.HAIR) return Math.sin(x * 420 + y * 60 + Math.sin(z * 90)) * 0.0016 + Math.sin(z * 380 - y * 90) * 0.0014;
  return 0;
}

export function addPerson(mesh, proxy, spec, pos, yaw, res = 0.012) {
  const p = buildPerson(spec);
  const local = new Mesh(8192);
  p.sdf.polygonize(local, res, clothFolds);
  // eyes
  for (const e of p.eyes) {
    local.use(M.EYE, lin(0xd8d2ca), 0.08, 0, 0);
    const start = local.n;
    local.sphere(e.p, e.r, 12, 8);
    // store the angle from the gaze axis in uv for the iris
    for (let i = start; i < local.n; i++) {
      const nx = local.nor[i * 3], ny = local.nor[i * 3 + 1], nz = local.nor[i * 3 + 2];
      local.uv[i * 2] = Math.acos(Math.max(-1, Math.min(1, nx * e.look[0] + ny * e.look[1] + nz * e.look[2])));
      local.uv[i * 2 + 1] = 0;
    }
  }
  mesh.push().translate(pos[0], pos[1], pos[2]).rotateY(yaw);
  mesh.append(local);
  mesh.pop();
  if (proxy) {
    const low = new Mesh(2048);
    p.sdf.polygonize(low, 0.045);
    proxy.push().translate(pos[0], pos[1], pos[2]).rotateY(yaw);
    proxy.append(low);
    proxy.pop();
  }
  const toWorld = (q) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [pos[0] + q[0] * c + q[2] * s, pos[1] + q[1], pos[2] - q[0] * s + q[2] * c];
  };
  return { head: toWorld(p.head), handL: toWorld(p.handL), handR: toWorld(p.handR), neck: toWorld(p.neck), toWorld };
}

export const POSES = {
  stand: {},
  contrapposto: { hip: [0.02, 0.925, 0], footL: [0.15, 0.07, 0.08], footR: [-0.09, 0.07, -0.03], handL: [0.28, 0.87, 0.06], headYaw: 0.25 },
  pockets: { handL: [0.16, 0.93, 0.12], handR: [-0.16, 0.93, 0.12], elbowL: [1, 0, -0.5], elbowR: [-1, 0, -0.5] },
  crossed: { handL: [-0.1, 1.17, 0.2], handR: [0.1, 1.13, 0.22], elbowL: [1, -0.6, 0.2], elbowR: [-1, -0.6, 0.2] },
  lookUp: { headPitch: 0.62, lean: -0.08, handR: [-0.13, 1.72, 0.1], elbowR: [-1, -0.2, 0.6], handL: [0.27, 0.86, 0.02] },
  point: { headPitch: 0.4, headYaw: -0.2, handR: [-0.22, 1.62, 0.42], elbowR: [-0.6, -1, 0] },
  talk: { handR: [-0.16, 1.2, 0.34], elbowR: [-0.8, -0.8, -0.2], headYaw: 0.35 },
  umbrella: { handR: [-0.06, 1.28, 0.24], elbowR: [-1, -0.8, 0], handL: [0.27, 0.86, 0.02] },
  arm: { handL: [0.3, 1.04, 0.12], elbowL: [0.6, -0.4, -1], headYaw: 0.4 },
  jump: {
    // landing in the puddle: one boot in the water, the other still flying
    hip: [0, 0.9, -0.02], footL: [0.15, 0.4, 0.26], footR: [-0.11, 0.09, 0.02], lean: 0.2,
    handL: [0.46, 1.45, 0.14], handR: [-0.5, 1.2, -0.16], elbowL: [0.5, -1, -0.2], elbowR: [-0.5, -1, -0.5],
    headPitch: -0.38, flare: [0, 0.07, -0.1], toeL: [0.2, 0.25, 1], toeR: [-0.2, -0.15, 1], kneePole: [0, 0.15, 1],
  },
  run: {
    hip: [0, 0.9, 0], lean: 0.34, footL: [0.1, 0.1, 0.55], footR: [-0.1, 0.33, -0.55],
    handL: [0.25, 1.78, 0.34], handR: [-0.25, 1.78, 0.34], elbowL: [1, 0, 0.5], elbowR: [-1, 0, 0.5], headPitch: -0.12, flare: [0, 0.05, -0.16],
  },
  waiter: {
    hip: [0, 0.89, -0.06], lean: 0.5, footL: [0.17, 0.07, 0.14], footR: [-0.15, 0.07, -0.12],
    handL: [0.19, 0.93, 0.52], handR: [-0.19, 0.93, 0.52], elbowL: [1, 0, -0.3], elbowR: [-1, 0, -0.3], headPitch: -0.15,
  },
  cycle: {
    hip: [0, 0.95, -0.14], lean: 0.62, footL: [0.12, 0.2, 0.14], footR: [-0.12, 0.5, 0.18],
    handL: [0.22, 1.04, 0.52], handR: [-0.22, 1.04, 0.52], elbowL: [0.5, -0.5, -0.4], elbowR: [-0.5, -0.5, -0.4], headPitch: -0.05,
  },
  sit: {
    hip: [0, 0.52, -0.05], footL: [0.14, 0.07, 0.4], footR: [-0.12, 0.07, 0.34], lean: -0.05,
    handL: [0.14, 0.66, 0.26], handR: [-0.14, 0.66, 0.26],
  },
  hold: { handL: [0.12, 1.12, 0.3], handR: [-0.12, 1.12, 0.3], elbowL: [1, -0.4, -0.4], elbowR: [-1, -0.4, -0.4] },
  huddle: { handL: [0.02, 1.28, 0.17], handR: [-0.02, 1.22, 0.18], elbowL: [1, -1, 0], elbowR: [-1, -1, 0], headPitch: -0.22, lean: 0.06 },
};
