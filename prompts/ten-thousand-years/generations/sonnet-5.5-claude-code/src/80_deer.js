// ------------------------------------------------------------------ the deer: SDF body polygonised at load, CPU-skinned
// unit space: +x forward, +y up, hooves at y = 0, shoulder about 1.05
const DJ = {
  hip: [-0.34, 0.96], mid: [0.02, 0.95], chest: [0.34, 0.97], neck0: [0.44, 1.04], neck1: [0.60, 1.29], neck2: [0.76, 1.53],
  muzzle: [1.12, 1.45], tail0: [-0.56, 1.06], tail1: [-0.69, 0.93],
  fSh: [0.34, 0.88], fKn: [0.36, 0.52], fFt: [0.37, 0.14], fHf: [0.405, 0.03],
  bHip: [-0.35, 0.93], bSt: [-0.23, 0.66], bHk: [-0.47, 0.43], bFt: [-0.40, 0.13], bHf: [-0.36, 0.03],
};
const LEG_Z = 0.125;

// bones: [name, parent, ax, ay, bx, by, z, side]
const BONES = (() => {
  const b = [];
  const add = (name, parent, A, B, z = 0, side = 0) => b.push({ name, parent, a: [A[0], A[1]], b: [B[0], B[1]], z, side });
  add('pelvis', null, DJ.hip, DJ.mid);
  add('chest', 'pelvis', DJ.mid, DJ.chest);
  add('neck1', 'chest', DJ.neck0, DJ.neck1);
  add('neck2', 'neck1', DJ.neck1, DJ.neck2);
  add('head', 'neck2', DJ.neck2, DJ.muzzle);
  add('tail', 'pelvis', DJ.tail0, DJ.tail1);
  for (const s of [1, -1]) {
    const t = s > 0 ? 'L' : 'R';
    add('fu' + t, 'chest', DJ.fSh, DJ.fKn, s * LEG_Z, s);
    add('fl' + t, 'fu' + t, DJ.fKn, DJ.fFt, s * LEG_Z, s);
    add('fp' + t, 'fl' + t, DJ.fFt, DJ.fHf, s * LEG_Z, s);
    add('bu' + t, 'pelvis', DJ.bHip, DJ.bSt, s * LEG_Z, s);
    add('bs' + t, 'bu' + t, DJ.bSt, DJ.bHk, s * LEG_Z, s);
    add('bc' + t, 'bs' + t, DJ.bHk, DJ.bFt, s * LEG_Z, s);
    add('bp' + t, 'bc' + t, DJ.bFt, DJ.bHf, s * LEG_Z, s);
  }
  return b;
})();
const BONE_ID = Object.fromEntries(BONES.map((b, i) => [b.name, i]));

function deerSDF() {
  const prims = [];
  const cone = (a, b, ra, rb, k = 0.05) => prims.push({ t: 0, a, b, ra, rb, k });
  const ell = (c, r, k = 0.07) => prims.push({ t: 1, c, r, k });
  ell([0.0, 0.945, 0], [0.50, 0.235, 0.17]);
  ell([0.27, 0.945, 0], [0.27, 0.27, 0.175]);
  ell([-0.32, 0.975, 0], [0.265, 0.245, 0.18]);
  cone([-0.2, 0.87, 0], [0.18, 0.86, 0], 0.17, 0.18, 0.08);
  cone([0.36, 1.00, 0], [0.60, 1.29, 0], 0.15, 0.095, 0.09);
  cone([0.60, 1.29, 0], [0.77, 1.52, 0], 0.095, 0.075, 0.05);
  ell([0.83, 1.545, 0], [0.12, 0.098, 0.088], 0.045);
  cone([0.86, 1.53, 0], [1.10, 1.455, 0], 0.074, 0.038, 0.035);
  cone([-0.55, 1.07, 0], [-0.69, 0.94, 0], 0.055, 0.03, 0.035);
  for (const s of [1, -1]) {
    const z = s * LEG_Z;
    cone([0.30, 0.95, z * 0.72], [DJ.fKn[0], DJ.fKn[1], z], 0.105, 0.044, 0.065);
    cone([DJ.fKn[0], DJ.fKn[1], z], [DJ.fFt[0], DJ.fFt[1], z], 0.037, 0.027, 0.022);
    cone([DJ.fFt[0], DJ.fFt[1], z], [DJ.fHf[0], DJ.fHf[1] + 0.03, z], 0.032, 0.029, 0.015);
    cone([DJ.fHf[0], DJ.fHf[1] + 0.026, z], [DJ.fHf[0] + 0.018, DJ.fHf[1], z], 0.032, 0.042, 0.008);
    cone([-0.34, 0.98, z * 0.75], [DJ.bSt[0], DJ.bSt[1], z], 0.145, 0.072, 0.07);
    cone([DJ.bSt[0], DJ.bSt[1], z], [DJ.bHk[0], DJ.bHk[1], z], 0.068, 0.033, 0.03);
    cone([DJ.bHk[0], DJ.bHk[1], z], [DJ.bFt[0], DJ.bFt[1], z], 0.032, 0.027, 0.018);
    cone([DJ.bFt[0], DJ.bFt[1], z], [DJ.bHf[0], DJ.bHf[1] + 0.03, z], 0.031, 0.028, 0.015);
    cone([DJ.bHf[0], DJ.bHf[1] + 0.026, z], [DJ.bHf[0] + 0.018, DJ.bHf[1], z], 0.032, 0.042, 0.008);
  }
  return (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      let v;
      if (p.t === 0) {
        const bax = p.b[0] - p.a[0], bay = p.b[1] - p.a[1], baz = p.b[2] - p.a[2];
        const pax = x - p.a[0], pay = y - p.a[1], paz = z - p.a[2];
        const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz));
        const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
        v = Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.ra + (p.rb - p.ra) * h);
      } else {
        const qx = (x - p.c[0]) / p.r[0], qy = (y - p.c[1]) / p.r[1], qz = (z - p.c[2]) / p.r[2];
        const k0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
        const k1 = Math.sqrt((qx / p.r[0]) ** 2 + (qy / p.r[1]) ** 2 + (qz / p.r[2]) ** 2);
        v = k1 > 0 ? k0 * (k0 - 1) / k1 : -Math.min(...p.r);
      }
      const k = p.k;
      const h = clamp(0.5 + 0.5 * (d - v) / k);
      d = lerp(d, v, h) - k * h * (1 - h);
    }
    return d;
  };
}

// marching tetrahedra over a regular grid, vertices shared along edges
function polygonise(f, lo, hi, step) {
  const nx = Math.ceil((hi[0] - lo[0]) / step) + 1, ny = Math.ceil((hi[1] - lo[1]) / step) + 1, nz = Math.ceil((hi[2] - lo[2]) / step) + 1;
  const val = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step) + 1e-7;
  const verts = [], tris = [];
  const cache = new Map();
  const P = (n) => { const i = n % nx, j = Math.floor(n / nx) % ny, k = Math.floor(n / (nx * ny)); return [lo[0] + i * step, lo[1] + j * step, lo[2] + k * step]; };
  const edge = (a, b) => {
    const key = a < b ? a * val.length + b : b * val.length + a;
    let v = cache.get(key);
    if (v === undefined) {
      const t = val[a] / (val[a] - val[b]), pa = P(a), pb = P(b);
      v = verts.length;
      verts.push([pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t, pa[2] + (pb[2] - pa[2]) * t]);
      cache.set(key, v);
    }
    return v;
  };
  const TETS = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  const c = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    c[0] = id(i, j, k); c[1] = id(i + 1, j, k); c[2] = id(i + 1, j + 1, k); c[3] = id(i, j + 1, k);
    c[4] = id(i, j, k + 1); c[5] = id(i + 1, j, k + 1); c[6] = id(i + 1, j + 1, k + 1); c[7] = id(i, j + 1, k + 1);
    let neg = 0;
    for (let q = 0; q < 8; q++) if (val[c[q]] < 0) neg++;
    if (neg === 0 || neg === 8) continue;
    for (const T of TETS) {
      const n = [c[T[0]], c[T[1]], c[T[2]], c[T[3]]];
      const ins = [], out = [];
      for (const q of n) (val[q] < 0 ? ins : out).push(q);
      if (ins.length === 0 || out.length === 0) continue;
      if (ins.length === 1) tris.push([edge(ins[0], out[0]), edge(ins[0], out[1]), edge(ins[0], out[2])]);
      else if (ins.length === 3) tris.push([edge(out[0], ins[0]), edge(out[0], ins[1]), edge(out[0], ins[2])]);
      else {
        const a = edge(ins[0], out[0]), b = edge(ins[0], out[1]), cc = edge(ins[1], out[1]), d = edge(ins[1], out[0]);
        tris.push([a, b, cc], [a, cc, d]);
      }
    }
  }
  // gradient normals, and consistent winding
  const e = step * 0.5;
  const normals = verts.map(([x, y, z]) => {
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    return [gx / l, gy / l, gz / l];
  });
  for (const t of tris) {
    const [a, b, cc] = t.map((i) => verts[i]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = cc[0] - a[0], vy = cc[1] - a[1], vz = cc[2] - a[2];
    const n = normals[t[0]];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) { const s = t[1]; t[1] = t[2]; t[2] = s; }
  }
  return { verts, normals, tris };
}

function skinWeights(x, y, z) {
  const cand = [];
  for (let i = 0; i < BONES.length; i++) {
    const B = BONES[i];
    if (B.side !== 0) {
      if (z * B.side < 0.02) continue;
      if (y > 0.98) continue;
    }
    const ax = B.a[0], ay = B.a[1], bx = B.b[0], by = B.b[1];
    const h = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
    let d = Math.hypot(x - ax - (bx - ax) * h, y - ay - (by - ay) * h, (z - B.z) * (B.side ? 1 : 0.35));
    // the barrel of the body outranks the leg roots
    if (B.side === 0) d -= (B.name === 'pelvis' || B.name === 'chest') ? 0.12 : 0.03;
    cand.push([d, i]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  const d0 = cand[0][0];
  const w = cand.slice(0, 3).map(([d, i]) => [Math.exp(-(d - d0) / 0.028), i]);
  const sum = w.reduce((s, q) => s + q[0], 0);
  return w.map(([q, i]) => [q / sum, i]);
}

const deerParts = { geo: null, rest: null, restN: null, weights: null, extras: [], group: null };

function buildDeer() {
  const sdf = deerSDF();
  const { verts, normals, tris } = polygonise(sdf, [-0.8, -0.04, -0.3], [1.2, 1.7, 0.3], 0.0165);
  const n = verts.length;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), rest = new Float32Array(n * 3), part = new Float32Array(n);
  const wi = new Int8Array(n * 3), ww = new Float32Array(n * 3);
  verts.forEach((v, i) => {
    pos.set(v, i * 3); rest.set(v, i * 3); nrm.set(normals[i], i * 3);
    const w = skinWeights(v[0], v[1], v[2]);
    for (let k = 0; k < 3; k++) { wi[i * 3 + k] = w[k] ? w[k][1] : 0; ww[i * 3 + k] = w[k] ? w[k][0] : 0; }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
  geo.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  geo.setIndex(tris.flat());
  deerParts.geo = geo;
  deerParts.restPos = rest.slice();
  deerParts.restNrm = nrm.slice();
  deerParts.wi = wi; deerParts.ww = ww;

  const mat = shaderMat({
    uniforms: { ...G },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 aRest; attribute float aPart;
      varying vec3 vP; varying vec3 vN; varying vec3 vR; varying float vPart;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vR = aRest; vPart = aPart;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vR; varying float vPart;
      void main() {
        if (vP.y < uClipY) discard;
        vec3 r = vR;
        vec3 N = normalize(vN);
        if (!gl_FrontFacing && vPart > 0.5 && vPart < 1.9) N = -N;
        vec3 V = normalize(uCamPos - vP);
        float fur = noise3(r * vec3(26.0, 60.0, 60.0));
        vec3 coat = vec3(0.335, 0.148, 0.050);
        vec3 dark = vec3(0.135, 0.058, 0.024);
        vec3 cream = vec3(0.66, 0.52, 0.34);
        vec3 col = coat;
        col = mix(col, dark, smoothstep(1.08, 1.19, r.y) * (1.0 - smoothstep(0.36, 0.5, r.x)));
        float belly = (1.0 - smoothstep(0.70, 0.80, r.y)) * step(-0.38, r.x) * (1.0 - smoothstep(0.24, 0.34, r.x));
        col = mix(col, cream, belly);
        float rump = (1.0 - smoothstep(-0.55, -0.47, r.x)) * smoothstep(0.78, 0.86, r.y) * (1.0 - smoothstep(1.06, 1.14, r.y));
        col = mix(col, vec3(0.84, 0.74, 0.56), rump);
        // dappled flanks and back
        float flank = smoothstep(-0.50, -0.36, r.x) * (1.0 - smoothstep(0.26, 0.40, r.x)) * smoothstep(0.82, 0.92, r.y);
        if (flank > 0.01) {
          vec3 q = vec3(r.x, r.y, abs(r.z)) / 0.088;
          float best = 9.0;
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
            vec3 c = floor(q) + vec3(i, j, k);
            vec3 o = c + 0.5 + (vec3(hash13(c), hash13(c + 7.1), hash13(c + 13.7)) - 0.5) * 0.75;
            best = min(best, length(q - o));
          }
          col = mix(col, vec3(0.88, 0.76, 0.54), (1.0 - smoothstep(0.24, 0.38, best)) * flank);
        }
        // legs darken toward the hooves
        float leg = 1.0 - smoothstep(0.45, 0.70, r.y);
        col = mix(col, vec3(0.23, 0.115, 0.045), leg);
        col = mix(col, vec3(0.025, 0.018, 0.014), 1.0 - smoothstep(0.052, 0.07, r.y));
        // face
        float muzzle = smoothstep(1.00, 1.045, r.x) * step(1.3, r.y);
        col = mix(col, cream, muzzle * (1.0 - smoothstep(1.46, 1.50, r.y)));
        col = mix(col, vec3(0.018, 0.012, 0.012), smoothstep(1.085, 1.11, r.x) * step(1.3, r.y));
        float throat = step(0.52, r.x) * step(1.15, r.y) * (1.0 - smoothstep(0.0, 0.05, r.y - (1.0 + (r.x - 0.44) * 1.5)));
        col = mix(col, cream * 0.9, throat * 0.6);
        if (vPart > 0.5 && vPart < 1.9) col = mix(vec3(0.27, 0.13, 0.055), vec3(0.50, 0.28, 0.18), step(0.5, fract(vPart)));  // ears
        if (vPart > 1.9 && vPart < 2.5) col = vec3(0.008);                                      // eyes
        if (vPart > 2.5) col = vec3(0.30, 0.20, 0.11) * (0.7 + 0.6 * fur);                       // antlers
        col *= 0.82 + 0.36 * fur;
        N = normalize(N + (vec3(fur, noise3(r * 47.0 + 3.0), noise3(r * 53.0 + 9.0)) - 0.5) * 0.45);
        float sh = sunShadow(vP, N);
        float ao = 0.55 + 0.45 * smoothstep(0.1, 0.95, r.y);
        vec3 c = litSurface(col, N, vP, V, 0.75, 0.06, ao, 0.1, 0.25, sh);
        // golden backlit fur fringe
        float ndv = sat(dot(normalize(vN), V));
        c += uSunCol * pow(1.0 - ndv, 2.4) * vec3(0.30, 0.21, 0.11) * (0.35 + 0.65 * sh);
        c += col * vec3(0.20, 0.16, 0.12);
        if (vPart > 1.9 && vPart < 2.5) c = vec3(0.01) + uSunCol * pow(max(dot(reflect(-V, N), uSunDir), 0.0), 40.0) * 0.3;
        if (vPart > 0.5 && vPart < 1.9) c = c * 0.7 + col * (uSunCol * 0.14 + vec3(0.30, 0.23, 0.18));   // light through the ear
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const depth = shaderMat({ vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`, fragmentShader: `void main(){ gl_FragColor = vec4(1.0); }`, side: THREE.DoubleSide });

  const group = new THREE.Group();
  deerParts.group = group;
  scene.add(group);
  const body = new THREE.Mesh(geo, mat);
  body.frustumCulled = false;
  group.add(body);
  MESHES.casters.push({ mesh: body, main: mat, depth });

  // ears, eyes, antlers: rigid parts that ride the head bone
  const extra = (g, partId, bone, pivot, tag) => {
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(partId), 1));
    g.setAttribute('aRest', new THREE.Float32BufferAttribute(g.attributes.position.array.slice(), 3));
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    group.add(m);
    MESHES.casters.push({ mesh: m, main: mat, depth });
    deerParts.extras.push({ mesh: m, bone: BONE_ID[bone], pivot, tag });
  };
  for (const s of [1, -1]) {
    // ear: a cupped leaf
    const P = [], N = [], idx = [];
    const seg = 8;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      const w = 0.052 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.07)) * (1 - u * u * 0.4);
      for (let j = 0; j <= 4; j++) {
        const v = j / 4 * 2 - 1;
        P.push(v * v * 0.018, u * 0.19, v * w);
        N.push(1, 0, 0);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < 4; j++) {
      const a = i * 5 + j;
      idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    extra(g, 1.75, 'head', [0.77, 1.61, s * 0.062], 'ear' + (s > 0 ? 'L' : 'R'));
    const eye = new THREE.SphereGeometry(0.017, 10, 8);
    eye.translate(0.885, 1.565, s * 0.076);
    extra(eye, 2, 'head', null, 'eye');
    // young antlers
    const tube = (pts, r0, r1) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)));
      const tg = new THREE.TubeGeometry(curve, 12, r0, 6, false);
      const pa = tg.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const u = Math.floor(i / 7) / 12;
        const c = curve.getPointAt(u);
        const k = lerp(1, r1 / r0, u);
        pa.setXYZ(i, c.x + (pa.getX(i) - c.x) * k, c.y + (pa.getY(i) - c.y) * k, c.z + (pa.getZ(i) - c.z) * k);
      }
      extra(tg, 3, 'head', null, 'antler');
    };
    tube([[0.81, 1.63, s * 0.04], [0.76, 1.77, s * 0.11], [0.69, 1.89, s * 0.16], [0.71, 2.01, s * 0.14]], 0.022, 0.006);
    tube([[0.80, 1.69, s * 0.065], [0.89, 1.77, s * 0.09], [0.93, 1.85, s * 0.08]], 0.014, 0.004);
    tube([[0.73, 1.83, s * 0.135], [0.62, 1.91, s * 0.19], [0.58, 1.99, s * 0.20]], 0.012, 0.004);
  }
}

// ---------------- posing
const angOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const lenOf = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function ik2(root, target, l1, l2, bend) {
  let dx = target[0] - root[0], dy = target[1] - root[1];
  let d = Math.hypot(dx, dy);
  const dc = clamp(d, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(clamp((l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc), -1, 1));
  const a1 = base + bend * a;
  const k = [root[0] + Math.cos(a1) * l1, root[1] + Math.sin(a1) * l1];
  const a2 = Math.atan2(root[1] + dy / d * dc - k[1], root[0] + dx / d * dc - k[0]);
  return [a1, a2];
}
// 2d affine for rotation about a bind joint moved to a new position
function jointXf(bindJ, newJ, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return { c, s, tx: newJ[0] - (c * bindJ[0] - s * bindJ[1]), ty: newJ[1] - (s * bindJ[0] + c * bindJ[1]) };
}
const xfPt = (X, p) => [X.c * p[0] - X.s * p[1] + X.tx, X.s * p[0] + X.c * p[1] + X.ty];

const DRINK = {
  rootDrop: -0.03, pitch: -0.24, neck1: -0.76, neck2: -1.16, head: -1.31, tail: 0,
  // hoof targets: one foreleg slightly forward
  fL: [0.62, 0.03], fR: [0.30, 0.03], bL: [-0.33, 0.03], bR: [-0.46, 0.03],
};
const ALERT = { rootDrop: 0, pitch: 0, neck1: 1.0, neck2: 0.96, head: -0.12, tail: 0.5, fL: [0.45, 0.03], fR: [0.36, 0.03], bL: [-0.34, 0.03], bR: [-0.42, 0.03] };

function mixPose(a, b, k) {
  const o = {};
  for (const key of Object.keys(a)) o[key] = Array.isArray(a[key]) ? [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)] : lerp(a[key], b[key], k);
  return o;
}
function solvePose(P) {
  const X = new Array(BONES.length);
  const hip = [DJ.hip[0], DJ.hip[1] + P.rootDrop];
  const set = (name, bindJ, newJ, rot) => (X[BONE_ID[name]] = jointXf(bindJ, newJ, rot));
  const pelvis = set('pelvis', DJ.hip, hip, P.pitch * 0.55);
  const chest = set('chest', DJ.mid, xfPt(pelvis, DJ.mid), P.pitch);
  const bindNeck1 = angOf(DJ.neck0, DJ.neck1), bindNeck2 = angOf(DJ.neck1, DJ.neck2), bindHead = angOf(DJ.neck2, DJ.muzzle);
  const n1 = set('neck1', DJ.neck0, xfPt(chest, DJ.neck0), P.neck1 - bindNeck1);
  const n2 = set('neck2', DJ.neck1, xfPt(n1, DJ.neck1), P.neck2 - bindNeck2);
  set('head', DJ.neck2, xfPt(n2, DJ.neck2), P.head - bindHead);
  set('tail', DJ.tail0, xfPt(pelvis, DJ.tail0), pelvis ? P.tail * -0.6 : 0);
  for (const t of ['L', 'R']) {
    // fore leg: shoulder -> knee -> fetlock, short pastern to the hoof
    const sh = xfPt(chest, DJ.fSh);
    const hf = P['f' + t];
    const past = angOf(DJ.fFt, DJ.fHf);
    const pl = lenOf(DJ.fFt, DJ.fHf);
    const ft = [hf[0] - Math.cos(past) * pl, hf[1] - Math.sin(past) * pl];
    const [a1, a2] = ik2(sh, ft, lenOf(DJ.fSh, DJ.fKn), lenOf(DJ.fKn, DJ.fFt), 1);
    const u = set('fu' + t, DJ.fSh, sh, a1 - angOf(DJ.fSh, DJ.fKn));
    const l = set('fl' + t, DJ.fKn, xfPt(u, DJ.fKn), a2 - angOf(DJ.fKn, DJ.fFt));
    set('fp' + t, DJ.fFt, xfPt(l, DJ.fFt), 0);
    // hind leg: hip -> stifle -> hock -> fetlock, hock angle carried by the target
    const bh = xfPt(pelvis, DJ.bHip);
    const bhf = P['b' + t];
    const bpast = angOf(DJ.bFt, DJ.bHf), bpl = lenOf(DJ.bFt, DJ.bHf);
    const bft = [bhf[0] - Math.cos(bpast) * bpl, bhf[1] - Math.sin(bpast) * bpl];
    const reach = (bft[0] - (DJ.bFt[0] + (bh[0] - DJ.bHip[0])));
    const cannon = angOf(DJ.bHk, DJ.bFt) + reach * 0.8;
    const cl = lenOf(DJ.bHk, DJ.bFt);
    const hock = [bft[0] - Math.cos(cannon) * cl, bft[1] - Math.sin(cannon) * cl];
    const [b1, b2] = ik2(bh, hock, lenOf(DJ.bHip, DJ.bSt), lenOf(DJ.bSt, DJ.bHk), 1);
    const bu = set('bu' + t, DJ.bHip, bh, b1 - angOf(DJ.bHip, DJ.bSt));
    const bs = set('bs' + t, DJ.bSt, xfPt(bu, DJ.bSt), b2 - angOf(DJ.bSt, DJ.bHk));
    const bc = set('bc' + t, DJ.bHk, xfPt(bs, DJ.bHk), cannon - angOf(DJ.bHk, DJ.bFt));
    set('bp' + t, DJ.bFt, xfPt(bc, DJ.bFt), 0);
  }
  return X;
}

// the deer's whole state at time t
function deerState(t) {
  const home = { x: DEER_POS.x, y: DEER_GROUND, z: DEER_POS.z, hx: DEER_HEADING.x, hz: DEER_HEADING.z };
  const [l0, l1] = BEATS.deerLeave;
  const [r0, r1] = BEATS.deerReturn;
  const walkPose = (phase, amp, base) => {
    const p = { ...base };
    const step = (key, home, off) => {
      const a = (phase + off) * TAU;
      p[key] = [home[0] + Math.sin(a) * 0.17 * amp, home[1] + Math.max(0, Math.cos(a)) * 0.13 * amp];
    };
    step('fL', [0.42, 0.03], 0.0); step('bR', [-0.40, 0.03], 0.25); step('fR', [0.34, 0.03], 0.5); step('bL', [-0.36, 0.03], 0.75);
    return p;
  };
  if (t < l0 || t >= r1) return { visible: true, pose: DRINK, ...home, ear: earFlick(t) };
  if (t < l1) {
    // head up, then bound away to the left
    const up = smooth(l0, l0 + 0.38, t);
    let pose = mixPose(DRINK, ALERT, up);
    const run = clamp((t - (l0 + 0.38)) / (l1 - l0 - 0.38));
    let { x, y, z, hx, hz } = home;
    if (run > 0) {
      const p0 = [home.x, home.z], p1 = [home.x + home.hx * 9, home.z + home.hz * 4], p2 = [-48, -96], p3 = [-86, -72];
      const u = Math.pow(run, 1.5);
      const bz = (k) => { const m = 1 - u; return m * m * m * p0[k] + 3 * m * m * u * p1[k] + 3 * m * u * u * p2[k] + u * u * u * p3[k]; };
      const dz = (k) => { const m = 1 - u; return 3 * m * m * (p1[k] - p0[k]) + 6 * m * u * (p2[k] - p1[k]) + 3 * u * u * (p3[k] - p2[k]); };
      x = bz(0); z = bz(1);
      const l = Math.hypot(dz(0), dz(1)) || 1;
      const blend = smooth(0, 0.2, run);
      hx = lerp(home.hx, dz(0) / l, blend); hz = lerp(home.hz, dz(1) / l, blend);
      const hop = (t - l0) * 2.6 % 1;
      const air = Math.sin(hop * Math.PI);
      y = Math.max(terrainHeight(x, z), 0.1) + air * 2.2 * smooth(0, 0.15, run);
      const reach = Math.cos(hop * TAU) * smooth(0, 0.15, run);
      pose = { ...pose, fL: [0.45 + 0.26 * reach, 0.03 + 0.28 * air], fR: [0.36 + 0.24 * reach, 0.03 + 0.24 * air], bL: [-0.36 - 0.28 * reach, 0.03 + 0.22 * air], bR: [-0.44 - 0.26 * reach, 0.03 + 0.18 * air], pitch: 0.12 * Math.sin(hop * TAU) };
    }
    return { visible: true, pose, x, y, z, hx, hz, ear: 0 };
  }
  if (t < r0) return { visible: false, pose: DRINK, ...home, ear: 0 };
  // returning: in along the bank from beyond the left edge, round onto its spot, lower the head
  const arrive = r1 - 0.55;
  const u0 = clamp((t - r0) / (arrive - r0));
  const u = 1 - Math.pow(1 - u0, 1.6);
  const p3 = [home.x, home.z], p2 = [home.x + 10, home.z + 2.5], p1 = [home.x - 12, home.z + 8], p0 = [home.x - 31, home.z + 15];
  const m = 1 - u;
  const bz = (k) => m * m * m * p0[k] + 3 * m * m * u * p1[k] + 3 * m * u * u * p2[k] + u * u * u * p3[k];
  const dz = (k) => 3 * m * m * (p1[k] - p0[k]) + 6 * m * u * (p2[k] - p1[k]) + 3 * u * u * (p3[k] - p2[k]);
  const x = bz(0), z = bz(1);
  const l = Math.hypot(dz(0), dz(1)) || 1;
  const hx = u >= 1 ? home.hx : dz(0) / l, hz = u >= 1 ? home.hz : dz(1) / l;
  const settle = smooth(arrive - 0.15, r1, t);
  const walk = walkPose(u * 13, 1 - smooth(0.82, 1.0, u0), ALERT);
  const pose = mixPose(walk, DRINK, settle);
  const gy = Math.max(terrainHeight(x, z), 0.1);
  const y = lerp(gy, DEER_GROUND, smooth(0.85, 1.0, u0)) + Math.abs(Math.sin(u * 13 * TAU)) * 0.09 * (1 - settle);
  return { visible: true, pose, x, y, z, hx, hz, ear: 0 };
}
function earFlick(t) {
  const k = (t - BEATS.earFlick) / 0.34;
  if (k <= 0 || k >= 1) return 0;
  return Math.sin(k * Math.PI) * (0.55 + 0.45 * Math.sin(k * Math.PI * 5));
}

let deerPoseKey = null;
const deerBoneMats = [];
function updateDeer(t) {
  const S0 = deerState(t);
  const g = deerParts.group;
  g.visible = S0.visible;
  if (!S0.visible) return;
  g.position.set(S0.x, S0.y - 0.04, S0.z);
  g.rotation.set(0, Math.atan2(-S0.hz, S0.hx), 0);
  g.scale.setScalar(DEER_SCALE);
  g.updateMatrixWorld(true);
  const key = JSON.stringify([S0.pose, S0.ear]);
  if (key === deerPoseKey) return;
  deerPoseKey = key;
  const X = solvePose(S0.pose);
  deerBoneMats.length = 0;
  deerBoneMats.push(...X);
  const geo = deerParts.geo;
  const pos = geo.attributes.position.array, nrm = geo.attributes.normal.array;
  const rp = deerParts.restPos, rn = deerParts.restNrm, wi = deerParts.wi, ww = deerParts.ww;
  const n = rp.length / 3;
  for (let i = 0; i < n; i++) {
    const x = rp[i * 3], y = rp[i * 3 + 1], z = rp[i * 3 + 2], nx = rn[i * 3], ny = rn[i * 3 + 1];
    let px = 0, py = 0, qx = 0, qy = 0;
    for (let k = 0; k < 3; k++) {
      const w = ww[i * 3 + k];
      if (w <= 0) continue;
      const B = X[wi[i * 3 + k]];
      px += w * (B.c * x - B.s * y + B.tx);
      py += w * (B.s * x + B.c * y + B.ty);
      qx += w * (B.c * nx - B.s * ny);
      qy += w * (B.s * nx + B.c * ny);
    }
    pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = z;
    nrm[i * 3] = qx; nrm[i * 3 + 1] = qy; nrm[i * 3 + 2] = rn[i * 3 + 2];
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
  const m = new THREE.Matrix4(), e = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  for (const ex of deerParts.extras) {
    const B = X[ex.bone];
    m.set(B.c, -B.s, 0, B.tx, B.s, B.c, 0, B.ty, 0, 0, 1, 0, 0, 0, 0, 1);
    if (ex.tag.startsWith('ear')) {
      const s = ex.tag === 'earL' ? 1 : -1;
      const flick = s > 0 ? S0.ear : 0;
      e.makeTranslation(ex.pivot[0], ex.pivot[1], ex.pivot[2]);
      tmp.makeRotationFromEuler(new THREE.Euler(s * (0.75 + flick * 0.55), s * -0.35, 0.55 - flick * 0.85, 'XYZ'));
      m.multiply(e).multiply(tmp);
    }
    ex.mesh.matrix.copy(m);
    ex.mesh.matrixWorldNeedsUpdate = true;
  }
  g.updateMatrixWorld(true);
}
