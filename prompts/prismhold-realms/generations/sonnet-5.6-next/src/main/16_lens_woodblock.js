// ---------------------------------------------------------------------------------------------
// LENS 7: WOODBLOCK. A handful of flat inks on cream washi, black keylines cut with a knife,
// woodgrain printed through the colour, bokashi skies, waves that end in claws of foam,
// straight lines of rain and bands of mist.
// ---------------------------------------------------------------------------------------------
const WB_GLSL = `
${KIT_GEN}
const vec3 WASHI = vec3(0.93, 0.89, 0.78);
const vec3 INK_BLACK = vec3(0.07, 0.065, 0.09);
vec3 wbInk(vec3 c, float shade){
  // snap towards a small set of printed inks: indigo, vermilion, ochre, moss, plum, slate
  vec3 inks[6] = vec3[6](vec3(0.11, 0.22, 0.44), vec3(0.78, 0.2, 0.14), vec3(0.8, 0.6, 0.22), vec3(0.34, 0.5, 0.3), vec3(0.45, 0.22, 0.34), vec3(0.42, 0.46, 0.5));
  vec3 best = inks[0]; float bd = 9.0;
  for (int i = 0; i < 6; i++) { float d = distance(c, inks[i]); if (d < bd) { bd = d; best = inks[i]; } }
  vec3 snapped = mix(c, best, 0.62);
  return mix(snapped * (0.55 + 0.45 * shade), WASHI, 0.04);
}
float wbGrain(vec3 wp, vec3 n){
  vec2 q = abs(n.y) > 0.5 ? wp.xz : (abs(n.x) > 0.5 ? wp.zy : wp.xy);
  return 0.5 + 0.5 * sin((q.y * 26.0 + vnoise(q * vec2(1.5, 8.0)) * 6.0));
}
vec3 wbFog(vec3 col, vec3 wp){
  float d = length(wp - uCamPos);
  float f = smoothstep(uFogNear * 0.7, uFogFar, d);
  f = floor(f * 3.0 + 0.5) / 3.0;
  return mix(col, mix(uFogColor, WASHI, 0.6), f * 0.85);
}
`;

const WOODBLOCK = new Lens({
  id: 'woodblock', name: 'Woodblock', tagline: 'carved, inked, pressed', ui: 'lens-woodblock', swatch: ['#c8321e', '#1c3a70', '#eee2c2'], shadows: true, shadowSoft: 0.8, vertex: `
vec3 lensDeform(vec3 wp, vec3 n, int wave, float hash){
  if (wave == 3) {
    float A = 0.12 + uRain * 1.9;
    float k = sin(wp.x * 0.33 + uAnimTime * 1.1) * 0.6 + sin(wp.z * 0.27 - uAnimTime * 0.9 + wp.x * 0.11) * 0.5 + sin((wp.x + wp.z) * 0.6 + uAnimTime * 1.9) * 0.2;
    float sw = sin(wp.x * 0.15 + uAnimTime * 0.5) * 0.5 + 0.5;
    wp.y += (k * A * (0.5 + sw)) * (n.y > 0.5 ? 1.0 : 0.0);
  }
  return wp;
}
vec4 lensClip(vec4 c){ return c; }
`,
  async setup(progress) {
    await HDTEX.compile();
    const [t] = await HDTEX.bake(256, [{ style: 14 }], progress);
    this.bake = [t]; this.uniforms.tAlbedo.value = t.texture;
  },
  chunkFrag: `
${GLSL_SHADOW}
${WB_GLSL}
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
  vec3 N = normalize(vNormal);
  float dist = length(uCamPos - vWorld);
  float sh = sunShadow(vWorld, N, dist, 0.8);
  float ndl = max(dot(N, uLightDir), 0.0);
  float lum = (ndl * sh * 0.75 + 0.28) * max(vLight.x * uDay, 0.2);
  float shade = lum > 0.5 ? 1.0 : lum > 0.24 ? 0.82 : 0.62;
  vec3 col = wbInk(albedo, shade);
  // the grain of the block shows through the flat ink
  float gr = wbGrain(vWorld, N);
  col *= 0.93 + gr * 0.1 * (shade < 0.9 ? 1.4 : 1.0);
  vec3 bl = kitBlockLight(vLight);
  if (max(bl.r, max(bl.g, bl.b)) > 0.45) col = mix(col, vec3(0.9, 0.7, 0.28) * (0.8 + 0.2 * gr), 0.35);
  float line = kitConvex(uv, 0.045);
  col = mix(col, INK_BLACK, line * 0.8);
  if (EMISSIVE(vFlags)) col = mix(col, vec3(0.95, 0.55, 0.15), 0.6);
  float alpha = 1.0;
  if (wave == 4) { float c = step(0.5, vnoise(vWorld.xz * 1.1 + uAnimTime * 0.15)); col = mix(vec3(0.78, 0.2, 0.12), vec3(0.95, 0.55, 0.15), c); col = mix(col, INK_BLACK, step(0.9, vnoise(vWorld.xz * 2.5 - uAnimTime * 0.1))); }
#ifdef PASS_TRANS
  if (wave == 3) {
    // wave lines that curl into claws of foam at the crests
    vec2 p = vWorld.xz * 0.9 + vec2(uAnimTime * 0.25, 0.0);
    float ph = p.x * 1.4 + sin(p.y * 0.9 + uAnimTime * 0.4) * 1.2 + vnoise(p) * 2.0;
    float band = fract(ph);
    float lines = smoothstep(0.0, 0.05, abs(band - 0.5) - 0.04);
    vec3 sea = mix(vec3(0.1, 0.22, 0.46), vec3(0.2, 0.4, 0.62), step(0.5, band));
    float crest = smoothstep(0.88, 0.97, band) * step(0.55, vnoise(p * 3.0 + 4.0));
    float claw = step(0.7, vnoise(vec2(p.x * 5.0 + floor(ph) * 3.0, p.y * 4.0)));
    col = mix(sea, vec3(0.95, 0.93, 0.86), crest * claw);
    col = mix(col, INK_BLACK, (1.0 - lines) * 0.5 * step(0.7, vnoise(p * 2.0)));
    col *= 0.96 + 0.04 * gr;
    alpha = 0.92;
  } else alpha = max(t.a, 0.1);
#endif
  col = wbFog(col, vWorld);
  oColor = vec4(col, alpha);
  oNormal = vec4(N * 0.5 + 0.5, alpha < 0.99 ? 1.0 : 0.5);
}`,
  entityFrag: `
${WB_GLSL}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 0.0);
  if (s.alpha < 0.4) discard;
  vec3 N = normalize(vNormal);
  float lum = (max(dot(N, uLightDir), 0.0) * 0.7 + 0.3) * max(vLight.x * uDay, 0.25) + max(vLight.y, max(vLight.z, vLight.w)) * 0.4;
  float shade = lum > 0.5 ? 1.0 : lum > 0.24 ? 0.82 : 0.62;
  vec3 col = wbInk(s.col, shade);
  col *= 0.94 + wbGrain(vWorld, N) * 0.09;
  vec2 e = min(vFaceUV, 1.0 - vFaceUV) * vFaceSize;
  col = mix(col, INK_BLACK, (1.0 - smoothstep(0.02, 0.05, min(e.x, e.y))) * 0.85);
  col = mix(col, vec3(0.95, 0.55, 0.15), s.emis * 0.7);
  col = mix(col, vec3(0.85, 0.2, 0.15), vFx.x * 0.6);
  col = wbFog(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, 0.5);
}`,
  spriteFrag: `
void main(){
  float m = step(0.45, shapeMask(vUv, vShape));
#ifdef ADDITIVE
  oColor = vec4(mix(vCol.rgb, vec3(0.95, 0.75, 0.3), 0.3), vCol.a * m * 0.9);
#else
  if (m < 0.5) discard;
  vec3 c = mix(vCol.rgb, vec3(0.93, 0.89, 0.78), 0.2) * mix(0.55, 1.0, clamp(vLit, 0.0, 1.0));
  oColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos))), vCol.a);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
${KIT_GEN}
${KIT.skyStars}
void main(){
  vec3 d = viewDir(vUv);
  float h = clamp(d.y, 0.0, 1.0);
  // bokashi: ink graded from the horizon upward through dithered steps
  float g = h + (hash12(floor(gl_FragCoord.xy / 3.0)) - 0.5) * 0.06;
  vec3 hor = mix(vec3(0.95, 0.7, 0.45), uSkyHorizon * vec3(1.0, 0.92, 0.8), uDay), top = mix(vec3(0.08, 0.14, 0.32), vec3(0.15, 0.3, 0.55), uDay);
  vec3 col = hor;
  col = mix(col, vec3(0.86, 0.62, 0.5), step(0.08, g));
  col = mix(col, vec3(0.4, 0.5, 0.62), step(0.26, g));
  col = mix(col, top, step(0.5, g));
  if (d.y < 0.0) col = mix(hor, uFogColor, sat(-d.y * 5.0));
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.085);
    if (s.z > 0.0 && uSunVis > 0.05) { float r = length(s.xy); col = mix(col, vec3(0.82, 0.18, 0.12), (1.0 - step(1.0, r)) * uSunVis); }
    vec3 m = discUV(d, uMoonDir, 0.07);
    if (m.z > 0.0 && uSunVis > 0.05 && length(m.xy) < 1.0) col = mix(col, vec3(0.95, 0.92, 0.8), uSunVis);
    if (uStars > 0.01 && d.y > -0.05) col = mix(col, vec3(0.95, 0.9, 0.75), kitStars(d, 0.003, 70.0).x * uStars);
    // flat bands of cloud with scalloped edges
    if (d.y > 0.02) {
      float band = floor(d.y * 9.0); float f = fract(d.y * 9.0);
      float sc = sin(d.x * 18.0 / max(d.y, 0.15) * 0.25 + band * 2.7 + uAnimTime * 0.03) * 0.5 + 0.5;
      float mask = step(0.55 - uRain * 0.2, vnoise(vec2(band * 5.1, floor(d.x * 5.0 + uAnimTime * 0.01))) ) * step(f, 0.18 + 0.5 * sc * sc) * step(0.15, f);
      col = mix(col, vec3(0.96, 0.93, 0.85), mask * smoothstep(0.02, 0.2, d.y));
    }
  } else if (uDim < 1.5) col = mix(uFogColor, vec3(0.9, 0.45, 0.2), 0.4);
  else { col = mix(vec3(0.08, 0.1, 0.25), vec3(0.3, 0.3, 0.55), sat(1.0 - abs(d.y) * 1.5)); col += kitStars(d, 0.004, 80.0); col *= 1.0 - uBossDark * 0.8; }
  if (uUnderwater > 0.5) col = uFogColor;
  col += uFlash * 0.3;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    const fin = `
out vec4 o;
const vec3 WASHI = vec3(0.93, 0.89, 0.78);
const vec3 INK_BLACK = vec3(0.07, 0.065, 0.09);
void main(){
  vec2 uv = vUv; vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  // misregistration: each ink plate lands a hair off
  vec3 col = vec3(texture(tColor, uv + vec2(0.0007, 0.0)).r, texture(tColor, uv).g, texture(tColor, uv - vec2(0.0007, 0.0006)).b);
  // bands of mist in the distance
  float d = linD(uv); if (isSky(uv)) d = 4000.0;
  float mistBand = step(0.5, fract(uv.y * 7.0 + vnoise(vec2(uv.x * 3.0, 4.0)) * 0.6));
  float far = smoothstep(80.0, 260.0, d) * (isSky(uv) ? 0.0 : 1.0);
  col = mix(col, mix(WASHI, vec3(0.8, 0.84, 0.86), 0.4), far * (0.35 + 0.35 * mistBand));
  // keylines
  vec2 e = edgeInfo(uv, 1.0);
  float line = max(smoothstep(0.015, 0.05, e.x), smoothstep(0.35, 0.8, e.y) * 0.75);
  float wob = 0.6 + 0.4 * vnoise(uv * 300.0);
  col = mix(col, INK_BLACK, clamp(line * wob, 0.0, 0.92));
  // straight lines of rain
  if (uRain > 0.05) {
    vec2 p = uv * asp; float ln = step(0.965, hash12(vec2(floor(p.x * 140.0), floor(p.y * 3.0 + uTime * 3.0 + hash11(floor(p.x * 140.0)) * 9.0))));
    float st = smoothstep(0.0, 0.2, fract(p.y * 3.0 + uTime * 3.0 + hash11(floor(p.x * 140.0)) * 9.0));
    col = mix(col, vec3(0.2, 0.25, 0.35), ln * st * uRain * 0.7);
  }
  // washi paper: long fibres and a warm cast
  float fib = vnoise(vec2(uv.x * 900.0, uv.y * 60.0)) * 0.5 + vnoise(vec2(uv.x * 60.0, uv.y * 900.0)) * 0.5;
  col = mix(col, WASHI, 0.05);
  col *= 0.94 + fib * 0.1;
  col = mix(col, col * vec3(1.05, 1.0, 0.9), 0.6);
  vec2 cc = (uv - 0.5) * asp;
  col *= 1.0 - 0.22 * smoothstep(0.5, 1.0, length(cc) * 1.2);
  // the print stops short of the paper edge
  float inset = min(min(uv.x, 1.0 - uv.x) * asp.x, min(uv.y, 1.0 - uv.y)) ;
  float frame = smoothstep(0.012, 0.02, inset + (vnoise(uv * 120.0) - 0.5) * 0.004);
  col = mix(WASHI * (0.95 + fib * 0.05), col, frame);
  col = mix(col, vec3(0.85, 0.2, 0.15), uFx.w * 0.25);
  o = vec4(col, 1.0);
}`;
    KIT.makePost(this, [{ name: 'final', frag: fin }]);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
