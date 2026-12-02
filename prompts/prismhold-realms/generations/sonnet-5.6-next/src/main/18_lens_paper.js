// ---------------------------------------------------------------------------------------------
// LENS 9: PAPERCRAFT. Folded card cubes with creases and lifted edges, pop-up trees, water and
// clouds cut from layers of paper that cast soft shadows on each other, creatures folded from a
// single sheet with glue tabs showing.
// ---------------------------------------------------------------------------------------------
const PP_GLSL = `
${KIT_GEN}
float ppFibre(vec2 p){ return vnoise(p * 220.0) * 0.5 + vnoise(vec2(p.x * 600.0, p.y * 40.0)) * 0.25 + vnoise(vec2(p.x * 40.0, p.y * 600.0)) * 0.25; }
vec3 ppLight(vec3 albedo, vec3 N, float sky, vec3 bl, float sh){
  float ndl = max(dot(N, uLightDir), 0.0);
  float lit = (0.48 + 0.52 * ndl * sh) * mix(0.55, 1.0, max(sky * uDay, 0.35));
  return albedo * lit + albedo * bl * 0.7;
}
vec3 ppFog(vec3 col, vec3 wp){ float f = smoothstep(uFogNear * 0.75, uFogFar, length(wp - uCamPos)); return mix(col, mix(uFogColor, vec3(0.96, 0.95, 0.9), 0.5), f); }
`;

const PAPER = new Lens({
  id: 'paper', name: 'Papercraft', tagline: 'folded from a single sheet', ui: 'lens-paper', swatch: ['#f0b8b0', '#9ac8a0', '#fdf6e6'], shadows: true, shadowSoft: 2.6, vertex: `
vec3 lensDeform(vec3 wp, vec3 n, int wave, float hash){ return wp; }
vec4 lensClip(vec4 c){ return c; }
#define LEAF_CARDS
`,
  async setup(progress) {
    await HDTEX.compile();
    const [t] = await HDTEX.bake(256, [{ style: 16 }], progress);
    this.bake = [t]; this.uniforms.tAlbedo.value = t.texture;
  },
  chunkFrag: `
${GLSL_SHADOW}
${PP_GLSL}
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
  float sh = sunShadow(vWorld, N, dist, 2.4);
  vec3 col = ppLight(albedo, N, vLight.x, kitBlockLight(vLight), sh);
  float fibre = ppFibre(uv * 0.4 + vWorld.xz * 0.05);
  float ndl2 = max(dot(N, uLightDir), 0.0) * sh;
  col *= 0.93 + fibre * 0.1;
  // folded edges: a bright lifted lip and a shadowed crease just inside it
  float lip = kitConvex(uv, 0.035); float crease = kitConvex(uv, 0.09) - lip;
  col = col * (1.0 - clamp(crease, 0.0, 1.0) * 0.26) + lip * 0.13;
  col = mix(col, col * vec3(0.78, 0.82, 1.0), (1.0 - clamp(ndl2, 0.0, 1.0)) * 0.3);
  float seam = kitAnyEdge(uv, 0.02) * (1.0 - lip); col *= 1.0 - seam * 0.06;
  if (EMISSIVE(vFlags)) col = mix(col, albedo * 1.08, 0.8);
  float alpha = 1.0;
  if (wave == 4) { float b = floor(vnoise(vWorld.xz * 0.9 + uAnimTime * 0.1) * 3.0) / 3.0; col = mix(vec3(0.9, 0.25, 0.1), vec3(1.0, 0.7, 0.2), b); }
#ifdef PASS_TRANS
  if (wave == 3) {
    // strips of blue paper, each scalloped and laid over the last
    vec2 p = vWorld.xz;
    float row = p.y * 0.8 + sin(p.x * 1.5 + uAnimTime * 0.5) * 0.12;
    float idx = floor(row * 2.0); float f = fract(row * 2.0);
    float scallop = 0.5 + 0.5 * sin(p.x * 3.2 + idx * 1.7 + uAnimTime * 0.6);
    vec3 b0 = mix(vec3(0.28, 0.55, 0.82), vec3(0.45, 0.72, 0.92), fract(idx * 0.37));
    float edge = smoothstep(0.0, 0.1, f - (1.0 - scallop) * 0.35);
    col = ppLight(b0, vec3(0.0, 1.0, 0.0), vLight.x, vec3(0.0), sh);
    col *= mix(0.78, 1.0, edge) * (1.0 - 0.2 * smoothstep(0.35, 0.0, f - (1.0 - scallop) * 0.35) * 0.0);
    col *= 0.96 + fibre * 0.08;
    alpha = 0.94;
  } else alpha = max(t.a, 0.1);
#endif
  col = ppFog(col, vWorld);
  oColor = vec4(col, alpha);
  oNormal = vec4(N * 0.5 + 0.5, alpha < 0.99 ? 1.0 : 0.5);
}`,
  entityFrag: `
${PP_GLSL}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 0.0);
  if (s.alpha < 0.4) discard;
  vec3 N = normalize(vNormal);
  vec3 col = ppLight(s.col, N, max(vLight.x, 0.3), vec3(vLight.y, vLight.z, vLight.w), 1.0);
  col *= 0.95 + ppFibre(vUV * 0.5) * 0.08;
  vec2 e = min(vFaceUV, 1.0 - vFaceUV) * vFaceSize;
  float m = min(e.x, e.y);
  col *= 1.0 - (1.0 - smoothstep(0.012, 0.05, m)) * 0.2;
  // glue tabs: narrow strips along some edges
  float tab = step(0.0, sin(vSeed * 40.0)) * (1.0 - smoothstep(0.045, 0.06, e.y)) * step(0.05, e.y) * 0.0;
  col = mix(col, s.col * 1.08, s.emis);
  col = mix(col, vec3(1.0, 0.8, 0.7), vFx.x * 0.6);
  col = ppFog(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, 0.5);
}`,
  spriteFrag: `
void main(){
  float m = step(0.42, shapeMask(vUv, vShape));
#ifdef ADDITIVE
  oColor = vec4(vCol.rgb, vCol.a * m * 0.85);
#else
  if (m < 0.5) discard;
  float rim = 1.0 - smoothstep(0.42, 0.7, shapeMask(vUv, vShape));
  vec3 c = vCol.rgb * mix(0.65, 1.0, clamp(vLit, 0.0, 1.0)) * (1.0 - rim * 0.12);
  oColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos))), vCol.a);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
${KIT_GEN}
${KIT.skyStars}
// one layer of scalloped cloud cut-outs: returns coverage
float cutCloud(vec2 p, float seed){
  vec2 c = floor(p); vec2 f = fract(p) - 0.5;
  float has = step(0.5, hash12(c + seed));
  vec2 o = (hash22(c + seed * 3.0) - 0.5) * 0.35;
  float a = 0.0;
  for (int i = 0; i < 4; i++) { vec2 q = f - o - vec2(float(i) * 0.2 - 0.3, 0.0); float r = 0.19 - abs(float(i) - 1.5) * 0.035; a = max(a, 1.0 - smoothstep(r - 0.01, r, length(q * vec2(1.0, 1.5)))); }
  return a * has * step(-0.06, f.y - o.y);
}
void main(){
  vec3 d = viewDir(vUv);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon, uSkyTop, smoothstep(0.0, 0.5, h));
  col = mix(col, vec3(0.97, 0.95, 0.9), 0.18);
  if (d.y < 0.0) col = mix(uSkyHorizon, uFogColor, sat(-d.y * 5.0));
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.09); float r = length(s.xy);
    if (s.z > 0.0 && uSunVis > 0.05) { float scal = 1.0 + 0.12 * step(0.0, sin(atan(s.y, s.x) * 12.0)); col = mix(col, vec3(1.0, 0.86, 0.42), (1.0 - step(scal, r)) * uSunVis); col = mix(col, vec3(1.0, 0.95, 0.7), (1.0 - step(0.7, r)) * uSunVis); }
    vec3 m = discUV(d, uMoonDir, 0.06);
    if (m.z > 0.0 && uSunVis > 0.05 && length(m.xy) < 1.0) col = mix(col, vec3(0.96, 0.95, 0.9), uSunVis);
    if (uStars > 0.01 && d.y > -0.05) col = mix(col, vec3(1.0, 0.95, 0.75), kitStars(d, 0.004, 80.0).x * uStars);
    if (d.y > 0.02) {
      vec2 p0 = d.xz / (d.y + 0.2) * 0.45;
      float fade = smoothstep(0.02, 0.2, d.y);
      for (int L = 0; L < 3; L++) {
        float fl = float(L);
        vec2 p = p0 * (1.0 + fl * 0.25) + vec2(uAnimTime * (0.01 + fl * 0.005), fl * 3.1);
        float a = cutCloud(p, fl * 7.0 + 1.0);
        float shadow = cutCloud(p + vec2(0.035, -0.045), fl * 7.0 + 1.0);
        vec3 paper = mix(vec3(0.9, 0.92, 0.97), vec3(1.0, 0.99, 0.96), fl * 0.5) * mix(vec3(0.35, 0.35, 0.55), vec3(1.0), uDay);
        col = mix(col, col * 0.82, shadow * (1.0 - a) * fade * 0.55);
        col = mix(col, paper, a * fade * 0.97);
      }
    }
  } else if (uDim < 1.5) col = mix(uFogColor, vec3(0.95, 0.75, 0.6), 0.4);
  else { col = mix(vec3(0.25, 0.22, 0.5), vec3(0.55, 0.45, 0.75), sat(1.0 - abs(d.y) * 1.4)); col += kitStars(d, 0.005, 70.0) * 0.8; col *= 1.0 - uBossDark * 0.7; }
  if (uUnderwater > 0.5) col = uFogColor;
  col += uFlash * 0.3;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    // soft contact shadows where one piece of paper lies over another
    const ao = `
out vec4 o;
void main(){
  float d0 = linD(vUv); if (isSky(vUv)) { o = vec4(1.0); return; }
  float occ = 0.0;
  float drop = 0.0;
  for (int k = 1; k <= 8; k++) {
    float fk = float(k) / 8.0;
    float dn = linD(vUv + vec2(-0.55, 0.8) * fk * 30.0 * uTexel * 2.0);
    float diff = d0 - dn;
    drop += smoothstep(0.25, 1.2, diff) * (1.0 - smoothstep(4.0, 9.0, diff)) * (1.0 - fk * 0.55);
  }
  drop = clamp(drop / 2.1, 0.0, 1.0);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996 + hash12(gl_FragCoord.xy) * 6.28, r = (float(i) + 1.0) / 12.0;
    vec2 off = vec2(cos(a), sin(a)) * r * 9.0 * uTexel * 3.0;
    float dn = linD(vUv + off);
    float diff = d0 - dn;
    occ += smoothstep(0.06, 0.5, diff) * (1.0 - smoothstep(1.5, 3.5, diff)) * (1.0 - r * 0.4);
  }
  o = vec4(vec3(1.0 - occ / 12.0 * 1.15), 1.0 - drop);
}`;
    const fin = `
out vec4 o;
void main(){
  vec2 uv = vUv; vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec3 col = texture(tColor, uv).rgb;
  vec4 aoT = texture(tA, uv);
  float ao = aoT.r, dropS = aoT.a;
  col *= mix(0.5, 1.0, ao);
  col *= mix(0.42, 1.0, dropS) * mix(vec3(0.74, 0.77, 0.95), vec3(1.0), dropS);
  // card stock: pastel, with the lighting flattened into a few cut layers
  col = pow(max(col, vec3(0.0)), vec3(0.8));
  col = mix(col, vec3(0.97, 0.94, 0.88), 0.14);
  float Lc = kitLuma(col); float Lq = (floor(Lc * 6.0) + smoothstep(0.3, 0.7, fract(Lc * 6.0))) / 6.0;
  col *= mix(1.0, Lq / max(Lc, 0.03), 0.75);
  vec2 e = edgeInfo(uv, 1.0);
  // cut edges catch the light, folds crease
  col = mix(col, vec3(1.0, 0.985, 0.94), smoothstep(0.6, 0.95, e.y) * 0.16);
  col *= 1.0 - smoothstep(0.012, 0.05, e.x) * 0.3;
  float fib = vnoise(uv * vec2(900.0, 700.0)) * 0.5 + vnoise(uv * 160.0) * 0.5;
  col *= 0.9 + fib * 0.2;
  float fold = abs(fract(uv.x * 3.1 + uv.y * 1.7 + vnoise(uv * 6.0) * 0.35) - 0.5);
  col *= 1.0 - 0.05 * smoothstep(0.02, 0.0, fold - 0.0);
  col = mix(vec3(kitLuma(col)), col, 1.06);
  vec2 cc = (uv - 0.5) * asp;
  col *= 1.0 - 0.16 * smoothstep(0.45, 1.0, length(cc));
  col = mix(col, vec3(0.95, 0.5, 0.45), uFx.w * 0.2);
  o = vec4(col, 1.0);
}`;
    KIT.makePost(this, [
      { name: 'ao', frag: ao, scale: 0.5 },
      { name: 'final', frag: fin, a: 'ao' },
    ]);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
