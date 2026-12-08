// The cat in the window, the dog in the doorway and the sparrows under the eaves.
import { SDF } from './sdf.js';
import { M, Mesh } from './mesh.js';
import { v3, lin, Rand } from '../util.js';

const mat = (id, color, rough = 0.8, param = 0, seed = 0) => ({ id, color, rough, param, seed });

// short hairs standing off a surface mesh, combed along `comb`
export function addFur(out, src, count, len, width, comb, R, tint, lenAt) {
  const tris = [];
  let total = 0;
  for (let i = 0; i < src.ni; i += 3) {
    const a = src.idx[i], b = src.idx[i + 1], c = src.idx[i + 2];
    if (src.mat[a * 4] !== M.FUR) continue;
    const pa = [src.pos[a * 3], src.pos[a * 3 + 1], src.pos[a * 3 + 2]];
    const pb = [src.pos[b * 3], src.pos[b * 3 + 1], src.pos[b * 3 + 2]];
    const pc = [src.pos[c * 3], src.pos[c * 3 + 1], src.pos[c * 3 + 2]];
    total += v3.len(v3.cross(v3.sub(pb, pa), v3.sub(pc, pa))) / 2;
    tris.push({ a, b, c, pa, pb, pc, cum: total });
  }
  let k = 0;
  for (let n = 0; n < count; n++) {
    const t = ((n + R.f()) / count) * total;
    while (k < tris.length - 1 && tris[k].cum < t) k++;
    const tr = tris[k];
    let u = R.f(), v = R.f();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const p = v3.add(tr.pa, v3.add(v3.mul(v3.sub(tr.pb, tr.pa), u), v3.mul(v3.sub(tr.pc, tr.pa), v)));
    const nn = [src.nor[tr.a * 3], src.nor[tr.a * 3 + 1], src.nor[tr.a * 3 + 2]];
    let d = v3.sub(comb, v3.mul(nn, v3.dot(comb, nn)));
    d = v3.norm(v3.add(v3.norm(d), v3.mul([R.f() - 0.5, R.f() - 0.5, R.f() - 0.5], 0.6)));
    const dir = v3.norm(v3.add(v3.mul(d, 0.9), v3.mul(nn, 0.55)));
    const l = len * R.range(0.6, 1.35) * (lenAt ? lenAt(p) : 1);
    const side = v3.norm(v3.cross(dir, nn));
    const c0 = [
      Math.pow(src.col[tr.a * 4] / 255, 2), Math.pow(src.col[tr.a * 4 + 1] / 255, 2), Math.pow(src.col[tr.a * 4 + 2] / 255, 2),
    ];
    const s = R.range(0.75, 1.3) * (tint || 1);
    out.use(M.FUR, [c0[0] * s, c0[1] * s, c0[2] * s], 0.6, 1, R.f());
    const q0 = v3.add(p, v3.mul(side, width / 2)), q1 = v3.add(p, v3.mul(side, -width / 2));
    const tip = v3.add(p, v3.mul(dir, l));
    const a = out.vert(q0, nn, 0, 0), b = out.vert(q1, nn, 1, 0), c = out.vert(tip, nn, 0.5, 1);
    out.tri(a, b, c);
  }
}

function eyeball(mesh, p, r, look, color, param) {
  mesh.use(M.EYE, color, 0.04, param, 0);
  const start = mesh.n;
  mesh.sphere(p, r, 20, 14);
  const up = [0, 1, 0];
  const rt = v3.norm(v3.cross(up, look));
  const tu = v3.cross(look, rt);
  for (let i = start; i < mesh.n; i++) {
    const n = [mesh.nor[i * 3], mesh.nor[i * 3 + 1], mesh.nor[i * 3 + 2]];
    // uv = tangent-plane coordinates about the gaze axis, for a slit pupil
    const z = v3.dot(n, look);
    mesh.uv[i * 2] = z > 0 ? v3.dot(n, rt) : 2;
    mesh.uv[i * 2 + 1] = v3.dot(n, tu);
  }
}

/** Sitting cat, facing +z, looking up. Origin under its haunches. */
export function addCat(mesh, proxy, pos, yaw, headPitch = 0.42, headYaw = 0.2) {
  const R = new Rand(77);
  const fur = mat(M.FUR, lin(0x6e5c4c), 0.75, 0, 1);
  const pale = mat(M.FUR, lin(0xb8a896), 0.75, 0, 2);
  const dark = mat(M.FUR, lin(0x3a2e26), 0.75, 0, 3);
  const nose = mat(M.SKIN, lin(0x5c4442), 0.35, 1);
  const muzzle = mat(M.FUR, lin(0xa8968a), 0.75, 0, 2);
  const inner = mat(M.SKIN, lin(0x74504a), 0.65, 1);
  const g = new SDF();
  g.ellipsoid([0, 0.095, -0.045], [0.088, 0.095, 0.105], fur, 0.04);
  g.cone([0, 0.09, -0.04], [0, 0.215, 0.035], 0.082, 0.052, fur, 0.045);
  g.ellipsoid([0, 0.15, 0.062], [0.047, 0.075, 0.035], pale, 0.035);
  for (const sx of [-1, 1]) {
    g.ellipsoid([sx * 0.066, 0.062, -0.03], [0.04, 0.062, 0.072], fur, 0.025);
    g.cone([sx * 0.032, 0.17, 0.062], [sx * 0.034, 0.025, 0.088], 0.027, 0.019, fur, 0.018);
    g.ellipsoid([sx * 0.034, 0.016, 0.104], [0.022, 0.016, 0.028], pale, 0.01);
    g.ellipsoid([sx * 0.078, 0.016, 0.03], [0.022, 0.016, 0.045], pale, 0.012);
    for (let t = -1; t <= 1; t++) g.sphere([sx * 0.034 + t * 0.011, 0.016, 0.127], 0.0085, pale, 0.004);
  }
  // tail curled round the front
  const tail = [[0.0, 0.03, -0.14], [0.085, 0.022, -0.1], [0.12, 0.02, -0.02], [0.105, 0.019, 0.06], [0.055, 0.018, 0.115], [0.0, 0.019, 0.125]];
  for (let i = 0; i + 1 < tail.length; i++) g.cone(tail[i], tail[i + 1], 0.022 - i * 0.002, 0.02 - i * 0.002, i % 2 ? dark : fur, 0.012);

  const cy = Math.cos(headYaw), sy = Math.sin(headYaw), cp = Math.cos(headPitch), sp = Math.sin(headPitch);
  const hf = [sy * cp, sp, cy * cp];
  const hr = v3.norm(v3.cross([0, 1, 0], hf));
  const hu = v3.cross(hf, hr);
  const head = [0.004, 0.268, 0.06];
  const hp = (x, y, z) => v3.add(head, v3.add(v3.add(v3.mul(hr, x), v3.mul(hu, y)), v3.mul(hf, z)));
  const rot = [headYaw, -headPitch, 0];
  g.ellipsoid(hp(0, 0, 0), [0.056, 0.048, 0.049], fur, 0.02, rot);
  for (const sx of [-1, 1]) {
    g.sphere(hp(sx * 0.028, -0.016, 0.024), 0.025, fur, 0.016);
    g.sphere(hp(sx * 0.0105, -0.0215, 0.045), 0.0112, muzzle, 0.005);
    // eye sockets, with lids that give the eyes their almond shape
    g.sphere(hp(sx * 0.022, 0.0065, 0.05), 0.0125, fur, 0.004, true);
    g.cone(hp(sx * 0.0095, 0.0152, 0.046), hp(sx * 0.022, 0.0188, 0.0462), 0.0027, 0.0026, fur, 0.004);
    g.cone(hp(sx * 0.022, 0.0188, 0.0462), hp(sx * 0.0355, 0.0178, 0.039), 0.0026, 0.0022, fur, 0.004);
    g.cone(hp(sx * 0.0105, -0.0033, 0.0462), hp(sx * 0.0345, 0.0006, 0.0398), 0.0027, 0.0023, fur, 0.002);
    // ears
    g.cone(hp(sx * 0.031, 0.03, -0.004), hp(sx * 0.047, 0.082, -0.01), 0.022, 0.003, fur, 0.012);
    g.cone(hp(sx * 0.033, 0.04, 0.012), hp(sx * 0.044, 0.07, 0.002), 0.011, 0.002, inner, 0.005);
  }
  g.sphere(hp(0, -0.0318, 0.0385), 0.0082, muzzle, 0.006);
  g.ellipsoid(hp(0, -0.012, 0.0575), [0.0068, 0.0043, 0.0042], nose, 0.002, rot);
  // forehead stripes
  const stripe = mat(M.FUR, lin(0x54443a), 0.75, 0, 3);
  for (const sx of [-1, 0, 1]) g.cone(hp(sx * 0.01, 0.028, 0.041), hp(sx * 0.021, 0.047, 0.012), 0.0028, 0.002, stripe, 0.005);

  const local = new Mesh(32768);
  g.polygonize(local, 0.0034);
  const furMesh = new Mesh(65536);
  // short on the face, shortest round the eyes and muzzle
  const faceFur = (p) => {
    if (v3.len(v3.sub(p, hp(0, -0.022, 0.048))) < 0.028) return 0.2;
    for (const sx of [-1, 1]) if (v3.len(v3.sub(p, hp(sx * 0.022, 0.0065, 0.048))) < 0.019) return 0.24;
    return v3.len(v3.sub(p, head)) < 0.07 ? 0.6 : 1;
  };
  addFur(furMesh, local, 30000, 0.013, 0.001, [0, -1, -0.45], R, 1.1, faceFur);

  const eyes = [];
  for (const sx of [-1, 1]) {
    const p = hp(sx * 0.022, 0.0065, 0.0385);
    eyeball(local, p, 0.0113, v3.norm(v3.add(hf, v3.mul(hr, sx * 0.12))), lin(0xb0a028), 1);
    eyes.push(p);
  }
  // the mouth: a short line down from the nose that splits
  local.use(M.SKIN, lin(0x3a2822), 0.6, 1, 0);
  local.tube([hp(0, -0.0158, 0.0585), hp(0, -0.0195, 0.0567), hp(0, -0.0232, 0.0546)], () => 0.00058, 6, false);
  for (const sx of [-1, 1]) local.tube([hp(0, -0.0232, 0.0546), hp(sx * 0.0042, -0.0272, 0.0538), hp(sx * 0.0092, -0.0272, 0.0522)], (t) => 0.00058 * (1 - t * 0.55), 6, false);
  // whiskers, still beaded: it has just come in from the rain
  const whiskerTips = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = hp(sx * 0.016, -0.018 - (i % 3) * 0.004, 0.052);
      const spread = (i - 2.5) * 0.011;
      const b = hp(sx * (0.058 + R.f() * 0.012), -0.016 + spread * 0.6, 0.052);
      const c = hp(sx * (0.095 + R.f() * 0.02), -0.03 + spread, 0.035);
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        pts.push(v3.lerp(v3.lerp(a, b, t), v3.lerp(b, c, t), t));
      }
      local.use(M.HAIR, lin(0xe8e0d4), 0.25, 2, 0);
      local.tube(pts, (t) => 0.00042 * (1 - t * 0.7), 5, false);
      whiskerTips.push(c);
      for (let d = 0; d < 2; d++) {
        const u = R.range(0.4, 0.96);
        const q = v3.lerp(v3.lerp(a, b, u), v3.lerp(b, c, u), u);
        local.use(M.GLASS, lin(0xffffff), 0.02, 1, 0);
        local.sphere([q[0], q[1] - 0.0007, q[2]], 0.0007 + R.f() * 0.0008, 10, 8);
      }
    }
  }
  mesh.push().translate(pos[0], pos[1], pos[2]).rotateY(yaw);
  mesh.append(local);
  mesh.append(furMesh);
  mesh.pop();
  if (proxy) {
    const low = new Mesh(2048);
    g.polygonize(low, 0.022);
    proxy.push().translate(pos[0], pos[1], pos[2]).rotateY(yaw);
    proxy.append(low);
    proxy.pop();
  }
}

/** Sitting dog facing +z. */
export function addDog(mesh, proxy, pos, yaw) {
  const R = new Rand(41);
  const fur = mat(M.FUR, lin(0x64401f), 0.8, 0, 4);
  const pale = mat(M.FUR, lin(0xa89272), 0.8, 0, 5);
  const noseM = mat(M.LEATHER, lin(0x14100e), 0.22);
  const g = new SDF();
  g.ellipsoid([0, 0.2, -0.13], [0.15, 0.17, 0.19], fur, 0.05);
  g.cone([0, 0.2, -0.1], [0, 0.44, 0.08], 0.15, 0.105, fur, 0.07);
  g.ellipsoid([0, 0.36, 0.14], [0.095, 0.13, 0.07], pale, 0.05);
  g.cone([0, 0.45, 0.08], [0, 0.6, 0.12], 0.09, 0.065, fur, 0.04);
  for (const sx of [-1, 1]) {
    g.ellipsoid([sx * 0.12, 0.13, -0.09], [0.07, 0.12, 0.14], fur, 0.03);
    g.cone([sx * 0.075, 0.33, 0.14], [sx * 0.08, 0.04, 0.19], 0.047, 0.032, fur, 0.025);
    g.ellipsoid([sx * 0.082, 0.032, 0.22], [0.042, 0.032, 0.055], pale, 0.015);
    g.ellipsoid([sx * 0.145, 0.032, 0.03], [0.045, 0.032, 0.11], pale, 0.02);
    for (let t = -1; t <= 1; t++) g.sphere([sx * 0.082 + t * 0.02, 0.028, 0.265], 0.016, pale, 0.006);
  }
  g.cone([0, 0.06, -0.28], [0.18, 0.03, -0.18], 0.036, 0.016, fur, 0.02);
  const head = [0, 0.66, 0.15];
  g.ellipsoid(head, [0.09, 0.087, 0.095], fur, 0.025);
  g.cone([0, 0.64, 0.2], [0, 0.615, 0.31], 0.055, 0.036, pale, 0.025);
  g.cone([0, 0.595, 0.19], [0, 0.575, 0.27], 0.036, 0.022, pale, 0.015);
  g.ellipsoid([0, 0.632, 0.337], [0.027, 0.02, 0.018], noseM, 0.005);
  for (const sx of [-1, 1]) {
    g.sphere([sx * 0.037, 0.685, 0.234], 0.017, fur, 0.006, true);
    g.cone([sx * 0.07, 0.72, 0.13], [sx * 0.125, 0.6, 0.14], 0.034, 0.024, fur, 0.012);
  }
  g.cone([-0.07, 0.52, 0.09], [0.07, 0.52, 0.09], 0.03, 0.03, mat(M.LEATHER, lin(0x6a1e18), 0.4), 0.008);
  const local = new Mesh(32768);
  g.polygonize(local, 0.0085);
  const furMesh = new Mesh(65536);
  addFur(furMesh, local, 42000, 0.027, 0.0015, [0, -1, -0.5], R, 1.12);
  for (const sx of [-1, 1]) eyeball(local, [sx * 0.037, 0.683, 0.221], 0.0145, v3.norm([sx * 0.25, 0.05, 1]), lin(0x2a1608), 2);
  // whiskers beaded with rain from the doorway
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = [sx * 0.03, 0.605 + (i % 3) * 0.009, 0.285 + (i % 2) * 0.016];
      const b = [sx * (0.075 + R.f() * 0.012), a[1] + (i - 3) * 0.004, a[2] + 0.004];
      const c = [sx * (0.105 + R.f() * 0.02), a[1] - 0.022 + (i - 3) * 0.006, a[2] - 0.014];
      const at = (t) => v3.lerp(v3.lerp(a, b, t), v3.lerp(b, c, t), t);
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push(at(k / 8));
      local.use(M.HAIR, lin(0xcabca8), 0.25, 2, 0);
      local.tube(pts, (t) => 0.0006 * (1 - t * 0.7), 5, false);
      for (let d = 0; d < 3; d++) {
        const q = at(R.range(0.35, 0.97));
        local.use(M.GLASS, lin(0xffffff), 0.02, 0, 0);
        local.sphere([q[0], q[1] - 0.0012, q[2]], 0.0012 + R.f() * 0.0012, 10, 8);
      }
    }
  }
  mesh.push().translate(pos[0], pos[1], pos[2]).rotateY(yaw);
  mesh.append(local);
  mesh.append(furMesh);
  mesh.pop();
  if (proxy) {
    const low = new Mesh(2048);
    g.polygonize(low, 0.04);
    proxy.push().translate(pos[0], pos[1], pos[2]).rotateY(yaw);
    proxy.append(low);
    proxy.pop();
  }
}

let sparrowTemplate = null;
function sparrow() {
  if (sparrowTemplate) return sparrowTemplate;
  const brown = mat(M.FEATHER, lin(0x6a4a30), 0.65, 0, 1);
  const buff = mat(M.FEATHER, lin(0xa89478), 0.65, 0, 2);
  const darkM = mat(M.FEATHER, lin(0x2e2018), 0.65, 0, 3);
  const beak = mat(M.LEATHER, lin(0x2a221c), 0.3);
  const g = new SDF();
  g.ellipsoid([0, 0.04, -0.004], [0.031, 0.033, 0.045], brown, 0.01, [0, -0.35, 0]);
  g.ellipsoid([0, 0.032, 0.012], [0.027, 0.027, 0.03], buff, 0.008);
  g.sphere([0, 0.072, 0.028], 0.021, brown, 0.012);
  g.ellipsoid([0, 0.066, 0.043], [0.012, 0.012, 0.008], buff, 0.005);
  g.ellipsoid([0, 0.086, 0.027], [0.015, 0.008, 0.017], darkM, 0.004);
  g.cone([0, 0.071, 0.046], [0, 0.067, 0.061], 0.0065, 0.0008, beak, 0.001);
  for (const sx of [-1, 1]) {
    g.ellipsoid([sx * 0.026, 0.044, -0.014], [0.009, 0.018, 0.04], darkM, 0.004, [0, -0.3, 0]);
    g.cone([sx * 0.012, 0.014, 0.004], [sx * 0.013, 0.001, 0.008], 0.0023, 0.0018, beak, 0.002);
    g.cone([sx * 0.013, 0.002, 0.004], [sx * 0.016, 0.002, 0.022], 0.0014, 0.001, beak, 0.001);
  }
  g.cone([0, 0.033, -0.035], [0, 0.018, -0.082], 0.012, 0.004, darkM, 0.006);
  const m = new Mesh(4096);
  g.polygonize(m, 0.003);
  const R = new Rand(5);
  const f = new Mesh(8192);
  const asFur = new Mesh(4096);
  asFur.append(m);
  for (let i = 0; i < asFur.n; i++) if (asFur.mat[i * 4] === M.FEATHER) asFur.mat[i * 4] = M.FUR;
  addFur(f, asFur, 1400, 0.0075, 0.0022, [0, -0.35, -1], R, 1.1);
  for (let i = 0; i < f.n; i++) f.mat[i * 4] = M.FEATHER;
  for (const sx of [-1, 1]) {
    m.use(M.EYE, lin(0x120a06), 0.05, 2, 0);
    m.sphere([sx * 0.0175, 0.076, 0.037], 0.0036, 8, 6);
  }
  m.append(f);
  sparrowTemplate = m;
  return m;
}

export function addSparrow(mesh, pos, yaw, scale = 1) {
  mesh.push().translate(pos[0], pos[1], pos[2]).rotateY(yaw).scale(scale);
  mesh.append(sparrow());
  mesh.pop();
}
