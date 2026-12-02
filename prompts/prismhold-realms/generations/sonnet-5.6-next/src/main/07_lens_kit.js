// ---------------------------------------------------------------------------------------------
// LENS KIT: shared GLSL helpers, a small multi-pass post runner and an overlay canvas texture,
// used by the stylised Lenses. Everything is generated here; nothing is loaded.
// ---------------------------------------------------------------------------------------------
const KIT_GEN = `
float kitLuma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float kitFaceShade(vec3 n){ return abs(n.y) > 0.5 ? (n.y > 0.0 ? 1.0 : 0.5) : (abs(n.x) > abs(n.z) ? 0.66 : 0.82); }
vec3 kitHue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
float kitBayer4(vec2 p){ vec2 q = mod(floor(p), 4.0); float i = q.x + q.y * 4.0;
  const float B[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (B[int(i)] + 0.5) / 16.0; }
vec3 kitBlockLight(vec4 L){ return vec3(L.y, L.z, L.w); }
`;
const KIT_EDGE = `
// proximity to a convex face edge (0 far, 1 on the edge); width in face units
float kitConvex(vec2 uv, float w){
  vec4 d = vec4(uv.x, 1.0 - uv.x, uv.y, 1.0 - uv.y); float e = 0.0;
  for (int i = 0; i < 4; i++) { if (((vEdges >> (i * 2)) & 3) == 1) e = max(e, 1.0 - smoothstep(0.0, w, d[i])); }
  return e;
}
// proximity to any face edge that is not flat (convex, concave or a material seam)
float kitAnyEdge(vec2 uv, float w){
  vec4 d = vec4(uv.x, 1.0 - uv.x, uv.y, 1.0 - uv.y); float e = 0.0;
  for (int i = 0; i < 4; i++) { if (((vEdges >> (i * 2)) & 3) != 0) e = max(e, 1.0 - smoothstep(0.0, w, d[i])); }
  return e;
}
`;

const KIT_POST_HEAD = `
uniform sampler2D tColor, tNormal, tDepth, tPrev, tA, tB, tHist, tOverlay;
uniform vec2 uTexel, uRes; uniform vec4 uFx, uExtra;
${GLSL_ENV}
${GLSL_DEPTH}
float kitLuma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float rawDepth(vec2 uv){ return texture(tDepth, uv).r; }
bool isSky(vec2 uv){ return texture(tDepth, uv).r >= 0.9999999; }
float linD(vec2 uv){ float d = texture(tDepth, uv).r; if (d >= 0.9999999) return 4000.0; return length(worldFromDepth(uv, d) - uCamPos); }
vec3 nrm(vec2 uv){ return texture(tNormal, uv).xyz * 2.0 - 1.0; }
// edge strengths on a cross of neighbours r pixels away: x = depth jump, y = normal crease
vec2 edgeInfo(vec2 uv, float r){
  vec2 o = uTexel * r;
  vec2 uL = uv - vec2(o.x, 0.0), uR = uv + vec2(o.x, 0.0), uU = uv + vec2(0.0, o.y), uD = uv - vec2(0.0, o.y);
  bool s0 = isSky(uv), sL = isSky(uL), sR = isSky(uR), sU = isSky(uU), sD = isSky(uD);
  if (s0 && sL && sR && sU && sD) return vec2(0.0);
  float d0 = linD(uv), dl = linD(uL), dr = linD(uR), du = linD(uU), dd = linD(uD);
  float ref = max(d0, 0.5);
  float de = max(max(abs(d0 - dl), abs(d0 - dr)), max(abs(d0 - du), abs(d0 - dd))) / ref;
  if (s0 != sL || s0 != sR || s0 != sU || s0 != sD) de = max(de, 1.0);
  float far = 1.0 - smoothstep(0.55 * uRenderDist, 0.96 * uRenderDist, min(min(d0, dl), min(min(dr, du), dd)));
  de *= far;
  float ne = 0.0;
  if (!s0) {
    vec3 n0 = nrm(uv);
    if (!sL) ne = max(ne, 1.0 - dot(n0, nrm(uL))); if (!sR) ne = max(ne, 1.0 - dot(n0, nrm(uR)));
    if (!sU) ne = max(ne, 1.0 - dot(n0, nrm(uU))); if (!sD) ne = max(ne, 1.0 - dot(n0, nrm(uD)));
  }
  return vec2(de, ne * far);
}
vec3 kitSpectrum(float t){ return clamp(vec3(1.5 - abs(t * 4.0 - 1.0), 1.5 - abs(t * 4.0 - 2.0), 1.5 - abs(t * 4.0 - 3.0)), 0.0, 1.0); }
float kitBayer4(vec2 p){ vec2 q = mod(floor(p), 4.0); float i = q.x + q.y * 4.0;
  const float B[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (B[int(i)] + 0.5) / 16.0; }
vec3 sampleOverlay(vec2 uv){ vec4 o = texture(tOverlay, uv); return o.rgb; }
vec4 sampleOverlayA(vec2 uv){ return texture(tOverlay, uv); }
`;

const KIT = {
  gen: KIT_GEN, edge: KIT_EDGE,
  // define a chain of full-screen passes for a Lens. Each pass: { name, frag, scale, a, b, history, uniforms, before(pass, ctx, lens, res) }
  makePost(lens, passes) {
    lens.kitPasses = passes.map((d) => {
      const u = Object.assign({ tColor: uni(null), tNormal: uni(null), tDepth: uni(null), tPrev: uni(null), tA: uni(null), tB: uni(null), tHist: uni(null), tOverlay: uni(null), uTexel: uni(new THREE.Vector2()), uRes: uni(new THREE.Vector2()), uFx: uni(new THREE.Vector4()), uExtra: uni(new THREE.Vector4()) }, U, d.uniforms || {});
      return { def: d, u, mat: fsMat(KIT_POST_HEAD + d.frag, u, d.opts) };
    });
    lens.postMats = lens.kitPasses.map(k => k.mat);
  },
  run(lens, ctx, gb, out) {
    const T = lens.targets, passes = lens.kitPasses, w = gb.width, h = gb.height, res = {};
    let prev = null;
    for (let i = 0; i < passes.length; i++) {
      const P = passes[i], d = P.def, last = i === passes.length - 1;
      const sw = Math.max(1, Math.round(w * (d.scale || 1))), sh = Math.max(1, Math.round(h * (d.scale || 1)));
      const name = d.name || 'p' + i;
      let target;
      if (last) target = out;
      else if (d.history) { lens.histFlip = lens.histFlip || {}; const f = lens.histFlip[name] = !lens.histFlip[name]; target = T.get(name + (f ? 'A' : 'B'), sw, sh, { type: d.type }); const other = T.get(name + (f ? 'B' : 'A'), sw, sh, { type: d.type }); P.u.tHist.value = (!ctx.film && lens.histKey === sw + 'x' + sh) ? other.texture : KIT.blankTex(); lens.histKey = sw + 'x' + sh; }
      else target = T.get(name, sw, sh, { type: d.type });
      const u = P.u;
      u.tColor.value = gb.textures[0]; u.tNormal.value = gb.textures[1]; u.tDepth.value = gb.depthTexture; u.tPrev.value = prev ? prev.texture : gb.textures[0];
      u.tA.value = d.a ? res[d.a].texture : null; u.tB.value = d.b ? res[d.b].texture : null;
      u.tOverlay.value = lens.overlayTex || KIT.blankTex();
      u.uTexel.value.set(1 / w, 1 / h); if (last) u.uRes.value.set(ctx.w, ctx.h); else u.uRes.value.set(sw, sh); u.uFx.value.set(ctx.speed || 0, ctx.sprinting ? 1 : 0, ctx.impact || 0, ctx.hurt || 0);
      if (d.before) d.before(P, ctx, lens, res, gb);
      GFX.pass(P.mat, target);
      res[name] = target; prev = target;
    }
  },
  blankTex() { if (!this._blank) { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; this._blank = t; } return this._blank; },
  // a 2D canvas that lenses draw labels and dimension lines onto; uploaded as a texture each frame
  overlay(lens, w, h) {
    let o = lens.overlay;
    if (!o || o.canvas.width !== w || o.canvas.height !== h) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.LinearSRGBColorSpace;
      o = lens.overlay = { canvas: cv, ctx: cv.getContext('2d'), tex };
      lens.overlayTex = tex;
    }
    o.ctx.clearRect(0, 0, w, h);
    return o;
  },
  overlayDone(lens) { if (lens.overlay) lens.overlay.tex.needsUpdate = true; },
  // project a world position to overlay pixels
  project(ctx, x, y, z, w, h) {
    const v = new THREE.Vector3(x, y, z).project(ctx.camera);
    return v.z > 1 || v.z < -1 ? null : [(v.x * 0.5 + 0.5) * w, (1 - (v.y * 0.5 + 0.5)) * h, v.z];
  },
  // keep the camera's aspect and matrices consistent with a fixed screen shape
  setAspect(ctx, aspect) {
    const cam = ctx.camera; cam.aspect = aspect; cam.updateProjectionMatrix();
    U.uViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uInvViewProj.value.copy(U.uViewProj.value).invert();
    U.uProj.value.copy(cam.projectionMatrix); U.uInvProj.value.copy(cam.projectionMatrixInverse);
  },
  // shared sky pieces
  skyStars: `
vec3 kitStars(vec3 d, float density, float scale){ vec3 g = floor(d * scale); float s = step(1.0 - density, hash13(g)); return vec3(s * (0.55 + 0.45 * hash13(g + 5.0))); }
`,
};
