
// ------------------------------------------------------------------------------------------
// Post: scene (MSAA HDR + depth) -> volumetric clouds/god rays -> composite -> physical DOF ->
//       FX sprites -> Unreal bloom -> lens (flare, CA, vignette) -> ACES/sRGB -> FXAA -> grain/title
// ------------------------------------------------------------------------------------------
const sceneRT = new THREE.WebGLRenderTarget(IW, IH, { type: THREE.HalfFloatType, samples: CAPTURE ? 4 : 2, depthBuffer: true });
sceneRT.depthTexture = new THREE.DepthTexture(IW, IH, THREE.FloatType);
sceneRT.depthTexture.format = THREE.DepthFormat;
const CW = Math.round(IW * Q.cloudScale), CH = Math.round(IH * Q.cloudScale);
const cloudRT = new THREE.WebGLRenderTarget(CW, CH, { type: THREE.HalfFloatType, depthBuffer: false });
const cocRT = new THREE.WebGLRenderTarget(IW, IH, { type: THREE.HalfFloatType, depthBuffer: false });
const tileRT = new THREE.WebGLRenderTarget(Math.ceil(IW / 8), Math.ceil(IH / 8), { type: THREE.HalfFloatType, depthBuffer: false });
tileRT.texture.minFilter = tileRT.texture.magFilter = THREE.NearestFilter;

class ScenePass extends Pass {
  constructor(scene, camera) { super(); this.scene = scene; this.camera = camera; this.needsSwap = false; }
  render(renderer) {
    renderer.setRenderTarget(sceneRT);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);
  }
}
const VIEW_GLSL = /* glsl */`
uniform sampler2D tDepth; uniform mat4 uInvProj; uniform mat4 uCamWorld; uniform vec3 uCamPos; uniform float uLogFar;
float viewW(vec2 uv){ float d = texture2D(tDepth, uv).x; return d >= 0.99999 ? 1e9 : exp2(d*uLogFar) - 1.0; }
// unproject on the near plane: with near = 4 mm the far-plane w underflows in fp32 and flips/NaNs the ray
vec3 viewDir(vec2 uv){ vec4 v = uInvProj * vec4(uv*2.0 - 1.0, -1.0, 1.0); return normalize(v.xyz / v.w); }
`;
const VIEW_UNI = () => ({ tDepth: { value: sceneRT.depthTexture }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: V3() }, uLogFar: { value: Math.log2(200001) } });

// --- clouds + haze + shafts (raymarched) -------------------------------------------------
const HAZE_GLSL = /* glsl */`
uniform float uHazeD; uniform float uHazeH; uniform float uShaftMax;
uniform sampler2D tSpotShadow; uniform mat4 uSpotMat; uniform vec3 uSpotPos; uniform vec3 uSpotDir; uniform vec3 uSpotCol; uniform float uSpotCos; uniform float uDust; uniform vec3 uDustC;
float hazeDens(vec3 p){ return uHazeD * exp(-max(p.y - SEA_TOP, -400.0)/uHazeH); }
float spotVis(vec3 p){
  vec4 sc = uSpotMat * vec4(p, 1.0); sc.xyz /= sc.w;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 0.0;
  return step(sc.z - 0.0004, unpackD(texture2D(tSpotShadow, sc.xy)));
}
`;
const cloudMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({}, CLOUD_UNI, VIEW_UNI(), {
    uHazeD: { value: 2.4e-5 }, uHazeH: { value: 750 }, uShaftMax: { value: 6000 }, uSteps: { value: Q.cloudSteps }, uLSteps: { value: Q.lightSteps }, uHSteps: { value: Q.hazeSteps },
    tSpotShadow: { value: null }, uSpotMat: { value: new THREE.Matrix4() }, uSpotPos: { value: V3() }, uSpotDir: { value: V3() }, uSpotCol: { value: V3() }, uSpotCos: { value: 0.95 }, uDust: { value: 0 }, uDustC: { value: V3() },
    uFrame: { value: 0 }, uAmbHaze: { value: V3() },
  }),
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv;
    uniform int uSteps; uniform int uLSteps; uniform int uHSteps; uniform float uFrame; uniform vec3 uAmbHaze;
    ${VIEW_GLSL} ${CLOUD_GLSL} ${HAZE_GLSL}
    float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main(){
      vec3 vd = viewDir(vUv);
      vec3 rd = normalize(mat3(uCamWorld) * vd);
      vec3 ro = uCamPos;
      float w = viewW(vUv);
      float tScene = w >= 1e8 ? 1e9 : w / max(-vd.z, 1e-4);
      float jit = ign(gl_FragCoord.xy + vec2(uFrame*5.588, uFrame*3.17));
      float tFirst;
      vec4 cl = marchClouds(ro, rd, tScene, jit, uSteps, uLSteps, tFirst);
      // haze / god rays from camera to first contact
      float tEnd = min(tScene, tFirst);
      float tm = min(tEnd, uShaftMax);
      float mu = dot(rd, uSunDir);
      float phS = mix(HG(mu, 0.62), HG(mu, -0.1), 0.25);
      vec3 hs = vec3(0.0); float Th = 1.0;
      float dt = tm / float(uHSteps);
      bool spot = uDust > 0.0;
      for (int i = 0; i < 96; i++) {
        if (i >= uHSteps) break;
        float tt = (float(i) + jit) * dt;
        vec3 p = ro + rd*tt;
        float sd = hazeDens(p);
        float vis = whaleShadow(p);
        vec3 L = uSunCol * vis * phS + uAmbHaze;
        if (spot) {
          // dust suspended in the gallery: sigma_s ~ 0.02 /m, lit by the spot (inverse square, shadowed)
          float dd = 0.02 * uDust * smoothstep(42.0, 18.0, distance(p, uDustC));
          vec3 tl = p - uSpotPos; float dl = length(tl);
          float cone = smoothstep(uSpotCos, uSpotCos + 0.03, dot(tl/dl, uSpotDir));
          float sv = cone > 0.0 ? spotVis(p) : 0.0;
          float phD = HG(-dot(rd, tl/dl), 0.55);
          hs += Th * dd * dt * uSpotCol * cone * sv * phD / max(dl*dl, 0.5);
          hs += Th * dd * dt * vec3(0.05, 0.032, 0.018);
          sd += dd;
        }
        hs += Th * sd * dt * L;
        Th *= exp(-sd*dt);
      }
      // analytic remainder (unshadowed) beyond the marched range
      if (tEnd > tm && tEnd < 1e8) {
        float tE = min(tEnd, 60000.0);
        float y0 = ro.y + rd.y*tm, y1 = ro.y + rd.y*tE;
        float len = tE - tm;
        float k = 1.0/uHazeH;
        float od = abs(rd.y) > 1e-4 ? uHazeD*exp(SEA_TOP*k)*(exp(-y0*k) - exp(-y1*k))/(k*rd.y) : uHazeD*exp(-(y0-SEA_TOP)*k)*len;
        od = max(od, 0.0);
        float Tr = exp(-od);
        hs += Th * (1.0 - Tr) * (uSunCol * phS + uAmbHaze);
        Th *= Tr;
      }
      // cloud contribution is seen through the haze
      vec3 scat = hs + Th * cl.rgb;
      float T = Th * cl.a;
      gl_FragColor = vec4(scat, T);
    }`,
});
class CloudPass extends Pass {
  constructor() { super(); this.needsSwap = false; this.q = new FullScreenQuad(cloudMat); }
  render(renderer) { renderer.setRenderTarget(cloudRT); this.q.render(renderer); }
}
// --- composite sky + scene + clouds --------------------------------------------------------
const compMat = new THREE.ShaderMaterial({
  uniforms: Object.assign(VIEW_UNI(), { tScene: { value: sceneRT.texture }, tCloud: { value: cloudRT.texture }, tSky: { value: null }, uSunDir: { value: SUN_DIR.clone() }, uSunDisk: { value: V3() }, uCloudTexel: { value: new THREE.Vector2(1 / CW, 1 / CH) }, uFull: { value: Q.cloudScale >= 1 ? 1 : 0 }, uSkyI: { value: 1 }, uDbg: { value: 0 } }),
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv;
    uniform sampler2D tScene; uniform sampler2D tCloud; uniform sampler2D tSky; uniform vec3 uSunDir; uniform vec3 uSunDisk; uniform vec2 uCloudTexel; uniform float uFull; uniform float uSkyI; uniform float uDbg;
    ${VIEW_GLSL} ${ATMO_GLSL}
    void main(){
      vec3 vd = viewDir(vUv); vec3 rd = normalize(mat3(uCamWorld) * vd);
      float w = viewW(vUv);
      vec3 col = texture2D(tScene, vUv).rgb;
      if (w >= 1e8) {
        col = texture2D(tSky, dirToSkyUv(rd)).rgb * uSkyI;
        float mu = dot(rd, uSunDir);
        float sd = 0.99996;
        float disk = smoothstep(sd - 0.000012, sd + 0.000004, mu);
        float limb = 0.6 + 0.4*sqrt(max(0.0, 1.0 - (1.0 - mu)/(1.0 - sd + 1e-6)));
        col += uSunDisk * disk * limb;
      }
      vec4 c;
      if (uFull > 0.5) c = texture2D(tCloud, vUv);
      else {
        // depth-aware upsample: pick the low-res tap whose transmittance best matches the full-res depth class
        vec4 best = texture2D(tCloud, vUv); float bd = 1e9; float wl = log2(w + 1.0);
        for (int i = 0; i < 4; i++) {
          vec2 o = vec2(float(i - (i/2)*2) - 0.5, float(i/2) - 0.5) * uCloudTexel;
          vec2 uv2 = vUv + o; float w2 = viewW(uv2); float dd = abs(log2(w2 + 1.0) - wl);
          if (dd < bd) { bd = dd; best = texture2D(tCloud, uv2); }
        }
        c = best;
      }
      if (uDbg > 0.5) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(col * c.a + c.rgb, 1.0);
    }`,
});
class CompositePass extends Pass {
  constructor() { super(); this.q = new FullScreenQuad(compMat); }
  render(renderer, writeBuffer) { renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.q.render(renderer); }
}
// --- physically based depth of field (CoC from thin lens; scatter-as-gather) --------------
const cocMat = new THREE.ShaderMaterial({
  uniforms: Object.assign(VIEW_UNI(), { tColor: { value: null }, uDof: { value: new THREE.Vector4(10, 1, 30, 0) } }),
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec4 uDof; ${VIEW_GLSL}
    void main(){ float w = viewW(vUv); float z = min(w, 1e7);
      float coc = min(uDof.z, uDof.y * abs(z - uDof.x) / max(z, 1e-4));
      vec3 c = texture2D(tColor, vUv).rgb;
      c = min(c, vec3(60.0));
      gl_FragColor = vec4(c, coc); }`,
});
const tileMat = new THREE.ShaderMaterial({
  uniforms: { tCoc: { value: cocRT.texture }, uTexel: { value: new THREE.Vector2(1 / IW, 1 / IH) } },
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tCoc; uniform vec2 uTexel;
    void main(){ float m = 0.0; for (int y=-6;y<=6;y++) for (int x=-6;x<=6;x++) m = max(m, texture2D(tCoc, vUv + vec2(x,y)*uTexel*4.0).a); gl_FragColor = vec4(m); }`,
});
const dofMat = new THREE.ShaderMaterial({
  uniforms: Object.assign(VIEW_UNI(), { tCoc: { value: cocRT.texture }, tTile: { value: tileRT.texture }, uTexel: { value: new THREE.Vector2(1 / IW, 1 / IH) }, uRad: { value: Q.dofTaps }, uMax: { value: 30 } }),
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tCoc; uniform sampler2D tTile; uniform vec2 uTexel; uniform float uRad; uniform float uMax; ${VIEW_GLSL}
    const float GA = 2.39996323;
    void main(){
      vec4 c0 = texture2D(tCoc, vUv);
      float cs = c0.a; float cz = viewW(vUv);
      float tmax = min(texture2D(tTile, vUv).a, uMax);
      if (tmax < 0.6) { gl_FragColor = vec4(c0.rgb, 1.0); return; }
      vec3 acc = c0.rgb; float tot = 1.0;
      float r = uRad;
      float ang = 0.0;
      for (int i = 0; i < 900; i++) {
        if (r >= tmax) break;
        vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uTexel * r;
        vec4 s = texture2D(tCoc, tc);
        float ss = s.a;
        float sz = viewW(tc);
        if (sz > cz) ss = clamp(ss, 0.0, cs*2.0);
        float m = smoothstep(r - 0.5, r + 0.5, ss);
        acc += mix(acc/tot, s.rgb, m); tot += 1.0;
        r += uRad / r; ang += GA;
      }
      gl_FragColor = vec4(acc/tot, 1.0);
    }`,
});
class DOFPass extends Pass {
  constructor() { super(); this.qc = new FullScreenQuad(cocMat); this.qt = new FullScreenQuad(tileMat); this.qd = new FullScreenQuad(dofMat); }
  render(renderer, writeBuffer, readBuffer) {
    cocMat.uniforms.tColor.value = readBuffer.texture;
    renderer.setRenderTarget(cocRT); this.qc.render(renderer);
    renderer.setRenderTarget(tileRT); this.qt.render(renderer);
    renderer.setRenderTarget(writeBuffer); this.qd.render(renderer);
  }
}
// --- FX sprites (additive into the HDR buffer) -------------------------------------------
class FXPass extends Pass {
  constructor(scene, camera) { super(); this.scene = scene; this.camera = camera; this.needsSwap = false; }
  render(renderer, writeBuffer, readBuffer) {
    renderer.setRenderTarget(readBuffer);
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
// --- lens: flare ghosts + starburst, chromatic aberration, vignette (HDR) ------------------
const lensMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uFl: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uFlCol: { value: [V3(), V3()] }, uAspect: { value: IW / IH }, uCA: { value: 0.0022 }, uVig: { value: 0.32 }, uTime: SU.uTime },
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec4 uFl[2]; uniform vec3 uFlCol[2]; uniform float uAspect; uniform float uCA; uniform float uVig;
    vec3 spectral(float x){ return clamp(vec3(abs(x*6.0-3.0)-1.0, 2.0-abs(x*6.0-2.0), 2.0-abs(x*6.0-4.0)), 0.0, 1.0); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c,c);
      vec2 off = c * r2 * uCA * 4.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv - off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv + off).b;
      for (int k = 0; k < 2; k++) {
        vec4 f = uFl[k]; if (f.z <= 0.0) continue;
        vec2 sp = f.xy; vec2 d = (vUv - sp); d.x *= uAspect;
        float rr = length(d);
        // halo + starburst + anamorphic streak around the source
        float ang = atan(d.y, d.x);
        float star = pow(abs(cos(ang*3.0 + f.w)), 60.0) * exp(-rr*7.0) + pow(abs(cos(ang*4.0 + 0.6 + f.w)), 90.0) * exp(-rr*10.0)*0.6;
        float glow = exp(-rr*rr*180.0)*2.0 + exp(-rr*16.0)*0.25;
        float streak = exp(-abs(d.y)*260.0) * exp(-abs(d.x)*2.6) * 0.8;
        vec3 src = uFlCol[k] * f.z;
        col += src * (glow + star*0.9 + streak) * 0.5;
        // ghosts along the axis through the centre
        vec2 axis = 0.5 - sp;
        for (int g = 0; g < 7; g++) {
          float fg = float(g);
          float kk = -0.55 + fg*0.36 + 0.04*sin(fg*3.1);
          vec2 gp = sp + axis * (1.0 + kk);
          vec2 gd = vUv - gp; gd.x *= uAspect;
          float gr = 0.018 + 0.03*fract(fg*0.618);
          float gl = smoothstep(gr, gr*0.65, length(gd)) * (0.6 + 0.4*smoothstep(gr*0.4, gr, length(gd)));
          col += src * gl * spectral(fract(fg*0.37 + 0.1)) * 0.03 * (1.0 - fg*0.08);
        }
        // a faint chromatic ring
        float ring = smoothstep(0.012, 0.0, abs(length((vUv - 0.5)*vec2(uAspect,1.0) - (sp-0.5)*vec2(uAspect,1.0)*-0.2) - 0.32));
        col += src * ring * spectral(fract(length(vUv - sp)*3.0)) * 0.012;
      }
      float v = 1.0 - uVig * pow(length(c*vec2(1.0, 0.8))*1.45, 2.6);
      col *= clamp(v, 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
});
// --- final: grain, fade, title -------------------------------------------------------------
const titleCanvas = document.createElement('canvas'); titleCanvas.width = IW; titleCanvas.height = IH;
const titleTex = new THREE.CanvasTexture(titleCanvas); titleTex.colorSpace = THREE.NoColorSpace;
function drawTitle(a, track) {
  const g = titleCanvas.getContext('2d');
  g.clearRect(0, 0, IW, IH);
  if (a <= 0) { titleTex.needsUpdate = true; return; }
  const s = IH / 1080;
  g.fillStyle = 'rgba(236, 224, 200, 1)';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `300 ${Math.round(58 * s)}px "Helvetica Neue", "Segoe UI", Helvetica, Arial, sans-serif`;
  g.letterSpacing = `${(track * s).toFixed(1)}px`;
  g.fillText('LEVIATHAN ENGINE', IW / 2 + track * s * 0.5, IH / 2 - 6 * s);
  g.fillStyle = 'rgba(200, 160, 90, 0.9)';
  const lw = 260 * s * smooth(0, 1, a * 1.2);
  g.fillRect(IW / 2 - lw / 2, IH / 2 + 42 * s, lw, Math.max(1, 1.4 * s));
  titleTex.needsUpdate = true;
}
const finalMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, tTitle: { value: titleTex }, uTitleA: { value: 0 }, uFade: { value: 1 }, uFrame: { value: 0 }, uGrain: { value: 0.035 }, uRes: { value: new THREE.Vector2(IW, IH) } },
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse; uniform sampler2D tTitle; uniform float uTitleA; uniform float uFade; uniform float uFrame; uniform float uGrain; uniform vec2 uRes;
    float h(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb * uFade;
      vec2 px = floor(vUv*uRes);
      float n = (h(vec3(px, uFrame)) + h(vec3(px + 17.0, uFrame*1.7)) - 1.0);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c += n * uGrain * (0.35 + 0.65*sqrt(clamp(l,0.0,1.0))) * (1.0 - l*0.6);
      vec4 tt = texture2D(tTitle, vec2(vUv.x, vUv.y));
      c = mix(c, tt.rgb, tt.a * uTitleA);
      gl_FragColor = vec4(c, 1.0);
    }`,
});
