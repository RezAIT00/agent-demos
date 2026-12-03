// ------------------------------------------------------------------ light particles with physically sized bokeh
const GLOW_VERT = /* glsl */`
${GLSL_NOISE}
${GLSL_CANOPY}
attribute vec4 iPos;  // xyz, core radius
attribute vec4 iCol;  // rgb, canopy-lit flag
uniform vec4 uLens;   // focus distance, aperture px, max coc px, focal length px (1080-reference)
uniform float uOutScale;
varying vec2 vC; varying vec3 vCol; varying float vDepth; varying float vBokeh;
void main(){
  vec4 vp = viewMatrix*vec4(iPos.xyz, 1.0);
  float d = max(-vp.z, 0.05);
  float coc = min(uLens.y*abs(d - uLens.x)/d, uLens.z*1.25);
  float core = iPos.w*uLens.w/d;
  float rad = max(max(core, coc), 1.1);
  float eff = max(core, 1.1);
  float energy = pow(clamp(eff*eff/(rad*rad), 0.0, 1.0), 0.72);
  float lit = iCol.w > 0.5 ? pow(canopyLight(iPos.xyz), 2.0) : 1.0;
  vCol = iCol.rgb*energy*lit;
  vBokeh = clamp((coc - core)/max(rad, 1.0), 0.0, 1.0);
  vC = position.xy; vDepth = d;
  vec4 clip = projectionMatrix*vp;
  clip.xy += position.xy*rad*1.25*2.0/1080.0*clip.w;
  gl_Position = d < 0.12 ? vec4(2.0, 2.0, 2.0, 1.0) : clip;
}`;
const GLOW_FRAG = /* glsl */`
uniform sampler2D tLit; uniform vec2 uRes;
varying vec2 vC; varying vec3 vCol; varying float vDepth; varying float vBokeh;
void main(){
  float r = length(vC)*1.25;
  float disc = smoothstep(1.06, 0.84, r)*(0.82 + 0.28*smoothstep(0.55, 0.95, r));
  float soft = exp(-r*r*3.2);
  float a = mix(soft, disc, smoothstep(0.1, 0.7, vBokeh));
  a *= smoothstep(1.24, 0.9, r);
  if (a < 0.002) discard;
  float sd = textureLod(tLit, gl_FragCoord.xy/uRes, 0.0).a;
  a *= smoothstep(vDepth - 0.5, vDepth + 0.15, sd);
  gl_FragColor = vec4(vCol*a, 1.0);
}`;
class GlowSystem {
  constructor(cap) {
    this.cap = cap; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = [new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)];
    this.a.forEach(x => x.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('iPos', this.a[0]); g.setAttribute('iCol', this.a[1]);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      uniforms: { uSunDir: LU.uSunDir, uDapple: LU.uDapple, uDappleOfs: LU.uDappleOfs, uLens: { value: new THREE.Vector4(10, 10, 30, 1000) }, uOutScale: { value: 1 }, tLit: { value: null }, uRes: { value: new THREE.Vector2(CFG.out, CFG.out) } },
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
    });
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(m);
  }
  begin() { this.n = 0; }
  add(x, y, z, size, r, g, b, lit = 0) {
    if (this.n >= this.cap) return;
    const o = this.n++ * 4, p = this.a[0].array, c = this.a[1].array;
    p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = size;
    c[o] = r; c[o + 1] = g; c[o + 2] = b; c[o + 3] = lit;
  }
  end() {
    this.geo.instanceCount = this.n;
    for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(4, this.n * 4)); a.needsUpdate = true; }
  }
}
const GLOWS = new GlowSystem(6000);

// slow drifting pollen and spores that light up inside the sun shafts
function makeMotes(seed, count, box) {
  const R = rng(seed), list = [];
  for (let i = 0; i < count; i++) list.push({ x: R.range(box[0], box[1]), y: R.range(box[2], box[3]), z: R.range(box[4], box[5]), a: R() * TAU, b: R() * TAU, s: R.range(0.012, 0.035), k: R.range(0.3, 1) });
  return list;
}
function drawMotes(list, t, col) {
  for (const m of list) {
    const x = m.x + Math.sin(t * 0.31 + m.a) * 0.9 + t * 0.12;
    const y = m.y + Math.sin(t * 0.47 + m.b) * 0.5 - t * 0.04;
    const z = m.z + Math.cos(t * 0.27 + m.a * 2) * 0.8;
    GLOWS.add(x, y, z, m.s, col[0] * m.k, col[1] * m.k, col[2] * m.k, 1);
  }
}

// fireflies: wandering paths and soft double flashes, all closed-form in t
function makeFireflies(seed, count, volume) {
  const R = rng(seed), list = [];
  for (let i = 0; i < count; i++) {
    const p = volume(R, i);
    list.push({
      p, amp: [R.range(0.6, 2.6), R.range(0.4, 1.4), R.range(0.6, 2.2)], w: [R.range(0.35, 1.2), R.range(0.5, 1.5), R.range(0.35, 1.1)],
      ph: [R() * TAU, R() * TAU, R() * TAU], period: R.range(1.15, 2.7), off: R(), size: R.range(0.05, 0.085), k: R.range(0.55, 1.25),
    });
  }
  return list;
}
function fireflyAt(f, t) {
  const x = f.p[0] + Math.sin(t * f.w[0] + f.ph[0]) * f.amp[0] + Math.sin(t * f.w[0] * 2.3 + f.ph[1]) * 0.35;
  const y = f.p[1] + Math.sin(t * f.w[1] + f.ph[1]) * f.amp[1] + Math.sin(t * f.w[1] * 2.7 + f.ph[2]) * 0.25;
  const z = f.p[2] + Math.cos(t * f.w[2] + f.ph[2]) * f.amp[2];
  const c = fract(t / f.period + f.off);
  const pulse = Math.exp(-(((c - 0.4) * f.period / 0.17) ** 2)) + 0.55 * Math.exp(-(((c - 0.62) * f.period / 0.12) ** 2));
  return { x, y, z, i: (0.16 + pulse) * f.k };
}
