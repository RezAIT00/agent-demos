// ---------------------------------------------------------------------------------------------
// LENS 3: NEON GRID. Dark glass blocks with glowing exposed edges, a hue per material, crawling
// glyphs, wet floor reflections, bloom, chromatic aberration and scan lines; a striped sun over a
// wire grid horizon and clouds drawn as light trails. Creatures are lit only by their outlines.
// ---------------------------------------------------------------------------------------------
const NEON_GLSL = `
${KIT_GEN}
vec3 neonPal(float h){
  float k = floor(h * 7.0);
  if (k < 1.0) return vec3(0.05, 0.95, 1.0);
  if (k < 2.0) return vec3(1.0, 0.1, 0.7);
  if (k < 3.0) return vec3(0.45, 1.0, 0.2);
  if (k < 4.0) return vec3(1.0, 0.62, 0.08);
  if (k < 5.0) return vec3(0.62, 0.25, 1.0);
  if (k < 6.0) return vec3(0.15, 0.45, 1.0);
  return vec3(1.0, 0.25, 0.35);
}
// a field of tiny crawling glyphs: three by three bit cells that change as they scroll
float neonGlyphs(vec2 uv, float seed, float t){
  vec2 g = uv * vec2(5.0, 5.0);
  vec2 cell = floor(g); vec2 f = fract(g);
  float col = hash12(vec2(cell.x, seed));
  float scroll = floor(t * (0.8 + col * 1.6) + col * 17.0);
  vec2 id = vec2(cell.x, cell.y + scroll);
  float on = step(0.45, hash12(id + seed * 3.1));
  vec2 m = floor(f * 3.0); float bit = step(0.5, hash12(id * 1.7 + m * 5.3 + seed));
  vec2 inner = fract(f * 3.0); float box = step(0.2, inner.x) * step(inner.x, 0.8) * step(0.2, inner.y) * step(inner.y, 0.8);
  return on * bit * box * (0.4 + 0.6 * hash12(id * 2.3 + seed));
}
`;

const NEON = new Lens({
  id: 'neon', name: 'Neon Grid', tagline: 'light is all that is left', ui: 'lens-neon', swatch: ['#ff1fb4', '#14f0ff', '#10001c'],
  async setup(progress) {
    await HDTEX.compile();
    const [t] = await HDTEX.bake(128, [{ style: 17 }], progress);
    this.bake = [t]; this.uniforms.tAlbedo.value = t.texture;
    // one neon hue per material, chosen from the material's own colour
    const cnt = PH.SPECS.length, data = new Float32Array(cnt * 4);
    const SW = [[1.0, 0.1, 0.4], [1.0, 0.62, 0.08], [0.9, 1.0, 0.2], [0.45, 1.0, 0.2], [0.05, 0.95, 1.0], [0.15, 0.45, 1.0], [0.62, 0.25, 1.0], [1.0, 0.1, 0.75]];
    PH.SPECS.forEach((s, i) => {
      const c = PH.hexRGB(s.pal[1] || s.pal[0]).map(v => v / 255), mx = Math.max(...c), mn = Math.min(...c), d = mx - mn;
      let h = 0; if (d > 0) { if (mx === c[0]) h = ((c[1] - c[2]) / d + 6) % 6; else if (mx === c[1]) h = (c[2] - c[0]) / d + 2; else h = (c[0] - c[1]) / d + 4; h /= 6; }
      const sat = mx > 0 ? d / mx : 0; let sw;
      if (sat < 0.16) sw = mx > 0.6 ? [0.55, 0.95, 1.0] : [0.55, 0.3, 1.0];
      else if (h < 0.04 || h >= 0.95) sw = SW[0]; else if (h < 0.11) sw = SW[1]; else if (h < 0.2) sw = SW[2]; else if (h < 0.45) sw = SW[3]; else if (h < 0.55) sw = SW[4]; else if (h < 0.7) sw = SW[5]; else if (h < 0.85) sw = SW[6]; else sw = SW[7];
      data[i * 4] = sw[0]; data[i * 4 + 1] = sw[1]; data[i * 4 + 2] = sw[2]; data[i * 4 + 3] = 1;
    });
    const ht = new THREE.DataTexture(data, cnt, 1, THREE.RGBAFormat, THREE.FloatType); ht.needsUpdate = true; ht.minFilter = THREE.NearestFilter; ht.magFilter = THREE.NearestFilter;
    this.uniforms.tHue = uni(ht);
  },
  chunkFrag: `
uniform sampler2D tHue;
${NEON_GLSL}
${KIT_EDGE}
void main(){
  int wave = WAVE(vFlags), mc = MC(vFlags);
  vec2 uv = vUV;
  vec4 t = texture(tAlbedo, vec3(uv, float(vLayer)));
  float lh = hash11(float(vLayer) * 0.731 + 0.17);
  vec3 hue = texelFetch(tHue, ivec2(vLayer, 0), 0).rgb;
  if (mc == 11 || mc == 13) hue = vec3(1.0, 0.5, 0.1);
#ifdef PASS_CUTOUT
  if (t.a < 0.5) discard;
#endif
  float tone = t.b;
  vec3 V = normalize(uCamPos - vWorld);
  float fres = pow(1.0 - max(dot(vNormal, V), 0.0), 3.0);
  float skyL = vLight.x * uDay;
  vec3 bl = kitBlockLight(vLight);
  float lightAmt = clamp(max(skyL, max(bl.r, max(bl.g, bl.b))) * 1.1 + 0.18, 0.0, 1.0);
  vec3 base = hue * (0.02 + tone * 0.06) * (0.4 + lightAmt);
  vec3 glow = vec3(0.0);
  float pulse = 0.5 + 0.5 * sin(uAnimTime * 2.1 + dot(vWorld, vec3(1.3, 0.9, 1.1)) * 0.6 + lh * 40.0);
  float edge = kitConvex(uv, 0.075);
  float seam = kitAnyEdge(uv, 0.04) * (1.0 - edge);
  glow += hue * edge * (1.5 + 1.1 * pulse);
  glow += hue * 0.35 * seam;
  float crawl = pow(max(0.0, sin((uv.x + uv.y * 1.3) * 12.566 - uAnimTime * 3.2 + lh * 20.0 + vHash * 30.0)), 10.0);
  glow += hue * t.r * (0.16 + 1.1 * crawl);
  glow += mix(hue, vec3(1.0), 0.4) * t.g * (0.9 + 0.7 * sin(uAnimTime * 4.0 + vHash * 40.0));
  float gl = neonGlyphs(uv, lh * 17.0 + vHash * 5.0, uAnimTime) * (abs(vNormal.y) > 0.5 ? 0.0 : 0.32) * (wave == 1 || wave == 2 || wave == 5 ? 0.0 : 1.0);
  glow += hue * gl * (0.2 + tone);
  float wetFloor = vNormal.y > 0.7 ? 1.0 : 0.0;
  base += mix(vec3(0.02, 0.0, 0.07), uSkyHorizon, 0.5) * (0.3 + 1.3 * fres) * 0.25;
  vec3 col = base + glow * (0.45 + 0.55 * lightAmt);
  if (EMISSIVE(vFlags)) col += hue * 0.5 + vec3(0.25) * t.b;
  float alpha = 1.0; float gloss = 0.5;
  if (wave == 4) { // lava: a molten sheet crossed with moving cracks
    float c = abs(sin((vWorld.x * 1.3 + vWorld.z * 0.9) + uAnimTime * 0.8 + vnoise(vWorld.xz * 2.5) * 4.0));
    col = vec3(1.0, 0.25, 0.05) * (0.8 + 1.4 * (1.0 - smoothstep(0.0, 0.3, c))) + vec3(1.0, 0.8, 0.2) * pow(1.0 - c, 8.0) * 1.2;
  }
#ifdef PASS_TRANS
  if (wave == 3) { // water: glass the colour of the sea with bright interference lines
    float w1 = abs(sin(vWorld.x * 1.9 + vWorld.z * 1.1 + uAnimTime * 1.3 + vnoise(vWorld.xz * 1.6 + uAnimTime * 0.2) * 5.0));
    float w2 = abs(sin(vWorld.z * 2.4 - vWorld.x * 0.7 - uAnimTime * 1.1 + vnoise(vWorld.xz * 2.1) * 4.0));
    float ln = pow(1.0 - min(w1, w2), 14.0);
    col = vec3(0.0, 0.05, 0.13) + vec3(0.05, 0.85, 1.0) * (ln * 1.6 + 0.12 * fres) + vec3(0.9, 0.1, 0.8) * pow(1.0 - w2, 24.0) * 0.5;
    alpha = 0.78; gloss = vNormal.y > 0.5 ? 0.0 : 0.5;
  } else { alpha = max(t.a, 0.12) * 0.85; col = hue * (0.06 + 1.1 * edge) + glow * 0.4; }
#endif
  if (wetFloor > 0.5 && wave != 3 && wave != 4) gloss = 0.0;
  float fogD = length(vWorld - uCamPos);
  float fog = smoothstep(uFogNear, uFogFar, fogD);
  col = mix(col, uFogColor * 0.35 + vec3(0.04, 0.0, 0.08), fog);
  float na = gloss;
#ifdef PASS_TRANS
  na = (wave == 3 && vNormal.y > 0.5) ? 0.0 : 1.0;
#endif
  oColor = vec4(col, alpha);
  oNormal = vec4(vNormal * 0.5 + 0.5, na);
}`,
  entityFrag: `
${NEON_GLSL}
void main(){
  dissolveCheck();
  Skin s = skin(vUV, 0.0);
  if (s.alpha < 0.4) discard;
  float hh = hash13(floor(vColA * 9.0 + 0.5) + 3.0);
  vec3 hue = neonPal(fract(hh * 3.7 + vSeed));
  if (HASBIT(1) || s.emis > 0.5) hue = mix(hue, s.col / max(max(s.col.r, s.col.g), max(s.col.b, 0.05)), 0.7);
  vec2 e = min(vFaceUV, 1.0 - vFaceUV) * vFaceSize;
  float line = 1.0 - smoothstep(0.018, 0.045, min(e.x, e.y));
  vec3 V = normalize(uCamPos - vWorld);
  float fres = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 2.5);
  vec3 body = hue * (0.03 + 0.12 * kitLuma(s.col));
  vec3 col = body + hue * (line * 2.2 + fres * 0.65) + s.col * s.emis * 1.4;
  col *= 0.35 + 0.65 * clamp(max(vLight.x * uDay, max(vLight.y, max(vLight.z, vLight.w))) + 0.25, 0.0, 1.0);
  col = mix(col, vec3(1.0, 0.15, 0.1) * 1.6, vFx.x * 0.6);
  float fog = smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos));
  col = mix(col, uFogColor * 0.35, fog);
  oColor = vec4(col, 1.0);
  oNormal = vec4(normalize(vNormal) * 0.5 + 0.5, 0.5);
}`,
  spriteFrag: `
void main(){
  float m = shapeMask(vUv, vShape);
#ifdef ADDITIVE
  oColor = vec4(vCol.rgb * 1.7, vCol.a * m);
#else
  if (m < 0.35) discard;
  float fog = smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos));
  vec3 c = vCol.rgb * mix(0.15, 1.2, clamp(vLit, 0.0, 1.0));
  oColor = vec4(mix(c, uFogColor * 0.35, fog), vCol.a * min(1.0, m * 1.4));
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
${KIT.skyStars}
void main(){
  vec3 d = viewDir(vUv);
  float h = d.y;
  float day = uDay;
  vec3 top, hor, grid, sunA, sunB;
  if (uDim < 0.5) { top = mix(vec3(0.015, 0.0, 0.07), vec3(0.05, 0.0, 0.22), day); hor = mix(vec3(0.35, 0.0, 0.3), vec3(1.0, 0.1, 0.62), day); grid = vec3(0.1, 0.9, 1.0); sunA = vec3(1.0, 0.92, 0.35); sunB = vec3(1.0, 0.1, 0.65); }
  else if (uDim < 1.5) { top = vec3(0.1, 0.0, 0.02); hor = vec3(1.0, 0.3, 0.0); grid = vec3(1.0, 0.4, 0.05); sunA = vec3(1.0, 0.9, 0.3); sunB = vec3(1.0, 0.1, 0.0); }
  else { top = vec3(0.02, 0.0, 0.14); hor = vec3(0.4, 0.2, 1.0); grid = vec3(0.7, 0.4, 1.0); sunA = vec3(0.9, 0.95, 1.0); sunB = vec3(0.5, 0.2, 1.0); }
  vec3 col = mix(hor, top, pow(sat(h * 1.15), 0.55));
  if (h < 0.0) col = mix(hor * 0.55, vec3(0.01, 0.0, 0.04), sat(-h * 6.0));
  // stripes of fading light near the horizon
  col += hor * 0.35 * pow(1.0 - sat(abs(h) * 5.0), 2.0);
  // a striped sun
  if (uDim < 0.5 || uDim > 1.5) {
    vec3 s = discUV(d, uSunDir, 0.22);
    float r = length(s.xy);
    if (s.z > 0.0 && uSunVis > 0.02) {
      float k = (s.y + 1.0) * 0.5;
      float stripe = (k < 0.6) ? step(fract(k * 11.0), 0.12 + (0.6 - k) * 0.75) : 0.0;
      float disc = (1.0 - smoothstep(0.96, 1.0, r)) * (1.0 - stripe);
      col = mix(col, mix(sunB, sunA, smoothstep(0.1, 0.9, k)), disc * uSunVis);
      col += sunB * exp(-r * 1.6) * 0.45 * uSunVis;
    }
    vec3 m = discUV(d, uMoonDir, 0.1);
    if (m.z > 0.0 && length(m.xy) < 1.0 && uSunVis > 0.02) col = mix(col, vec3(0.5, 0.9, 1.0), (1.0 - smoothstep(0.88, 1.0, length(m.xy))) * (1.0 - uDay) * 0.9);
  }
  if (uStars > 0.01 && h > -0.05) col += kitStars(d, 0.004, 160.0) * uStars * vec3(0.8, 0.9, 1.0);
  // clouds as streaks of light
  if (h > 0.03 && uDim < 1.5) {
    float bandF = h * 26.0; float band = floor(bandF); float ph = fract(bandF);
    float n = vnoise(vec2(d.x * 6.0 / max(h, 0.1) * 0.15 + band * 3.1 + uAnimTime * 0.12 * (1.0 + mod(band, 3.0)), band));
    float streak = smoothstep(0.62, 0.96, n) * smoothstep(0.0, 0.25, ph) * (1.0 - smoothstep(0.5, 1.0, ph));
    vec3 tc = mod(band, 2.0) < 1.0 ? vec3(1.0, 0.2, 0.8) : vec3(0.1, 0.9, 1.0);
    col += tc * streak * (0.35 + 0.5 * day) * (1.0 - uRain * 0.5) * smoothstep(0.03, 0.2, h);
  }
  // the wire grid of the horizon
  if (h < 0.0) {
    float gh = 59.0;
    float t = (uCamPos.y - gh) / max(-h, 0.0008);
    if (uCamPos.y <= gh + 0.5) t = 4000.0;
    vec2 p = uCamPos.xz + d.xz * t;
    vec2 gp = p / 6.0 + vec2(0.0, uAnimTime * 0.06);
    vec2 w = abs(fract(gp - 0.5) - 0.5) / max(fwidth(gp), vec2(0.0005));
    float line = 1.0 - sat(min(w.x, w.y));
    float fade = exp(-t * 0.0016);
    col += grid * line * fade * 0.9 * (0.5 + 0.5 * sin(t * 0.05 - uAnimTime * 2.0) * 0.5 + 0.25);
  }
  col *= 1.0 - uBossDark * 0.8;
  if (uUnderwater > 0.5) col = uFogColor * 0.3 + vec3(0.0, 0.05, 0.12);
  col += uFlash * 0.4 * vec3(0.7, 0.8, 1.0);
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    const refl = `
out vec4 o;
void main(){
  vec4 nn = texture(tNormal, vUv);
  float gloss = 1.0 - nn.a * 2.0;
  float d = rawDepth(vUv);
  if (d >= 0.9999999 || gloss < 0.2 || nn.a > 0.99) { o = vec4(0.0); return; }
  vec3 N = normalize(nn.xyz * 2.0 - 1.0);
  vec3 P = worldFromDepth(vUv, d);
  vec3 V = normalize(P - uCamPos);
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  N = normalize(N + vec3(sin(P.x * 2.0 + uAnimTime * 0.5), 0.0, cos(P.z * 2.0 - uAnimTime * 0.4)) * 0.006);
  vec3 R = reflect(V, N);
  vec3 hit = vec3(0.0); float ok = 0.0; float stepLen = 0.35 + jitter * 0.1;
  vec3 p = P + N * 0.06;
  vec3 fallback = mix(vec3(0.5, 0.05, 0.45), vec3(0.05, 0.4, 0.7), sat(R.y)) * 0.55;
  hit = fallback * sat(R.y * 2.0 + 0.3);
  for (int i = 0; i < 28; i++) {
    p += R * stepLen; stepLen *= 1.16;
    vec4 c = uViewProj * vec4(p, 1.0); if (c.w <= 0.0) break;
    vec2 uv = c.xy / c.w * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float sd = linD(uv); float pd = length(p - uCamPos);
    if (pd > sd && pd - sd < 1.6 + stepLen * 0.5) { hit = texture(tColor, uv).rgb; ok = 1.0; break; }
  }
  float fres = 0.25 + 0.75 * pow(1.0 - max(dot(-V, N), 0.0), 4.0);
  o = vec4(hit, gloss * fres);
}`;
    const bright = `
out vec4 o;
void main(){
  vec3 c = vec3(0.0); float wsum = 0.0;
  for (int i = -4; i <= 4; i++) { float w = exp(-float(i * i) * 0.18); vec3 s = texture(tColor, vUv + vec2(float(i) * 1.6, 0.0) * uTexel).rgb; s = max(s - 0.55, 0.0); c += s * w; wsum += w; }
  o = vec4(c / wsum, 1.0);
}`;
    const blurV = `
out vec4 o;
void main(){
  vec3 c = vec3(0.0); float wsum = 0.0; vec2 tx = 1.0 / uRes;
  for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) * 0.09); c += texture(tA, vUv + vec2(0.0, float(i) * 1.5) * tx).rgb * w; wsum += w; }
  o = vec4(c / wsum, 1.0);
}`;
    const wide = `
out vec4 o;
void main(){
  vec3 c = vec3(0.0); float wsum = 0.0; vec2 tx = 1.0 / uRes;
  for (int i = -5; i <= 5; i++) for (int j = -2; j <= 2; j++) { float w = exp(-float(i * i + j * j * 4) * 0.08); c += texture(tA, vUv + vec2(float(i) * 2.5, float(j) * 5.0) * tx).rgb * w; wsum += w; }
  o = vec4(c / wsum, 1.0);
}`;
    const fin = `
out vec4 o;
void main(){
  vec2 uv = vUv; vec2 cc = uv - 0.5;
  float r2 = dot(cc, cc);
  float ab = 0.0006 + r2 * 0.006 + uFx.x * 0.0003 + uFx.w * 0.008;
  vec2 dir = normalize(cc + 1e-5);
  vec3 col = vec3(texture(tColor, uv + dir * ab).r, texture(tColor, uv).g, texture(tColor, uv - dir * ab).b);
  vec4 rf = texture(tA, uv);
  col += rf.rgb * rf.a * 0.85;
  vec3 b1 = texture(tB, uv).rgb;
  col += b1 * 1.35;
  col = 1.0 - exp(-col * 1.25);
  col = pow(col, vec3(0.92));
  float scan = 0.86 + 0.14 * sin(gl_FragCoord.y * 3.14159 * 1.0);
  col *= scan;
  col *= 1.0 - 0.55 * smoothstep(0.35, 0.95, r2 * 2.6);
  col += (hash12(gl_FragCoord.xy + floor(uTime * 24.0)) - 0.5) * 0.008;
  float glitch = step(0.995, fract(sin(floor(uTime * 3.0) * 91.7) * 9341.3)) * step(abs(uv.y - fract(uTime * 0.7)), 0.02);
  col = mix(col, col.brg * 1.2, glitch);
  col = mix(col, vec3(1.0, 0.1, 0.1), uFx.w * 0.25);
  o = vec4(col, 1.0);
}`;
    KIT.makePost(this, [
      { name: 'refl', frag: refl, scale: 0.5, type: THREE.HalfFloatType },
      { name: 'bloomA', frag: bright, scale: 0.5 },
      { name: 'bloomB', frag: blurV, scale: 0.5, a: 'bloomA' },
      { name: 'bloomC', frag: wide, scale: 0.25, a: 'bloomB' },
      { name: 'final', frag: fin, a: 'refl', b: 'bloomC' },
    ]);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
