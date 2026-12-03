// ===================== water & glass =====================
U.uSceneCopy = { value: null }; U.uPreTex = { value: null }; U.uWaveAmp = { value: 1 }; U.uWaterNrm = { value: null }; U.uProjM = { value: new THREE.Matrix4() }; U.uUnderwater = { value: 0 };
const WATER_VS = /* glsl */`
in vec3 position; in vec4 aLit; in vec4 aFlow;
out vec3 vWorld; out vec4 vLight; out vec2 vFlow; out float vAmp; out float vViewZ; flat out int vFace; out vec4 vClip;
uniform float uWaveAmp;
// Gerstner wave sum
const int NW = 6;
vec3 gerstner(vec2 p, float amp, out vec3 nrm){
  vec3 o = vec3(0.); vec3 dx = vec3(1,0,0), dz = vec3(0,0,1);
  vec2 wd = normalize(uWind.xy + vec2(0.0001));
  for (int i=0;i<NW;i++){
    float fi = float(i);
    float ang = (fi - 2.5)*0.42 + sin(fi*1.7)*0.3; vec2 d = vec2(wd.x*cos(ang) - wd.y*sin(ang), wd.x*sin(ang) + wd.y*cos(ang));
    float L = 11.0 * pow(0.68, fi); float k = 6.2832/L; float c = sqrt(9.81/k); float A = amp * L * 0.018 * (1. + uWind.z*0.6); float Q = 0.55/(k*A*float(NW) + 1e-4);
    float f = k*(dot(d, p) - c*uTime) + fi*1.3;
    float cf = cos(f), sf = sin(f);
    o += vec3(Q*A*d.x*cf, A*sf, Q*A*d.y*cf);
    dx += vec3(-Q*d.x*d.x*k*A*sf, d.x*k*A*cf, -Q*d.x*d.y*k*A*sf);
    dz += vec3(-Q*d.x*d.y*k*A*sf, d.y*k*A*cf, -Q*d.y*d.y*k*A*sf);
  }
  nrm = normalize(cross(dz, dx));
  return o;
}
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.);
  vAmp = aFlow.w / 127.; vFlow = aFlow.xy / 127.; vFace = int(aFlow.z + 0.5);
  vec3 n; if (vAmp > 0.001) { vec3 g = gerstner(wp.xz, vAmp*uWaveAmp, n); wp.xyz += g*vec3(0.6, 1., 0.6); }
  vWorld = wp.xyz; vLight = aLit/240.;
  vec4 vp = viewMatrix * wp; vViewZ = -vp.z; gl_Position = projectionMatrix * vp; vClip = gl_Position;
}`;
const WATER_FS = /* glsl */`
${ATMO_GLSL}
${SKY_COMMON}
in vec3 vWorld; in vec4 vLight; in vec2 vFlow; in float vAmp; in float vViewZ; flat in int vFace; in vec4 vClip;
uniform sampler2D uSceneCopy, uPreTex, uWaterNrm; uniform float uWaveAmp, uUnderwater; uniform mat4 uProjM;
layout(location=0) out vec4 o;
vec3 gerstnerN(vec2 p, float amp){
  vec3 dx = vec3(1,0,0), dz = vec3(0,0,1); vec2 wd = normalize(uWind.xy + vec2(0.0001));
  for (int i=0;i<6;i++){ float fi = float(i); float ang = (fi - 2.5)*0.42 + sin(fi*1.7)*0.3; vec2 d = vec2(wd.x*cos(ang) - wd.y*sin(ang), wd.x*sin(ang) + wd.y*cos(ang));
    float L = 11.0*pow(0.68, fi); float k = 6.2832/L; float c = sqrt(9.81/k); float A = amp*L*0.018*(1. + uWind.z*0.6); float Q = 0.55/(k*A*6. + 1e-4);
    float f = k*(dot(d, p) - c*uTime) + fi*1.3; float cf = cos(f), sf = sin(f);
    dx += vec3(-Q*d.x*d.x*k*A*sf, d.x*k*A*cf, -Q*d.x*d.y*k*A*sf); dz += vec3(-Q*d.x*d.y*k*A*sf, d.y*k*A*cf, -Q*d.y*d.y*k*A*sf); }
  return normalize(cross(dz, dx));
}
vec3 nrmTex(vec2 uv){ vec2 t = texture(uWaterNrm, uv).xy*2. - 1.; return vec3(t.x, sqrt(max(0., 1. - dot(t,t))), t.y); }
vec3 detailNormal(vec2 p, vec2 flow){
  float fl = length(flow);
  if (fl > 0.05) { // two-phase flow mapping along the current
    vec2 f = flow*1.4; float t = uTime*0.35; float p0 = fract(t), p1 = fract(t + 0.5); float w = abs(p0*2. - 1.);
    vec3 a = nrmTex(p*0.18 - f*p0) , b = nrmTex(p*0.18 - f*p1 + 0.5);
    vec3 c = nrmTex(p*0.47 - f*p0*1.7 + 0.3);
    vec3 n = mix(a, b, w); n.xz *= 1.0 + fl; n.xz += c.xz*0.4; return normalize(n);
  }
  vec2 w = uWind.xy*uTime;
  vec3 a = nrmTex(p*0.07 + w*0.011), b = nrmTex(p*0.16 - w*0.017 + 0.37), c = nrmTex(p*0.41 + vec2(w.y, -w.x)*0.03 + 0.71);
  return normalize(vec3(a.xz*0.5 + b.xz*0.35 + c.xz*0.25, 1.).xzy);
}
vec2 ripples(vec2 p){ // rain ring ripples
  vec2 acc = vec2(0.);
  for (int l=0;l<2;l++){ vec2 q = p*(2.3 + float(l)*1.7) + float(l)*7.; vec2 i = floor(q); vec2 f = fract(q);
    for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 c = i + vec2(x,y); vec3 h = h33(vec3(c, float(l))); float t = fract(uTime*0.9 + h.z); vec2 d = f - vec2(x,y) - h.xy; float r = length(d);
      float ring = sin((r - t*0.9)*40.)*exp(-t*3.)*smoothstep(0.0, 0.08, t)*smoothstep(t*0.9 + 0.08, t*0.9, r)*smoothstep(t*0.9 - 0.18, t*0.9, r); acc += d/(r + 1e-3)*ring; } }
  return acc*0.35;
}
void main(){
  vec2 suv = vClip.xy/vClip.w*0.5 + 0.5;
  vec3 V = normalize(uCamPos - vWorld); float dist = length(uCamPos - vWorld);
  bool top = vFace == 2;
  vec3 n = top ? vec3(0,1,0) : vec3(vFace==0?1.:vFace==1?-1.:0., vFace==3?-1.:0., vFace==4?1.:vFace==5?-1.:0.);
  if (top) {
    vec3 gn = vAmp > 0.001 ? gerstnerN(vWorld.xz, vAmp*uWaveAmp) : vec3(0,1,0);
    vec3 dn = detailNormal(vWorld.xz, vFlow);
    float dstr = mix(0.55, 0.18, smoothstep(10., 120., dist));
    n = normalize(vec3(gn.x + dn.x*dstr, gn.y, gn.z + dn.z*dstr));
    if (uWet > 0.05) { vec2 r = ripples(vWorld.xz)*uWet*smoothstep(40., 5., dist); n = normalize(n + vec3(r.x, 0., r.y)); }
  }
  bool under = uUnderwater > 0.5;
  if (under && top) n = -n;
  float NoV = sat(dot(n, V));
  // scene depth behind the water
  vec4 pre = texture(uPreTex, suv); float zScene = pre.w > 0. ? pre.w : 1e4;
  float thick = max(0., zScene - vViewZ);
  // refraction
  vec2 roff = n.xz*0.035*sat(thick*0.6)/(1. + vViewZ*0.02);
  vec2 ruv = suv + roff; vec4 pre2 = texture(uPreTex, ruv); float z2 = pre2.w > 0. ? pre2.w : 1e4;
  if (z2 < vViewZ) { ruv = suv; z2 = zScene; }
  float thick2 = max(0., z2 - vViewZ);
  vec3 refr = texture(uSceneCopy, ruv).rgb;
  // absorption + in-scattering (turquoise shallows -> deep blue)
  float cosv = max(abs(V.y), 0.15);
  float path = under ? 0. : min(thick2, 60.);
  vec3 sigA = vec3(0.42, 0.075, 0.045); vec3 Tw = exp(-sigA*path);
  float sky = vLight.w; float skyV = sky*sky;
  vec3 scatCol = vec3(0.0, 0.11, 0.105) * (uSkyUp*1.2 + uLightCol*max(uLightDir.y, 0.)*0.2) * skyV;
  vec3 inside = refr*Tw + scatCol*(1. - Tw)*1.6;
  // caustic-ish brightening of shallows
  // reflection: screen-space ray march with sky fallback
  vec3 R = reflect(-V, n); if (R.y < 0. && !under) R.y = -R.y*0.3;
  vec3 skyR = skyLum(normalize(vec3(R.x, max(R.y, 0.01), R.z)));
  vec3 refl = skyR * mix(1., skyV, 0.85);
  float ssrHit = 0.;
  if (!under) {
    // world-space ray march; only accept hits above the water plane (no false hits on the sea floor)
    float stepL = 0.5 + vViewZ*0.02; float jit = ignT(gl_FragCoord.xy);
    vec3 p = vWorld + R*stepL*jit;
    for (int i=0;i<28;i++){
      p += R*stepL; stepL *= 1.13;
      vec4 cp = projectionMatrix*viewMatrix*vec4(p, 1.); if (cp.w <= 0.) break; vec2 uv = cp.xy/cp.w*0.5 + 0.5;
      if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) break;
      float zs = texture(uPreTex, uv).w; if (zs <= 0.) continue;
      float dz = cp.w - zs;
      if (dz > 0. && dz < stepL*1.6 + 0.4) {
        vec3 a = p - R*stepL, b = p;
        for (int k=0;k<5;k++){ vec3 m = (a+b)*0.5; vec4 mc = projectionMatrix*viewMatrix*vec4(m,1.); vec2 muv = mc.xy/mc.w*0.5+0.5; if (mc.w > texture(uPreTex, muv).w) b = m; else a = m; }
        if (b.y < uSeaLevel - 0.25 && b.y < vWorld.y - 0.25) break;
        vec4 hc = projectionMatrix*viewMatrix*vec4(b,1.); vec2 huv = hc.xy/hc.w*0.5+0.5;
        float edge = smoothstep(0., 0.08, min(min(huv.x, huv.y), min(1. - huv.x, 1. - huv.y))) * smoothstep(0.0, 0.15, R.y + 0.1);
        refl = mix(refl, texture(uSceneCopy, huv).rgb, edge); ssrHit = edge; break;
      }
    }
  }
  float F = 0.02 + 0.98*pow(1. - NoV, 5.);
  if (under) { F = NoV < 0.66 ? 1. : 0.02 + 0.98*pow(1. - NoV, 5.); refl = vec3(0.02, 0.08, 0.09)*uSkyUp*2.; }
  vec3 col = mix(inside, refl, F);
  // sun glint
  vec3 H = normalize(V + uLightDir); float NoH = sat(dot(n, H)); float NoL = sat(dot(n, uLightDir));
  float sh = shadowAt(vWorld, vec3(0,1,0), vViewZ, max(uLightDir.y, 0.1), gl_FragCoord.xy) * cloudShadow(vWorld);
  float a = 0.006 + 0.03*smoothstep(20., 300., dist);
  col += uLightCol * sh * D_GGX(NoH, a) * V_SmithGGX(NoV + 1e-3, NoL, a) * F_Schlick(vec3(0.02), sat(dot(V, H))) * NoL * skyV;
  // shore & obstacle foam
  float foamEdge = smoothstep(0.65, 0.0, thick) * (top ? 1. : 0.3);
  float fn = fbm2(vWorld.xz*1.7 + vec2(uTime*0.15, -uTime*0.11) + vFlow*uTime*0.8);
  float fn2 = vnoise2(vWorld.xz*7. - uTime*0.5);
  float foam = foamEdge * smoothstep(0.35, 0.65, fn*0.8 + fn2*0.4 - (1. - foamEdge)*0.3);
  float crest = vAmp > 0.3 ? smoothstep(0.75, 0.95, 1. - n.y*0.0 + (vWorld.y - uSeaLevel)*1.6*uWaveAmp) * smoothstep(0.4, 0.7, fn) : 0.;

  vec3 foamCol = (uLightCol*max(uLightDir.y, 0.)*sh*0.3 + skyIrr(vec3(0,1,0))) * 0.75 * skyV + pow(vLight.rgb, vec3(2.4))*uBlockK*0.6;
  col = mix(col, foamCol, foam*0.85);
  col += uLightning * vec3(0.5, 0.55, 0.7) * F * skyV;
  if (uDebug == 5) col = n*0.5+0.5; else if (uDebug == 6) col = refl; else if (uDebug == 7) col = inside; else if (uDebug == 8) col = vec3(foam); else if (uDebug == 9) col = vec3(F);
  o = vec4(col, 0.);
}`;
const GLASS_FS = /* glsl */`
in vec3 vWorld; in vec4 vLight; in vec3 vTint; in float vAO; in float vViewZ;
flat in int vFace; flat in int vLayer; flat in int vEdge; flat in int vFlags;
layout(location = 0) out vec4 oColor;
${TERRAIN_FACE_GLSL}
void main(){
  vec3 N = FN[vFace], T = FU[vFace], Bv = FV[vFace]; vec3 cell = floor(vWorld - N*0.5); vec3 lp = vWorld - cell;
  vec2 fuv = vec2(dot(lp, T) + (T.x+T.y+T.z < 0. ? 1. : 0.), dot(lp, Bv) + (Bv.x+Bv.y+Bv.z < 0. ? 1. : 0.));
  vec4 A = texture(uTexA, vec3(fuv, vLayer)); vec4 Nm = texture(uTexN, vec3(fuv, vLayer));
  vec2 nxy = Nm.xy*2. - 1.; vec3 n = normalize(T*nxy.x*0.4 + Bv*nxy.y*0.4 + N);
  vec3 V = normalize(uCamPos - vWorld); float NoV = sat(dot(n, V));
  float F = 0.04 + 0.96*pow(1. - NoV, 5.);
  float sky = vLight.w; float skyV = sky*sky;
  vec3 refl = envSpec(reflect(-V, n), 0.05) * skyV;
  vec3 H = normalize(V + uLightDir); float spec = D_GGX(sat(dot(n, H)), 0.02) * 0.25 * sat(dot(n, uLightDir));
  float sh = shadowAt(vWorld, N, vViewZ, 0.8, gl_FragCoord.xy);
  vec3 lit = A.rgb * (skyIrr(n)*skyV + uLightCol*sat(dot(n, uLightDir))*sh/PI + pow(vLight.rgb, vec3(2.4))*uBlockK);
  float al = A.a;
  vec3 col = lit*al + refl*F + uLightCol*spec*sh;
  oColor = vec4(col, sat(al + F*0.6));
}`;
function buildWaterMaterials(renderer) {
  // tileable water detail normal texture (baked once)
  const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.UnsignedByteType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  rt.texture.anisotropy = 8;
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_QUAD_VS, fragmentShader: `precision highp float; in vec2 vUv; out vec4 o;
    vec2 h22(vec2 p){ vec3 a = fract(p.xyx*vec3(123.34,234.34,345.65)); a += dot(a, a+34.45); return fract(vec2(a.x*a.y, a.y*a.z)); }
    float gn(vec2 p, vec2 per){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); vec2 ga=h22(mod(i,per))*2.-1., gb=h22(mod(i+vec2(1,0),per))*2.-1., gc=h22(mod(i+vec2(0,1),per))*2.-1., gd=h22(mod(i+vec2(1,1),per))*2.-1.;
      return mix(mix(dot(ga,f), dot(gb,f-vec2(1,0)), u.x), mix(dot(gc,f-vec2(0,1)), dot(gd,f-vec2(1,1)), u.x), u.y); }
    float H(vec2 uv){ float s = 0., a = 0.5, f = 4.; for (int i=0;i<6;i++){ s += a*gn(uv*f + float(i)*3.7, vec2(f)); a *= 0.5; f *= 2.; } float r = 0.; for (int i=0;i<3;i++){ float fr = 6. + float(i)*5.; r += (1. - abs(gn(uv*fr + 9.1*float(i), vec2(fr))))*0.15/(1.+float(i)); } return s + r; }
    void main(){ float e = 1./512.; float hx = H(vUv + vec2(e,0.)) - H(vUv - vec2(e,0.)), hy = H(vUv + vec2(0.,e)) - H(vUv - vec2(0.,e)); vec2 g = vec2(hx, hy)*18.; vec3 n = normalize(vec3(-g, 1.)); o = vec4(n.xy*0.5+0.5, 0., 1.); }`, depthTest: false, depthWrite: false });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  U.uWaterNrm.value = rt.texture;
  MATS.water = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + WATER_VS, fragmentShader: GLSL_COMMON + WATER_FS, uniforms: Object.assign({}, U, RENDER_.sky.skyUniforms), side: THREE.DoubleSide, depthWrite: true });
  MATS.glass = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + TERRAIN_VS, fragmentShader: GLSL_COMMON + GLASS_FS, uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
}
