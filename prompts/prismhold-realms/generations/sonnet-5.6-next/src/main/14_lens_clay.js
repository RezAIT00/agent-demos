// ---------------------------------------------------------------------------------------------
// LENS 5: CLAYMATION. Modelling clay with rounded, lumpy edges and fingerprints, a studio
// softbox, soft subsurface warmth and a tilt-shift lens. Everything boils on twos at 12 fps.
// ---------------------------------------------------------------------------------------------
const CLAY_VERT = `
vec3 lensDeform(vec3 wp, vec3 n, int wave, float hash){
  float t = floor(uAnimTime * 12.0 + 0.001);
  float a = vnoise3(wp * 1.9 + vec3(t * 0.37, t * 0.21, -t * 0.29)) - 0.5;
  float b = vnoise3(wp * 4.3 + vec3(-t * 0.51, t * 0.33, t * 0.17)) - 0.5;
  return wp + n * (a * 0.1 + b * 0.04) + (hash33(floor(wp * 4.0) + t) - 0.5) * 0.006;
}
vec4 lensClip(vec4 c){ return c; }
`;
const CLAY_GLSL = `
${KIT_GEN}
vec3 clayLight(vec3 N, vec3 albedo, float sky, vec3 bl, float sh){
  vec3 L = normalize(uLightDir + vec3(0.0, 0.35, 0.0));
  float wrap = (dot(N, L) + 0.55) / 1.55;
  float key = clamp(wrap, 0.0, 1.0);
  float fill = 0.5 + 0.5 * N.y;
  float amb = 0.28 + 0.2 * fill;
  float lit = (key * sh * 0.78 + amb) * (0.2 + 0.8 * max(sky * uDay, 0.18));
  vec3 col = albedo * lit * mix(vec3(1.0, 0.95, 0.88), vec3(1.0), 0.4);
  float sss = pow(1.0 - clamp(wrap, 0.0, 1.0), 2.0) * 0.17;
  col += albedo * vec3(1.0, 0.38, 0.28) * sss * (0.4 + sky * uDay);
  col += albedo * bl * 0.9;
  return col;
}
vec3 clayFog(vec3 col, vec3 wp){
  float f = smoothstep(uFogNear * 0.8, uFogFar, length(wp - uCamPos));
  return mix(col, mix(uFogColor, vec3(0.9, 0.86, 0.8), 0.25), f);
}
`;

const CLAY = new Lens({
  id: 'clay', name: 'Claymation', tagline: 'thumbprints in everything', ui: 'lens-clay', swatch: ['#e8803a', '#6aaa5a', '#f2d9a8'], shadows: true, shadowSoft: 2.4, animFps: 12, vertex: CLAY_VERT,
  async setup(progress) {
    await HDTEX.compile();
    const [alb, nrm] = await HDTEX.bake(256, [{ style: 11 }, { style: 12 }], progress);
    this.bake = [alb, nrm]; this.uniforms.tAlbedo.value = alb.texture; this.uniforms.tClayN = uni(nrm.texture);
  },
  chunkFrag: `
uniform sampler2DArray tClayN;
${GLSL_SHADOW}
${CLAY_GLSL}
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
  // rounded edges: tilt the normal outward where a convex edge is near
  vec4 d = vec4(uv.x, 1.0 - uv.x, uv.y, 1.0 - uv.y); vec4 w = vec4(0.0);
  for (int i = 0; i < 4; i++) { int et = (vEdges >> (i * 2)) & 3; if (et == 1) w[i] = 1.0 - smoothstep(0.0, 0.22, d[i]); }
  vec3 Tn = TAN[vNid >= 6 ? 2 : vNid], Bn = BIT[vNid >= 6 ? 2 : vNid];
  N = normalize(N + (Tn * (w.x - w.y) + Bn * (w.z - w.w)) * 1.15);
  // thumbprints and tool marks from the sculpted normal map
  vec3 tn = texture(tClayN, vec3(uv, float(vLayer))).xyz * 2.0 - 1.0;
  N = normalize(N - Tn * tn.x * 0.55 - Bn * tn.y * 0.55);
  float edge = max(w.x, max(w.y, max(w.z, w.w)));
  float dist = length(uCamPos - vWorld);
  float sh = sunShadow(vWorld, N, dist, 2.2);
  vec3 col = clayLight(N, albedo, vLight.x, kitBlockLight(vLight), sh);
  col *= 1.0 + edge * 0.12;
  vec3 V = normalize(uCamPos - vWorld); vec3 H = normalize(V + uLightDir);
  col += vec3(1.0, 0.95, 0.88) * pow(max(dot(N, H), 0.0), 18.0) * 0.14 * sh * uDay;
  if (EMISSIVE(vFlags)) col = mix(col, albedo * 1.2, 0.8);
  float alpha = 1.0;
  if (wave == 4) { float c = vnoise(vWorld.xz * 2.4 + floor(uAnimTime * 12.0) * 0.4); col = mix(vec3(0.95, 0.28, 0.06), vec3(1.0, 0.65, 0.16), smoothstep(0.35, 0.7, c)); col += tn.x * 0.1; }
#ifdef PASS_TRANS
  if (wave == 3) {
    float c = vnoise(vWorld.xz * 1.3 + floor(uAnimTime * 12.0) * 0.31) * 0.6 + vnoise(vWorld.xz * 3.1 - floor(uAnimTime * 12.0) * 0.23) * 0.4;
    vec3 water = mix(vec3(0.16, 0.5, 0.82), vec3(0.4, 0.78, 0.95), smoothstep(0.35, 0.75, c));
    col = clayLight(N, water, vLight.x, vec3(0.0), sh) * 1.08;
    alpha = 0.82;
  } else alpha = max(t.a, 0.1);
#endif
  col = clayFog(col, vWorld);
  oColor = vec4(col, alpha);
  oNormal = vec4(N * 0.5 + 0.5, alpha < 0.99 ? 1.0 : 0.5);
}`,
  entityFrag: `
${CLAY_GLSL}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 0.0);
  if (s.alpha < 0.4) discard;
  vec3 N = normalize(vNormal);
  // rounded boxes: soften by the distance to the box edge
  vec2 e = min(vFaceUV, 1.0 - vFaceUV) * vFaceSize;
  float rd = 1.0 - smoothstep(0.0, 0.12, min(e.x, e.y));
  N = normalize(N + normalize(vWorld - uCamPos) * 0.0 + (vec3(sin(vWorld.x * 20.0), sin(vWorld.y * 20.0), sin(vWorld.z * 20.0))) * 0.04);
  vec3 col = clayLight(N, s.col * (1.0 + (vnoise(vUV * 14.0 + vSeed * 7.0) - 0.5) * 0.16), vLight.x, vec3(vLight.y, vLight.z, vLight.w), 1.0);
  col *= 1.0 - rd * 0.12;
  col = mix(col, s.col * 1.1, s.emis);
  col = mix(col, vec3(1.0, 0.8, 0.7), vFx.x * 0.7);
  col = clayFog(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, 0.5);
}`,
  spriteFrag: `
void main(){
  float m = shapeMask(vUv, vShape);
  m = smoothstep(0.38, 0.5, m + (vnoise(vUv * 6.0 + floor(uAnimTime * 12.0)) - 0.5) * 0.15);
#ifdef ADDITIVE
  oColor = vec4(vCol.rgb * 1.1, vCol.a * m * 0.9);
#else
  if (m < 0.4) discard;
  vec3 c = vCol.rgb * mix(0.4, 1.05, clamp(vLit, 0.0, 1.0));
  oColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos))), vCol.a);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
${KIT_GEN}
${KIT.skyStars}
// clouds are lumps of white clay turning slowly on twos
float lump(vec2 p, float t){ return smoothstep(0.58, 0.64, fbm2(p * 1.1 + vec2(t * 0.04, 0.0))); }
void main(){
  vec3 d = viewDir(vUv);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon * vec3(1.0, 0.97, 0.92), uSkyTop, smoothstep(0.0, 0.55, h));
  col = mix(col, vec3(kitLuma(col)), 0.15);
  if (d.y < 0.0) col = mix(uSkyHorizon, uFogColor, sat(-d.y * 5.0));
  float t = floor(uAnimTime * 12.0 + 0.001);
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.085);
    if (s.z > 0.0 && uSunVis > 0.05) { float r = length(s.xy); float disc = 1.0 - smoothstep(0.88 + 0.06 * vnoise(s.xy * 4.0 + t), 1.0, r); col = mix(col, vec3(1.0, 0.82, 0.4), disc * uSunVis); col += vec3(1.0, 0.7, 0.4) * 0.12 * exp(-r) * uSunVis; }
    vec3 m = discUV(d, uMoonDir, 0.06);
    if (m.z > 0.0 && length(m.xy) < 1.0 && uSunVis > 0.05) col = mix(col, vec3(0.92, 0.9, 0.86), (1.0 - smoothstep(0.88, 1.0, length(m.xy))) * uSunVis);
    if (uStars > 0.01 && d.y > -0.05) col += kitStars(d, 0.004, 110.0) * uStars * vec3(1.0, 0.95, 0.8);
    if (d.y > 0.02) {
      vec2 p = d.xz / (d.y + 0.14) * 0.6;
      float c = lump(p, t);
      float belly = smoothstep(0.0, 0.1, c) * (0.5 + 0.5 * vnoise(p * 3.0 + t * 0.2));
      vec3 cc = mix(vec3(0.8, 0.77, 0.8), vec3(1.0, 0.98, 0.94), belly) * mix(vec3(0.3, 0.3, 0.5), vec3(1.0), uDay);
      col = mix(col, cc, c * smoothstep(0.02, 0.2, d.y) * (0.9 - uRain * 0.3));
    }
  } else if (uDim < 1.5) col = uFogColor * (0.85 + 0.15 * vnoise(d.xz * 14.0 + t));
  else { col = mix(vec3(0.07, 0.05, 0.2), vec3(0.25, 0.14, 0.4), sat(1.0 - abs(d.y) * 1.5)); col += kitStars(d, 0.006, 90.0); col *= 1.0 - uBossDark * 0.85; }
  if (uUnderwater > 0.5) col = uFogColor;
  col += uFlash * 0.3;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    const blur = `
out vec4 o;
void main(){
  float d0 = linD(vUv); if (isSky(vUv)) d0 = 900.0;
  float focus = 10.0 + clamp(uExtra.x, 0.0, 12.0);
  float coc = clamp((abs(d0 - focus) - 3.0) / 30.0, 0.0, 1.0);
  float tilt = smoothstep(0.26, 0.6, abs(vUv.y - 0.5));
  float k = max(coc * 0.35, tilt) * 4.6;
  vec3 c = vec3(0.0); float ws = 0.0;
  for (int i = 0; i < 16; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 16.0); vec2 off = vec2(cos(a), sin(a)) * r * k * uTexel * 3.0; vec3 s = texture(tColor, vUv + off).rgb; float w = 1.0; c += s * w; ws += w; }
  o = vec4(c / ws, 1.0);
}`;
    const fin = `
out vec4 o;
void main(){
  vec3 col = texture(tA, vUv).rgb;
  col = mix(vec3(kitLuma(col)), col, 1.12);
  col = pow(col, vec3(0.96)) * 1.04;
  vec2 cc = vUv - 0.5;
  col *= 1.0 - 0.28 * smoothstep(0.3, 0.95, length(cc) * 1.5);
  col = mix(col, vec3(0.9, 0.35, 0.3), uFx.w * 0.25);
  float flick = 1.0 + 0.012 * sin(floor(uTime * 12.0) * 7.0);
  o = vec4(col * flick, 1.0);
}`;
    KIT.makePost(this, [
      { name: 'dof', frag: blur, before: (P, ctx) => { P.u.uExtra.value.x = ctx.targetEntity ? 0 : 0; } },
      { name: 'final', frag: fin, a: 'dof' },
    ]);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
