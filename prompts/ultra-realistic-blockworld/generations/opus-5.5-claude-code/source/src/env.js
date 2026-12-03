// ===================== env: time of day, sun & moon, ambient, weather state, grading =====================
const SUN_I = 8.0;
const ENV = {
  time: 0.32, daySeconds: 1200, timeScale: 1, day: 0,
  sunDir: V3(), moonDir: V3(), lightDir: V3(), lightCol: V3(),
  rain: 0, storm: 0, snow: 0, coverage: 0.42, wind: new THREE.Vector2(1, 0.3).normalize(), windStr: 0.5, windOff: new THREE.Vector2(),
  lightning: 0, bolt: null, lastAtm: -1, atm: null, atmMoon: null, haze: 0.1, fogDensity: 0.0008,
  weatherTarget: { rain: 0, storm: 0, coverage: 0.42 }, weatherTimer: 240, frozen: false, bounce: V3(0.3, 0.25, 0.2), groundAlbedo: [0.3, 0.27, 0.22],
};
function sunFromTime(t, out) { const th = (t - 0.25) * Math.PI * 2; const lat = 0.42; out.set(Math.cos(th), Math.sin(th) * Math.cos(lat), Math.sin(th) * Math.sin(lat) + 0.05).normalize(); const a = ENV.sunAz || 0; if (a) { const c = Math.cos(a), s = Math.sin(a); out.set(out.x * c - out.z * s, out.y, out.x * s + out.z * c); } return out; }
function updateEnv(dt, camPos, opts = {}) {
  if (!ENV.frozen && !opts.fixed) { ENV.time += dt * ENV.timeScale / ENV.daySeconds; if (ENV.time >= 1) { ENV.time -= 1; ENV.day++; } }
  sunFromTime(ENV.time, ENV.sunDir);
  ENV.moonDir.set(-ENV.sunDir.x, -ENV.sunDir.y, -ENV.sunDir.z + 0.15).normalize();
  const sy = ENV.sunDir.y;
  // atmosphere evaluation (CPU) for sun colour & sky irradiance — refresh when the sun moved
  const camH = Math.max(0.002, (camPos.y - SEA) / 1000 + 0.05);
  const key = Math.round(ENV.time * 4000) + Math.round(ENV.haze * 100) * 100000;
  if (key !== ENV.lastAtm || opts.forceAtm) {
    ENV.lastAtm = key;
    ENV.atm = ATM.eval([ENV.sunDir.x, ENV.sunDir.y, ENV.sunDir.z], camH, ENV.haze);
    ENV.atmMoon = ATM.eval([ENV.moonDir.x, ENV.moonDir.y, ENV.moonDir.z], camH, ENV.haze);
  }
  const a = ENV.atm, am = ENV.atmMoon;
  const MOON_K = 0.0022;
  const sunF = smoothstep(-0.035, 0.03, sy), moonF = smoothstep(-0.02, -0.12, sy) * smoothstep(-0.05, 0.05, ENV.moonDir.y);
  const storm = ENV.storm, overcast = clamp(Math.max(ENV.coverage - 0.45, 0) * 1.6 + storm * 0.7 + ENV.rain * 0.35, 0, 0.92);
  if (sy > -0.04) { ENV.lightDir.copy(ENV.sunDir); ENV.lightCol.set(a.sun[0], a.sun[1], a.sun[2]).multiplyScalar(SUN_I * sunF * (1 - overcast * 0.85)); }
  else { ENV.lightDir.copy(ENV.moonDir); ENV.lightCol.set(am.sun[0] * 0.8, am.sun[1] * 0.9, am.sun[2] * 1.15).multiplyScalar(SUN_I * MOON_K * moonF * 6 * (1 - overcast * 0.8)); }
  const skyUp = V3(a.up[0], a.up[1], a.up[2]).multiplyScalar(SUN_I).add(V3(am.up[0], am.up[1], am.up[2]).multiplyScalar(SUN_I * MOON_K * 6));
  const skyHor = V3(a.hor[0], a.hor[1], a.hor[2]).multiplyScalar(SUN_I).add(V3(am.hor[0], am.hor[1], am.hor[2]).multiplyScalar(SUN_I * MOON_K * 6));
  const starFloor = V3(0.0009, 0.0011, 0.0018);
  skyUp.add(starFloor); skyHor.add(starFloor);
  // overcast: flatten towards grey, keep energy partly
  const grey = (skyUp.x + skyUp.y + skyUp.z) / 3;
  skyUp.lerp(V3(grey, grey, grey * 1.05).multiplyScalar(0.9 + ENV.lightCol.length() * 0.02), overcast * 0.7);
  const greyH = (skyHor.x + skyHor.y + skyHor.z) / 3; skyHor.lerp(V3(greyH, greyH, greyH * 1.04), overcast * 0.7);
  // add the occluded direct sun as diffuse sky light when overcast
  skyUp.addScaledVector(V3(a.sun[0], a.sun[1], a.sun[2]), SUN_I * sunF * overcast * 0.12 * Math.max(sy, 0));
  const g = ENV.groundAlbedo;
  const sunIrr = ENV.lightCol.clone().multiplyScalar(Math.max(ENV.lightDir.y, 0));
  const skyDown = V3(g[0], g[1], g[2]).multiply(sunIrr.clone().add(skyUp)).multiplyScalar(0.3);
  ENV.bounce.copy(V3(g[0], g[1], g[2]).multiply(sunIrr)).multiplyScalar(0.12);
  U.uSunDir.value.copy(ENV.sunDir); U.uLightDir.value.copy(ENV.lightDir); U.uLightCol.value.copy(ENV.lightCol);
  U.uSkyUp.value.copy(skyUp); U.uSkyHor.value.copy(skyHor); U.uSkyDown.value.copy(skyDown); U.uBounce.value.copy(ENV.bounce);
  U.uNight.value = 1 - sunF;
  // wind & weather
  ENV.windStr = clamp(0.35 + ENV.storm * 0.9 + ENV.rain * 0.3 + Math.sin(G.t * 0.05) * 0.1, 0, 1.4);
  U.uWind.value.set(ENV.wind.x, ENV.wind.y, ENV.windStr, 0);
  if (!opts.fixed) ENV.windOff.addScaledVector(ENV.wind, dt * (8 + ENV.windStr * 14));
  U.uWet.value = ENV.wetness || 0;
  U.uCloudShadow.value.set(0, 0, clamp(ENV.coverage + ENV.storm * 0.4, 0, 1), 0.75 + ENV.storm * 0.2);
  U.uCloudOff.value.set(ENV.windOff.x * 0.00035, ENV.windOff.y * 0.00035);
  U.uLightning.value = ENV.lightning;
  U.uWaveAmp.value = 0.7 + ENV.storm * 1.4 + ENV.windStr * 0.3;
  // sky & fog
  const R = RENDER_;
  R.moonDir = ENV.moonDir;
  R.sky.uSunK.value = SUN_I * (1 - overcast * 0.7);
  R.sky.uMoonK.value = MOON_K * 6;
  R.sky.uStarK.value = smoothstep(0.02, -0.18, sy) * (1 - overcast);
  R.sky.haze.value = Math.min(0.55, ENV.haze + overcast * 0.25 + ENV.rain * 0.15);
  const cu = R.cloudU;
  cu.uCoverage.value = clamp(ENV.coverage + ENV.storm * 0.35 + ENV.rain * 0.15, 0, 0.97); cu.uStorm.value = ENV.storm; cu.uWindOff.value.copy(ENV.windOff); cu.uCloudTime.value = G.t;
  cu.uLightC.value.copy(ENV.lightCol).multiplyScalar(1 / (1 - overcast * 0.85 + 1e-3) * (sy > -0.04 ? 1 : 1));
  cu.uAmbTop.value.copy(skyUp).multiplyScalar(0.9); cu.uAmbBot.value.copy(skyHor).multiplyScalar(0.35 * (1 - ENV.storm * 0.6)).add(skyDown.clone().multiplyScalar(0.5));
  cu.uBolt.value = ENV.lightning > 0.05 && ENV.bolt ? ENV.lightning : 0; if (ENV.bolt) cu.uBoltPos.value.copy(ENV.bolt.cloudPos);
  const fu = R.fogU; fu.uFogDensity.value = ENV.fogDensity * (1 + ENV.rain * 1.1 + storm * 0.7) + (sy < 0.15 && sy > -0.1 ? 0.0006 * Math.max(0, 1 - Math.abs(sy - 0.03) * 8) : 0);
  // colour grading per time of day
  const gr = R.grade; const golden = Math.exp(-Math.pow((sy - 0.08) / 0.12, 2)); const night = smoothstep(0.0, -0.2, sy);
  gr.sat = 1.06 + golden * 0.1 - night * 0.35 - overcast * 0.12; gr.contrast = 1.02 + golden * 0.04 - overcast * 0.03;
  gr.temp = golden * 0.35 - night * 0.55 - overcast * 0.45; if (ENV.storm > 0.3) gr.sat -= 0.12 * ENV.storm;
  gr.lift.set(0.004, 0.005, 0.008).multiplyScalar(1 + night * 2); gr.gain.set(1, 1, 1);
}
