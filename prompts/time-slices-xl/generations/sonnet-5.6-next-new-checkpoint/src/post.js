// ───────────────────────────────────────────────────────────────────────────
// HDR pipeline: MSAA scene target, depth-aware copy, ambient occlusion, cloud
// composite, camera motion blur, bloom, ACES tone map, grain and FXAA.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { ctx, G, depthFunc } from './gfx.js';
import { fullscreenTriangle, FS_VS, makeCloudMaterial } from './sky.js';
import { GLSL_NOISE } from './glsl.js';

const tri = fullscreenTriangle();
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(tri, null);
quad.frustumCulled = false;
const qScene = new THREE.Scene();
qScene.add(quad);

export function runPass(material, target) {
  quad.material = material;
  ctx.renderer.setRenderTarget(target);
  ctx.renderer.render(qScene, cam);
}

function pass(fragment, uniforms, extra = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FS_VS,
    fragmentShader: fragment,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...extra,
  });
  m.toneMapped = false;
  return m;
}

const rt = (w, h, opts = {}) =>
  new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    ...opts,
  });

export class Pipeline {
  constructor(width, height, cloudVolume, { samples = 4 } = {}) {
    this.samples = samples;
    this.cloudMat = makeCloudMaterial(cloudVolume);
    this.uniformsAO = { uDepth: { value: null }, uProj: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2() }, uNear: G.uNear };
    this.aoMat = pass(
      /* glsl */ `
      ${GLSL_NOISE}
      uniform sampler2D uDepth; uniform vec4 uProj; uniform vec2 uRes; uniform float uNear;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      vec3 viewPos(vec2 uv){
        float d = texture(uDepth, uv).r;
        float z = d > 0.0 ? uNear/d : 1e6;
        return vec3((uv*2.0-1.0)*uProj.xy*z, -z);
      }
      void main(){
        float d0 = texture(uDepth, vUv).r;
        if(d0 <= 0.0){ outColor = vec4(1.0, 1e6, 0.0, 1.0); return; }
        vec3 p = viewPos(vUv);
        float dist = -p.z;
        vec2 e = 1.0/uRes;
        vec3 px = viewPos(vUv+vec2(e.x,0)) - p, mx = p - viewPos(vUv-vec2(e.x,0));
        vec3 py = viewPos(vUv+vec2(0,e.y)) - p, my = p - viewPos(vUv-vec2(0,e.y));
        vec3 dx = abs(px.z) < abs(mx.z) ? px : mx;
        vec3 dy = abs(py.z) < abs(my.z) ? py : my;
        vec3 n = normalize(cross(dx, dy));
        float R = clamp(dist*0.028, 0.55, 11.0);
        float rpx = R/(uProj.y*dist)*uRes.y*0.5;
        rpx = min(rpx, uRes.y*0.09);
        float ang0 = ign(gl_FragCoord.xy)*6.2831853;
        float occ = 0.0;
        const int N = 14;
        for(int i=0;i<N;i++){
          float t = (float(i)+0.5)/float(N);
          float a = ang0 + float(i)*2.39996;
          vec2 o = vec2(cos(a), sin(a))*max(rpx*sqrt(t), 1.0)*e;
          vec3 q = viewPos(vUv+o) - p;
          float l = length(q) + 1e-4;
          float nd = max(dot(q/l, n) - 0.09, 0.0);
          occ += nd * clamp(1.0 - (l*l)/(R*R*2.5), 0.0, 1.0);
        }
        float ao = clamp(1.0 - occ/float(N)*2.4, 0.0, 1.0);
        ao = mix(ao, 1.0, smoothstep(2500.0, 7000.0, dist)*0.6);
        outColor = vec4(ao, dist, 0.0, 1.0);
      }`,
      this.uniformsAO,
    );
    this.blurMat = pass(
      /* glsl */ `
      uniform sampler2D uTex; uniform vec2 uDir;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      void main(){
        vec2 c = texture(uTex, vUv).rg;
        float sum = c.r, w = 1.0;
        for(int i=-3;i<=3;i++){
          if(i==0) continue;
          vec2 s = texture(uTex, vUv + uDir*float(i)).rg;
          float k = exp(-float(i*i)/8.0)*exp(-abs(s.g-c.g)/(0.02*c.g+0.25));
          sum += s.r*k; w += k;
        }
        outColor = vec4(sum/w, c.g, 0.0, 1.0);
      }`,
      { uTex: { value: null }, uDir: { value: new THREE.Vector2() } },
    );
    // multiplies AO into the scene (ambient-biased: bright pixels keep more light)
    this.aoApply = pass(
      /* glsl */ `
      uniform sampler2D uTex; uniform sampler2D uColor;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      void main(){
        float ao = texture(uTex, vUv).r;
        vec3 c = texture(uColor, vUv).rgb;
        float lum = dot(c, vec3(0.299,0.587,0.114));
        float k = mix(ao, 1.0, smoothstep(0.6, 2.2, lum));
        vec3 tint = mix(vec3(0.86,0.90,1.0), vec3(1.0), k);
        outColor = vec4(vec3(k)*tint, 1.0);
      }`,
      { uTex: { value: null }, uColor: { value: null } },
      { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, transparent: true },
    );
    this.copyMat = pass(
      /* glsl */ `
      uniform sampler2D uColor; uniform sampler2D uDepth; uniform float uNear;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      void main(){
        float d = texture(uDepth, vUv).r;
        float z = d > 0.0 ? min(uNear/d, 60000.0) : 60000.0;
        outColor = vec4(texture(uColor, vUv).rgb, z);
      }`,
      { uColor: { value: null }, uDepth: { value: null }, uNear: G.uNear },
    );
    this.cloudComposite = pass(
      /* glsl */ `
      uniform sampler2D uTex; uniform vec2 uTexel;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      void main(){
        vec4 c = texture(uTex, vUv)*0.4;
        c += texture(uTex, vUv+uTexel*vec2(0.9,0.5))*0.15;
        c += texture(uTex, vUv+uTexel*vec2(-0.9,-0.5))*0.15;
        c += texture(uTex, vUv+uTexel*vec2(-0.5,0.9))*0.15;
        c += texture(uTex, vUv+uTexel*vec2(0.5,-0.9))*0.15;
        outColor = c;
      }`,
      { uTex: { value: null }, uTexel: { value: new THREE.Vector2() } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true },
    );
    this.motionMat = pass(
      /* glsl */ `
      ${GLSL_NOISE}
      uniform sampler2D uColor; uniform sampler2D uDepth; uniform mat4 uReproj; uniform vec4 uProj; uniform float uNear; uniform float uStrength;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      void main(){
        float d = texture(uDepth, vUv).r;
        float z = d > 0.0 ? uNear/d : 40000.0;
        vec4 vp = vec4((vUv*2.0-1.0)*uProj.xy*z, -z, 1.0);
        vec4 q = uReproj*vp;              // previous-frame clip position
        vec2 prev = q.xy/q.w*0.5+0.5;
        vec2 v = (vUv - prev)*uStrength;
        float l = length(v);
        if(l > 0.022) v *= 0.022/l;
        vec3 c0 = texture(uColor, vUv).rgb;
        if(l*1920.0 < 1.2){ outColor = vec4(c0, 1.0); return; }
        const int N = 12;
        float j = ign(gl_FragCoord.xy)-0.5;
        vec3 acc = vec3(0.0); float w = 0.0;
        for(int i=0;i<N;i++){
          float t = (float(i)+0.5+j)/float(N) - 0.5;
          vec3 s = texture(uColor, clamp(vUv + v*t, vec2(0.001), vec2(0.999))).rgb;
          float k = 1.0;
          acc += s*k; w += k;
        }
        outColor = vec4(acc/w, 1.0);
      }`,
      { uColor: { value: null }, uDepth: { value: null }, uReproj: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Vector4() }, uNear: G.uNear, uStrength: { value: 1 } },
    );
    this.downMat = pass(
      /* glsl */ `
      uniform sampler2D uTex; uniform vec2 uTexel; uniform float uFirst;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      vec3 s(vec2 o){ vec3 c = texture(uTex, vUv + o*uTexel).rgb; if(uFirst>0.5){ c = min(c, vec3(40.0)); float l = max(c.r, max(c.g,c.b)); c *= max(l-0.85, 0.0)/(l+1e-4)*0.9 + 0.045; } return c; }
      void main(){
        vec3 a=s(vec2(-2,2)), b=s(vec2(0,2)), c=s(vec2(2,2)), d=s(vec2(-2,0)), e=s(vec2(0,0)), f=s(vec2(2,0)), g=s(vec2(-2,-2)), h=s(vec2(0,-2)), i=s(vec2(2,-2));
        vec3 j=s(vec2(-1,1)), k=s(vec2(1,1)), l=s(vec2(-1,-1)), m=s(vec2(1,-1));
        vec3 col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
        outColor = vec4(col, 1.0);
      }`,
      { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } },
    );
    this.upMat = pass(
      /* glsl */ `
      uniform sampler2D uTex; uniform vec2 uTexel; uniform float uWeight;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      void main(){
        vec3 c = texture(uTex, vUv).rgb*4.0;
        c += texture(uTex, vUv+vec2(uTexel.x,0)).rgb*2.0 + texture(uTex, vUv-vec2(uTexel.x,0)).rgb*2.0;
        c += texture(uTex, vUv+vec2(0,uTexel.y)).rgb*2.0 + texture(uTex, vUv-vec2(0,uTexel.y)).rgb*2.0;
        c += texture(uTex, vUv+uTexel).rgb + texture(uTex, vUv-uTexel).rgb;
        c += texture(uTex, vUv+vec2(uTexel.x,-uTexel.y)).rgb + texture(uTex, vUv+vec2(-uTexel.x,uTexel.y)).rgb;
        outColor = vec4(c/16.0*uWeight, 1.0);
      }`,
      { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } },
      { blending: THREE.AdditiveBlending, transparent: true },
    );
    this.finalMat = pass(
      /* glsl */ `
      ${GLSL_NOISE}
      uniform sampler2D uColor; uniform sampler2D uBloom; uniform float uBloomK; uniform float uExposure; uniform float uFrame; uniform vec2 uRes;
      uniform float uFade; uniform float uGrain;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      const mat3 ACESIn = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
      const mat3 ACESOut = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
      vec3 rrt(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
      void main(){
        vec3 c = texture(uColor, vUv).rgb;
        vec3 b = texture(uBloom, vUv).rgb;
        c += b*uBloomK;
        c *= uExposure;
        c = ACESOut*rrt(ACESIn*(c*1.12));
        c = clamp(c, 0.0, 1.0);
        // golden-hour grade: cool shadows, warm highlights, a touch of contrast
        float l = dot(c, vec3(0.2126,0.7152,0.0722));
        c *= mix(vec3(0.955,0.985,1.055), vec3(1.035,1.0,0.955), smoothstep(0.05, 0.55, l));
        c = mix(vec3(l), c, 1.05);
        c = toSRGB(clamp(c,0.0,1.0));
        c = mix(c, c*c*(3.0-2.0*c), 0.10);
        vec2 q = vUv - 0.5;
        c *= 1.0 - dot(q,q)*0.20;
        // film grain (seeded by frame number, so every render of a time matches)
        float gr = hash12(floor(vUv*uRes) + vec2(uFrame*37.0, uFrame*17.0)) - 0.5;
        c += gr*uGrain*(1.0 - 0.6*l);
        c *= uFade;
        outColor = vec4(c, 1.0);
      }`,
      { uColor: { value: null }, uBloom: { value: null }, uBloomK: { value: 0.55 }, uExposure: { value: 1 }, uFrame: { value: 0 }, uRes: { value: new THREE.Vector2() }, uFade: { value: 1 }, uGrain: { value: 0.022 } },
    );
    this.fxaaMat = pass(
      /* glsl */ `
      uniform sampler2D uTex; uniform vec2 uTexel;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      float lum(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
      void main(){
        vec3 m = texture(uTex, vUv).rgb;
        float lm = lum(m);
        float ln = lum(textureOffset(uTex, vUv, ivec2(0,1)).rgb), ls = lum(textureOffset(uTex, vUv, ivec2(0,-1)).rgb);
        float le = lum(textureOffset(uTex, vUv, ivec2(1,0)).rgb), lw = lum(textureOffset(uTex, vUv, ivec2(-1,0)).rgb);
        float mn = min(lm, min(min(ln,ls), min(le,lw))), mx = max(lm, max(max(ln,ls), max(le,lw)));
        if(mx - mn < max(0.0625, mx*0.125)){ outColor = vec4(m,1.0); return; }
        float lnw = lum(textureOffset(uTex, vUv, ivec2(-1,1)).rgb), lne = lum(textureOffset(uTex, vUv, ivec2(1,1)).rgb);
        float lsw = lum(textureOffset(uTex, vUv, ivec2(-1,-1)).rgb), lse = lum(textureOffset(uTex, vUv, ivec2(1,-1)).rgb);
        vec2 dir = vec2(-((lnw+lne)-(lsw+lse)), ((lnw+lsw)-(lne+lse)));
        float red = max((lnw+lne+lsw+lse)*0.03125, 0.0078125);
        float k = 1.0/(min(abs(dir.x),abs(dir.y))+red);
        dir = clamp(dir*k, -6.0, 6.0)*uTexel;
        vec3 a = 0.5*(texture(uTex, vUv+dir*(1.0/3.0-0.5)).rgb + texture(uTex, vUv+dir*(2.0/3.0-0.5)).rgb);
        vec3 b = a*0.5 + 0.25*(texture(uTex, vUv+dir*-0.5).rgb + texture(uTex, vUv+dir*0.5).rgb);
        float lb = lum(b);
        outColor = vec4((lb<mn||lb>mx) ? a : b, 1.0);
      }`,
      { uTex: { value: null }, uTexel: { value: new THREE.Vector2() } },
    );
    // one-texel depth read for the live page's cursor picking
    this.pickMat = pass(
      /* glsl */ `
      uniform sampler2D uDepth; uniform vec2 uUv; uniform float uNear;
      in vec2 vUv; layout(location=0) out vec4 outColor;
      void main(){ float d = texture(uDepth, uUv).r; outColor = vec4(d > 0.0 ? uNear/d : 0.0, 0.0, 0.0, 1.0); }`,
      { uDepth: { value: null }, uUv: { value: new THREE.Vector2() }, uNear: G.uNear },
    );
    this.pickTarget = rt(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.pickPixel = new Float32Array(4);
    this.width = 0;
    this.setSize(width, height);
  }

  setSize(w, h) {
    w = Math.max(16, Math.floor(w));
    h = Math.max(16, Math.floor(h));
    if (w === this.width && h === this.height) return;
    this.dispose();
    this.width = w;
    this.height = h;
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    depth.format = THREE.DepthFormat;
    this.scene = rt(w, h, { depthBuffer: true, depthTexture: depth, samples: this.samples });
    this.copy = rt(w, h, { minFilter: THREE.LinearFilter });
    const hw = w >> 1;
    const hh = h >> 1;
    this.ao = rt(hw, hh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.ao2 = rt(hw, hh, { minFilter: THREE.LinearFilter });
    this.cloud = rt(hw, hh);
    this.mb = rt(w, h);
    this.bloom = [];
    let bw = hw;
    let bh = hh;
    for (let i = 0; i < 6; i++) {
      this.bloom.push(rt(Math.max(2, bw), Math.max(2, bh)));
      bw >>= 1;
      bh >>= 1;
    }
    this.ldr = rt(w, h, { type: THREE.UnsignedByteType });
    G.uResolution.value.set(w, h);
  }

  dispose() {
    for (const t of [this.scene, this.copy, this.ao, this.ao2, this.cloud, this.mb, this.ldr, ...(this.bloom || [])]) t && t.dispose();
  }

  // projection terms: uProj.xy = 1/P00, 1/P11
  setCamera(camera) {
    const e = camera.projectionMatrix.elements;
    const px = 1 / e[0];
    const py = 1 / e[5];
    this.uniformsAO.uProj.value.set(px, py, 0, 0);
    this.motionMat.uniforms.uProj.value.set(px, py, 0, 0);
    const cu = this.cloudMat.uniforms;
    cu.uCamWorld.value.setFromMatrix4(camera.matrixWorld);
    cu.uProjInv.value.set(px, py);
    cu.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
  }

  // distance along the view axis of whatever was drawn at (u, v) last frame; 0 = sky
  pickDepth(u, v) {
    this.pickMat.uniforms.uDepth.value = this.scene.depthTexture;
    this.pickMat.uniforms.uUv.value.set(u, v);
    runPass(this.pickMat, this.pickTarget);
    ctx.renderer.readRenderTargetPixels(this.pickTarget, 0, 0, 1, 1, this.pickPixel);
    ctx.renderer.setRenderTarget(null);
    return this.pickPixel[0];
  }

  resolveCopy() {
    this.copyMat.uniforms.uColor.value = this.scene.texture;
    this.copyMat.uniforms.uDepth.value = this.scene.depthTexture;
    runPass(this.copyMat, this.copy);
    G.uSceneColor.value = this.copy.texture;
    G.uSceneDepth.value = this.copy.texture;
  }

  applyAO() {
    this.uniformsAO.uDepth.value = this.scene.depthTexture;
    this.uniformsAO.uRes.value.set(this.ao.width, this.ao.height);
    runPass(this.aoMat, this.ao);
    const b = this.blurMat.uniforms;
    b.uTex.value = this.ao.texture;
    b.uDir.value.set(1 / this.ao.width, 0);
    runPass(this.blurMat, this.ao2);
    b.uTex.value = this.ao2.texture;
    b.uDir.value.set(0, 1 / this.ao.height);
    runPass(this.blurMat, this.ao);
    this.aoApply.uniforms.uTex.value = this.ao.texture;
    this.aoApply.uniforms.uColor.value = this.copy.texture;
    runPass(this.aoApply, this.scene);
  }

  clouds() {
    this.cloudMat.uniforms.uDepth.value = this.scene.depthTexture;
    runPass(this.cloudMat, this.cloud);
    this.cloudComposite.uniforms.uTex.value = this.cloud.texture;
    this.cloudComposite.uniforms.uTexel.value.set(1 / this.cloud.width, 1 / this.cloud.height);
    runPass(this.cloudComposite, this.scene);
  }

  finish({ reproj, motion, frame, exposure, output, fade = 1 }) {
    let color = this.scene.texture;
    if (motion > 0) {
      const u = this.motionMat.uniforms;
      u.uColor.value = this.scene.texture;
      u.uDepth.value = this.scene.depthTexture;
      u.uReproj.value.copy(reproj);
      u.uStrength.value = motion;
      runPass(this.motionMat, this.mb);
      color = this.mb.texture;
    }
    // bloom pyramid
    let src = color;
    let sw = this.width;
    let sh = this.height;
    for (let i = 0; i < this.bloom.length; i++) {
      const u = this.downMat.uniforms;
      u.uTex.value = src;
      u.uTexel.value.set(1 / sw, 1 / sh);
      u.uFirst.value = i === 0 ? 1 : 0;
      runPass(this.downMat, this.bloom[i]);
      src = this.bloom[i].texture;
      sw = this.bloom[i].width;
      sh = this.bloom[i].height;
    }
    for (let i = this.bloom.length - 1; i > 0; i--) {
      const u = this.upMat.uniforms;
      u.uTex.value = this.bloom[i].texture;
      u.uTexel.value.set(1 / this.bloom[i].width, 1 / this.bloom[i].height);
      u.uWeight.value = 0.75;
      runPass(this.upMat, this.bloom[i - 1]);
    }
    const f = this.finalMat.uniforms;
    f.uColor.value = color;
    f.uBloom.value = this.bloom[0].texture;
    f.uBloomK.value = 0.30;
    f.uExposure.value = exposure;
    f.uFrame.value = frame;
    f.uFade.value = fade;
    f.uRes.value.set(this.width, this.height);
    runPass(this.finalMat, this.ldr);
    this.fxaaMat.uniforms.uTex.value = this.ldr.texture;
    this.fxaaMat.uniforms.uTexel.value.set(1 / this.width, 1 / this.height);
    runPass(this.fxaaMat, output);
  }
}
