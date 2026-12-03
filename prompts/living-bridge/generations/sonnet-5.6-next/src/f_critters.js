// ------------------------------------------------------------------ prey flushed out by the raid: crickets and spiders
const critterMats = solidMaterials(6, { noise: 3 });
const eyeMats = solidMaterials(3, { noise: 0.1, wet: 1 });

// ellipsoid with per-vertex colour; ringN adds segment rings along z
function blobGeo(rx, ry, rz, colorFn, ringN = 0, w = 40, h = 28) {
  const g = new THREE.SphereGeometry(1, w, h);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = ringN ? 1 - 0.07 * Math.pow(Math.abs(Math.cos(z * ringN * Math.PI * 0.5)), 14) : 1;
    p.setXYZ(i, x * rx * k, y * ry * k, z * rz);
  }
  g.computeVertexNormals();
  return paint(g, colorFn);
}
// a limb segment: unit length along +Z, radius profile r0 -> rMid -> r1
function limbGeo(r0, rMid, r1, color, band = 0) {
  const nS = 14, nR = 9, pos = [], idx = [], col = [];
  for (let i = 0; i <= nS; i++) {
    const s = i / nS;
    const r = (s < 0.35 ? lerp(r0, rMid, smooth(0, 0.35, s)) : lerp(rMid, r1, smooth(0.35, 1, s))) * Math.sqrt(clamp(Math.min(s, 1 - s) / 0.06, 0.15, 1));
    for (let j = 0; j <= nR; j++) {
      const a = j / nR * TAU;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, s);
      const b = band ? 1 - 0.55 * smooth(0.6, 0.9, Math.sin(s * band * Math.PI)) : 1;
      col.push(color[0] * b, color[1] * b, color[2] * b);
    }
  }
  for (let i = 0; i < nS; i++) for (let j = 0; j < nR; j++) { const a = i * (nR + 1) + j, b = a + nR + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// the herring-bone marking on a cricket's jumping thighs
function chevron(geo, dark, pale) {
  const p = geo.attributes.position, c = geo.attributes.aCol;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i)), s = p.getZ(i);
    const side = Math.abs(Math.abs(a) - 1.5708 * 0.25);
    const band = Math.sin(s * 58 - Math.abs(Math.sin(a * 1.0)) * 7.5);
    if (band > 0.35 && s > 0.08 && s < 0.78) c.setXYZ(i, dark[0] * 1.3, dark[1] * 1.3, dark[2] * 1.3);
    else if (Math.sin(a) < -0.45) c.setXYZ(i, pale[0], pale[1], pale[2]);
    if (s > 0.84) c.setXYZ(i, dark[0], dark[1], dark[2]);
  }
  return geo;
}

// short bristles scattered over a geometry
function bristles(geo, count, len, width, color, seed) {
  const R = rng(seed), p = geo.attributes.position, n = geo.attributes.normal;
  const pos = [], idx = [], col = [];
  for (let i = 0; i < count; i++) {
    const v = Math.floor(R() * p.count);
    const P = V3(p.getX(v), p.getY(v), p.getZ(v)), N = V3(n.getX(v), n.getY(v), n.getZ(v));
    const dir = N.clone().add(V3(R.range(-0.5, 0.5), R.range(-0.3, 0.6), R.range(-1.0, 0.2))).normalize();
    const side = dir.clone().cross(N).normalize().multiplyScalar(width * 0.5);
    if (!isFinite(side.x) || side.lengthSq() === 0) side.set(width * 0.5, 0, 0);
    const base = pos.length / 3, l = len * R.range(0.5, 1.5);
    const tip = P.clone().addScaledVector(dir, l);
    pos.push(P.x - side.x, P.y - side.y, P.z - side.z, P.x + side.x, P.y + side.y, P.z + side.z, tip.x, tip.y, tip.z);
    for (let k = 0; k < 3; k++) col.push(...color);
    idx.push(base, base + 1, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function cmesh(parent, geo, mats = critterMats) {
  const m = new THREE.Mesh(geo, mats.mat); m.userData.depthMat = mats.depth; m.frustumCulled = false; parent.add(m); return m;
}
const _zAxis = V3(0, 0, 1), _dirTmp = V3();
function aim(mesh, a, b) {
  _dirTmp.subVectors(b, a); const l = _dirTmp.length() || 1e-4;
  mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(_zAxis, _dirTmp.multiplyScalar(1 / l)); mesh.scale.set(1, 1, l);
}
// two-bone IK: returns knee and (possibly clamped) end
function ik2(root, end, l1, l2, pole) {
  const d = end.clone().sub(root), dist = Math.max(d.length(), 1e-4), cd = clamp(dist, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.005);
  const dn = d.multiplyScalar(1 / dist), a = (l1 * l1 - l2 * l2 + cd * cd) / (2 * cd), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const p = pole.clone().addScaledVector(dn, -pole.dot(dn)).normalize();
  return [root.clone().addScaledVector(dn, a).addScaledVector(p, h), root.clone().addScaledVector(dn, cd)];
}

function makeCricket(seed) {
  const R = rng(seed), g = new THREE.Group();
  const tone = R.range(0.8, 1.2);
  const green = seed === 28;
  const tan = green ? [0.2 * tone, 0.22 * tone, 0.05] : [0.46 * tone, 0.255 * tone, 0.068], dark = green ? [0.06, 0.085, 0.014] : [0.085, 0.04, 0.015], pale = green ? [0.48, 0.43, 0.12] : [0.68, 0.49, 0.19];
  const body = new THREE.Group(); g.add(body);
  const head = cmesh(body, blobGeo(0.36, 0.43, 0.38, (x, y) => (y > 0.18 ? dark : tan))); head.position.set(0, 0.04, 1.16);
  for (const s of [-1, 1]) {
    const e = cmesh(body, blobGeo(0.13, 0.17, 0.17, () => [0.012, 0.007, 0.004], 0, 24, 16), eyeMats); e.position.set(s * 0.29, 0.18, 1.25);
    const palp = cmesh(body, limbGeo(0.05, 0.045, 0.035, pale, 4)); aim(palp, V3(s * 0.14, -0.28, 1.42), V3(s * 0.22, -0.62, 1.62));
  }
  const pro = cmesh(body, blobGeo(0.46, 0.43, 0.44, (x, y, z) => (Math.abs(x) < 0.04 || Math.abs(z) > 0.37 ? dark : tan))); pro.position.set(0, 0.04, 0.66);
  const abd = cmesh(body, blobGeo(0.4, 0.35, 1.08, (x, y) => (y < -0.1 ? pale : dark), 9)); abd.position.set(0, -0.03, -0.46);
  for (const s of [-1, 1]) {
    const wing = blobGeo(0.27, 0.045, 1.02, (x, y, z) => { const v = Math.abs(Math.sin(x * 42 + z * 3)) > 0.93 || Math.abs(Math.sin(z * 17 + x * 12)) > 0.96; return v ? dark : [0.3 * tone, 0.17 * tone, 0.05]; }, 0, 36, 40);
    const w = cmesh(body, wing); w.position.set(s * 0.17, 0.32, -0.52); w.rotation.set(0.05, s * 0.05, -s * 0.42);
    const cercus = cmesh(body, limbGeo(0.055, 0.035, 0.006, dark)); aim(cercus, V3(s * 0.13, 0.02, -1.46), V3(s * 0.42, 0.1, -2.18));
  }
  const antennae = [-1, 1].map(s => {
    const pts = [V3(0, 0, 0), V3(s * 0.45, 0.62, 0.75), V3(s * 1.15, 0.98, 1.05), V3(s * 2.1, 0.85, 0.55), V3(s * 2.75, 0.45, -0.5)];
    const m = cmesh(body, tubeGeo(pts, t => lerp(0.03, 0.007, t), 40, 5, dark)); m.position.set(s * 0.17, 0.32, 1.46); return m;
  });
  const legs = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const hind = k === 2;
    const parts = hind
      ? [cmesh(g, chevron(limbGeo(0.095, 0.172, 0.06, tan), dark, pale)), cmesh(g, limbGeo(0.07, 0.058, 0.042, dark)), cmesh(g, limbGeo(0.048, 0.04, 0.02, tan, 3))]
      : [cmesh(g, limbGeo(0.085, 0.095, 0.058, tan, 5)), cmesh(g, limbGeo(0.058, 0.048, 0.034, tan, 4)), cmesh(g, limbGeo(0.038, 0.032, 0.016, dark))];
    if (hind) {
      const sp = new THREE.Group(); parts[1].add(sp);
      for (let i = 0; i < 7; i++) { const t = 0.28 + i * 0.1; const th = cmesh(sp, limbGeo(0.018, 0.012, 0.002, dark)); aim(th, V3(s * (i % 2 ? 0.04 : -0.04), 0, t), V3(s * (i % 2 ? 0.14 : -0.14), 0.02, t + 0.07)); }
    }
    legs.push({ s, k, parts });
  }
  return { group: g, body, antennae, legs, seed };
}
// air = 0 sitting, 1 at the top of a leap; ext = hind-leg extension (kick)
function poseCricket(c, t, air, ext, pitch) {
  c.body.rotation.x = pitch; c.body.position.y = 0.02 * Math.sin(t * 9 + c.seed);
  c.antennae.forEach((a, i) => a.rotation.set(Math.sin(t * 5.3 + i * 2 + c.seed) * 0.14 + air * 0.25, Math.sin(t * 4.1 + i * 3.3 + c.seed) * 0.22, 0));
  const rotP = v => v.applyAxisAngle(V3(1, 0, 0), pitch);
  for (const L of c.legs) {
    const s = L.s, k = L.k;
    let root, foot, knee, end;
    if (k < 2) {
      root = rotP(V3(s * 0.28, -0.22, k === 0 ? 0.82 : 0.36));
      const rest = V3(s * (k === 0 ? 0.92 : 1.12), -0.72, k === 0 ? 1.4 : 0.2);
      const tuck = rotP(V3(s * 0.62, -0.46, k === 0 ? 1.65 : -0.2));
      foot = rest.lerp(tuck, air);
      const ankle = foot.clone().add(V3(-s * 0.2, 0.1, k === 0 ? -0.08 : 0.03));
      [knee, end] = ik2(root, ankle, 0.62, 0.58, V3(s * 0.5, 1, 0));
      aim(L.parts[0], root, knee); aim(L.parts[1], knee, end); aim(L.parts[2], end, foot);
    } else {
      root = rotP(V3(s * 0.34, -0.1, -0.12));
      const rest = V3(s * 0.88, -0.72, -0.95);
      const kicked = rotP(V3(s * 0.66, -0.62, -2.85));
      const trailing = rotP(V3(s * 0.7, -0.12, -2.4));
      foot = rest.lerp(kicked, ext).lerp(trailing, air * (1 - ext) * 0.8);
      const ankle = foot.clone().add(V3(-s * 0.05, 0.08, 0.32 * (1 - ext)));
      [knee, end] = ik2(root, ankle, 1.45, 1.5, V3(s * 0.35, 1, -0.25));
      aim(L.parts[0], root, knee); aim(L.parts[1], knee, end); aim(L.parts[2], end, foot);
      const sp = L.parts[1].children[0]; if (sp) sp.scale.set(1, 1, 1);
    }
  }
}

function makeSpider(seed) {
  const R = rng(seed), g = new THREE.Group();
  const base = R() < 0.5 ? [0.12, 0.082, 0.052] : [0.2, 0.115, 0.048], stripe = [0.45, 0.33, 0.17], black = [0.025, 0.018, 0.012];
  const body = new THREE.Group(); g.add(body);
  const cg = blobGeo(0.52, 0.34, 0.68, (x, y, z) => (Math.abs(x) < 0.085 ? stripe : Math.abs(Math.abs(x) - 0.3) < 0.07 ? black : base));
  const ceph = cmesh(body, cg); ceph.position.set(0, 0.02, 0.34);
  const ag = blobGeo(0.6, 0.5, 0.82, (x, y, z) => (Math.abs(x) < 0.12 + 0.06 * Math.sin(z * 11) && y > 0 ? stripe : Math.sin(z * 14 + Math.abs(x) * 8) > 0.72 && y > 0.1 ? black : base), 0, 56, 40);
  const abd = cmesh(body, ag); abd.position.set(0, 0.14, -0.86);
  cmesh(abd, bristles(ag, 1300, 0.13, 0.012, [0.2, 0.13, 0.065], seed + 1));
  cmesh(ceph, bristles(cg, 500, 0.1, 0.011, [0.19, 0.125, 0.065], seed + 2));
  const eyes = [[0.09, 0.2, 0.98, 0.075], [0.25, 0.24, 0.88, 0.048], [0.14, 0.31, 0.88, 0.036], [0.3, 0.3, 0.72, 0.042]];
  for (const s of [-1, 1]) {
    for (const [x, y, z, r] of eyes) { const e = cmesh(body, blobGeo(r, r, r, () => [0.008, 0.006, 0.005], 0, 18, 12), eyeMats); e.position.set(s * x, y, z); }
    const chel = cmesh(body, limbGeo(0.14, 0.14, 0.07, black)); aim(chel, V3(s * 0.13, 0, 0.9), V3(s * 0.15, -0.34, 1.12));
    const fang = cmesh(body, limbGeo(0.055, 0.04, 0.006, [0.09, 0.02, 0.008])); aim(fang, V3(s * 0.15, -0.34, 1.12), V3(s * 0.05, -0.52, 1.03));
    const p1 = cmesh(body, limbGeo(0.07, 0.075, 0.05, base, 3)); aim(p1, V3(s * 0.28, -0.08, 0.82), V3(s * 0.5, 0.04, 1.28));
    const p2 = cmesh(body, limbGeo(0.052, 0.062, 0.07, black, 3)); aim(p2, V3(s * 0.5, 0.04, 1.28), V3(s * 0.44, -0.4, 1.58));
  }
  const legs = [];
  const feet = [[1.35, 1.85], [2.05, 0.82], [2.05, -0.38], [1.55, -1.75]];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const m = [cmesh(g, limbGeo(0.13, 0.135, 0.085, base, 2)), cmesh(g, limbGeo(0.09, 0.075, 0.055, base, 4)), cmesh(g, limbGeo(0.055, 0.045, 0.014, black, 3))];
    cmesh(m[0], bristles(m[0].geometry, 70, 0.1, 0.008, [0.25, 0.17, 0.09], seed + 10 + k));
    cmesh(m[1], bristles(m[1].geometry, 70, 0.09, 0.007, [0.25, 0.17, 0.09], seed + 20 + k));
    legs.push({ s, k, parts: m, root: V3(s * 0.36, -0.08, 0.64 - k * 0.19), rest: V3(s * feet[k][0], -0.62, feet[k][1]) });
  }
  return { group: g, body, legs, seed };
}
function poseSpider(sp, t, phase, walk) {
  sp.body.position.y = Math.sin(phase * 4 * Math.PI) * 0.025 * walk;
  sp.body.rotation.y = Math.sin(phase * TAU) * 0.03 * walk;
  for (const L of sp.legs) {
    const group = (L.k + (L.s > 0 ? 0 : 1)) % 2;
    const ph = fract(phase + group * 0.5 + L.k * 0.03);
    let z, lift = 0;
    const duty = 0.56, stride = 0.8;
    if (ph < duty) z = stride * (0.5 - ph / duty); else { const q = (ph - duty) / (1 - duty); z = stride * (q * q * (3 - 2 * q) - 0.5); lift = Math.sin(Math.PI * q) * 0.42; }
    const foot = L.rest.clone(); foot.z += z * walk; foot.y += lift * walk;
    const root = L.root.clone(); root.y += sp.body.position.y;
    const ankle = foot.clone().add(V3(-L.s * 0.28, 0.46, -foot.z * 0.06));
    const [knee, end] = ik2(root, ankle, 1.18, 1.12, V3(L.s * 0.25, 1, 0));
    aim(L.parts[0], root, knee); aim(L.parts[1], knee, end); aim(L.parts[2], end, foot);
    // keep bristle children undistorted across segment lengths
  }
}
