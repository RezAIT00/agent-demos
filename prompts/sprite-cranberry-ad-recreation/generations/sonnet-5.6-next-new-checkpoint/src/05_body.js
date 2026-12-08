// ===================== puppet bodies =====================
// rows: [y, halfWidth, halfDepth, centreZ] from the top (neck) to the bottom (hem)
function torsoGeo(rows, { segU = 72, segV = 48, lump = 0.012, seed = 2, exp = 0.82 } = {}) {
  const keys = rows.map((r) => [-r[0], [r[1], r[2], r[3] || 0, r[0]]]);
  const pos = [], uv = [], idx = [];
  const y0 = rows[0][0], y1 = rows[rows.length - 1][0];
  for (let j = 0; j <= segV; j++) {
    const y = lerp(y0, y1, j / segV);
    const [w, d, cz] = spline(-y, keys);
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const th = (u - 0.5) * Math.PI * 2;
      const sn = Math.sin(th), cs = Math.cos(th);
      const x = Math.sign(sn) * Math.abs(sn) ** exp * w;
      const z = Math.sign(cs) * Math.abs(cs) ** exp * d + cz;
      const n = 1 + (noise3(x * 2.4 + seed, y * 2.4, z * 2.4) - 0.5) * lump * 4;
      pos.push(x * n, y, (z - cz) * n + cz);
      uv.push(u, 1 - j / segV);
    }
  }
  const row = segU + 1;
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // stitch the seam normals
  const nr = g.attributes.normal;
  for (let j = 0; j <= segV; j++) {
    const a = j * row, b = a + segU;
    const n = V3().fromBufferAttribute(nr, a).add(V3().fromBufferAttribute(nr, b)).normalize();
    nr.setXYZ(a, n.x, n.y, n.z);
    nr.setXYZ(b, n.x, n.y, n.z);
  }
  return g;
}

// a bendable tube limb through up to 5 control points; call set() to repose
class Limb {
  constructor(mat, radii, { seg = 36, radial = 18, uvLen = 1 } = {}) {
    this.radii = radii; // [[v, r], ...]
    this.seg = seg;
    this.radial = radial;
    this.uvLen = uvLen;
    const n = (seg + 1) * (radial + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const uv = new Float32Array(n * 2);
    const idx = [];
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= radial; j++) uv.set([j / radial, (i / seg) * uvLen], (i * (radial + 1) + j) * 2);
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j, b = a + radial + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.curve = new THREE.CatmullRomCurve3([V3(), V3(0, -1, 0)], false, 'centripetal');
  }
  radius(v) { return kf(v, this.radii); }
  set(points) {
    this.curve.points = points.map((p) => (p.isVector3 ? p : V3(p[0], p[1], p[2])));
    this.curve.updateArcLengths();
    const g = this.mesh.geometry;
    const pos = g.attributes.position.array, nor = g.attributes.normal.array;
    const { seg, radial } = this;
    const T = V3(), N = V3(), B = V3(), C = V3(), prev = V3();
    this.curve.getTangentAt(0, prev);
    N.set(0, 0, 1);
    if (Math.abs(prev.z) > 0.9) N.set(1, 0, 0);
    N.addScaledVector(prev, -N.dot(prev)).normalize();
    let k = 0;
    for (let i = 0; i <= seg; i++) {
      const v = i / seg;
      this.curve.getPointAt(v, C);
      this.curve.getTangentAt(v, T);
      N.addScaledVector(T, -N.dot(T)).normalize();
      B.crossVectors(T, N);
      const end = v < 0.06 ? Math.sqrt(Math.max(0.05, 1 - ((0.06 - v) / 0.06) ** 2)) : 1;
      const r = this.radius(v) * end * (1 + 0.03 * Math.sin(v * 37) * Math.sin(v * 11));
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        const cx = Math.cos(a), sy = Math.sin(a);
        const nx = N.x * cx + B.x * sy, ny = N.y * cx + B.y * sy, nz = N.z * cx + B.z * sy;
        nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
        pos[k] = C.x + nx * r; pos[k + 1] = C.y + ny * r; pos[k + 2] = C.z + nz * r;
        k += 3;
      }
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.normal.needsUpdate = true;
    g.computeBoundingSphere();
  }
}

// ---------- hands ----------
const HAND_POSES = {
  relaxed: { curl: [0.22, 0.28, 0.34, 0.42], spread: 0.015, thumb: 0.25 },
  open: { curl: [0.02, 0.0, 0.02, 0.06], spread: 0.075, thumb: -0.1 },
  splay: { curl: [0.14, 0.18, 0.16, 0.24], spread: 0.12, thumb: -0.2 },
  fist: { curl: [1, 1, 1, 1], spread: 0, thumb: 0.9 },
  hold: { curl: [0.52, 0.58, 0.62, 0.66], spread: 0.005, thumb: 0.55 },
  cup: { curl: [0.32, 0.36, 0.4, 0.46], spread: 0.01, thumb: 0.35 },
  point: { curl: [0.0, 0.92, 1, 1], spread: 0, thumb: 0.85 },
  pinch: { curl: [0.42, 0.6, 0.72, 0.8], spread: 0.02, thumb: 0.8 },
};
const HAND_CACHE = new Map();
function handGeo(name) {
  if (HAND_CACHE.has(name)) return HAND_CACHE.get(name);
  const p = HAND_POSES[name];
  const segs = [];
  const bx = [-0.172, -0.058, 0.058, 0.17];
  const lens = [0.22, 0.25, 0.235, 0.18];
  const rad = [0.064, 0.066, 0.062, 0.054];
  for (let i = 0; i < 4; i++) {
    const c = p.curl[i];
    const a1 = c * 1.25, a2 = a1 + c * 1.45;
    const sx = (i - 1.5) * p.spread;
    const b = [bx[i], 0.5 - Math.abs(i - 1.5) * 0.022, 0.0];
    const m = [b[0] + sx, b[1] + Math.cos(a1) * lens[i], b[2] + Math.sin(a1) * lens[i]];
    const t = [m[0] + sx * 0.7, m[1] + Math.cos(a2) * lens[i] * 0.85, m[2] + Math.sin(a2) * lens[i] * 0.85];
    segs.push([b, m, rad[i] * 1.08, rad[i]], [m, t, rad[i], rad[i] * 0.84]);
  }
  const th = p.thumb;
  const t0 = [-0.14, 0.08, 0.03], t1 = [-0.34 + th * 0.05, 0.27, 0.07 + th * 0.12], t2 = [-0.42 + th * 0.26, 0.45 - th * 0.03, 0.09 + th * 0.2];
  segs.push([t0, t1, 0.12, 0.085], [t1, t2, 0.085, 0.062]);
  const f = (x, y, z) => {
    let d = sdRB(x, y, z, 0, 0.28, -0.005, 0.235, 0.27, 0.105, 0.1);
    d = smin(d, sdC(x, y, z, 0, -0.22, 0, 0, 0.12, 0, 0.165, 0.18), 0.09);
    let fg = 9;
    for (const [a, b, ra, rb] of segs) fg = Math.min(fg, sdC(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], ra, rb));
    return smin(d, fg, 0.05);
  };
  const right = surfaceNets(f, [-0.6, -0.42, -0.28], [0.52, 1.14, 0.75], 0.026);
  const pair = { right, left: mirrorX(right) };
  HAND_CACHE.set(name, pair);
  return pair;
}
// orient a hand: fingers along `dir`, palm facing `palm`
function orientHand(obj, dir, palm) {
  const y = V3(...dir).normalize();
  const z = V3(...palm);
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = V3().crossVectors(y, z);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

// ---------- a whole puppet ----------
// Local units: head half-height = 1, origin = centre of the head.
function makePuppet(cfg) {
  const g = new THREE.Group();
  const body = group(g);
  const headPivot = group(g, 0, -0.85, -0.05);
  const head = makeHead(cfg.head);
  head.g.position.set(0, 0.85, 0.05);
  headPivot.add(head.g);

  let torso = null;
  if (cfg.torso) {
    torso = mesh(torsoGeo(cfg.torso.rows, cfg.torso.opts), cfg.torso.mat, body);
    if (cfg.torso.fuzz) addFuzz(torso, { count: cfg.torso.fuzz.count ?? 3500, length: cfg.torso.fuzz.length ?? 0.07, color: cfg.torso.fuzz.color, seed: cfg.head.seed || 1 });
  }
  if (cfg.collar) {
    const c = cfg.collar;
    const geo = new THREE.CylinderGeometry(c.r, c.r * 1.16, c.h, 44, 6, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / c.h + 0.5;
      const k = 1 + 0.09 * Math.sin(y * Math.PI * 3);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    const col = mesh(geo, c.mat, body, 0, c.y, c.z || -0.08);
    mesh(TOR(c.r * 1.02, 0.07, 10, 44), c.mat, col, 0, c.h / 2, 0, { r: [Math.PI / 2, 0, 0] });
    if (c.fuzz) addFuzz(col, { count: 800, length: 0.06, color: c.fuzz });
  }

  const arms = {};
  const A = cfg.arm || {};
  const sleeveMat = A.mat;
  const handMat = cfg.handMat || mcached('hand' + head.s.skin, () => clay(head.s.skin, { bump: 0.006, bumpScale: 9, mottle: 0.1 }));
  for (const [name, side] of [['R', -1], ['L', 1]]) {
    if (!sleeveMat) break;
    const r = A.r || 0.34;
    const limb = new Limb(sleeveMat, [[0, r * 1.12], [0.45, r * 0.9], [0.78, r * 0.8], [0.86, r * 0.82], [0.9, r * (A.cuff ?? 0.98)], [1, r * (A.cuff ?? 0.96) * 0.92]], { uvLen: 2.2 });
    body.add(limb.mesh);
    const cuff = mesh(TOR(r * 0.62, r * 0.24, 10, 28), A.cuffMat || sleeveMat, body);
    const hand = mesh(handGeo('relaxed')[side < 0 ? 'right' : 'left'], handMat, body);
    hand.scale.setScalar(A.hand ?? 0.82);
    hand.frustumCulled = false;
    const bare = A.bare ? new Limb(handMat, [[0, r * 0.62], [1, r * 0.45]], { seg: 16, radial: 12 }) : null;
    if (bare) body.add(bare.mesh);
    arms[name] = {
      side, limb, hand, cuff, bare, pose: 'relaxed',
      // shoulder, elbow, wrist in puppet space; dir = finger direction; palm = palm normal
      set(sh, el, wr, pose = 'relaxed', dir, palm = [0, 0, 1]) {
        const S3 = V3(...sh), E3 = V3(...el), W3 = V3(...wr);
        const fore = W3.clone().sub(E3).normalize();
        if (bare) {
          const sleeveEnd = S3.clone().lerp(E3, 0.92);
          limb.set([S3, S3.clone().lerp(sleeveEnd, 0.5), sleeveEnd]);
          bare.set([sleeveEnd.clone().lerp(S3, 0.1), E3, E3.clone().lerp(W3, 0.55), W3]);
          cuff.position.copy(sleeveEnd);
          cuff.quaternion.setFromUnitVectors(V3(0, 0, 1), E3.clone().sub(S3).normalize());
        } else {
          limb.set([S3, S3.clone().lerp(E3, 0.55), E3, E3.clone().lerp(W3, 0.55), W3]);
          cuff.position.copy(W3).addScaledVector(fore, -0.05);
          cuff.quaternion.setFromUnitVectors(V3(0, 0, 1), fore);
        }
        if (this.pose !== pose) { hand.geometry = handGeo(pose)[side < 0 ? 'right' : 'left']; this.pose = pose; }
        else hand.geometry = handGeo(pose)[side < 0 ? 'right' : 'left'];
        hand.position.copy(W3).addScaledVector(fore, 0.06);
        orientHand(hand, dir || [fore.x, fore.y, fore.z], palm);
      },
    };
  }

  const legParts = [];
  if (cfg.legs) {
    const L = cfg.legs;
    for (const side of [-1, 1]) {
      const r = L.r || 0.36;
      const limb = new Limb(L.mat, [[0, r * 1.15], [0.5, r * 0.86], [0.92, r * 0.66], [1, r * 0.7]], { uvLen: 3 });
      body.add(limb.mesh);
      legParts.push(limb.mesh);
      const hip = [side * L.hipX, L.hipY, 0], knee = [side * L.hipX * 1.08, (L.hipY + L.footY) / 2, 0.08], foot = [side * L.footX, L.footY, 0];
      limb.set([hip, knee, foot]);
      if (L.fuzz) addFuzz(limb.mesh, { count: 1200, length: 0.06, color: L.fuzz });
      if (L.shoe) legParts.push(L.shoe(body, side, foot));
    }
  }
  const api = {
    g, body, head, headPivot, torso, arms, legParts,
    face(p) { head.setFace(p); },
    // head pose: yaw, pitch (positive looks down), roll
    look(yaw = 0, pitch = 0, roll = 0) { headPivot.rotation.set(pitch, yaw, roll, 'YXZ'); },
  };
  api.look(0, 0, 0);
  return api;
}

// generic shoe
function shoeBuilder(color, sole, accent) {
  return (parent, side, foot) => {
    const g = group(parent, foot[0], foot[1] - 0.1, foot[2] + 0.12);
    const m = glossy(color, { rough: 0.5 });
    mesh(RBOX(0.66, 0.5, 1.1, 0.24), m, g, 0, 0, 0.12);
    mesh(CYL(0.3, 0.34, 0.5, 20), m, g, 0, 0.26, -0.14);
    mesh(RBOX(0.74, 0.16, 1.2, 0.07), std(sole, { roughness: 0.7 }), g, 0, -0.27, 0.12);
    if (accent) {
      mesh(RBOX(0.69, 0.1, 0.7, 0.04), std(accent), g, 0, -0.1, 0.1);
      mesh(RBOX(0.1, 0.42, 0.06, 0.02), std(accent), g, 0, 0.3, 0.18);
    }
    for (let i = 0; i < 4; i++) mesh(CYL(0.025, 0.025, 0.42, 6), std(accent || '#c9a070'), g, 0, 0.28 - i * 0.07, 0.17 + i * 0.1, { r: [0, 0, Math.PI / 2] });
    g.rotation.y = side * 0.18;
    return g;
  };
}
