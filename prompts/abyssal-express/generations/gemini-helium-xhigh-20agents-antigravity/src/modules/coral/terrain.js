import * as THREE from 'three';
import { clamp, smoothstep, fbm2, ridged2, noise2, noise3, fbm3, GLSL_REEF_COMMON } from './noise.js';

export const CORAL_S_START = -0.015; // extrapolated behind s = 0 along initial tangent
export const CORAL_S_END = 0.232;    // smooth feather into Zone 2 Kelp Cathedral
export const HALF_WIDTH = 128;       // meters from track centerline to outer roll-off

// Build a smooth frame for s in [-0.02, 0.25], linearly extrapolating past s = 0
export function getExtendedFrame(track, s) {
  if (s >= 0.0001 && s <= 0.9999) return track.getFrame(s);
  const f0 = track.getFrame(0.0001);
  const ds = s - 0.0001;
  const dist = ds * track.TRACK_LENGTH;
  return {
    s,
    pos: f0.pos.clone().addScaledVector(f0.tangent, dist),
    tangent: f0.tangent.clone(),
    right: f0.right.clone(),
    up: f0.up.clone(),
    depth: Math.max(0, -(f0.pos.y + f0.tangent.y * dist)),
    zone: 'coral',
    quaternion: f0.quaternion.clone()
  };
}

// Fast lookup table for track frames along [CORAL_S_START, CORAL_S_END]
export function buildFrameCache(track, count = 280) {
  const frames = [];
  for (let i = 0; i <= count; i++) {
    const s = CORAL_S_START + (CORAL_S_END - CORAL_S_START) * (i / count);
    frames.push(getExtendedFrame(track, s));
  }
  const span = CORAL_S_END - CORAL_S_START;
  const posA = new THREE.Vector3();
  const rightA = new THREE.Vector3();
  const upA = new THREE.Vector3();
  const tanA = new THREE.Vector3();

  function interp(s, outPos, outRight, outUp, outTan) {
    const u = clamp((s - CORAL_S_START) / span, 0, 1) * count;
    const i0 = Math.min(count - 1, Math.floor(u));
    const f = u - i0;
    const a = frames[i0];
    const b = frames[i0 + 1];
    outPos.lerpVectors(a.pos, b.pos, f);
    outRight.lerpVectors(a.right, b.right, f).normalize();
    outUp.lerpVectors(a.up, b.up, f).normalize();
    if (outTan) outTan.lerpVectors(a.tangent, b.tangent, f).normalize();
  }

  function nearestTrackDist(point) {
    let bestSq = Infinity;
    for (let i = 0; i < frames.length; i += 2) {
      const p = frames[i].pos;
      const dx = point.x - p.x;
      const dy = point.y - p.y;
      const dz = point.z - p.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestSq) bestSq = dSq;
    }
    return Math.sqrt(bestSq);
  }

  return { frames, count, span, interp, nearestTrackDist, _tmp: { posA, rightA, upA, tanA } };
}

// Analytical cross-sectional height (in track-frame `up` meters) at (s, r).
// Returns { upOffset, sandWeight, rockWeight, algaeWeight, crevice, wallMask }.
// Guarantees strict clearance >= 18.0 m from track centerline across the entire canyon!
export function evaluateCanyonProfile(s, r, seedOffset = 0) {
  const sx = s * 52.0 + seedOffset;
  const ar = Math.abs(r);
  const side = r < 0 ? -1 : 1;

  // Meandering channel center & asymmetric wall widths — wider amphitheater near s = 0.08..0.14
  const meander = fbm2(sx * 0.42, 3.17, 3) * 4.5 + Math.sin(sx * 0.65) * 2.2;
  const amphi = smoothstep(0.055, 0.105, s) * (1 - smoothstep(0.135, 0.185, s));
  const transitionOut = smoothstep(0.186, CORAL_S_END, s);

  const rr = r - meander * (0.45 + 0.25 * (1 - smoothstep(0, 35, ar)));
  const arr = Math.abs(rr);

  // Inner channel half-width (floor flat edge) varies 18.5..29 m, wider in amphitheater and exit
  const asym = fbm2(sx * 0.55 + side * 7.3, 1.9 * side, 3) * 4.2;
  const channelHalf = 19.2 + amphi * 7.5 + asym + transitionOut * 22.0;

  // Floor depth below track centerline: -18.2 to -22.8 m (strictly below -18 m clearance!)
  const sandDunes =
    fbm2(sx * 1.15, rr * 0.085, 3) * 1.35 +
    Math.sin(sx * 2.9 + rr * 0.16) * 0.35;
  const floorUp = -19.6 + sandDunes - transitionOut * 8.5;

  // Lower terraced coral bench rising smoothly at edge of sandy channel
  const lowerRise = smoothstep(channelHalf - 3.5, channelHalf + 11.5, arr);
  const terraceStep = smoothstep(0.25, 0.52, lowerRise) * 0.42 + smoothstep(0.62, 0.92, lowerRise) * 0.58;

  // Upper dramatic limestone canyon wall pushed out so chase cameras (|r| <= 24, up <= 15) stay 100% clear
  const wallStart = channelHalf + 9.5 + fbm2(sx * 0.48 + side * 12.1, 4.4, 2) * 4.0;
  const wallClimb = smoothstep(wallStart, wallStart + 23.0, arr);

  // Ridged craggy limestone strata with stepped reef terraces
  const ridge = ridged2(sx * 0.68 + side * 5.2, rr * 0.048, 4);
  const strataRaw = fbm2(sx * 1.3 + side * 2.7, rr * 0.09, 3);
  const wallHeightPeak =
    (36.0 + ridge * 19.0 + Math.sin(sx * 0.9 + side * 1.3) * 7.0) *
    (1.0 - 0.78 * transitionOut);

  // Quantized karst limestone terrace modulation
  const rawClimb = wallClimb * wallHeightPeak;
  const stepped = rawClimb + Math.sin(rawClimb * 0.55 + strataRaw * 2.2) * 1.85 * wallClimb;

  // Outer lagoon shelf rolls gently down past 68 m so the canyon integrates into deep ocean floor
  const outerFade = smoothstep(64.0, HALF_WIDTH, ar);
  const outerDrop = outerFade * (28.0 + ridge * 8.0);

  let upOffset =
    floorUp +
    terraceStep * (12.5 + ridge * 5.5) * (1.0 - 0.65 * transitionOut) +
    stepped -
    outerDrop;

  // Subtle floor micro-rubble bumps strictly outside center
  if (arr > 17.5) {
    upOffset += ridged2(sx * 2.1, rr * 0.14, 2) * 1.6 * smoothstep(17.5, 24.0, arr) * (1.0 - outerFade);
  }

  // HARD CLEARANCE ENVELOPE: keep EVERY terrain point strictly >= 18.2 m from centerline,
  // and keep the chase-camera corridor (|r| < 25.5 && upOffset > 2) clear so cameras never clip rock.
  const camCorridorKeep = 1.0 - smoothstep(23.5, 30.5, ar);
  const maxCorridorUp = 2.0 + (1.0 - camCorridorKeep) * 50.0;
  if (upOffset > maxCorridorUp) {
    const blend = smoothstep(0, 14, upOffset - maxCorridorUp);
    upOffset = maxCorridorUp - blend * 0.5 + (upOffset - maxCorridorUp) * (1.0 - camCorridorKeep);
  }

  // Absolute radial distance check sqrt(r^2 + up^2) >= 18.2
  const radSq = r * r + upOffset * upOffset;
  if (radSq < 18.2 * 18.2) {
    // Push floor downward smoothly rather than distorting sideways
    upOffset = -Math.sqrt(Math.max(1.0, 18.2 * 18.2 - r * r));
  }

  // Material weights for rich vertex-colored / shader-blended limestone & coral sand
  const elevation = clamp((upOffset - floorUp) / 36.0, 0, 1);
  const sandWeight = clamp(
    (1.0 - smoothstep(0.04, 0.24, elevation)) * (1.0 - smoothstep(channelHalf + 3.0, channelHalf + 11.0, arr)),
    0,
    1
  );
  const algaeWeight = clamp(smoothstep(0.28, 0.72, elevation) * (0.55 + 0.45 * noise2(sx * 1.9, rr * 0.12)), 0, 1);
  const corallineWeight = clamp(smoothstep(0.45, 0.85, ridge) * (1.0 - sandWeight) * 0.85, 0, 1);
  const wallMask = clamp(smoothstep(channelHalf - 1.0, channelHalf + 8.0, arr) * (1.0 - outerFade * 0.85), 0, 1);
  const crevice = clamp(0.62 + 0.38 * (1.0 - Math.abs(strataRaw)) - 0.18 * (1.0 - ridge), 0.38, 1.0);

  return {
    upOffset,
    sandWeight,
    rockWeight: 1.0 - sandWeight,
    algaeWeight,
    corallineWeight,
    crevice,
    wallMask,
    channelHalf,
    transitionOut
  };
}

// Shared organic reef crest ceiling (keeps terrain strictly underwater while avoiding ruler-flat cliff tops!)
function applyOrganicCrestCap(s, r, targetPos, seedOffset = 0) {
  const undul = fbm2(s * 68.0 + seedOffset, r * 0.085, 3) * 3.8 + ridged2(s * 95.0, r * 0.06, 2) * 2.6;
  const maxY = -11.4 + undul; // ranges roughly -15.2 .. -5.2 m, ALWAYS strictly below Y = 0!
  if (targetPos.y > maxY) {
    const excess = targetPos.y - maxY;
    targetPos.y = Math.min(-5.8, maxY + Math.tanh(excess * 0.22) * 2.2);
  }
}

// Shared exact world sampler (used by corals.js & motes.js so ZERO objects float or bury!)
export function createTerrainSampler(cache, seedOffset = 0) {
  const p = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const pR = new THREE.Vector3();
  const pS = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const dr = 0.75;
  const ds = 0.00035;

  function evalWorld(s, r, targetPos) {
    cache.interp(s, p, right, up, tan);
    const prof = evaluateCanyonProfile(s, r, seedOffset);
    targetPos.copy(p).addScaledVector(right, r).addScaledVector(up, prof.upOffset);
    applyOrganicCrestCap(s, r, targetPos, seedOffset);
    return prof;
  }

  return function sampleTerrain(s, r) {
    const pos = new THREE.Vector3();
    const prof = evalWorld(s, r, pos);
    evalWorld(s, r + dr, pR);
    evalWorld(s + ds, r, pS);
    const vR = pR.sub(pos);
    const vS = pS.sub(pos);
    // Cross(vS, vR) points upward along +up (+Y) in right-handed (right, up, tangent) frame
    normal.crossVectors(vS, vR);
    if (normal.lengthSq() < 1e-8) normal.set(0, 1, 0);
    else normal.normalize();
    if (normal.y < 0) normal.negate();

    return {
      pos,
      normal: normal.clone(),
      upOffset: prof.upOffset,
      sandWeight: prof.sandWeight,
      algaeWeight: prof.algaeWeight,
      corallineWeight: prof.corallineWeight,
      wallMask: prof.wallMask,
      channelHalf: prof.channelHalf,
      transitionOut: prof.transitionOut,
      slope: clamp(1.0 - normal.y, 0, 1)
    };
  };
}

// Create the custom limestone + sand ripple + animated caustic shader material
function createReefTerrainMaterial(uniforms, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: opts.roughness ?? 0.88,
    metalness: 0.02,
    envMapIntensity: 0.65
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute vec4 aReefData; // x: sandWeight, y: corallineWeight, z: depthNorm, w: creviceAO
        varying vec3 vCoralWorldPos;
        varying vec3 vCoralWorldNormal;
        varying vec4 vReefData;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vReefData = aReefData;
        vec4 crWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          crWp = instanceMatrix * crWp;
        #endif
        crWp = modelMatrix * crWp;
        vCoralWorldPos = crWp.xyz;
        vec3 crWn = objectNormal;
        #ifdef USE_INSTANCING
          crWn = mat3(instanceMatrix) * crWn;
        #endif
        vCoralWorldNormal = normalize(mat3(modelMatrix) * crWn);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform vec3 uShallowTint;
        uniform vec3 uDeepTint;
        varying vec3 vCoralWorldPos;
        varying vec3 vCoralWorldNormal;
        varying vec4 vReefData;
        ${GLSL_REEF_COMMON}
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 crWp = vCoralWorldPos;
        vec3 crN = normalize(vCoralWorldNormal);
        float crDepth = max(0.0, -crWp.y);
        float crSand = clamp(vReefData.x * smoothstep(0.45, 0.85, crN.y), 0.0, 1.0);
        float crCoralline = clamp(vReefData.y, 0.0, 1.0);
        float crAO = clamp(vReefData.w, 0.28, 1.0);

        // High-contrast sunlit calcareous sand ripples
        vec2 rip = crSandRipples(crWp.xz * 0.85, uTime);
        float grain = (crNoise2(crWp.xz * 5.8) - 0.5) * 0.14;
        vec3 sandCrest = vec3(0.95, 0.87, 0.70);
        vec3 sandTrough = vec3(0.24, 0.56, 0.64);
        vec3 sandCol = mix(sandTrough, sandCrest, clamp(rip.x * 0.94 + grain, 0.0, 1.0));

        // Triplanar-friendly coordinates for steep canyon cliffs (ZERO vertical UV stretching!)
        float horizU = crWp.x * 0.72 + crWp.z * 0.69;
        vec2 wallUV = vec2(horizU * 0.13, crWp.y * 0.24);
        float strata = sin(crWp.y * 0.95 + crFbm2(wallUV * 0.85) * 3.8);
        float strataFine = sin(crWp.y * 3.1 + crNoise2(wallUV * 2.1) * 2.2);
        float rockFbm = crFbm2(wallUV * 1.15 + vec2(3.7, -1.9));
        float rockFine = crNoise2(wallUV * 6.5);
        vec3 limePale = vec3(0.64, 0.53, 0.39);
        vec3 limeOchre = vec3(0.39, 0.28, 0.19);
        vec3 limeTeal = vec3(0.13, 0.38, 0.40);
        vec3 rockCol = mix(limeOchre, limePale, smoothstep(-0.52, 0.62, strata * 0.60 + strataFine * 0.40));
        rockCol = mix(rockCol, limeTeal, smoothstep(0.36, 0.74, rockFbm) * 0.62);
        rockCol *= (0.80 + 0.34 * rockFine);

        // Vivid pink/magenta crustose coralline algae patches & lush emerald reef turf on shelves
        vec3 corallinePink = vec3(0.76, 0.24, 0.46);
        vec3 reefTurf = vec3(0.14, 0.48, 0.38);
        float patchMask = smoothstep(0.42, 0.72, crFbm2(mix(wallUV * 1.4, crWp.xz * 0.22, abs(crN.y)) + 11.4));
        rockCol = mix(rockCol, corallinePink, crCoralline * patchMask * 0.66);
        float shelfMask = smoothstep(0.62, 0.92, crN.y) * (1.0 - crSand);
        rockCol = mix(rockCol, reefTurf, shelfMask * 0.62);

        // Blend sand and limestone + subtle depth tint toward Zone 2 emerald waters
        vec3 baseCol = mix(rockCol, sandCol, crSand);
        float deepMix = smoothstep(45.0, 128.0, crDepth);
        baseCol = mix(baseCol, baseCol * vec3(0.48, 0.76, 0.74), deepMix * 0.65);

        // Rich crevice AO darkening
        diffuseColor.rgb = baseCol * pow(crAO, 1.42) * mix(0.84, 1.12, vColor.r);
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        #include <normal_fragment_maps>
        // Strong procedural sand ripple & triplanar limestone strata bump perturbation
        {
          vec2 ripN = crSandRipples(vCoralWorldPos.xz * 0.85, uTime);
          float sMask = clamp(vReefData.x * smoothstep(0.45, 0.85, vCoralWorldNormal.y), 0.0, 1.0);
          float hu = vCoralWorldPos.x * 0.72 + vCoralWorldPos.z * 0.69;
          float rockBump = (crNoise2(vec2(hu * 0.65, vCoralWorldPos.y * 1.35)) - 0.5) * 0.44;
          vec3 perturbW = vec3(ripN.y * 0.46 * sMask + rockBump * 0.5, rockBump * 0.65, ripN.y * 0.16 * sMask - rockBump * 0.45);
          normal = normalize(normal + mat3(viewMatrix) * perturbW);
        }
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        // Fluid triplanar Voronoi underwater caustics balanced so sand ripples shine underneath!
        vec3 caust = crCaustics(vCoralWorldPos, normalize(vCoralWorldNormal), uTime);
        float sandBoost = mix(0.72, 1.55, clamp(vReefData.x, 0.0, 1.0));
        float distFade = smoothstep(560.0, 65.0, length(cameraPosition - vCoralWorldPos));
        vec3 caustColor = caust * vec3(0.58, 1.14, 1.24) * sandBoost * (0.42 + 0.58 * distFade);
        totalEmissiveRadiance += caustColor * 0.54;
        diffuseColor.rgb += caustColor * 0.28;
        `
      );
  };
  mat.customProgramCacheKey = () => `coral-reef-terrain-${opts.key || 'main'}`;
  return mat;
}

// Build a sculpted natural limestone reef arch high over the tunnel (strictly >= 18.5 m clearance!)
function buildReefArch(cache, archSpec, rng) {
  const { s, spanHalf, apexUp, thickness, skew, twist } = archSpec;
  const f = cache.frames[0];
  const center = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const tan = new THREE.Vector3();
  cache.interp(s, center, right, up, tan);

  // Build parabolic spine anchored deep inside both canyon walls, arching high above Y track
  const spinePts = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * 2 - 1; // -1 .. +1
    const r = u * spanHalf;
    // Deep legs sunk into canyon walls (down to up = -24 m) rising cleanly over track
    const archCurve = 1 - u * u;
    let archUp = -24.0 + archCurve * (apexUp + 24.0);
    // Keep inner arch underside strictly >= 19.5 m away from track centerline when above
    const dCenter = Math.hypot(r, archUp);
    const minClear = 21.0 + thickness * 0.95;
    if (archUp > -10 && dCenter < minClear) {
      const lift = Math.sqrt(Math.max(0, minClear * minClear - r * r)) - archUp;
      archUp += Math.max(0, lift);
    }
    const zOff = u * skew + Math.sin(u * Math.PI) * twist;
    const pt = center.clone()
      .addScaledVector(right, r)
      .addScaledVector(up, archUp)
      .addScaledVector(tan, zOff);
    // Keep strictly below ocean surface
    if (pt.y > -7.2) pt.y = -7.2 - Math.tanh((pt.y + 7.2) * 0.3) * 0.8;
    spinePts.push(pt);
  }

  const curve = new THREE.CatmullRomCurve3(spinePts);
  const tubeSegs = 48;
  const radialSegs = 20;
  const geo = new THREE.TubeGeometry(curve, tubeSegs, thickness, radialSegs, false);

  // Sculpt dramatic craggy karst limestone ridges, flat overhanging ledges & wide flared buttresses!
  const pos = geo.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const reefData = new Float32Array(count * 4);
  const v = new THREE.Vector3();
  const cTmp = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const ringIdx = Math.floor(i / (radialSegs + 1));
    const u = ringIdx / tubeSegs; // 0 .. 1 along arch
    const edge = Math.abs(u * 2 - 1);
    const edgeFlare = 0.88 + Math.pow(edge, 1.8) * 1.45 + Math.sin(u * Math.PI * 5.0 + skew) * 0.14;
    curve.getPointAt(u, cTmp);
    v.fromBufferAttribute(pos, i).sub(cTmp);
    v.multiplyScalar(edgeFlare);
    // Flatten underside slightly into dramatic stepped natural rock lintel & broaden top crest
    const topFactor = clamp((v.y) / Math.max(1.0, thickness), -1, 1);
    if (topFactor > 0.25) v.y *= 0.85;
    v.x *= 1.0 + 0.35 * (1 - Math.abs(topFactor));

    const n = fbm3(cTmp.x * 0.16 + v.x * 0.30, cTmp.y * 0.22 + v.y * 0.38, cTmp.z * 0.16 + v.z * 0.30, 4);
    const crag = 1.0 - Math.abs(noise3(v.x * 0.45 + u * 11, v.y * 0.55, v.z * 0.45));
    const ledge = Math.sin(cTmp.y * 0.9 + v.y * 1.2 + n * 3.0) * 0.18;
    v.multiplyScalar(0.76 + n * 0.48 + crag * 0.32 + ledge);
    v.add(cTmp);

    // Final hard clearance check vs track centerline
    const rel = v.clone().sub(center);
    const rComp = rel.dot(right);
    const uComp = rel.dot(up);
    const dist = Math.hypot(rComp, uComp);
    if (dist < 17.5) {
      const push = (17.5 - dist) / Math.max(1e-3, dist);
      v.addScaledVector(right, rComp * push).addScaledVector(up, uComp * push);
    }
    if (v.y > -6.5) v.y = -6.5;
    pos.setXYZ(i, v.x, v.y, v.z);

    // Vertex color & reef attribute data
    const depthNorm = clamp(-v.y / 120.0, 0, 1);
    const coralline = clamp(0.45 + 0.55 * n, 0, 1);
    const ao = clamp(0.45 + 0.55 * crag * (0.58 + 0.42 * clamp(topFactor, -0.5, 1.0)), 0.28, 1.0);
    colors[i * 3] = 0.88 + 0.24 * n;
    colors[i * 3 + 1] = 0.86 + 0.20 * n;
    colors[i * 3 + 2] = 0.86 + 0.16 * n;
    reefData[i * 4] = 0.04;
    reefData[i * 4 + 1] = coralline;
    reefData[i * 4 + 2] = depthNorm;
    reefData[i * 4 + 3] = ao;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aReefData', new THREE.BufferAttribute(reefData, 4));
  geo.computeVertexNormals();

  // Sample attachment hosts DIRECTLY from actual displaced arch vertices & vertex normals (ZERO floating!)
  const coralHosts = [];
  const normAttr = geo.attributes.normal;
  const vPt = new THREE.Vector3();
  const vN = new THREE.Vector3();
  const stepStride = 5;
  for (let i = 0; i < count; i += stepStride) {
    const ringIdx = Math.floor(i / (radialSegs + 1));
    const u = ringIdx / tubeSegs;
    if (u < 0.08 || u > 0.92) continue;
    vPt.fromBufferAttribute(pos, i);
    vN.fromBufferAttribute(normAttr, i);
    if (vPt.y > -7.8) continue;
    // Favor sunlit upper crown, outer flanks, and dramatic side ledges (not direct inner shadow belly)
    if (vN.y < -0.18) continue;
    const rel = vPt.clone().sub(center);
    if (Math.hypot(rel.dot(right), rel.dot(up)) < 17.5) continue;
    if (rng() > 0.46) continue;
    coralHosts.push({ pos: vPt.clone(), normal: vN.clone().normalize(), kind: 'arch', s });
  }

  return { geo, coralHosts };
}

// Build sculpted craggy karst limestone coral bommies resting firmly on sand shelves
function buildBommieGeometry(seedVal, radius, height) {
  const geo = new THREE.SphereGeometry(1, 24, 18);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const reefData = new Float32Array(pos.count * 4);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ny = v.y; // -1 .. +1
    const ang = Math.atan2(v.z, v.x);
    // Irregular natural coral head taper (broader rugged base, craggy stepped summit — no smooth donut!)
    const baseFlare = ny < 0.0 ? 1.0 + Math.abs(ny) * 0.42 : 1.0 - ny * 0.16;
    const crownFlare = ny > 0.35 ? 1.0 + Math.sin((ny - 0.35) * 2.8) * 0.22 : 1.0;
    const n = fbm3(v.x * 2.2 + seedVal * 3.1, ny * 2.6, v.z * 2.2 - seedVal * 1.7, 4);
    const crag = 1.0 - Math.abs(noise3(v.x * 3.8 + seedVal, ny * 3.2, v.z * 3.8));
    const flute = Math.sin(ang * 5 + seedVal + ny * 1.6) * 0.12;
    const radialScale = baseFlare * crownFlare * (0.76 + n * 0.36 + crag * 0.20 + flute);
    const x = v.x * radius * radialScale;
    const z = v.z * radius * radialScale;
    let y = (ny * 0.5 + 0.40) * height;
    if (ny > 0.55) {
      y -= (ny - 0.55) * height * 0.28; // irregular terraced summit
    }
    pos.setXYZ(i, x, y, z);

    const coralline = clamp(0.45 + 0.55 * n, 0, 1);
    const ao = clamp(0.38 + 0.62 * smoothstep(-0.85, 0.72, ny) * (0.68 + 0.32 * crag), 0.28, 1.0);
    colors[i * 3] = 0.90 + n * 0.20;
    colors[i * 3 + 1] = 0.88 + n * 0.16;
    colors[i * 3 + 2] = 0.86 + n * 0.12;
    reefData[i * 4] = ny > 0.58 ? 0.32 : 0.04;
    reefData[i * 4 + 1] = coralline;
    reefData[i * 4 + 2] = 0.3;
    reefData[i * 4 + 3] = ao;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aReefData', new THREE.BufferAttribute(reefData, 4));
  geo.computeVertexNormals();
  return geo;
}

export function buildTerrain({ track, rng, seed }) {
  const group = new THREE.Group();
  group.name = 'coral_terrain';

  const seedOffset = (seed % 997) * 0.13;
  const cache = buildFrameCache(track, 280);
  const sampleTerrain = createTerrainSampler(cache, seedOffset);

  const uniforms = {
    uTime: { value: 0 },
    uShallowTint: { value: new THREE.Color(0x5ae2df) },
    uDeepTint: { value: new THREE.Color(0x0b4c57) }
  };
  const terrainMat = createReefTerrainMaterial(uniforms, { key: 'canyon', roughness: 0.90 });

  // 1. Continuous sculpted limestone seabed & terraced flanking canyon walls
  const segS = 224;
  const segU = 68;
  const vertCount = (segS + 1) * (segU + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const reefData = new Float32Array(vertCount * 4);

  const pFrame = new THREE.Vector3();
  const rVec = new THREE.Vector3();
  const uVec = new THREE.Vector3();
  const wPos = new THREE.Vector3();

  let vi = 0;
  for (let i = 0; i <= segS; i++) {
    const fs = i / segS;
    const s = CORAL_S_START + (CORAL_S_END - CORAL_S_START) * fs;
    cache.interp(s, pFrame, rVec, uVec);

    for (let j = 0; j <= segU; j++) {
      // Non-linear cross-section spacing: dense near channel & inner walls (|r| < 48m), sparser far out
      const u = (j / segU) * 2 - 1; // -1 .. +1
      const sign = u < 0 ? -1 : 1;
      const au = Math.abs(u);
      const r = sign * (au * 0.62 + au * au * 0.38) * HALF_WIDTH;

      const prof = evaluateCanyonProfile(s, r, seedOffset);
      wPos.copy(pFrame).addScaledVector(rVec, r).addScaledVector(uVec, prof.upOffset);

      // Shared organic undulating reef crest cap (zero ruler-flat top edges, strictly below Y = 0!)
      applyOrganicCrestCap(s, r, wPos, seedOffset);

      positions[vi * 3] = wPos.x;
      positions[vi * 3 + 1] = wPos.y;
      positions[vi * 3 + 2] = wPos.z;

      uvs[vi * 2] = fs * 36.0;
      uvs[vi * 2 + 1] = (j / segU) * 12.0;

      const tone = 0.90 + 0.16 * noise2(s * 90 + r * 0.12, r * 0.08);
      colors[vi * 3] = tone;
      colors[vi * 3 + 1] = tone;
      colors[vi * 3 + 2] = tone;

      reefData[vi * 4] = prof.sandWeight;
      reefData[vi * 4 + 1] = prof.corallineWeight;
      reefData[vi * 4 + 2] = clamp(-wPos.y / 120.0, 0, 1);
      reefData[vi * 4 + 3] = prof.crevice;
      vi++;
    }
  }

  const indices = [];
  const stride = segU + 1;
  for (let i = 0; i < segS; i++) {
    for (let j = 0; j < segU; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Right-handed outward (+Y / upward) winding
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }

  const canyonGeo = new THREE.BufferGeometry();
  canyonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  canyonGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  canyonGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  canyonGeo.setAttribute('aReefData', new THREE.BufferAttribute(reefData, 4));
  canyonGeo.setIndex(indices);
  canyonGeo.computeVertexNormals();

  // Verify normals point generally upward (sanity guard)
  const normArr = canyonGeo.attributes.normal.array;
  let nySum = 0;
  for (let i = 0; i < vertCount; i++) nySum += normArr[i * 3 + 1];
  if (nySum < 0) {
    // Flip winding if inverted
    const idx = canyonGeo.index.array;
    for (let k = 0; k < idx.length; k += 3) {
      const tmp = idx[k + 1];
      idx[k + 1] = idx[k + 2];
      idx[k + 2] = tmp;
    }
    canyonGeo.index.needsUpdate = true;
    canyonGeo.computeVertexNormals();
  }

  const canyonMesh = new THREE.Mesh(canyonGeo, terrainMat);
  canyonMesh.name = 'coral_canyon_seabed';
  canyonMesh.receiveShadow = true;
  group.add(canyonMesh);

  // 2. Sculpted natural coral-encrusted limestone arches soaring high above the glass tunnel
  const archSpecs = [
    { s: 0.029, spanHalf: 44, apexUp: 24.5, thickness: 4.4, skew:  5.0, twist:  2.2 },
    { s: 0.056, spanHalf: 42, apexUp: 23.0, thickness: 4.1, skew: -6.0, twist: -2.0 },
    { s: 0.089, spanHalf: 46, apexUp: 25.5, thickness: 4.6, skew:  7.0, twist:  2.8 },
    { s: 0.123, spanHalf: 49, apexUp: 26.5, thickness: 5.0, skew: -5.5, twist:  1.8 },
    { s: 0.155, spanHalf: 43, apexUp: 24.0, thickness: 4.3, skew:  6.0, twist: -2.4 },
    { s: 0.183, spanHalf: 45, apexUp: 25.0, thickness: 4.5, skew: -4.5, twist:  2.0 }
  ];

  const coralHosts = [];
  archSpecs.forEach((spec, idx) => {
    const { geo, coralHosts: archHosts } = buildReefArch(cache, spec, rng);
    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.name = `coral_reef_arch_${idx}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const h of archHosts) coralHosts.push(h);
  });

  // 3. Sculpted multi-tier coral bommies / carbonate reef pinnacles flanking the sandy channel
  const bommieCount = 26;
  const bommieMat = createReefTerrainMaterial(uniforms, { key: 'bommie', roughness: 0.86 });
  for (let b = 0; b < bommieCount; b++) {
    const s = 0.008 + (b / (bommieCount - 1)) * 0.188 + (rng() - 0.5) * 0.005;
    const side = (b % 2 === 0 ? 1 : -1) * (rng() < 0.18 ? -1 : 1);
    const absR = 23.0 + rng() * 20.0;
    const r = side * absR;
    const sample = sampleTerrain(s, r);
    const radius = 3.8 + rng() * 5.2;
    const height = 7.5 + rng() * 14.5;
    // Clamp height so summit stays well underwater (<= -7.5 m) and clear of camera corridor
    const maxH = Math.max(4.0, (-8.0 - sample.pos.y));
    const finalH = Math.min(height, maxH);
    if (finalH < 4.5) continue;

    // Guarantee outer edge clears track centerline >= 16.5 m
    const fCenter = new THREE.Vector3();
    const fRight = new THREE.Vector3();
    const fUp = new THREE.Vector3();
    cache.interp(s, fCenter, fRight, fUp);
    const rel = sample.pos.clone().sub(fCenter);
    const rDist = rel.dot(fRight);
    const uDist = rel.dot(fUp);
    if (Math.hypot(rDist, uDist + finalH * 0.6) < 19.5 + radius * 0.7) continue;

    const geo = buildBommieGeometry(rng() * 50, radius, finalH);
    const mesh = new THREE.Mesh(geo, bommieMat);
    mesh.position.copy(sample.pos).addScaledVector(new THREE.Vector3(0, 1, 0), -1.1);
    mesh.rotation.y = rng() * Math.PI * 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.updateMatrixWorld();
    group.add(mesh);

    // Sample coral attachment hosts DIRECTLY from actual displaced bommie vertices & normals (ZERO floating!)
    const bPos = geo.attributes.position;
    const bNorm = geo.attributes.normal;
    const bQ = mesh.quaternion;
    const vW = new THREE.Vector3();
    const nW = new THREE.Vector3();
    const strideB = 11;
    let added = 0;
    for (let vi = 0; vi < bPos.count && added < 18; vi += strideB) {
      vW.fromBufferAttribute(bPos, vi).applyQuaternion(bQ).add(mesh.position);
      nW.fromBufferAttribute(bNorm, vi).applyQuaternion(bQ).normalize();
      if (vW.y > -7.8 || vW.y < sample.pos.y + 1.0) continue;
      if (nW.y < -0.15) continue;
      if (rng() > 0.55) continue;
      coralHosts.push({ pos: vW.clone(), normal: nW.clone(), kind: nW.y > 0.55 ? 'bommie' : 'bommie_side', s });
      added++;
    }
  }

  // 4. Scattered sculpted limestone reef rubble boulders along sandy channel edges
  const rubbleGeo = buildBommieGeometry(91.3, 1.0, 0.85);
  const rubbleCount = 320;
  const rubbleMesh = new THREE.InstancedMesh(rubbleGeo, bommieMat, rubbleCount);
  rubbleMesh.name = 'coral_sand_rubble';
  rubbleMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placedRubble = 0;
  for (let i = 0; i < rubbleCount * 2 && placedRubble < rubbleCount; i++) {
    const s = CORAL_S_START + 0.015 + rng() * (CORAL_S_END - CORAL_S_START - 0.025);
    const side = rng() < 0.5 ? -1 : 1;
    const r = side * (16.5 + Math.pow(rng(), 0.7) * 32.0);
    const sample = sampleTerrain(s, r);
    if (sample.pos.y > -8.0) continue;
    const sc = 0.65 + rng() * 2.1;
    // Check 3D clearance
    const fCenter = new THREE.Vector3();
    const fRight = new THREE.Vector3();
    const fUp = new THREE.Vector3();
    cache.interp(s, fCenter, fRight, fUp);
    const rel = sample.pos.clone().sub(fCenter);
    if (Math.hypot(rel.dot(fRight), rel.dot(fUp)) < 17.0 + sc * 0.8) continue;

    dummy.position.copy(sample.pos).addScaledVector(sample.normal, -0.25 * sc);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sample.normal);
    dummy.rotateY(rng() * Math.PI * 2);
    dummy.scale.set(sc * (0.8 + rng() * 0.6), sc * (0.45 + rng() * 0.65), sc * (0.8 + rng() * 0.6));
    dummy.updateMatrix();
    rubbleMesh.setMatrixAt(placedRubble, dummy.matrix);
    const tint = 0.82 + rng() * 0.28;
    cTmp.setRGB(tint, tint * (0.95 + rng() * 0.08), tint * (0.92 + rng() * 0.08));
    rubbleMesh.setColorAt(placedRubble, cTmp);
    placedRubble++;
  }
  rubbleMesh.count = placedRubble;
  rubbleMesh.instanceMatrix.needsUpdate = true;
  if (rubbleMesh.instanceColor) rubbleMesh.instanceColor.needsUpdate = true;
  group.add(rubbleMesh);

  return {
    group,
    cache,
    sampleTerrain,
    coralHosts,
    uniforms,
    update(t) {
      uniforms.uTime.value = t;
    },
    stats: {
      canyonVerts: vertCount,
      archCount: archSpecs.length,
      bommieCount,
      rubbleCount: placedRubble
    }
  };
}
