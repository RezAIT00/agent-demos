// ---------- the home system: nebula, ringed gas giant, stars, environment probe ----------
const SUN_DIR = U.uSunDir.value;
const PLANET = {
  center: v3(0.075, -0.175, -0.982).normalize().multiplyScalar(1.68e8),
  radius: 6.4e7,
  ringN: v3(0.70, 0.69, -0.17).normalize(),
};
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsScene = new THREE.Scene();
const fsMesh = new THREE.Mesh(fsGeo, null); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const FS_VERT = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
function fsMaterial(frag, uniforms, opts = {}) {
  return new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }, opts));
}
function fsPass(renderer, mat, target, face, mip) {
  fsMesh.material = mat;
  renderer.setRenderTarget(target, face, mip);
  renderer.render(fsScene, fsCam);
}

const NEB_FRAG = /* glsl */`
precision highp float;
in vec2 vUv; out vec4 o;
uniform mat3 uFace;
${GLSL_COMMON}
${GLSL_NOISE}
void main(){
  vec3 d = normalize(uFace*vec3(vUv*2.0-1.0, 1.0));
  vec3 nc1 = normalize(vec3(-0.34, 0.50, -0.80)), nc2 = normalize(vec3(-0.85, -0.12, -0.5)), nc3 = normalize(vec3(0.55,0.35,0.75)), nc4 = normalize(vec3(0.42,0.46,-0.78));
  vec3 w = vec3(fbm3(d*2.3, 4), fbm3(d*2.3+vec3(3.1,7.7,1.3), 4), fbm3(d*2.3+vec3(9.2,2.8,5.5), 4));
  vec3 q = d + 0.20*w;
  float m1 = smoothstep(0.55, 1.0, dot(d,nc1)), m2 = smoothstep(0.55,1.0,dot(d,nc2)), m3 = smoothstep(0.6,1.0,dot(d,nc3)), m4 = smoothstep(0.78,1.0,dot(d,nc4));
  float m = sat(m1*1.2 + m2*0.9 + m3*0.8 + m4*0.9);
  float big = fbm3(q*2.4, 6);
  float cloud = smoothstep(-0.12, 0.34, big + 0.42*m - 0.2);
  float det = sat(fbm3(q*7.0 + w*1.5, 7)*1.5 + 0.5);
  float billow = pow(sat(1.0 - abs(fbm3(q*5.0+17.0, 6))*2.2), 2.0);
  float dustN = fbm3(q*4.6 + vec3(31.0) + w*0.8, 8);
  float dust = smoothstep(-0.02, 0.19, dustN + fbm3(q*17.0+3.0,5)*0.09);
  float rim = exp(-pow((dustN - 0.02)/0.05, 2.0))*(0.35 + 0.9*sat(fbm3(q*13.0+7.0,5)*2.2+0.35))*0.6;
  float hueA = sat(fbm3(q*1.9+41.0, 4)*2.4 + 0.5);
  float hueB = sat(fbm3(q*3.1+53.0, 4)*2.4 + 0.5);
  vec3 rose = vec3(1.0, 0.10, 0.28), teal = vec3(0.01, 0.55, 0.62), violet = vec3(0.22, 0.07, 0.80), gold = vec3(1.0, 0.48, 0.07), blue = vec3(0.02, 0.14, 0.75);
  vec3 emit = mix(rose, violet, smoothstep(0.35, 0.75, hueA));
  emit = mix(emit, teal, smoothstep(0.5, 0.85, hueB)*sat(m1+m4+0.3));
  emit = mix(emit, blue, smoothstep(0.55, 0.9, 1.0-hueA)*smoothstep(0.3,0.7,1.0-hueB));
  vec3 col = vec3(0.0035, 0.0045, 0.016);
  col += blue*0.035*sat(0.55+w.y*2.0) + violet*0.028*sat(0.55+w.x*2.0);
  float glow = cloud*(0.18 + 1.25*det*det*det) * (0.45 + 0.9*billow);
  col += emit*glow*(0.20 + 0.50*m);
  col += mix(teal, vec3(0.9,0.9,1.0), 0.25)*pow(cloud*det, 4.0)*m*1.5;
  col *= 1.0 - 0.86*dust*sat(cloud*1.4);
  col += mix(gold, vec3(1.0,0.72,0.5), hueB)*rim*cloud*cloud*(0.12 + 0.85*m)*(0.4+det);
  // young stars lighting cavities
  col += vec3(0.45,0.75,1.0)*(pow(sat(dot(d, normalize(vec3(-0.36,0.50,-0.79)) )),260.0)*1.1 + pow(sat(dot(d, normalize(vec3(-0.36,0.50,-0.79)) )),28.0)*0.16)*(1.0-0.8*dust);
  col += vec3(1.0,0.55,0.3)*pow(sat(dot(d, normalize(vec3(-0.78,0.05,-0.6)) )),60.0)*0.6*(1.0-0.7*dust);
  vec3 gn = normalize(vec3(0.35, 0.75, 0.2));
  float band = exp(-pow(dot(d,gn)*5.0, 2.0));
  col += vec3(0.35,0.28,0.45)*band*0.09*(0.6+fbm3(d*16.0,5))*(1.0-0.8*dust);
  // unresolved stars
  vec3 sp = d*520.0; float st = h31(floor(sp));
  col += step(0.985, st)*smoothstep(0.42, 0.06, length(fract(sp)-0.5))*mix(vec3(0.6,0.7,1.0), vec3(1.0,0.8,0.6), h31(floor(sp)+7.0))*pow((st-0.985)*66.0, 3.0)*0.9*(0.5+band+cloud)*(1.0-0.75*dust);
  o = vec4(col, 1.0);
}`;

const PLANET_FRAG = /* glsl */`
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uBands;
${GLSL_COMMON}
${GLSL_NOISE}
vec3 rotAxis(vec3 p, vec3 k, float a){ return p*cos(a) + cross(k,p)*sin(a) + k*dot(k,p)*(1.0-cos(a)); }
void main(){
  float lon = (vUv.x-0.5)*2.0*PI, lat = (vUv.y-0.5)*PI;
  vec3 p = vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon));
  // storms swirl the flow
  float stormTint = 0.0; vec3 stormCol = vec3(0.0);
  for(int i=0;i<26;i++){
    vec2 h = h22(vec2(float(i), 77.0));
    float clat = (h.x-0.5)*1.9, clon = (h.y-0.5)*2.0*PI;
    if(i==0){ clat = -0.28; clon = 2.1; }
    if(i==1){ clat = 0.18; clon = 1.35; }
    vec3 c = vec3(cos(clat)*cos(clon), sin(clat), cos(clat)*sin(clon));
    vec3 dd = p - c; dd.y *= 1.9;
    float r = i<2 ? 0.17 - 0.06*float(i) : 0.012 + 0.03*h11(float(i)+3.0);
    float k = length(dd)/r;
    if(k < 2.2){
      float f = exp(-k*k*1.2);
      p = rotAxis(p, c, (h11(float(i))<0.5?-1.0:1.0)*(i<2?2.6:1.8)*f);
      if(i<2){ stormTint = max(stormTint, smoothstep(1.1,0.2,k)); stormCol = i==0 ? vec3(0.95,0.22,0.2) : vec3(0.92,0.86,0.74); }
    }
  }
  p = normalize(p);
  vec3 wp = p*vec3(3.0,11.0,3.0);
  float w1 = fbm3(wp, 6), w2 = fbm3(wp*2.3+7.0, 5);
  float turb = smoothstep(0.1, 0.6, abs(fbm3(p*vec3(1.5,6.0,1.5)+3.0,3))*2.0);
  vec3 q = p + vec3(fbm3(p*13.0,6), fbm3(p*13.0+4.0,6), fbm3(p*13.0+9.0,6))*vec3(0.045,0.007,0.045)*(0.2+1.2*turb);
  float y = q.y + w1*0.009*(0.4+turb) + w2*0.0035;
  vec3 col = texture(uBands, vec2(sat(y*0.5+0.5), 0.5)).rgb;
  float streak = fbm3(q*vec3(4.0,55.0,4.0), 5);
  float fine = fbm3(q*vec3(18.0,130.0,18.0), 4);
  col *= 1.0 + streak*0.34 + fine*0.2 + fbm3(q*vec3(9.0,300.0,9.0), 3)*0.16 + fbm3(q*vec3(60.0,160.0,60.0),4)*0.14*turb;
  col = mix(col, texture(uBands, vec2(sat((y+0.022*sign(streak))*0.5+0.5), 0.5)).rgb, sat(abs(streak)*1.3-0.12));
  // curling billows where neighbouring jets shear
  float shear = fbm3(q*vec3(38.0,95.0,38.0) + 2.5*vec3(w1, w2, w1), 5);
  col *= 1.0 + shear*0.30*turb;
  // festoons and white upwellings
  float wu = smoothstep(0.18, 0.42, fbm3(q*vec3(14.0,34.0,14.0)+21.0,5));
  col = mix(col, vec3(0.95,0.9,0.8), wu*0.34*turb);
  col = mix(col, stormCol*(1.0+0.35*streak+0.2*fine), stormTint*0.88);
  // poles: deeper blue-teal with hexagonal-free polar vortices
  float polar = smoothstep(0.72, 0.95, abs(p.y));
  col = mix(col, vec3(0.015,0.12,0.30)*(1.0+fbm3(p*18.0,4)), polar*0.85);
  o = vec4(max(col,0.0), 1.0);
}`;

function makeBandTexture() {
  const turq = [0.02, 0.46, 0.50], aqua = [0.30, 0.76, 0.72], amber = [0.90, 0.40, 0.035], honey = [0.95, 0.62, 0.14],
    rose = [0.82, 0.14, 0.22], blush = [0.90, 0.40, 0.36], cream = [0.90, 0.76, 0.52], deep = [0.01, 0.15, 0.26], rust = [0.42, 0.07, 0.035];
  const stops = [
    [0.00, deep], [0.07, turq], [0.12, deep], [0.17, aqua], [0.215, turq], [0.25, cream], [0.285, rose], [0.33, blush], [0.36, deep], [0.385, turq],
    [0.43, aqua], [0.455, cream], [0.475, amber], [0.505, honey], [0.525, rust], [0.55, amber], [0.575, cream], [0.595, turq], [0.635, turq], [0.66, aqua],
    [0.68, rose], [0.715, blush], [0.735, cream], [0.76, amber], [0.79, deep], [0.825, turq], [0.855, aqua], [0.875, rose], [0.91, deep], [1.0, deep],
  ];
  const n = 1024, data = new Float32Array(n * 4);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
    const [a, ca] = stops[k], [b, cb] = stops[k + 1];
    const t = sstep(0.25, 0.75, (x - a) / (b - a));
    const sub = 1 + 0.16 * Math.sin(x * 330) * Math.sin(x * 97 + 1) + 0.1 * vnoise(x * 220, 3, 1);
    const j = vnoise(x * 95, 7.3, 2.1), j2 = vnoise(x * 210, 1.7, 8.3);
    for (let c = 0; c < 3; c++) {
      let v = lerp(ca[c], cb[c], t);
      v = lerp(v, cream[c], clamp((j - 0.15) * 1.3, 0, 0.55));
      v = lerp(v, deep[c], clamp((-j - 0.2) * 1.2, 0, 0.5));
      v = lerp(v, rust[c], clamp((j2 - 0.35) * 1.4, 0, 0.45));
      data[i * 4 + c] = v * sub;
    }
    data[i * 4 + 3] = 1;
  }
  const t = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  // float linear filtering is available on desktop GPUs
  return t;
}

function makeRingTexture() {
  const n = 4096, data = new Float32Array(n * 4);
  const R = new Rand(99);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1); // 0 -> 1.24 R, 1 -> 2.35 R
    const r = 1.24 + x * 1.11;
    let d = 0.55 + 0.9 * fbmCPU(x * 38, 1.3, 0.7, 5) + 0.35 * vnoise(x * 420, 5.1, 2) + 0.18 * vnoise(x * 1500, 9, 1);
    d *= sstep(1.24, 1.31, r) * (1 - sstep(2.3, 2.35, r));
    if (r < 1.52) d *= 0.35;                          // faint inner ring
    d *= 1 - 0.95 * sstep(1.945, 1.955, r) * (1 - sstep(2.02, 2.035, r));   // wide division
    d *= 1 - 0.9 * sstep(2.205, 2.21, r) * (1 - sstep(2.222, 2.227, r));    // narrow gap
    if (r > 2.04) d *= 0.8;
    d = clamp(d, 0, 0.97);
    const m = fbmCPU(x * 11, 4, 4, 3);
    let col = [0.78, 0.64, 0.46];
    if (r < 1.52) col = [0.42, 0.28, 0.30];
    else if (r < 1.72) col = [0.80, 0.42, 0.28];
    else if (r < 1.95) col = [0.92, 0.80, 0.60];
    else if (r < 2.2) col = [0.80, 0.50, 0.46];
    else col = [0.34, 0.56, 0.62];
    const s = 1 + m * 0.9 + 0.25 * vnoise(x * 260, 2, 8);
    data[i * 4] = col[0] * s; data[i * 4 + 1] = col[1] * s; data[i * 4 + 2] = col[2] * s; data[i * 4 + 3] = d;
  }
  const t = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// planet + rings seen from a camera at uPC (planet-radius units, centre minus camera)
const GLSL_PLANET = /* glsl */`
uniform sampler2D uPlanetTex;
uniform sampler2D uRingTex;
uniform vec3 uPC;
uniform vec3 uRingN;
uniform mat3 uPlanetRot;
vec4 ringAt(float rr){
  float x = (rr - 1.24)/1.11;
  if(x < 0.0 || x > 1.0) return vec4(0.0);
  return textureLod(uRingTex, vec2(x, 0.5), 0.0);
}
// returns rgb premultiplied by coverage, a = coverage
vec4 planetView(vec3 d, vec3 sun, float pixAng){
  vec3 C = uPC;
  float b = dot(d,C), c = dot(C,C) - 1.0, h = b*b - c;
  float tP = -1.0;
  if(h > 0.0 && b - sqrt(h) > 0.0) tP = b - sqrt(h);
  vec4 col = vec4(0.0);
  float dist = length(C);
  // distance of the ray from the planet centre, for a smooth limb
  float perp = sqrt(max(dot(C,C) - b*b, 0.0));
  float pw = max(pixAng*max(b,0.001), 1e-6);
  float cover = b > 0.0 ? 1.0 - smoothstep(1.0 - pw, 1.0 + pw, perp) : 0.0;
  if(cover > 0.0){
    float t = tP > 0.0 ? tP : b;
    vec3 n = normalize(d*t - C);
    vec3 nl = uPlanetRot*n;
    vec2 uv = vec2(atan(nl.z, nl.x)/(2.0*PI)+0.5, asin(clamp(nl.y,-1.0,1.0))/PI+0.5);
    vec3 alb = textureGrad(uPlanetTex, uv, dFdx(uv)*step(abs(dFdx(uv.x)),0.5), dFdy(uv)*step(abs(dFdy(uv.x)),0.5)).rgb;
    float NoL = dot(n, sun), mu = sat(dot(n, -d));
    float lit = pow(sat(NoL*0.96+0.04), 0.9)*(0.55+0.45*pow(mu, 0.35));
    float tr = -dot(n, uRingN)/dot(sun, uRingN);
    float rsh = 1.0;
    if(tr > 0.0) rsh = 1.0 - 0.82*ringAt(length(n + sun*tr)).a;
    vec3 pc = alb*lit*1.38*rsh;
    float fres = pow(1.0-mu, 3.0);
    pc = mix(pc, vec3(0.10,0.46,0.85)*sat(NoL*1.2+0.25), fres*0.75);
    pc += vec3(1.0,0.35,0.12)*smoothstep(0.22,0.0,abs(NoL))*fres*0.5;
    // night side: lightning-lit haze and faint aurora
    pc += vec3(0.008,0.015,0.035)*(1.0-smoothstep(-0.1,0.2,NoL));
    pc += vec3(0.05,0.35,0.22)*smoothstep(0.80,0.86,abs(nl.y))*smoothstep(0.93,0.88,abs(nl.y))*(1.0-smoothstep(-0.2,0.15,NoL))*0.5;
    col = vec4(pc*cover, cover);
  }
  // atmosphere halo outside the limb
  if(b > 0.0 && perp > 1.0){
    float hgt = perp - 1.0;
    vec3 n = normalize(d*b - C);
    float glow = exp(-hgt/0.006)*0.9 + exp(-hgt/0.022)*0.2;
    vec3 gc = vec3(0.08,0.45,0.9)*sat(dot(n,sun)*1.4+0.35) + vec3(0.9,0.3,0.1)*pow(sat(dot(d,sun)),12.0);
    col.rgb += gc*glow*(1.0-cover);
    col.a += glow*0.5*(1.0-cover);
  }
  // rings
  float dn = dot(d, uRingN);
  if(abs(dn) > 1e-5){
    float tR = dot(C, uRingN)/dn;
    if(tR > 0.0){
      vec3 q = d*tR - C;
      float rr = length(q);
      vec4 r = ringAt(rr);
      // analytic minification: average neighbouring radii
      float fr = max(fwidth(rr), 1e-5)*0.5;
      r = (r*2.0 + ringAt(rr-fr) + ringAt(rr+fr))*0.25;
      if(r.a > 0.0){
        float qs = dot(q, sun); float hs = qs*qs - (dot(q,q)-1.0);
        float shadow = (qs < 0.0 && hs > 0.0) ? 1.0 - smoothstep(0.0, 0.004, hs) : 1.0;
        if(qs < 0.0 && hs > 0.0) shadow = 0.07 + 0.93*(1.0-smoothstep(0.0,0.01,hs));
        float sameSide = step(0.0, dot(-d, uRingN)*dot(sun, uRingN));
        float fwd = pow(sat(dot(d,sun)), 6.0)*(1.0-r.a)*2.5;
        vec3 rc = r.rgb*(0.30 + 0.9*abs(dot(uRingN,sun)))*mix(0.82*(1.0-r.a*0.6)+0.22, 1.0, sameSide)*shadow*1.15 + r.rgb*fwd*shadow;
        float a = r.a;
        if(tP < 0.0 || tR < tP){ col.rgb = rc*a + col.rgb*(1.0-a); col.a = a + col.a*(1.0-a); }
      }
    }
  }
  return col;
}
`;

const SKY = {};
const skyUniforms = {
  uNeb: { value: null }, uInvProj: { value: new M4() }, uCamRot: { value: new M3() },
  uPlanetTex: { value: null }, uRingTex: { value: null }, uPC: { value: v3() }, uRingN: { value: PLANET.ringN },
  uPlanetRot: { value: new M3() }, uPixAng: { value: 0.001 }, uNebGain: { value: 1 }, uSunOn: { value: 1 }, uPlanetOn: { value: 1 },
  uSunDir: U.uSunDir, uProbe: { value: 0 }, uShrink: { value: 1 }, uAxisN: { value: v3(0, 0, -1) },
};
const SKY_FRAG = /* glsl */`
precision highp float;
in vec2 vUv;
uniform samplerCube uNeb; uniform mat4 uInvProj; uniform mat3 uCamRot; uniform float uPixAng, uNebGain, uSunOn, uPlanetOn, uProbe, uShrink; uniform vec3 uAxisN;
uniform vec3 uSunDir;
${GLSL_COMMON}
${GLSL_OUT}
${GLSL_PLANET}
void main(){
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, 0.0, 1.0);
  vec3 d = normalize(uCamRot*(v.xyz/v.w));
  vec3 nd = d; float nk = 1.0;
  if(uShrink > 1.001){
    // seen from outside, the home nebula is a cloud that falls away
    float th = acos(clamp(dot(d, uAxisN), -1.0, 1.0)), th2 = th*uShrink;
    nk = smoothstep(2.9, 1.2, th2);
    vec3 ax = cross(uAxisN, d); float al = length(ax);
    if(al > 1e-5){ ax /= al; float a = min(th2, 3.1); nd = uAxisN*cos(a) + cross(ax, uAxisN)*sin(a); }
  }
  vec3 col = textureLod(uNeb, nd, 0.0).rgb*uNebGain*nk;
  float cs = dot(d, uSunDir);
  if(uSunOn > 0.0){
    float ang = acos(clamp(cs,-1.0,1.0));
    col += uSunOn*(vec3(60.0,54.0,46.0)*smoothstep(0.0052,0.0042,ang) + vec3(1.0,0.8,0.55)*(exp(-ang*60.0)*1.8 + exp(-ang*11.0)*0.14));
  }
  if(uPlanetOn > 0.0){
    vec4 p = planetView(d, uSunDir, uPixAng);
    col = col*(1.0-sat(p.a)) + p.rgb;
  }
  gDirect = vec4(col, 1.0);
  gAmbient = vec4(0.0);
  gNormal = vec4(0.0);
}`;

function bakeSky(renderer) {
  // nebula cube
  const neb = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, generateMipmaps: false });
  const faces = [
    // [right, up, forward] for +X -X +Y -Y +Z -Z in GL cube convention
    [v3(0, 0, -1), v3(0, -1, 0), v3(1, 0, 0)], [v3(0, 0, 1), v3(0, -1, 0), v3(-1, 0, 0)],
    [v3(1, 0, 0), v3(0, 0, 1), v3(0, 1, 0)], [v3(1, 0, 0), v3(0, 0, -1), v3(0, -1, 0)],
    [v3(1, 0, 0), v3(0, -1, 0), v3(0, 0, 1)], [v3(-1, 0, 0), v3(0, -1, 0), v3(0, 0, -1)],
  ];
  const nebMat = fsMaterial(NEB_FRAG, { uFace: { value: new M3() } });
  faces.forEach(([r, u, f], i) => {
    nebMat.uniforms.uFace.value.set(r.x, u.x, f.x, r.y, u.y, f.y, r.z, u.z, f.z);
    fsPass(renderer, nebMat, neb, i);
  });
  SKY.neb = neb.texture; skyUniforms.uNeb.value = neb.texture;
  // planet albedo
  const bands = makeBandTexture();
  const prt = new THREE.WebGLRenderTarget(4096, 2048, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, depthBuffer: false });
  prt.texture.anisotropy = 8;
  const pm = fsMaterial(PLANET_FRAG, { uBands: { value: bands } });
  fsPass(renderer, pm, prt);
  skyUniforms.uPlanetTex.value = prt.texture;
  skyUniforms.uRingTex.value = makeRingTexture();
  // planet frame: y = ring normal
  const n = PLANET.ringN, x = new V3().crossVectors(n, v3(0, 0, 1)).normalize(), z = new V3().crossVectors(x, n).normalize();
  skyUniforms.uPlanetRot.value.set(x.x, x.y, x.z, n.x, n.y, n.z, z.x, z.y, z.z);
  SKY.mat = fsMaterial(SKY_FRAG, skyUniforms);
  SKY.stars = buildStars();
}

function setPlanetView(camPos) {
  skyUniforms.uPC.value.copy(PLANET.center).sub(camPos).divideScalar(PLANET.radius);
}

// environment probe from the hero position: sky without sun, plus SH irradiance
function bakeEnvironment(renderer, extraScene = null, probePos = v3()) {
  const make = (size, type) => new THREE.WebGLCubeRenderTarget(size, { type, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
  const env = make(256, THREE.HalfFloatType);
  const small = new THREE.WebGLCubeRenderTarget(16, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const probeMat = fsMaterial(SKY_FRAG.replace(GLSL_OUT, 'out vec4 gDirect; vec4 gAmbient; vec4 gNormal;'), skyUniforms);
  const cam = new THREE.PerspectiveCamera(90, 1, 0.1, 10);
  const dirs = [[v3(1, 0, 0), v3(0, -1, 0)], [v3(-1, 0, 0), v3(0, -1, 0)], [v3(0, 1, 0), v3(0, 0, 1)], [v3(0, -1, 0), v3(0, 0, -1)], [v3(0, 0, 1), v3(0, -1, 0)], [v3(0, 0, -1), v3(0, -1, 0)]];
  setPlanetView(probePos);
  const sunOn = skyUniforms.uSunOn.value; skyUniforms.uSunOn.value = 0;
  for (const rt of [env, small]) {
    dirs.forEach(([f, up], i) => {
      cam.position.set(0, 0, 0); cam.up.copy(up); cam.lookAt(f); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      skyUniforms.uInvProj.value.copy(cam.projectionMatrixInverse);
      skyUniforms.uCamRot.value.setFromMatrix4(cam.matrixWorld);
      skyUniforms.uPixAng.value = 2 / rt.width;
      fsPass(renderer, probeMat, rt, i);
    });
  }
  skyUniforms.uSunOn.value = sunOn;
  // spherical harmonics (irradiance / pi) from the small cube
  const buf = new Float32Array(16 * 16 * 4);
  const sh = Array.from({ length: 9 }, () => v3());
  let wsum = 0;
  renderer.setRenderTarget(null);
  dirs.forEach(([f, up], face) => {
    renderer.readRenderTargetPixels(small, 0, 0, 16, 16, buf, face);
    cam.position.set(0, 0, 0); cam.up.copy(up); cam.lookAt(f); cam.updateMatrixWorld();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const u = (x + 0.5) / 8 - 1, v = (y + 0.5) / 8 - 1;
      const d = v3(u, v, -1).normalize().applyQuaternion(cam.quaternion);
      const w = 1 / Math.pow(1 + u * u + v * v, 1.5);
      const o = (y * 16 + x) * 4;
      const c = v3(buf[o], buf[o + 1], buf[o + 2]);
      const Y = [0.282095, 0.488603 * d.y, 0.488603 * d.z, 0.488603 * d.x, 1.092548 * d.x * d.y, 1.092548 * d.y * d.z, 0.315392 * (3 * d.z * d.z - 1), 1.092548 * d.x * d.z, 0.546274 * (d.x * d.x - d.y * d.y)];
      for (let k = 0; k < 9; k++) sh[k].addScaledVector(c, Y[k] * w);
      wsum += w;
    }
  });
  // cosine-lobe convolution divided by pi, folded with the basis constants
  const A = [1, 2 / 3, 2 / 3, 2 / 3, 0.25, 0.25, 0.25, 0.25, 0.25];
  const B = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274];
  for (let k = 0; k < 9; k++) U.uSH.value[k].copy(sh[k]).multiplyScalar(4 * PI / wsum * A[k] * B[k]);
  U.uEnv.value = env.texture;
  SKY.env = env;
}

function buildStars() {
  const R = new Rand(7);
  const n = 7000;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d = R.dir();
    pos.set([d.x, d.y, d.z], i * 3);
    const mag = Math.pow(R.n(), 14) * 6 + Math.pow(R.n(), 3) * 0.22 + 0.02;
    const t = R.n();
    const c = t < 0.2 ? [0.55, 0.7, 1.0] : t < 0.55 ? [0.9, 0.93, 1.0] : t < 0.75 ? [1.0, 0.92, 0.75] : t < 0.9 ? [1.0, 0.72, 0.45] : [1.0, 0.5, 0.35];
    col.set([c[0] * mag, c[1] * mag, c[2] * mag], i * 3);
    size[i] = 1.0 + Math.min(2.2, mag * 0.55);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uPC: skyUniforms.uPC, uRingN: skyUniforms.uRingN, uScale: { value: 1 }, uGain: { value: 1 }, uPlanetOn: skyUniforms.uPlanetOn },
    vertexShader: /* glsl */`
      in float aSize; in vec3 color; out vec3 vC; uniform vec3 uPC; uniform vec3 uRingN; uniform float uScale, uGain, uPlanetOn;
      void main(){
        vec3 d = position;
        float b = dot(d,uPC), perp = dot(uPC,uPC) - b*b;
        float vis = (uPlanetOn > 0.0 && b > 0.0 && perp < 1.01) ? 0.0 : 1.0;
        float dn = dot(d,uRingN);
        if(uPlanetOn > 0.0 && abs(dn)>1e-4){ float t = dot(uPC,uRingN)/dn; if(t>0.0){ float r = length(d*t-uPC); if(r>1.3 && r<2.3) vis *= 0.25; } }
        vC = color*vis*uGain;
        vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*d*1000.0, 1.0);
        gl_Position = p.xyww;
        gl_PointSize = aSize*uScale*1.5;
      }`,
    fragmentShader: /* glsl */`
      precision highp float; in vec3 vC;
      ${GLSL_OUT}
      void main(){ vec2 q = gl_PointCoord*2.0-1.0; float a = exp(-dot(q,q)*3.5); gDirect = vec4(vC*a*1.6, a); gAmbient = vec4(0.0); gNormal = vec4(0.0); }`,
    transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.renderOrder = -50;
  return pts;
}
