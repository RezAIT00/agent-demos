// ---------------------------------------------------------------------------------------------
// LENS 2: CLASSIC PIXEL. 16-pixel palette art, nearest filtering, smooth vertex light with
// corner occlusion, flat fog into the sky, blocky clouds, a square sun and moon.
// ---------------------------------------------------------------------------------------------
const GLSL_CLASSIC_LIGHT = `
float curve(float l){ return l / (3.2 - 2.2 * l); }
vec3 classicLight(vec4 L){
  vec3 skyTint = mix(vec3(0.42, 0.5, 0.82), vec3(1.0, 0.985, 0.95), smoothstep(0.18, 0.85, uDay));
  vec3 sky = skyTint * curve(L.x) * uDay;
  vec3 blk = vec3(curve(L.y), curve(L.z), curve(L.w)) * 1.12;
  return max(max(sky, blk), vec3(0.045, 0.045, 0.06));
}
float faceShade(vec3 n){ return abs(n.y) > 0.5 ? (n.y > 0.0 ? 1.0 : 0.52) : (abs(n.x) > abs(n.z) ? 0.64 : 0.8); }
vec3 classicFog(vec3 col, vec3 wp){
  float d = uUnderwater > 0.5 ? length(wp - uCamPos) : length((wp - uCamPos) * vec3(1.0, 0.45, 1.0));
  return mix(col, uFogColor, smoothstep(uFogNear, uFogFar, d));
}
`;

const CLASSIC = new Lens({
  id: 'classic', name: 'Classic Pixel', tagline: 'sixteen texels a side', ui: 'lens-classic', swatch: ['#6aaa3a', '#7a5a36', '#8fc3ff'],
  async setup(progress) {
    const set = PIXEL.get();
    this.pixelSet = set;
    this.uniforms.tAlbedo.value = makeArrayTexture(set);
    progress(1);
  },
  chunkFrag: `
${GLSL_CLASSIC_LIGHT}
float mipAt(vec2 uv){ vec2 dx = dFdx(uv * 16.0), dy = dFdy(uv * 16.0); return max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); }
void main(){
  int wave = WAVE(vFlags), mc = MC(vFlags);
  vec2 uv = vUV; vec4 t;
  if (wave == 3 || wave == 4) {
    // flowing liquids scroll in whole texels, two layers sliding against each other
    float tm = uAnimTime * (wave == 4 ? 0.35 : 1.0);
    vec2 a, b;
    if (abs(vNormal.y) < 0.5) { a = uv + vec2(0.0, floor(tm * 14.0) / 16.0); b = uv + vec2(floor(sin(tm * 0.7) * 3.0) / 16.0, floor(tm * 9.0) / 16.0); }
    else { vec2 w = vWorld.xz; a = w + vec2(floor(tm * 3.0), floor(tm * 1.6)) / 16.0; b = w.yx * 1.0 + vec2(floor(-tm * 2.0), floor(tm * 2.6)) / 16.0; }
    t = (textureGrad(tAlbedo, vec3(a, float(vLayer)), dFdx(uv), dFdy(uv)) + textureGrad(tAlbedo, vec3(b, float(vLayer)), dFdx(uv), dFdy(uv))) * 0.5;
    if (wave == 4) { float p = 0.5 + 0.5 * sin(floor((vWorld.x + vWorld.z) * 4.0) * 0.8 + floor(tm * 8.0) * 0.5); t.rgb *= 0.92 + p * 0.16; }
  } else if ((vFlags & 7) == 0 && MC(vFlags) == 5 && vNid == 6) t = texture(tAlbedo, vec3(uv, float(vLayer)));
  else t = texture(tAlbedo, vec3(uv, float(vLayer)));
  if (vNid == 6 && mc == 5) { vec2 f = vec2(uv.x + floor(sin(uAnimTime * 11.0 + floor(uv.y * 9.0)) * 1.2) / 16.0, uv.y); t = texture(tAlbedo, vec3(f, float(vLayer))); }
#ifdef PASS_CUTOUT
  if (t.a * (1.0 + mipAt(uv) * 0.3) < 0.5) discard;
  vec3 albedo = t.rgb * vTint;
#else
  vec3 albedo = t.rgb * mix(vec3(1.0), vTint, wave == 3 ? 1.0 : t.a);
#endif
  float ao = 0.5 + 0.5 * vAO;
  vec3 light = classicLight(vLight * vec4(1.0, vec3(flicker(floor(vWorld)))));
  vec3 col = albedo * light * ao * faceShade(vNid >= 6 ? vec3(0.0, 1.0, 0.0) : vNormal);
  if (EMISSIVE(vFlags)) col = mix(col, albedo * 1.08, mc == 11 || mc == 6 || mc == 13 ? smoothstep(0.45, 0.75, max(albedo.r, max(albedo.g, albedo.b))) : 0.85);
  col = classicFog(col, vWorld);
  float alpha = 1.0;
#ifdef PASS_TRANS
  alpha = wave == 3 ? 0.74 : max(t.a, 0.1);
#endif
  oColor = vec4(col, alpha);
  oNormal = vec4(vNormal * 0.5 + 0.5, 1.0);
}`,
  entityFrag: `
${GLSL_CLASSIC_LIGHT}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 16.0);
  if (s.alpha < 0.4) discard;
  vec3 light = classicLight(vLight);
  vec3 col = s.col * light * faceShade(normalize(vNormal));
  col = mix(col, s.col, s.emis);
  col = mix(col, vec3(1.0, 0.18, 0.12), vFx.x * 0.62);
  col = classicFog(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(normalize(vNormal) * 0.5 + 0.5, 1.0);
}`,
  spriteFrag: `
void main(){
  vec2 px = (floor(vUv * 8.0) + 0.5) / 8.0;
  float m = shapeMask(px, vShape);
#ifdef ADDITIVE
  if (m < 0.35) discard;
  oColor = vec4(vCol.rgb, vCol.a * 0.85);
#else
  if (m < 0.45) discard;
  vec3 col = vCol.rgb * mix(0.25, 1.0, clamp(vLit, 0.0, 1.0));
  float fog = smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos));
  oColor = vec4(mix(col, uFogColor, fog), vCol.a);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
float cloudCell(vec2 c){ float n = vnoise(c * 0.13) * 0.7 + vnoise(c * 0.37 + 7.0) * 0.3; return step(0.62 - uRain * 0.28, n); }
void main(){
  vec3 d = viewDir(vUv);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon, uSkyTop, smoothstep(0.0, 0.42, h));
  if (d.y < 0.0) col = mix(uSkyHorizon, uFogColor, sat(-d.y * 5.0));
  if (uDim < 0.5) {
    // square sun and moon
    vec3 s = discUV(d, uSunDir, 0.075);
    if (s.z > 0.0 && max(abs(s.x), abs(s.y)) < 1.0 && uSunVis > 0.05) { float core = step(max(abs(s.x), abs(s.y)), 0.62); col = mix(col, mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.99, 0.86), core), uSunVis); }
    else if (s.z > 0.0) col += vec3(1.0, 0.7, 0.35) * 0.18 * exp(-length(s.xy) * 0.9) * uSunVis;
    vec3 m = discUV(d, uMoonDir, 0.056);
    if (m.z > 0.0 && max(abs(m.x), abs(m.y)) < 1.0 && uSunVis > 0.05) {
      vec2 px = floor((m.xy + 1.0) * 4.0);
      float phase = uMoonPhase; float cover = abs(phase - 0.5) * 2.0;
      float lit = phase < 0.5 ? step(px.x, 7.0 - (1.0 - cover) * 8.0) : step((1.0 - cover) * 8.0, px.x);
      if (abs(phase - 0.0) < 0.06) lit = 1.0;
      vec3 mc = vec3(0.86, 0.88, 0.95) - step(0.72, hash12(px + 3.0)) * 0.18;
      col = mix(col, mix(col * 0.9 + 0.03, mc, lit), uSunVis);
    }
    // blocky stars
    if (uStars > 0.01 && d.y > -0.05) { vec3 g = floor(d * 130.0); float st = step(0.9965, hash13(g)); col += st * uStars * (0.55 + 0.45 * hash13(g + 5.0)); }
    // one drifting layer of blocky cloud slabs, four blocks thick
    if (d.y > 0.012 || uCamPos.y > 196.0) {
      float cell = 12.0; vec2 wind = vec2(uAnimTime * 0.9, 0.0);
      float acc = 0.0; vec3 cc = vec3(0.0);
      for (int i = 0; i < 5; i++) {
        float yy = 192.0 + float(i); float tt = (yy - uCamPos.y) / d.y; if (tt < 0.0) continue;
        vec2 p = uCamPos.xz + d.xz * tt + wind;
        if (cloudCell(floor(p / cell)) > 0.5) {
          float shadeV = i == 0 ? 0.82 : 0.9 + float(i) * 0.025;
          vec3 base = mix(vec3(0.1, 0.12, 0.2), vec3(1.0), smoothstep(0.1, 0.9, uDay) * (1.0 - uRain * 0.45)) * shadeV;
          base = mix(base, uSkyHorizon * 1.1, 0.12);
          float fade = 1.0 - smoothstep(260.0, 900.0, tt);
          cc = base; acc = 0.82 * fade; break;
        }
      }
      col = mix(col, cc, acc);
    }
  } else if (uDim < 1.5) {
    col = uFogColor * (0.8 + 0.2 * vnoise(floor(d.xz * 40.0)));
  } else {
    vec3 g = floor(d * 110.0); float st = step(0.993, hash13(g));
    col = mix(vec3(0.03, 0.02, 0.09), vec3(0.1, 0.07, 0.22), sat(1.0 - abs(d.y) * 2.0));
    col += st * (0.5 + 0.5 * hash13(g + 2.0)) * vec3(0.85, 0.85, 1.0);
    vec3 q = normalize(floor(d * 60.0) + 0.5);
    col += auroraBands(q, uAnimTime) * 1.4;
    col *= 1.0 - uBossDark * 0.85;
  }
  if (uUnderwater > 0.5) col = uFogColor;
  col += uFlash * 0.35;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
});
