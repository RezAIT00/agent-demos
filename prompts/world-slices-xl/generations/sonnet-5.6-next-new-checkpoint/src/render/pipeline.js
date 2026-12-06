import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { G, uniforms } from './uniforms.js';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const fsTriangle = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return g;
})();

class Pass {
  constructor(frag, u, extra = {}) {
    this.material = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false, ...extra });
    this.mesh = new THREE.Mesh(fsTriangle, this.material);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }
}

const VIEWPOS = /* glsl */ `
uniform mat4 uInvProj;
uniform float uReversed;
vec3 viewPosAt(vec2 uv, float d){
  float z = uReversed > 0.5 ? d : d*2.0-1.0;
  vec4 p = uInvProj*vec4(uv*2.0-1.0, z, 1.0);
  return p.xyz/p.w;
}
bool isSky(float d){ return uReversed > 0.5 ? d <= 0.0 : d >= 1.0; }
`;

const AO_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform mat4 uProj;
${VIEWPOS}
float hsh(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 posAt(vec2 uv){ return viewPosAt(uv, textureLod(tDepth, uv, 0.0).r); }
void main(){
  float d = textureLod(tDepth, vUv, 0.0).r;
  if (isSky(d)) { gl_FragColor = vec4(1.0, 1e6, 0.0, 1.0); return; }
  vec3 P = viewPosAt(vUv, d);
  float dist = -P.z;
  vec3 px = posAt(vUv + vec2(uTexel.x, 0.0)) - P, nx = P - posAt(vUv - vec2(uTexel.x, 0.0));
  vec3 py = posAt(vUv + vec2(0.0, uTexel.y)) - P, ny = P - posAt(vUv - vec2(0.0, uTexel.y));
  vec3 dx = abs(px.z) < abs(nx.z) ? px : nx;
  vec3 dy = abs(py.z) < abs(ny.z) ? py : ny;
  vec3 N = normalize(cross(dx, dy));
  float R = clamp(dist*0.022, 0.45, 7.0);
  float a0 = hsh(gl_FragCoord.xy)*6.2831853;
  float occ = 0.0;
  const int S = 14;
  float screenR = R*uProj[1][1]/dist*0.5;
  screenR = min(screenR, 0.12);
  for (int i = 0; i < S; i++) {
    float f = (float(i)+0.55)/float(S);
    float ang = a0 + float(i)*2.3999632;
    vec2 off = vec2(cos(ang), sin(ang))*screenR*sqrt(f)*vec2(uProj[0][0]/uProj[1][1], 1.0);
    vec3 Q = posAt(vUv + off);
    vec3 v = Q - P;
    float l2 = dot(v, v);
    float ndv = dot(N, v)/sqrt(l2 + 1e-4);
    occ += max(ndv - 0.12, 0.0) * (1.0 - smoothstep(R*R*0.6, R*R*2.4, l2));
  }
  float ao = clamp(1.0 - occ/float(S)*2.25, 0.0, 1.0);
  gl_FragColor = vec4(ao, dist, 0.0, 1.0);
}
`;

const AO_APPLY = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tAO;
uniform vec2 uTexel;
void main(){
  vec2 c = texture(tAO, vUv).rg;
  float sum = 0.0, w = 0.0;
  for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) {
    vec2 s = texture(tAO, vUv + (vec2(x, y)+0.5)*uTexel).rg;
    float k = exp(-abs(s.g - c.g)/(c.g*0.02 + 0.2));
    sum += s.r*k; w += k;
  }
  float ao = w > 0.0 ? sum/w : c.r;
  float fade = exp(-c.g/1300.0);
  ao = mix(1.0, ao, 0.82*fade);
  gl_FragColor = vec4(mix(vec3(ao*ao*0.55+ao*0.45), vec3(1.0), 0.04), 1.0);
}
`;

const COPY_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tDepth;
void main(){ gl_FragColor = vec4(texture(tColor, vUv).rgb, texture(tDepth, vUv).r); }
`;

const DOWN_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThreshold;
vec3 s(vec2 o){ return texture(tSrc, vUv + o*uTexel).rgb; }
void main(){
  vec3 a=s(vec2(-2,2)), b=s(vec2(0,2)), c=s(vec2(2,2)), d=s(vec2(-2,0)), e=s(vec2(0,0)), f=s(vec2(2,0)), g=s(vec2(-2,-2)), h=s(vec2(0,-2)), i=s(vec2(2,-2)), j=s(vec2(-1,1)), k=s(vec2(1,1)), l=s(vec2(-1,-1)), m=s(vec2(1,-1));
  vec3 col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  if (uThreshold > 0.0) {
    col = min(col, vec3(40.0));
    float br = max(col.r, max(col.g, col.b));
    float soft = clamp(br - uThreshold + 0.6, 0.0, 1.2);
    soft = soft*soft/(4.0*0.6+1e-4);
    col *= max(soft, br - uThreshold)/max(br, 1e-4);
  }
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

const UP_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
vec3 s(vec2 o){ return texture(tSrc, vUv + o*uTexel).rgb; }
void main(){
  vec3 col = s(vec2(0))*4.0 + (s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*2.0 + s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1));
  gl_FragColor = vec4(col/16.0*0.82, 1.0);
}
`;

const COMPOSITE = /* glsl */ `
varying vec2 vUv;
${COMMON}
uniform sampler2D tHdr;
uniform sampler2D tBloom;
uniform vec2 uSrcTexel;
uniform float uSS;
uniform float uExposure;
uniform float uBloom;
uniform vec4 uShimmer;   // xy screen position of the core, z radius, w strength
uniform vec2 uOutSize;

vec3 aces(vec3 v){
  const mat3 IN = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
  const mat3 OUT = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
  v = IN*v;
  vec3 a = v*(v+0.0245786)-0.000090537;
  vec3 b = v*(0.983729*v+0.4329510)+0.238081;
  return clamp(OUT*(a/b), 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,0.0), vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
vec3 grade(vec3 c){
  // a gentle golden-hour grade: cool the shadows, warm the highlights, keep saturation natural
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  c = mix(c, c*vec3(0.955,0.99,1.07), (1.0-smoothstep(0.0,0.45,l))*0.65);
  c = mix(c, c*vec3(1.045,1.005,0.945), smoothstep(0.35,0.95,l)*0.7);
  c = mix(vec3(l), c, 1.035);
  c = c*c*(3.0-2.0*c)*0.16 + c*0.84;
  return c;
}
void main(){
  vec2 uv = vUv;
  if (uShimmer.w > 0.0) {
    vec2 d = (uv - uShimmer.xy)*vec2(uOutSize.x/uOutSize.y, 1.0);
    float r = length(d*vec2(1.0, 0.7));
    float m = uShimmer.w*(1.0 - smoothstep(uShimmer.z*0.35, uShimmer.z, r));
    if (m > 0.0) {
      float n1 = texture(uNoise, uv*vec2(3.1,2.2) + vec2(0.0, -uTime*0.17)).r - 0.5;
      float n2 = texture(uNoise, uv*vec2(2.4,2.9) + vec2(0.31, -uTime*0.23)).g - 0.5;
      uv += vec2(n1, n2)*0.0105*m;
    }
  }
  vec3 acc = vec3(0.0);
  vec3 bloom = texture(tBloom, uv).rgb*uBloom;
  if (uSS > 1.25) {
    vec2 o = uSrcTexel*uSS*0.25;
    vec2 off[4] = vec2[4](vec2(-1,-1), vec2(1,-1), vec2(-1,1), vec2(1,1));
    for (int i = 0; i < 4; i++) acc += aces((texture(tHdr, uv + off[i]*o).rgb + bloom)*uExposure);
    acc *= 0.25;
  } else {
    acc = aces((texture(tHdr, uv).rgb + bloom)*uExposure);
  }
  vec3 c = toSRGB(acc);
  c = grade(c);
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q, q)*dot(q, q)*0.55 - dot(q,q)*0.07;
  vec2 px = floor(vUv*uOutSize);
  float f = floor(uTime*30.0 + 0.5);
  float g1 = hash13(vec3(px, mod(f, 997.0))) - 0.5;
  float g2 = hash13(vec3(px*1.37 + 17.0, mod(f, 983.0))) - 0.5;
  float lum = dot(c, vec3(0.299,0.587,0.114));
  c += (g1 + g2)*0.5*0.019*(1.0 - lum*0.75);
  c += (hash12(px + 3.1) - 0.5)/255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;

export class Pipeline {
  constructor(renderer, { reversed, ss = 1, samples = 4 }) {
    this.renderer = renderer;
    this.reversed = reversed;
    this.ss = ss;
    this.samples = samples;
    this.outW = 1;
    this.outH = 1;
    this.exposure = 0.78;

    this.ao = new Pass(AO_FRAG, { tDepth: { value: null }, uTexel: { value: new THREE.Vector2() }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uReversed: { value: reversed ? 1 : 0 } });
    this.aoApply = new Pass(AO_APPLY, { tAO: { value: null }, uTexel: { value: new THREE.Vector2() } }, {
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.copy = new Pass(COPY_FRAG, { tColor: { value: null }, tDepth: { value: null } });
    this.down = new Pass(DOWN_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
    this.up = new Pass(UP_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, { transparent: true, blending: THREE.AdditiveBlending });
    this.composite = new Pass(COMPOSITE, uniforms({
      tHdr: { value: null }, tBloom: { value: null }, uSrcTexel: { value: new THREE.Vector2() }, uSS: { value: ss }, uExposure: { value: this.exposure },
      uBloom: { value: 0.065 }, uShimmer: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uOutSize: { value: new THREE.Vector2() },
    }, false));

    this.main = null;
    this.bloomTargets = [];
  }

  setSize(outW, outH, ss = this.ss) {
    this.outW = outW;
    this.outH = outH;
    this.ss = ss;
    const w = Math.round(outW * ss), h = Math.round(outH * ss);
    this.w = w;
    this.h = h;
    this.dispose();
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples, depthTexture: depth, depthBuffer: true });
    this.sceneCopy = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false });
    const aw = Math.max(1, Math.round(Math.min(w, outW * 1.5) / 2)), ah = Math.max(1, Math.round(Math.min(h, outH * 1.5) / 2));
    this.aoTarget = new THREE.WebGLRenderTarget(aw, ah, { type: THREE.HalfFloatType, depthBuffer: false });
    this.aoTarget.texture.minFilter = this.aoTarget.texture.magFilter = THREE.NearestFilter;
    this.bloomTargets = [];
    let bw = Math.round(outW / 2), bh = Math.round(outH / 2);
    for (let i = 0; i < 6; i++) {
      this.bloomTargets.push(new THREE.WebGLRenderTarget(Math.max(1, bw), Math.max(1, bh), { type: THREE.HalfFloatType, depthBuffer: false }));
      bw = Math.round(bw / 2);
      bh = Math.round(bh / 2);
    }
  }

  dispose() {
    if (!this.main) return;
    this.main.dispose();
    this.sceneCopy.dispose();
    this.aoTarget.dispose();
    this.bloomTargets.forEach((t) => t.dispose());
  }

  // start compiling every pass program; returns promises
  precompile() {
    const r = this.renderer;
    const out = [];
    const go = (pass, target) => {
      r.setRenderTarget(target);
      out.push(r.compileAsync(pass.scene, pass.camera));
    };
    go(this.ao, this.aoTarget);
    go(this.aoApply, this.main);
    go(this.copy, this.sceneCopy);
    go(this.down, this.bloomTargets[0]);
    go(this.up, this.bloomTargets[0]);
    go(this.composite, null);
    return out;
  }

  render(scene, camera, { target = null, shimmer = null, transparent = true } = {}) {
    const r = this.renderer;
    // opaque geometry and sky
    camera.layers.set(0);
    r.setRenderTarget(this.main);
    r.clear(true, true, false);
    r.render(scene, camera);

    // ambient occlusion from the resolved depth, multiplied back into the colour
    const au = this.ao.material.uniforms;
    au.tDepth.value = this.main.depthTexture;
    au.uTexel.value.set(1 / this.aoTarget.width, 1 / this.aoTarget.height);
    au.uProj.value.copy(camera.projectionMatrix);
    au.uInvProj.value.copy(camera.projectionMatrixInverse);
    this.ao.render(r, this.aoTarget);
    this.aoApply.material.uniforms.tAO.value = this.aoTarget.texture;
    this.aoApply.material.uniforms.uTexel.value.set(1 / this.aoTarget.width, 1 / this.aoTarget.height);
    this.aoApply.render(r, this.main);

    if (transparent) {
      this.copy.material.uniforms.tColor.value = this.main.texture;
      this.copy.material.uniforms.tDepth.value = this.main.depthTexture;
      this.copy.render(r, this.sceneCopy);
      G.uScene.value = this.sceneCopy.texture;
      G.uProj.value.copy(camera.projectionMatrix);
      G.uInvProj.value.copy(camera.projectionMatrixInverse);
      G.uRes.value.set(this.w, this.h);
      G.uReversed.value = this.reversed ? 1 : 0;
      camera.layers.set(10);
      r.setRenderTarget(this.main);
      r.render(scene, camera);
      camera.layers.set(0);
    }

    // bloom
    let src = this.main.texture, sw = this.w, sh = this.h;
    const du = this.down.material.uniforms;
    for (let i = 0; i < this.bloomTargets.length; i++) {
      du.tSrc.value = src;
      du.uTexel.value.set(1 / sw, 1 / sh);
      du.uThreshold.value = i === 0 ? 1.55 : 0;
      this.down.render(r, this.bloomTargets[i]);
      src = this.bloomTargets[i].texture;
      sw = this.bloomTargets[i].width;
      sh = this.bloomTargets[i].height;
    }
    const uu = this.up.material.uniforms;
    for (let i = this.bloomTargets.length - 1; i > 0; i--) {
      const s = this.bloomTargets[i];
      uu.tSrc.value = s.texture;
      uu.uTexel.value.set(1 / s.width, 1 / s.height);
      this.up.render(r, this.bloomTargets[i - 1]);
    }

    const cu = this.composite.material.uniforms;
    cu.tHdr.value = this.main.texture;
    cu.tBloom.value = this.bloomTargets[0].texture;
    cu.uSrcTexel.value.set(1 / this.w, 1 / this.h);
    cu.uSS.value = this.ss;
    cu.uExposure.value = this.exposure;
    cu.uOutSize.value.set(this.outW, this.outH);
    if (shimmer) cu.uShimmer.value.copy(shimmer);
    else cu.uShimmer.value.set(0.5, 0.5, 0, 0);
    this.composite.render(r, target);
  }
}
