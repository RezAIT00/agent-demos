// ------------------------------------------------------------------ post pipeline
const S = CFG.out * CFG.ss, O = CFG.out;
const hdrRT = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...extra });
const sceneRT = hdrRT(S, S, { depthBuffer: true, samples: CFG.msaa });
sceneRT.depthTexture = new THREE.DepthTexture(S, S, THREE.FloatType);
const accumRT = hdrRT(S, S);
const litRT = hdrRT(S, S);
const aoA = hdrRT(S / 2, S / 2), aoB = hdrRT(S / 2, S / 2);
const VS = Math.round(S / 4);
const volA = hdrRT(VS, VS), volB = hdrRT(VS, VS);
const halfRT = hdrRT(O, O), dofRT = hdrRT(O, O), partRT = hdrRT(O, O);
const bloomDown = [], bloomUp = [];
for (let i = 1, s = Math.round(O / 2); i <= 6; i++, s = Math.max(2, Math.round(s / 2))) { bloomDown.push(hdrRT(s, s)); bloomUp.push(hdrRT(s, s)); }
const ldrA = new THREE.WebGLRenderTarget(O, O, { depthBuffer: false }), ldrB = new THREE.WebGLRenderTarget(O, O, { depthBuffer: false });

const copyPass = fsPass(/* glsl */`uniform sampler2D tSrc; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor = texture(tSrc, vUv)*uW; }`,
  { tSrc: { value: null }, uW: { value: 1 } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
// overall level of surface radiance relative to sky glow, fog and light particles (independent of the sample count)
const SCENE_GAIN = 1 / 3;

const aoPass = fsPass(/* glsl */`
uniform sampler2D tDepth; uniform mat4 uProj, uProjInv; uniform vec2 uTexel; uniform float uRadA, uRadB, uPower, uMaxPx;
varying vec2 vUv;
vec3 viewPos(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).r; vec4 p = uProjInv*vec4(uv*2.0 - 1.0, d*2.0 - 1.0, 1.0); return p.xyz/p.w; }
void main(){
  vec3 P = viewPos(vUv);
  if (-P.z > 220.0) { gl_FragColor = vec4(1.0, -P.z, 0.0, 1.0); return; }
  vec3 ax = viewPos(vUv + vec2(uTexel.x, 0.0)) - P, bx = P - viewPos(vUv - vec2(uTexel.x, 0.0));
  vec3 ay = viewPos(vUv + vec2(0.0, uTexel.y)) - P, by = P - viewPos(vUv - vec2(0.0, uTexel.y));
  vec3 dx = abs(ax.z) < abs(bx.z) ? ax : bx, dy = abs(ay.z) < abs(by.z) ? ay : by;
  vec3 N = normalize(cross(dx, dy));
  float noise = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float occA = 0.0, occB = 0.0;
  const int TAPS = ${CFG.aoTaps};
  float pxPerUnit = uProj[1][1]*0.5/uTexel.y/max(-P.z, 0.05);
  for (int i = 0; i < TAPS; i++) {
    bool far_ = (i % 2) == 1;
    float R = far_ ? uRadB : uRadA;
    float fr = (float(i) + 0.6)/float(TAPS);
    float ang = float(i)*2.399963 + noise*6.2831853;
    float rpx = clamp(R*pxPerUnit*sqrt(fr), 1.5, uMaxPx);
    vec3 Q = viewPos(vUv + vec2(cos(ang), sin(ang))*rpx*uTexel);
    vec3 v = Q - P; float vv = dot(v, v);
    float fall = max(1.0 - vv/(R*R*2.2), 0.0);
    float o = fall*max(dot(v, N)*inversesqrt(vv + 1e-6) - 0.08, 0.0);
    if (far_) occB += o; else occA += o;
  }
  float n = float(TAPS)*0.5;
  float ao = clamp(1.0 - occA/n*uPower*1.35, 0.0, 1.0)*clamp(1.0 - occB/n*uPower*1.1, 0.0, 1.0);
  gl_FragColor = vec4(ao, -P.z, 0.0, 1.0);
}`, { tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2(2 / S, 2 / S) }, uRadA: { value: 0.25 }, uRadB: { value: 1.2 }, uPower: { value: 1 }, uMaxPx: { value: 48 * CFG.ss } });

const aoBlur = fsPass(/* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){
  vec2 c = texture(tSrc, vUv).rg; float sum = c.r, w = 1.0;
  for (int i = -3; i <= 3; i++) {
    if (i == 0) continue;
    vec2 s = texture(tSrc, vUv + uDir*float(i)).rg;
    float k = exp(-float(i*i)*0.12)*exp(-abs(s.g - c.g)/(0.006*c.g + 0.02));
    sum += s.r*k; w += k;
  }
  gl_FragColor = vec4(sum/w, c.g, 0.0, 1.0);
}`, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });

const volPass = fsPass(/* glsl */`
${GLSL_NOISE}
${GLSL_CANOPY}
uniform sampler2D tDepth; uniform mat4 uInvVP; uniform vec3 uCam, uVolColor; uniform vec4 uVol; uniform float uTimeV, uVolG;
varying vec2 vUv;
void main(){
  float d = textureLod(tDepth, vUv, 0.0).r;
  vec4 wp = uInvVP*vec4(vUv*2.0 - 1.0, d*2.0 - 1.0, 1.0);
  vec3 end = wp.xyz/wp.w, dir = end - uCam; float len = length(dir); dir /= len; len = min(len, uVol.w);
  const int STEPS = ${CFG.volSteps};
  float dt = len/float(STEPS);
  float noise = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float acc = 0.0, trans = 1.0;
  for (int i = 0; i < STEPS; i++) {
    vec3 p = uCam + dir*(float(i) + noise)*dt;
    float h = exp(-max(p.y - uVol.y, 0.0)*uVol.z);
    float light = canopyLight(p);
    light = light*light*light;
    float dens = uVol.x*h*(0.65 + 0.7*vnoise3(p*0.23 + vec3(uTimeV*0.16, uTimeV*0.05, 0.0)));
    float fadeNear = smoothstep(0.2, 3.5, (float(i) + noise)*dt);
    acc += light*dens*dt*trans*fadeNear;
    trans *= exp(-dens*dt*0.45);
  }
  float g = uVolG, c = dot(dir, uSunDir);
  float phase = (1.0 - g*g)/pow(1.0 + g*g - 2.0*g*c, 1.5);
  gl_FragColor = vec4(uVolColor*acc*(0.3 + phase*0.55), 1.0);
}`, { tDepth: { value: null }, uInvVP: { value: new THREE.Matrix4() }, uCam: { value: V3() }, uVolColor: { value: V3(1, 1, 1) }, uVol: { value: new THREE.Vector4(0.01, 0, 0.1, 60) }, uTimeV: uTimeU, uVolG: { value: 0.55 }, uSunDir: LU.uSunDir, uDapple: { value: new THREE.Vector4(0.2, 0.55, 0.07, 1) }, uDappleOfs: LU.uDappleOfs });

const gaussPass = fsPass(/* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){
  vec4 s = texture(tSrc, vUv)*0.227;
  s += (texture(tSrc, vUv + uDir*1.385) + texture(tSrc, vUv - uDir*1.385))*0.316;
  s += (texture(tSrc, vUv + uDir*3.231) + texture(tSrc, vUv - uDir*3.231))*0.0703;
  gl_FragColor = s;
}`, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });

const litPass = fsPass(/* glsl */`
uniform sampler2D tColor, tDepth, tAO, tVol; uniform mat4 uInvVP; uniform vec3 uCam, uFogColor, uFogSun, uSunDir; uniform vec4 uFog; uniform vec2 uNF; uniform float uAOStr;
varying vec2 vUv;
void main(){
  vec3 c = texture(tColor, vUv).rgb;
  float d = texture(tDepth, vUv).r;
  float lin = uNF.x*uNF.y/(uNF.y - d*(uNF.y - uNF.x));
  float ao = texture(tAO, vUv).r;
  c *= mix(1.0, ao, uAOStr);
  if (d < 0.99999) {
    vec4 wp = uInvVP*vec4(vUv*2.0 - 1.0, d*2.0 - 1.0, 1.0);
    vec3 P = wp.xyz/wp.w, ray = P - uCam; float dist = length(ray); ray /= dist;
    float f = 1.0 - exp(-max(dist - uFog.x, 0.0)*uFog.y*(0.55 + 0.9*exp(-max(P.y - uFog.z, 0.0)*uFog.w)));
    vec3 fc = uFogColor + uFogSun*pow(max(dot(ray, uSunDir), 0.0), 5.0);
    c = mix(c, fc, f);
  }
  c += texture(tVol, vUv).rgb;
  gl_FragColor = vec4(c, min(lin, 600.0));
}`, { tColor: { value: null }, tDepth: { value: null }, tAO: { value: null }, tVol: { value: null }, uInvVP: { value: new THREE.Matrix4() }, uCam: { value: V3() }, uFogColor: { value: V3() }, uFogSun: { value: V3() }, uSunDir: LU.uSunDir, uFog: { value: new THREE.Vector4(10, 0.01, 0, 0.1) }, uNF: { value: new THREE.Vector2(0.1, 600) }, uAOStr: { value: 1 } });

const halfPass = fsPass(/* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec4 a = texture(tSrc, vUv + uTexel*vec2(-0.5, -0.5)), b = texture(tSrc, vUv + uTexel*vec2(0.5, -0.5)),
       c = texture(tSrc, vUv + uTexel*vec2(-0.5, 0.5)), d = texture(tSrc, vUv + uTexel*vec2(0.5, 0.5));
  // weight down isolated fireflies of aliasing before they turn into discs
  float wa = 1.0/(1.0 + 0.12*max(a.r, max(a.g, a.b))), wb = 1.0/(1.0 + 0.12*max(b.r, max(b.g, b.b))),
        wc = 1.0/(1.0 + 0.12*max(c.r, max(c.g, c.b))), wd = 1.0/(1.0 + 0.12*max(d.r, max(d.g, d.b)));
  gl_FragColor = vec4((a.rgb*wa + b.rgb*wb + c.rgb*wc + d.rgb*wd)/(wa + wb + wc + wd), min(min(a.a, b.a), min(c.a, d.a)));
}`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2(1 / S, 1 / S) } });

const COC_GLSL = /* glsl */`
uniform vec4 uLens; // focus distance, aperture px, max coc px, in-focus half band
float cocOf(float z){ return min(uLens.y*max(abs(z - uLens.x) - uLens.w, 0.0)/max(z, 0.05), uLens.z); }`;

const dofPass = fsPass(/* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uStep, uScale;
${COC_GLSL}
varying vec2 vUv;
void main(){
  vec4 c0 = textureLod(tSrc, vUv, 0.0);
  float cz = c0.a, cc = cocOf(cz)*uScale;
  vec3 col = c0.rgb; float tot = 1.0, nearW = 0.0;
  float maxR = uLens.z*uScale;
  float noise = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float ang = noise*6.2831853;
  float radius = uStep;
  for (int i = 0; i < 1200; i++) {
    if (radius >= maxR) break;
    ang += 2.39996323;
    vec4 s = textureLod(tSrc, vUv + vec2(cos(ang), sin(ang))*uTexel*radius, 0.0);
    float sc = cocOf(s.a)*uScale;
    bool behind = s.a > cz;
    if (behind) sc = clamp(sc, 0.0, cc*2.0);
    float m = smoothstep(radius - 0.6, radius + 0.6, sc);
    col += mix(col/tot, s.rgb, m);
    tot += 1.0;
    if (!behind && s.a < cz - max(0.08*cz, 0.4)) nearW += m;
    radius += uStep/radius;
  }
  float cover = clamp(nearW/tot*5.0, 0.0, 1.0);
  gl_FragColor = vec4(col/tot, cover);
}`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2(1 / O, 1 / O) }, uStep: { value: CFG.dofStep }, uScale: { value: O / 1080 }, uLens: { value: new THREE.Vector4(10, 10, 28, 0) } });

const bloomPre = fsPass(/* glsl */`
uniform sampler2D tSrc, tPart; uniform vec2 uTexel; uniform float uThresh, uKnee; uniform int uFirst; varying vec2 vUv;
vec3 fetch(vec2 o){ vec2 uv = vUv + o*uTexel; vec3 c = texture(tSrc, uv).rgb; if (uFirst == 1) c += texture(tPart, uv).rgb; return c; }
void main(){
  vec3 a = fetch(vec2(-2,2)), b = fetch(vec2(0,2)), c = fetch(vec2(2,2)), d = fetch(vec2(-2,0)), e = fetch(vec2(0,0)), f = fetch(vec2(2,0));
  vec3 g = fetch(vec2(-2,-2)), h = fetch(vec2(0,-2)), i = fetch(vec2(2,-2)), j = fetch(vec2(-1,1)), k = fetch(vec2(1,1)), l = fetch(vec2(-1,-1)), m = fetch(vec2(1,-1));
  vec3 o = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  if (uFirst == 1) {
    o = min(o, vec3(60.0));
    float br = max(o.r, max(o.g, o.b));
    float soft = clamp(br - uThresh + uKnee, 0.0, 2.0*uKnee); soft = soft*soft/(4.0*uKnee + 1e-4);
    o *= max(soft, br - uThresh)/max(br, 1e-4);
  }
  gl_FragColor = vec4(o, 1.0);
}`, { tSrc: { value: null }, tPart: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 1.2 }, uKnee: { value: 0.6 }, uFirst: { value: 0 } });
const bloomUpPass = fsPass(/* glsl */`
uniform sampler2D tLow, tHigh; uniform vec2 uTexel; uniform float uMix; varying vec2 vUv;
void main(){
  vec3 s = texture(tLow, vUv).rgb*4.0;
  s += (texture(tLow, vUv + uTexel*vec2(1,0)).rgb + texture(tLow, vUv - uTexel*vec2(1,0)).rgb + texture(tLow, vUv + uTexel*vec2(0,1)).rgb + texture(tLow, vUv - uTexel*vec2(0,1)).rgb)*2.0;
  s += texture(tLow, vUv + uTexel).rgb + texture(tLow, vUv - uTexel).rgb + texture(tLow, vUv + uTexel*vec2(1,-1)).rgb + texture(tLow, vUv - uTexel*vec2(1,-1)).rgb;
  gl_FragColor = vec4(texture(tHigh, vUv).rgb + s/16.0*uMix, 1.0);
}`, { tLow: { value: null }, tHigh: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 0.75 } });

const finalPass = fsPass(/* glsl */`
uniform sampler2D tLit, tDof, tPart, tBloom; uniform vec2 uTexel; uniform float uExposure, uBloom, uSat, uContrast, uVignette, uGrain, uFrame, uDofScale, uSS, uFade;
uniform vec3 uShadowTint, uHighTint, uLift;
${COC_GLSL}
varying vec2 vUv;
const mat3 ACESIn = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 ACESOut = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
vec3 aces(vec3 v){ v = ACESIn*v; vec3 a = v*(v + 0.0245786) - 0.000090537; vec3 b = v*(0.983729*v + 0.4329510) + 0.238081; return clamp(ACESOut*(a/b), 0.0, 1.0); }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  vec3 extra = texture(tPart, vUv).rgb + texture(tBloom, vUv).rgb*uBloom;
  vec3 acc = vec3(0.0);
  int N = uSS > 1.5 ? 2 : 1;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    if (x >= N || y >= N) continue;
    vec2 uv = vUv + (N == 2 ? (vec2(x, y) - 0.5)*uTexel : vec2(0.0));
    vec4 sh = texture(tLit, uv);
    vec4 df = texture(tDof, uv);
    float blend = max(smoothstep(0.55, 1.9, cocOf(sh.a)*uDofScale), df.a);
    vec3 c = mix(sh.rgb, df.rgb, blend) + extra;
    acc += aces(c*uExposure);
  }
  vec3 col = acc/float(N*N);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uSat);
  col *= mix(uShadowTint, uHighTint, smoothstep(0.02, 0.65, luma));
  col = clamp(col, 0.0, 1.0);
  vec3 sc = col*col*(3.0 - 2.0*col);
  col = mix(col, sc, uContrast);
  vec2 q = vUv - 0.5;
  col *= 1.0 - uVignette*smoothstep(0.16, 0.62, dot(q, q));
  vec3 o = toSRGB(col);
  o = o*(1.0 - uLift) + uLift;
  vec2 px = gl_FragCoord.xy;
  float g1 = fract(sin(dot(px + fract(uFrame*0.1731)*617.0, vec2(12.9898, 78.233)))*43758.5453);
  float g2 = fract(sin(dot(px + fract(uFrame*0.3917)*911.0, vec2(39.3468, 11.135)))*24634.6345);
  o += (g1 - 0.5)*uGrain*(1.0 - 0.6*dot(o, vec3(0.333))) + (g1 + g2 - 1.0)/255.0;
  gl_FragColor = vec4(o*uFade, 1.0);
}`, { tLit: { value: null }, tDof: { value: null }, tPart: { value: null }, tBloom: { value: null }, uTexel: { value: new THREE.Vector2(1 / S, 1 / S) }, uExposure: { value: 1 }, uBloom: { value: 0.1 }, uSat: { value: 1 }, uContrast: { value: 0.15 }, uVignette: { value: 0.35 }, uGrain: { value: 0.007 }, uFrame: { value: 0 }, uDofScale: { value: O / 1080 }, uSS: { value: CFG.ss }, uFade: { value: 1 }, uShadowTint: { value: V3(1, 1, 1) }, uHighTint: { value: V3(1, 1, 1) }, uLift: { value: V3(0, 0, 0) }, uLens: { value: new THREE.Vector4() } });

const mixPass = fsPass(/* glsl */`uniform sampler2D tA, tB; uniform float uK; varying vec2 vUv; void main(){ gl_FragColor = mix(texture(tA, vUv), texture(tB, vUv), uK); }`,
  { tA: { value: ldrA.texture }, tB: { value: ldrB.texture }, uK: { value: 0 } });

const camera = new THREE.PerspectiveCamera(35, 1, 0.12, 600);
const JITTER = [[0, 0], [0.31, -0.19], [-0.27, 0.29], [0.12, 0.37], [-0.36, -0.14], [0.38, 0.16], [-0.1, -0.38], [0.02, 0.2]];
const _vp = new THREE.Matrix4();

function placeCamera(pose) {
  camera.fov = pose.fov; camera.near = pose.near || 0.12; camera.far = 600;
  camera.position.set(...pose.pos);
  camera.up.set(Math.sin(pose.roll || 0), Math.cos(pose.roll || 0), 0);
  camera.lookAt(...pose.target);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}

// A fast-moving lens needs more shutter samples, or its blur breaks into visible copies.
const _bp = new THREE.Vector3();
function subframesFor(set, t) {
  if (CFG.sub <= 1) return { n: 1, shutter: 0 };
  const at = (ts, aimed) => { placeCamera(set.pose(ts)); const p = aimed.clone().project(camera); return [p.x * 540, p.y * 540]; };
  const mid = set.pose(t);
  const dir = V3(mid.target[0] - mid.pos[0], mid.target[1] - mid.pos[1], mid.target[2] - mid.pos[2]).normalize();
  // one point in the plane of focus and one much nearer, to catch both panning and travel
  let px = 0;
  for (const k of [1.0, 0.55]) {
    const aimed = _bp.set(...mid.pos).addScaledVector(dir, mid.focus * k).add(V3(mid.focus * 0.12, mid.focus * 0.08, 0));
    const a = at(t - CFG.shutter / 2, aimed), b = at(t + CFG.shutter / 2, aimed);
    px = Math.max(px, Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  const shutter = CFG.shutter * Math.min(1, 9 / Math.max(px, 1));
  return { n: Math.min(13, Math.max(CFG.sub, Math.ceil(Math.min(px, 9) / 1.2) | 1)), shutter };
}

// Renders one set at time t into target (null = canvas). Everything is a pure function of t.
function renderSet(set, t, target) {
  const env = set.env(t);
  applyEnv(env);
  const { n: N, shutter } = subframesFor(set, t);
  const centre = Math.floor(N / 2);
  const order = []; for (let k = 0; k < N; k++) if (k !== centre) order.push(k); order.push(centre);
  renderer.setRenderTarget(accumRT); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
  let first = true, pose;
  for (const k of order) {
    const ts = N > 1 ? t + ((k + 0.5) / N - 0.5) * shutter : t;
    uTimeU.value = ts;
    VIEW.time = t;
    pose = set.pose(ts);
    if (window.__camOverride) pose = { ...pose, ...window.__camOverride };
    placeCamera(pose);
    setView(camera, pose.focus, pose.aperture);
    set.update(ts, camera);
    if (first) { const sh = set.shadow(t); setShadowFrustum(sh.center, sh.half, sh.depth || 90); renderShadows(set.scene); first = false; }
    const jx = JITTER[(k - centre + 16) % 8][0], jy = JITTER[(k - centre + 16) % 8][1];
    camera.projectionMatrix.elements[8] += 2 * jx / S; camera.projectionMatrix.elements[9] += 2 * jy / S;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setRenderTarget(sceneRT); renderer.setClearColor(0x000000, 1); renderer.clear(true, true, false);
    renderer.render(set.scene, camera);
    copyPass.u.tSrc.value = sceneRT.texture; copyPass.u.uW.value = SCENE_GAIN / N; copyPass.run(accumRT);
    renderer.getContext().flush(); // submit each sub-frame separately: kinder to a shared GPU
  }
  uTimeU.value = t;
  _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();

  // ambient occlusion
  aoPass.u.tDepth.value = sceneRT.depthTexture; aoPass.u.uProj.value.copy(camera.projectionMatrix); aoPass.u.uProjInv.value.copy(camera.projectionMatrixInverse);
  aoPass.u.uRadA.value = env.aoRadA ?? 0.22; aoPass.u.uRadB.value = env.aoRadB ?? 1.1; aoPass.u.uPower.value = env.aoPower ?? 1;
  aoPass.run(aoA);
  aoBlur.u.tSrc.value = aoA.texture; aoBlur.u.uDir.value.set(2 / S, 0); aoBlur.run(aoB);
  aoBlur.u.tSrc.value = aoB.texture; aoBlur.u.uDir.value.set(0, 2 / S); aoBlur.run(aoA);
  // light shafts
  volPass.u.tDepth.value = sceneRT.depthTexture; volPass.u.uInvVP.value.copy(_vp); volPass.u.uCam.value.copy(camera.position);
  volPass.u.uVolColor.value.set(...env.volColor); volPass.u.uVol.value.set(env.volDensity, env.volBase, env.volFalloff, env.volMax); volPass.u.uVolG.value = env.volG ?? 0.55;
  volPass.u.uDapple.value.set(...(env.volDapple || [0.19, 0.57, 0.08, 1]));
  volPass.run(volA);
  gaussPass.u.tSrc.value = volA.texture; gaussPass.u.uDir.value.set(1 / VS, 0); gaussPass.run(volB);
  gaussPass.u.tSrc.value = volB.texture; gaussPass.u.uDir.value.set(0, 1 / VS); gaussPass.run(volA);
  // composite
  const lu = litPass.u;
  lu.tColor.value = accumRT.texture; lu.tDepth.value = sceneRT.depthTexture; lu.tAO.value = aoA.texture; lu.tVol.value = volA.texture;
  lu.uInvVP.value.copy(_vp); lu.uCam.value.copy(camera.position); lu.uFogColor.value.set(...env.fogColor); lu.uFogSun.value.set(...env.fogSun);
  lu.uFog.value.set(env.fogStart, env.fogDensity, env.fogBase, env.fogFalloff); lu.uNF.value.set(camera.near, camera.far); lu.uAOStr.value = env.aoStrength ?? 1;
  litPass.run(litRT);
  if (DEBUG_VIEW === 'ao') { copyDebug(aoA.texture, target); return; }
  // depth of field
  const lens = [pose.focus, pose.aperture, pose.maxCoc || 28, pose.band || 0];
  const pre = (CFG.ss > 1 ? 1 : 1.3) / S; // live playback has no supersampling, so prefilter a little wider
  halfPass.u.tSrc.value = litRT.texture; halfPass.u.uTexel.value.set(pre, pre); halfPass.run(halfRT);
  dofPass.u.tSrc.value = halfRT.texture; dofPass.u.uLens.value.set(...lens); dofPass.run(dofRT);
  // light particles
  GLOWS.begin(); if (set.glows) set.glows(t, camera); GLOWS.end();
  const gu = GLOWS.mat.uniforms; gu.tLit.value = halfRT.texture; gu.uLens.value.set(pose.focus, pose.aperture, lens[2], VIEW.focal);
  renderer.setRenderTarget(partRT); renderer.setClearColor(0x000000, 1); renderer.clear(true, false, false);
  if (GLOWS.n) renderer.render(GLOWS.scene, camera);
  // bloom
  bloomPre.u.uThresh.value = env.bloomThresh ?? 1.3;
  for (let i = 0; i < bloomDown.length; i++) {
    const src = i === 0 ? dofRT : bloomDown[i - 1];
    bloomPre.u.tSrc.value = src.texture; bloomPre.u.tPart.value = partRT.texture; bloomPre.u.uFirst.value = i === 0 ? 1 : 0;
    bloomPre.u.uTexel.value.set(1 / src.width, 1 / src.height); bloomPre.run(bloomDown[i]);
  }
  let low = bloomDown[bloomDown.length - 1];
  for (let i = bloomDown.length - 2; i >= 0; i--) {
    bloomUpPass.u.tLow.value = low.texture; bloomUpPass.u.tHigh.value = bloomDown[i].texture; bloomUpPass.u.uTexel.value.set(1 / low.width, 1 / low.height);
    bloomUpPass.run(bloomUp[i]); low = bloomUp[i];
  }
  const fu = finalPass.u;
  fu.tLit.value = litRT.texture; fu.tDof.value = dofRT.texture; fu.tPart.value = partRT.texture; fu.tBloom.value = low.texture;
  fu.uLens.value.set(...lens);
  fu.uExposure.value = env.exposure; fu.uBloom.value = env.bloom; fu.uSat.value = env.sat; fu.uContrast.value = env.contrast; fu.uVignette.value = env.vignette;
  fu.uShadowTint.value.set(...env.shadowTint); fu.uHighTint.value.set(...env.highTint); fu.uLift.value.set(...env.lift);
  fu.uFrame.value = Math.round(t * FPS); fu.uFade.value = env.fade ?? 1;
  finalPass.run(target);
}
const dbgPass = fsPass(/* glsl */`uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture(tSrc, vUv).rrr, 1.0); }`, { tSrc: { value: null } });
function copyDebug(tex, target) { dbgPass.u.tSrc.value = tex; dbgPass.run(target); }

function applyEnv(e) {
  LU.uSunDir.value.set(...e.sunDir).normalize();
  LU.uSunColor.value.set(...e.sunColor);
  LU.uSkyAmb.value.set(...e.skyAmb);
  LU.uGroundAmb.value.set(...e.groundAmb);
  LU.uEnvSky.value.set(...e.envSky);
  LU.uEnvCanopy.value.set(...e.envCanopy);
  LU.uDapple.value.set(...e.dapple);
  LU.uDappleOfs.value.set(...e.dappleOfs);
  LU.uShadowParams.value.set((e.shadowSoft ?? 1.5) / CFG.shadow, e.shadowBias ?? 0.0004, e.shadowOn ?? 1, 0.022);
  LU.uCavity.value.set(...(e.cavity || [0, 0, 0, 0]));
  LU.uCavityWin.value.set(...(e.cavityWin || [0, 0, 1, 1]));
  const pts = e.points || [];
  LU.uPtCount.value = Math.min(20, pts.length);
  for (let i = 0; i < LU.uPtCount.value; i++) {
    LU.uPtPos.value[i].set(pts[i].p[0], pts[i].p[1], pts[i].p[2], pts[i].r);
    LU.uPtCol.value[i].set(...pts[i].c);
  }
}
