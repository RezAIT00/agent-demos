import * as THREE from 'three';
import { createOceanSurface } from './surface.js';
import { createBreachSystem } from './breach.js';
import { createSunShafts } from './sun_shafts.js';

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Sun direction smoothly shifts from high tropical noon/afternoon (Zone 1 Snell's window)
// to low golden sunset aligned with Agent 17's environment.js sunHarbor orb.
const DAY_SUN = new THREE.Vector3(0.35, 0.86, 0.28).normalize();
const SUNSET_SUN = new THREE.Vector3(0.55, 0.16, 0.81).normalize();

export async function createModule({ renderer, seed, track, shared }) {
  const rng = track.mulberry32((seed ^ 0x4F43454E) >>> 0);

  const root = new THREE.Group();
  root.name = 'module_ocean';

  const breachFrame = track.getFrame(track.BREACH_S);
  const breachPos = track.BREACH_POINT.clone();
  breachPos.y = 0;

  // Horizontal basis aligned to the ascending tunnel projection on Y = 0
  const breachFwd = new THREE.Vector3(breachFrame.tangent.x, 0, breachFrame.tangent.z).normalize();
  // Right-handed: up (0,1,0) x fwd = (fwd.z, 0, -fwd.x)
  const breachRight = new THREE.Vector3(breachFwd.z, 0, -breachFwd.x).normalize();
  // Check exact orientation match with track right projected onto XZ
  if (breachRight.dot(breachFrame.right) < 0) breachRight.negate();

  // Exact elliptical tunnel intersection semi-axes at Y = 0:
  // Outer rib radius ~7.8 m; longitudinal projection = R / tan(pitch) ~= 7.8 / 0.304 = 25.7 m
  const ty = Math.max(0.18, breachFrame.tangent.y);
  const outerR = track.TUNNEL_RADIUS + 0.55; // 7.75 m hugs glass skin tightly
  const breachRadii = new THREE.Vector2(outerR, outerR / ty);

  // Anchor exported for camera / VFX targeting
  const breachPortal = new THREE.Object3D();
  breachPortal.name = 'breachPortal';
  breachPortal.position.copy(breachPos);
  const basisMat = new THREE.Matrix4().makeBasis(breachRight, new THREE.Vector3(0, 1, 0), breachFwd);
  breachPortal.quaternion.setFromRotationMatrix(basisMat);
  root.add(breachPortal);

  const sunDir = new THREE.Vector3().copy(DAY_SUN);

  const surface = createOceanSurface({
    breachPos,
    breachFwd,
    breachRight,
    breachRadii,
    breachTime: track.BREACH_TIME
  });
  root.add(surface.mesh);

  const breach = createBreachSystem({
    track,
    breachPos,
    breachFwd,
    breachRight,
    breachRadii,
    rng,
    sunDirRef: sunDir
  });
  root.add(breach.root);

  const shafts = createSunShafts({ track, breachPos, rng });
  root.add(shafts.group);

  const sceneRef = shared?.scene || null;

  function update(t) {
    const f = track.getFrame(track.trainS(t));
    // Smoothly shift lighting from tropical day (Zone 1) -> golden sunset (ascent/breach/harbor)
    const sunsetMix = smoothstep(26.5, 36.2, t);
    // Allow explicit override if lighting module ever shares one
    if (shared?.oceanSunDir && shared.oceanSunDir.isVector3) {
      sunDir.copy(shared.oceanSunDir).normalize();
    } else {
      sunDir.copy(DAY_SUN).lerp(SUNSET_SUN, sunsetMix).normalize();
    }
    const depthTone = smoothstep(35.0, 260.0, f.depth);

    surface.uniforms.uTime.value = t;
    surface.uniforms.uSunDir.value.copy(sunDir);
    surface.uniforms.uSunsetMix.value = sunsetMix;
    surface.uniforms.uDepthTone.value = depthTone;

    // Harmonize ocean horizon attenuation with active scene fog (Agent 17 or stubFilm)
    const fog = sceneRef?.fog;
    if (fog && fog.isFogExp2 && fog.color) {
      surface.uniforms.uFogColor.value.copy(fog.color);
      surface.uniforms.uFogDensity.value = fog.density;
      surface.uniforms.uUseExternalFog.value = 1.0;
    } else {
      surface.uniforms.uUseExternalFog.value = 0.0;
    }

    breach.update(t, sunDir, sunsetMix);
    shafts.update(t, sunsetMix);
  }

  // Initialize state at t = 0
  update(0);

  return {
    root,
    update,
    anchors: { breachPortal }
  };
}
