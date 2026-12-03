// ------------------------------------------------------------------ the boulder, the capstone, loose rocks
function rockGeometry(rx, ry, rz, seed, detail = 28, cuts = 9) {
  const ico = new THREE.IcosahedronGeometry(1, detail);
  const P = ico.attributes.position;
  const rng = makeRng(seed);
  const planes = [];
  for (let i = 0; i < cuts; i++) {
    const v = V3(rng.gauss(), rng.gauss() * 0.7 + 0.25, rng.gauss()).normalize();
    planes.push([v, 0.74 + rng() * 0.2]);
  }
  const map = new Map(), verts = [], idx = [];
  for (let i = 0; i < P.count; i++) {
    const d = V3(P.getX(i), P.getY(i), P.getZ(i)).normalize();
    const key = `${Math.round(d.x * 4000)},${Math.round(d.y * 4000)},${Math.round(d.z * 4000)}`;
    let id = map.get(key);
    if (id === undefined) {
      const n3 = (f, o) => (vnoise(d.x * f + d.z * 0.7 * f + o, d.y * f) + vnoise(d.y * f + o * 2, d.z * f - d.x * 0.5 * f) + vnoise(d.z * f - o, d.x * f + d.y * 0.3 * f)) / 3;
      let k = 0.78 + 0.46 * n3(1.7, seed % 31) + 0.16 * n3(4.3, 7) + 0.07 * n3(11, 3);
      const p = d.clone().multiplyScalar(k);
      for (const [nv, off] of planes) {
        const s = p.dot(nv) - off;
        if (s > 0) p.addScaledVector(nv, -s * 0.9);
      }
      p.multiply(V3(rx, ry, rz));
      id = verts.length / 3;
      verts.push(p.x, p.y, p.z);
      map.set(key, id);
    }
    idx.push(id);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  ico.dispose();
  return g;
}

const waterUniform = { value: 0 };
function rockMaterial(kind) {
  return shaderMat({
    uniforms: { ...G, uWaterY: waterUniform, uKind: { value: kind } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vO;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vO = position;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + /* glsl */`
      uniform float uWaterY; uniform float uKind;
      varying vec3 vP; varying vec3 vN; varying vec3 vO;
      void main() {
        if (vP.y < uClipY) discard;
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(uCamPos - vP);
        float a = noise3(vO * 1.6), b = noise3(vO * 5.3 + 4.0), c = noise3(vO * 14.0 + 9.0), d = noise3(vO * 0.7 + 17.0);
        N = normalize(N + (vec3(noise3(vO * 4.0), noise3(vO * 4.0 + 31.0), noise3(vO * 4.0 + 57.0)) - 0.5) * (uKind > 0.5 ? 0.55 : 1.1));
        vec3 col;
        float moss;
        if (uKind < 0.5) {
          col = mix(vec3(0.135, 0.115, 0.10), vec3(0.31, 0.26, 0.205), smoothstep(0.3, 0.7, a));
          col *= 0.7 + 0.6 * b;
          float strata = smoothstep(0.42, 0.5, noise3(vO * vec3(0.5, 6.0, 0.5)));
          float crack = 1.0 - smoothstep(0.0, 0.022, abs(noise3(vO * vec3(1.15, 0.75, 1.15) + 21.0) - 0.5 + (c - 0.5) * 0.07));
          col *= 1.0 - 0.45 * crack * smoothstep(0.42, 0.6, d);
          col *= mix(0.82, 1.06, strata);
          col = mix(col, vec3(0.45, 0.34, 0.11), smoothstep(0.64, 0.72, c) * smoothstep(0.5, 0.65, a) * 0.8);
          col = mix(col, vec3(0.46, 0.47, 0.40), smoothstep(0.66, 0.74, b) * smoothstep(0.55, 0.7, d) * 0.7);
          moss = smoothstep(0.55, 0.86, N.y + (b - 0.5) * 1.1) * smoothstep(0.36, 0.56, d);
        } else {
          // dressed stone, weathered, with the old carving still legible
          col = mix(vec3(0.23, 0.195, 0.145), vec3(0.44, 0.375, 0.27), smoothstep(0.3, 0.7, a));
          col *= 0.80 + 0.40 * c;
          float face = 1.0 - smoothstep(0.35, 0.6, abs(normalize(cross(dFdx(vO), dFdy(vO))).y));
          float u = abs(vO.x) > abs(vO.z) ? vO.z : vO.x;
          vec2 q = vec2(u, vO.y - 1.05);
          float r = length(q), ang = atan(q.y, q.x);
          float petals = smoothstep(0.30, 0.36, r + 0.09 * cos(ang * 6.0)) * (1.0 - smoothstep(0.40, 0.45, r + 0.09 * cos(ang * 6.0)));
          float ring = smoothstep(0.60, 0.65, r) * (1.0 - smoothstep(0.69, 0.74, r));
          float panel = max(abs(u) - 0.80, abs(q.y) - 0.52);
          float frame = 1.0 - smoothstep(0.0, 0.05, abs(panel));
          col *= 1.0 - face * 0.55 * max(max(petals, ring), frame * 0.8);
          col *= 1.0 + face * 0.30 * smoothstep(0.17, 0.10, r);
          col = mix(col, vec3(0.50, 0.36, 0.09), smoothstep(0.64, 0.74, b) * smoothstep(0.45, 0.6, a) * 0.55);
          moss = smoothstep(0.42, 0.80, N.y * 0.80 + (b - 0.5) * 1.5 + (c - 0.5) * 0.7 + max(0.8 - vO.y, 0.0) * 0.55 + (d - 0.5) * 0.9);
          moss = max(moss, face * smoothstep(0.62, 0.70, noise3(vO * vec3(3.1, 0.9, 3.1) + 5.0)) * smoothstep(0.9, 1.9, vO.y) * 0.9);
        }
        vec3 mossCol = mix(vec3(0.030, 0.068, 0.010), vec3(0.165, 0.205, 0.026), smoothstep(0.35, 0.65, c));
        mossCol = mix(mossCol, mossCol * vec3(2.2, 1.15, 0.4), uSeason.x * 0.6);
        col = mix(col, mossCol, moss);
        col = mix(col, vec3(0.70, 0.74, 0.86), uSeason.z * smoothstep(0.4, 0.8, N.y) * 0.7);
        float wet = 1.0 - smoothstep(0.12, 0.55, vP.y - uWaterY + (b - 0.5) * 0.25);
        col *= 1.0 - 0.58 * wet;
        float sh = sunShadow(vP, N);
        float ao = 0.45 + 0.55 * smoothstep(-0.3, 2.2, vP.y);
        vec3 col3 = litSurface(col, N, vP, V, mix(0.85, 0.3, wet), 0.08 + wet * 0.5, ao, moss * 0.5, 0.18, sh);
        float ndv = sat(dot(normalize(vN), V));
        col3 += uSunCol * pow(1.0 - ndv, 3.0) * (0.05 + col * 0.35) * (0.4 + 0.6 * sh);
        if (uKind > 0.5) col3 += col * vec3(0.075, 0.064, 0.050) + uSunCol * pow(1.0 - ndv, 2.0) * col * 0.22;
        gl_FragColor = vec4(col3, 1.0);
      }`,
  });
}

let capstoneGroup = null;
function buildRocks() {
  const depth = shaderMat({ vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`, fragmentShader: `void main(){ gl_FragColor = vec4(1.0); }`, side: THREE.DoubleSide });
  const mat = rockMaterial(0);
  const add = (geo, x, y, z, ry = 0, m = mat) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.updateMatrixWorld(true);
    return registerMesh(mesh, { depth });
  };
  // the boulder that outlasts everything
  add(rockGeometry(4.5, 3.9, 3.7, 41, 40, 17), BOULDER_POS.x, 1.35, BOULDER_POS.z, 0.5);
  add(rockGeometry(1.9, 1.35, 1.6, 43, 14, 7), BOULDER_POS.x + 3.1, 0.25, BOULDER_POS.z + 2.1, 2.1);
  add(rockGeometry(0.9, 0.6, 0.8, 47, 8, 5), BOULDER_POS.x - 3.0, 0.22, BOULDER_POS.z + 3.2, 1.0);
  // stones along the banks and on the camera hill
  const rng = makeRng(4141);
  const geos = [rockGeometry(1, 0.62, 0.85, 51, 7, 6), rockGeometry(1, 0.75, 1.0, 57, 7, 7), rockGeometry(0.9, 0.55, 1.1, 61, 7, 5)];
  const place = (x, z, s) => {
    const m = add(geos[rng.int(0, 2)], x, terrainHeight(x, z) + s * 0.12, z, rng() * TAU);
    m.scale.setScalar(s);
    m.updateMatrixWorld(true);
  };
  for (let i = 0; i < 90; i++) {
    const x = -120 + rng() * 190;
    const side = rng() < 0.6 ? 1 : -1;
    const b = bankPoint(x, side, rng.range(-0.6, 1.4));
    if (Math.hypot(b.x - DEER_POS.x, b.z - DEER_POS.z) < 9) continue;
    if (Math.hypot(b.x - CAPSTONE_POS.x, b.z - CAPSTONE_POS.z) < 4) continue;
    place(b.x, b.z, rng.range(0.35, 1.0));
  }
  // foreground outcrops framing the shot
  for (const [x, z, s] of [[18.5, -42, 2.6], [21.5, -39, 1.7], [15.8, -46, 1.1], [-22, -43, 1.8], [-18.6, -46.5, 0.9], [9, -50, 0.7], [24, -48, 1.4], [-13, -41, 0.5]]) place(x, z, s);
  for (let i = 0; i < 34; i++) place(-30 + rng() * 62, -(24 + rng() * 44), rng.range(0.2, 0.65));

  // the capstone: a carved block from the cathedral spire
  const b = new Batch('capstone');
  const sq = (w, k = 0.07) => rectPts(0, 0, w, w, 0, w * k);
  b.loft([{ y: 0, pts: sq(2.65) }, { y: 0.32, pts: sq(2.65) }, { y: 0.48, pts: sq(2.25) }]);
  b.loft([{ y: 0.48, pts: sq(2.2, 0.03) }, { y: 1.65, pts: sq(2.2, 0.03) }]);
  b.loft([{ y: 1.65, pts: sq(2.3) }, { y: 1.82, pts: sq(2.85) }, { y: 2.06, pts: sq(2.85) }]);
  b.loft([{ y: 2.06, pts: sq(2.15, 0.2) }, { y: 2.24, pts: sq(1.8, 0.24) }]);
  // the snapped stump of the finial
  b.loft([{ y: 2.24, pts: ngon(0, 0, 8, 0.60) }, { y: 2.46, pts: ngon(0, 0, 8, 0.44) }, { y: 2.74, pts: ngon(0.03, 0.02, 8, 0.40) }]);
  b.beam([-0.16, 2.6, 0.02], [-0.22, 3.02, 0.08], 0.30, 0.22);
  b.beam([0.2, 2.65, -0.08], [0.24, 2.86, -0.12], 0.18, 0.2);
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    b.cylinder(x, 0.46, z, 0.17, 0.15, 1.2, 8);
    b.box(x, 1.5, z, 0.42, 0.16, 0.42);
    b.box(x * 1.14, 2.06, z * 1.14, 0.3, 0.3, 0.3);
  }
  // rosette carved in relief on each face
  for (let f = 0; f < 4; f++) {
    b.frame(0, 0, 0, f * Math.PI / 2);
    const z = 1.13;
    for (let i = 0; i < 18; i++) {
      const a0 = i / 18 * TAU, a1 = (i + 1) / 18 * TAU;
      b.beam([Math.cos(a0) * 0.5, 1.05 + Math.sin(a0) * 0.5, z], [Math.cos(a1) * 0.5, 1.05 + Math.sin(a1) * 0.5, z], 0.11, 0.11);
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      b.beam([Math.cos(a) * 0.13, 1.05 + Math.sin(a) * 0.13, z], [Math.cos(a) * 0.45, 1.05 + Math.sin(a) * 0.45, z], 0.10, 0.09);
    }
    b.box(0, 0.93, z, 0.24, 0.24, 0.16);
    b.noframe();
  }
  const cg = b.geometry();
  const cap = new THREE.Mesh(cg, rockMaterial(1));
  cap.frustumCulled = false;
  capstoneGroup = new THREE.Group();
  capstoneGroup.add(cap);
  cap.rotation.set(0.13, 0.62, -0.19);
  cap.scale.setScalar(1.28);
  scene.add(capstoneGroup);
  MESHES.casters.push({ mesh: cap, main: cap.material, depth });
}
function updateCapstone(t) {
  // left behind where the flood draws back
  const k = smooth(53.6, 55.7, t);
  capstoneGroup.visible = t > 52.8;
  capstoneGroup.position.set(CAPSTONE_POS.x, -0.55 - (1 - k) * 3.2, CAPSTONE_POS.z);
  capstoneGroup.updateMatrixWorld(true);
}
