import * as THREE from 'three';
import {
  SPINE_STATIONS,
  computeLeviathanPose,
  bodyProfile
} from './spine.js';
import {
  createBodySkinMaterial,
  createRibbonFinMaterial,
  createPlateMaterial,
  createEyeMaterial,
  createPhotophoreMaterial,
  createGlowSpriteTexture,
  createInnerMawMaterial,
  createFangMaterial,
  createWakeMotesMaterial
} from './shaders.js';
import { createLeviathanHead } from './head.js';

const BODY_RADIAL_SEGS = 32;
const DORSAL_V_SEGS = 8;
const VENTRAL_V_SEGS = 5;

// Build a sculpted backward-raking serrated dorsal carapace crest blade geometry
function createDorsalBladeGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.1, 0);
  shape.quadraticCurveTo(-0.35, 1.4, -1.65, 2.75); // serrated razor curve swept backward
  shape.quadraticCurveTo(-0.55, 2.2, 0.35, 1.05);
  shape.lineTo(1.05, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2
  });
  geo.translate(0, 0, -0.21);
  // Rotate so blade sweeps back along -Z and rises along +Y
  geo.rotateY(Math.PI / 2);

  // Normalize UV.y from 0 (root) to 1 (razor tip) for luminous cyan-magenta blade edge shader
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2 + 0] = (pos.getZ(i) + 1.8) / 3.2;
    uv[i * 2 + 1] = THREE.MathUtils.clamp(pos.getY(i) / 2.75, 0, 1);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// Build a lateral armored rib spur / scute geometry
function createLateralSpurGeometry() {
  const geo = new THREE.ConeGeometry(0.42, 2.4, 6, 4);
  geo.translate(0, 1.2, 0);
  geo.rotateZ(-Math.PI / 2); // extend outward along +X
  geo.rotateY(-0.55);        // sweep backward along -Z
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2 + 0] = 0.5;
    uv[i * 2 + 1] = THREE.MathUtils.clamp(pos.getX(i) / 2.2, 0, 1);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// Build a dynamic indexed ribbon grid (U along spine stations, V from root to outer scalloped fringe)
function createRibbonGridGeometry(uSegs, vSegs) {
  const count = (uSegs + 1) * (vSegs + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const indices = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const idx = i * (vSegs + 1) + j;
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
  return geo;
}

// Build a colossal sweeping manta/dragon pectoral wing-ribbon fin (seamless curved leading bone + glowing GLSL rays, ZERO detached sticks!)
function buildWingFinGroup({ side, span, chord, archBack, plateMat, finMat }) {
  const group = new THREE.Group();

  // Sweeping graceful manta-dragon curved leading-edge armored wing-bone (curves gently outward/upward away from tunnel!)
  const leadPts = [
    new THREE.Vector3(-side * 0.75, 0.1, 0.8),
    new THREE.Vector3(side * span * 0.30, 0.75, -archBack * 0.24),
    new THREE.Vector3(side * span * 0.66, 1.85, -archBack * 0.58),
    new THREE.Vector3(side * span, 2.85, -archBack)
  ];
  const leadCurve = new THREE.CatmullRomCurve3(leadPts);
  const trailPts = [
    new THREE.Vector3(-side * 0.75, -0.15, -chord),
    new THREE.Vector3(side * span * 0.28, -0.25, -chord * 1.12 - archBack * 0.26),
    new THREE.Vector3(side * span * 0.64, 0.65, -chord * 0.52 - archBack * 0.62),
    new THREE.Vector3(side * span * 0.98, 2.55, -archBack * 1.08)
  ];
  const trailCurve = new THREE.CatmullRomCurve3(trailPts);

  // Tapered dark-obsidian armored leading bone hugging v=0 root seam (zero ripple mismatch!)
  const boneSegs = 24;
  const boneRadSegs = 9;
  const bCols = boneRadSegs + 1;
  const bPos = new Float32Array((boneSegs + 1) * bCols * 3);
  const bUv = new Float32Array((boneSegs + 1) * bCols * 2);
  const bIdx = [];
  const frames = leadCurve.computeFrenetFrames(boneSegs, false);
  for (let i = 0; i <= boneSegs; i++) {
    const u = i / boneSegs;
    const cp = leadCurve.getPointAt(u);
    const r = THREE.MathUtils.lerp(0.46, 0.04, Math.pow(u, 0.72));
    for (let j = 0; j < bCols; j++) {
      const a = (j / boneRadSegs) * Math.PI * 2;
      const cx = Math.cos(a) * r;
      const cy = Math.sin(a) * r * 0.62;
      const k = i * bCols + j;
      bPos[k * 3 + 0] = cp.x + frames.normals[i].x * cx + frames.binormals[i].x * cy;
      bPos[k * 3 + 1] = cp.y + frames.normals[i].y * cx + frames.binormals[i].y * cy;
      bPos[k * 3 + 2] = cp.z + frames.normals[i].z * cx + frames.binormals[i].z * cy;
      bUv[k * 2 + 0] = j / boneRadSegs;
      bUv[k * 2 + 1] = u;
    }
  }
  for (let i = 0; i < boneSegs; i++) {
    for (let j = 0; j < boneRadSegs; j++) {
      const a = i * bCols + j, b = (i + 1) * bCols + j, c = (i + 1) * bCols + (j + 1), d = i * bCols + (j + 1);
      bIdx.push(a, d, b, b, d, c);
    }
  }
  const boneGeo = new THREE.BufferGeometry();
  boneGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  boneGeo.setAttribute('uv', new THREE.BufferAttribute(bUv, 2));
  boneGeo.setIndex(bIdx);
  boneGeo.computeVertexNormals();
  group.add(new THREE.Mesh(boneGeo, plateMat));

  // Lush translucent scalloped webbed wing membrane (glowing curved internal rays painted directly by GLSL!)
  const uSegs = 28;
  const vSegs = 12;
  const positions = new Float32Array((uSegs + 1) * (vSegs + 1) * 3);
  const uvs = new Float32Array((uSegs + 1) * (vSegs + 1) * 2);
  const indices = [];
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    const pL = leadCurve.getPointAt(u);
    const pT = trailCurve.getPointAt(u);
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const idx = i * (vSegs + 1) + j;
      const camber = Math.sin(v * Math.PI) * (1.0 - u * 0.72) * 0.75;
      positions[idx * 3 + 0] = THREE.MathUtils.lerp(pL.x, pT.x, v);
      positions[idx * 3 + 1] = THREE.MathUtils.lerp(pL.y, pT.y, v) + camber;
      positions[idx * 3 + 2] = THREE.MathUtils.lerp(pL.z, pT.z, v);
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
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  wingGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  wingGeo.setIndex(indices);
  wingGeo.computeVertexNormals();
  group.add(new THREE.Mesh(wingGeo, finMat));

  return group;
}

// Build the colossal bifurcated caudal tail fluke fan (~26 m tall forked dragon-oarfish rudder!)
function buildCaudalFlukeGroup({ plateMat, finMat }) {
  const group = new THREE.Group();
  for (const sgn of [1, -1]) {
    const topLen = sgn > 0 ? 18.5 : 14.5;
    const ySpread = sgn * (sgn > 0 ? 12.2 : 8.8);
    const spinePts = [
      new THREE.Vector3(0, 0, 1.5),
      new THREE.Vector3(0, ySpread * 0.35, -topLen * 0.32),
      new THREE.Vector3(0, ySpread * 0.78, -topLen * 0.68),
      new THREE.Vector3(0, ySpread, -topLen)
    ];
    const outerC = new THREE.CatmullRomCurve3(spinePts);
    const innerC = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.5),
      new THREE.Vector3(0, ySpread * 0.15, -topLen * 0.25),
      new THREE.Vector3(0, ySpread * 0.32, -topLen * 0.45),
      new THREE.Vector3(0, ySpread * 0.48, -topLen * 0.62)
    ]);

    group.add(new THREE.Mesh(new THREE.TubeGeometry(outerC, 16, 0.22, 6, false), plateMat));

    const uS = 18, vS = 6;
    const pos = new Float32Array((uS + 1) * (vS + 1) * 3);
    const uv = new Float32Array((uS + 1) * (vS + 1) * 2);
    const idx = [];
    for (let i = 0; i <= uS; i++) {
      const u = i / uS;
      const pA = outerC.getPointAt(u);
      const pB = innerC.getPointAt(u);
      for (let j = 0; j <= vS; j++) {
        const v = j / vS;
        const k = i * (vS + 1) + j;
        pos[k * 3 + 0] = THREE.MathUtils.lerp(pA.x, pB.x, v);
        pos[k * 3 + 1] = THREE.MathUtils.lerp(pA.y, pB.y, v);
        pos[k * 3 + 2] = THREE.MathUtils.lerp(pA.z, pB.z, v);
        uv[k * 2 + 0] = u;
        uv[k * 2 + 1] = v;
      }
    }
    for (let i = 0; i < uS; i++) {
      for (let j = 0; j < vS; j++) {
        const a = i * (vS + 1) + j;
        const b = (i + 1) * (vS + 1) + j;
        const c = (i + 1) * (vS + 1) + (j + 1);
        const d = i * (vS + 1) + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, finMat));
  }
  return group;
}

// Build a dynamic world-space trailing lure tendril (barbel ribbon rooted at head cheek/chin trailing along water wake!)
function createTrailingBarbel(segs, radSegs, mat) {
  const cols = radSegs + 1;
  const positions = new Float32Array((segs + 1) * cols * 3);
  const uvs = new Float32Array((segs + 1) * cols * 2);
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    for (let j = 0; j < cols; j++) {
      const k = i * cols + j;
      uvs[k * 2 + 0] = i / segs;
      uvs[k * 2 + 1] = j / radSegs;
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, geo, segs, radSegs };
}

export async function createModule({ renderer, seed, track, shared }) {
  const root = new THREE.Group();
  root.name = 'abyssal_leviathan_module';

  const rng = track.mulberry32(seed || 121212);

  // --- Shared procedural CanvasTexture glow halos ---
  const goldHaloTex = createGlowSpriteTexture('#fffbe8', '#ffbb38', '#ff5e12');
  const cyanHaloTex = createGlowSpriteTexture('#f0ffff', '#1af6ff', '#0b25cc');
  const magentaHaloTex = createGlowSpriteTexture('#fff0fa', '#ff2ba4', '#4a0099');

  // --- Custom GLSL Shaders ---
  const skinMat = createBodySkinMaterial({ ribFreq: 56.0, scaleU: 185.0, scaleV: 22.0, bioStrength: 1.0 });
  const headSkinMat = createBodySkinMaterial({ ribFreq: 8.0, scaleU: 26.0, scaleV: 18.0, bioStrength: 0.72 });
  const plateMat = createPlateMaterial();
  const eyeMat = createEyeMaterial();
  const photophoreInstMat = createPhotophoreMaterial();
  const innerMawMat = createInnerMawMaterial();
  const fangMat = createFangMaterial();

  const lureOrbMat = new THREE.MeshStandardMaterial({
    color: 0x05283a,
    emissive: 0x00d9ff,
    emissiveIntensity: 0.92,
    roughness: 0.18,
    metalness: 0.15
  });
  const gillGlowMat = new THREE.MeshBasicMaterial({
    color: 0x00d9ff,
    fog: true
  });

  const dorsalFinMat = createRibbonFinMaterial({
    baseColor: new THREE.Color(0x020618),
    edgeColorA: new THREE.Color(0x00d9ff),
    edgeColorB: new THREE.Color(0xff1066),
    rayFreq: 56.0,
    waveSpeed: 3.4,
    opacity: 0.88,
    rippleAmp: 0.42,
    scallopDepth: 0.16
  });
  const pectoralFinMat = createRibbonFinMaterial({
    baseColor: new THREE.Color(0x02081c),
    edgeColorA: new THREE.Color(0x00d0ff),
    edgeColorB: new THREE.Color(0x9814ff),
    rayFreq: 16.0,
    waveSpeed: 2.8,
    opacity: 0.84,
    rippleAmp: 0.28,
    scallopDepth: 0.08
  });
  const ventralFinMat = createRibbonFinMaterial({
    baseColor: new THREE.Color(0x020615),
    edgeColorA: new THREE.Color(0x0c55ff),
    edgeColorB: new THREE.Color(0xff1470),
    rayFreq: 42.0,
    waveSpeed: 3.8,
    opacity: 0.82,
    rippleAmp: 0.28,
    scallopDepth: 0.14
  });
  const crownWebMat = createRibbonFinMaterial({
    baseColor: new THREE.Color(0x08031c),
    edgeColorA: new THREE.Color(0x00dcff),
    edgeColorB: new THREE.Color(0xff1268),
    rayFreq: 12.0,
    waveSpeed: 3.0,
    opacity: 0.82,
    rippleAmp: 0.18,
    scallopDepth: 0.10
  });
  const barbelMat = new THREE.MeshStandardMaterial({
    color: 0x030b1a,
    emissive: 0x0265aa,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    metalness: 0.2
  });
  const wakeMat = createWakeMotesMaterial();

  // --- 1. COLOSSAL ARMORED HEAD (~24 m snout + 18 m swept horns + oarfish plumes) ---
  const { head, eyeAnchors, updateHead } = createLeviathanHead({
    skinMat: headSkinMat,
    plateMat,
    eyeMat,
    crownWebMat,
    gillGlowMat,
    innerMawMat,
    fangMat,
    photophoreMat: lureOrbMat,
    goldHaloTex,
    cyanHaloTex
  });
  root.add(head);

  // --- 2. UNIFIED CONTINUOUSLY LOFTED RIBBED BODY (64 stations × 24 radial verts!) ---
  const cols = BODY_RADIAL_SEGS + 1;
  const bodyVertCount = SPINE_STATIONS * cols;
  const bodyPositions = new Float32Array(bodyVertCount * 3);
  const bodyUvs = new Float32Array(bodyVertCount * 2);
  const bodyIndices = [];

  for (let i = 0; i < SPINE_STATIONS; i++) {
    const u = i / (SPINE_STATIONS - 1);
    for (let j = 0; j < cols; j++) {
      const v = j / BODY_RADIAL_SEGS;
      const k = i * cols + j;
      bodyUvs[k * 2 + 0] = u;
      bodyUvs[k * 2 + 1] = v;
    }
  }
  for (let i = 0; i < SPINE_STATIONS - 1; i++) {
    for (let j = 0; j < BODY_RADIAL_SEGS; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      // Outward winding for right-handed (right=sin, up=cos, tangent=-du)
      bodyIndices.push(a, d, b);
      bodyIndices.push(b, d, c);
    }
  }
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.BufferAttribute(bodyPositions, 3));
  bodyGeo.setAttribute('uv', new THREE.BufferAttribute(bodyUvs, 2));
  bodyGeo.setIndex(bodyIndices);
  const bodyMesh = new THREE.Mesh(bodyGeo, skinMat);
  bodyMesh.name = 'leviathan_body';
  bodyMesh.frustumCulled = false;
  root.add(bodyMesh);

  // --- 3. CONTINUOUS GIANT DORSAL & VENTRAL OARFISH RIBBON FINS ---
  const dorsalGeo = createRibbonGridGeometry(SPINE_STATIONS - 1, DORSAL_V_SEGS);
  const dorsalMesh = new THREE.Mesh(dorsalGeo, dorsalFinMat);
  dorsalMesh.name = 'leviathan_dorsal_ribbon';
  dorsalMesh.frustumCulled = false;
  dorsalMesh.renderOrder = 3;
  root.add(dorsalMesh);

  const ventralGeo = createRibbonGridGeometry(SPINE_STATIONS - 1, VENTRAL_V_SEGS);
  const ventralMesh = new THREE.Mesh(ventralGeo, ventralFinMat);
  ventralMesh.name = 'leviathan_ventral_ribbon';
  ventralMesh.frustumCulled = false;
  ventralMesh.renderOrder = 3;
  root.add(ventralMesh);

  // --- 4. TWO PAIRS OF COLOSSAL SWEEPING PECTORAL / PELVIC WING-RIBBON FINS ---
  const pecLeft = buildWingFinGroup({ side: 1, span: 18.5, chord: 10.6, archBack: 25.0, plateMat, finMat: pectoralFinMat });
  const pecRight = buildWingFinGroup({ side: -1, span: 18.5, chord: 10.6, archBack: 25.0, plateMat, finMat: pectoralFinMat });
  pecLeft.renderOrder = 3; pecRight.renderOrder = 3;
  root.add(pecLeft, pecRight);

  const pelvLeft = buildWingFinGroup({ side: 1, span: 13.0, chord: 6.8, archBack: 13.5, plateMat, finMat: pectoralFinMat });
  const pelvRight = buildWingFinGroup({ side: -1, span: 13.0, chord: 6.8, archBack: 13.5, plateMat, finMat: pectoralFinMat });
  pelvLeft.renderOrder = 3; pelvRight.renderOrder = 3;
  root.add(pelvLeft, pelvRight);

  // --- 5. COLOSSAL BIFURCATED CAUDAL TAIL FLUKE ---
  const caudalFluke = buildCaudalFlukeGroup({ plateMat, finMat: dorsalFinMat });
  caudalFluke.renderOrder = 3;
  root.add(caudalFluke);

  // --- 6. SERRATED DORSAL CARAPACE CREST PLATES (58 Instanced blades!) ---
  const CREST_COUNT = 58;
  const crestGeo = createDorsalBladeGeometry();
  const crestMesh = new THREE.InstancedMesh(crestGeo, plateMat, CREST_COUNT);
  crestMesh.name = 'leviathan_dorsal_plates';
  crestMesh.frustumCulled = false;
  root.add(crestMesh);

  // --- 7. LATERAL ARMORED RIB SPURS / SCUTES (38 pairs = 76 instances!) ---
  const SPUR_PAIRS = 38;
  const spurGeo = createLateralSpurGeometry();
  const spurMesh = new THREE.InstancedMesh(spurGeo, plateMat, SPUR_PAIRS * 2);
  spurMesh.name = 'leviathan_lateral_spurs';
  spurMesh.frustumCulled = false;
  root.add(spurMesh);

  // --- 8. GLOWING LATERAL & VENTRAL PHOTOPHORE ORGAN ROWS (276 GPU-pulsed crisp jewel nodes!) ---
  const PHOTO_STATIONS = 46;
  const PHOTO_ROWS_ALL = 6;
  const PHOTO_TOTAL = PHOTO_STATIONS * PHOTO_ROWS_ALL;
  const photoGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const photoPhases = new Float32Array(PHOTO_TOTAL);
  const photoRows = new Float32Array(PHOTO_TOTAL);
  for (let i = 0; i < PHOTO_STATIONS; i++) {
    for (let r = 0; r < PHOTO_ROWS_ALL; r++) {
      const k = i * PHOTO_ROWS_ALL + r;
      photoPhases[k] = i / (PHOTO_STATIONS - 1);
      photoRows[k] = r / (PHOTO_ROWS_ALL - 1);
    }
  }
  photoGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(photoPhases, 1));
  photoGeo.setAttribute('aRow', new THREE.InstancedBufferAttribute(photoRows, 1));
  const photoMesh = new THREE.InstancedMesh(photoGeo, photophoreInstMat, PHOTO_TOTAL);
  photoMesh.name = 'leviathan_photophores';
  photoMesh.frustumCulled = false;
  root.add(photoMesh);

  // --- 9. TWO COLOSSAL 42 m TRAILING GLOWING CHIN LURE BARBELS / TENDRILS ---
  const BARBEL_SEGS = 34;
  const barbelL = createTrailingBarbel(BARBEL_SEGS, 6, barbelMat);
  const barbelR = createTrailingBarbel(BARBEL_SEGS, 6, barbelMat);
  root.add(barbelL.mesh, barbelR.mesh);

  const barbelTips = [];
  for (let side = 0; side < 2; side++) {
    const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), lureOrbMat);
    tipOrb.scale.set(0.85, 1.35, 0.85);
    const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.65, 8), plateMat);
    tipCap.position.set(0, 0.55, 0);
    tipOrb.add(tipCap);
    const tipHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: side === 0 ? cyanHaloTex : magentaHaloTex,
      color: side === 0 ? 0x1eeaff : 0xff2894,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    }));
    tipHalo.scale.set(4.8, 4.8, 1);
    tipOrb.add(tipHalo);
    root.add(tipOrb);
    barbelTips.push({ tipOrb, tipHalo, beads: [] });

    // Glowing intermediate lure beads along each 42 m tendril
    for (let b = 0; b < 5; b++) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.24 - b * 0.02, 10, 8), lureOrbMat);
      const bHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: b % 2 === 0 ? cyanHaloTex : magentaHaloTex,
        color: b % 2 === 0 ? 0x1ceaff : 0xff2292,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      }));
      bHalo.scale.set(1.9, 1.9, 1);
      bead.add(bHalo);
      root.add(bead);
      barbelTips[side].beads.push({ bead, f: (b + 1) / 6 });
    }
  }

  // --- 10. DETERMINISTIC BIOLUMINESCENT WAKE MOTES (480 glowing drifting particles off fins) ---
  const MOTE_COUNT = 480;
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  const moteSeeds = new Float32Array(MOTE_COUNT);
  const moteSizes = new Float32Array(MOTE_COUNT);
  const moteParams = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    const s = rng();
    moteSeeds[i] = s;
    moteSizes[i] = 0.65 + rng() * 1.45;
    moteParams.push({
      uBase: rng() * 0.96,
      radialOff: 1.5 + rng() * 11.5,
      angleOff: rng() * Math.PI * 2,
      driftAmp: 1.5 + rng() * 5.0,
      speed: 0.04 + rng() * 0.08,
      phase: rng() * Math.PI * 2
    });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeeds, 1));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSizes, 1));
  const motePoints = new THREE.Points(moteGeo, wakeMat);
  motePoints.name = 'leviathan_wake_motes';
  motePoints.frustumCulled = false;
  root.add(motePoints);

  // --- 11. SUBTLE LOCAL POINT LIGHT ACCENTS (casts ethereal cyan/gold reflections on glass tunnel ribs!) ---
  const headLight = new THREE.PointLight(0x5ae8ff, 0, 115, 1.5);
  const eyeLight = new THREE.PointLight(0xffbe55, 0, 68, 1.7);
  const midLight = new THREE.PointLight(0x9b36ff, 0, 110, 1.6);
  root.add(headLight, eyeLight, midLight);

  // --- 12. REQUIRED WORLD ANCHORS (leviathanHead, leviathanMid, leviathanEye) ---
  const leviathanHead = new THREE.Object3D();
  leviathanHead.name = 'leviathanHead';
  const leviathanMid = new THREE.Object3D();
  leviathanMid.name = 'leviathanMid';
  const leviathanEye = new THREE.Object3D();
  leviathanEye.name = 'leviathanEye';
  root.add(leviathanHead, leviathanMid, leviathanEye);

  // Pre-allocated scratch objects for zero-GC update(t)
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _qTilt = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _xAxis = new THREE.Vector3(1, 0, 0);
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _yAxis = new THREE.Vector3(0, 1, 0);
  const _dDir = new THREE.Vector3();
  const _latDir = new THREE.Vector3();
  const _bPts = new Array(BARBEL_SEGS + 1).fill(null).map(() => new THREE.Vector3());
  const _bTan = new THREE.Vector3();
  const _bN = new THREE.Vector3();
  const _bB = new THREE.Vector3();

  // Sample interpolated spine frame at arbitrary u in [0, 1]
  function sampleStation(stations, u) {
    const f = THREE.MathUtils.clamp(u, 0, 1) * (SPINE_STATIONS - 1);
    const i0 = Math.min(SPINE_STATIONS - 2, Math.floor(f));
    const frac = f - i0;
    const s0 = stations[i0];
    const s1 = stations[i0 + 1];
    return {
      pos: new THREE.Vector3().lerpVectors(s0.pos, s1.pos, frac),
      tangent: new THREE.Vector3().lerpVectors(s0.tangent, s1.tangent, frac).normalize(),
      normal: new THREE.Vector3().lerpVectors(s0.normal, s1.normal, frac).normalize(),
      binormal: new THREE.Vector3().lerpVectors(s0.binormal, s1.binormal, frac).normalize(),
      profile: bodyProfile(u)
    };
  }

  function updateBarbel(barbelObj, tipData, side, t, pose) {
    const { geo, segs, radSegs } = barbelObj;
    const colsB = radSegs + 1;
    const posArr = geo.attributes.position.array;

    // Anchor at underside corner of armored snout/chin moving into trailing water slipstream
    const rootLocal = new THREE.Vector3(side * 2.15, -1.65, 16.5);
    const rootWorld = rootLocal.applyQuaternion(pose.headQuat).add(pose.headPos);

    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      // Blend smoothly from head-sweep at root into trailing spine wake behind the creature!
      const wakeU = Math.min(0.45, f * 0.22);
      const st = sampleStation(pose.stations, wakeU);
      const backLen = f * 44.0;
      const swayX = Math.sin(t * 2.4 - f * 7.2 + side * 0.9) * (1.2 + f * 5.8);
      const swayY = Math.cos(t * 1.9 - f * 5.8 + side * 1.4) * (0.8 + f * 4.2);

      // Pure head-backward trajectory blended with spine curve so whiskers flow like silk through deep current
      const pTrail = rootWorld.clone()
        .addScaledVector(pose.headDir, -backLen * 0.55)
        .addScaledVector(pose.headRight, side * (f * 6.5) + swayX)
        .addScaledVector(pose.headUp, -f * 4.8 + swayY);

      const pWake = st.pos.clone()
        .addScaledVector(st.binormal, side * (st.profile.rx + 2.8 + f * 4.5) + swayX * 0.65)
        .addScaledVector(st.normal, -st.profile.ry * 0.85 + swayY * 0.6);

      _bPts[i].lerpVectors(pTrail, pWake, THREE.MathUtils.smoothstep(f, 0.08, 0.72));
    }

    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const prev = _bPts[Math.max(0, i - 1)];
      const next = _bPts[Math.min(segs, i + 1)];
      _bTan.subVectors(next, prev).normalize();
      const ref = Math.abs(_bTan.y) < 0.9 ? _yAxis : _xAxis;
      _bN.crossVectors(_bTan, ref).normalize();
      _bB.crossVectors(_bTan, _bN).normalize();
      const r = THREE.MathUtils.lerp(0.28, 0.05, Math.pow(f, 0.85));

      for (let j = 0; j < colsB; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const cx = Math.cos(a) * r;
        const cy = Math.sin(a) * r;
        const k = i * colsB + j;
        posArr[k * 3 + 0] = _bPts[i].x + _bN.x * cx + _bB.x * cy;
        posArr[k * 3 + 1] = _bPts[i].y + _bN.y * cx + _bB.y * cy;
        posArr[k * 3 + 2] = _bPts[i].z + _bN.z * cx + _bB.z * cy;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();

    // Update glowing terminal angler bulb & intermediate lure beads
    tipData.tipOrb.position.copy(_bPts[segs]);
    const hScale = 6.2 + 1.5 * Math.sin(t * 3.4 + side);
    tipData.tipHalo.scale.set(hScale, hScale, 1);
    tipData.tipHalo.material.opacity = (0.76 + 0.2 * Math.sin(t * 3.4 + side)) * pose.presence;

    for (const bd of tipData.beads) {
      const bi = Math.min(segs, Math.round(bd.f * segs));
      bd.bead.position.copy(_bPts[bi]);
    }
  }

  function update(t) {
    const pose = computeLeviathanPose(t, track);
    root.visible = pose.visible;

    // Sync anchors even when hidden so callers never read stale NaNs
    leviathanHead.position.copy(pose.headPos);
    leviathanHead.quaternion.copy(pose.headQuat);
    leviathanMid.position.copy(pose.midPos);
    leviathanMid.quaternion.copy(pose.midQuat);
    leviathanEye.position.copy(pose.activeEyeWorld);
    leviathanEye.quaternion.copy(pose.headQuat);

    if (!pose.visible) {
      headLight.intensity = 0;
      eyeLight.intensity = 0;
      midLight.intensity = 0;
      return;
    }

    const sTrain = track.trainS(t);
    const trainFrame = track.getFrame(sTrain);

    // Update GLSL uniforms
    skinMat.uniforms.uTime.value = t;
    skinMat.uniforms.uPresence.value = pose.presence;
    skinMat.uniforms.uHeadLightPos.value.copy(trainFrame.pos).addScaledVector(trainFrame.tangent, 12.0);
    headSkinMat.uniforms.uTime.value = t;
    headSkinMat.uniforms.uPresence.value = pose.presence;
    headSkinMat.uniforms.uHeadLightPos.value.copy(trainFrame.pos).addScaledVector(trainFrame.tangent, 12.0);

    plateMat.uniforms.uTime.value = t;
    plateMat.uniforms.uPresence.value = pose.presence;
    plateMat.uniforms.uLightPos.value.copy(trainFrame.pos).addScaledVector(trainFrame.tangent, 12.0);

    eyeMat.uniforms.uTime.value = t;
    eyeMat.uniforms.uPresence.value = pose.presence;
    eyeMat.uniforms.uRoar.value = pose.roar;

    photophoreInstMat.uniforms.uTime.value = t;
    photophoreInstMat.uniforms.uPresence.value = pose.presence;

    innerMawMat.uniforms.uTime.value = t;
    innerMawMat.uniforms.uPresence.value = pose.presence;
    innerMawMat.uniforms.uRoar.value = pose.roar;

    for (const fm of [dorsalFinMat, pectoralFinMat, ventralFinMat, crownWebMat]) {
      fm.uniforms.uTime.value = t;
      fm.uniforms.uPresence.value = pose.presence;
    }

    wakeMat.uniforms.uTime.value = t;
    wakeMat.uniforms.uPresence.value = pose.presence;
    wakeMat.uniforms.uPixelRatio.value = renderer ? Math.min(2, renderer.getPixelRatio()) : 1;

    // 1. Place sculpted armored head & animate jaw/eyes/frills
    head.position.copy(pose.headPos);
    head.quaternion.copy(pose.headQuat);
    updateHead(t, pose);

    // 2. Deform continuous lofted ribbed body mesh directly along exact Bishop spine stations!
    const bArr = bodyGeo.attributes.position.array;
    const dArr = dorsalGeo.attributes.position.array;
    const vArr = ventralGeo.attributes.position.array;

    for (let i = 0; i < SPINE_STATIONS; i++) {
      const st = pose.stations[i];
      const { u, pos, normal, binormal, profile } = st;
      // Subtle muscular breathing & serpentine rib bulge traveling head->tail
      const ribBulge = 1.0 + Math.sin(u * 58.0 * Math.PI * 2.0) * profile.ribAmp
                           + 0.03 * Math.sin(t * 2.8 - u * 16.0);
      const rx = profile.rx * ribBulge;
      const ry = profile.ry * ribBulge;

      for (let j = 0; j < cols; j++) {
        const v = j / BODY_RADIAL_SEGS;
        const ang = v * Math.PI * 2.0; // 0 = dorsal (+normal), PI/2 = right (+binormal)
        const sa = Math.sin(ang);
        const ca = Math.cos(ang);

        let localX = sa * rx;
        let localY = ca * ry;

        // Armored dorsal keel ridge & subtle lateral dragon ridge line
        if (ca > 0.55) {
          localY += Math.pow((ca - 0.55) / 0.45, 2.0) * rx * 0.28;
        }
        const latPeak = Math.exp(-Math.pow((Math.abs(sa) - 1.0) / 0.22, 2.0));
        localX += Math.sign(sa) * latPeak * rx * 0.12;

        const k = i * cols + j;
        bArr[k * 3 + 0] = pos.x + binormal.x * localX + normal.x * localY;
        bArr[k * 3 + 1] = pos.y + binormal.y * localX + normal.y * localY;
        bArr[k * 3 + 2] = pos.z + binormal.z * localX + normal.z * localY;
      }

      // 3. Continuous giant undulating dorsal oarfish ribbon fin
      const dRootY = ry * 1.02;
      const dH = profile.dorsalHeight;
      for (let j = 0; j <= DORSAL_V_SEGS; j++) {
        const fv = j / DORSAL_V_SEGS;
        // Graceful S-wave whip across fin height
        const sway = Math.sin(t * 3.6 - u * 24.0 + fv * 2.2) * (0.35 + fv * 1.95) * (dH / 6.5);
        const h = dRootY + fv * dH;
        const k = i * (DORSAL_V_SEGS + 1) + j;
        dArr[k * 3 + 0] = pos.x + normal.x * h + binormal.x * sway;
        dArr[k * 3 + 1] = pos.y + normal.y * h + binormal.y * sway;
        dArr[k * 3 + 2] = pos.z + normal.z * h + binormal.z * sway;
      }

      // 4. Ventral keel ribbon fin
      const vRootY = -ry * 0.92;
      const vH = profile.ventralHeight;
      for (let j = 0; j <= VENTRAL_V_SEGS; j++) {
        const fv = j / VENTRAL_V_SEGS;
        const sway = Math.sin(t * 3.4 - u * 20.0 + fv * 1.8 + 1.2) * (0.2 + fv * 1.15) * (vH / 3.8);
        const h = vRootY - fv * vH;
        const k = i * (VENTRAL_V_SEGS + 1) + j;
        vArr[k * 3 + 0] = pos.x + normal.x * h + binormal.x * sway;
        vArr[k * 3 + 1] = pos.y + normal.y * h + binormal.y * sway;
        vArr[k * 3 + 2] = pos.z + normal.z * h + binormal.z * sway;
      }
    }

    bodyGeo.attributes.position.needsUpdate = true;
    bodyGeo.computeVertexNormals();
    dorsalGeo.attributes.position.needsUpdate = true;
    dorsalGeo.computeVertexNormals();
    ventralGeo.attributes.position.needsUpdate = true;
    ventralGeo.computeVertexNormals();

    // 5. Place colossal sweeping pectoral & pelvic wing-ribbon fins angled OUTWARD (+normal, never toward glass tunnel!)
    const pecSt = sampleStation(pose.stations, 0.14);
    const flapPec = Math.sin(t * 1.55) * 0.16;
    const sweepPec = Math.cos(t * 1.55) * 0.06;
    _m.makeBasis(pecSt.binormal, pecSt.normal, pecSt.tangent);
    _q.setFromRotationMatrix(_m);

    for (const [fin, side] of [[pecLeft, 1], [pecRight, -1]]) {
      fin.position.copy(pecSt.pos)
        .addScaledVector(pecSt.binormal, side * (pecSt.profile.rx * 0.85))
        .addScaledVector(pecSt.normal, -pecSt.profile.ry * 0.12);
      // Positive Z tilt lifts BOTH +X (left) and -X (right) wings outward along +normal away from the glass tunnel!
      _qTilt.setFromAxisAngle(_zAxis, side * (0.42 + flapPec));
      fin.quaternion.copy(_q).multiply(_qTilt);
      _qTilt.setFromAxisAngle(_yAxis, side * (-0.30 + sweepPec));
      fin.quaternion.multiply(_qTilt);
    }

    const pelvSt = sampleStation(pose.stations, 0.36);
    const flapPelv = Math.sin(t * 1.85 - 1.4) * 0.18;
    _m.makeBasis(pelvSt.binormal, pelvSt.normal, pelvSt.tangent);
    _q.setFromRotationMatrix(_m);

    for (const [fin, side] of [[pelvLeft, 1], [pelvRight, -1]]) {
      fin.position.copy(pelvSt.pos)
        .addScaledVector(pelvSt.binormal, side * (pelvSt.profile.rx * 0.80))
        .addScaledVector(pelvSt.normal, -pelvSt.profile.ry * 0.22);
      _qTilt.setFromAxisAngle(_zAxis, side * (0.40 + flapPelv));
      fin.quaternion.copy(_q).multiply(_qTilt);
      _qTilt.setFromAxisAngle(_yAxis, side * -0.24);
      fin.quaternion.multiply(_qTilt);
    }

    // 6. Place colossal bifurcated caudal tail fluke fan at u = 0.99
    const tailSt = pose.stations[SPINE_STATIONS - 1];
    _m.makeBasis(tailSt.binormal, tailSt.normal, tailSt.tangent);
    _q.setFromRotationMatrix(_m);
    caudalFluke.position.copy(tailSt.pos);
    caudalFluke.quaternion.copy(_q);

    // 7. Update 50 overlapping serrated dorsal carapace crest plates
    for (let i = 0; i < CREST_COUNT; i++) {
      const u = 0.015 + (i / (CREST_COUNT - 1)) * 0.92;
      const st = sampleStation(pose.stations, u);
      const sc = THREE.MathUtils.lerp(1.75, 0.36, Math.pow(u, 0.72));
      _p.copy(st.pos).addScaledVector(st.normal, st.profile.ry * 0.92);
      _m.makeBasis(st.binormal, st.normal, st.tangent);
      _q.setFromRotationMatrix(_m);
      _qTilt.setFromAxisAngle(_xAxis, -0.22); // rake slightly backward like dragon armor
      _q.multiply(_qTilt);
      _s.set(sc * 0.95, sc * 1.15, sc * 1.12);
      _m.compose(_p, _q, _s);
      crestMesh.setMatrixAt(i, _m);
    }
    crestMesh.instanceMatrix.needsUpdate = true;

    // 8. Update 38 pairs of lateral armored rib spurs / scutes
    let spurIdx = 0;
    for (let i = 0; i < SPUR_PAIRS; i++) {
      const u = 0.04 + (i / (SPUR_PAIRS - 1)) * 0.80;
      const st = sampleStation(pose.stations, u);
      const sc = THREE.MathUtils.lerp(1.18, 0.28, Math.pow(u, 0.85));
      _m.makeBasis(st.binormal, st.normal, st.tangent);
      const baseQ = new THREE.Quaternion().setFromRotationMatrix(_m);

      for (const side of [1, -1]) {
        _p.copy(st.pos)
          .addScaledVector(st.binormal, side * st.profile.rx * 0.96)
          .addScaledVector(st.normal, st.profile.ry * 0.28);
        _q.copy(baseQ);
        if (side < 0) {
          _qTilt.setFromAxisAngle(_yAxis, Math.PI);
          _q.multiply(_qTilt);
        }
        _s.set(sc, sc * 0.82, sc * 0.9);
        _m.compose(_p, _q, _s);
        spurMesh.setMatrixAt(spurIdx++, _m);
      }
    }
    spurMesh.instanceMatrix.needsUpdate = true;

    // 9. Update 276 glowing lateral & ventral photophore organ nodes (6 rows!)
    // Rows: [+0.05 rad, +0.42 rad, -0.42 rad, -0.05 rad] lateral pairs + lower flanks
    const rowAngles = [0.22, 0.62, 1.05, -0.22, -0.62, -1.05];
    let pIdx = 0;
    for (let i = 0; i < PHOTO_STATIONS; i++) {
      const u = 0.02 + (i / (PHOTO_STATIONS - 1)) * 0.90;
      const st = sampleStation(pose.stations, u);
      const nodeBaseS = THREE.MathUtils.lerp(1.18, 0.42, Math.pow(u, 0.78));
      for (let r = 0; r < PHOTO_ROWS_ALL; r++) {
        const ang = rowAngles[r];
        const side = ang >= 0 ? 1 : -1;
        const elev = Math.sin(Math.abs(ang) - 0.52);
        _latDir.copy(st.binormal).multiplyScalar(side * Math.cos(elev * 0.9))
          .addScaledVector(st.normal, Math.sin(elev * 0.9));
        _p.copy(st.pos)
          .addScaledVector(st.binormal, side * st.profile.rx * Math.cos(elev * 0.85) * 1.04)
          .addScaledVector(st.normal, st.profile.ry * Math.sin(elev * 0.85) * 1.04);
        const sRow = (r === 0 || r === 3) ? nodeBaseS * 1.25 : nodeBaseS * 0.78;
        _m.compose(_p, _q.identity(), _s.set(sRow, sRow, sRow));
        photoMesh.setMatrixAt(pIdx++, _m);
      }
    }
    photoMesh.instanceMatrix.needsUpdate = true;

    // 10. Update trailing 42 m luminous chin barbels / kraken lure tendrils
    updateBarbel(barbelL, barbelTips[0], 1, t, pose);
    updateBarbel(barbelR, barbelTips[1], -1, t, pose);

    // 11. Update deterministic bioluminescent wake motes drifting off moving fins
    const mArr = moteGeo.attributes.position.array;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const mp = moteParams[i];
      const u = (mp.uBase + t * mp.speed) % 0.98;
      const st = sampleStation(pose.stations, u);
      const a = mp.angleOff + Math.sin(t * 0.8 + mp.phase) * 0.85;
      const r = mp.radialOff + st.profile.rx + Math.sin(t * 1.1 + mp.phase) * mp.driftAmp * 0.3;
      mArr[i * 3 + 0] = st.pos.x + st.binormal.x * Math.cos(a) * r + st.normal.x * Math.sin(a) * r;
      mArr[i * 3 + 1] = st.pos.y + st.binormal.y * Math.cos(a) * r + st.normal.y * Math.sin(a) * r;
      mArr[i * 3 + 2] = st.pos.z + st.binormal.z * Math.cos(a) * r + st.normal.z * Math.sin(a) * r;
    }
    moteGeo.attributes.position.needsUpdate = true;

    // 12. Subtle local point lights casting ethereal bioluminescence onto the glass tunnel ribs!
    headLight.position.copy(pose.headPos).addScaledVector(pose.headDir, 12.0);
    headLight.intensity = 18.0 * pose.presence;

    eyeLight.position.copy(pose.activeEyeWorld);
    eyeLight.intensity = (14.0 + 14.0 * pose.roar) * pose.presence;

    midLight.position.copy(pose.midPos);
    midLight.intensity = 15.0 * pose.presence;
  }

  // Initialize exact state at t = 29.0 (or wait until update(t) called by world)
  update(0);

  return {
    root,
    update,
    anchors: {
      leviathanHead,
      leviathanMid,
      leviathanEye
    }
  };
}
