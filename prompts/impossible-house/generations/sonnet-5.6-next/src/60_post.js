// ---------------------------------------------------------------- lens: depth of field, bloom, filmic grade
const FULL_VS = /* glsl */`varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COC_GLSL = /* glsl */`
uniform vec4 uDof;      // x: focus distance, y: aperture (px at 1080p), z: max far px, w: max near px
float cocOf(float d){
  float k = (d - uDof.x) / max(d, 0.05);          // 0 at focus, -> 1 at infinity, negative in front
  float c = k * uDof.y;
  return clamp(c, -uDof.w, uDof.z);
}
`;
const DOF_PRE_FS = /* glsl */`
precision highp float;
uniform sampler2D tColor;
uniform vec2 uTexel;
${COC_GLSL}
varying vec2 vUv;
void main(){
  vec3 sum = vec3(0.0); float wsum = 0.0; float coc = 1e3;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * uTexel;
    vec4 c = texture(tColor, vUv + o);
    float w = 1.0 / (1.0 + max(max(c.r, c.g), c.b) * 0.25);
    sum += c.rgb * w; wsum += w;
    float cc = cocOf(c.a);
    if (abs(cc) < abs(coc)) coc = cc;
  }
  gl_FragColor = vec4(sum / wsum, coc);
}
`;
const DOF_BLUR_FS = /* glsl */`
precision highp float;
uniform sampler2D tHalf;
uniform vec2 uTexel;
uniform float uPx;       // half-res pixels per 1080p pixel
varying vec2 vUv;
void main(){
  vec4 c0 = texture(tHalf, vUv);
  float R = 9.0 * uPx;
  vec3 sum = c0.rgb; float wsum = 1.0; float spread = abs(c0.a) * uPx;
  for (int i = 0; i < 44; i++) {
    float r = sqrt((float(i) + 0.6) / 44.0) * R, a = float(i) * 2.39996323;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
    vec4 s = textureLod(tHalf, uv, 0.0);
    float sc = abs(s.a) * uPx;
    if (s.a > c0.a) sc = min(sc, abs(c0.a) * uPx * 1.6);       // background must not bleed over sharper foreground
    float w = smoothstep(r - 1.0, r + 1.0, sc);
    sum += mix(sum / wsum, s.rgb, w); wsum += 1.0;
  }
  gl_FragColor = vec4(sum / wsum, spread);
}
`;
const DOF_COMP_FS = /* glsl */`
precision highp float;
uniform sampler2D tColor, tBlur;
uniform float uPx;
${COC_GLSL}
varying vec2 vUv;
void main(){
  vec4 c = texture(tColor, vUv);
  vec4 b = texture(tBlur, vUv);
  float coc = abs(cocOf(c.a));
  float nearC = cocOf(c.a) < 0.0 ? coc : 0.0;
  float m = smoothstep(0.7, 2.4, max(coc, nearC));
  gl_FragColor = vec4(mix(c.rgb, b.rgb, m), 1.0);
}
`;
const DOWN_FS = /* glsl */`
precision highp float;
uniform sampler2D tColor; uniform vec2 uTexel; uniform float uFirst;
varying vec2 vUv;
vec3 s(vec2 o){ return texture(tColor, vUv + o * uTexel).rgb; }
float lw(vec3 c){ return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))); }
void main(){
  vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2)), d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0)),
       g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2)), j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
  vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25, g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
  vec3 col;
  if (uFirst > 0.5) {
    float w0 = lw(g0) * 0.5, w1 = lw(g1) * 0.125, w2 = lw(g2) * 0.125, w3 = lw(g3) * 0.125, w4 = lw(g4) * 0.125;
    col = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else col = g0 * 0.5 + (g1 + g2 + g3 + g4) * 0.125;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;
const UP_FS = /* glsl */`
precision highp float;
uniform sampler2D tColor, tAdd; uniform vec2 uTexel;
varying vec2 vUv;
vec3 s(vec2 o){ return texture(tColor, vUv + o * uTexel).rgb; }
void main(){
  vec3 c = s(vec2(0)) * 4.0 + (s(vec2(1, 0)) + s(vec2(-1, 0)) + s(vec2(0, 1)) + s(vec2(0, -1))) * 2.0
         + s(vec2(1, 1)) + s(vec2(-1, 1)) + s(vec2(1, -1)) + s(vec2(-1, -1));
  gl_FragColor = vec4(c / 16.0 * 0.85 + texture(tAdd, vUv).rgb, 1.0);
}
`;
const TONE_FS = /* glsl */`
precision highp float;
uniform sampler2D tColor, tBloom;
uniform float uExposure, uBloom;
varying vec2 vUv;
// ACES (RRT + ODT fit, after Stephen Hill)
vec3 aces(vec3 v){
  const mat3 IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  v = IN * v;
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return clamp(OUT * (a / b), 0.0, 1.0);
}
void main(){
  vec3 c = texture(tColor, vUv).rgb;
  vec3 bl = texture(tBloom, vUv).rgb;
  c = mix(c, bl * 0.2, uBloom) + bl * 0.006;
  c *= uExposure;
  c = aces(c * 1.08);
  // gentle warm grade: lift the shadows toward amber, keep highlights creamy
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.07);
  c += vec3(0.010, 0.004, -0.002) * (1.0 - smoothstep(0.0, 0.45, l));
  c *= mix(vec3(1.0), vec3(1.015, 1.0, 0.972), smoothstep(0.35, 1.0, l));
  vec2 d = vUv - 0.5; d.x *= 1.15;
  c *= 1.0 - 0.30 * smoothstep(0.22, 0.85, dot(d, d) * 1.55);
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}
`;
// Downscale the supersampled frame with a Mitchell filter, encode sRGB, dither (static pattern).
const OUT_FS = /* glsl */`
precision highp float;
uniform sampler2D tColor; uniform vec2 uSrc; uniform float uRatio;
varying vec2 vUv;
float mitchell(float x){
  x = abs(x);
  if (x < 1.0) return (7.0 * x * x * x - 12.0 * x * x + 5.33333) / 6.0;
  if (x < 2.0) return (-2.33333 * x * x * x + 12.0 * x * x - 20.0 * x + 10.66667) / 6.0;
  return 0.0;
}
void main(){
  vec3 c;
  if (uRatio > 1.05) {
    vec2 p = vUv * uSrc - 0.5;
    vec3 sum = vec3(0.0); float w = 0.0;
    float rad = 1.7 * uRatio;
    ivec2 lo = ivec2(ceil(p - rad)), hi = ivec2(floor(p + rad));
    for (int y = lo.y; y <= hi.y; y++) for (int x = lo.x; x <= hi.x; x++) {
      vec2 d = (vec2(x, y) - p) / (uRatio * 0.86);
      float k = mitchell(d.x) * mitchell(d.y);
      sum += texelFetch(tColor, clamp(ivec2(x, y), ivec2(0), ivec2(uSrc) - 1), 0).rgb * k; w += k;
    }
    c = max(sum / w, 0.0);
  } else c = texture(tColor, vUv).rgb;
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  vec2 q = gl_FragCoord.xy;
  float n = fract(52.9829189 * fract(dot(q, vec2(0.06711056, 0.00583715))));
  float n2 = fract(52.9829189 * fract(dot(q + 113.0, vec2(0.06711056, 0.00583715))));
  c += (n + n2 - 1.0) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;

class Post {
  constructor(renderer) {
    this.r = renderer;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.mesh = new THREE.Mesh(tri); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = (fs, u) => { const x = new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }); x.blending = THREE.NoBlending; return x; };
    const U = () => ({ value: null });
    const dof = { value: new THREE.Vector4(5, 6, 6, 5) };
    this.dof = dof;
    this.pre = m(DOF_PRE_FS, { tColor: U(), uTexel: { value: V2() }, uDof: dof });
    this.blur = m(DOF_BLUR_FS, { tHalf: U(), uTexel: { value: V2() }, uPx: { value: 1 } });
    this.comp = m(DOF_COMP_FS, { tColor: U(), tBlur: U(), uPx: { value: 1 }, uDof: dof });
    this.down = m(DOWN_FS, { tColor: U(), uTexel: { value: V2() }, uFirst: { value: 0 } });
    this.up = m(UP_FS, { tColor: U(), tAdd: U(), uTexel: { value: V2() } });
    this.tone = m(TONE_FS, { tColor: U(), tBloom: U(), uExposure: { value: 1 }, uBloom: { value: 0.06 } });
    this.out = m(OUT_FS, { tColor: U(), uSrc: { value: V2() }, uRatio: { value: 1 } });
  }
  rt(w, h, opt = {}) {
    return new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, opt));
  }
  resize(outW, outH, ss, samples) {
    this.dispose();
    const W = Math.round(outW * ss), H = Math.round(outH * ss);
    this.W = W; this.H = H; this.outW = outW; this.outH = outH; this.ss = ss;
    this.hdr = this.rt(W, H, { depthBuffer: true, stencilBuffer: true, samples });
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2);
    this.half = this.rt(hw, hh); this.halfBlur = this.rt(hw, hh);
    this.dofOut = this.rt(W, H);
    this.mips = []; this.ups = [];
    let mw = hw, mh = hh;
    for (let i = 0; i < 7 && mw > 4 && mh > 4; i++) {
      this.mips.push(this.rt(mw, mh)); this.ups.push(this.rt(mw, mh));
      mw = Math.ceil(mw / 2); mh = Math.ceil(mh / 2);
    }
    this.toned = this.rt(W, H);
  }
  dispose() {
    for (const t of [this.hdr, this.half, this.halfBlur, this.dofOut, this.toned, ...(this.mips || []), ...(this.ups || [])]) t?.dispose();
  }
  pass(mat, target) {
    this.mesh.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  run({ exposure = 1, focus = 5, aperture = 5, bloom = 0.06 }) {
    const px = this.H / 1080;
    this.dof.value.set(focus, aperture, aperture * 0.85, aperture * 0.9);
    const hdr = this.hdr.texture;
    this.pre.uniforms.tColor.value = hdr; this.pre.uniforms.uTexel.value.set(1 / this.W, 1 / this.H);
    this.pass(this.pre, this.half);
    this.blur.uniforms.tHalf.value = this.half.texture; this.blur.uniforms.uTexel.value.set(1 / this.half.width, 1 / this.half.height);
    this.blur.uniforms.uPx.value = px * 0.5;
    this.pass(this.blur, this.halfBlur);
    this.comp.uniforms.tColor.value = hdr; this.comp.uniforms.tBlur.value = this.halfBlur.texture; this.comp.uniforms.uPx.value = px;
    this.pass(this.comp, this.dofOut);
    let src = this.dofOut;
    for (let i = 0; i < this.mips.length; i++) {
      this.down.uniforms.tColor.value = src.texture; this.down.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(this.down, this.mips[i]); src = this.mips[i];
    }
    for (let i = this.mips.length - 2; i >= 0; i--) {
      this.up.uniforms.tColor.value = src.texture; this.up.uniforms.tAdd.value = this.mips[i].texture;
      this.up.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.pass(this.up, this.ups[i]); src = this.ups[i];
    }
    this.tone.uniforms.tColor.value = this.dofOut.texture; this.tone.uniforms.tBloom.value = src.texture;
    this.tone.uniforms.uExposure.value = exposure; this.tone.uniforms.uBloom.value = bloom;
    this.pass(this.tone, this.toned);
    this.out.uniforms.tColor.value = this.toned.texture; this.out.uniforms.uSrc.value.set(this.W, this.H);
    this.out.uniforms.uRatio.value = this.W / this.outW;
    this.pass(this.out, null);
  }
}
