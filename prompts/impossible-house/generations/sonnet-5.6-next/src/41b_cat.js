// ---------------------------------------------------------------- the cat
const CAT = {
  centre: [-0.95, 0.25], radii: [2.35, 2.55], lapsPerLoop: 2, gaitCycles: 78, duty: 0.64,
  phases: [0.0, 0.25, 0.5, 0.75],                      // left hind, left fore, right hind, right fore
};
// Times in the loop at which each paw lands (used by the soundtrack as well as the animation).
function catPawTimes() {
  const out = [];
  for (let leg = 0; leg < 4; leg++) {
    for (let k = 0; k <= CAT.gaitCycles; k++) {
      const t = ((k - CAT.phases[leg]) * DUR) / CAT.gaitCycles;
      if (t >= 0 && t < DUR) out.push({ t, leg });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
// Position (on the ceiling) and heading of the cat at loop time tau.
function catPose(tau) {
  const a = (tau / DUR) * TAU * CAT.lapsPerLoop + 0.9;
  const [cx, cz] = CAT.centre, [rx, rz] = CAT.radii;
  const pos = V3(cx + Math.cos(a) * rx, 10.0, cz + Math.sin(a) * rz);
  const fwd = V3(-Math.sin(a) * rx, 0, Math.cos(a) * rz).normalize();
  return { pos, fwd };
}

function makeCat(cell, scale = 1.7) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body); cell.solid.add(root);
  const fur = '#d4792c', cream = '#eed8b8', dark = '#7a3d14';
  const add = (fn, parent = body) => { const g = new GB(); fn(g); return cell.dyn(g, { parent }); };
  add((g) => {
    g.mat(MAT.FUR, fur, 0.95, 1.0);
    const pts = [V3(0, 0.235, -0.215), V3(0, 0.248, -0.15), V3(0, 0.238, -0.06), V3(0, 0.232, 0.03), V3(0, 0.242, 0.11), V3(0, 0.262, 0.17)];
    const rad = [0.062, 0.098, 0.092, 0.09, 0.098, 0.065];
    g.tube(new THREE.CatmullRomCurve3(pts).getPoints(24), (s) => { const x = s * 5, i = Math.min(4, Math.floor(x)); return lerp(rad[i], rad[i + 1], x - i); }, 18, true);
    g.mat(MAT.FUR, fur, 0.95, 0.7);
    g.ellipsoid(0, 0.236, -0.17, 0.087, 0.095, 0.1, 18, 12);
    g.ellipsoid(0, 0.245, 0.12, 0.087, 0.098, 0.095, 18, 12);
    g.mat(MAT.FUR, cream, 0.95, 0.0);
    g.ellipsoid(0, 0.222, 0.165, 0.062, 0.072, 0.055, 14, 10);
    g.tube([V3(0, 0.27, 0.15), V3(0, 0.325, 0.215)], (s) => lerp(0.068, 0.052, s), 14);
    g.mat(MAT.FUR, '#2e6f6a', 0.7, 0.0);                       // teal collar
    const ring = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU; ring.push(V3(Math.cos(a) * 0.06, 0.302 + Math.sin(a) * 0.036, 0.19 - Math.sin(a) * 0.036)); }
    g.tube(ring, 0.009, 6, false);
    g.mat(MAT.BRASS, PAL.brass, 0.2); g.ellipsoid(0, 0.262, 0.234, 0.016, 0.018, 0.016, 10, 8);
  });
  const head = new THREE.Group(); head.position.set(0, 0.345, 0.235); body.add(head);
  add((g) => {
    g.mat(MAT.FUR, fur, 0.95, 0.85);
    g.ellipsoid(0, 0.01, 0.02, 0.08, 0.07, 0.07, 20, 14);
    g.mat(MAT.FUR, cream, 0.95, 0.0);
    for (const s of [-1, 1]) g.ellipsoid(s * 0.022, -0.017, 0.077, 0.029, 0.022, 0.024, 12, 8);
    g.ellipsoid(0, -0.037, 0.063, 0.024, 0.016, 0.022, 10, 8);
    g.mat(MAT.PLAIN, '#d9707a', 0.6); g.ellipsoid(0, -0.003, 0.098, 0.011, 0.008, 0.007, 8, 6);
    for (const s of [-1, 1]) {
      g.mat(MAT.FUR, fur, 0.95, 0.4);
      g.push(M4().compose(V3(s * 0.047, 0.065, 0.012), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, -s * 0.32)), V3(1, 1, 0.55)));
      g.lathe([[0.037, -0.008], [0.019, 0.037], [0.001, 0.064]], 12);
      g.mat(MAT.PLAIN, '#c98274', 0.8);
      g.within(frameM(0, 0.001, 0.009, 0, 0.74), () => g.lathe([[0.033, -0.004], [0.017, 0.036], [0.001, 0.062]], 10));
      g.pop();
      g.mat(MAT.EMIT, '#b9d84a', 0.2, 0.62); g.ellipsoid(s * 0.031, 0.018, 0.082, 0.0165, 0.014, 0.009, 12, 8);
      g.mat(MAT.PLAIN, '#0c0a06', 0.15); g.ellipsoid(s * 0.031, 0.018, 0.0915, 0.0042, 0.0125, 0.003, 8, 8);
      g.mat(MAT.PLAIN, '#efe6d4', 0.6);
      for (let k = -1; k <= 1; k++) g.tube([V3(s * 0.034, -0.015 + k * 0.007, 0.094), V3(s * 0.085, -0.012 + k * 0.016, 0.088), V3(s * 0.128, -0.018 + k * 0.025, 0.07)], 0.0011, 3, false);
    }
  }, head);
  // tail: rebuilt each frame from a swaying curve
  const tailGeo = (tau) => {
    const g = new GB(); g.mat(MAT.FUR, fur, 0.95, 1.0);
    const s1 = Math.sin(cyc(tau, 13)), s2 = Math.sin(cyc(tau, 13, -1.1)), s3 = Math.sin(cyc(tau, 13, -2.3));
    const pts = [V3(0, 0.27, -0.24), V3(0.012 * s1, 0.30, -0.33), V3(0.035 * s1, 0.38, -0.40), V3(0.06 * s2, 0.49, -0.415),
      V3(0.075 * s2, 0.565, -0.37), V3(0.085 * s3, 0.59, -0.30)];
    g.tube(new THREE.CatmullRomCurve3(pts).getPoints(20), (s) => lerp(0.036, 0.024, s), 10, true);
    return g.geometry();
  };
  const tail = cell.dyn(tailGeo(0), { parent: body });
  // legs: two tapered segments and a paw, solved with 2-bone IK
  const seg = (r0, r1, col, st) => add((g) => { g.mat(MAT.FUR, col, 0.95, st); g.tube([V3(0, 0, 0), V3(0, 0.5, 0), V3(0, 1, 0)], (s) => lerp(r0, r1, s), 10, false); g.ellipsoid(0, 0, 0, r0, r0 * 0.1 + 0.02, r0, 10, 6); }, root);
  const legs = [];
  const rig = [[-1, false], [-1, true], [1, false], [1, true]];
  for (const [side, fore] of rig) {
    const upper = seg(fore ? 0.042 : 0.054, 0.027, fur, 0.9), lower = seg(0.028, 0.021, fur, 0.8);
    const joint = add((g) => { g.mat(MAT.FUR, fur, 0.95, 0.4); g.ellipsoid(0, 0, 0, 0.028, 0.028, 0.028, 10, 8); }, root);
    const paw = add((g) => { g.mat(MAT.FUR, cream, 0.95, 0.0); g.ellipsoid(0, 0.004, 0.012, 0.03, 0.022, 0.041, 12, 8); }, root);
    legs.push({ side, fore, upper, lower, joint, paw });
  }
  root.userData.legs = legs; cell.cat = root;
  root.scale.setScalar(scale);
  const place = (mesh, a, b) => {
    const d = b.clone().sub(a), len = d.length();
    mesh.position.copy(a);
    mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
    mesh.scale.set(1, len, 1);
  };
  cell.updates.push((tau) => {
    const { pos, fwd } = catPose(tau);
    const up = V3(0, -1, 0), right = up.clone().cross(fwd).normalize();
    root.position.copy(pos);
    root.quaternion.setFromRotationMatrix(M4().makeBasis(right, up, fwd));
    const g = (tau * CAT.gaitCycles) / DUR;
    const bob = 0.0075 * Math.sin(TAU * 2 * g + 0.6);
    body.position.y = bob;
    head.rotation.set(0.05 * Math.sin(cyc(tau, 9)) - 0.04, 0.32 * Math.sin(cyc(tau, 4, 1.2)) * smooth(0.1, 0.9, 0.5 + 0.5 * Math.sin(cyc(tau, 3))), 0.04 * Math.sin(TAU * g));
    tail.geometry.dispose(); tail.geometry = tailGeo(tau);
    const stanceLen = (CAT.duty * DUR / CAT.gaitCycles) * ((TAU * (CAT.radii[0] + CAT.radii[1]) / 2) * CAT.lapsPerLoop / DUR) / scale;
    legs.forEach((L, i) => {
      let u = (g + CAT.phases[i]) % 1;
      const zc = L.fore ? 0.14 : -0.17;
      let z, lift = 0;
      if (u < CAT.duty) z = zc + stanceLen * (0.5 - u / CAT.duty);
      else { const w = (u - CAT.duty) / (1 - CAT.duty); z = zc + stanceLen * (-0.5 + smooth(0, 1, w)); lift = Math.sin(Math.PI * w) * 0.055; }
      const hip = V3(L.side * (L.fore ? 0.052 : 0.062), 0.225 + bob, L.fore ? 0.125 : -0.165);
      const foot = V3(L.side * 0.062, 0.018 + lift, z);
      const a = 0.135, b = 0.135;
      const d = foot.clone().sub(hip);
      let len = Math.min(d.length(), a + b - 0.002);
      d.normalize();
      const proj = (a * a - b * b + len * len) / (2 * len), h = Math.sqrt(Math.max(0, a * a - proj * proj));
      const bend = V3(0, 0, L.fore ? -1 : 1); bend.sub(d.clone().multiplyScalar(bend.dot(d))).normalize();
      const knee = hip.clone().addScaledVector(d, proj).addScaledVector(bend, h);
      const end = hip.clone().addScaledVector(d, len);
      place(L.upper, hip, knee); place(L.lower, knee, end);
      L.joint.position.copy(knee);
      L.paw.position.copy(end);
      L.paw.rotation.x = lift * 7;
    });
  });
  return root;
}
