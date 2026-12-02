// ---------------------------------------------------------------------------------------------
// LENS 4: ANIME CEL. Two and three step ramps, inked outlines in a darker shade of the colour
// they surround, hatched shadow edges, big cumulus, sparkling water, speed lines and the odd
// inverted impact frame.
// ---------------------------------------------------------------------------------------------
const ANIME_GLSL = `
${KIT_GEN}
float animeRamp(float x){ return x > 0.58 ? 1.0 : x > 0.26 ? 0.76 : 0.54; }
vec3 animeShadow(vec3 c, float band){ return mix(c * vec3(0.52, 0.56, 0.86), c, smoothstep(0.5, 0.78, band)); }
vec3 animeFog(vec3 col, vec3 wp){
  float d = length((wp - uCamPos) * vec3(1.0, 0.6, 1.0));
  float f = smoothstep(uFogNear * 0.85, uFogFar, d);
  f = floor(f * 4.0 + 0.5) / 4.0;
  return mix(col, mix(uFogColor, vec3(0.78, 0.9, 1.0), 0.25), f);
}
`;

const ANIME = new Lens({
  id: 'anime', name: 'Anime Cel', tagline: 'every frame, hand-inked', ui: 'lens-anime', swatch: ['#ff7a9c', '#7ad0ff', '#fff3c8'], shadows: true, shadowSoft: 0.5,
  async setup(progress) {
    await HDTEX.compile();
    const [t] = await HDTEX.bake(256, [{ style: 10 }], progress);
    this.bake = [t]; this.uniforms.tAlbedo.value = t.texture;
  },
  chunkFrag: `
${GLSL_SHADOW}
${ANIME_GLSL}
${KIT_EDGE}
void main(){
  int wave = WAVE(vFlags), mc = MC(vFlags);
  vec2 uv = vUV;
  vec4 t = texture(tAlbedo, vec3(uv, float(vLayer)));
#ifdef PASS_CUTOUT
  if (t.a < 0.5) discard;
  vec3 albedo = t.rgb * vTint;
#else
  vec3 albedo = t.rgb * mix(vec3(1.0), vTint, wave == 3 ? 1.0 : t.a);
#endif
  float dist = length(uCamPos - vWorld);
  vec3 N = normalize(vNormal);
  float sh = sunShadow(vWorld, N, dist, 0.5);
  float ndl = max(dot(N, uLightDir), 0.0);
  float sky = vLight.x;
  float lum = (ndl * sh * 0.8 + 0.3) * sky * uDay + (1.0 - uDay) * 0.14 * sky;
  float band = animeRamp(clamp(lum * 1.15, 0.0, 1.0));
  vec3 col = albedo * mix(vec3(0.5, 0.54, 0.82), vec3(1.04, 1.0, 0.96), smoothstep(0.5, 0.78, band)) * (0.94 + 0.06 * band);
  col = animeShadow(albedo, band) * (0.62 + 0.38 * band) * mix(vec3(1.0), vec3(1.08, 1.02, 0.92), uDay);
  // hatching along the terminator of the shadow: diagonal ink strokes on the darker band
  float nearShadow = 1.0 - smoothstep(0.0, 0.2, abs(lum - 0.34));
  float hatch = step(0.62, fract((vWorld.x + vWorld.y * 0.7 + vWorld.z) * 5.5));
  col *= 1.0 - hatch * nearShadow * 0.18 * step(band, 0.8);
  // warm block light in two flat steps
  vec3 bl = kitBlockLight(vLight);
  float bli = max(bl.r, max(bl.g, bl.b));
  col = mix(col, albedo * vec3(1.12, 1.0, 0.82) * 1.05, step(0.34, bli) * 0.7 * (1.0 - step(0.8, band)));
  if (bli > 0.62) col = mix(col, albedo * vec3(1.18, 1.05, 0.8), 0.55);
  if (EMISSIVE(vFlags)) col = mix(col, albedo * 1.12, 0.8);
  // crisp pencil seams on block edges
  float seam = kitConvex(uv, 0.03);
  col *= 1.0 - seam * 0.1;
  float alpha = 1.0; float gl = 0.5;
  if (wave == 4) { float c = step(0.55, vnoise(vWorld.xz * 1.6 + uAnimTime * 0.25)); col = mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.7, 0.14), c); }
#ifdef PASS_TRANS
  if (wave == 3) {
    // flat water: two cels of blue, scattered sparkle stars
    vec2 p = vWorld.xz;
    float w = sin(p.x * 1.3 + uAnimTime * 1.2) + sin(p.y * 1.7 - uAnimTime * 0.9) + sin((p.x + p.y) * 0.6 + uAnimTime * 0.5);
    col = mix(vec3(0.20, 0.55, 0.95), vec3(0.45, 0.82, 1.0), step(0.3, w * 0.33 + 0.5 * ndl));
    float crest = step(2.5, w + 0.5 * sin(p.x * 4.0 + p.y * 3.0 + uAnimTime * 2.0));
    col = mix(col, vec3(0.95, 0.98, 1.0), crest * 0.7);
    vec2 sp = floor(p * 5.0); float spk = step(0.985, hash12(sp + floor(uAnimTime * 2.0)));
    vec2 q = fract(p * 5.0) - 0.5; float star = max(smoothstep(0.1, 0.0, abs(q.x)), smoothstep(0.1, 0.0, abs(q.y))) * smoothstep(0.5, 0.0, length(q));
    col += vec3(1.0) * spk * star * 2.0 * (vNormal.y > 0.5 ? 1.0 : 0.0);
    col = animeShadow(col, 0.55 + 0.45 * sky) * (0.7 + 0.3 * sky);
    alpha = 0.8;
  } else alpha = max(t.a, 0.1);
#endif
  col = animeFog(col, vWorld);
  oColor = vec4(col, alpha);
  oNormal = vec4(vNormal * 0.5 + 0.5, alpha < 0.99 ? 1.0 : gl);
}`,
  entityFrag: `
${ANIME_GLSL}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 0.0);
  if (s.alpha < 0.4) discard;
  vec3 N = normalize(vNormal);
  float ndl = max(dot(N, uLightDir), 0.0);
  float lum = (ndl * 0.75 + 0.3) * max(vLight.x * uDay, 0.18) + max(vLight.y, max(vLight.z, vLight.w)) * 0.5;
  float band = animeRamp(clamp(lum * 1.1, 0.0, 1.0));
  vec3 col = animeShadow(s.col, band) * (0.62 + 0.38 * band);
  float rim = pow(1.0 - max(dot(N, normalize(uCamPos - vWorld)), 0.0), 3.0);
  col += step(0.55, rim) * 0.12;
  col = mix(col, s.col * 1.1, s.emis);
  col = mix(col, vec3(1.0), vFx.x * 0.75);
  col = animeFog(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, 0.5);
}`,
  spriteFrag: `
void main(){
  float m = shapeMask(vUv, vShape);
#ifdef ADDITIVE
  oColor = vec4(vCol.rgb, vCol.a * step(0.4, m));
#else
  if (m < 0.4) discard;
  float edge = step(0.4, m) - step(0.62, m);
  vec3 c = mix(vCol.rgb, vCol.rgb * 0.35, edge);
  oColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos))), vCol.a);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
${KIT.skyStars}
// a cumulus puff: a few overlapping discs with a flat shadowed belly
float puffs(vec2 p, float seed){
  float a = 0.0;
  for (int i = 0; i < 5; i++) { vec2 c = vec2(float(i) * 0.55 - 1.1, 0.12 * sin(float(i) * 2.3 + seed)); float r = 0.5 - abs(float(i) - 2.0) * 0.07; a = max(a, 1.0 - smoothstep(r - 0.015, r, length((p - c) * vec2(1.0, 1.35)))); }
  return a * step(-0.02, p.y + 0.28);
}
void main(){
  vec3 d = viewDir(vUv);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon, uSkyTop, smoothstep(0.0, 0.5, h));
  col = floor(col * 14.0 + 0.5) / 14.0;
  if (d.y < 0.0) col = mix(uSkyHorizon, uFogColor, sat(-d.y * 6.0));
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.09);
    float r = length(s.xy);
    if (s.z > 0.0 && uSunVis > 0.05) {
      float core = 1.0 - step(1.0, r);
      float ang = atan(s.y, s.x); float ray = step(0.5, fract(ang * 4.0 / 3.14159)) * step(r, 2.2) * step(1.2, r);
      col = mix(col, vec3(1.0, 0.97, 0.78), (core + ray * 0.12) * uSunVis);
      col += vec3(1.0, 0.85, 0.5) * 0.14 * exp(-r * 0.8) * uSunVis;
    }
    vec3 m = discUV(d, uMoonDir, 0.08);
    if (m.z > 0.0 && uSunVis > 0.05) {
      float disc = 1.0 - step(1.0, length(m.xy));
      float bite = 1.0 - step(1.0, length(m.xy - vec2(0.45, 0.2) * (0.4 + uMoonPhase)));
      col = mix(col, vec3(0.98, 0.96, 0.8), disc * (1.0 - bite * step(0.12, abs(uMoonPhase - 0.5))) * uSunVis);
    }
    if (uStars > 0.01 && d.y > -0.05) { vec3 st = kitStars(d, 0.006, 90.0); col += st * uStars * vec3(1.0, 0.97, 0.85); }
    // cumulus on a distant plane
    if (d.y > 0.02) {
      vec2 p = d.xz / (d.y + 0.18) * 0.5 + vec2(uAnimTime * 0.01, 0.0);
      vec2 cell = floor(p * 0.7); vec2 f = fract(p * 0.7) * 2.0 - 1.0;
      float has = step(0.45 - uRain * 0.25, hash12(cell + 11.0));
      vec2 q = (f + (hash22(cell) - 0.5) * 0.5) * vec2(1.5, 1.0);
      float a = puffs(q * 1.4, hash12(cell)) * has;
      float belly = step(q.y * 1.4, -0.06 + 0.1 * sin(q.x * 3.0));
      vec3 cc = mix(vec3(1.0), vec3(0.78, 0.84, 0.98), belly);
      cc = mix(vec3(0.55, 0.5, 0.75), cc, uDay);
      float edgeL = a - puffs(q * 1.4 * 1.06, hash12(cell)) * has;
      col = mix(col, cc, a * smoothstep(0.02, 0.18, d.y) * 0.96);
      col = mix(col, vec3(0.36, 0.5, 0.78) * (0.4 + 0.6 * uDay), sat(edgeL * 3.0) * smoothstep(0.02, 0.18, d.y) * 0.8);
    }
  } else if (uDim < 1.5) col = uFogColor * (0.85 + 0.15 * step(0.5, vnoise(d.xz * 20.0)));
  else {
    col = mix(vec3(0.05, 0.03, 0.18), vec3(0.22, 0.12, 0.45), sat(1.0 - abs(d.y) * 1.6));
    col += kitStars(d, 0.008, 80.0) * vec3(1.0, 0.95, 0.85);
    vec3 q = normalize(floor(d * 40.0) + 0.5); col += floor(auroraBands(q, uAnimTime) * 6.0) / 6.0 * 1.4;
    col *= 1.0 - uBossDark * 0.85;
  }
  if (uUnderwater > 0.5) col = uFogColor;
  col += uFlash * 0.4;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    const fin = `
out vec4 o;
float strokeNoise(vec2 uv){ return vnoise(uv * 600.0) * 0.5 + 0.5; }
void main(){
  vec2 uv = vUv;
  vec3 col = texture(tColor, uv).rgb;
  vec2 e = edgeInfo(uv, 1.0);
  vec2 e2 = edgeInfo(uv, 1.7);
  float line = max(smoothstep(0.012, 0.04, e.x), smoothstep(0.22, 0.55, e.y)) * 0.95;
  line = max(line, max(smoothstep(0.03, 0.09, e2.x) * 0.45, 0.0) * 0.0);
  // ink takes the hue of what it surrounds, only darker
  vec3 ink = col * vec3(0.24, 0.2, 0.34) + vec3(0.015, 0.0, 0.04);
  col = mix(col, ink, line);
  // posterise the final colours gently to keep cels flat
  col = floor(col * 12.0 + 0.5) / 12.0;
  col = mix(vec3(kitLuma(col)), col, 1.22);
  // speed lines
  vec2 cc = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float sp = clamp((uFx.x - 4.5) * 0.35, 0.0, 1.0) * (0.5 + 0.5 * uFx.y);
  if (sp > 0.01) {
    float ang = atan(cc.y, cc.x); float r = length(cc);
    float lines = step(0.84, hash12(vec2(floor(ang * 70.0), floor(uTime * 20.0)))) * smoothstep(0.34, 0.75, r);
    col = mix(col, vec3(1.0), lines * sp * 0.65);
  }
  // an inverted impact frame, one frame at a time
  if (uFx.z > 0.5) { float l = kitLuma(col); col = vec3(1.0) - vec3(smoothstep(0.35, 0.6, l)) * 0.95 - 0.02; col = mix(col, col.bgr * vec3(1.0, 0.9, 0.8), 0.0); }
  col = mix(col, vec3(1.0, 0.3, 0.35), uFx.w * 0.3);
  col *= 1.0 - 0.18 * smoothstep(0.55, 1.0, length(cc) * 1.25);
  o = vec4(col, 1.0);
}`;
    KIT.makePost(this, [{ name: 'final', frag: fin }]);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
