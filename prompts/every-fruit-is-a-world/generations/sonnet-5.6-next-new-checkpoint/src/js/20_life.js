// ---------------------------------------------------------------- shared inhabitants at 1:1000 (1 mm = 1 m)

// ---------- generic vertex-coloured material with per-instance tint on chosen vertices (amat.w < 0 => tinted)
function propMaterial({ name = 'prop', grain = 9.0, sunScale = null, ambScale = null, vertex = '', vertexPars = '', coat = 0.0, side } = {}) {
  return makeMaterial({
    name, side,
    varyings: 'varying vec3 vCol; varying vec4 vMat;',
    vertexPars: `attribute vec3 acol; attribute vec4 amat; attribute vec3 itint; attribute float iph; ${vertexPars}`,
    vertex: `
      vCol = acol; vMat = amat;
      if (amat.w < -0.5) vCol *= itint;
      ${vertex}`,
    surface: `
      float g = vnoise(vObj*${grain.toFixed(2)});
      s.albedo = vCol * (0.84 + 0.32*g);
      s.rough = vMat.x; s.trans = vMat.y; s.transColor = sat3(vCol*1.5);
      s.wrap = vMat.y*0.5;
      s.coat = max(vMat.z, ${coat.toFixed(2)}); s.coatRough = 0.1;
      s.emissive = vCol * max(0.0, vMat.w) * 1.0;
      ${sunScale ? `s.sunScale = vec3(${sunScale.map((v) => v.toFixed(3))});` : ''}
      ${ambScale ? `s.ambScale = vec3(${ambScale.map((v) => v.toFixed(3))});` : ''}
    `,
  });
}
const TINTED = -1; // amat.w marker

function cyl(r0, r1, h, seg = 7) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, false); g.translate(0, h / 2, 0); return g; }
function sphereG(r, ws = 10, hs = 8) { return new THREE.SphereGeometry(r, ws, hs); }

// ---------- a person, 1.7 mm tall, feet at origin, facing +x
function personGeom(opt = {}) {
  const parts = [];
  const skin = C3(opt.skin || '#b9774a'), shirt = new THREE.Color(1, 1, 1), pants = C3(opt.pants || '#2c3a55');
  const limb = (g, id) => { const n = g.attributes.position.count; g.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1)); return g; };
  for (const s of [-1, 1]) {
    parts.push(limb(paint(xform(cyl(0.075, 0.095, 0.78, 6), { p: [0, 0, s * 0.11] }), pants, [0.8, 0, 0, 0]), s));
    parts.push(limb(paint(xform(sphereG(0.085, 8, 6), { p: [0.05, 0.05, s * 0.11], s: [1.5, 0.7, 1] }), C3('#3a2314'), [0.6, 0, 0, 0]), s));
    parts.push(limb(paint(xform(cyl(0.048, 0.062, 0.62, 6), { p: [0, 0.74, s * 0.265], r: [s * -0.13, 0, 0] }), shirt, [0.8, 0.1, 0, TINTED]), -s * 2));
    parts.push(limb(paint(xform(sphereG(0.055, 6, 5), { p: [0, 0.73, s * 0.3] }), skin, [0.6, 0.2, 0, 0]), -s * 2));
  }
  parts.push(limb(paint(xform(cyl(0.16, 0.215, 0.6, 9), { p: [0, 0.76, 0], s: [0.8, 1, 1] }), shirt, [0.8, 0.1, 0, TINTED]), 0));
  parts.push(limb(paint(xform(sphereG(0.215, 10, 7), { p: [0, 1.33, 0], s: [0.8, 0.6, 1] }), shirt, [0.8, 0.1, 0, TINTED]), 0));
  parts.push(limb(paint(xform(sphereG(0.15, 12, 10), { p: [0, 1.55, 0] }), skin, [0.55, 0.25, 0, 0]), 0));
  parts.push(limb(paint(xform(sphereG(0.158, 10, 8), { p: [-0.025, 1.585, 0], s: [1, 0.86, 1.02] }), C3('#1c120b'), [0.5, 0, 0, 0]), 0));
  if (opt.hat === 'cone') parts.push(limb(paint(xform(new THREE.ConeGeometry(0.36, 0.2, 14, 1, true), { p: [0, 1.74, 0] }), C3('#d8b36a'), [0.8, 0.3, 0, 0]), 0));
  if (opt.hat === 'turban') parts.push(limb(paint(xform(sphereG(0.19, 10, 8), { p: [0, 1.65, 0], s: [1, 0.7, 1] }), C3(opt.hatColor || '#f4efe2'), [0.8, 0.2, 0, 0]), 0));
  if (opt.basket) parts.push(limb(paint(xform(cyl(0.14, 0.2, 0.34, 10), { p: [-0.26, 0.86, 0] }), C3('#a8742e'), [0.85, 0, 0, 0]), 0));
  const g = mergeGeoms(parts.map((p) => p));
  return g;
}

const WALK_VERTEX = `
  float gait = uTime*7.0*ispeed + iph;
  if (abs(limb) > 0.5 && ispeed > 0.01) {
    float ang = sin(gait) * 0.45 * sign(limb);
    float py = abs(limb) > 1.5 ? 1.34 : 0.8;
    vec2 q = vec2(p.x, p.y - py);
    float c = cos(ang), sn = sin(ang);
    p.x = q.x*c - q.y*sn; p.y = q.x*sn + q.y*c + py;
  }
  p.y += abs(sin(gait))*0.04*step(0.01, ispeed);
`;
function peopleMaterial(extra = {}) {
  return propMaterial(Object.assign({ name: 'people', vertexPars: 'attribute float limb; attribute float ispeed;', vertex: WALK_VERTEX }, extra));
}

// Walkers follow closed or open polylines on a terrain; updated per time sample.
class Walkers {
  constructor(geom, mat, list, scale = 1) {
    // list: {path:[Vector3], speed mm/s (0 = standing), phase, tint, yaw}
    this.list = list;
    this.scale = scale;
    const items = list.map((w) => ({ p: w.path[0].clone(), s: (w.s ?? 1) * scale }));
    this.mesh = instanced(geom, mat, items, {
      attrs: { itint: [3, (it, i) => { const c = list[i].tint; return [c.r, c.g, c.b]; }], iph: [1, (it, i) => list[i].phase], ispeed: [1, (it, i) => list[i].speed > 0 ? 1 : 0] },
    });
    for (const w of list) {
      const len = [0];
      for (let i = 1; i < w.path.length; i++) len.push(len[i - 1] + w.path[i].distanceTo(w.path[i - 1]));
      w.len = len;
    }
    this.mesh.frustumCulled = false;
    this.update(0);
  }
  update(t) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(), p = V3(), up = V3(0, 1, 0);
    for (let i = 0; i < this.list.length; i++) {
      const w = this.list[i];
      let yaw = w.yaw || 0;
      const total = w.len[w.len.length - 1];
      if (w.speed > 0 && total > 0) {
        // ping-pong along the path
        let d = mod(w.speed * t + w.phase * 3.1, total * 2);
        const back = d > total; if (back) d = total * 2 - d;
        let k = 1; while (k < w.len.length - 1 && w.len[k] < d) k++;
        const f = (d - w.len[k - 1]) / (w.len[k] - w.len[k - 1] || 1);
        p.lerpVectors(w.path[k - 1], w.path[k], f);
        const dir = V3().subVectors(w.path[k], w.path[k - 1]).multiplyScalar(back ? -1 : 1);
        yaw = Math.atan2(-dir.z, dir.x);
      } else p.copy(w.path[0]);
      q.setFromAxisAngle(up, yaw);
      s.setScalar((w.s ?? 1) * this.scale);
      m.compose(p, q, s);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- macaw: 0.9 mm beak to tail, facing +x, perching height at origin
function macawGeom(kind = 'scarlet') {
  const C = kind === 'scarlet'
    ? { body: '#e8120c', head: '#e8120c', cov: '#ffcf12', tip: '#0a4fd6', belly: '#d90f10', tail: '#c9100d', tail2: '#1254d1', face: '#f3ead8' }
    : { body: '#0868d8', head: '#12a3c9', cov: '#0a5bd0', tip: '#073a9a', belly: '#ffc314', tail: '#0a55c4', tail2: '#0a3f98', face: '#f6f0e2' };
  const parts = [];
  const wing = (g, side) => { const n = g.attributes.position.count; g.setAttribute('wing', new THREE.BufferAttribute(new Float32Array(n).fill(side), 1)); return g; };
  const M = [0.45, 0.15, 0.1, 0];
  parts.push(wing(paint(xform(sphereG(0.1, 14, 12), { p: [0, 0.14, 0], r: [0, 0, 0.5], s: [1.75, 1, 0.9] }), C3(C.body), M), 0));
  parts.push(wing(paint(xform(sphereG(0.083, 12, 10), { p: [0.035, 0.115, 0], r: [0, 0, 0.5], s: [1.55, 0.9, 0.92] }), C3(C.belly), M), 0));
  parts.push(wing(paint(xform(sphereG(0.078, 14, 12), { p: [0.165, 0.255, 0] }), C3(C.head), M), 0));
  for (const s of [-1, 1]) {
    parts.push(wing(paint(xform(sphereG(0.036, 8, 6), { p: [0.195, 0.255, s * 0.052], s: [1.1, 1, 0.6] }), C3(C.face), [0.5, 0.1, 0, 0]), 0));
    parts.push(wing(paint(xform(sphereG(0.011, 6, 5), { p: [0.2, 0.27, s * 0.072] }), C3('#0a0806'), [0.1, 0, 1, 0]), 0));
    parts.push(wing(paint(xform(cyl(0.014, 0.012, 0.075, 5), { p: [0.0, 0.0, s * 0.045] }), C3('#4a4038'), M), 0));
  }
  const beakTop = new THREE.CatmullRomCurve3([V3(0.222, 0.283, 0), V3(0.285, 0.27, 0), V3(0.296, 0.218, 0), V3(0.272, 0.19, 0)]);
  parts.push(wing(paint(tubeGeom(beakTop.getPoints(10), (t) => 0.034 * (1 - t * 0.92), 8), C3('#efe3c4'), [0.2, 0.15, 0.8, 0]), 0));
  parts.push(wing(paint(xform(sphereG(0.027, 8, 6), { p: [0.237, 0.216, 0], s: [1.2, 0.8, 0.9] }), C3('#17120e'), [0.25, 0, 0.7, 0]), 0));
  // tail: long tapering feathers
  const feather = (len, wid, ox, oy, oz, pitch, yaw, col, side = 0) => {
    const g = gridSurface(8, 2, (u, v) => {
      const w = wid * Math.sin(Math.PI * (0.06 + u * 0.9)) * (1 - u * 0.45);
      return V3(-u * len, -u * u * len * 0.06 + Math.abs(v - 0.5) * 0.006, (v - 0.5) * w);
    });
    xform(g, { r: [0, yaw, pitch] });
    xform(g, { p: [ox, oy, oz] });
    return wing(paint(g, C3(col), [0.4, 0.5, 0.15, 0]), side);
  };
  for (let i = 0; i < 7; i++) {
    const k = (i - 3) / 3;
    parts.push(feather(0.5 - Math.abs(k) * 0.17, 0.052, -0.12, 0.09, k * 0.026, 0.28, -k * 0.14, i % 2 ? C.tail2 : C.tail));
  }
  const g = mergeGeoms(parts);
  return g;
}
// wing planform: layered coverts, built flat in x/z; flapping happens in the shader
function macawWings(kind, folded) {
  const C = kind === 'scarlet' ? ['#e8120c', '#ffcf12', '#12a05a', '#0a4fd6'] : ['#0a68d8', '#0a58cf', '#08469f', '#062f7c'];
  const parts = [];
  for (const s of [-1, 1]) {
    const bands = [[0.0, 0.34, C[0]], [0.3, 0.55, C[1]], [0.52, 0.72, C[2]], [0.68, 1.0, C[3]]];
    for (let b = 0; b < bands.length; b++) {
      const [z0, z1, col] = bands[b];
      const g = gridSurface(5, 4, (u, v) => {
        const span = lerp(z0, z1, v);
        const sp = span * 0.52;
        const chord = (0.2 - 0.1 * span * span) * (1 + 0.1 * Math.sin(v * 17));
        const sweep = -0.11 * span * span;
        const x = 0.07 + sweep - u * chord - (b === 3 ? v * 0.05 * u : 0) + (u > 0.9 ? Math.sin(v * 20) * 0.01 : 0);
        return V3(x, 0.2 + (1 - Math.pow(2 * u - 0.6, 2)) * 0.012 - b * 0.001, s * (0.06 + sp));
      }, { flip: s < 0 });
      if (folded) {
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const z = Math.abs(p.getZ(i)) - 0.06, x = p.getX(i);
          const span = z / 0.52;
          p.setXYZ(i, x * 0.9 - span * 0.3 + 0.01, p.getY(i) - 0.045 - span * 0.07 - (0.07 - x) * 0.22, s * (0.092 - span * 0.055 + b * 0.0016));
        }
        g.computeVertexNormals();
      }
      const n = g.attributes.position.count;
      g.setAttribute('wing', new THREE.BufferAttribute(new Float32Array(n).fill(folded ? 0 : s), 1));
      parts.push(paint(g, C3(col), [0.4, 0.35, 0.2, 0]));
    }
  }
  return mergeGeoms(parts);
}
function macawFull(kind, folded) { return mergeGeoms([macawGeom(kind), macawWings(kind, folded)]); }
function birdMaterial() {
  return propMaterial({
    name: 'bird', side: THREE.DoubleSide, grain: 60,
    vertexPars: 'attribute float wing;',
    vertex: `
      if (abs(wing) > 0.5) {
        float ph = uTime*22.0 + iph;           // ~3.5 Hz wingbeat, at full-size speed (Froude)
        float zr = abs(p.z) - 0.06;
        float ang = sin(ph)*0.85 + sin(ph - 1.1)*0.5*smoothstep(0.1,0.5,zr) + 0.1;
        vec2 q = vec2(zr, p.y - 0.2);
        float c = cos(ang), s = sin(ang);
        p.z = sign(p.z)*(0.06 + q.x*c - q.y*s);
        p.y = 0.2 + q.x*s + q.y*c;
      }`,
  });
}
// birds circling on elliptical orbits
class Flock {
  constructor(geom, mat, list) {
    this.list = list;
    this.mesh = instanced(geom, mat, list.map((b) => ({ p: b.c.clone(), s: b.s })), { attrs: { itint: [3, () => [1, 1, 1]], iph: [1, (it, i) => list[i].phase] } });
    this.mesh.frustumCulled = false;
    this.update(0);
  }
  posOf(b, t, out) {
    const a = b.a0 + b.w * t;
    out.set(b.c.x + Math.cos(a) * b.rx, b.c.y + Math.sin(a * 2.0 + b.phase) * b.bob, b.c.z + Math.sin(a) * b.rz);
    return out;
  }
  update(t) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V3(), p = V3(), p2 = V3();
    this.list.forEach((b, i) => {
      this.posOf(b, t, p); this.posOf(b, t + 0.05, p2);
      const d = p2.sub(p);
      const yaw = Math.atan2(-d.z, d.x);
      const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      e.set(Math.sign(b.w) * -0.35, yaw, pitch, 'YZX');
      q.setFromEuler(e);
      s.setScalar(b.s);
      m.compose(p, q, s);
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- foliage clumps made of real leaves
function leafCard(len, wid) {
  // pointed leaf with a raised midrib: 6 verts, 4 tris, base at origin, +x
  const pos = [0, 0, 0, len * 0.42, len * 0.05, -wid / 2, len * 0.42, len * 0.11, 0, len * 0.42, len * 0.05, wid / 2, len, 0.0, 0, len * 0.8, len * 0.04, -wid * 0.28, len * 0.8, len * 0.04, wid * 0.28];
  const idx = [0, 2, 1, 0, 3, 2, 1, 2, 5, 2, 4, 5, 2, 6, 4, 2, 3, 6];
  const g = geomFrom(pos, null, idx);
  return g;
}
// a crown of radius 1: leaves over an ellipsoid shell, darker inside
function crownGeom(seed, { leaves = 420, leaf = 0.2, flat = 0.75, lumps = 7, color = '#ffffff', spread = 1 } = {}) {
  const r = rng(seed);
  const parts = [];
  const base = leafCard(leaf, leaf * 0.56);
  const blobs = [];
  for (let i = 0; i < lumps; i++) {
    const a = r.range(0, TAU), rad = r.range(0.15, 0.68) * spread;
    blobs.push([V3(Math.cos(a) * rad, r.range(-0.1, 0.42) * flat + (1 - rad) * 0.25, Math.sin(a) * rad), r.range(0.34, 0.55)]);
  }
  blobs.push([V3(0, 0.3 * flat, 0), 0.55]);
  const white = C3(color);
  const pos = [], nrm = [], col = [], mat = [], idx = [];
  const bp = base.attributes.position, bi = base.index.array;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = V3(), nv = V3();
  for (let i = 0; i < leaves; i++) {
    const [bc, br] = blobs[i % blobs.length];
    let d;
    do { d = V3(r.range(-1, 1), r.range(-0.6, 1), r.range(-1, 1)); } while (d.lengthSq() > 1 || d.lengthSq() < 0.05);
    d.normalize();
    const p = bc.clone().addScaledVector(d, br * r.range(0.78, 1.05));
    p.y *= flat > 0 ? 1 : 1;
    const outward = d.clone().add(V3(0, 0.9, 0)).normalize();
    q.setFromUnitVectors(V3(0, 1, 0), outward);
    q2.setFromAxisAngle(V3(0, 1, 0), r.range(0, TAU));
    q.multiply(q2);
    const sc = r.range(0.75, 1.25);
    m.compose(p, q, V3(sc, sc, sc));
    const depth = sat((p.y + 0.35) / 0.9) * 0.6 + sat(p.length() / 0.9) * 0.4;
    const ao = 0.16 + 0.84 * depth * depth;
    const tone = r.range(0.78, 1.22);
    const yellow = r() < 0.1 ? 1.45 : 1.0;
    const b = pos.length / 3;
    for (let k = 0; k < bp.count; k++) {
      v.fromBufferAttribute(bp, k).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      // normals bent toward the crown surface for soft shading
      nv.copy(outward).multiplyScalar(0.65).add(v.clone().sub(bc).normalize().multiplyScalar(0.35)).normalize();
      nrm.push(nv.x, nv.y, nv.z);
      col.push(white.r * ao * tone * yellow, white.g * ao * tone * (yellow > 1 ? 1.15 : 1), white.b * ao * tone);
      mat.push(0.42, 0.75, 0.12, TINTED);
    }
    for (const k of bi) idx.push(b + k);
  }
  return geomFrom(pos, nrm, idx, { acol: [col, 3], amat: [mat, 4] });
}
function leafPropMaterial(opts = {}) {
  return propMaterial(Object.assign({
    name: 'leaves', side: THREE.DoubleSide, grain: 14,
    vertex: `float sw = sin(uTime*2.1 + iph + p.x*3.0)*0.018; p.x += sw*p.y; p.z += sw*0.6*(p.y+0.3);`,
  }, opts));
}
// palm: curved trunk of height 1 and drooping fronds of leaflets
function palmGeom(seed) {
  const r = rng(seed);
  const parts = [];
  const bend = r.range(0.05, 0.18);
  const trunk = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; trunk.push(V3(bend * t * t, t, 0)); }
  parts.push(paint(tubeGeom(trunk, (t) => 0.03 - 0.012 * t + 0.003 * Math.sin(t * 70), 7), C3('#7a5632'), [0.9, 0, 0, 0]));
  const top = trunk[12];
  const nF = 11;
  for (let f = 0; f < nF; f++) {
    const a = (f / nF) * TAU + r.range(-0.2, 0.2);
    const up = r.range(0.1, 0.55), len = r.range(0.36, 0.5);
    const dir = V3(Math.cos(a), 0, Math.sin(a));
    const spine = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      spine.push(top.clone().addScaledVector(dir, t * len).add(V3(0, up * t * len * 1.4 - t * t * len * 1.05, 0)));
    }
    parts.push(paint(tubeGeom(spine, (t) => 0.006 * (1 - t) + 0.0015, 4, false), C3('#7da02c'), [0.6, 0.3, 0, 0]));
    const side = V3(-dir.z, 0, dir.x);
    for (let i = 1; i < 20; i++) {
      const t = i / 20;
      const k = Math.min(9, Math.floor(t * 10)), fr = t * 10 - k;
      const p = spine[k].clone().lerp(spine[k + 1], fr);
      for (const s of [-1, 1]) {
        const ll = 0.12 * Math.sin(Math.PI * Math.min(0.97, t * 0.9 + 0.08));
        const tip = p.clone().addScaledVector(side, s * ll).addScaledVector(dir, ll * 0.55).add(V3(0, -ll * 0.4, 0));
        const mid = p.clone().lerp(tip, 0.5).add(V3(0, ll * 0.12, 0));
        const w = 0.011;
        const g = geomFrom([p.x, p.y, p.z, mid.x + dir.x * w, mid.y, mid.z + dir.z * w, tip.x, tip.y, tip.z, mid.x - dir.x * w, mid.y, mid.z - dir.z * w], null, s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
        parts.push(paint(g, C3('#4f9a1c').multiplyScalar(r.range(0.8, 1.35)), [0.4, 0.7, 0.12, TINTED]));
      }
    }
  }
  for (let i = 0; i < 4; i++) parts.push(paint(xform(sphereG(0.024, 8, 6), { p: [top.x + Math.cos(i * 1.7) * 0.025, top.y - 0.025, Math.sin(i * 1.7) * 0.025] }), C3('#b5731f'), [0.6, 0, 0.1, 0]));
  return mergeGeoms(parts);
}
// fern / rosette: radiating fronds, radius 1
function fernGeom(seed, fronds = 9, col = '#ffffff') {
  const r = rng(seed);
  const parts = [];
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * TAU + r.range(-0.25, 0.25);
    const len = r.range(0.7, 1.0), lift = r.range(0.35, 0.95);
    const g = gridSurface(7, 2, (u, v) => {
      const w = 0.2 * Math.sin(Math.PI * Math.min(0.98, u * 0.92 + 0.05)) * (1 + 0.35 * Math.sin(u * 40) * Math.abs(v - 0.5));
      const x = u * len, y = u * lift - u * u * lift * 0.85 + Math.abs(v - 0.5) * 0.06;
      const z = (v - 0.5) * w * 2;
      return V3(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
    });
    parts.push(paint(g, C3(col).multiplyScalar(r.range(0.7, 1.15)), [0.45, 0.7, 0.1, TINTED]));
  }
  return mergeGeoms(parts);
}
// a five-petal blossom of radius 1
function flowerGeom(petals = 5, cup = 0.45) {
  const parts = [];
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * TAU;
    const g = gridSurface(4, 3, (u, v) => {
      const w = 0.55 * Math.sin(Math.PI * Math.min(0.97, u * 0.8 + 0.1));
      const x = 0.1 + u * 0.9, z = (v - 0.5) * w * 1.6, y = u * u * cup;
      return V3(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
    });
    parts.push(paint(g, new THREE.Color(1, 1, 1), [0.5, 0.8, 0, TINTED]));
  }
  parts.push(paint(xform(sphereG(0.2, 8, 6), { p: [0, 0.1, 0] }), C3('#ffc41a'), [0.6, 0.3, 0, 0.0]));
  return mergeGeoms(parts);
}

// close-up hibiscus of radius 1: five ruffled, veined, overlapping petals and a stamen column
function heroBloomGeom() {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + (k % 2) * 0.06;
    const half = (u) => u < 0.62 ? lerp(0.06, 0.6, smooth(0.0, 0.62, u)) : 0.6 * Math.sqrt(Math.max(0.03, 1 - ((u - 0.62) / 0.39) ** 2));
    const g = gridSurface(18, 16, (u, v) => {
      const side = v * 2 - 1, w = half(u);
      const x = 0.06 + u * 0.94 + Math.sin(side * 9 + k) * 0.035 * smooth(0.75, 1.0, u), z = side * w;
      // cup, tip curling back, pinwheel overlap (so neighbours never share a plane) and ruffled margin
      const y = 0.62 * u - 0.3 * u * u * u + 0.2 * side * side * u + 0.11 * side * u + Math.sin(side * 11 + u * 5 + k * 2) * 0.04 * u * u + k * 0.004;
      return V3(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
    });
    paint(g, new THREE.Color(1, 1, 1), [0.55, 0.65, 0.12, TINTED]);
    const col = g.attributes.acol, uv = g.attributes.uv;
    for (let i = 0; i < col.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      const vein = Math.pow(Math.abs(Math.cos(v * Math.PI * 6.0)), 14) * (1 - u * 0.65) * 0.3;
      const f = lerp(0.2, 1.0, smooth(0.04, 0.5, u)) * (1 - vein) + 0.22 * smooth(0.7, 1.0, u);
      col.setXYZ(i, f, f * (1 + 0.25 * smooth(0.75, 1.0, u)), f * (1 + 0.2 * smooth(0.75, 1.0, u)));
    }
    parts.push(g);
  }
  const column = [V3(0, 0.05, 0), V3(0.03, 0.36, 0.01), V3(0.09, 0.66, 0.03), V3(0.18, 0.92, 0.05)];
  parts.push(paint(tubeGeom(column, (t) => 0.055 - 0.025 * t, 10), C3('#ffb3a0'), [0.55, 0.4, 0, 0]));
  const r = rng(515);
  for (let i = 0; i < 34; i++) {
    const t = r.range(0.0, 1.0), ang = r.range(0, TAU);
    const c = column[2].clone().lerp(column[3], t);
    parts.push(paint(xform(sphereG(0.028, 7, 5), { p: [c.x + Math.cos(ang) * 0.065, c.y - 0.05, c.z + Math.sin(ang) * 0.065] }), C3('#ffcc12'), [0.5, 0.3, 0.1, 0]));
  }
  for (let i = 0; i < 5; i++) parts.push(paint(xform(sphereG(0.036, 8, 6), { p: [0.19 + Math.cos(i * TAU / 5) * 0.055, 0.96, 0.05 + Math.sin(i * TAU / 5) * 0.055] }), C3('#c4102a'), [0.5, 0.3, 0.2, 0]));
  return mergeGeoms(parts);
}
// close-up foliage: a whorl of broad folded leaves with a pale midrib, radius 1
function heroLeafGeom(seed, n = 7) {
  const r = rng(seed);
  const parts = [];
  for (let f = 0; f < n; f++) {
    const a = (f / n) * TAU + r.range(-0.3, 0.3), len = r.range(0.75, 1.1), lift = r.range(0.3, 0.9), shade = r.range(0.75, 1.15);
    const g = gridSurface(16, 10, (u, v) => {
      const side = v * 2 - 1, w = 0.27 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(0.985, u * 0.95 + 0.02))), 0.8) * (1 - 0.25 * u);
      const x = u * len, z = side * w;
      const y = u * lift - u * u * lift * 0.9 + Math.abs(side) * w * 0.45 + Math.sin(u * 22 + side * 3) * 0.012 * Math.abs(side);
      return V3(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
    });
    paint(g, new THREE.Color(1, 1, 1), [0.45, 0.6, 0.15, TINTED]);
    const col = g.attributes.acol, uv = g.attributes.uv;
    for (let i = 0; i < col.count; i++) {
      const u = uv.getX(i), side = uv.getY(i) * 2 - 1;
      const rib = Math.abs(side) < 0.05 ? 0.55 : 0;
      const veins = Math.pow(Math.abs(Math.sin((u * 9 - Math.abs(side) * 2.2) * Math.PI)), 16) * 0.22;
      const c = shade * (0.85 + 0.2 * u + rib + veins);
      col.setXYZ(i, c, c, c * 0.9);
    }
    parts.push(g);
  }
  return mergeGeoms(parts);
}

// the same outline as flowerGeom, finely tessellated with rounded, cupped, veined petals, for blooms seen closely
function fineFlowerGeom(petals = 5, cup = 0.3) {
  const parts = [];
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * TAU;
    const g = gridSurface(14, 12, (u, v) => {
      const side = v * 2 - 1, w = 0.55 * Math.sin(Math.PI * Math.min(0.97, u * 0.8 + 0.1));
      const x = 0.1 + u * 0.9 - 0.1 * side * side * u * u, z = side * w * 0.8;
      const y = u * u * cup + 0.1 * side * side * u + 0.05 * side * u + Math.sin(side * 9 + k) * 0.025 * u * u + k * 0.004;
      return V3(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
    });
    paint(g, new THREE.Color(1, 1, 1), [0.55, 0.7, 0.05, TINTED]);
    const col = g.attributes.acol, uv = g.attributes.uv;
    for (let i = 0; i < col.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      const vein = Math.pow(Math.abs(Math.cos(v * Math.PI * 4.0)), 12) * (1 - u * 0.6) * 0.28;
      const f = lerp(0.45, 1.05, smooth(0.0, 0.55, u)) * (1 - vein) + 0.12 * smooth(0.75, 1.0, u);
      col.setXYZ(i, f, f, f);
    }
    parts.push(g);
  }
  parts.push(paint(xform(sphereG(0.17, 14, 10), { p: [0, 0.09, 0], s: [1, 0.7, 1] }), C3('#ffc41a'), [0.6, 0.3, 0, 0.0]));
  return mergeGeoms(parts);
}

// ---------- buildings
// small stilt hut, floor ~ 0.7 above origin, about 2.4 mm to the ridge; windows glow
function hutGeom(seed, { wall = '#b98a52', roof = '#c9a24c', glow = 0, stilts = true, roofKind = 'cone' } = {}) {
  const r = rng(seed);
  const parts = [];
  const w = 1.5, d = 1.25, h = 1.0, base = stilts ? 0.65 : 0.0;
  if (stilts) for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(paint(xform(cyl(0.07, 0.07, base + 0.4, 6), { p: [sx * w * 0.42, -0.4, sz * d * 0.42] }), C3('#5d3d20'), [0.9, 0, 0, 0]));
  parts.push(paint(xform(new THREE.BoxGeometry(w * 1.22, 0.1, d * 1.25), { p: [0, base, 0] }), C3('#8a6033'), [0.85, 0, 0, 0]));
  parts.push(paint(xform(new THREE.BoxGeometry(w, h, d, 1, 1, 1), { p: [0, base + h / 2, 0] }), C3(wall), [0.85, 0, 0, 0]));
  for (let i = 0; i < 9; i++) parts.push(paint(xform(new THREE.BoxGeometry(0.03, h, 0.02), { p: [-w / 2 + (i / 8) * w, base + h / 2, d / 2 + 0.01] }), C3(wall).multiplyScalar(0.55), [0.9, 0, 0, 0]));
  const win = (x, y, z, ww, hh, ry = 0) => {
    parts.push(paint(xform(new THREE.BoxGeometry(ww, hh, 0.04), { p: [x, y, z], r: [0, ry, 0] }), C3(glow ? '#ffb347' : '#3a2410'), [0.3, 0, 0.5, glow]));
    parts.push(paint(xform(new THREE.BoxGeometry(ww + 0.07, 0.045, 0.06), { p: [x, y + hh / 2 + 0.02, z], r: [0, ry, 0] }), C3('#4a2f17'), [0.8, 0, 0, 0]));
    parts.push(paint(xform(new THREE.BoxGeometry(0.035, hh, 0.055), { p: [x, y, z], r: [0, ry, 0] }), C3('#4a2f17'), [0.8, 0, 0, 0]));
  };
  win(-0.32, base + 0.55, d / 2 + 0.02, 0.32, 0.36);
  win(0.36, base + 0.36, d / 2 + 0.02, 0.34, 0.68);
  win(-w / 2 - 0.02, base + 0.55, 0, 0.34, 0.34, Math.PI / 2);
  win(w / 2 + 0.02, base + 0.55, 0, 0.34, 0.34, Math.PI / 2);
  if (roofKind === 'cone') {
    const cg = new THREE.ConeGeometry(1.3, 1.05, 28, 4, true);
    const p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * noise3(p.getX(i) * 6, p.getY(i) * 6, p.getZ(i) * 6) + (p.getY(i) < -0.5 ? 0.08 * Math.sin(i * 3.7) : 0); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    cg.computeVertexNormals();
    parts.push(paint(xform(cg, { p: [0, base + h + 0.45, 0] }), C3(roof), [0.95, 0.25, 0, 0]));
    parts.push(paint(xform(sphereG(0.1, 8, 6), { p: [0, base + h + 1.0, 0] }), C3(roof).multiplyScalar(0.7), [0.9, 0, 0, 0]));
  } else {
    for (const s of [-1, 1]) parts.push(paint(xform(new THREE.BoxGeometry(w * 1.2, 0.09, d * 0.78), { p: [0, base + h + 0.27, s * d * 0.29], r: [s * 0.65, 0, 0] }), C3(roof), [0.55, 0, 0.35, 0]));
    parts.push(paint(xform(new THREE.BoxGeometry(w * 1.24, 0.09, 0.1), { p: [0, base + h + 0.52, 0] }), C3(roof).multiplyScalar(0.7), [0.6, 0, 0.2, 0]));
    for (const s of [-1, 1]) {
      const g = geomFrom([s * w / 2, base + h, d / 2, s * w / 2, base + h, -d / 2, s * w / 2, base + h + 0.5, 0], null, s > 0 ? [0, 1, 2] : [0, 2, 1]);
      parts.push(paint(g, C3(wall), [0.85, 0, 0, 0]));
    }
  }
  return mergeGeoms(parts.map((g) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
}

// simple wooden boat, 2.4 mm long, waterline at y=0
function boatGeom(hull = '#8c3b21', sail = null) {
  const parts = [];
  const hg = gridSurface(16, 8, (u, v) => {
    const x = (u - 0.5) * 2.4;
    const k = Math.pow(Math.max(0, 1 - Math.pow(2 * u - 1, 2)), 0.62);
    const a = (v - 0.5) * Math.PI;
    return V3(x, -Math.cos(a) * 0.28 * k + 0.17 + Math.pow(2 * u - 1, 4) * 0.28, Math.sin(a) * 0.42 * k);
  });
  parts.push(paint(hg, C3(hull), [0.4, 0, 0.5, 0]));
  parts.push(paint(xform(new THREE.BoxGeometry(1.8, 0.04, 0.55), { p: [0, 0.13, 0] }), C3('#b07f45'), [0.8, 0, 0, 0]));
  for (const x of [-0.45, 0.4]) parts.push(paint(xform(new THREE.BoxGeometry(0.14, 0.05, 0.7), { p: [x, 0.23, 0] }), C3('#6d4422'), [0.8, 0, 0, 0]));
  if (sail) {
    parts.push(paint(xform(cyl(0.03, 0.025, 2.1, 6), { p: [0.1, 0.1, 0] }), C3('#5d3d20'), [0.8, 0, 0, 0]));
    const sg = gridSurface(8, 8, (u, v) => V3(0.12 - u * 1.15 * (1 - v), 0.42 + v * 1.6, Math.sin(u * Math.PI) * Math.sin(v * 2.6) * 0.22));
    parts.push(paint(sg, C3(sail), [0.8, 0.8, 0, 0]));
  }
  return mergeGeoms(parts.map((g) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
}

// ---------- water (drawn after the opaque pass, refracting it)
function waterMaterial({ name = 'water', deep, scatter, absorb = [0.25, 0.12, 0.1], depth = 2.0, waveAmp = 1.0, foam = true, refr = 0.012, skyTint = [1, 1, 1], uniforms = {}, vertexPars = '', vertex = '', surfaceExtra = '', fragmentPars = '', clarity = 1.0, flow = false, side, mirror = 0.0 } = {}) {
  return makeMaterial({
    name, side,
    uniforms: Object.assign({ uDeep: { value: C3(deep) }, uScat: { value: C3(scatter) } }, uniforms),
    varyings: 'varying float vFoam; varying float vDepth; varying vec3 vLocal;',
    vertexPars: `attribute float afoam; attribute float adepth; ${vertexPars}`,
    vertex: `vFoam = afoam; vDepth = adepth; vLocal = position; ${vertex}`,
    fragmentPars: `
      uniform sampler2D uRefract; uniform vec2 uRes; uniform vec3 uDeep, uScat;
      // gravity waves with the real dispersion relation, in film time (1 mm = 1 m)
      void waveSum(vec2 p, float t, out vec2 grad, out float h){
        grad = vec2(0); h = 0.0;
        p += 1.7*vec2(vnoise(vec3(p*0.31, t*0.15)), vnoise(vec3(p*0.31 + 7.0, t*0.15))) + 0.5*vec2(vnoise(vec3(p*1.1, 3.0)), vnoise(vec3(p*1.1, 9.0)));
        float k = 1.05;
        float amp = 0.075;
        float ang = 0.4;
        for(int i=0;i<9;i++){
          vec2 d = vec2(cos(ang), sin(ang));
          float w = sqrt(9.58*k);
          float ph = dot(p,d)*k - w*t + float(i)*2.4;
          h += amp*sin(ph);
          grad += d*amp*k*cos(ph);
          k *= 1.45; amp *= 0.66; ang += 2.2;
        }
      }
      ${fragmentPars}`,
    surface: `
      vec2 wg; float wh;
      vec2 wp2 = ${flow ? 'vec2(vUv.x*3.0, vUv.y - uTime*2.2)' : 'vLocal.xz'};
      waveSum(wp2*1.6, uTime, wg, wh);
      wg *= ${waveAmp.toFixed(3)};
      vec3 Tx = normalize(dFdx(vWPos)), Ty = normalize(cross(s.Ng, Tx));
      vec3 up = s.Ng;
      vec3 ax = normalize(cross(up, vec3(0.0,0.0,1.0))); vec3 az = cross(ax, up);
      vec3 N = normalize(up - ax*wg.x - az*wg.y);
      s.N = N;
      ${surfaceExtra}
    `,
    final: `
      {
        vec2 suv = gl_FragCoord.xy / uRes;
        float vzW = -(viewMatrix * vec4(vWPos,1.0)).z;
        vec2 off = (viewMatrix * vec4(s.N - s.Ng, 0.0)).xy * ${refr.toFixed(4)} * 4.0;
        vec4 bg = texture(uRefract, suv + off);
        if (bg.a < vzW - 0.05) bg = texture(uRefract, suv);
        float cosv = max(dot(s.N, V), 0.02);
        float path = max(0.05, vDepth) / max(cosv, 0.35);
        vec3 trans = exp(-vec3(${absorb.map((v) => v.toFixed(3))}) * path * ${(3 / depth).toFixed(3)});
        float sh = sunShadow(vWPos, s.Ng);
        vec3 inscat = uScat * (uSunColor * (0.05 + 0.09*sh) + irradiance(s.Ng)*0.55) * s.sunScale;
        vec3 below = bg.rgb * trans * ${clarity.toFixed(2)} + inscat * (1.0 - trans) + uDeep*(1.0-trans)*0.3;
        float F = ${mirror.toFixed(3)} + (1.0 - ${mirror.toFixed(3)})*(0.02 + 0.98*pow(1.0 - cosv, 5.0));
        vec3 R = reflect(-V, s.N);
        if (dot(R, s.Ng) < 0.0) R = reflect(R, s.Ng);
        vec3 refl = envSpec(R, 0.04) * vec3(${skyTint.map((v) => v.toFixed(3))});
        vec3 H = normalize(uSunDir + V);
        float glint = D_GGX(sat(dot(s.N,H)), 0.012) * 0.02 * sh;
        vec3 c = mix(below, refl, F) + uSunColor * s.sunScale * min(glint, 3.0);
        c += s.emissive;
        ${foam ? `
        vec2 wp2 = ${flow ? 'vec2(vUv.x*3.0, vUv.y - uTime*2.2)' : 'vLocal.xz'};
        float fn = fbm3o(vec3(wp2*4.5, uTime*1.3));
        float fm = smoothstep(0.55, 0.9, vFoam + (fn-0.5)*0.9) ;
        vec3 foamC = vec3(0.82,0.86,0.84) * (uSunColor*sh*0.25 + irradiance(s.Ng));
        c = mix(c, foamC, fm*0.92);
        ` : ''}
        col = c;
      }
    `,
  });
}
function addWaterAttrs(g, foamFn, depthFn) {
  const p = g.attributes.position;
  const f = new Float32Array(p.count), d = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { f[i] = foamFn(p.getX(i), p.getY(i), p.getZ(i), i); d[i] = depthFn(p.getX(i), p.getY(i), p.getZ(i), i); }
  g.setAttribute('afoam', new THREE.BufferAttribute(f, 1));
  g.setAttribute('adepth', new THREE.BufferAttribute(d, 1));
  return g;
}

// ---------- a waterfall sheet: uv.y is flight time, so every streak falls with exactly g
// `ground` keeps the sheet clear of a sloping rock face: it is only ever pushed outward, never lifted,
// so the height at every flight time stays the free-fall height
function waterfallGeom(lip, dir, width, drop, v0 = 1.0, ground = null) {
  const T = Math.sqrt((2 * drop) / G_FILM);
  const side = V3(-dir.z, 0, dir.x).normalize();
  const nu = 12, nv = 36;
  const out = new Array(nu + 1).fill(0);
  const g = gridSurface(nu, nv, (u, v) => {
    const t = v * T;
    const w = width * (1 + v * 0.55);
    const p = lip.clone().addScaledVector(dir, v0 * t).add(V3(0, -0.5 * G_FILM * t * t, 0));
    p.addScaledVector(side, (u - 0.5) * w).addScaledVector(dir, 0.12 * Math.sin(u * 19 + v * 3) * v + (0.5 - Math.abs(u - 0.5)) * 0.25 * v);
    if (ground) {
      const i = Math.round(u * nu);
      let d = out[i];
      while (d < 3.2 && ground(p.x + dir.x * d, p.z + dir.z * d) > p.y - 0.14) d += 0.04;
      out[i] = d;
      p.addScaledVector(dir, d * smooth(0.0, 0.1, v));
    }
    return p;
  });
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * T);
  const aT = new Float32Array(uv.count).fill(T);
  g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  return { geom: g, T, nu, nv, push: out[nu / 2] };
}
function waterfallMaterial(tint = '#dff4ef', sunScale = 1) {
  return makeMaterial({
    name: 'fall', side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { uT: { value: C3(tint) } },
    varyings: 'varying float vT;',
    vertexPars: 'attribute float aT;',
    vertex: 'vT = aT;',
    fragmentPars: 'uniform vec3 uT;',
    surface: `
      // streak coordinate: material that left the lip at time (t - tau)
      float born = uTime - vUv.y;
      float n = fbm(vec3(vUv.x*13.0, born*5.5, 0.5));
      float n2 = vnoise(vec3(vUv.x*38.0, born*17.0, 3.0));
      float edge = smoothstep(0.0, 0.16, vUv.x)*smoothstep(1.0, 0.84, vUv.x);
      float white = smoothstep(0.34, 0.72, n*0.7 + n2*0.3 + (vUv.y/vT)*0.18);
      s.albedo = mix(uT*0.55, vec3(0.9,0.95,0.95), white);
      s.rough = 0.25; s.trans = 0.8; s.transColor = uT; s.wrap = 0.5;
      s.alpha = edge * mix(0.28, 0.95, white) * smoothstep(0.0, 0.06, vUv.y/vT);
      s.N = normalize(s.Ng + vec3(n2-0.5, 0.0, n-0.5)*0.9);
      s.emissive = uT * white * 0.12;
      s.sunScale = vec3(${sunScale.toFixed(2)});
    `,
  });
}

// ---------- soft billboards (mist, steam, glow)
function mistMaterial({ color = [1, 1, 1], density = 0.5, additive = false, name = 'mist' } = {}) {
  return makeMaterial({
    name, transparent: true, depthWrite: false, additive,
    uniforms: {},
    varyings: 'varying vec2 vQ; varying float vSeed; varying float vA; varying vec3 vTint;',
    vertexPars: 'attribute vec4 iseed; attribute vec3 itint;',
    vertex: '',
    vertexWorld: `
      vec3 c = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
      float rad = length(instanceMatrix[0].xyz);
      vec3 up0 = normalize(mat3(modelMatrix) * vec3(0.0,1.0,0.0));
      float t = uTime*iseed.w + iseed.x*40.0;
      c += up0 * (sin(t*0.35)*0.25) + (mat3(modelMatrix)*vec3(sin(t*0.21+iseed.y*9.0), 0.0, cos(t*0.17+iseed.z*7.0)))*rad*0.35;
      vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      wp.xyz = c + (camR*position.x + camU*position.y*0.7)*rad*2.0;
      vQ = position.xy*2.0; vSeed = iseed.y*20.0; vTint = itint; vA = iseed.z;
    `,
    fragment: `
      ${GLSL_NOISE}
      ${GLSL_LIGHT}
      uniform sampler2D uRefract; uniform vec2 uRes;
      varying vec3 vWPos; varying vec2 vQ; varying float vSeed; varying float vA; varying vec3 vTint;
      layout(location=0) out highp vec4 fragColor;
      void main(){
        float r = length(vQ);
        if (r > 1.0) discard;
        float n = fbm(vec3(vQ*2.1, vSeed + uTime*0.18));
        float a = smoothstep(1.0, 0.1, r + (n-0.5)*1.1) * ${density.toFixed(3)} * (0.5 + vA);
        float vz = -(viewMatrix * vec4(vWPos,1.0)).z;
        float sceneZ = texture(uRefract, gl_FragCoord.xy/uRes).a;
        a *= clamp((sceneZ - vz)/1.2, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vWPos);
        float fwd = pow(max(0.0, dot(-V, uSunDir)), 3.0);
        vec3 c = vec3(${color.map((v) => v.toFixed(3))}) * vTint * (uSunColor*(0.07 + 0.22*fwd) + irradiance(vec3(0,1,0))*0.55);
        fragColor = vec4(c, ${additive ? 'a' : 'a'});
        ${additive ? 'fragColor.rgb *= a;' : ''}
      }`,
  });
}
function billboards(list, mat) {
  const g = new THREE.PlaneGeometry(1, 1);
  const m = instanced(g, mat, list.map((b) => ({ p: b.p, s: b.r })), {
    cast: false,
    attrs: { iseed: [4, (it, i) => [list[i].seed ?? i * 0.137 % 1, (i * 0.7531) % 1, list[i].a ?? ((i * 0.317) % 1), list[i].speed ?? 1]], itint: [3, (it, i) => { const c = list[i].tint || new THREE.Color(1, 1, 1); return [c.r, c.g, c.b]; }] },
  });
  m.layers.set(1);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

// ---------- ballistic particles (spray, rain, embers): looping, deterministic
function particleMaterial({ color = [0.9, 0.95, 1.0], glow = 0.25, g = G_FILM, name = 'spray' } = {}) {
  return makeMaterial({
    name,
    varyings: 'varying vec3 vC;',
    vertexPars: 'attribute vec3 vel; attribute vec2 life; attribute vec3 itint;',
    vertex: `
      float T = life.x;
      float age = mod(uTime + life.y, T);
      vec3 origin = instanceMatrix[3].xyz;
      float sz = length(instanceMatrix[0].xyz);
      vec3 pos = origin + vel*age + vec3(0.0, -0.5*${g.toFixed(3)}*age*age, 0.0);
      vec3 v = vel + vec3(0.0, -${g.toFixed(3)}*age, 0.0);
      float fade = smoothstep(0.0, 0.06, age) * smoothstep(T, T*0.8, age);
      vec3 dir = normalize(v + 1e-4);
      vec3 q = position * sz * fade;
      float stretch = 1.0 + length(v)*0.05;
      q += dir * dot(q, dir) * (stretch - 1.0);
      p = (pos + q - origin) / sz;
      vC = itint;
    `,
    surface: `
      s.albedo = vC*vec3(${color.map((v) => v.toFixed(3))}); s.rough = 0.08; s.coat = 1.0; s.coatRough = 0.03;
      s.emissive = s.albedo * ${glow.toFixed(3)}; s.trans = 0.9; s.transColor = s.albedo;
    `,
  });
}
function particles(list, mat, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const m = instanced(g, mat, list.map((p) => ({ p: p.p, s: p.size })), {
    cast: false,
    attrs: { vel: [3, (it, i) => [list[i].v.x, list[i].v.y, list[i].v.z]], life: [2, (it, i) => [list[i].life, list[i].offset]], itint: [3, (it, i) => { const c = list[i].tint || new THREE.Color(1, 1, 1); return [c.r, c.g, c.b]; }] },
  });
  m.frustumCulled = false;
  return m;
}
