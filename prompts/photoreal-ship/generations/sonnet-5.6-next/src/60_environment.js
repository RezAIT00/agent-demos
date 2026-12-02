// ---------------------------------------------------------------------------
// Environment: turns weather + time of day into every light and sky uniform.
// ---------------------------------------------------------------------------
const MOON_SURF = 0.125;  // moonlight on surfaces at full moon (scene units)
const MOON_SKY = 0.026;   // moonlight driving the sky model

const env = {
  sunDir: V3(0, 1, 0), moonDir: V3(0, 1, 0), sunLight: V3(), moonLight: V3(), keyDir: V3(0, 1, 0), keyColor: V3(),
  keyIsBolt: false, sunEl: 0, nightF: 0, duskF: 0,
};
const lum3 = v => 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z;

// flash: {intensity, pos (render space), cloudPos} or null
function applyEnvironment(W, tod, moonPhase, t, flash) {
  sunDirAt(tod, env.sunDir);
  moonDirAt(tod, moonPhase, env.moonDir);
  const sunEl = Math.asin(env.sunDir.y) / DEG;
  env.sunEl = sunEl;
  env.nightF = 1 - smooth(-11, -3, sunEl);
  const sT = atmTransmittanceCPU(env.sunDir, W.haze);
  const mT = atmTransmittanceCPU(env.moonDir, W.haze);
  const oc = 1 - 0.93 * W.overcast;
  env.sunLight.set(sT[0] * SUN_E, sT[1] * SUN_E, sT[2] * SUN_E).multiplyScalar(oc);
  const phaseB = Math.pow(0.5 - 0.5 * Math.cos(moonPhase * TAU), 1.5);
  const moonUp = smooth(-0.03, 0.12, env.moonDir.y);
  env.moonLight.set(0.74 * mT[0], 0.86 * mT[1], 1.14 * mT[2]).multiplyScalar(MOON_SURF * phaseB * moonUp * oc);
  // key light: sun by day, moon by night, a lightning stroke while it flashes
  if (lum3(env.sunLight) > lum3(env.moonLight) * 1.2) { env.keyDir.copy(env.sunDir); env.keyColor.copy(env.sunLight); }
  else { env.keyDir.copy(env.moonDir); env.keyColor.copy(env.moonLight); }
  env.keyIsBolt = false;
  const boltI = flash ? flash.intensity : 0;
  U.uBoltI.value = 0; U.uBoltLight.value.set(0, 0, 0);
  if (boltI > 0.002) {
    const d = V3().copy(flash.pos).sub(V3(0, 12, 0)).normalize();
    U.uBoltDir.value.copy(d);
    const E = V3(0.68, 0.76, 1.0).multiplyScalar(boltI * flash.power);
    U.uBoltLight.value.copy(E);
    U.uBoltPos.value.copy(flash.cloudPos);
    U.uBoltI.value = boltI * flash.cloudPower;
    if (lum3(E) > lum3(env.keyColor) * 1.5) {
      env.keyDir.copy(d); env.keyColor.copy(E); env.keyIsBolt = true;
      U.uBoltLight.value.multiplyScalar(0.35);
    }
  }
  if (env.keyDir.y < 0.02) { env.keyDir.y = 0.02; env.keyDir.normalize(); }
  U.uKeyDir.value.copy(env.keyDir); U.uKeyColor.value.copy(env.keyColor);
  U.uSunDir.value.copy(env.sunDir); U.uMoonDir.value.copy(env.moonDir);
  U.uSunLight.value.copy(env.sunLight); U.uMoonLight.value.copy(env.moonLight);
  U.uSunE.value.set(SUN_E, SUN_E, SUN_E * 0.98);
  U.uMoonE.value.set(0.82, 0.92, 1.16).multiplyScalar(MOON_SKY * phaseB * moonUp);
  // even under storm cloud some light filters down, enough to read the sea against the sky
  U.uNightSky.value.set(0.00060, 0.00092, 0.00170).multiplyScalar(1 + 0.15 * W.overcast);
  U.uSunDiskE.value.set(sT[0], sT[1], sT[2]).multiplyScalar(SUN_E * 85 * (sunEl > -1 ? 1 : 0));
  U.uSunTrans.value.set(sT[0], sT[1], sT[2]);
  U.uMoonTrans.value.set(mT[0], mT[1], mT[2]);
  U.uMoonPhase.value = moonPhase;
  U.uStarVis.value = (1 - smooth(-12, -4.5, sunEl)) * (1 - W.overcast);
  U.uOvercast.value = W.overcast * 0.9;
  // clouds
  U.uCloudP.value.set(W.cloudBase, W.cloudThick, W.cloudCover, W.cloudType);
  U.uCloudP2.value.set(W.cloudDensity, W.overcast, W.cirrus, t);
  const wa = W.windDir * DEG;
  U.uCloudOff.value.set(-t * 11 * Math.cos(wa) + 5200, 0, -t * 11 * Math.sin(wa) + 1400);
  // fog and air
  U.uFog.value.set(3.912 / W.vis, W.fogH, W.fogPatch, W.mist);
  U.uWet.value = W.wet; U.uRain.value = W.rain;
  U.uWindDir.value.set(Math.cos(wa), Math.sin(wa)); U.uWindSpeed.value = W.wind;
  U.uHs.value = Math.hypot(W.seaHs, W.swellHs);
  U.uTime.value = t;
  U.uBiolum.value = (W.biolum || 0) * env.nightF;
}

// light that drives cloud shading (clouds still catch the sun after it sets below the sea)
function cloudLight(W, dirOut, eOut) {
  if (env.sunEl > -7.5) {
    dirOut.copy(env.sunDir); if (dirOut.y < 0.035) { dirOut.y = 0.035; dirOut.normalize(); }
    const lifted = V3(env.sunDir.x, env.sunDir.y + 0.032, env.sunDir.z).normalize();
    const T = atmTransmittanceCPU(lifted, W.haze * 0.5);
    const k = SUN_E * smooth(-7.5, -2.0, env.sunEl);
    eOut.set(T[0] * k, T[1] * k, T[2] * k);
    const m = (1 - smooth(-7.5, -2.0, env.sunEl));
    eOut.addScaledVector(env.moonLight, m * 0.9);
  } else {
    dirOut.copy(env.moonDir); if (dirOut.y < 0.05) { dirOut.y = 0.05; dirOut.normalize(); }
    eOut.copy(env.moonLight).multiplyScalar(0.9);
  }
  eOut.multiplyScalar(1 - 0.45 * W.overcast);
  const grey = smooth(0.25, 0.8, W.overcast) * 0.78;
  const lm = lum3(eOut);
  eOut.set(lerp(eOut.x, lm * 0.92, grey), lerp(eOut.y, lm, grey), lerp(eOut.z, lm * 1.1, grey)).multiplyScalar(1 - 0.25 * grey);
}

// ---------------- exposure and grade -----------------------------------------
const exposureForSun = makeCurve([[-30, 9.5], [-14, 8.4], [-8, 6.2], [-4, 2.9], [-1, 1.25], [2, 0.66], [6, 0.50], [14, 0.40], [30, 0.34], [60, 0.31]]);
function autoExposureEV(W) {
  let e = exposureForSun(env.sunEl);
  e *= 1 + 1.05 * W.overcast * (1 - env.nightF);
  e *= 1 + 1.35 * W.overcast * smooth(7, 30, env.sunEl);
  e *= lerp(1, 0.82, smooth(2000, 300, W.vis) * (1 - env.nightF));
  return e;
}
const GRADES = {
  neutral: { lift: [0, 0, 0], gain: [1, 1, 1], gamma: [1, 1, 1], sat: 1.0, contrast: 1.0 },
  dawn: { lift: [0.004, 0.003, 0.006], gain: [1.04, 1.0, 0.94], gamma: [1, 1, 1], sat: 1.04, contrast: 1.03 },
  day: { lift: [0, 0.001, 0.004], gain: [1.0, 1.0, 1.01], gamma: [1, 1, 1], sat: 1.02, contrast: 1.05 },
  fog: { lift: [0.006, 0.009, 0.011], gain: [0.96, 0.99, 1.0], gamma: [1.02, 1.02, 1.02], sat: 0.82, contrast: 0.99 },
  storm: { lift: [0.0, 0.004, 0.009], gain: [0.93, 0.99, 1.06], gamma: [1.03, 1.03, 1.03], sat: 0.86, contrast: 1.04 },
  night: { lift: [0.001, 0.003, 0.008], gain: [0.93, 0.99, 1.09], gamma: [1.04, 1.04, 1.04], sat: 0.92, contrast: 1.03 },
};
function mixGrade(a, b, t) {
  return { lift: mix3(a.lift, b.lift, t), gain: mix3(a.gain, b.gain, t), gamma: mix3(a.gamma, b.gamma, t), sat: lerp(a.sat, b.sat, t), contrast: lerp(a.contrast, b.contrast, t) };
}
function gradeFor(W) {
  let g = GRADES.day;
  g = mixGrade(g, GRADES.dawn, (1 - smooth(6, 20, Math.abs(env.sunEl - 3))));
  g = mixGrade(g, GRADES.night, env.nightF);
  g = mixGrade(g, GRADES.fog, smooth(2500, 500, W.vis));
  g = mixGrade(g, GRADES.storm, smooth(0.35, 0.85, W.overcast));
  return g;
}
