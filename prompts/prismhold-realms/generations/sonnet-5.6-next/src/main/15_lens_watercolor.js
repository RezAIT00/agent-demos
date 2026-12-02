// ---------------------------------------------------------------------------------------------
// LENS 6: WATERCOLOUR. Pigment washes that bleed past their edges, granulation, darker wet
// edges, pencil outlines that wander, paper grain, a picture that fades to bare paper at the
// frame edge, and rain drawn as dry-brush strokes.
// ---------------------------------------------------------------------------------------------
const WC_GLSL = `
${KIT_GEN}
const vec3 PAPER = vec3(0.96, 0.935, 0.88);
float wcGrain(vec2 p){ return vnoise(p * 380.0) * 0.5 + vnoise(p * 170.0 + 3.0) * 0.3 + vnoise(vec2(p.x * 700.0, p.y * 90.0)) * 0.2; }
vec3 wcLight(vec3 albedo, vec3 N, float sky, vec3 bl, float sh){
  float ndl = dot(N, uLightDir) * 0.5 + 0.5;
  float lit = mix(0.62, 1.0, clamp(ndl * sh * sky * uDay + 0.25 * sky, 0.0, 1.0)) * mix(0.55, 1.0, max(sky * uDay, 0.4));
  vec3 col = albedo * lit;
  col = mix(col, col * vec3(0.7, 0.74, 0.95), (1.0 - sh) * 0.35);
  col += albedo * bl * 0.6;
  return col;
}
vec3 wcFog(vec3 col, vec3 wp){ float f = smoothstep(uFogNear * 0.6, uFogFar, length(wp - uCamPos)); return mix(col, mix(uFogColor, PAPER, 0.55), f * 0.9); }
`;

const WATERCOLOR = new Lens({
  id: 'watercolor', name: 'Watercolor', tagline: 'wet on wet, left to dry', ui: 'lens-watercolor', swatch: ['#e0788c', '#7ab0c8', '#f6eed8'], shadows: true, shadowSoft: 2.0,
  async setup(progress) {
    await HDTEX.compile();
    const [t] = await HDTEX.bake(256, [{ style: 13 }], progress);
    this.bake = [t]; this.uniforms.tAlbedo.value = t.texture;
  },
  chunkFrag: `
${GLSL_SHADOW}
${WC_GLSL}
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
  float sh = sunShadow(vWorld, N, dist, 2.0);
  // granulation: pigment settles into the grain of the paper
  float gr = wcGrain(vWorld.xz * 0.37 + vWorld.y * 0.21 + uv * 0.5);
  vec3 col = wcLight(albedo, N, vLight.x, kitBlockLight(vLight), sh);
  col *= 0.9 + gr * 0.2;
  float wet = kitAnyEdge(uv, 0.06);
  col *= 1.0 - wet * 0.12;
  col = mix(col, PAPER, 0.08 + 0.1 * (1.0 - vLight.x) * 0.0);
  if (EMISSIVE(vFlags)) col = mix(col, albedo * 1.08 + 0.03, 0.8);
  float alpha = 1.0;
  if (wave == 4) col = mix(vec3(0.9, 0.3, 0.12), vec3(1.0, 0.62, 0.2), smoothstep(0.3, 0.7, vnoise(vWorld.xz * 1.4 + uAnimTime * 0.1)));
#ifdef PASS_TRANS
  if (wave == 3) {
    float c = fbm2(vWorld.xz * 0.5 + uAnimTime * 0.04);
    vec3 w = mix(vec3(0.42, 0.66, 0.84), vec3(0.62, 0.82, 0.9), smoothstep(0.35, 0.7, c));
    w *= 0.9 + wcGrain(vWorld.xz * 0.2) * 0.2;
    float blot = smoothstep(0.62, 0.68, vnoise(vWorld.xz * 0.9 - uAnimTime * 0.03));
    col = mix(w, w * vec3(0.85, 0.9, 1.0), blot * 0.5); col = mix(col, PAPER, 0.08);
    alpha = 0.78;
  } else alpha = max(t.a, 0.1);
#endif
  col = wcFog(col, vWorld);
  oColor = vec4(col, alpha);
  oNormal = vec4(N * 0.5 + 0.5, alpha < 0.99 ? 1.0 : 0.5);
}`,
  entityFrag: `
${WC_GLSL}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 0.0);
  if (s.alpha < 0.4) discard;
  vec3 N = normalize(vNormal);
  vec3 col = wcLight(s.col, N, max(vLight.x, 0.3), vec3(vLight.y, vLight.z, vLight.w), 1.0);
  col *= 0.92 + wcGrain(vUV * 0.7) * 0.16;
  col = mix(col, PAPER, 0.06);
  col = PAPER * (0.2 + 0.8 * pow(clamp(col / PAPER, 0.0, 1.0), vec3(0.78)));
  col = mix(col, s.col * 1.05, s.emis);
  col = mix(col, vec3(0.9, 0.3, 0.3), vFx.x * 0.6);
  col = wcFog(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, 0.5);
}`,
  spriteFrag: `
void main(){
  float m = shapeMask(vUv, vShape);
  m = smoothstep(0.3, 0.55, m + (vnoise(vUv * 9.0 + vWorld.xz) - 0.5) * 0.35);
#ifdef ADDITIVE
  oColor = vec4(vCol.rgb * 0.9, vCol.a * m * 0.7);
#else
  if (m < 0.35) discard;
  vec3 c = mix(vCol.rgb, vec3(0.96, 0.935, 0.88), 0.18) * mix(0.6, 1.0, clamp(vLit, 0.0, 1.0));
  oColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos))), vCol.a * 0.9);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
${KIT_GEN}
${KIT.skyStars}
void main(){
  vec3 d = viewDir(vUv);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 top = mix(uSkyTop, vec3(0.96, 0.935, 0.88), 0.35), hor = mix(uSkyHorizon, vec3(0.96, 0.935, 0.88), 0.5);
  vec3 col = mix(hor, top, smoothstep(0.0, 0.6, h));
  float bloom = fbm2(d.xz / (d.y + 0.4) * 1.3 + uAnimTime * 0.01) * 0.5 + fbm2(vUv * 3.0) * 0.5;
  col = mix(col, col * vec3(0.9, 0.94, 1.0), smoothstep(0.35, 0.7, bloom) * 0.5);
  if (d.y < 0.0) col = mix(hor, uFogColor, sat(-d.y * 5.0));
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.1);
    if (s.z > 0.0 && uSunVis > 0.05) { float r = length(s.xy); float disc = 1.0 - smoothstep(0.7, 1.0, r + (vnoise(s.xy * 3.0) - 0.5) * 0.3); col = mix(col, vec3(1.0, 0.85, 0.5), disc * 0.85 * uSunVis); col = mix(col, col * 0.93, smoothstep(0.95, 1.1, r) * (1.0 - smoothstep(1.1, 1.3, r)) * 0.4); }
    vec3 m = discUV(d, uMoonDir, 0.07);
    if (m.z > 0.0 && length(m.xy) < 1.0 && uSunVis > 0.05) col = mix(col, vec3(0.92, 0.9, 0.82), (1.0 - smoothstep(0.7, 1.0, length(m.xy))) * 0.9 * uSunVis);
    if (uStars > 0.01 && d.y > -0.05) col = mix(col, vec3(0.9, 0.92, 1.0), kitStars(d, 0.003, 80.0).x * uStars);
    if (d.y > 0.02) {
      vec2 p = d.xz / (d.y + 0.2) * 0.8;
      float c = fbm2(p * 0.9 + vec2(uAnimTime * 0.006, 0.0));
      float cl = smoothstep(0.5 - uRain * 0.1, 0.72, c);
      vec3 cc = mix(vec3(0.85, 0.87, 0.94), vec3(1.0, 0.99, 0.96), smoothstep(0.55, 0.85, c)) * mix(vec3(0.35, 0.35, 0.55), vec3(1.0), uDay);
      float edge = smoothstep(0.0, 0.04, abs(c - 0.52));
      cc *= 0.94 + 0.06 * edge;
      col = mix(col, cc, cl * smoothstep(0.02, 0.2, d.y) * 0.85);
    }
  } else if (uDim < 1.5) col = mix(uFogColor, vec3(0.95, 0.8, 0.7), 0.4) * (0.9 + 0.1 * vnoise(d.xz * 10.0));
  else { col = mix(vec3(0.3, 0.28, 0.5), vec3(0.62, 0.5, 0.78), sat(1.0 - abs(d.y) * 1.4)); col += kitStars(d, 0.004, 80.0) * 0.7; col *= 1.0 - uBossDark * 0.7; }
  if (uUnderwater > 0.5) col = uFogColor;
  col += uFlash * 0.25;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    // a wide, edge-aware blur so colour washes seep beyond their outlines
    const bleedH = `
out vec4 o;
void main(){
  float dc = linD(vUv); vec3 c = vec3(0.0); float ws = 0.0;
  for (int i = -8; i <= 8; i++) {
    vec2 uv = vUv + vec2(float(i) * 2.6, 0.0) * uTexel;
    float wd = exp(-float(i * i) * 0.045);
    float dd = linD(uv); float w = wd * (abs(dd - dc) / max(dc, 1.0) < 0.12 ? 1.0 : 0.35);
    c += texture(tColor, uv).rgb * w; ws += w;
  }
  o = vec4(c / ws, 1.0);
}`;
    const bleedV = `
out vec4 o;
void main(){
  float dc = linD(vUv); vec3 c = vec3(0.0); float ws = 0.0;
  for (int i = -8; i <= 8; i++) {
    vec2 uv = vUv + vec2(0.0, float(i) * 2.6) * uTexel;
    float wd = exp(-float(i * i) * 0.045);
    float dd = linD(uv); float w = wd * (abs(dd - dc) / max(dc, 1.0) < 0.12 ? 1.0 : 0.35);
    c += texture(tA, uv).rgb * w; ws += w;
  }
  o = vec4(c / ws, 1.0);
}`;
    const fin = `
out vec4 o;
const vec3 PAPER = vec3(0.96, 0.935, 0.88);
float grain(vec2 p){ return vnoise(p * 380.0) * 0.5 + vnoise(p * 170.0 + 3.0) * 0.3 + vnoise(vec2(p.x * 700.0, p.y * 90.0)) * 0.2; }
void main(){
  vec2 uv = vUv; vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec3 sharp = texture(tColor, uv).rgb, soft = texture(tB, uv).rgb;
  vec3 col = mix(sharp, soft, 0.6);
  // wet edges: pigment gathers where the wash meets another
  float dl = kitLuma(soft) - kitLuma(sharp);
  col *= 1.0 - clamp(abs(dl) * 1.6, 0.0, 0.18);
  col = mix(col, PAPER, 0.06);
  col = mix(vec3(kitLuma(col)), col, 0.9);
  // pencil outlines with a wandering line
  vec2 wob = (vec2(vnoise(uv * 90.0), vnoise(uv * 90.0 + 7.0)) - 0.5) * 0.0035;
  vec2 e = edgeInfo(uv + wob, 1.0);
  float line = max(smoothstep(0.02, 0.07, e.x), smoothstep(0.3, 0.7, e.y) * 0.8);
  float graphite = 0.55 + 0.45 * grain(uv * 1.7);
  col = mix(col, vec3(0.26, 0.25, 0.3), line * 0.52 * graphite);
  // dry brush rain
  if (uRain > 0.05) {
    vec2 p = uv * asp; p = mat2(0.94, -0.34, 0.34, 0.94) * p;
    float s = vnoise(vec2(p.x * 160.0, p.y * 6.0 + uTime * 1.5));
    float streak = smoothstep(0.78, 0.9, s) * step(0.5, vnoise(vec2(p.x * 40.0, p.y * 3.0 - uTime * 0.5)));
    col = mix(col, vec3(0.5, 0.58, 0.72), streak * uRain * 0.38);
  }
  // paper grain
  float g = grain(uv * asp);
  col *= 0.93 + g * 0.14;
  col += (hash12(floor(uv * uRes * 0.5)) - 0.5) * 0.012;
  // fade to bare paper at the frame edge
  vec2 cc = (uv - 0.5) * asp;
  float edgeN = vnoise(uv * 9.0) * 0.5 + vnoise(uv * 33.0) * 0.3 + vnoise(uv * 97.0) * 0.2;
  float fade = smoothstep(0.80, 0.87, length(cc) * 1.0 + (edgeN - 0.5) * 0.2);
  col = mix(col, PAPER * (0.97 + g * 0.05), fade);
  col = mix(col, vec3(0.95, 0.4, 0.4), uFx.w * 0.2);
  o = vec4(col, 1.0);
}`;
    KIT.makePost(this, [
      { name: 'bleedH', frag: bleedH },
      { name: 'bleedV', frag: bleedV, a: 'bleedH' },
      { name: 'final', frag: fin, b: 'bleedV' },
    ]);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
