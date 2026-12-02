// ---------------------------------------------------------------------------------------------
// LENS 12: ASCII TERMINAL. The world is converted to glyphs in a phosphor display: density comes
// from brightness, line characters from the edges, colour from the material (green, with amber
// for fire and lava). Glyphs are vector strokes drawn on the curved glass of a CRT with
// scanlines, bloom and persistence.
// ---------------------------------------------------------------------------------------------
const ASCII = new Lens({
  id: 'ascii', name: 'ASCII Terminal', tagline: 'the world, in monospace', ui: 'lens-ascii', swatch: ['#33ff66', '#ffa010', '#031208'], renderScale: 0.5, filmScale: 0.5,
  async setup(progress) {
    const set = PIXEL.get();
    this.uniforms.tAlbedo.value = makeArrayTexture(set);
    progress(1);
  },
  chunkFrag: CLASSIC.chunkFrag,
  entityFrag: CLASSIC.entityFrag,
  spriteFrag: CLASSIC.spriteFrag,
  skyFrag: CLASSIC.skyFrag,
  buildPost() {
    const glyphs = `
out vec4 o;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float glyph(int g, vec2 p){
  vec2 q = vec2(p.x, p.y * 2.0);
  float d = 9.0;
  if (g == 1) d = length(q - vec2(0.5, 0.4));
  else if (g == 2) d = min(length(q - vec2(0.5, 0.6)), length(q - vec2(0.5, 1.25)));
  else if (g == 3) d = seg(q, vec2(0.2, 1.0), vec2(0.8, 1.0));
  else if (g == 4) d = min(seg(q, vec2(0.2, 0.78), vec2(0.8, 0.78)), seg(q, vec2(0.2, 1.22), vec2(0.8, 1.22)));
  else if (g == 5) d = min(seg(q, vec2(0.2, 1.0), vec2(0.8, 1.0)), seg(q, vec2(0.5, 0.58), vec2(0.5, 1.42)));
  else if (g == 6) d = min(min(seg(q, vec2(0.5, 0.55), vec2(0.5, 1.45)), seg(q, vec2(0.2, 0.7), vec2(0.8, 1.3))), seg(q, vec2(0.2, 1.3), vec2(0.8, 0.7)));
  else if (g == 7) d = min(min(seg(q, vec2(0.34, 0.42), vec2(0.34, 1.58)), seg(q, vec2(0.66, 0.42), vec2(0.66, 1.58))), min(seg(q, vec2(0.12, 0.84), vec2(0.88, 0.84)), seg(q, vec2(0.12, 1.16), vec2(0.88, 1.16))));
  else if (g == 8) d = min(seg(q, vec2(0.15, 0.4), vec2(0.85, 1.6)), min(abs(length(q - vec2(0.3, 1.42)) - 0.15), abs(length(q - vec2(0.7, 0.58)) - 0.15)));
  else if (g == 9) { vec2 c = q - vec2(0.5, 1.0); d = min(abs(length(c * vec2(1.0, 0.62)) - 0.4), abs(length(c * vec2(1.0, 0.8) - vec2(0.06, 0.0)) - 0.16)); }
  else if (g == 10) d = seg(q, vec2(0.5, 0.15), vec2(0.5, 1.85));
  else if (g == 11) d = seg(q, vec2(0.12, 0.25), vec2(0.88, 1.75));
  else if (g == 12) d = seg(q, vec2(0.12, 1.75), vec2(0.88, 0.25));
  else if (g == 13) d = seg(q, vec2(0.04, 1.0), vec2(0.96, 1.0));
  return 1.0 - smoothstep(0.065, 0.12, d);
}
void main(){
  float rows = 68.0;
  float cellH = uRes.y / rows, cellW = cellH * 0.5;
  vec2 cells = uRes / vec2(cellW, cellH);
  vec2 cuv = vUv * cells; vec2 cell = floor(cuv); vec2 local = fract(cuv);
  vec2 cen = (cell + 0.5) / cells;
  vec2 st = 0.3 / cells;
  vec3 c = texture(tColor, cen).rgb * 0.4 + texture(tColor, cen + vec2(st.x, st.y)).rgb * 0.15 + texture(tColor, cen + vec2(-st.x, st.y)).rgb * 0.15 + texture(tColor, cen + vec2(st.x, -st.y)).rgb * 0.15 + texture(tColor, cen + vec2(-st.x, -st.y)).rgb * 0.15;
  float L = kitLuma(c);
  L = smoothstep(0.0, 0.42, sqrt(L) * 0.55);
  vec2 e = edgeInfo(cen, 2.0);
  bool isEdge = (e.x > 0.06 || e.y > 0.55);
  vec2 ox = vec2(0.6 / cells.x, 0.0), oy = vec2(0.0, 0.6 / cells.y);
  float lx = kitLuma(texture(tColor, cen + ox).rgb) - kitLuma(texture(tColor, cen - ox).rgb), ly = kitLuma(texture(tColor, cen + oy).rgb) - kitLuma(texture(tColor, cen - oy).rgb);
  float dx = linD(cen + ox) - linD(cen - ox), dy = linD(cen + oy) - linD(cen - oy);
  if (abs(dx) + abs(dy) > 0.05) { lx = lx * 0.3 + sign(dx) * 0.2; ly = ly * 0.3 + sign(dy) * 0.2; }
  int g = int(floor(pow(L, 0.85) * 9.99));
  if (isEdge && g > 0) {
    float ax = abs(lx), ay = abs(ly);
    if (ax > ay * 2.2) g = 10; else if (ay > ax * 2.2) g = 13; else g = (lx * ly > 0.0) ? 12 : 11;
  }
  float m = glyph(g, local);
  bool hot = c.r > 0.45 && c.r > c.g * 1.18 && c.g > c.b * 1.45;
  vec3 phos = hot ? vec3(1.0, 0.62, 0.1) : vec3(0.22, 1.0, 0.42);
  if (isSky(cen)) phos = vec3(0.2, 0.9, 0.6);
  vec3 col = phos * m * (0.55 + 0.7 * L) + vec3(0.004, 0.025, 0.012);
  col = mix(col, vec3(1.0, 0.2, 0.15) * m, uFx.w * 0.4);
  o = vec4(col, 1.0);
}`;
    const crt = `
out vec4 o;
void main(){
  vec2 cc = vUv - 0.5;
  float r2 = dot(cc, cc);
  vec2 buv = 0.5 + cc * (1.0 + 0.2 * r2) * 0.965;
  if (buv.x < 0.0 || buv.x > 1.0 || buv.y < 0.0 || buv.y > 1.0) { o = vec4(vec3(0.006, 0.008, 0.007), 1.0); return; }
  vec3 g = texture(tA, buv).rgb;
  vec3 bl = vec3(0.0);
  vec2 px = 1.0 / uRes;
  for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236, r = (float(i % 3) + 1.0) * 3.5; bl += texture(tA, buv + vec2(cos(a), sin(a)) * r * px).rgb; }
  bl /= 12.0;
  vec3 col = g + bl * 0.9;
  col *= 0.82 + 0.18 * sin(buv.y * uRes.y * 1.5708 * 2.0);
  col *= vec3(0.96 + 0.04 * sin(gl_FragCoord.x * 2.0), 1.0, 0.96 + 0.04 * sin(gl_FragCoord.x * 2.0 + 2.1));
  vec3 hist = texture(tHist, vUv).rgb;
  col = max(col, hist * 0.58);
  col *= 1.0 - 0.7 * smoothstep(0.25, 0.62, r2 * 2.0);
  col += (hash12(gl_FragCoord.xy + floor(uTime * 30.0)) - 0.5) * 0.01;
  col *= 0.97 + 0.03 * sin(uTime * 55.0);
  o = vec4(col, 1.0);
}`;
    KIT.makePost(this, [
      { name: 'glyphs', frag: glyphs, scale: 2 },
      { name: 'crt', frag: crt, a: 'glyphs', history: true, type: THREE.HalfFloatType, scale: 2 },
      { name: 'out', frag: 'out vec4 o; void main(){ o = vec4(texture(tA, vUv).rgb, 1.0); }', a: 'crt', scale: 2 },
    ]);
  },
  post(ctx, gb, out) {
    // the CRT keeps its own history, so it renders into a target first and is then copied out
    KIT.run(this, ctx, gb, out);
  },
});
