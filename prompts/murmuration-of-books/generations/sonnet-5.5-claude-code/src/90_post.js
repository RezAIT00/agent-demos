/* =====================================================================
   Post: temporal accumulation (motion blur + AA), light shafts, depth of
   field, bloom, ACES, lanczos downsample, grain.
   ===================================================================== */
const Q = { w: 1920, h: 1080, ss: 2, samples: 0, volSteps: 44, dofStep: 1.15 };
let RT = null;
const postScene = new THREE.Scene();
const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
postQuad.frustumCulled = false;
postScene.add(postQuad);

function pass(material, target) {
  postQuad.material = material;
  renderer.setRenderTarget(target || null);
  renderer.render(postScene, orthoCam);
}
function pmat(frag, uniforms, extra) {
  return new THREE.ShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: FS_VERT, depthTest: false, depthWrite: false, uniforms,
    fragmentShader: 'layout(location=0) out highp vec4 outColor;\nvarying vec2 vUv;\n' + frag,
  }, extra || {}));
}
let P = null;
function buildPostMaterials() {
  P = {};
  P.accum = pmat(`uniform sampler2D tSrc; uniform float uW; void main(){ vec3 c = texture(tSrc, vUv).rgb; c = max(c, vec3(0.0)); c = min(c, vec3(60.0)); outColor = vec4(c*uW, uW); }`,
    { tSrc: { value: null }, uW: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });

  P.vol = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
    uniforms: Object.assign({}, G, { tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uNear: { value: 0.1 }, uFar: { value: 500 }, uSteps: { value: 44 }, uInside: { value: 1 }, uRays: { value: 1 }, uFrame: { value: 0 } }),
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      layout(location=0) out highp vec4 outColor;
      varying vec2 vUv;
      uniform sampler2D tDepth; uniform mat4 uInvProj, uCamWorld; uniform float uNear, uFar, uInside, uRays, uFrame;
      uniform int uSteps;
      uniform highp sampler3D uNoise3;
      ${GLSL_NOISE}
      ${GLSL_MOON}
      ${GLSL_LIGHT}
      void main(){
        float z = texture(tDepth, vUv).x;
        vec4 v = uInvProj*vec4(vUv*2.0-1.0, 1.0, 1.0); vec3 vdir = v.xyz/v.w; vdir /= -vdir.z;
        float viewZ = uNear*uFar/(uFar - z*(uFar - uNear));
        vec3 ro = uCamWorld[3].xyz;
        vec3 rdv = mat3(uCamWorld)*vdir;
        float len = length(rdv); vec3 rd = rdv/len;
        float dist = viewZ*len;
        float tmax = min(dist, 80.0);
        vec3 sum = vec3(0.0);
        if (uInside > 0.001) {
          float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame*0.618034);
          float cs = dot(rd, uMoon);
          const float g = 0.52;
          float hg = (1.0 - g*g)/pow(1.0 + g*g - 2.0*g*cs, 1.5);
          float phase = 0.35 + 0.65*hg;
          float prev = 0.0;
          for (int i = 0; i < uSteps; i++) {
            float u = (float(i) + jit)/float(uSteps);
            float s = tmax*u*(0.35 + 0.65*u);
            float ds = tmax*(0.35 + 1.3*u)/float(uSteps);
            vec3 p = ro + rd*s;
            if (p.y < 0.0 || p.y > 43.0) continue;
            float n = texture(uNoise3, p*0.075 + vec3(uTime*0.011, -uTime*0.007, uTime*0.015)).r;
            float n2 = texture(uNoise3, p*0.31 - vec3(uTime*0.03, uTime*0.012, 0.0)).r;
            float dens = clamp(0.25 + 1.9*(n - 0.32) + 0.8*(n2 - 0.5), 0.05, 1.8);
            float m = moonMask(p);
            vec3 uvw = (p - uLFMin)*uLFInv;
            vec3 irr = texture(uLF, uvw).rgb*flickerAt(p);
            vec3 inb = step(vec3(0.0), uvw)*step(uvw, vec3(1.0));
            irr *= inb.x*inb.y*inb.z;
            float T = exp(-s*0.016);
            sum += T*ds*(MOONCOL*m*phase*0.019*uRays*dens*dens + irr*0.0030*(0.5 + 0.5*dens) + vec3(0.00005,0.00007,0.00014));
          }
          sum *= uInside;
        }
        outColor = vec4(sum, viewZ);
      }`,
  });
  P.vol.uniforms.uNoise3 = G.uNoise3;

  P.comp = pmat(`
    uniform sampler2D tSrc, tVol, tDepth; uniform vec2 uVolPx; uniform float uNear, uFar, uInside;
    void main(){
      vec3 col = texture(tSrc, vUv).rgb;
      float z = texture(tDepth, vUv).x;
      float vz = uNear*uFar/(uFar - z*(uFar - uNear));
      vec2 base = floor(vUv*uVolPx - 0.5), fr = fract(vUv*uVolPx - 0.5);
      vec3 acc = vec3(0.0); float wsum = 0.0;
      for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
        vec2 o = vec2(float(i), float(j));
        vec4 s = texture(tVol, (base + o + 0.5)/uVolPx);
        vec2 d = o - fr;
        float w = exp(-dot(d,d)*0.85)/(0.03 + abs(log(max(s.a,0.01)/max(vz,0.01)))*2.0);
        acc += s.rgb*w; wsum += w;
      }
      col *= mix(1.0, exp(-min(vz, 90.0)*0.0022), uInside);
      col += acc/max(wsum, 1e-5);
      outColor = vec4(col, vz);
    }`, { tSrc: { value: null }, tVol: { value: null }, tDepth: { value: null }, uVolPx: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 500 }, uInside: { value: 1 } });

  /* depth of field: gather at output resolution; alpha of tSrc carries view depth */
  P.dofDown = pmat(`
    uniform sampler2D tSrc; uniform vec2 uTexel;
    void main(){
      vec4 a = texture(tSrc, vUv + uTexel*vec2(-0.5,-0.5)), b = texture(tSrc, vUv + uTexel*vec2(0.5,-0.5)), c = texture(tSrc, vUv + uTexel*vec2(-0.5,0.5)), d = texture(tSrc, vUv + uTexel*vec2(0.5,0.5));
      outColor = vec4((a.rgb+b.rgb+c.rgb+d.rgb)*0.25, min(min(a.a,b.a), min(c.a,d.a)));
    }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  P.dof = pmat(`
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFocus, uAp, uStep, uPxScale;
    float cocOf(float d){ return clamp(uAp*abs(1.0 - uFocus/max(d, 0.02)), 0.0, 22.0)*uPxScale; }
    void main(){
      vec4 c = texture(tSrc, vUv);
      float cd = c.a, cs = cocOf(cd);
      vec3 col = c.rgb; float tot = 1.0, avg = cs;
      float radius = uStep, maxR = 22.0*uPxScale;
      float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
      float ang = jit*6.2831853;
      for (int i = 0; i < 220; i++) {
        if (radius >= maxR) break;
        ang += 2.39996323;
        vec2 tc = vUv + vec2(cos(ang), sin(ang))*uTexel*radius;
        vec4 s = texture(tSrc, tc);
        float ss = cocOf(s.a);
        if (s.a > cd) ss = clamp(ss, 0.0, cs*2.0);
        float m = smoothstep(radius - 0.5, radius + 0.5, ss);
        col += mix(col/tot, s.rgb, m);
        avg += mix(avg/tot, ss, m);
        tot += 1.0;
        radius += uStep/radius*1.6;
      }
      outColor = vec4(col/tot, avg/tot);
    }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFocus: { value: 10 }, uAp: { value: 0 }, uStep: { value: 1.15 }, uPxScale: { value: 1 } });
  P.dofMix = pmat(`
    uniform sampler2D tSrc, tDof; uniform float uFocus, uAp, uPxScale;
    void main(){
      vec4 s = texture(tSrc, vUv), d = texture(tDof, vUv);
      float coc = clamp(uAp*abs(1.0 - uFocus/max(s.a, 0.02)), 0.0, 22.0)*uPxScale;
      float k = smoothstep(0.45, 1.6, max(coc, d.a));
      outColor = vec4(mix(s.rgb, d.rgb, k), s.a);
    }`, { tSrc: { value: null }, tDof: { value: null }, uFocus: { value: 10 }, uAp: { value: 0 }, uPxScale: { value: 1 } });

  P.down = pmat(`
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uKaris;
    vec3 s(float x, float y){ return texture(tSrc, vUv + uTexel*vec2(x,y)).rgb; }
    float kw(vec3 c){ return mix(1.0, 1.0/(1.0 + dot(c, vec3(0.2126,0.7152,0.0722))), uKaris); }
    void main(){
      vec3 a=s(-2.,2.), b=s(0.,2.), c=s(2.,2.), d=s(-2.,0.), e=s(0.,0.), f=s(2.,0.), g=s(-2.,-2.), h=s(0.,-2.), i=s(2.,-2.);
      vec3 j=s(-1.,1.), k=s(1.,1.), l=s(-1.,-1.), m=s(1.,-1.);
      vec3 g0=(j+k+l+m)*0.25, g1=(a+b+d+e)*0.25, g2=(b+c+e+f)*0.25, g3=(d+e+g+h)*0.25, g4=(e+f+h+i)*0.25;
      float w0=kw(g0)*0.5, w1=kw(g1)*0.125, w2=kw(g2)*0.125, w3=kw(g3)*0.125, w4=kw(g4)*0.125;
      outColor = vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4), 1.0);
    }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uKaris: { value: 0 } });
  P.up = pmat(`
    uniform sampler2D tSrc, tAdd; uniform vec2 uTexel; uniform float uW;
    void main(){
      vec3 c = vec3(0.0);
      for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        float w = (x==0 ? 2.0 : 1.0)*(y==0 ? 2.0 : 1.0);
        c += texture(tSrc, vUv + uTexel*vec2(float(x),float(y))).rgb*w;
      }
      outColor = vec4(texture(tAdd, vUv).rgb + c/16.0*uW, 1.0);
    }`, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 0.85 } });

  P.tone = pmat(`
    uniform sampler2D tSrc, tBloom; uniform float uExp, uBloom, uOutside, uFlash;
    vec3 rrt(vec3 v){ vec3 a = v*(v + 0.0245786) - 0.000090537; vec3 b = v*(0.983729*v + 0.4329510) + 0.238081; return a/b; }
    vec3 aces(vec3 c){
      const mat3 inM = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
      const mat3 outM = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
      return clamp(outM*rrt(inM*c), 0.0, 1.0);
    }
    vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
    void main(){
      vec3 col = texture(tSrc, vUv).rgb;
      vec3 bl = texture(tBloom, vUv).rgb;
      col += bl*uBloom;
      vec2 d = (vUv - 0.5)*vec2(1.78, 1.0);
      float vig = 1.0 - smoothstep(0.35, 1.18, length(d))*0.46;
      col *= uExp*vig*(1.0 + uFlash);
      col = aces(col*1.28);
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      /* split tone: cool in the shadows, gold in the lights */
      vec3 shadowTint = mix(vec3(0.97,0.99,1.06), vec3(0.93,0.99,1.10), uOutside);
      vec3 lightTint = mix(vec3(1.045,1.0,0.94), vec3(1.0,1.0,1.02), uOutside);
      col *= mix(shadowTint, lightTint, smoothstep(0.02, 0.45, l));
      col = mix(vec3(l), col, 1.06);
      outColor = vec4(srgb(clamp(col, 0.0, 1.0)), 1.0);
    }`, { tSrc: { value: null }, tBloom: { value: null }, uExp: { value: 1 }, uBloom: { value: 0.05 }, uOutside: { value: 0 }, uFlash: { value: 0 } });

  P.lanczos = pmat(`
    uniform sampler2D tSrc; uniform vec2 uDir; uniform float uScale, uSrcLen;
    float lz(float x){ x = abs(x); if (x < 1e-4) return 1.0; if (x >= 3.0) return 0.0; float px = 3.14159265*x; return 3.0*sin(px)*sin(px/3.0)/(px*px); }
    void main(){
      float along = dot(vUv, uDir);
      float c = along*uSrcLen - 0.5;
      float i0 = floor(c - 3.0*uScale) + 1.0;
      vec3 acc = vec3(0.0); float ws = 0.0;
      for (int k = 0; k < 20; k++) {
        float i = i0 + float(k);
        float x = (i - c)/uScale;
        if (x > 3.0) break;
        float w = lz(x);
        vec2 uv = mix(vUv, vec2((i + 0.5)/uSrcLen), uDir);
        acc += texture(tSrc, uv).rgb*w; ws += w;
      }
      outColor = vec4(clamp(acc/ws, 0.0, 1.0), 1.0);
    }`, { tSrc: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uScale: { value: 2 }, uSrcLen: { value: 3840 } });

  P.final = pmat(`
    uniform sampler2D tSrc; uniform float uFrame, uFade, uFlip, uGrain; uniform vec2 uRes;
    float h(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y)*p.z); }
    void main(){
      vec2 uv = uFlip > 0.5 ? vec2(vUv.x, 1.0 - vUv.y) : vUv;
      vec3 col = texture(tSrc, uv).rgb;
      vec2 px = floor(uv*uRes);
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      float g1 = h(vec3(px, uFrame)), g2 = h(vec3(px + 71.7, uFrame + 13.0));
      float grain = (g1 + g2 - 1.0);
      vec2 px2 = floor(uv*uRes*0.5);
      float soft = h(vec3(px2, uFrame + 31.0)) + h(vec3(px2 + 19.0, uFrame + 57.0)) - 1.0;
      col += (grain*0.6 + soft*0.4)*uGrain*(0.35 + 0.65*smoothstep(0.0, 0.25, l))*(1.0 - 0.6*smoothstep(0.55, 1.0, l));
      col *= uFade;
      /* triangular dither keeps the dark gradients smooth */
      float d1 = h(vec3(px, uFrame + 101.0)), d2 = h(vec3(px + 5.0, uFrame + 211.0));
      col += (d1 + d2 - 1.0)/255.0*step(0.0005, uFade);
      outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`, { tSrc: { value: null }, uFrame: { value: 0 }, uFade: { value: 1 }, uFlip: { value: 0 }, uGrain: { value: 0.030 }, uRes: { value: new THREE.Vector2(1920, 1080) } });
  P.blit = pmat(`uniform sampler2D tSrc; uniform float uFlip; void main(){ outColor = texture(tSrc, uFlip > 0.5 ? vec2(vUv.x, 1.0 - vUv.y) : vUv); }`, { tSrc: { value: null }, uFlip: { value: 0 } });
}

function setQuality(opts) {
  Object.assign(Q, opts);
  if (RT) for (const k in RT) { const v = RT[k]; if (Array.isArray(v)) v.forEach((r) => r.dispose()); else if (v.dispose) v.dispose(); }
  const W = Q.w, H = Q.h, SW = Math.round(W * Q.ss), SH = Math.round(H * Q.ss);
  const rt = (w, h, type, extra) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: type || THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, extra || {}));
  const depthTexture = new THREE.DepthTexture(SW, SH, THREE.FloatType);
  RT = {
    scene: rt(SW, SH, THREE.HalfFloatType, { depthBuffer: true, depthTexture }),
    accum: rt(SW, SH, THREE.FloatType, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    vol: rt(Math.round(W / 2), Math.round(H / 2), THREE.FloatType, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    comp: rt(SW, SH, THREE.HalfFloatType),
    dofIn: rt(W, H, THREE.HalfFloatType),
    dof: rt(W, H, THREE.HalfFloatType),
    focused: rt(SW, SH, THREE.HalfFloatType),
    tone: rt(SW, SH, THREE.HalfFloatType),
    lz: rt(W, SH, THREE.HalfFloatType),
    out: rt(W, H, THREE.UnsignedByteType),
    final: rt(W, H, THREE.UnsignedByteType),
  };
  RT.bloomDown = []; RT.bloomUp = [];
  let w = W, h = H;
  for (let i = 0; i < 7; i++) {
    RT.bloomDown.push(rt(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    RT.bloomUp.push(rt(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  renderer.setSize(W, H, false);
}

/* ---------- posing the world at an instant ---------- */
let currentCam = null;
const _jit = (i, b) => { let f2 = 1, r = 0; while (i > 0) { f2 /= b; r += f2 * (i % b); i = Math.floor(i / b); } return r; };
function poseScene(t, jx, jy) {
  const SW = RT.scene.width, SH = RT.scene.height;
  const cs = cameraAt(t);
  camera.fov = cs.fov; camera.near = cs.near; camera.far = (t > 35.5 && t < 57.2) ? 6000 : 600;
  camera.aspect = Q.w / Q.h;
  camera.position.copy(cs.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(cs.tgt);
  camera.rotateZ(cs.roll);
  camera.setViewOffset(SW, SH, jx, jy, SW, SH);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  G.uTime.value = t;
  G.uCam.value.copy(cs.pos);
  G.uShatter.value = smooth(T.shatter, T.shatter + 0.45, t);
  G.uWind.value = clamp(windAt(t), 0, 1.5);
  G.uPx.value = SH;
  const ifov = 0.5 / Math.tan(cs.fov * PI / 360);

  const inVis = t < 42.5 || t > 52.8;
  interior.visible = inVis;
  flameGroup.visible = inVis;
  motes.visible = inVis;
  motes.material.uniforms.uFov.value = ifov;
  glowDisc.visible = !inVis;
  exterior.visible = t > 37.8 && t < 56.6;
  cloudGroup.visible = t > 39.4 && t < 55.8;

  const flockOn = t > 12.9 && t < 54.8;
  flockMesh.visible = flockOn;
  const sprAmt = smooth(19.0, 28.0, t) * (1 - smooth(53.5, 54.0, t)) * lerp(1, 0.22, smooth(38.4, 38.5, t)) * lerp(1, 2.0, smooth(43, 45, t));
  sprites.visible = sprAmt > 0.001;
  sprites.material.uniforms.uAmt.value = sprAmt;
  sprites.material.uniforms.uFov.value = ifov;
  if (flockOn) {
    uWhaleM.value.copy(whaleState(t).matrix);
    computeFlock(t, cs.pos);
  } else uWhaleM.value.copy(whaleState(t).matrix);
  loose.visible = t > 13.0;
  updateHero(t, cs.pos);
  updateLastPage(t);
  return cs;
}

function samplesFor(t) {
  if (Q.samples) return Q.samples;
  if (t < 10.3) return 6;
  if (t < 11.6) return 10;
  if (t < 15.5) return 24;
  if (t < 40) return 20;
  if (t < 48) return 12;
  if (t < 55.8) return 24;
  if (t < 57.7) return 16;
  return 6;
}
/* shutter time in seconds: short wherever books must stay legible as books, longer for the rush */
function shutterFor(t) {
  const hero = smooth(11.8, 12.4, t) * (1 - smooth(14.8, 15.6, t));
  const fly = smooth(15.2, 18, t) * (1 - smooth(39.5, 41, t));
  const rush = smooth(52.6, 53.3, t) * (1 - smooth(54.6, 55.2, t));
  return lerp(lerp(lerp(1 / 60, 1 / 160, hero), 1 / 170, fly), 1 / 80, rush);
}

function drawFrame(t, toScreen) {
  t = clamp(t, 0, DUR - 1e-4);
  const frame = Math.round(t * FPS);
  const SW = RT.scene.width, SH = RT.scene.height;
  const N = samplesFor(t);
  const shutter = shutterFor(t);
  const offs = [];
  for (let i = 0; i < N; i++) offs.push({ o: N > 1 ? ((i + 0.5) / N - 0.5) * shutter : 0, i });
  offs.sort((a, b) => Math.abs(b.o) - Math.abs(a.o));
  const mid = cameraAt(t);
  updateNearLights(mid.pos);

  renderer.setRenderTarget(RT.accum); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
  let cs = mid;
  for (const { o, i } of offs) {
    const ts = clamp(t + o, 0, DUR);
    const jx = N > 1 ? _jit(i + 1, 2) - 0.5 : 0, jy = N > 1 ? _jit(i + 1, 3) - 0.5 : 0;
    cs = poseScene(ts, jx, jy);
    renderer.setRenderTarget(RT.scene);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    P.accum.uniforms.tSrc.value = RT.scene.texture;
    P.accum.uniforms.uW.value = 1 / N;
    pass(P.accum, RT.accum);
  }
  currentCam = cs;
  const depth = RT.scene.depthTexture;
  const inside = (t < CUT_T ? 1 : 0) + smooth(54.4, 55.5, t);

  /* light shafts */
  const v = P.vol.uniforms;
  v.tDepth.value = depth;
  v.uInvProj.value.copy(camera.projectionMatrixInverse);
  v.uCamWorld.value.copy(camera.matrixWorld);
  v.uNear.value = camera.near; v.uFar.value = camera.far;
  v.uSteps.value = Q.volSteps;
  v.uInside.value = clamp(inside, 0, 1);
  v.uRays.value = 1.0 - 0.22 * smooth(18, 22, t) * (1 - smooth(34, 36, t)) - 0.25 * smooth(55, 57, t) - 0.42 * smooth(54.8, 55.4, t) * (1 - smooth(56.6, 57.2, t));
  v.uFrame.value = frame % 64;
  pass(P.vol, RT.vol);

  const c = P.comp.uniforms;
  c.tSrc.value = RT.accum.texture; c.tVol.value = RT.vol.texture; c.tDepth.value = depth;
  c.uVolPx.value.set(RT.vol.width, RT.vol.height);
  c.uNear.value = camera.near; c.uFar.value = camera.far; c.uInside.value = clamp(inside, 0, 1);
  pass(P.comp, RT.comp);

  /* depth of field */
  let hdr = RT.comp;
  if (mid.aperture > 0.4) {
    P.dofDown.uniforms.tSrc.value = RT.comp.texture;
    P.dofDown.uniforms.uTexel.value.set(1 / SW, 1 / SH);
    pass(P.dofDown, RT.dofIn);
    const d = P.dof.uniforms;
    d.tSrc.value = RT.dofIn.texture; d.uTexel.value.set(1 / Q.w, 1 / Q.h);
    d.uFocus.value = mid.focus; d.uAp.value = mid.aperture; d.uStep.value = Q.dofStep; d.uPxScale.value = Q.h / 1080;
    pass(P.dof, RT.dof);
    const dm = P.dofMix.uniforms;
    dm.tSrc.value = RT.comp.texture; dm.tDof.value = RT.dof.texture;
    dm.uFocus.value = mid.focus; dm.uAp.value = mid.aperture; dm.uPxScale.value = Q.h / 1080;
    pass(P.dofMix, RT.focused);
    hdr = RT.focused;
  }

  /* bloom */
  let src = hdr, sw = SW, sh = SH;
  for (let i = 0; i < RT.bloomDown.length; i++) {
    const dst = RT.bloomDown[i];
    P.down.uniforms.tSrc.value = src.texture;
    P.down.uniforms.uTexel.value.set(1 / sw * (i === 0 ? Q.ss : 1), 1 / sh * (i === 0 ? Q.ss : 1));
    P.down.uniforms.uKaris.value = i === 0 ? 1 : 0;
    pass(P.down, dst);
    src = dst; sw = dst.width; sh = dst.height;
  }
  let acc = RT.bloomDown[RT.bloomDown.length - 1];
  for (let i = RT.bloomDown.length - 2; i >= 0; i--) {
    P.up.uniforms.tSrc.value = acc.texture;
    P.up.uniforms.tAdd.value = RT.bloomDown[i].texture;
    P.up.uniforms.uTexel.value.set(1 / acc.width, 1 / acc.height);
    pass(P.up, RT.bloomUp[i]);
    acc = RT.bloomUp[i];
  }

  const tn = P.tone.uniforms;
  tn.tSrc.value = hdr.texture; tn.tBloom.value = acc.texture;
  tn.uExp.value = exposureSpline(t)[0];
  tn.uBloom.value = 0.030 + 0.018 * smooth(38.4, 38.7, t) * (1 - smooth(39.5, 41, t));
  tn.uOutside.value = smooth(38.8, 40.5, t) * (1 - smooth(55, 57, t));
  tn.uFlash.value = 0.32 * Math.exp(-Math.abs(t - T.shatter - 0.05) * 9) + 0.18 * Math.exp(-Math.abs(t - T.impact - 0.06) * 8);
  pass(P.tone, RT.tone);

  const lz = P.lanczos.uniforms;
  lz.tSrc.value = RT.tone.texture; lz.uDir.value.set(1, 0); lz.uScale.value = Q.ss; lz.uSrcLen.value = SW;
  pass(P.lanczos, RT.lz);
  lz.tSrc.value = RT.lz.texture; lz.uDir.value.set(0, 1); lz.uSrcLen.value = SH;
  pass(P.lanczos, RT.out);

  const fn = P.final.uniforms;
  fn.tSrc.value = RT.out.texture; fn.uFrame.value = frame; fn.uFade.value = fadeAt(t); fn.uFlip.value = 0;
  fn.uRes.value.set(Q.w, Q.h);
  pass(P.final, RT.final);
  if (toScreen !== false) {
    P.blit.uniforms.tSrc.value = RT.final.texture;
    pass(P.blit, null);
  }
}
function readFrame(buf) {
  /* top-down rows for the encoder */
  P.blit.uniforms.tSrc.value = RT.final.texture;
  P.blit.uniforms.uFlip.value = 1;
  pass(P.blit, RT.out);
  P.blit.uniforms.uFlip.value = 0;
  renderer.readRenderTargetPixels(RT.out, 0, 0, Q.w, Q.h, buf);
  return buf;
}
