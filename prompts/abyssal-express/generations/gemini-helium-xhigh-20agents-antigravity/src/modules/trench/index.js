import * as THREE from 'three';
import { createTrackChecker } from './math.js';
import {
  createBasaltTextures,
  createFloorTextures,
  createMonolithTextures,
  createCaissonTextures,
  createCableTextures,
  createBiolumVeinMaterial,
  createFloodBeamMaterial,
  createObsidianMaterial,
  applyAbyssalRimShader
} from './textures.js';
import { buildCanyon } from './canyon.js';
import { buildMonoliths } from './monoliths.js';
import { buildCaissons } from './caissons.js';

export async function createModule({ renderer, seed = 14014, track }) {
  const rng = track.mulberry32((seed >>> 0) + 141414);
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy
    ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
    : 4;

  const root = new THREE.Group();
  root.name = 'trench';

  // Exact spatial clearance checker covering Zone 3 exit -> Zone 4 -> Zone 5 ascent
  const checker = createTrackChecker(track, 0.48, 0.88, 900);

  // Build shared procedural PBR & custom GLSL materials (ZERO scene lights added here!)
  const textures = {
    basalt: createBasaltTextures(rng, maxAniso),
    floor: createFloorTextures(rng, maxAniso),
    monolith: createMonolithTextures(rng, maxAniso),
    caisson: createCaissonTextures(rng, maxAniso),
    cable: createCableTextures(maxAniso)
  };

  const baseVeinMat = createBiolumVeinMaterial({
    baseColor: new THREE.Color(0x0995ab),
    peakColor: new THREE.Color(0x62fff6),
    pulseSpeed: 0.65,
    spatialFreq: 0.044,
    intensity: 2.15
  });
  const obsidianMat = applyAbyssalRimShader(createObsidianMaterial(rng, maxAniso), {
    rimColor: new THREE.Color(0x28c6e8),
    rimStrength: 0.52,
    rimPower: 2.0,
    fogFade: 0.0017
  });
  const floodMat = createFloodBeamMaterial(new THREE.Color(0x52e6ff));

  // 1. Sheer cathedral-scale abyssal basalt trench walls, hexagonal columns & strata fins
  const canyon = buildCanyon({ track, checker, rng, textures, veinMat: baseVeinMat });
  root.add(canyon.group);

  // 2. Colossal sunken ancient rib-arches, weathered cyclopean monoliths & broken obsidian obelisks
  const monoliths = buildMonoliths({ track, checker, rng, textures, obsidianMat, veinMat: baseVeinMat });
  root.add(monoliths.group);

  // 3. Massive deep-sea anchor caissons, helical stabilizer cradle frames & high-tension guy cables
  const caissons = buildCaissons({ track, checker, rng, textures, floodMat, veinMat: baseVeinMat });
  root.add(caissons.group);

  // Subtle floor texture usage: dark volcanic silt & fault cracks pad underneath deepest zone
  const padMat = new THREE.MeshStandardMaterial({
    map: textures.floor.map,
    bumpMap: textures.floor.bumpMap,
    bumpScale: 1.2,
    roughnessMap: textures.floor.roughnessMap,
    roughness: 0.85,
    metalness: 0.16,
    emissive: new THREE.Color(0x168ea6),
    emissiveMap: textures.floor.emissiveMap,
    emissiveIntensity: 0.42
  });
  // Slight horizontal deep floor apron beneath s = 0.56..0.74 for extra shadow bed under fissures
  const apronPts = [];
  const apronUvs = [];
  const apronIdx = [];
  const nApron = 44;
  for (let i = 0; i <= nApron; i++) {
    const fs = i / nApron;
    const s = 0.556 + fs * (0.742 - 0.556);
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    const hr = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), f.tangent).normalize();
    const y = f.pos.y - env.floorDrop - 12.0;
    apronPts.push(f.pos.x - hr.x * 165, y, f.pos.z - hr.z * 165);
    apronPts.push(f.pos.x + hr.x * 165, y, f.pos.z + hr.z * 165);
    apronUvs.push(0, fs * 6, 1, fs * 6);
  }
  for (let i = 0; i < nApron; i++) {
    const a = i * 2;
    apronIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const apronGeo = new THREE.BufferGeometry();
  apronGeo.setAttribute('position', new THREE.Float32BufferAttribute(apronPts, 3));
  apronGeo.setAttribute('uv', new THREE.Float32BufferAttribute(apronUvs, 2));
  apronGeo.setIndex(apronIdx);
  apronGeo.computeVertexNormals();
  const apronMesh = new THREE.Mesh(apronGeo, padMat);
  apronMesh.name = 'trench_deep_silt_apron';
  root.add(apronMesh);

  function update(t) {
    baseVeinMat.uniforms.uTime.value = t;
    canyon.update(t);
    monoliths.update(t);
    caissons.update(t);
    // Gentle slow breathing on silt fault emissive & obsidian mineral lines (zero flash risk!)
    const breathe = 0.85 + 0.15 * Math.sin(t * 0.55);
    padMat.emissiveIntensity = 0.36 * breathe;
    obsidianMat.emissiveIntensity = 0.90 + 0.25 * Math.sin(t * 0.72 + 1.1);
  }

  // Initialize deterministically at t = 0
  update(0);

  return {
    root,
    update,
    anchors: {
      ...monoliths.anchors,
      ...caissons.anchors
    }
  };
}
