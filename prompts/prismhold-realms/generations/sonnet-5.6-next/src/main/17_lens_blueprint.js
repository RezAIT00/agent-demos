// ---------------------------------------------------------------------------------------------
// LENS 8: BLUEPRINT. White linework on blue drawing paper: hidden lines removed, a hatch for
// every material, dimension lines on whatever you look at, callouts on creatures and machines,
// a cutaway mode, a compass rose and a title block in stencil lettering.
// ---------------------------------------------------------------------------------------------
const BP_GLSL = `
${KIT_GEN}
const vec3 BP_PAPER = vec3(0.045, 0.17, 0.38);
const vec3 BP_INK = vec3(0.86, 0.94, 1.0);
uniform vec3 uCutDir; uniform float uCutDist, uCutOn;
float bpLine(float x, float w){ float f = abs(fract(x) - 0.5); return 1.0 - smoothstep(w, w + fwidth(x) * 1.2 + 0.004, 0.5 - f); }
float bpHatch(int mc, vec3 wp, vec3 n, float dark, float h){
  vec2 q = abs(n.y) > 0.5 ? wp.xz : (abs(n.x) > 0.5 ? wp.zy : wp.xy);
  float ink = 0.0;
  if (mc == 0 || mc == 6 || mc == 14) { ink = bpLine((q.x + q.y) * 2.6, 0.06) * step(0.18, dark); if (mc == 6) ink = max(ink, step(0.5, hash12(floor(q * 5.0) + 3.0)) * step(0.8, hash12(floor(q * 5.0))) * 0.9); ink = max(ink, bpLine((q.x - q.y) * 2.6, 0.05) * step(0.55, dark)); }
  else if (mc == 1 || mc == 10) { vec2 g = floor(q * 6.0); ink = step(1.0 - dark * 0.55, hash12(g)) * step(length(fract(q * 6.0) - 0.5), 0.2); }
  else if (mc == 2) { ink = bpLine(q.y * 2.4 + vnoise(q * vec2(1.0, 6.0)) * 0.8, 0.05) * step(0.12, dark); }
  else if (mc == 3) { ink = step(0.74, vnoise(q * 7.0 + h * 30.0)) * step(0.55 - dark * 0.4, vnoise(q * 3.0 + 5.0)) * 0.8; }
  else if (mc == 4) { ink = bpLine(q.y * 3.0 + sin(q.x * 3.0 + uAnimTime) * 0.25, 0.05); }
  else if (mc == 8 || mc == 11) { ink = bpLine((q.x + q.y) * 4.5, 0.05) * step(0.12, dark); }
  else if (mc == 9) { ink = step(0.8, hash12(floor(q * 4.0))) * step(length(fract(q * 4.0) - 0.5), 0.14); }
  else if (mc == 12) { ink = max(bpLine(q.x * 3.0, 0.04), bpLine(q.y * 3.0, 0.04)) * step(0.2, dark); }
  else if (mc == 7) { ink = bpLine((q.x + q.y) * 1.3, 0.03) * step(0.95, fract((q.x - q.y) * 0.5 + 0.2)); }
  else { ink = bpLine((q.x + q.y) * 3.0, 0.05) * step(0.2, dark); }
  return ink;
}
`;

const BLUEPRINT = new Lens({
  id: 'blueprint', name: 'Blueprint', tagline: 'drawn to scale, down to the block', ui: 'lens-blueprint', swatch: ['#0b2c60', '#dcefff', '#5aa0e8'],
  async setup(progress) {
    await HDTEX.compile();
    const [t] = await HDTEX.bake(256, [{ style: 15 }], progress);
    this.bake = [t]; this.uniforms.tAlbedo.value = t.texture;
    this.uniforms.uCutDir = uni(new THREE.Vector3(0, 0, -1)); this.uniforms.uCutDist = uni(5); this.uniforms.uCutOn = uni(0);
  },
  beforeFrame(ctx) {
    const cam = ctx.camera, d = new THREE.Vector3(); cam.getWorldDirection(d);
    this.uniforms.uCutDir.value.copy(d); this.uniforms.uCutDist.value = 6; this.uniforms.uCutOn.value = ctx.cutaway ? 1 : 0;
  },
  chunkFrag: `
${BP_GLSL}
${KIT_EDGE}
void main(){
  if (uCutOn > 0.5 && dot(vWorld - uCamPos, uCutDir) < uCutDist) discard;
  int wave = WAVE(vFlags), mc = MC(vFlags);
  vec2 uv = vUV;
  vec4 t = texture(tAlbedo, vec3(uv, float(vLayer)));   // r linework, g tone, b emissive marks
#ifdef PASS_CUTOUT
  if (t.a < 0.5) discard;
#endif
  vec3 N = normalize(vNormal);
  float lit = clamp(max(vLight.x * uDay, max(vLight.y, max(vLight.z, vLight.w))) * 0.9 + 0.12, 0.0, 1.0) * (0.55 + 0.45 * kitFaceShade(N));
  float dark = 1.0 - clamp(lit * (0.55 + t.g * 0.7), 0.0, 1.0);
  float ink = bpHatch(mc, vWorld, N, dark, vHash);
  float feature = t.r;
  float edge = kitConvex(uv, 0.03) * 0.9 + kitAnyEdge(uv, 0.02) * 0.25;
  vec3 col = BP_PAPER * (0.9 + 0.5 * lit * 0.2);
  col += BP_INK * (ink * 0.5 + feature * 0.45 + t.b * 0.6);
  col += BP_INK * edge * 0.0;
  float alpha = 1.0;
  if (wave == 4) col = mix(col, vec3(0.9, 0.95, 1.0), 0.55 + 0.25 * step(0.5, vnoise(vWorld.xz * 1.7 + uAnimTime * 0.2)));
#ifdef PASS_TRANS
  if (wave == 3) { float l = bpLine(vWorld.z * 2.6 + sin(vWorld.x * 2.2 + uAnimTime) * 0.22, 0.06); col = BP_PAPER * 0.95 + BP_INK * l * 0.55; alpha = 0.82; } else alpha = max(t.a, 0.1);
#endif
  float fog = smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos));
  col = mix(col, BP_PAPER, fog * 0.92);
  oColor = vec4(col, alpha);
  oNormal = vec4(N * 0.5 + 0.5, alpha < 0.99 ? 1.0 : 0.5);
}`,
  entityFrag: `
${BP_GLSL}
void main(){
  if (uCutOn > 0.5 && dot(vWorld - uCamPos, uCutDir) < uCutDist) discard;
  dissolveCheck();
  Skin s = skin(vUV, 0.0);
  if (s.alpha < 0.4) discard;
  vec3 N = normalize(vNormal);
  float lit = clamp(max(vLight.x * uDay, max(vLight.y, max(vLight.z, vLight.w))) * 0.9 + 0.15, 0.0, 1.0) * (0.55 + 0.45 * kitFaceShade(N));
  vec2 q = abs(N.y) > 0.5 ? vWorld.xz : (abs(N.x) > 0.5 ? vWorld.zy : vWorld.xy);
  float ink = bpLine((q.x + q.y) * 7.0, 0.06) * step(0.2, 1.0 - lit);
  vec2 e = min(vFaceUV, 1.0 - vFaceUV) * vFaceSize;
  float rim = 1.0 - smoothstep(0.015, 0.04, min(e.x, e.y));
  vec3 col = BP_PAPER * 1.05 + BP_INK * (ink * 0.55 + rim * 0.9 + s.emis * 0.6);
  col = mix(col, vec3(0.9, 0.3, 0.3), vFx.x * 0.5);
  col = mix(col, BP_PAPER, smoothstep(uFogNear, uFogFar, length(vWorld - uCamPos)) * 0.9);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, 0.5);
}`,
  spriteFrag: `
${BP_GLSL}
void main(){
  if (uCutOn > 0.5 && dot(vWorld - uCamPos, uCutDir) < uCutDist) discard;
  float m = shapeMask(vUv, vShape);
#ifdef ADDITIVE
  oColor = vec4(BP_INK * 0.9, vCol.a * step(0.4, m) * 0.7);
#else
  if (m < 0.4) discard;
  float rim = step(0.4, m) - step(0.65, m);
  oColor = vec4(mix(BP_PAPER * 1.3, BP_INK, rim), vCol.a);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
void main(){
  vec3 d = viewDir(vUv);
  vec3 col = vec3(0.045, 0.17, 0.38) * (0.92 + 0.12 * (1.0 - abs(vUv.y - 0.5)));
  // drawing-board grid in screen space: a fine and a bold rule
  vec2 g = gl_FragCoord.xy / 28.0;
  vec2 f = abs(fract(g - 0.5) - 0.5) / fwidth(g);
  float minor = 1.0 - clamp(min(f.x, f.y), 0.0, 1.0);
  vec2 g5 = gl_FragCoord.xy / 140.0; vec2 f5 = abs(fract(g5 - 0.5) - 0.5) / fwidth(g5);
  float major = 1.0 - clamp(min(f5.x, f5.y), 0.0, 1.0);
  col += vec3(0.5, 0.75, 1.0) * (minor * 0.1 + major * 0.2);
  // the sun and moon as drawn circles with centre marks
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.07); float r = length(s.xy);
    if (s.z > 0.0 && uSunVis > 0.05) { float ring = 1.0 - smoothstep(0.03, 0.08, abs(r - 1.0)); float cross = (1.0 - smoothstep(0.0, 0.06, min(abs(s.x), abs(s.y)))) * step(r, 1.35); col += vec3(0.86, 0.94, 1.0) * (ring + cross * 0.8) * uSunVis; }
    vec3 m = discUV(d, uMoonDir, 0.05); float rm = length(m.xy);
    if (m.z > 0.0 && uSunVis > 0.05) col += vec3(0.86, 0.94, 1.0) * (1.0 - smoothstep(0.04, 0.1, abs(rm - 1.0))) * uSunVis;
  }
  col *= 1.0 - uBossDark * 0.5;
  if (uUnderwater > 0.5) col = vec3(0.03, 0.12, 0.3);
  col += uFlash * 0.2;
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  buildPost() {
    const fin = `
out vec4 o;
const vec3 PAPER = vec3(0.045, 0.17, 0.38);
const vec3 INK = vec3(0.86, 0.94, 1.0);
void main(){
  vec2 uv = vUv; vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec3 col = texture(tColor, uv).rgb;
  vec2 e = edgeInfo(uv, 1.0);
  vec2 e2 = edgeInfo(uv, 2.0);
  float line = max(smoothstep(0.012, 0.04, e.x), smoothstep(0.3, 0.6, e.y));
  float bold = smoothstep(0.03, 0.09, e2.x);
  col = mix(col, INK, clamp(line * 0.95 + bold * 0.5, 0.0, 1.0));
  // paper: faint fibres and a vignette of lighter blue at the centre
  float fib = vnoise(uv * vec2(700.0, 500.0)) * 0.5 + vnoise(uv * 120.0) * 0.5;
  col *= 0.97 + fib * 0.06;
  vec2 cc = (uv - 0.5) * asp;
  col *= 1.0 - 0.28 * smoothstep(0.4, 1.0, length(cc));
  // the overlay of dimension lines, callouts, compass and title block
  vec4 ov = sampleOverlayA(uv);
  col = mix(col, ov.rgb, ov.a);
  col = mix(col, vec3(0.9, 0.3, 0.3), uFx.w * 0.2);
  o = vec4(col, 1.0);
}`;
    KIT.makePost(this, [{ name: 'final', frag: fin }]);
  },
  post(ctx, gb, out) {
    this.drawOverlay(ctx);
    KIT.run(this, ctx, gb, out);
  },
  drawOverlay(ctx) {
    const W = Math.max(2, Math.round(ctx.w)), H = Math.max(2, Math.round(ctx.h));
    const o = KIT.overlay(this, W, H), c = o.ctx, g = ctx.game, u = H / 1080;
    const INK = 'rgba(220,240,255,0.95)', DIM = 'rgba(220,240,255,0.55)';
    c.lineCap = 'round'; c.lineJoin = 'round';
    const text = (s, x, y, size, col, align) => { FONTS.draw(c, s, x, y, size * u, { color: col || INK, align: align || 'left', weight: Math.max(1, size * u * 0.11) }); };
    const arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), s = 11 * u; for (const [px, py, dir] of [[x1, y1, 1], [x2, y2, -1]]) { c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * s * dir + Math.cos(a + 2.6) * 0, py + Math.sin(a) * s * dir); c.moveTo(px, py); c.lineTo(px + Math.cos(a + 0.3) * s * dir, py + Math.sin(a + 0.3) * s * dir); c.moveTo(px, py); c.lineTo(px + Math.cos(a - 0.3) * s * dir, py + Math.sin(a - 0.3) * s * dir); c.stroke(); } };
    c.strokeStyle = INK; c.lineWidth = 1.6 * u;
    // dimension lines on the block being looked at
    const t = g && ctx.target && (g.playing || ctx.film) ? ctx.target : null;
    if (t) {
      const x0 = t.x, y0 = t.y, z0 = t.z, off = 0.42;
      const P = (x, y, z) => KIT.project(ctx, x, y, z, W, H);
      const lines = [[[x0, y0 + 1 + off, z0], [x0 + 1, y0 + 1 + off, z0], [x0, y0 + 1, z0], [x0 + 1, y0 + 1, z0], 'x'], [[x0 - off, y0, z0], [x0 - off, y0 + 1, z0], [x0, y0, z0], [x0, y0 + 1, z0], 'y'], [[x0 + 1 + off * 0.2, y0 + 1 + off, z0 + 1 + off], [x0 + 1 + off * 0.2, y0 + 1 + off, z0], [x0 + 1, y0 + 1, z0 + 1], [x0 + 1, y0 + 1, z0], 'z']];
      for (const [a, b, ea, eb, lab] of lines) {
        const pa = P(...a), pb = P(...b), qa = P(...ea), qb = P(...eb);
        if (!pa || !pb || !qa || !qb) continue;
        c.globalAlpha = 0.65; c.beginPath(); c.moveTo(qa[0], qa[1]); c.lineTo(pa[0], pa[1]); c.moveTo(qb[0], qb[1]); c.lineTo(pb[0], pb[1]); c.stroke(); c.globalAlpha = 1;
        c.beginPath(); c.moveTo(pa[0], pa[1]); c.lineTo(pb[0], pb[1]); c.stroke(); arrow(pa[0], pa[1], pb[0], pb[1]);
        text('1.00', (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 - 9 * u, 15, INK, 'center');
      }
      const id = g.world.id(x0, y0, z0), B = PH.BLOCKS[id];
      const cp = P(x0 + 0.5, y0 + 0.5, z0 + 0.5);
      if (cp && B) {
        const d = Math.hypot(g.player.x - x0 - 0.5, g.player.y + 1.6 - y0 - 0.5, g.player.z - z0 - 0.5);
        const lx = cp[0] + 120 * u, ly = cp[1] - 90 * u;
        c.beginPath(); c.moveTo(cp[0], cp[1]); c.lineTo(lx, ly); c.lineTo(lx + 150 * u, ly); c.stroke();
        c.beginPath(); c.arc(cp[0], cp[1], 5 * u, 0, 6.283); c.stroke();
        text((B.label || B.name).toUpperCase(), lx + 8 * u, ly - 6 * u, 17, INK);
        text('POS ' + x0 + ' ' + y0 + ' ' + z0 + '  RNG ' + d.toFixed(1), lx + 8 * u, ly + 20 * u, 12, DIM);
      }
    }
    // callouts on creatures, villagers and machines
    const te = g && ctx.targetEntity && (g.playing || ctx.film) ? ctx.targetEntity : null;
    if (te) {
      const top = KIT.project(ctx, te.x, te.y + te.h + 0.1, te.z, W, H), mid = KIT.project(ctx, te.x, te.y + te.h * 0.5, te.z, W, H);
      if (top && mid) {
        const lx = top[0] + 90 * u, ly = top[1] - 70 * u;
        c.beginPath(); c.moveTo(mid[0], mid[1]); c.lineTo(top[0], top[1]); c.lineTo(lx, ly); c.lineTo(lx + 210 * u, ly); c.stroke();
        c.beginPath(); c.arc(mid[0], mid[1], 5 * u, 0, 6.283); c.stroke();
        const nm = (te.vname ? te.vname + ' · ' : '') + (te.def.name || te.type);
        text(nm.toUpperCase(), lx + 8 * u, ly - 6 * u, 17, INK);
        text('HP ' + Math.ceil(te.hp) + '/' + te.maxHp + '   H ' + te.h.toFixed(1) + '  SPD ' + (te.def.speed || 0).toFixed(1), lx + 8 * u, ly + 20 * u, 12, DIM);
      }
    }
    // compass rose
    if (g && (g.playing || ctx.film) && g.player) {
      const cx = W - 96 * u, cy = 100 * u, r = 54 * u, yaw = g.player.yaw;
      c.lineWidth = 1.5 * u; c.beginPath(); c.arc(cx, cy, r, 0, 6.283); c.stroke(); c.beginPath(); c.arc(cx, cy, r * 0.72, 0, 6.283); c.stroke();
      c.save(); c.translate(cx, cy); c.rotate(yaw);
      for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(0, -r * 1.12); c.lineTo(r * 0.14, -r * 0.2); c.lineTo(0, 0); c.lineTo(-r * 0.14, -r * 0.2); c.closePath(); if (i === 0) { c.fillStyle = INK; c.fill(); } c.stroke(); c.restore(); }
      for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.beginPath(); c.moveTo(0, -r * 0.66); c.lineTo(0, 0); c.stroke(); c.restore(); }
      c.restore();
      c.save(); c.translate(cx, cy); const ang = yaw; text('N', Math.sin(-ang) * r * 1.38, -Math.cos(-ang) * r * 1.38 + 8 * u, 19, INK, 'center'); c.restore();
    }
    // title block
    const bx = W - 460 * u, by = H - 150 * u, bw = 430 * u, bh = 120 * u;
    c.lineWidth = 2 * u; c.strokeRect(bx, by, bw, bh); c.beginPath(); c.moveTo(bx, by + 44 * u); c.lineTo(bx + bw, by + 44 * u); c.moveTo(bx + bw * 0.6, by + 44 * u); c.lineTo(bx + bw * 0.6, by + bh); c.moveTo(bx, by + 82 * u); c.lineTo(bx + bw * 0.6, by + 82 * u); c.stroke();
    text('PRISMHOLD', bx + 12 * u, by + 34 * u, 26, INK);
    const day = g && g.state ? g.state.day + 1 : 1, dimn = g && g.world ? ['OVERWORLD', 'CINDER DEEP', 'PALE REACH'][g.world.dim] : '';
    text('SHEET 1 OF 1 · ' + dimn, bx + 12 * u, by + 70 * u, 13, DIM); text('SCALE 1 BLOCK : 1 M', bx + 12 * u, by + 108 * u, 13, DIM);
    text('DAY ' + day, bx + bw * 0.6 + 14 * u, by + 70 * u, 15, INK); text('REV A', bx + bw * 0.6 + 14 * u, by + 108 * u, 15, INK);
    // cutaway marker
    if (ctx.cutaway) text('SECTION A-A', 40 * u, H - 40 * u, 22, INK);
    KIT.overlayDone(this);
  },
});
