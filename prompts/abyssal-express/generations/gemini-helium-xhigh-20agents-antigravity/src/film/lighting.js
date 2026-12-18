import * as THREE from 'three';
import { sampleZoneWeights, ENV_CONFIG } from './environment.js';

// Agent 17 — Dynamic Texel-Snapped Lighting Rig, Zone Fills & Train Headlight/Underglow
// Exports: function createLighting({ renderer, scene, track })
// Returns: { update(t, camPos, trainFrame, sunDirection) }

const SHADOW_MAP_SIZE = 4096;
const SHADOW_HALF_EXTENT = 108; // 216 m square coverage centered on active train/camera zone
const SHADOW_TEXEL_WORLD = (SHADOW_HALF_EXTENT * 2) / SHADOW_MAP_SIZE;

const _anchor = new THREE.Vector3();
const _lightFwd = new THREE.Vector3();
const _lightRight = new THREE.Vector3();
const _lightUp = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _fallbackUp = new THREE.Vector3(0, 0, 1);
const _tmp = new THREE.Vector3();
const _tmp2 = new THREE.Vector3();
const _tmpColor = new THREE.Color();

const _sunCol = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGnd = new THREE.Color();
const _rimCol = new THREE.Color();
const _rimDir = new THREE.Vector3();

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
  return t * t * (3 - 2 * t);
};

function blendLinearColor(out, palette, key, w) {
  out.setRGB(0, 0, 0);
  const add = (hex, wt) => {
    if (wt <= 1e-4) return;
    _tmpColor.setHex(hex);
    out.r += _tmpColor.r * wt;
    out.g += _tmpColor.g * wt;
    out.b += _tmpColor.b * wt;
  };
  add(palette.coral[key], w.coral);
  add(palette.kelp[key], w.kelp);
  add(palette.vents[key], w.vents);
  add(palette.leviathan[key], w.leviathan);
  add(palette.ascent[key], w.ascent);
}

const LIGHT_PAL = {
  coral: {
    sunCol: 0xfff0d0, sunInt: 2.35,
    hemiSky: 0x42cce8, hemiGnd: 0x103845, hemiInt: 0.96,
    rimCol: 0x45d8ff, rimInt: 0.48, rimDir: new THREE.Vector3(-0.62, 0.25, -0.74).normalize()
  },
  kelp: {
    sunCol: 0x82ecc6, sunInt: 1.38,
    hemiSky: 0x1b8072, hemiGnd: 0x041a18, hemiInt: 0.62,
    rimCol: 0x2ecfa0, rimInt: 0.46, rimDir: new THREE.Vector3(-0.70, 0.35, -0.62).normalize()
  },
  vents: {
    sunCol: 0x4f7496, sunInt: 0.42,
    hemiSky: 0x1b344d, hemiGnd: 0x9e3410, hemiInt: 0.56,
    // Strong warm volcanic uplight rim from beneath in Zone 3
    rimCol: 0xff5418, rimInt: 1.42, rimDir: new THREE.Vector3(0.28, -0.88, 0.38).normalize()
  },
  leviathan: {
    sunCol: 0x4a74c8, sunInt: 0.25,
    hemiSky: 0x0c1942, hemiGnd: 0x050310, hemiInt: 0.20,
    // Crisp electric cyan/violet rim sculpting train glass & the 260 m Leviathan
    rimCol: 0x30d4ff, rimInt: 1.18, rimDir: new THREE.Vector3(0.74, 0.28, 0.60).normalize()
  },
  ascent: {
    sunCol: 0xffd698, sunInt: 2.15,
    hemiSky: 0x3eb8e0, hemiGnd: 0x08243b, hemiInt: 0.78,
    rimCol: 0xff9a4a, rimInt: 0.62, rimDir: new THREE.Vector3(0.50, 0.65, 0.55).normalize()
  },
  harbor: {
    sunCol: 0xff9a4a, sunInt: 2.85,
    hemiSky: 0x4f72bf, hemiGnd: 0xb85222, hemiInt: 0.68,
    rimCol: 0xff8238, rimInt: 0.72, rimDir: new THREE.Vector3(-0.58, 0.16, -0.78).normalize()
  }
};

export function createLighting({ renderer, scene, track }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const rig = new THREE.Group();
  rig.name = 'abyssal_lighting_rig';
  scene.add(rig);

  // 1) Primary directional sun / key light with crisp 4096x4096 texel-snapped shadow map
  const sunLight = new THREE.DirectionalLight(0xfff3da, 2.55);
  sunLight.name = 'key_sun_light';
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sunLight.shadow.camera.left = -SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.right = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.top = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.bottom = -SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 680;
  sunLight.shadow.bias = -0.00038;
  sunLight.shadow.normalBias = 0.048;
  sunLight.shadow.radius = 2.0;
  rig.add(sunLight, sunLight.target);

  // 2) Zone-driven hemisphere fill light
  const hemiLight = new THREE.HemisphereLight(0x52daf2, 0x16444f, 1.12);
  hemiLight.name = 'zone_hemi_fill';
  rig.add(hemiLight);

  // 3) Secondary directional rim light (volcanic uplight in Vents, cyan/violet in Leviathan, golden bounce in Harbor)
  const rimLight = new THREE.DirectionalLight(0x45d8ff, 0.48);
  rimLight.name = 'zone_rim_light';
  rimLight.castShadow = false;
  rig.add(rimLight, rimLight.target);

  // 4) Train-mounted forward headlight beam (SpotLight) illuminating biomes ahead of the glass nose
  const headlight = new THREE.SpotLight(0xdaf7ff, 0, 215, 0.48, 0.58, 1.32);
  headlight.name = 'train_headlight_spot';
  headlight.castShadow = false;
  rig.add(headlight, headlight.target);

  // Soft close-range headlamp cowl bounce (gentle, avoids milky specular clipping)
  const headlightFill = new THREE.PointLight(0xbef2ff, 0, 38, 1.8);
  headlightFill.name = 'train_headlight_fill';
  rig.add(headlightFill);

  // 5) Twin cyan maglev underglow lights beneath lead & middle cars
  const maglevFront = new THREE.PointLight(0x00e5ff, 0, 28, 1.65);
  maglevFront.name = 'train_maglev_front';
  const maglevRear = new THREE.PointLight(0x00d8ff, 0, 28, 1.65);
  maglevRear.name = 'train_maglev_rear';
  rig.add(maglevFront, maglevRear);

  // 6) Subtle warm interior cabin glow (contrasts gorgeously against cool deep water)
  const cabinWarmth = new THREE.PointLight(0xffbd70, 0, 22, 1.85);
  cabinWarmth.name = 'train_cabin_warmth';
  rig.add(cabinWarmth);

  // 7) Zone-activated local geothermal volcanic uplight (Zone 3)
  const ventsUplight = new THREE.PointLight(0xff5a18, 0, 230, 1.35);
  ventsUplight.name = 'vents_geothermal_uplight';
  rig.add(ventsUplight);

  // 8) Zone-activated electric violet-cyan rim fill (Zone 4 — sculpts Leviathan & monoliths)
  const leviathanFill = new THREE.PointLight(0x5282ff, 0, 210, 1.4);
  leviathanFill.name = 'leviathan_bio_rim';
  rig.add(leviathanFill);

  const _harborSunCol = new THREE.Color(LIGHT_PAL.harbor.sunCol);
  const _harborHemiSky = new THREE.Color(LIGHT_PAL.harbor.hemiSky);
  const _harborHemiGnd = new THREE.Color(LIGHT_PAL.harbor.hemiGnd);
  const _harborRimCol = new THREE.Color(LIGHT_PAL.harbor.rimCol);
  const _violetRim = new THREE.Color(0x904eff);

  function update(t, camPos, trainFrame, sunDirection) {
    const f = trainFrame || (track ? track.getFrame(track.trainS(t)) : null);
    const s = f ? f.s : clamp01(t / 45.0);
    const camY = camPos ? camPos.y : (f ? f.pos.y : -30);
    const sunDir = sunDirection || ENV_CONFIG.sunCoral;

    const w = sampleZoneWeights(s, camY);

    // Compute shadow anchor slightly ahead of the train (or blending toward camera when wide)
    if (f) {
      _anchor.copy(f.pos).addScaledVector(f.tangent, 16.0);
      if (camPos) _anchor.lerp(camPos, 0.16);
    } else if (camPos) {
      _anchor.copy(camPos);
    } else {
      _anchor.set(0, -30, 0);
    }

    // Build orthonormal basis aligned with sunDirection and snap shadow target to exact texel grid
    _lightFwd.copy(sunDir).normalize();
    const refUp = Math.abs(_lightFwd.dot(_worldUp)) > 0.96 ? _fallbackUp : _worldUp;
    _lightRight.crossVectors(refUp, _lightFwd).normalize();
    _lightUp.crossVectors(_lightFwd, _lightRight).normalize();

    const projR = Math.round(_anchor.dot(_lightRight) / SHADOW_TEXEL_WORLD) * SHADOW_TEXEL_WORLD;
    const projU = Math.round(_anchor.dot(_lightUp) / SHADOW_TEXEL_WORLD) * SHADOW_TEXEL_WORLD;
    const projF = _anchor.dot(_lightFwd);

    sunLight.target.position
      .set(0, 0, 0)
      .addScaledVector(_lightRight, projR)
      .addScaledVector(_lightUp, projU)
      .addScaledVector(_lightFwd, projF);
    sunLight.position.copy(sunLight.target.position).addScaledVector(_lightFwd, 290.0);

    // Sun key color & intensity
    blendLinearColor(_sunCol, LIGHT_PAL, 'sunCol', w);
    let sunInt =
      LIGHT_PAL.coral.sunInt * w.coral +
      LIGHT_PAL.kelp.sunInt * w.kelp +
      LIGHT_PAL.vents.sunInt * w.vents +
      LIGHT_PAL.leviathan.sunInt * w.leviathan +
      LIGHT_PAL.ascent.sunInt * w.ascent;
    _sunCol.lerp(_harborSunCol, w.aboveMix);
    sunInt = lerp(sunInt, LIGHT_PAL.harbor.sunInt, w.aboveMix);
    // Boost ascent lighting dramatically as the train breaks through the sunlit surface wave crest
    if (w.ascent > 0.01 && camY < 0) {
      sunInt *= lerp(0.55, 1.15, smoothstep(-140, -2, camY));
    }
    sunLight.color.copy(_sunCol);
    sunLight.intensity = sunInt;

    // Hemisphere fill
    blendLinearColor(_hemiSky, LIGHT_PAL, 'hemiSky', w);
    blendLinearColor(_hemiGnd, LIGHT_PAL, 'hemiGnd', w);
    let hemiInt =
      LIGHT_PAL.coral.hemiInt * w.coral +
      LIGHT_PAL.kelp.hemiInt * w.kelp +
      LIGHT_PAL.vents.hemiInt * w.vents +
      LIGHT_PAL.leviathan.hemiInt * w.leviathan +
      LIGHT_PAL.ascent.hemiInt * w.ascent;
    _hemiSky.lerp(_harborHemiSky, w.aboveMix);
    _hemiGnd.lerp(_harborHemiGnd, w.aboveMix);
    hemiInt = lerp(hemiInt, LIGHT_PAL.harbor.hemiInt, w.aboveMix);
    hemiLight.color.copy(_hemiSky);
    hemiLight.groundColor.copy(_hemiGnd);
    hemiLight.intensity = hemiInt;

    // Secondary rim directional light (opposite fill / geothermal under-rim / electric cyan-violet rim)
    blendLinearColor(_rimCol, LIGHT_PAL, 'rimCol', w);
    // Subtle cyan <-> violet shimmer strictly in Leviathan trench
    if (w.leviathan > 0.05) {
      const bioPulse = 0.5 + 0.5 * Math.sin(t * 0.55);
      _rimCol.lerp(_violetRim, w.leviathan * bioPulse * 0.42);
    }
    let rimInt =
      LIGHT_PAL.coral.rimInt * w.coral +
      LIGHT_PAL.kelp.rimInt * w.kelp +
      LIGHT_PAL.vents.rimInt * w.vents +
      LIGHT_PAL.leviathan.rimInt * w.leviathan +
      LIGHT_PAL.ascent.rimInt * w.ascent;
    _rimCol.lerp(_harborRimCol, w.aboveMix);
    rimInt = lerp(rimInt, LIGHT_PAL.harbor.rimInt, w.aboveMix);

    _rimDir.set(0, 0, 0)
      .addScaledVector(LIGHT_PAL.coral.rimDir, w.coral)
      .addScaledVector(LIGHT_PAL.kelp.rimDir, w.kelp)
      .addScaledVector(LIGHT_PAL.vents.rimDir, w.vents)
      .addScaledVector(LIGHT_PAL.leviathan.rimDir, w.leviathan)
      .addScaledVector(LIGHT_PAL.ascent.rimDir, w.ascent);
    if (_rimDir.lengthSq() < 1e-6) _rimDir.copy(LIGHT_PAL.coral.rimDir);
    _rimDir.normalize().lerp(LIGHT_PAL.harbor.rimDir, w.aboveMix).normalize();

    rimLight.color.copy(_rimCol);
    rimLight.intensity = rimInt;
    rimLight.target.position.copy(_anchor);
    rimLight.position.copy(_anchor).addScaledVector(_rimDir, 180.0);

    // Train-mounted dynamic headlight beam, cyan maglev underglow & warm cabin glow
    if (f) {
      const darkBoost = clamp01(w.vents * 0.88 + w.leviathan * 1.15 + w.kelp * 0.42 + w.coral * 0.16 + w.ascent * 0.48) * (1.0 - w.aboveMix * 0.92);

      // Lead nose tip is at +16.0 m along tangent, belt/headlamps around up = -2.0 m
      headlight.position
        .copy(f.pos)
        .addScaledVector(f.tangent, 15.8)
        .addScaledVector(f.up, -2.0);
      headlight.target.position
        .copy(f.pos)
        .addScaledVector(f.tangent, 96.0)
        .addScaledVector(f.up, -5.2);
      headlight.intensity = lerp(4.0, 125.0, darkBoost);

      headlightFill.position
        .copy(f.pos)
        .addScaledVector(f.tangent, 19.5)
        .addScaledVector(f.up, -1.5);
      headlightFill.intensity = lerp(0.5, 16.0, darkBoost);

      // Twin electric-cyan maglev underglow lights beneath lead & middle cars
      const glowMult = lerp(1.0, 0.35, w.aboveMix);
      const pulse = 0.92 + 0.08 * Math.sin(t * 7.5);
      maglevFront.position
        .copy(f.pos)
        .addScaledVector(f.tangent, 2.0)
        .addScaledVector(f.up, -3.75);
      maglevFront.intensity = (12.0 + 16.0 * darkBoost) * glowMult * pulse;

      // Sample slightly behind lead car along curved track for mid-train underglow
      const rearFrame = track ? track.getFrame(Math.max(0.001, s - 0.006)) : f;
      maglevRear.position
        .copy(rearFrame.pos)
        .addScaledVector(rearFrame.up, -3.75);
      maglevRear.intensity = (10.0 + 14.0 * darkBoost) * glowMult * pulse;

      // Subtle warm amber-gold interior life visible through panoramic glass dome
      cabinWarmth.position
        .copy(f.pos)
        .addScaledVector(f.tangent, -2.0)
        .addScaledVector(f.up, -1.6);
      cabinWarmth.intensity = (7.5 + 8.5 * darkBoost) * lerp(1.0, 0.55, w.aboveMix);

      // Local geothermal volcanic uplight roving below the trench floor in Zone 3
      if (w.vents > 0.01) {
        const flicker = 0.86 + 0.14 * Math.sin(t * 2.9) * Math.cos(t * 1.7 + 0.8);
        ventsUplight.color.setHex(0xff4f14);
        ventsUplight.position
          .copy(f.pos)
          .addScaledVector(f.tangent, 38.0)
          .addScaledVector(f.right, Math.sin(t * 0.45) * 28.0);
        ventsUplight.position.y -= 48.0;
        ventsUplight.intensity = 260.0 * w.vents * flicker * (1.0 - w.aboveMix);
      } else {
        ventsUplight.intensity = 0;
      }

      // Electric cyan-violet abyssal accent sculpted across Leviathan & monoliths in Zone 4
      if (w.leviathan > 0.01) {
        const shift = Math.sin(t * 0.42);
        leviathanFill.color.setHex(0x30d4ff).lerp(_violetRim, 0.5 + 0.5 * shift);
        _tmp2
          .copy(f.pos)
          .addScaledVector(f.tangent, 62.0)
          .addScaledVector(f.right, -52.0 + Math.cos(t * 0.31) * 32.0)
          .addScaledVector(f.up, 28.0);
        leviathanFill.position.copy(_tmp2);
        leviathanFill.intensity = 145.0 * w.leviathan * (1.0 - w.aboveMix);
      } else {
        leviathanFill.intensity = 0;
      }
    }
  }

  return {
    update,
    lights: {
      sunLight,
      hemiLight,
      rimLight,
      headlight,
      headlightFill,
      maglevFront,
      maglevRear,
      cabinWarmth,
      ventsUplight,
      leviathanFill
    }
  };
}
