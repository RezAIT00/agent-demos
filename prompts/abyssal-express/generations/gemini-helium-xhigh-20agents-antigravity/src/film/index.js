import * as THREE from 'three';
import { createCameraDirector } from './camera.js';
import { createVFX } from './vfx.js';
import { createPostPipeline } from './post.js';
import { CUES } from './cues.js';

// Fallback environment & lighting used ONLY if Agent 17's environment.js or lighting.js
// have not landed yet (or throw on import). Automatically yields to the real modules!
function createFallbackEnvironment({ scene }) {
  scene.background = new THREE.Color(0x063852);
  scene.fog = new THREE.FogExp2(0x074360, 0.0020);
  const sunDirection = new THREE.Vector3(0.45, 0.72, -0.52).normalize();
  const cSky = new THREE.Color();
  const cFog = new THREE.Color();

  return {
    sunDirection,
    envMap: null,
    update(t, camPos, f) {
      if (f.pos.y >= 0) {
        cSky.setHex(0xff9f5a);
        cFog.setHex(0xea8b55);
        scene.fog.density = 0.00048;
      } else if (f.depth < 105) {
        cSky.setHex(0x084a68);
        cFog.setHex(0x095370);
        scene.fog.density = 0.0019;
      } else if (f.depth < 215) {
        cSky.setHex(0x043038);
        cFog.setHex(0x06363d);
        scene.fog.density = 0.0022;
      } else if (f.depth < 330) {
        cSky.setHex(0x1b0b09);
        cFog.setHex(0x28100c);
        scene.fog.density = 0.0019;
      } else {
        cSky.setHex(0x020512);
        cFog.setHex(0x03081a);
        scene.fog.density = 0.0021;
      }
      if (scene.background && scene.background.isColor) scene.background.copy(cSky);
      if (scene.fog && scene.fog.color) scene.fog.color.copy(cFog);
    }
  };
}

function createFallbackLighting({ scene }) {
  const hemi = new THREE.HemisphereLight(0x9eeeff, 0x0a1c2d, 1.4);
  const sun = new THREE.DirectionalLight(0xfff1d4, 2.8);
  sun.position.set(180, 420, -140);
  scene.add(hemi, sun);
  return {
    update(t, camPos, f, sunDir) {
      if (sunDir) sun.position.copy(camPos).addScaledVector(sunDir, 380);
      if (f.pos.y >= 0) {
        hemi.color.setHex(0xffd2a0);
        hemi.groundColor.setHex(0x3a2b2e);
        hemi.intensity = 1.6;
        sun.color.setHex(0xffbd75);
        sun.intensity = 3.2;
      } else if (f.depth < 110) {
        hemi.color.setHex(0x8be9ff);
        hemi.groundColor.setHex(0x0b2a3c);
        hemi.intensity = 1.5;
        sun.color.setHex(0xc8f6ff);
        sun.intensity = 2.6;
      } else if (f.depth < 220) {
        hemi.color.setHex(0x5ae6b8);
        hemi.groundColor.setHex(0x061b18);
        hemi.intensity = 1.25;
        sun.color.setHex(0x9effdc);
        sun.intensity = 2.0;
      } else if (f.depth < 330) {
        hemi.color.setHex(0xff7738);
        hemi.groundColor.setHex(0x1e0906);
        hemi.intensity = 1.1;
        sun.color.setHex(0xff9b54);
        sun.intensity = 1.7;
      } else {
        hemi.color.setHex(0x2856a8);
        hemi.groundColor.setHex(0x040610);
        hemi.intensity = 0.75;
        sun.color.setHex(0x4be6ff);
        sun.intensity = 0.95;
      }
    }
  };
}

export async function createFilm({ renderer, scene, camera, world, width, height, seed = 20261218 }) {
  const track = world.track;
  const rng = track.mulberry32((seed ^ 0x51a7f3) >>> 0);

  // Import Agent 17's environment & lighting gracefully so parallel builds never break.
  let env = null;
  let envSource = 'fallback';
  try {
    const envMod = await import('./environment.js');
    if (typeof envMod.createEnvironment === 'function') {
      env = await envMod.createEnvironment({ renderer, scene, seed: seed + 17001, track });
      envSource = 'real';
    }
  } catch (err) {
    console.warn('[film] environment.js not ready yet, using fallback:', err?.message || err);
  }
  if (!env) env = createFallbackEnvironment({ scene });

  let lighting = null;
  let lightingSource = 'fallback';
  try {
    const lightMod = await import('./lighting.js');
    if (typeof lightMod.createLighting === 'function') {
      lighting = lightMod.createLighting({ renderer, scene, track });
      lightingSource = 'real';
    }
  } catch (err) {
    console.warn('[film] lighting.js not ready yet, using fallback:', err?.message || err);
  }
  if (!lighting) lighting = createFallbackLighting({ scene });

  // Log once for diagnostics during QA still runs
  if (typeof window !== 'undefined') {
    window.__filmSources = { env: envSource, lighting: lightingSource };
  }

  const director = createCameraDirector({ track });
  const vfx = createVFX({ scene, track, rng, height });
  scene.add(vfx.root);

  const post = createPostPipeline({ renderer, scene, camera, width, height });

  // Ensure deterministic sorted copy of cues
  const cues = CUES.slice().sort((a, b) => a.t - b.t);

  function render(t) {
    const tc = Math.max(0, Math.min(track.DURATION, Number(t) || 0));
    const camState = director.evaluate(tc, world);

    // Apply camera transform & projection deterministically
    camera.near = camState.near;
    camera.fov = camState.fov;
    camera.position.copy(camState.position);
    camera.up.copy(camState.up);
    camera.lookAt(camState.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // Sync environment & lighting (Agent 17 real modules or fallback)
    if (typeof env.update === 'function') {
      env.update(tc, camera.position, camState.trainFrame);
    }
    if (typeof lighting.update === 'function') {
      lighting.update(tc, camera.position, camState.trainFrame, env.sunDirection);
    }

    // Update pure-function-of-t atmospheric VFX
    vfx.update(tc, camera.position, camState);

    // Render HDR composer + selective bloom + CA + ACES Filmic + grain + end title
    post.render(tc, camState);
  }

  return { render, cues };
}
