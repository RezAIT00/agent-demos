import * as THREE from 'three';

// Parametric lofted closed organic shell from station descriptors.
// Each station: { z, yOff, rx, ry, ridgeTop, flatBottom, cheekFlare }
function buildLoftedSkullGeometry(stations, radialSegs = 28) {
  const numS = stations.length;
  const cols = radialSegs + 1;
  const positions = new Float32Array(numS * cols * 3);
  const uvs = new Float32Array(numS * cols * 2);
  const indices = [];

  for (let i = 0; i < numS; i++) {
    const st = stations[i];
    const u = i / (numS - 1);
    for (let j = 0; j < cols; j++) {
      const v = j / radialSegs;
      const a = v * Math.PI * 2; // 0 = top (+Y), PI/2 = right (+X), PI = bottom (-Y), 3PI/2 = left (-X)
      const sa = Math.sin(a);
      const ca = Math.cos(a);

      let x = sa * st.rx;
      let y = ca * st.ry;

      // Sculpted dorsal sagittal crest ridge
      if (ca > 0.35 && st.ridgeTop) {
        y += Math.pow((ca - 0.35) / 0.65, 2.2) * st.ridgeTop;
      }
      // Sharp armored brow flares near lateral-upper corners
      if (st.browFlare && ca > 0.1 && ca < 0.78) {
        const brow = Math.exp(-Math.pow((ca - 0.48) / 0.22, 2));
        x += Math.sign(sa) * brow * st.browFlare;
        y += brow * st.browFlare * 0.45;
      }
      // Flared jugal cheek armor plates
      if (st.cheekFlare && ca > -0.45 && ca < 0.2) {
        const cheek = Math.exp(-Math.pow((ca + 0.12) / 0.25, 2));
        x += Math.sign(sa) * cheek * st.cheekFlare;
      }
      // Flatten underside of upper jaw palate / flatten top of lower jaw floor
      if (ca < 0 && st.flatBottom !== undefined) {
        y *= st.flatBottom;
      }
      if (ca > 0 && st.flatTop !== undefined) {
        y *= st.flatTop;
      }
      // Hooked predatory rostrum curve down/up
      const z = st.z;
      y += st.yOff || 0;

      const idx = i * cols + j;
      positions[idx * 3 + 0] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2 + 0] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let i = 0; i < numS - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Build a tapered curved ribbed horn / spine along a CatmullRomCurve3
function buildCurvedHornGeometry(points, rBase, rTip, tubSegs = 22, radSegs = 12, ribAmp = 0.08) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubSegs, false);
  const cols = radSegs + 1;
  const positions = new Float32Array((tubSegs + 1) * cols * 3);
  const uvs = new Float32Array((tubSegs + 1) * cols * 2);
  const indices = [];

  for (let i = 0; i <= tubSegs; i++) {
    const u = i / tubSegs;
    const p = curve.getPointAt(u);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    // Dramatic ribbed dragon horn taper
    const rib = 1.0 + Math.sin(u * 38.0) * ribAmp * (1.0 - u * 0.7);
    const r = Math.max(0.02, THREE.MathUtils.lerp(rBase, rTip, Math.pow(u, 0.78)) * rib);

    for (let j = 0; j < cols; j++) {
      const v = j / radSegs;
      const ang = v * Math.PI * 2;
      const cx = Math.cos(ang) * r;
      const cy = Math.sin(ang) * r * (1.0 - 0.18 * u); // slightly oval blade cross-section
      const idx = i * cols + j;
      positions[idx * 3 + 0] = p.x + n.x * cx + b.x * cy;
      positions[idx * 3 + 1] = p.y + n.y * cx + b.y * cy;
      positions[idx * 3 + 2] = p.z + n.z * cx + b.z * cy;
      uvs[idx * 2 + 0] = v;
      uvs[idx * 2 + 1] = u;
    }
  }

  for (let i = 0; i < tubSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Build a translucent webbed fin spanning between two 3D curves (e.g., crown horn webs, oarfish plume crest!)
function buildWebGeometry(curveA, curveB, uSegs = 20, vSegs = 8) {
  const positions = new Float32Array((uSegs + 1) * (vSegs + 1) * 3);
  const uvs = new Float32Array((uSegs + 1) * (vSegs + 1) * 2);
  const indices = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    const pA = curveA.getPointAt(u);
    const pB = curveB.getPointAt(u);
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const idx = i * (vSegs + 1) + j;
      positions[idx * 3 + 0] = THREE.MathUtils.lerp(pA.x, pB.x, v);
      positions[idx * 3 + 1] = THREE.MathUtils.lerp(pA.y, pB.y, v);
      positions[idx * 3 + 2] = THREE.MathUtils.lerp(pA.z, pB.z, v);
      uvs[idx * 2 + 0] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const b = (i + 1) * (vSegs + 1) + j;
      const c = (i + 1) * (vSegs + 1) + (j + 1);
      const d = i * (vSegs + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Build a curved viperfish/dragon fang
function buildFangGeometry(length, baseRadius) {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, length * 0.45, -length * 0.08),
    new THREE.Vector3(0, length * 0.85, -length * 0.28),
    new THREE.Vector3(0, length, -length * 0.46)
  ];
  return buildCurvedHornGeometry(pts, baseRadius, 0.015, 10, 8, 0.0);
}

// Build the colossal sculpted armored Leviathan head (~24 m snout length + 17 m swept crown horns + plumes + barbels)
export function createLeviathanHead({
  skinMat,
  plateMat,
  eyeMat,
  crownWebMat,
  gillGlowMat,
  innerMawMat,
  fangMat,
  photophoreMat,
  goldHaloTex,
  cyanHaloTex
}) {
  const head = new THREE.Group();
  head.name = 'leviathan_head';

  // 1. UPPER CRANIUM & ARMORED DRAGON SNOUT (extends back to z = -5.2 to seamlessly overlap neck!)
  const upperStations = [
    { z: -5.4, yOff: 0.25, rx: 3.95, ry: 4.15, ridgeTop: 1.05, flatBottom: 0.72, cheekFlare: 0.85 },
    { z: -1.8, yOff: 0.42, rx: 4.60, ry: 4.35, ridgeTop: 1.35, flatBottom: 0.56, cheekFlare: 1.45, browFlare: 0.6 },
    { z:  2.2, yOff: 0.65, rx: 4.85, ry: 4.15, ridgeTop: 1.55, flatBottom: 0.42, cheekFlare: 1.65, browFlare: 1.05 },
    { z:  6.4, yOff: 0.85, rx: 4.65, ry: 3.85, ridgeTop: 1.50, flatBottom: 0.26, cheekFlare: 1.25, browFlare: 1.35 },
    { z: 10.6, yOff: 0.82, rx: 4.18, ry: 3.35, ridgeTop: 1.25, flatBottom: 0.16, browFlare: 1.65 }, // massive brow over eyes!
    { z: 13.8, yOff: 0.55, rx: 3.45, ry: 2.65, ridgeTop: 0.95, flatBottom: 0.14, browFlare: 0.95 },
    { z: 17.6, yOff: 0.18, rx: 2.52, ry: 1.98, ridgeTop: 0.72, flatBottom: 0.12 },
    { z: 21.2, yOff: -0.25, rx: 1.55, ry: 1.28, ridgeTop: 0.52, flatBottom: 0.14 },
    { z: 23.6, yOff: -0.78, rx: 0.72, ry: 0.72, ridgeTop: 0.22, flatBottom: 0.25 },
    { z: 24.4, yOff: -1.18, rx: 0.14, ry: 0.16, ridgeTop: 0.0, flatBottom: 0.5 } // hooked predatory rostrum tip!
  ];
  const craniumMesh = new THREE.Mesh(buildLoftedSkullGeometry(upperStations, 30), skinMat);
  craniumMesh.name = 'leviathan_cranium';
  head.add(craniumMesh);

  // Dorsal armored cranial shield helmet plates layering over the cranium
  const helmetGeo = buildLoftedSkullGeometry([
    { z: -4.2, yOff: 1.15, rx: 3.85, ry: 3.45, ridgeTop: 1.45, flatBottom: 0.02, cheekFlare: 0.7 },
    { z:  0.8, yOff: 1.38, rx: 4.45, ry: 3.45, ridgeTop: 1.85, flatBottom: 0.02, browFlare: 0.8 },
    { z:  5.8, yOff: 1.55, rx: 4.15, ry: 3.05, ridgeTop: 1.75, flatBottom: 0.02, browFlare: 1.2 },
    { z: 10.8, yOff: 1.42, rx: 3.45, ry: 2.55, ridgeTop: 1.45, flatBottom: 0.02, browFlare: 1.5 },
    { z: 15.6, yOff: 0.92, rx: 2.38, ry: 1.72, ridgeTop: 0.98, flatBottom: 0.02 },
    { z: 20.6, yOff: 0.25, rx: 1.18, ry: 0.92, ridgeTop: 0.55, flatBottom: 0.02 },
    { z: 23.2, yOff: -0.35, rx: 0.35, ry: 0.35, ridgeTop: 0.15, flatBottom: 0.02 }
  ], 22);
  const helmetMesh = new THREE.Mesh(helmetGeo, plateMat);
  helmetMesh.position.y = 0.35;
  head.add(helmetMesh);

  // 2. MASSIVE SUNKEN GLOWING GOLDEN-CYAN EYES (~3.0 m dia, deeply recessed under armored obsidian brow!)
  const eyeGeo = new THREE.SphereGeometry(1.52, 28, 24);
  const eyeGlowSpriteLeft = new THREE.Sprite(new THREE.SpriteMaterial({
    map: goldHaloTex,
    color: 0xffaa28,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  }));
  const eyeGlowSpriteRight = new THREE.Sprite(new THREE.SpriteMaterial({
    map: goldHaloTex,
    color: 0xffaa28,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  }));

  const eyeAnchors = { left: new THREE.Object3D(), right: new THREE.Object3D() };

  for (const side of [1, -1]) {
    const eyeGroup = new THREE.Group();
    // Recessed cleanly inside the lateral cranium brow socket
    eyeGroup.position.set(side * 2.92, 1.46, 11.45);
    eyeGroup.rotation.y = side * 1.08;
    eyeGroup.rotation.x = 0.04;

    const eyeball = new THREE.Mesh(eyeGeo, eyeMat);
    eyeGroup.add(eyeball);

    // Sculpted heavy obsidian upper brow cowl & lower armored cheek cradle hugging the eyeball seamlessly
    const upperBrowGeo = buildCurvedHornGeometry([
      new THREE.Vector3(-1.85, -0.15, 0.35),
      new THREE.Vector3(-0.95, 1.28, 0.88),
      new THREE.Vector3(0.15, 1.56, 0.96),
      new THREE.Vector3(1.25, 1.18, 0.72),
      new THREE.Vector3(1.88, 0.02, 0.18)
    ], 0.42, 0.24, 14, 8, 0.04);
    eyeGroup.add(new THREE.Mesh(upperBrowGeo, plateMat));

    const lowerLidGeo = buildCurvedHornGeometry([
      new THREE.Vector3(-1.72, -0.22, 0.28),
      new THREE.Vector3(-0.65, -1.28, 0.68),
      new THREE.Vector3(0.55, -1.24, 0.62),
      new THREE.Vector3(1.75, -0.12, 0.16)
    ], 0.30, 0.22, 12, 7, 0.02);
    eyeGroup.add(new THREE.Mesh(lowerLidGeo, plateMat));

    // Subtle soft golden-amber atmospheric aura right over iris (never blows out slit pupil!)
    const halo = side > 0 ? eyeGlowSpriteLeft : eyeGlowSpriteRight;
    halo.position.set(0, 0, 1.55);
    halo.scale.set(5.4, 5.4, 1);
    eyeGroup.add(halo);

    const innerHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cyanHaloTex,
      color: 0x0ef2ff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    }));
    innerHalo.position.set(0, 0, 1.62);
    innerHalo.scale.set(3.2, 3.2, 1);
    eyeGroup.add(innerHalo);

    const anchor = side > 0 ? eyeAnchors.left : eyeAnchors.right;
    anchor.position.set(0, 0, 1.65);
    eyeGroup.add(anchor);

    head.add(eyeGroup);
  }

  // 3. ARTICULATED LOWER MANDIBLE (hinged jaw pivoting open during close flyover roar!)
  const jawPivot = new THREE.Group();
  jawPivot.name = 'leviathan_jaw_pivot';
  jawPivot.position.set(0, -1.05, 5.4);
  head.add(jawPivot);

  const lowerStations = [
    { z: -2.6, yOff: -0.2, rx: 3.85, ry: 1.95, flatTop: 0.18 },
    { z:  1.4, yOff: -0.35, rx: 4.15, ry: 1.85, flatTop: 0.14, cheekFlare: 0.85 },
    { z:  5.8, yOff: -0.45, rx: 3.65, ry: 1.55, flatTop: 0.12, cheekFlare: 0.55 },
    { z: 10.6, yOff: -0.38, rx: 2.75, ry: 1.32, flatTop: 0.12 },
    { z: 14.8, yOff: -0.05, rx: 1.62, ry: 1.05, flatTop: 0.14 },
    { z: 17.0, yOff:  0.48, rx: 0.58, ry: 0.65, flatTop: 0.25 },
    { z: 17.6, yOff:  0.78, rx: 0.14, ry: 0.18, flatTop: 0.5 } // upturned dragon chin hook!
  ];
  const jawMesh = new THREE.Mesh(buildLoftedSkullGeometry(lowerStations, 24), skinMat);
  jawPivot.add(jawMesh);

  // Armored chin keel blade under mandible
  const chinSpike = new THREE.Mesh(buildCurvedHornGeometry([
    new THREE.Vector3(0, -0.75, 16.0),
    new THREE.Vector3(0, -1.85, 13.8),
    new THREE.Vector3(0, -2.55, 10.8)
  ], 0.58, 0.08, 12, 8, 0.08), plateMat);
  jawPivot.add(chinSpike);

  // Bioluminescent inner throat/pharynx glow dome + undulating abyssal tongue
  const throatGeo = new THREE.CylinderGeometry(2.85, 1.35, 12.5, 18, 8, true);
  throatGeo.rotateX(Math.PI / 2);
  const throatMesh = new THREE.Mesh(throatGeo, innerMawMat);
  throatMesh.position.set(0, -0.2, 5.2);
  head.add(throatMesh);

  const tongueCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, 0.5),
    new THREE.Vector3(0, 0.28, 6.2),
    new THREE.Vector3(0, 0.12, 11.4),
    new THREE.Vector3(0, 0.35, 14.2)
  ]);
  const tongueMesh = new THREE.Mesh(new THREE.TubeGeometry(tongueCurve, 18, 0.65, 10, false), innerMawMat);
  tongueMesh.scale.set(1.35, 0.38, 1.0);
  jawPivot.add(tongueMesh);

  // 4. INTERLOCKING CURVED TRANSLUCENT VIPERFISH/DRAGON FANGS (32 fangs!)
  const fangSpecsUpper = [
    // [z, x, length, radius]
    [22.4, 0.72, 2.75, 0.22],
    [20.6, 1.30, 2.35, 0.20],
    [18.8, 1.85, 1.95, 0.17],
    [16.8, 2.40, 2.25, 0.19],
    [14.8, 2.90, 1.75, 0.15],
    [12.8, 3.30, 1.45, 0.13],
    [10.8, 3.60, 1.25, 0.12],
    [8.8,  3.82, 1.05, 0.11]
  ];
  for (const [z, x, len, rad] of fangSpecsUpper) {
    for (const side of [1, -1]) {
      const f = new THREE.Mesh(buildFangGeometry(len, rad), fangMat);
      f.position.set(side * x, z > 18 ? -0.45 : -0.15, z);
      f.rotation.x = Math.PI + 0.18; // point downward and slightly curved back!
      f.rotation.z = side * -0.14;
      head.add(f);
    }
  }
  const fangSpecsLower = [
    [16.4, 0.62, 2.45, 0.20],
    [14.6, 1.25, 2.05, 0.18],
    [12.6, 1.92, 1.72, 0.15],
    [10.6, 2.48, 1.55, 0.14],
    [8.6,  2.95, 1.35, 0.12],
    [6.6,  3.35, 1.15, 0.11],
    [4.6,  3.58, 0.95, 0.10],
    [2.6,  3.70, 0.85, 0.09]
  ];
  for (const [z, x, len, rad] of fangSpecsLower) {
    for (const side of [1, -1]) {
      const f = new THREE.Mesh(buildFangGeometry(len, rad), fangMat);
      f.position.set(side * x, z > 14 ? 0.25 : -0.05, z);
      f.rotation.x = -0.15; // point upward & curved back!
      f.rotation.z = side * 0.16;
      jawPivot.add(f);
    }
  }

  // Elastic dark-violet inner jaw corner membranes tucked cleanly inside jawline hinge!
  for (const side of [1, -1]) {
    const cTop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 3.15, 0.15, 4.8),
      new THREE.Vector3(side * 2.85, -0.05, 8.6),
      new THREE.Vector3(side * 2.45, -0.15, 11.4)
    ]);
    const cBot = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 3.05, -1.45, 4.8),
      new THREE.Vector3(side * 2.72, -1.62, 8.6),
      new THREE.Vector3(side * 2.32, -1.42, 11.4)
    ]);
    const jawWeb = new THREE.Mesh(buildWebGeometry(cTop, cBot, 8, 3), innerMawMat);
    head.add(jawWeb);
  }

  // 5. SIX MASSIVE SWEPT ABYSSAL CROWN HORNS + WEBBED TRANSLUCENT MEMBRANES
  for (const side of [1, -1]) {
    // Primary colossal dragon crown horns (~18 m long sweeping up, out & backward!)
    const mainPts = [
      new THREE.Vector3(side * 2.35, 3.65, 9.4),
      new THREE.Vector3(side * 4.35, 6.95, 3.6),
      new THREE.Vector3(side * 6.55, 9.85, -3.2),
      new THREE.Vector3(side * 8.25, 11.45, -10.4)
    ];
    head.add(new THREE.Mesh(buildCurvedHornGeometry(mainPts, 1.05, 0.11, 24, 12, 0.10), plateMat));

    // Secondary swept temple horns (~12 m)
    const secPts = [
      new THREE.Vector3(side * 3.95, 2.35, 6.8),
      new THREE.Vector3(side * 6.55, 4.25, 1.4),
      new THREE.Vector3(side * 9.05, 5.45, -4.6),
      new THREE.Vector3(side * 10.65, 5.65, -9.2)
    ];
    head.add(new THREE.Mesh(buildCurvedHornGeometry(secPts, 0.72, 0.08, 18, 10, 0.09), plateMat));

    // Webbed translucent bioluminescent membrane stretching between main & temple horn!
    const mainC = new THREE.CatmullRomCurve3(mainPts);
    const secC = new THREE.CatmullRomCurve3(secPts);
    head.add(new THREE.Mesh(buildWebGeometry(mainC, secC, 18, 8), crownWebMat));

    // Lower jugal cheek armor horns sweeping straight back off jawline
    const cheekPts = [
      new THREE.Vector3(side * 4.65, -0.55, 4.2),
      new THREE.Vector3(side * 6.85, -0.95, -0.6),
      new THREE.Vector3(side * 8.25, -1.65, -6.2)
    ];
    head.add(new THREE.Mesh(buildCurvedHornGeometry(cheekPts, 0.56, 0.07, 14, 9, 0.08), plateMat));

    // Swept supra-orbital brow spikes protecting each giant golden-cyan eye
    const browPts = [
      new THREE.Vector3(side * 3.15, 3.35, 13.8),
      new THREE.Vector3(side * 4.35, 4.15, 10.6),
      new THREE.Vector3(side * 5.25, 4.45, 7.6)
    ];
    head.add(new THREE.Mesh(buildCurvedHornGeometry(browPts, 0.42, 0.06, 12, 8, 0.06), plateMat));
  }

  // 6. ICONIC DEEP-SEA OARFISH-KRAKEN CROWN PLUME CREST (5 towering arched dorsal filaments + glowing web!)
  const plumeBase = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.2, 11.4),
    new THREE.Vector3(0, 4.9, 6.2),
    new THREE.Vector3(0, 4.7, 0.6),
    new THREE.Vector3(0, 4.4, -4.6)
  ]);
  const plumeOuter = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 12.2, 5.4),
    new THREE.Vector3(0, 15.6, -1.6),
    new THREE.Vector3(0, 13.8, -8.8),
    new THREE.Vector3(0, 9.6, -15.2)
  ]);
  const centerPlumeWeb = new THREE.Mesh(buildWebGeometry(plumeBase, plumeOuter, 22, 10), crownWebMat);
  head.add(centerPlumeWeb);

  for (let p = 0; p < 5; p++) {
    const f = p / 4;
    const zStart = THREE.MathUtils.lerp(11.4, -3.2, f);
    const yPeak = THREE.MathUtils.lerp(12.8, 9.8, f) + (p === 1 ? 2.6 : 0);
    const zEnd = THREE.MathUtils.lerp(5.2, -14.8, f);
    const rayPts = [
      new THREE.Vector3(0, 4.2, zStart),
      new THREE.Vector3(0, yPeak * 0.72, zStart - 3.6),
      new THREE.Vector3(0, yPeak, (zStart + zEnd) * 0.5 - 1.5),
      new THREE.Vector3(0, yPeak * 0.86, zEnd)
    ];
    head.add(new THREE.Mesh(buildCurvedHornGeometry(rayPts, 0.24, 0.045, 16, 7, 0.0), plateMat));

    // Glowing teardrop crest tip orb (iconic oarfish crimson-magenta/cyan crest!)
    const tipOrb = new THREE.Sprite(new THREE.SpriteMaterial({
      map: p % 2 === 0 ? cyanHaloTex : goldHaloTex,
      color: p % 2 === 0 ? 0xff3aa8 : 0x22f6ff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    }));
    tipOrb.position.copy(rayPts[3]);
    tipOrb.scale.set(3.2, 3.2, 1);
    head.add(tipOrb);
  }

  // 7. FRONTAL ANGLERFISH-DRAGON LURE LANTERN (curving dramatically over the snout!)
  const lurePts = [
    new THREE.Vector3(0, 3.9, 13.6),
    new THREE.Vector3(0, 7.6, 16.8),
    new THREE.Vector3(0, 8.1, 20.6),
    new THREE.Vector3(0, 5.4, 23.8)
  ];
  head.add(new THREE.Mesh(buildCurvedHornGeometry(lurePts, 0.28, 0.055, 16, 8, 0.04), plateMat));

  const lureLantern = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), photophoreMat);
  lureLantern.position.copy(lurePts[3]);
  lureLantern.scale.set(0.82, 1.38, 0.82);
  head.add(lureLantern);

  const lureCap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.72, 10), plateMat);
  lureCap.position.copy(lurePts[3]).add(new THREE.Vector3(0, 0.62, 0));
  head.add(lureCap);

  const lureHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: cyanHaloTex,
    color: 0x1eeaff,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.62,
    depthWrite: false
  }));
  lureHalo.position.copy(lurePts[3]);
  lureHalo.scale.set(5.4, 5.4, 1);
  head.add(lureHalo);

  // 8. FIVE PAIRS OF SCULPTED OPERCULAR GILL PLATES & GLOWING RESPIRATORY SLITS
  const gillSlitMeshes = [];
  for (let g = 0; g < 5; g++) {
    const zG = 2.6 - g * 1.95;
    const scaleG = 1.0 - g * 0.06;
    for (const side of [1, -1]) {
      const gillPts = [
        new THREE.Vector3(side * 4.05 * scaleG, 2.35, zG + 0.5),
        new THREE.Vector3(side * 5.25 * scaleG, 0.2, zG - 0.15),
        new THREE.Vector3(side * 4.45 * scaleG, -2.05, zG - 0.65)
      ];
      head.add(new THREE.Mesh(buildCurvedHornGeometry(gillPts, 0.34, 0.22, 12, 6, 0.0), plateMat));

      const slitPts = [
        new THREE.Vector3(side * 3.85 * scaleG, 2.15, zG + 0.15),
        new THREE.Vector3(side * 4.98 * scaleG, 0.2, zG - 0.5),
        new THREE.Vector3(side * 4.22 * scaleG, -1.85, zG - 0.95)
      ];
      const slit = new THREE.Mesh(buildCurvedHornGeometry(slitPts, 0.14, 0.10, 10, 6, 0.0), gillGlowMat);
      head.add(slit);
      gillSlitMeshes.push({ mesh: slit, idx: g });
    }
  }

  // 9. SIX KRAKEN-STYLE PHARYNGEAL FRILL TENDRILS (undulating off the lower cheek/gill arches)
  const frills = [];
  for (const side of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const basePos = new THREE.Vector3(side * (3.6 - k * 0.35), -2.2 - k * 0.25, 8.8 - k * 2.8);
      const len = 10.5 + k * 2.6;
      const segs = 14;
      const baseGeo = new THREE.CylinderGeometry(0.18, 0.03, len, 6, segs, false);
      baseGeo.rotateX(-Math.PI / 2);
      baseGeo.translate(0, 0, -len / 2);
      const mesh = new THREE.Mesh(baseGeo, crownWebMat);
      mesh.position.copy(basePos);
      const restPos = new Float32Array(baseGeo.attributes.position.array);
      head.add(mesh);
      frills.push({ mesh, restPos, side, k, len });
    }
  }

  // Small cranial photophore crown studs lining the snout & cheek armor!
  const studGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const studPoints = [
    [1.65, 1.85, 19.6], [2.45, 1.95, 16.4], [3.15, 2.15, 13.8],
    [4.45, 0.65, 9.2], [4.95, 0.35, 6.2], [5.15, 0.05, 3.2],
    [1.15, 3.25, 17.5], [1.65, 3.95, 13.8]
  ];
  for (const [x, y, z] of studPoints) {
    for (const side of [1, -1]) {
      const s = new THREE.Mesh(studGeo, photophoreMat);
      s.position.set(side * x, y, z);
      head.add(s);
    }
  }

  // Dynamic head update (jaw roar, eye corona pulse, lure sway, gill frill undulation)
  function updateHead(t, pose) {
    jawPivot.rotation.x = pose.jawOpen;

    // Subtle pulsing intensity on golden-cyan eye glow halos (never hides crisp vertical slit pupil!)
    const eyePulse = 0.28 + 0.10 * Math.sin(t * 2.6) + 0.18 * pose.roar;
    eyeGlowSpriteLeft.material.opacity = eyePulse * pose.presence;
    eyeGlowSpriteRight.material.opacity = eyePulse * pose.presence;
    const eyeScale = 4.8 + pose.roar * 1.6 + Math.sin(t * 2.1) * 0.35;
    eyeGlowSpriteLeft.scale.set(eyeScale, eyeScale, 1);
    eyeGlowSpriteRight.scale.set(eyeScale, eyeScale, 1);

    // Lure lantern breathing glow
    const lureS = 4.8 + 1.2 * Math.sin(t * 3.1);
    lureHalo.scale.set(lureS, lureS, 1);
    lureHalo.material.opacity = (0.52 + 0.18 * Math.sin(t * 3.1)) * pose.presence;

    // Undulate kraken frill tendrils deterministically
    for (const fr of frills) {
      const posAttr = fr.mesh.geometry.attributes.position;
      const arr = posAttr.array;
      const rest = fr.restPos;
      for (let i = 0; i < posAttr.count; i++) {
        const rx = rest[i * 3 + 0];
        const ry = rest[i * 3 + 1];
        const rz = rest[i * 3 + 2];
        const f = THREE.MathUtils.clamp(-rz / fr.len, 0, 1);
        const wave = Math.sin(t * 3.2 - f * 5.4 + fr.k * 1.3 + fr.side * 0.7);
        const waveY = Math.cos(t * 2.4 - f * 4.2 + fr.k * 1.9);
        arr[i * 3 + 0] = rx + (fr.side * f * 2.8) + wave * f * 1.65;
        arr[i * 3 + 1] = ry - f * 1.8 + waveY * f * 1.15;
        arr[i * 3 + 2] = rz;
      }
      posAttr.needsUpdate = true;
    }
  }

  return { head, jawPivot, eyeAnchors, updateHead };
}
