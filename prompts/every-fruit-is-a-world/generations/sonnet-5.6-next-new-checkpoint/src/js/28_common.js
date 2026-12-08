// ---------------------------------------------------------------- helpers shared by the fruit worlds

// rectangular grid over [x0,x1]x[z0,z1]; clip(x,z) pulls outside vertices back onto the fruit outline
function gridFace(x0, x1, z0, z1, nx, nz, heightFn, clip = (x, z) => [x, z]) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [x, z] = clip(lerp(x0, x1, i / nx), lerp(z0, z1, j / nz));
    const k = j * (nx + 1) + i;
    pos[k * 3] = x; pos[k * 3 + 1] = heightFn(x, z); pos[k * 3 + 2] = z;
    uv[k * 2] = x; uv[k * 2 + 1] = z;
  }
  const idx = new Uint32Array(nx * nz * 6);
  const w = nx + 1;
  let n = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

// surface normal of a height field
const hfNormal = (H, x, z, e = 0.15) => V3(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize();

// vertex-coloured geometry whose colour is a function of position
function paintFn(g, fn, mat = [0.6, 0, 0, 0]) {
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3), m = new Float32Array(p.count * 4);
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const col = fn(p.getX(i), p.getY(i), p.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
    m.set(mat, i * 4);
  }
  g.setAttribute('acol', new THREE.BufferAttribute(c, 3));
  g.setAttribute('amat', new THREE.BufferAttribute(m, 4));
  return g;
}
function withUv(g) {
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}
const merged = (list) => mergeGeoms(list.map(withUv));

const TINT_ATTR = { itint: [3, (it) => { const c = it.tint || WHITE; return [c.r, c.g, c.b]; }], iph: [1, (it) => it.ph || 0] };
const WHITE = new THREE.Color(1, 1, 1);

// warm soft glows (lantern light in haze), additive
function glowMaterial(power = 1.0) {
  return makeMaterial({
    name: 'glow', transparent: true, depthWrite: false, additive: true,
    varyings: 'varying vec2 vQ; varying vec3 vTint; varying float vSeed;',
    vertexPars: 'attribute vec3 itint; attribute float iph;',
    vertexWorld: `
      vec3 c = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
      float rad = length(instanceMatrix[0].xyz) * length(modelMatrix[0].xyz);
      vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      wp.xyz = c + (camR*position.x + camU*position.y)*rad*2.0 + normalize(cameraPosition - c)*rad*0.5;
      vQ = position.xy*2.0; vTint = itint; vSeed = iph;
    `,
    fragment: `
      uniform sampler2D uRefract; uniform vec2 uRes; uniform float uTime;
      varying vec3 vWPos; varying vec2 vQ; varying vec3 vTint; varying float vSeed;
      layout(location=0) out highp vec4 fragColor;
      void main(){
        float r = length(vQ);
        if (r > 1.0) discard;
        float a = pow(1.0 - r, 2.2);
        float vz = -(viewMatrix * vec4(vWPos,1.0)).z;
        float sceneZ = texture(uRefract, gl_FragCoord.xy/uRes).a;
        a *= clamp((sceneZ - vz)/0.8 + 0.5, 0.0, 1.0);
        float fl = 0.9 + 0.1*sin(uTime*2.3 + vSeed*7.0);
        fragColor = vec4(vTint * a * fl * ${power.toFixed(2)}, 1.0);
      }`,
  });
}
function glowSprites(list, mat) {
  const g = new THREE.PlaneGeometry(1, 1);
  const m = instanced(g, mat, list.map((b) => ({ p: b.p, s: b.r })), { cast: false, attrs: { itint: [3, (it, i) => [list[i].c.r, list[i].c.g, list[i].c.b]], iph: [1, (it, i) => i * 0.731 % 6.28] } });
  m.layers.set(1);
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}
// a small lantern: glowing paper globe with caps
function lanternGeom(color = '#ff9a2e', r = 0.16, glow = 5) {
  return merged([
    paint(sphereG(r, 18, 14), C3(color), [0.5, 0.3, 0, glow]),
    paint(xform(cyl(r * 0.45, r * 0.45, r * 0.22, 8), { p: [0, r * 0.88, 0] }), C3('#3a1d10'), [0.7, 0, 0, 0]),
    paint(xform(cyl(r * 0.45, r * 0.45, r * 0.22, 8), { p: [0, -r * 1.1, 0] }), C3('#3a1d10'), [0.7, 0, 0, 0]),
  ]);
}

// a dromedary with a rider and packs, about 2.8 mm tall, facing +x, feet at origin (animated like a walker)
function camelGeom({ rider = true, cloth = '#c8102e' } = {}) {
  const parts = [];
  const limb = (g, id) => { const n = g.attributes.position.count; g.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1)); return withUv(g); };
  const tan = C3('#c18a4a'), dark = C3('#8a5a2c');
  const M = [0.85, 0.15, 0, 0];
  for (const [x, z, id] of [[0.55, 0.2, 1], [0.55, -0.2, -1], [-0.55, 0.2, -1], [-0.55, -0.2, 1]]) {
    parts.push(limb(paint(xform(cyl(0.065, 0.1, 1.15, 6), { p: [x, 0, z] }), tan, M), id));
    parts.push(limb(paint(xform(sphereG(0.1, 6, 5), { p: [x + 0.04, 0.05, z], s: [1.3, 0.6, 1.1] }), dark, M), id));
  }
  parts.push(limb(paint(xform(sphereG(0.45, 14, 10), { p: [0, 1.38, 0], s: [1.8, 0.95, 0.85] }), tan, M), 0));
  parts.push(limb(paint(xform(sphereG(0.34, 12, 9), { p: [-0.05, 1.76, 0], s: [1.25, 1.0, 0.7] }), tan, M), 0));
  const neck = [V3(0.7, 1.4, 0), V3(1.05, 1.38, 0), V3(1.24, 1.68, 0), V3(1.26, 2.1, 0)];
  parts.push(limb(paint(tubeGeom(new THREE.CatmullRomCurve3(neck).getPoints(10), (t) => 0.17 - 0.07 * t, 8), tan, M), 0));
  parts.push(limb(paint(xform(sphereG(0.16, 10, 8), { p: [1.4, 2.16, 0], s: [1.6, 0.8, 0.85] }), tan, M), 0));
  for (const z of [-0.08, 0.08]) parts.push(limb(paint(xform(sphereG(0.045, 6, 5), { p: [1.26, 2.3, z], s: [0.7, 1.6, 0.7] }), dark, M), 0));
  parts.push(limb(paint(xform(cyl(0.035, 0.02, 0.55, 5), { p: [-0.86, 0.95, 0], r: [0, 0, -0.2] }), dark, M), 0));
  // saddle blanket and packs
  parts.push(limb(paint(xform(sphereG(0.36, 14, 8), { p: [-0.05, 1.74, 0], s: [1.15, 0.72, 1.12] }), C3(cloth), [0.8, 0.3, 0, 0]), 0));
  for (const z of [-0.43, 0.43]) parts.push(limb(paint(xform(new THREE.BoxGeometry(0.55, 0.4, 0.2), { p: [-0.18, 1.35, z] }), C3('#d9a441'), [0.85, 0, 0, 0]), 0));
  if (rider) {
    parts.push(limb(paint(xform(cyl(0.2, 0.12, 0.55, 8), { p: [-0.02, 1.9, 0] }), WHITE, [0.8, 0.2, 0, TINTED]), 0));
    parts.push(limb(paint(xform(sphereG(0.13, 10, 8), { p: [-0.02, 2.58, 0] }), C3('#a5673c'), [0.6, 0.2, 0, 0]), 0));
    parts.push(limb(paint(xform(sphereG(0.15, 10, 8), { p: [-0.03, 2.68, 0], s: [1, 0.7, 1] }), C3('#f4efe2'), [0.8, 0.2, 0, 0]), 0));
  }
  return mergeGeoms(parts);
}

// put the finished pieces onto both halves of a split fruit
function attachHalves(scene, split, { shell = [], face = [], world = null }) {
  for (let i = 0; i < 2; i++) {
    const h = split.halves[i];
    for (const m of shell) h.add(i === 0 ? m : m.clone());
    for (const m of face) split.faces[i].add(i === 0 ? m : m.clone());
    if (world) split.worlds[i].add(i === 0 ? world : cloneWorld(world));
    scene.add(h);
  }
  return split;
}
