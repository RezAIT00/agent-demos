import * as THREE from 'three';
import { buildTrackSampler } from './utils.js';
import { buildTerrain } from './terrain.js';
import { buildKelpForest } from './forest.js';
import { buildGodRaysAndParticles } from './godrays.js';
import { buildMackerelVortexes } from './fish.js';

/**
 * Zone 2 — KELP CATHEDRAL (s = 0.18 .. 0.38, t = 8.5 .. 16.5 s)
 * Emerald-and-gold underwater cathedral of towering 80-140 m giant kelp columns,
 * custom vertex-shader ocean-current sway, translucent backlit serrated fronds,
 * glossy golden gas bladders, dramatic mossy seafloor basalt ridges, volumetric
 * emerald-gold god-ray curtains, and swirling silver mackerel vortex schools.
 */
export async function createModule({ renderer, seed, track, shared }) {
  const rng = track.mulberry32((seed || 20261218) ^ 0x4b454c50);
  const root = new THREE.Group();
  root.name = 'zone_kelp_cathedral';

  const sampler = buildTrackSampler(track, 0.14, 0.42, 300);

  const terrain = buildTerrain({ rng, sampler, track });
  const forest = buildKelpForest({ rng, sampler, track });
  const rays = buildGodRaysAndParticles({ rng, sampler });
  const fish = buildMackerelVortexes({ rng, sampler, heroArchAnchors: forest.heroArchAnchors });

  root.add(terrain.group);
  root.add(forest.group);
  root.add(rays.group);
  root.add(fish.group);

  // Subtle hero cathedral anchor markers (useful for camera cues or peers)
  const midAnchor = new THREE.Object3D();
  midAnchor.name = 'kelpCathedralCenter';
  const fMid = track.getFrame(0.28);
  midAnchor.position.copy(fMid.pos).addScaledVector(fMid.up, 22);

  const sunDir = new THREE.Vector3(0.36, 0.91, 0.22).normalize();
  const fallbackFogColor = new THREE.Color(0x052c36);
  const camWorldPos = new THREE.Vector3();

  // Derive camera position accurately even if shared.camera isn't passed (e.g. via scene traversal or train frame)
  function resolveCamPos(t) {
    if (shared?.camera?.position) {
      camWorldPos.copy(shared.camera.position);
      return camWorldPos;
    }
    const f = track.getFrame(track.trainS(t));
    // Match nominal chase camera position as a safe fallback for specular/fog shaders
    camWorldPos.copy(f.pos).addScaledVector(f.tangent, -40).addScaledVector(f.up, 13);
    return camWorldPos;
  }

  // Attach a tiny always-rendered probe mesh whose onBeforeRender syncs exact live camera position & scene fog
  // so custom ShaderMaterial Fresnel, specular, backlit translucency & fog stay exact for ANY camera angle.
  const probePos = new THREE.Vector3();
  let lastT = 0;

  function syncFromScene(t, sceneOverride = null) {
    let fogColor = fallbackFogColor;
    let fogDensity = 0.0022;
    const scene = sceneOverride || shared?.scene;
    if (scene?.fog) {
      if (scene.fog.color) fogColor = scene.fog.color;
      if (typeof scene.fog.density === 'number') fogDensity = scene.fog.density;
    }
    const cp = probePos.lengthSq() > 0 ? probePos : resolveCamPos(t);
    terrain.update(t, cp, fogColor, fogDensity);
    forest.update(t, cp, fogColor, fogDensity, sunDir);
    rays.update(t, cp, sunDir);
    fish.update(t, cp, fogColor, fogDensity, sunDir);
  }

  const camHook = new THREE.Object3D();
  camHook.name = 'kelp_cam_probe';
  const dummyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.001, 0.001, 0.001),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })
  );
  dummyMesh.frustumCulled = false;
  dummyMesh.renderOrder = -999;
  dummyMesh.onBeforeRender = (_renderer, scene, camera) => {
    camera.getWorldPosition(probePos);
    syncFromScene(lastT, scene);
  };
  camHook.add(dummyMesh);
  root.add(camHook);

  return {
    root,
    anchors: {
      kelpCathedralCenter: midAnchor
    },
    stats: {
      ...forest.stats,
      mackerel: fish.count
    },
    update(t) {
      lastT = t;
      // Keep distance-safe updates active even if queried before render
      const f = track.getFrame(track.trainS(t));
      // Smoothly hide far outside Zone 2 to save GPU cycles during coral/harbor/breach while keeping wide overlap for transitions
      const s = f.s;
      const visible = s >= 0.08 && s <= 0.50;
      root.visible = visible;
      if (!visible) return;
      camHook.position.copy(f.pos);
      syncFromScene(t);
    }
  };
}
