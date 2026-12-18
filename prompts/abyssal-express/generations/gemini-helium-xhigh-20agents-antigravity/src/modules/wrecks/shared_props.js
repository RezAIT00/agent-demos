import * as THREE from 'three';

// Shared elongated stud-link geometry cached once
let _linkGeo = null;
function getChainLinkGeo() {
  if (_linkGeo) return _linkGeo;
  const g = new THREE.TorusGeometry(0.42, 0.145, 7, 14);
  g.scale(0.62, 1.38, 1.0);
  _linkGeo = g;
  return _linkGeo;
}

/**
 * Interlocked 3D stud-link anchor chain rendered in 1 InstancedMesh draw call.
 * Returns { mesh, curve, count }.
 */
export function buildAnchorChain(startVec, endVec, midSag, linkScale, material, count = null) {
  const mid = startVec.clone().lerp(endVec, 0.5).add(midSag);
  const q1 = startVec.clone().lerp(mid, 0.5).addScaledVector(midSag, 0.35);
  const q2 = endVec.clone().lerp(mid, 0.5).addScaledVector(midSag, 0.35);
  const curve = new THREE.CatmullRomCurve3([startVec, q1, mid, q2, endVec]);
  const length = curve.getLength();
  const pitch = linkScale * 0.86;
  const linkCount = count || Math.max(8, Math.ceil(length / pitch));

  const mesh = new THREE.InstancedMesh(getChainLinkGeo(), material, linkCount);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);
  const q = new THREE.Quaternion();
  const twistQ = new THREE.Quaternion();

  for (let i = 0; i < linkCount; i++) {
    const u = linkCount > 1 ? i / (linkCount - 1) : 0;
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    dummy.position.copy(p);
    // Align link local +Y with curve tangent
    q.setFromUnitVectors(upRef, tan);
    twistQ.setFromAxisAngle(tan, (i % 2) * Math.PI * 0.5);
    dummy.quaternion.copy(twistQ).multiply(q);
    dummy.scale.setScalar(linkScale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return { mesh, curve, count: linkCount };
}

/**
 * Classic heavy wrought-iron Admiralty anchor (shank, curved arms, triangular flukes, timber stock, shackle ring).
 */
export function buildAdmiraltyAnchor(scale, mats, rng) {
  const g = new THREE.Group();
  const s = scale;

  // Tapered main iron shank
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.24 * s, 3.8 * s, 10), mats.rustIronMat);
  shank.position.y = 1.9 * s;
  shank.castShadow = true;
  g.add(shank);

  // Crown block
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 10, 8), mats.rustIronMat);
  crown.scale.set(1.2, 0.85, 0.9);
  crown.position.y = 0.08 * s;
  g.add(crown);

  // Curved iron arms
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.45 * s, 1.05 * s, 0),
    new THREE.Vector3(-0.72 * s, 0.22 * s, 0),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.72 * s, 0.22 * s, 0),
    new THREE.Vector3(1.45 * s, 1.05 * s, 0)
  ]);
  const arms = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 20, 0.16 * s, 8, false), mats.rustIronMat);
  arms.castShadow = true;
  g.add(arms);

  // Triangular spade palms / flukes
  const palmShape = new THREE.Shape();
  palmShape.moveTo(0, 0.55 * s);
  palmShape.lineTo(0.42 * s, -0.25 * s);
  palmShape.lineTo(-0.42 * s, -0.25 * s);
  palmShape.closePath();
  const palmGeo = new THREE.ExtrudeGeometry(palmShape, { depth: 0.11 * s, bevelEnabled: true, bevelThickness: 0.03 * s, bevelSize: 0.03 * s, bevelSegments: 1 });
  palmGeo.translate(0, 0, -0.055 * s);
  for (const side of [-1, 1]) {
    const palm = new THREE.Mesh(palmGeo, mats.rustIronMat);
    palm.position.set(side * 1.42 * s, 1.02 * s, 0);
    palm.rotation.z = side * -0.58;
    g.add(palm);
  }

  // Timber stock perpendicular to arms (banded with iron hoops)
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.34 * s, 2.9 * s), mats.woodHullMat);
  stock.position.y = 3.25 * s;
  stock.castShadow = true;
  g.add(stock);
  for (const oz of [-1.15, -0.42, 0.42, 1.15]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.38 * s, 0.14 * s), mats.ironMat);
    band.position.set(0, 3.25 * s, oz * s);
    g.add(band);
  }

  // Heavy mooring ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44 * s, 0.095 * s, 8, 18), mats.rustIronMat);
  ring.position.y = 4.18 * s;
  g.add(ring);

  // Barnacle encrustations clinging to stock & arms
  const bGeo = new THREE.ConeGeometry(0.14 * s, 0.16 * s, 7);
  for (let i = 0; i < 14; i++) {
    const b = new THREE.Mesh(bGeo, mats.barnacleMat);
    b.position.set((rng() - 0.5) * 2.1 * s, (0.2 + rng() * 3.1) * s, (rng() - 0.5) * 0.45 * s);
    b.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    g.add(b);
  }
  return g;
}

/**
 * Heavy turned naval bronze cannon on a stepped wooden carriage with truck wheels.
 */
export function buildNavalCannon(mats, scale = 1.0, withCarriage = true) {
  const g = new THREE.Group();
  const s = scale;
  const pts = [
    new THREE.Vector2(0.01, -1.65),
    new THREE.Vector2(0.14, -1.62), // cascabel knob
    new THREE.Vector2(0.09, -1.46),
    new THREE.Vector2(0.28, -1.36), // breech ring
    new THREE.Vector2(0.25, -1.24),
    new THREE.Vector2(0.24, -0.45),
    new THREE.Vector2(0.27, -0.42), // reinforce ring 1
    new THREE.Vector2(0.22, -0.37),
    new THREE.Vector2(0.195, 0.55),
    new THREE.Vector2(0.22, 0.59),  // chase ring
    new THREE.Vector2(0.18, 0.64),
    new THREE.Vector2(0.17, 1.32),
    new THREE.Vector2(0.23, 1.44),  // flared muzzle astragal
    new THREE.Vector2(0.21, 1.56),
    new THREE.Vector2(0.125, 1.56), // hollow bore recess
    new THREE.Vector2(0.115, 0.95)
  ].map(p => new THREE.Vector2(p.x * s, p.y * s));

  const barrelGeo = new THREE.LatheGeometry(pts, 14);
  barrelGeo.rotateX(Math.PI * 0.5);
  const barrel = new THREE.Mesh(barrelGeo, mats.bronzeMat);
  barrel.position.y = 0.68 * s;
  barrel.castShadow = true;
  g.add(barrel);

  // Trunnions
  const trun = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * s, 0.085 * s, 0.72 * s, 8), mats.bronzeMat);
  trun.rotation.z = Math.PI * 0.5;
  trun.position.set(0, 0.66 * s, -0.15 * s);
  g.add(trun);

  if (withCarriage) {
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.56 * s, 1.75 * s), mats.woodDarkMat);
      cheek.position.set(side * 0.30 * s, 0.42 * s, -0.26 * s);
      g.add(cheek);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.34 * s, 0.92 * s), mats.woodDarkMat);
      step.position.set(side * 0.30 * s, 0.58 * s, -0.68 * s);
      g.add(step);
      for (const wz of [-0.88, 0.36]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 0.12 * s, 10), mats.woodHullMat);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(side * 0.42 * s, 0.22 * s, wz * s);
        g.add(wheel);
      }
    }
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.18 * s, 1.65 * s), mats.woodDarkMat);
    bed.position.set(0, 0.22 * s, -0.25 * s);
    g.add(bed);
  }
  return g;
}

/**
 * Instanced barnacles, plate shelf corals, and sponge nodules encrusted across hull points.
 * entries: Array<{ pos: Vector3, normal: Vector3, scale: number, kind?: 'barnacle'|'shelf'|'coral' }>
 */
export function buildEncrustations(entries, mats, rng) {
  const g = new THREE.Group();
  const barnacles = [];
  const shelves = [];
  const corals = [[], [], []];

  for (const e of entries) {
    const r = rng();
    const kind = e.kind || (r < 0.62 ? 'barnacle' : r < 0.80 ? 'shelf' : 'coral');
    if (kind === 'barnacle') barnacles.push(e);
    else if (kind === 'shelf') shelves.push(e);
    else corals[Math.floor(rng() * 3)].push(e);
  }

  const up = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();

  if (barnacles.length) {
    const geo = new THREE.ConeGeometry(0.32, 0.28, 7, 1);
    geo.translate(0, 0.08, 0);
    const mesh = new THREE.InstancedMesh(geo, mats.barnacleMat, barnacles.length);
    barnacles.forEach((e, i) => {
      const nrm = e.normal.clone().normalize();
      dummy.position.copy(e.pos).addScaledVector(nrm, -0.06);
      dummy.quaternion.setFromUnitVectors(up, nrm);
      dummy.rotateY(rng() * Math.PI * 2);
      const sx = e.scale * (0.48 + rng() * 0.48);
      const sy = e.scale * (0.42 + rng() * 0.48);
      dummy.scale.set(sx, sy, sx);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  if (shelves.length) {
    const geo = new THREE.CylinderGeometry(0.42, 0.22, 0.14, 9, 1);
    geo.scale(1.15, 1, 0.78);
    const mesh = new THREE.InstancedMesh(geo, mats.coralTealMat, shelves.length);
    shelves.forEach((e, i) => {
      const nrm = e.normal.clone().normalize();
      dummy.position.copy(e.pos).addScaledVector(nrm, -0.10);
      const tilted = nrm.clone().add(new THREE.Vector3(0, 0.35, 0)).normalize();
      dummy.quaternion.setFromUnitVectors(up, tilted);
      dummy.rotateY(rng() * Math.PI * 2);
      dummy.scale.setScalar(e.scale * (0.42 + rng() * 0.42));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  const cMats = [mats.coralPinkMat, mats.coralOrangeMat, mats.coralTealMat];
  for (let cIdx = 0; cIdx < 3; cIdx++) {
    const arr = corals[cIdx];
    if (!arr.length) continue;
    const geo = new THREE.DodecahedronGeometry(0.28, 0);
    geo.scale(0.82, 1.32, 0.82);
    const mesh = new THREE.InstancedMesh(geo, cMats[cIdx], arr.length);
    arr.forEach((e, i) => {
      const nrm = e.normal.clone().normalize();
      dummy.position.copy(e.pos).addScaledVector(nrm, -0.05);
      dummy.quaternion.setFromUnitVectors(up, nrm);
      dummy.rotateX((rng() - 0.5) * 0.35);
      dummy.scale.setScalar(e.scale * (0.40 + rng() * 0.45));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  return g;
}

/**
 * Single batched BufferGeometry of undulating hanging algae/moss ribbons animated on GPU via uTime.
 * entries: Array<{ pos: Vector3, length: number, width: number, phase: number, dirY?: number }>
 */
export function buildAlgaeRibbons(entries, algaeMat, rng) {
  const segs = 6;
  const positions = [];
  const uvs = [];
  const flex = [];
  const phases = [];
  const indices = [];
  let vertBase = 0;

  for (const e of entries) {
    const len = e.length;
    const halfW = e.width * 0.5;
    const yaw = rng() * Math.PI * 2;
    const cx = Math.cos(yaw);
    const sz = Math.sin(yaw);
    const dirY = e.dirY !== undefined ? e.dirY : -1;

    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const w = halfW * (1 - f * 0.25);
      const y = e.pos.y + dirY * f * len;
      const driftX = e.pos.x + Math.sin(f * 3.1 + e.phase) * 0.14 * len;
      const driftZ = e.pos.z + Math.cos(f * 2.5 + e.phase) * 0.12 * len;

      positions.push(driftX - cx * w, y, driftZ - sz * w);
      positions.push(driftX + cx * w, y, driftZ + sz * w);
      uvs.push(0, f);
      uvs.push(1, f);
      flex.push(f, f);
      phases.push(e.phase, e.phase);
    }
    for (let i = 0; i < segs; i++) {
      const a = vertBase + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    vertBase += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aFlex', new THREE.Float32BufferAttribute(flex, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, algaeMat);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * GPU-animated drifting underwater silt & marine-snow puffs swirling around wrecks.
 */
export function buildDriftingSilt(emitters, siltTex, count, rng) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const em = emitters[i % emitters.length];
    const r = Math.pow(rng(), 0.55) * em.radius;
    const th = rng() * Math.PI * 2;
    const ph = Math.acos(2 * rng() - 1);
    positions[i * 3] = em.pos.x + r * Math.sin(ph) * Math.cos(th);
    positions[i * 3 + 1] = em.pos.y + r * Math.cos(ph) * 0.58;
    positions[i * 3 + 2] = em.pos.z + r * Math.sin(ph) * Math.sin(th);
    seeds[i * 3] = rng() * Math.PI * 2;
    seeds[i * 3 + 1] = 0.25 + rng() * 0.9;
    seeds[i * 3 + 2] = rng();
    sizes[i] = em.size * (0.45 + rng() * 1.15);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const uniforms = {
    uTime: { value: 0 },
    uMap: { value: siltTex },
    uColor: { value: new THREE.Color(0x9bd2d4) }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      uniform float uTime;
      attribute vec3 aSeed;
      attribute float aSize;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float t = uTime * aSeed.y * 0.42 + aSeed.x;
        p.x += sin(t) * 2.2 + cos(t * 0.53 + aSeed.x) * 1.1;
        p.y += sin(t * 0.67 + aSeed.z * 6.2831) * 1.15 + mod(uTime * 0.28 + aSeed.z * 10.0, 6.0) - 3.0;
        p.z += cos(t * 0.85) * 2.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(aSize * (520.0 / max(1.0, -mv.z)), 2.0, 72.0);
        vAlpha = 0.14 + 0.16 * sin(t * 1.3 + aSeed.x);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor * tex.rgb, a);
      }
    `
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, uniforms };
}

/**
 * Stratified organic reef-rock outcrop pedestal extending deeply downward to ground hulls cleanly on canyon floor.
 */
export function buildRockFooting(rx, ry, rz, mat, rng) {
  const geo = new THREE.CylinderGeometry(0.56, 1.18, 2.2, 16, 6);
  geo.translate(0, -0.58, 0);
  const pos = geo.attributes.position;
  const p = new THREE.Vector3();
  const s1 = rng() * 10, s2 = rng() * 10, s3 = rng() * 10;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const rNorm = Math.sqrt(p.x * p.x + p.z * p.z);
    const n1 = Math.sin(p.x * 2.8 + s1) * Math.cos(p.z * 2.5 + s2) * 0.22;
    const strata = Math.sin(p.y * 4.2 + s3) * 0.09;
    const crestRound = p.y > 0.35 ? 1.0 - (p.y - 0.35) * 0.28 * rNorm : 1.0;
    p.x *= rx * (1 + n1 + strata) * crestRound;
    p.y *= ry * (1 + Math.sin(p.x * 1.9 + s2) * 0.14);
    p.z *= rz * (1 + n1 - strata) * crestRound;
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/**
 * Creates a sculpted tattered rectangular sail BufferGeometry pinned along top edge (y = 0)
 * hanging downward (y = -drop) with bellied billow and custom aBillowPin attribute.
 */
export function buildSailGeometry(width, drop, belly = 2.6, taperBottom = 0.06, segX = 20, segY = 14) {
  const geo = new THREE.PlaneGeometry(width, drop, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const pin = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // v = 0 at top edge (y = +drop/2), v = 1 at bottom edge (y = -drop/2)
    const v = 1 - uv.getY(i);
    const u = uv.getX(i);
    // Flip UV Y so canvas v=0 aligns with top pinned edge
    uv.setY(i, 1 - v);

    const wScale = 1 + (v * taperBottom);
    const nx = x * wScale;
    const ny = y - drop * 0.5;
    // Full billowing curve strongest across middle & lower sail, pinned along top & corners
    const vertProfile = Math.sin(v * Math.PI * 0.92);
    const horzProfile = Math.sin(u * Math.PI);
    const nz = belly * vertProfile * (0.45 + 0.55 * horzProfile) + Math.sin(u * Math.PI * 3) * 0.28 * v;
    pos.setXYZ(i, nx, ny, nz);

    pin[i] = Math.pow(v, 0.85) * (0.35 + 0.65 * Math.sin(u * Math.PI * 0.85 + 0.2));
  }
  geo.setAttribute('aBillowPin', new THREE.BufferAttribute(pin, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Computes minimum distance from a world-space point to the frozen track curve (sampled densely around Zone 1).
 */
export function minDistToTrack(worldPt, track, samples = 240, sMin = 0.0, sMax = 0.24) {
  let bestSq = Infinity;
  for (let i = 0; i <= samples; i++) {
    const s = sMin + (sMax - sMin) * (i / samples);
    const p = track.TRACK_CURVE.getPointAt(s);
    const d2 = p.distanceToSquared(worldPt);
    if (d2 < bestSq) bestSq = d2;
  }
  return Math.sqrt(bestSq);
}
