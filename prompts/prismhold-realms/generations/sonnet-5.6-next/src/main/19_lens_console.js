// ---------------------------------------------------------------------------------------------
// LENS 10: LATE-90S CONSOLE. About 320 by 240 pixels, nearest-neighbour upscaled, 32-pixel
// textures, vertices snapped to the pixel grid and jittering, short fog that swallows the world
// and a 15-bit palette dithered with an ordered pattern.
// ---------------------------------------------------------------------------------------------
const CON_GLSL = `
${KIT_GEN}
vec3 conLight(vec4 L, vec3 n){
  float sky = L.x * uDay;
  vec3 sunC = vec3(1.0, 0.96, 0.86);
  float f = abs(n.y) > 0.5 ? (n.y > 0.0 ? 1.0 : 0.55) : (abs(n.x) > abs(n.z) ? 0.72 : 0.86);
  vec3 skyL = mix(vec3(0.34, 0.38, 0.55), sunC, smoothstep(0.1, 0.8, uDay)) * sky * f;
  vec3 blk = vec3(L.y, L.z, L.w) * 1.15;
  return max(max(skyL, blk), vec3(0.06, 0.06, 0.09));
}
vec3 conFog(vec3 col, vec3 wp, float sky){ float d = length(wp - uCamPos); float f = smoothstep(14.0, 46.0, d); return mix(col, uFogColor * mix(0.06, 1.0, smoothstep(0.0, 0.6, sky * uDay + (uDim > 0.5 ? 1.0 : 0.0))), f); }
`;

const CONSOLE = new Lens({
  id: 'console', name: 'Late-90s Console', tagline: 'fog, wobble and thirty-two texels', ui: 'lens-console', swatch: ['#6a8ad8', '#b8a838', '#2a2438'], animFps: 15, vertex: `
uniform vec2 uRes;
vec3 lensDeform(vec3 wp, vec3 n, int wave, float hash){
  float t = floor(uAnimTime * 15.0);
  return wp + (hash33(floor(wp * 12.0) + t) - 0.5) * 0.014;
}
vec4 lensClip(vec4 c){
  vec2 r = uRes * 0.5;
  c.xy = floor(c.xy / c.w * r + 0.5) / r * c.w;
  return c;
}
`,
  size(w, h, film) { return [Math.round(240 * w / h), 240]; },
  async setup(progress) {
    await HDTEX.compile();
    const [t] = await HDTEX.bake(32, [{ style: 0 }], progress);
    t.texture.minFilter = THREE.NearestFilter; t.texture.magFilter = THREE.NearestFilter;
    this.bake = [t]; this.uniforms.tAlbedo.value = t.texture;
  },
  chunkFrag: `
${CON_GLSL}
void main(){
  int wave = WAVE(vFlags), mc = MC(vFlags);
  vec2 uv = vUV; vec2 q = floor(uv * 32.0 + 0.0) / 32.0 + 0.5 / 32.0;
  if (wave == 3 || wave == 4) q = fract(uv + vec2(floor(uAnimTime * 3.0) / 32.0, floor(uAnimTime * 2.0) / 32.0));
  vec4 t = texture(tAlbedo, vec3(q, float(vLayer)));
#ifdef PASS_CUTOUT
  if (t.a < 0.5) discard;
  vec3 albedo = t.rgb * vTint;
#else
  vec3 albedo = t.rgb * mix(vec3(1.0), vTint, wave == 3 ? 1.0 : t.a);
#endif
  vec3 col = albedo * conLight(vLight * vec4(1.0, vec3(flicker(floor(vWorld)))), normalize(vNormal));
  col *= 0.88 + 0.12 * vAO;
  if (EMISSIVE(vFlags)) col = mix(col, albedo, 0.85);
  float alpha = 1.0;
#ifdef PASS_TRANS
  alpha = wave == 3 ? 0.72 : max(t.a, 0.12);
#endif
  col = conFog(col, vWorld, vLight.x);
  oColor = vec4(col, alpha);
  oNormal = vec4(vNormal * 0.5 + 0.5, 1.0);
}`,
  entityFrag: `
${CON_GLSL}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 16.0);
  if (s.alpha < 0.4) discard;
  vec3 col = s.col * conLight(vLight, normalize(vNormal));
  col = mix(col, s.col, s.emis);
  col = mix(col, vec3(1.0, 0.2, 0.15), vFx.x * 0.6);
  col = conFog(col, vWorld, vLight.x);
  oColor = vec4(col, 1.0);
  oNormal = vec4(normalize(vNormal) * 0.5 + 0.5, 1.0);
}`,
  spriteFrag: `
void main(){
  vec2 px = (floor(vUv * 6.0) + 0.5) / 6.0;
  float m = shapeMask(px, vShape);
#ifdef ADDITIVE
  if (m < 0.35) discard;
  oColor = vec4(vCol.rgb, vCol.a * 0.9);
#else
  if (m < 0.45) discard;
  vec3 col = vCol.rgb * mix(0.3, 1.0, clamp(vLit, 0.0, 1.0));
  oColor = vec4(mix(col, uFogColor, smoothstep(14.0, 46.0, length(vWorld - uCamPos))), vCol.a);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
void main(){
  vec3 d = viewDir(vUv);
  float h = clamp(d.y, 0.0, 1.0);
  // a banded sky: the console never had enough colours for a smooth one
  float band = floor(h * 7.0) / 7.0;
  vec3 col = mix(uSkyHorizon, uSkyTop, band);
  if (d.y < 0.0) col = uFogColor;
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.09);
    if (s.z > 0.0 && uSunVis > 0.05) { float r = length(s.xy); col = mix(col, vec3(1.0, 0.95, 0.6), (1.0 - step(1.0, r)) * uSunVis); }
    vec3 m = discUV(d, uMoonDir, 0.07);
    if (m.z > 0.0 && length(m.xy) < 1.0 && uSunVis > 0.05) col = mix(col, vec3(0.9, 0.9, 1.0), uSunVis);
    if (uStars > 0.01 && d.y > -0.05) { vec3 g = floor(d * 90.0); col += step(0.996, hash13(g)) * uStars; }
    if (d.y > 0.02) { vec2 p = floor(d.xz / (d.y + 0.2) * 5.0 + vec2(uAnimTime * 0.4, 0.0)); float c = step(0.66 - uRain * 0.25, hash12(p) * 0.5 + hash12(floor(p * 0.4)) * 0.5); col = mix(col, vec3(0.93, 0.95, 1.0) * mix(0.5, 1.0, uDay), c * smoothstep(0.02, 0.12, d.y) * 0.9); }
  } else if (uDim < 1.5) col = uFogColor;
  else { col = mix(vec3(0.04, 0.03, 0.12), vec3(0.14, 0.1, 0.3), floor((1.0 - abs(d.y)) * 4.0) / 4.0); col += step(0.995, hash13(floor(d * 70.0))); col *= 1.0 - uBossDark * 0.85; }
  if (uUnderwater > 0.5) col = uFogColor;
  col += uFlash * 0.3;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    const dither = `
out vec4 o;
void main(){
  vec3 c = texture(tColor, vUv).rgb;
  vec2 p = gl_FragCoord.xy;
  float b = kitBayer4(p) - 0.5;
  // 15-bit colour: five bits a channel with an ordered dither between the levels
  vec3 q = floor(c * 31.0 + 0.5 + b * 0.9) / 31.0;
  o = vec4(clamp(q, 0.0, 1.0), 1.0);
}`;
    const up = `
out vec4 o;
void main(){
  ivec2 sz = textureSize(tA, 0);
  ivec2 p = ivec2(floor(vUv * vec2(sz)));
  vec3 c = texelFetch(tA, clamp(p, ivec2(0), sz - 1), 0).rgb;
  c = mix(c, vec3(0.9, 0.2, 0.15), uFx.w * 0.25);
  o = vec4(c, 1.0);
}`;
    KIT.makePost(this, [
      { name: 'dither', frag: dither },
      { name: 'final', frag: up, a: 'dither' },
    ]);
    // the dither pass needs the bayer helper
    for (const p of this.kitPasses) if (p.def.name === 'dither') { p.mat = fsMat(KIT_POST_HEAD + dither, p.u); }
    this.postMats = this.kitPasses.map(k => k.mat);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
