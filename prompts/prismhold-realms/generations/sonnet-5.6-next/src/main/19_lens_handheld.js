// ---------------------------------------------------------------------------------------------
// LENS 11: FOUR-SHADE HANDHELD. The whole frame is a 160 by 144 green-grey LCD and nothing else:
// four shades, ordered dithering, the cell grid of the panel and the smear of a slow screen.
// No device is drawn around it.
// ---------------------------------------------------------------------------------------------
const HANDHELD = new Lens({
  id: 'handheld', name: 'Four-Shade Handheld', tagline: 'one hundred sixty by one hundred forty-four', ui: 'lens-handheld', swatch: ['#c3cfa1', '#566b50', '#243424'],
  size(w, h, film) { return [160, 144]; },
  async setup(progress) {
    const set = PIXEL.get();
    this.pixelSet = set;
    this.uniforms.tAlbedo.value = makeArrayTexture(set);
    progress(1);
  },
  chunkFrag: CLASSIC.chunkFrag,
  entityFrag: CLASSIC.entityFrag,
  spriteFrag: CLASSIC.spriteFrag,
  skyFrag: CLASSIC.skyFrag,
  buildPost() {
    const pix = `
out vec4 o;
void main(){
  vec3 c = texture(tColor, vUv).rgb;
  float L = kitLuma(c);
  float blur = (kitLuma(texture(tColor, vUv + vec2(uTexel.x, 0.0)).rgb) + kitLuma(texture(tColor, vUv - vec2(uTexel.x, 0.0)).rgb) + kitLuma(texture(tColor, vUv + vec2(0.0, uTexel.y)).rgb) + kitLuma(texture(tColor, vUv - vec2(0.0, uTexel.y)).rgb)) * 0.25;
  L += (L - blur) * 1.1;
  L = pow(clamp(L, 0.0, 1.0), 0.62) * 1.1 - 0.02;
  L = clamp((L - 0.46) * 1.55 + 0.5, 0.0, 1.0);
  vec2 ei = edgeInfo(vUv, 1.0);
  float eline = max(smoothstep(0.04, 0.1, ei.x), smoothstep(0.4, 0.8, ei.y) * 0.8);
  L = mix(L, 0.0, clamp(eline * 0.85, 0.0, 1.0));
  float D = 1.0 - clamp(L, 0.0, 1.0);
  float b = kitBayer4(gl_FragCoord.xy) - 0.5;
  float v = clamp(D * 3.0 + b * 0.7, 0.0, 3.0);
  float lvl = floor(v + 0.5) / 3.0;
  // slow liquid crystals: the last frame lingers
  float hist = texture(tHist, vUv).r;
  o = vec4(vec3(mix(lvl, hist, 0.34 * (1.0 - uFx.z))), 1.0);
}`;
    const fin = `
out vec4 o;
void main(){
  // the panel: 160 by 144 cells stretched over the whole frame
  vec2 px = vUv * vec2(160.0, 144.0);
  ivec2 ip = ivec2(floor(px));
  vec2 cell = uRes / vec2(160.0, 144.0);
  float lvl = texelFetch(tA, clamp(ip, ivec2(0), ivec2(159, 143)), 0).r;
  // slow liquid crystals: each cell leans a little towards its left neighbour
  float lvlL = texelFetch(tA, clamp(ip - ivec2(1, 0), ivec2(0), ivec2(159, 143)), 0).r;
  lvl = mix(lvl, lvlL, 0.16);
  vec3 pal0 = vec3(0.765, 0.812, 0.631), pal1 = vec3(0.561, 0.627, 0.478), pal2 = vec3(0.337, 0.420, 0.314), pal3 = vec3(0.141, 0.204, 0.141);
  vec3 lcd = lvl > 0.66 ? mix(pal2, pal3, (lvl - 0.66) * 3.0) : lvl > 0.33 ? mix(pal1, pal2, (lvl - 0.33) * 3.0) : mix(pal0, pal1, lvl * 3.0);
  vec2 f = fract(px);
  vec2 edge = min(f, 1.0 - f) * cell;
  float grid = smoothstep(0.35, 1.6, min(edge.x, edge.y));
  lcd *= mix(0.68, 1.0, grid);
  // a faint cell-sized light bar across the glass, a vignette from the backlight-less panel
  vec2 cc = vUv - 0.5;
  lcd *= 1.0 - 0.14 * smoothstep(0.3, 0.8, length(cc * vec2(1.0, 0.8)) * 1.35);
  lcd *= 0.97 + 0.03 * sin(vUv.y * 144.0 * 6.2831);
  lcd = mix(lcd, vec3(0.5, 0.18, 0.12), uFx.w * 0.3);
  o = vec4(lcd, 1.0);
}`;
    KIT.makePost(this, [
      { name: 'pix', frag: pix, history: true, type: THREE.HalfFloatType },
      { name: 'final', frag: fin, a: 'pix' },
    ]);
    for (const p of this.kitPasses) if (p.def.name === 'pix') p.mat = fsMat(KIT_POST_HEAD + pix, p.u);
    this.postMats = this.kitPasses.map(k => k.mat);
  },
  post(ctx, gb, out) { KIT.run(this, ctx, gb, out); },
});
