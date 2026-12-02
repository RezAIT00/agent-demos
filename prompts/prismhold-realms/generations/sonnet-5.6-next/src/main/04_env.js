// ---------------------------------------------------------------------------------------------
// ENVIRONMENT: time of day, moon phases, weather and dimension drive the shared sky uniforms.
// The simulation owns these values; Lenses only read them.
// ---------------------------------------------------------------------------------------------
const DAY_TICKS = 24000; // 20 minutes at 20 ticks per second

const ENV = {
  // computed per frame from the sim state
  apply(state, camera, dimension) {
    const t = state.dayTime; // 0 = sunrise, .25 noon, .5 sunset, .75 midnight
    const a = t * Math.PI * 2;
    const sun = U.uSunDir.value.set(Math.cos(a), Math.sin(a) * 0.94, 0.34 * Math.max(0.35, Math.sin(a)) + 0.12).normalize();
    const moon = U.uMoonDir.value.set(-sun.x, -sun.y, 0.28).normalize();
    const day = PH.smooth(-0.16, 0.22, sun.y);
    const dusk = Math.max(0, 1 - Math.abs(sun.y - 0.03) / 0.3) * PH.smooth(-0.22, -0.02, sun.y);
    const rain = state.rain || 0, storm = state.storm || 0;
    const moonLight = 0.55 + 0.45 * Math.abs(Math.cos(state.moonPhase / 8 * Math.PI * 2));
    U.uDayTime.value = t;
    U.uRain.value = rain; U.uSnowfall.value = state.snowfall || 0; U.uWet.value = state.wetness || 0; U.uSnowCover.value = state.snowCover || 0;
    U.uMoonPhase.value = state.moonPhase / 8;
    U.uFlash.value = state.flash || 0;
    U.uBossDark.value = state.bossDark || 0;
    U.uDim.value = dimension;
    const mix = (out, a1, b1, k) => out.set(a1[0] + (b1[0] - a1[0]) * k, a1[1] + (b1[1] - a1[1]) * k, a1[2] + (b1[2] - a1[2]) * k);
    const top = U.uSkyTop.value, hor = U.uSkyHorizon.value, sc = U.uSunColor.value, as = U.uAmbSky.value, ag = U.uAmbGround.value, fog = U.uFogColor.value;
    if (dimension === 0) {
      mix(top, [0.012, 0.018, 0.045], [0.22, 0.45, 0.86], day);
      mix(hor, [0.035, 0.05, 0.1], [0.66, 0.8, 0.96], day);
      if (dusk > 0) { mix(hor, [hor.x, hor.y, hor.z], [0.98, 0.52, 0.24], dusk * 0.85); mix(top, [top.x, top.y, top.z], [0.24, 0.24, 0.55], dusk * 0.55); }
      const overcast = rain * 0.85;
      if (overcast > 0) { const g = 0.12 + day * 0.42 - storm * 0.18; mix(top, [top.x, top.y, top.z], [g * 0.82, g * 0.88, g], overcast); mix(hor, [hor.x, hor.y, hor.z], [g * 1.04, g * 1.1, g * 1.2], overcast); }
      const sunUp = PH.smooth(-0.06, 0.1, sun.y);
      if (sunUp > 0.001) {
        const warm = PH.smooth(0.0, 0.42, sun.y);
        mix(sc, [1.0, 0.52, 0.2], [1.0, 0.95, 0.86], warm); sc.multiplyScalar(sunUp * (1 - overcast * 0.85));
        U.uLightDir.value.copy(sun);
      } else {
        const mu = PH.smooth(-0.02, 0.2, moon.y);
        sc.set(0.16, 0.22, 0.38).multiplyScalar(mu * moonLight * (1 - overcast * 0.8));
        U.uLightDir.value.copy(moon);
      }
      U.uSunVis.value = 1 - overcast;
      U.uStars.value = (1 - day) * (1 - rain);
      U.uDay.value = (0.16 + 0.1 * moonLight * (1 - day)) * (1 - day) + day * (1 - rain * 0.28 - storm * 0.18);
      mix(as, [0.07, 0.09, 0.17], [0.46, 0.58, 0.82], day);
      mix(ag, [0.025, 0.028, 0.04], [0.3, 0.28, 0.22], day);
      if (dusk > 0) mix(as, [as.x, as.y, as.z], [0.55, 0.42, 0.5], dusk * 0.5);
      fog.copy(hor);
      U.uWaterColor.value.set(0.07, 0.25, 0.42);
    } else if (dimension === 1) {
      top.set(0.12, 0.025, 0.015); hor.set(0.32, 0.085, 0.035); sc.set(0.55, 0.2, 0.08);
      U.uLightDir.value.set(0.25, -0.9, 0.2).normalize(); // lit from the lava below
      U.uSunVis.value = 0; U.uStars.value = 0; U.uDay.value = 0.42;
      as.set(0.42, 0.2, 0.14); ag.set(0.5, 0.2, 0.08);
      fog.set(0.2, 0.052, 0.03);
    } else {
      top.set(0.015, 0.012, 0.05); hor.set(0.09, 0.07, 0.2); sc.set(0.4, 0.42, 0.72);
      U.uLightDir.value.set(0.35, 0.75, -0.45).normalize();
      U.uSunDir.value.set(0.35, 0.75, -0.45).normalize();
      U.uSunVis.value = 0; U.uStars.value = 1; U.uDay.value = 0.62 * (1 - (state.bossDark || 0) * 0.75);
      as.set(0.36, 0.36, 0.66); ag.set(0.22, 0.2, 0.4);
      fog.set(0.055, 0.045, 0.13);
    }
    if (state.flash > 0) { const f = state.flash; top.addScalar(f * 0.5); hor.addScalar(f * 0.55); as.addScalar(f * 0.7); U.uDay.value = Math.min(1.25, U.uDay.value + f * 0.8); }
    const rd = (state.renderDist || 12) * 16;
    U.uRenderDist.value = rd;
    let near = rd * 0.62, far = rd * 0.98;
    if (dimension === 1) { near = Math.min(near, 40); far = Math.min(far, 150); }
    if (rain > 0 && dimension === 0) { near *= 1 - rain * 0.45; far *= 1 - rain * 0.15; }
    if (state.fogScale) { near *= state.fogScale; far *= state.fogScale; }
    U.uFogNear.value = near; U.uFogFar.value = far;
    U.uUnderwater.value = state.underwater || 0;
    if (state.underwater === 1) { U.uFogColor.value.copy(U.uWaterColor.value).multiplyScalar(0.35 + 0.65 * U.uDay.value); U.uFogNear.value = 2; U.uFogFar.value = state.waterClarity || 48; }
    else if (state.underwater === 2) { U.uFogColor.value.set(0.75, 0.22, 0.02); U.uFogNear.value = 0.1; U.uFogFar.value = 4; }
    U.uCamPos.value.copy(camera.position);
  },
};
