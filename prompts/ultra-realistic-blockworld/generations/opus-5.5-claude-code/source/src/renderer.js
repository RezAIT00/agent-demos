// ===================== renderer: HDR deferred-ish pipeline =====================
const POST_VS = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0., 1.); }`;
const SKYQUAD_VS = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 1., 1.); }`;
const GTAO_FS = /* glsl */`
uniform sampler2D uPre; uniform vec2 uTexel; uniform vec4 uProj; // tanHalfX, tanHalfY, radius, intensity
in vec2 vUv; layout(location=0) out vec4 o;
vec3 vpos(vec2 uv, float z){ return vec3((uv*2.-1.)*uProj.xy*z, -z); }
void main(){
  vec4 c = texture(uPre, vUv); float z = c.w; if (z <= 0.) { o = vec4(1.); return; }
  vec3 P = vpos(vUv, z); vec3 n = normalize(c.xyz); vec3 V = normalize(-P);
  float R = uProj.z; float pr = R / (z * uProj.y * 2.); // radius in uv
  pr = min(pr, 0.12);
  float rnd = ignT(gl_FragCoord.xy), rnd2 = fract(rnd*7.31 + 0.5);
  float ao = 0.; const int DIRS = 3; const int STEPS = 6;
  for (int d=0; d<DIRS; d++){
    float ang = (float(d) + rnd)/float(DIRS)*PI;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec3 dir3 = normalize(vec3(dir, 0.));
    vec3 ortho = dir3 - dot(dir3, V)*V; vec3 axis = cross(dir3, V);
    vec3 pn = n - axis*dot(n, axis); float pnl = length(pn) + 1e-4;
    float cosn = clamp(dot(pn, V)/pnl, -1., 1.); float nang = -sign(dot(pn, ortho))*acos(cosn);
    float h1 = -1., h2 = -1.;
    for (int s=1; s<=STEPS; s++){
      float t = (float(s) - 1. + rnd2)/float(STEPS); t = t*t;
      vec2 off = dir*pr*t + uTexel*dir*1.5;
      for (int side=0; side<2; side++){
        vec2 uv = vUv + (side==0 ? off : -off);
        vec4 sc = texture(uPre, uv); if (sc.w <= 0.) continue;
        vec3 S = vpos(uv, sc.w) - P; float dl = length(S); float ch = dot(S/dl, V);
        float fall = sat(1. - dl*dl/(R*R));
        ch = mix(-1., ch, fall);
        if (side==0) h1 = max(h1, ch); else h2 = max(h2, ch);
      }
    }
    float a1 = -acos(clamp(h1, -1., 1.)), a2 = acos(clamp(h2, -1., 1.));
    a1 = nang + max(a1 - nang, -PI*0.5); a2 = nang + min(a2 - nang, PI*0.5);
    float sn = sin(nang);
    ao += pnl*0.25*((-cos(2.*a1 - nang) + cosn + 2.*a1*sn) + (-cos(2.*a2 - nang) + cosn + 2.*a2*sn));
  }
  ao /= float(DIRS);
  ao = pow(sat(ao), uProj.w);
  o = vec4(ao, z, 0., 1.);
}`;
const BLUR_FS = /* glsl */`
uniform sampler2D uTex; uniform vec2 uDir; in vec2 vUv; layout(location=0) out vec4 o;
void main(){ vec4 c = texture(uTex, vUv); float z = c.y; float s = c.x, w = 1.;
  for (int i=-3;i<=3;i++){ if (i==0) continue; vec4 t = texture(uTex, vUv + uDir*float(i)); float ww = exp(-float(i*i)*0.18) * exp(-abs(t.y - z)/(0.02*z + 0.05)*4.); s += t.x*ww; w += ww; }
  o = vec4(s/w, z, 0., 1.); }`;
const COPY_FS = `uniform sampler2D uTex; in vec2 vUv; layout(location=0) out vec4 o; void main(){ o = texture(uTex, vUv); }`;
const FOG_FS = /* glsl */`
${ATMO_GLSL}
${SKY_COMMON}
uniform sampler2D uPre; uniform mat4 uInvViewProj; uniform float uVolSteps, uFogDensity, uFogHeight, uMaxDist, uUnderwater, uCave; uniform vec3 uVolCol;
uniform highp sampler3D uLightVol; uniform vec3 uLightVolOrigin; uniform float uLightVolOn;
in vec2 vUv; layout(location=0) out vec4 o;
float hgp(float c, float g){ float g2 = g*g; return (1. - g2)/(4.*PI*pow(1. + g2 - 2.*g*c, 1.5)); }
void main(){
  vec4 pre = texture(uPre, vUv); float z = pre.w;
  vec4 cp = uInvViewProj * vec4(vUv*2.-1., 1., 1.); vec3 far = cp.xyz/cp.w; vec3 rd = normalize(far - uCamPos);
  // linear depth -> distance along ray
  vec3 fwd = normalize((uInvViewProj * vec4(0., 0., 1., 1.)).xyz / (uInvViewProj * vec4(0.,0.,1.,1.)).w - uCamPos);
  float cosA = max(dot(rd, fwd), 0.05);
  float dist = z > 0. ? z / cosA : 1e6;
  float march = min(dist, uMaxDist);
  vec3 sunC = uLightCol; float cs = dot(rd, uLightDir);
  float ph = mix(hgp(cs, 0.72), hgp(cs, -0.2), 0.25);
  vec3 inS = vec3(0.); float tr = 1.;
  float rnd = ignT(gl_FragCoord.xy);
  if (uVolSteps > 0.5) {
    float n = uVolSteps; float dt = march / n;
    for (int i=0;i<64;i++){
      if (float(i) >= n) break;
      float t = (float(i) + rnd)*dt; vec3 p = uCamPos + rd*t;
      float hd = exp(-max(p.y - uFogHeight, 0.)*0.035);
      float dens = uFogDensity * (0.25 + hd);
      // voxel light volume: sky visibility (caves are dark) + block light glow (lava, torches)
      vec3 glow = vec3(0.); float skyL = 1.;
      if (uLightVolOn > 0.5) { vec3 lv = (p - uLightVolOrigin)/64.; if (all(greaterThan(lv, vec3(0.01))) && all(lessThan(lv, vec3(0.99)))) { vec4 l = texture(uLightVol, lv); skyL = l.a; glow = pow(l.rgb, vec3(2.2))*uBlockK*0.45; dens += uCave*(0.0022 + dot(l.rgb, vec3(0.333))*0.005); } else dens += uCave*0.0015; }
      else dens += uCave*0.004;
      float viewZ = t*cosA;
      float sh = 1.;
      if (uLightDir.y > 0.) { int c = viewZ < uCascadeFar.x ? 0 : viewZ < uCascadeFar.y ? 1 : viewZ < uCascadeFar.z ? 2 : 3; float s = shadowCascade(c, p, rnd, 0.0); sh = s < 0. ? 1. : s; }
      vec3 S = (sunC*sh*ph*cloudShadow(p) + uSkyUp*0.08*uSkyK*skyL*skyL + glow) * dens;
      float stT = exp(-dens*dt);
      inS += tr*(S - S*stT)/max(dens, 1e-6); tr *= stT;
    }
  }
  // aerial perspective beyond the march (and for sky pixels: none)
  if (z > 0.) {
    float rest = max(0., dist - march);
    float h0 = max(uCamPos.y - 62., 0.); float h1 = max(uCamPos.y + rd.y*dist - 62., 0.);
    float avgH = (h0 + h1)*0.5;
    float sigma = (0.00026 + uFogDensity*0.08) * exp(-avgH/700.) + 0.000015;
    float T = exp(-(z > 0. ? dist : 0.)*sigma*0.75);
    if (uVolSteps > 0.5) T = exp(-rest*sigma*0.75);
    vec3 hz = skyLum(normalize(vec3(rd.x, max(rd.y, 0.015), rd.z)));
    inS += tr*hz*(1. - T); tr *= T;
  }
  // underwater: in-scatter of the water medium (transmittance applied in composite)
  if (uUnderwater > 0.5) {
    float d = min(dist, 80.);
    vec3 sig = vec3(0.32, 0.075, 0.055); vec3 Tw = exp(-sig*d);
    vec3 scat = vec3(0.015, 0.07, 0.085) * (uSkyUp*1.6 + uLightCol*0.25) * (1. - Tw) / max(sig, 1e-3) * 0.25;
    o = vec4(scat, 1.); return;
  }
  o = vec4(inS, tr);
}`;
const FOGCOMP_FS = /* glsl */`
uniform sampler2D uHDR, uFog, uPre; uniform vec2 uFogTexel; uniform float uUnderwater; uniform vec2 uTanHalf; uniform float uSSR; in vec2 vUv; layout(location=0) out vec4 o;
vec3 vposOf(vec2 uv, float z){ return vec3((uv*2. - 1.)*uTanHalf*z, -z); }
vec2 uvOf(vec3 p){ return (p.xy/(-p.z))/uTanHalf*0.5 + 0.5; }
void main(){
  vec4 c = texture(uHDR, vUv); vec4 pre0 = texture(uPre, vUv); float z = pre0.w; if (z <= 0.) z = 1e5;
  // screen-space reflections on wet / glossy opaque surfaces (reflectivity stored in HDR alpha)
  if (uSSR > 0.5 && c.a > 0.03 && pre0.w > 0.) {
    vec3 P = vposOf(vUv, pre0.w); vec3 N = normalize(pre0.xyz); vec3 V = normalize(-P); vec3 Rr = reflect(-V, N);
    float F = 0.04 + 0.96*pow(1. - sat(dot(N, V)), 5.);
    vec3 refl = vec3(0.); float hit = 0.;
    if (Rr.z < 0.4) {
      float stepL = 0.08 + pre0.w*0.02; float jit = ignT(gl_FragCoord.xy); vec3 p = P + N*0.02 + Rr*stepL*jit;
      for (int i = 0; i < 32; i++) {
        p += Rr*stepL; stepL *= 1.11;
        if (p.z > -0.05) break;
        vec2 uv = uvOf(p); if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) break;
        float zs = texture(uPre, uv).w; if (zs <= 0.) continue;
        float dz = -p.z - zs;
        if (dz > 0. && dz < stepL*2. + 0.1) {
          vec3 a = p - Rr*stepL, b = p;
          for (int k = 0; k < 5; k++) { vec3 m = (a + b)*0.5; float mz = texture(uPre, uvOf(m)).w; if (-m.z > mz) b = m; else a = m; }
          vec2 huv = uvOf(b); float edge = smoothstep(0., 0.06, min(min(huv.x, huv.y), min(1. - huv.x, 1. - huv.y)));
          refl = texture(uHDR, huv).rgb; hit = edge * smoothstep(1.0, 0.6, float(i)/32.); break;
        }
      }
    }
    c.rgb = mix(c.rgb, refl, F*c.a*hit);
  }
  // depth-aware upsample of half-res fog
  vec4 acc = vec4(0.); float wsum = 0.;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 uv = vUv + vec2(x,y)*uFogTexel; float zz = texture(uPre, uv).w; if (zz <= 0.) zz = 1e5; float w = exp(-abs(zz - z)/(0.05*z + 0.1)) + 1e-3; acc += texture(uFog, uv)*w; wsum += w; }
  vec4 f = acc/wsum;
  if (uUnderwater > 0.5) { float d = min(z, 80.); vec3 Tw = exp(-vec3(0.32, 0.075, 0.055)*d); o = vec4(c.rgb*Tw + f.rgb, 1.); return; }
  o = vec4(c.rgb*f.a + f.rgb, 1.);
}`;
const TAA_FS = /* glsl */`
uniform sampler2D uCur, uHist, uPre, uVM; uniform mat4 uPrevViewProj, uInvViewProjNJ; uniform vec2 uTexel; uniform float uReset; uniform vec2 uJit;
in vec2 vUv; layout(location=0) out vec4 o;
vec3 toY(vec3 c){ return vec3(0.25*c.r + 0.5*c.g + 0.25*c.b, 0.5*c.r - 0.5*c.b, -0.25*c.r + 0.5*c.g - 0.25*c.b); }
vec3 fromY(vec3 c){ return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
vec3 tm(vec3 c){ return c/(1. + max(max(c.r, c.g), c.b)); }
vec3 itm(vec3 c){ return c/max(1e-4, 1. - max(max(c.r, c.g), c.b)); }
vec4 cur(vec2 uv){ vec4 c = texture(uCur, uv); if (any(isnan(c.rgb)) || any(isinf(c.rgb))) c.rgb = vec3(0.); c.rgb = min(c.rgb, vec3(6e4)); vec4 v = texture(uVM, uv); c.rgb = mix(c.rgb, v.rgb, v.a); return vec4(tm(c.rgb), v.a); }
vec3 catmull(sampler2D t, vec2 uv){
  vec2 sz = 1./uTexel; vec2 p = uv*sz - 0.5; vec2 f = fract(p); vec2 ip = floor(p) + 0.5;
  vec2 w0 = f*(-0.5 + f*(1. - 0.5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(0.5 + f*(2. - 1.5*f)), w3 = f*f*(-0.5 + 0.5*f);
  vec2 w12 = w1 + w2; vec2 t0 = (ip - 1.)*uTexel, t3 = (ip + 2.)*uTexel, t12 = (ip + w2/w12)*uTexel;
  vec3 r = texture(t, vec2(t12.x, t0.y)).rgb*w12.x*w0.y + texture(t, vec2(t0.x, t12.y)).rgb*w0.x*w12.y + texture(t, t12).rgb*w12.x*w12.y + texture(t, vec2(t3.x, t12.y)).rgb*w3.x*w12.y + texture(t, vec2(t12.x, t3.y)).rgb*w12.x*w3.y;
  float ws = w12.x*w0.y + w0.x*w12.y + w12.x*w12.y + w3.x*w12.y + w12.x*w3.y; return max(r/ws, 0.);
}
void main(){
  vec4 c0 = cur(vUv);
  vec3 m1 = vec3(0.), m2 = vec3(0.); vec3 cmin = vec3(1e9), cmax = vec3(-1e9);
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec3 s = toY(cur(vUv + vec2(x,y)*uTexel).rgb); m1 += s; m2 += s*s; cmin = min(cmin, s); cmax = max(cmax, s); }
  m1 /= 9.; m2 /= 9.; vec3 sig = sqrt(max(m2 - m1*m1, 0.));
  float z = texture(uPre, vUv).w;
  // closest depth in 3x3 for edge velocity
  vec4 wp;
  vec4 cp = uInvViewProjNJ * vec4(vUv*2. - 1., 1., 1.); vec3 far = cp.xyz/cp.w;
  vec3 rd = normalize(far - uCamPos);
  vec3 fwd = normalize((uInvViewProjNJ*vec4(0.,0.,1.,1.)).xyz/(uInvViewProjNJ*vec4(0.,0.,1.,1.)).w - uCamPos);
  vec3 P = z > 0. ? uCamPos + rd*(z/max(dot(rd, fwd), 0.05)) : uCamPos + rd*1e5;
  vec4 pp = uPrevViewProj * vec4(P, 1.); vec2 puv = pp.xy/pp.w*0.5 + 0.5;
  if (c0.a > 0.01) puv = vUv; // viewmodel: camera-locked
  vec2 vel = puv - vUv;
  bool off = puv.x < 0. || puv.y < 0. || puv.x > 1. || puv.y > 1.;
  vec3 res;
  if (uReset > 0.5 || off) res = c0.rgb;
  else {
    vec3 h = toY(tm(catmull(uHist, puv)));
    float g = mix(1.25, 0.85, sat(length(vel/uTexel)*0.5));
    vec3 lo = m1 - sig*g, hi = m1 + sig*g; lo = max(lo, cmin); hi = min(hi, cmax);
    // clip toward centre
    vec3 cc = 0.5*(hi + lo), ext = 0.5*(hi - lo) + 1e-4; vec3 v = h - cc; vec3 a = abs(v/ext); float ma = max(a.x, max(a.y, a.z)); if (ma > 1.) h = cc + v/ma;
    float blend = mix(0.92, 0.82, sat(length(vel/uTexel)*0.25));
    vec3 cY = toY(c0.rgb);
    // luminance weighting reduces flicker of bright speculars
    float wc = (1. - blend)/(1. + cY.x), wh = blend/(1. + h.x);
    res = fromY((cY*wc + h*wh)/(wc + wh));
  }
  o = vec4(itm(res), 1.);
}`;
const LUM_FS = /* glsl */`
uniform sampler2D uTex; in vec2 vUv; layout(location=0) out vec4 o;
void main(){ vec3 c = texture(uTex, vUv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); vec2 d = vUv - 0.5; float w = exp(-dot(d,d)*6.); o = vec4(log2(max(l, 1e-5))*w, w, 0., 1.); }`;
const ADAPT_FS = /* glsl */`
uniform sampler2D uLum, uPrev; uniform float uDt, uMinEV, uMaxEV, uForce, uForceEV, uComp, uInstant; in vec2 vUv; layout(location=0) out vec4 o;
void main(){ vec4 s = textureLod(uLum, vec2(0.5), 10.); float avg = exp2(s.x/max(s.y, 1e-4));
  float ev = log2(max(avg, 1e-5)/0.115);
  ev = clamp(ev*0.86 + uComp - uNight*1.6, uMinEV, uMaxEV);
  float prev = texture(uPrev, vec2(0.5)).r;
  float speed = ev > prev ? 2.6 : 1.2; // adapt to bright faster
  float r = uForce > 0.5 ? uForceEV : (prev < -50. || uInstant > 0.5) ? ev : prev + (ev - prev)*(1. - exp(-uDt*speed));
  o = vec4(r, avg, 0., 1.); }`;
const BLOOM_DOWN_FS = /* glsl */`
uniform sampler2D uTex; uniform vec2 uTexel; uniform float uFirst; in vec2 vUv; layout(location=0) out vec4 o;
vec3 s(vec2 uv){ vec3 c = texture(uTex, uv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.); return uFirst > 0.5 ? c/(1. + max(c.r, max(c.g, c.b))*0.02) : c; }
void main(){ vec2 t = uTexel;
  vec3 a = s(vUv + t*vec2(-2,-2)), b = s(vUv + t*vec2(0,-2)), c = s(vUv + t*vec2(2,-2)), d = s(vUv + t*vec2(-1,-1)), e = s(vUv + t*vec2(1,-1)), f = s(vUv + t*vec2(-2,0)), g = s(vUv), h = s(vUv + t*vec2(2,0)), i = s(vUv + t*vec2(-1,1)), j = s(vUv + t*vec2(1,1)), k = s(vUv + t*vec2(-2,2)), l = s(vUv + t*vec2(0,2)), m = s(vUv + t*vec2(2,2));
  vec3 r = (d+e+i+j)*0.125 + (a+b+g+f)*0.03125 + (b+c+h+g)*0.03125 + (f+g+l+k)*0.03125 + (g+h+m+l)*0.03125;
  o = vec4(r, 1.); }`;
const BLOOM_UP_FS = /* glsl */`
uniform sampler2D uTex, uBase; uniform vec2 uTexel; uniform float uRadius; in vec2 vUv; layout(location=0) out vec4 o;
void main(){ vec2 t = uTexel*uRadius; vec3 s = texture(uTex, vUv).rgb*4.;
  s += (texture(uTex, vUv + vec2(t.x,0)).rgb + texture(uTex, vUv - vec2(t.x,0)).rgb + texture(uTex, vUv + vec2(0,t.y)).rgb + texture(uTex, vUv - vec2(0,t.y)).rgb)*2.;
  s += texture(uTex, vUv + t).rgb + texture(uTex, vUv - t).rgb + texture(uTex, vUv + vec2(t.x,-t.y)).rgb + texture(uTex, vUv + vec2(-t.x,t.y)).rgb;
  o = vec4(texture(uBase, vUv).rgb + s/16., 1.); }`;
const FINAL_FS = /* glsl */`
uniform sampler2D uTex, uBloom, uExpo, uPre, uClouds; uniform vec2 uTexel; uniform float uBloomK, uSharpen, uCinema, uGrain, uVignette, uCA, uExpoBias;
uniform vec3 uLift, uGamma, uGain; uniform float uSat, uContrast, uTemp; uniform vec2 uSunUV; uniform float uSunVis, uFlareK; uniform float uFade; uniform float uDamage;
in vec2 vUv; layout(location=0) out vec4 o;
// AgX (Sobotka) with polynomial contrast approximation
vec3 agxContrast(vec3 x){ vec3 x2 = x*x, x4 = x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 c){
  const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const float mn = -12.47393, mx = 4.026069;
  c = inM*c; c = clamp(log2(max(c, 1e-10)), mn, mx); c = (c - mn)/(mx - mn); return agxContrast(c);
}
vec3 agxEotf(vec3 c){ const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116); c = outM*c; return pow(max(c, 0.), vec3(2.2)); }
vec3 sampleC(vec2 uv){ return texture(uTex, uv).rgb; }
void main(){
  vec2 uv = vUv;
  vec3 c;
  if (uCA > 0.) { vec2 d = (uv - 0.5); float k = uCA*dot(d,d); c = vec3(sampleC(uv - d*k).r, sampleC(uv).g, sampleC(uv + d*k).b); }
  else c = sampleC(uv);
  // contrast adaptive sharpening (after TAA)
  if (uSharpen > 0.) { vec3 n = sampleC(uv + vec2(0, uTexel.y)), s = sampleC(uv - vec2(0, uTexel.y)), e = sampleC(uv + vec2(uTexel.x, 0)), w = sampleC(uv - vec2(uTexel.x, 0));
    vec3 mn = min(c, min(min(n, s), min(e, w))), mx = max(c, max(max(n, s), max(e, w)));
    vec3 tmc = c/(1.+c); vec3 amp = sqrt(sat3(min(mn/(1.+mn), 1. - mx/(1.+mx))/max(mx/(1.+mx), 1e-4)));
    float wgt = -uSharpen*0.18; vec3 ww = amp*wgt; c = max((c + (n+s+e+w)*ww)/(1. + 4.*ww), 0.); }
  vec3 bl = texture(uBloom, uv).rgb;
  c = mix(c, bl, uBloomK);
  // sun lens flare (subtle): ghosts along the axis through screen centre + halo
  if (uSunVis > 0.001) {
    vec2 sv = uSunUV - 0.5; vec2 p = uv - 0.5; vec3 fl = vec3(0.);
    for (int i=1;i<=4;i++){ float k = -0.35*float(i) + 0.2; vec2 gp = sv*k; float r = 0.015 + 0.02*float(i); float g = smoothstep(r, r*0.6, length((p - gp)*vec2(uTexel.y/uTexel.x, 1.))); fl += g*mix(vec3(0.6,0.8,1.0), vec3(1.0,0.7,0.4), float(i)/4.)*0.025; }
    float hd = length((p + sv*0.5)*vec2(uTexel.y/uTexel.x, 1.)); fl += smoothstep(0.02, 0.0, abs(hd - 0.3))*vec3(0.5,0.6,1.0)*0.008;
    float glare = exp(-length((p - sv)*vec2(uTexel.y/uTexel.x,1.))*9.)*0.25;
    c += (fl + glare*vec3(1.0,0.9,0.75)) * uSunVis * uFlareK;
  }
  float ev = texture(uExpo, vec2(0.5)).r;
  float expo = exp2(-ev + uExpoBias);
  c *= expo;
  // white balance / temperature
  c *= mix(vec3(1.), uTemp > 0. ? vec3(1.06, 1.0, 0.9) : vec3(0.9, 0.97, 1.08), abs(uTemp));
  vec3 t = agx(c);
  // look: saturation & contrast in AgX log space
  t = pow(max(t, 0.), vec3(1.18*uContrast));
  float lum = dot(t, vec3(0.2126, 0.7152, 0.0722));
  t = mix(vec3(lum), t, uSat*1.12);
  t = agxEotf(t);
  // lift / gamma / gain grade
  t = pow(max(t*uGain + uLift*(1. - t), 0.), 1./uGamma);
  if (uVignette > 0.) { vec2 d = uv - 0.5; t *= 1. - uVignette*dot(d, d)*1.6; }
  if (uDamage > 0.) { vec2 d = uv - 0.5; t = mix(t, vec3(0.5, 0.02, 0.0), uDamage*sat(dot(d,d)*3.)); }
  vec3 outc = pow(sat3(t), vec3(1./2.2));
  if (uGrain > 0.) { float g = h21(gl_FragCoord.xy + fract(uTime*13.17)*vec2(173.1, 91.7)) - 0.5; outc += g*uGrain*(1.2 - lum); }
  // dither to kill banding
  outc += (h21(gl_FragCoord.xy + float(uFrame%16)*7.) - 0.5)/255.;
  o = vec4(outc*uFade, 1.);
}`;

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, depth: true, stencil: false, preserveDrawingBuffer: false });
    r.autoClear = false; r.info.autoReset = false; r.setPixelRatio(1); r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl = r.getContext();
    this.camera = new THREE.PerspectiveCamera(SETTINGS.fov, 16 / 9, 0.1, 6000);
    this.vmCamera = new THREE.PerspectiveCamera(62, 16 / 9, 0.01, 10);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true;
    this.transScene = new THREE.Scene(); this.vmScene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qScene = new THREE.Scene(); this.qScene.add(this.quad); this.qCam = new THREE.Camera();
    this.prevViewProj = new THREE.Matrix4(); this.viewProjNJ = new THREE.Matrix4(); this.invViewProjNJ = new THREE.Matrix4(); this.jit = new THREE.Vector2();
    this.shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.taaIdx = 0; this.resetHistory = true; this.expoInit = true;
    this.overrides = {}; // demo controls (forced exposure etc.)
    this.cinema = { on: false, grain: 0, vignette: 0.25, ca: 0 };
    this.grade = { lift: V3(0, 0, 0), gamma: V3(1, 1, 1), gain: V3(1, 1, 1), sat: 1.05, contrast: 1.0, temp: 0 };
    this.lightVol = null;
  }
  pm(fs, uniforms, opts = {}) { return new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: POST_VS, fragmentShader: GLSL_COMMON + fs, uniforms: Object.assign({}, U, uniforms), depthTest: false, depthWrite: false }, opts)); }
  init() {
    const sk = this.sky = new Sky(this.r);
    this.clouds = new Clouds(this.r);
    const S = sk.skyUniforms;
    this.mGTAO = this.pm(GTAO_FS, { uPre: { value: null }, uTexel: { value: new THREE.Vector2() }, uProj: { value: new THREE.Vector4(1, 1, 1.2, 1.3) } });
    this.mBlur = this.pm(BLUR_FS, { uTex: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mCopy = this.pm(COPY_FS, { uTex: { value: null } });
    this.mSky = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SKYQUAD_VS, fragmentShader: GLSL_COMMON + SKY_FS, uniforms: Object.assign({}, U, S, { uInvViewProj: { value: new THREE.Matrix4() }, uClouds: { value: null }, uCloudOn: { value: 1 }, uPre: { value: null } }), depthTest: true, depthWrite: false, depthFunc: THREE.LessEqualDepth });
    this.cloudU = { uInvViewProj: { value: new THREE.Matrix4() }, uShape: { value: this.clouds.shape.texture }, uDetail: { value: this.clouds.detail.texture }, uCoverage: { value: 0.45 }, uStorm: { value: 0 }, uSteps: { value: 48 }, uCloudTime: { value: 0 }, uWindOff: { value: new THREE.Vector2() },
      uLightC: { value: V3(1, 1, 1) }, uAmbTop: { value: V3() }, uAmbBot: { value: V3() }, uBoltPos: { value: V3() }, uBolt: { value: 0 }, uJitter: { value: 0 }, uOffset: { value: new THREE.Vector2() } };
    this.mCloud = this.pm(CLOUD_FS, Object.assign({}, S, this.cloudU));
    this.mCloudT = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POST_VS, fragmentShader: CLOUD_TEMPORAL_FS, uniforms: { uCur: { value: null }, uHist: { value: null }, uPrevViewProj: { value: new THREE.Matrix4() }, uInvViewProj: { value: new THREE.Matrix4() }, uCamPos: U.uCamPos, uBlend: { value: 0.85 } }, depthTest: false, depthWrite: false });
    this.fogU = { uPre: { value: null }, uInvViewProj: { value: new THREE.Matrix4() }, uVolSteps: { value: 24 }, uFogDensity: { value: 0.0016 }, uFogHeight: { value: SEA + 4 }, uMaxDist: { value: 140 }, uUnderwater: { value: 0 }, uCave: { value: 0 }, uVolCol: { value: V3() },
      uLightVol: { value: null }, uLightVolOrigin: { value: V3() }, uLightVolOn: { value: 0 } };
    this.mFog = this.pm(FOG_FS, Object.assign({}, S, this.fogU));
    this.mFogComp = this.pm(FOGCOMP_FS, { uHDR: { value: null }, uFog: { value: null }, uPre: { value: null }, uFogTexel: { value: new THREE.Vector2() }, uUnderwater: this.fogU.uUnderwater, uTanHalf: { value: new THREE.Vector2(1, 1) }, uSSR: { value: 1 } });
    this.mTAA = this.pm(TAA_FS, { uCur: { value: null }, uHist: { value: null }, uPre: { value: null }, uVM: { value: null }, uPrevViewProj: { value: new THREE.Matrix4() }, uInvViewProjNJ: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() }, uReset: { value: 1 }, uJit: { value: new THREE.Vector2() } });
    this.mLum = this.pm(LUM_FS, { uTex: { value: null } });
    this.mAdapt = this.pm(ADAPT_FS, { uLum: { value: null }, uPrev: { value: null }, uDt: { value: 0.016 }, uMinEV: { value: -7.5 }, uMaxEV: { value: 4.0 }, uForce: { value: 0 }, uForceEV: { value: 0 }, uComp: { value: 0 }, uInstant: { value: 0 } });
    this.mBDown = this.pm(BLOOM_DOWN_FS, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mBUp = this.pm(BLOOM_UP_FS, { uTex: { value: null }, uBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } });
    const g = this.grade;
    this.finalU = { uTex: { value: null }, uBloom: { value: null }, uExpo: { value: null }, uPre: { value: null }, uClouds: { value: null }, uTexel: { value: new THREE.Vector2() }, uBloomK: { value: 0.045 }, uSharpen: { value: 0.5 }, uCinema: { value: 0 }, uGrain: { value: 0 }, uVignette: { value: 0.22 }, uCA: { value: 0 }, uExpoBias: { value: 0 },
      uLift: { value: g.lift }, uGamma: { value: g.gamma }, uGain: { value: g.gain }, uSat: { value: 1.05 }, uContrast: { value: 1.0 }, uTemp: { value: 0 }, uSunUV: { value: new THREE.Vector2() }, uSunVis: { value: 0 }, uFlareK: { value: 1 }, uFade: { value: 1 }, uDamage: { value: 0 } };
    this.mFinal = this.pm(FINAL_FS, this.finalU);
    // 1x1 exposure ping-pong
    const f1 = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
    this.expo = [f1(), f1()]; this.expoI = 0;
    this.lum = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    // clear exposure to sentinel
    this.r.setClearColor(new THREE.Color(-100, 0, 0), 1); for (const t of this.expo) { this.r.setRenderTarget(t); this.r.clear(); }
    this.r.setClearColor(0x000000, 0); this.r.setRenderTarget(null);
    this.resize();
    this.buildShadow();
  }
  buildShadow() {
    if (this.shadowRT) { this.shadowRT.dispose(); this.shadowRT.depthTexture.dispose(); }
    const res = QUALITY.shadowRes; this.shadowRes = res;
    const dt = new THREE.DepthTexture(res * 2, res * 2, THREE.FloatType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(res * 2, res * 2, { depthTexture: dt, depthBuffer: true, type: THREE.UnsignedByteType, format: THREE.RedFormat });
    U.uShadowMap.value = dt;
  }
  rt(w, h, opt = {}) { return new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }, opt)); }
  resize(w, h) {
    w = w || this.canvas.clientWidth || innerWidth; h = h || this.canvas.clientHeight || innerHeight;
    this.outW = w; this.outH = h;
    this.r.setSize(w, h, false);
    const s = QUALITY.resScale; const W = Math.max(64, Math.round(w * s)), H = Math.max(64, Math.round(h * s));
    if (this.W === W && this.H === H && this.targets) return;
    this.W = W; this.H = H;
    if (this.targets) for (const t of this.targets) t.dispose();
    const depth = new THREE.DepthTexture(W, H, THREE.FloatType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.depth = depth;
    this.rtPre = this.rt(W, H, { depthBuffer: true, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rtPre.texture.type = THREE.FloatType;
    this.rtHDR = this.rt(W, H, { depthBuffer: true, depthTexture: depth });
    this.rtCopy = this.rt(W, H);
    this.rtComp = this.rt(W, H);
    this.rtVM = this.rt(W, H, { depthBuffer: true, type: THREE.HalfFloatType });
    this.rtTAA = [this.rt(W, H), this.rt(W, H)];
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2);
    this.rtAO = [this.rt(hw, hh, { type: THREE.HalfFloatType }), this.rt(hw, hh, { type: THREE.HalfFloatType })];
    this.rtFog = this.rt(hw, hh);
    const cr = QUALITY.cloudRes; this.rtCloud = [this.rt(Math.ceil(W * cr), Math.ceil(H * cr)), this.rt(Math.ceil(W * cr), Math.ceil(H * cr)), this.rt(Math.ceil(W * cr), Math.ceil(H * cr))]; this.cloudI = 0;
    this.bloom = []; let bw = hw, bh = hh;
    for (let i = 0; i < 7; i++) { this.bloom.push(this.rt(Math.max(2, bw), Math.max(2, bh))); bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); }
    this.bloomUp = this.bloom.map(b => this.rt(b.width, b.height));
    this.targets = [this.rtPre, this.rtHDR, this.rtCopy, this.rtComp, this.rtVM, ...this.rtTAA, ...this.rtAO, this.rtFog, ...this.rtCloud, ...this.bloom, ...this.bloomUp];
    U.uRes.value.set(W, H);
    this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); this.vmCamera.aspect = W / H; this.vmCamera.updateProjectionMatrix();
    this.resetHistory = true;
  }
  fs(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qScene, this.qCam); }
  setPass(scene, pass) {
    scene.traverseVisible(o => { const p = o.userData.pass; if (p) { const m = p[pass]; if (m) { o.material = m; o.visible = true; } else o.visible = false; o.userData._hid = !m; } });
  }
  restoreVis(scene) { scene.traverse(o => { if (o.userData._hid) { o.visible = true; o.userData._hid = false; } }); }
  // ---- cascaded shadow maps
  renderShadows() {
    const cam = this.camera, res = this.shadowRes, L = U.uLightDir.value;
    if (L.y < 0.02) { U.uShadowOn.value = 0; return; }
    U.uShadowOn.value = 1;
    const far = Math.min(QUALITY.shadowDist, cam.far), near = 0.1, lambda = 0.82;
    const splits = [near];
    for (let i = 1; i <= 4; i++) { const p = i / 4; splits.push(lambda * near * Math.pow(far / near, p) + (1 - lambda) * (near + (far - near) * p)); }
    U.uCascadeFar.value.set(splits[1], splits[2], splits[3], splits[4]);
    const tanY = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), tanX = tanY * cam.aspect;
    const inv = cam.matrixWorld;
    this.r.setRenderTarget(this.shadowRT); this.r.setClearColor(0xffffff, 1); this.shadowRT.scissorTest = false; this.shadowRT.viewport.set(0, 0, res * 2, res * 2); this.r.clear(true, true, false);
    this.setPass(this.scene, 'shadow');
    const sc = this.shadowCam;
    for (let c = 0; c < 4; c++) {
      const n = splits[c], f = splits[c + 1];
      // bounding sphere of the slice (stable)
      const zc = (n + f) / 2; const halfDiag = Math.hypot(f * tanX, f * tanY);
      let radius = Math.sqrt((f - zc) * (f - zc) + halfDiag * halfDiag); radius = Math.max(radius, Math.hypot(zc - n, Math.hypot(n * tanX, n * tanY)));
      radius = Math.ceil(radius * 4) / 4;
      const center = TMPV[0].set(0, 0, -zc).applyMatrix4(inv);
      const texel = (radius * 2) / res;
      // light basis
      const up = Math.abs(L.y) > 0.99 ? TMPV[1].set(1, 0, 0) : TMPV[1].set(0, 1, 0);
      const lz = TMPV[2].copy(L).normalize(); const lx = new THREE.Vector3().crossVectors(up, lz).normalize(); const ly = new THREE.Vector3().crossVectors(lz, lx);
      let cx = center.dot(lx), cy = center.dot(ly); cx = Math.round(cx / texel) * texel; cy = Math.round(cy / texel) * texel;
      const cz = center.dot(lz);
      const back = 360;
      const pos = lx.clone().multiplyScalar(cx).add(ly.clone().multiplyScalar(cy)).add(lz.clone().multiplyScalar(cz + radius + back));
      sc.position.copy(pos); sc.up.copy(ly); sc.lookAt(pos.clone().sub(lz));
      sc.left = -radius; sc.right = radius; sc.top = radius; sc.bottom = -radius; sc.near = 0.1; sc.far = radius * 2 + back + 60; sc.updateProjectionMatrix(); sc.updateMatrixWorld();
      const tx = (c % 2) * res, ty = Math.floor(c / 2) * res;
      this.shadowRT.viewport.set(tx, ty, res, res); this.shadowRT.scissor.set(tx, ty, res, res); this.shadowRT.scissorTest = true;
      this.r.setRenderTarget(this.shadowRT);
      this.r.render(this.scene, sc);
      const bias = new THREE.Matrix4().set(0.25, 0, 0, 0.25 + (c % 2) * 0.5, 0, 0.25, 0, 0.25 + Math.floor(c / 2) * 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      U.uShadowMat.value[c].copy(bias).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse);
      U.uCascadeTexel.value.setComponent(c, texel); U.uCascadeDepth.value.setComponent(c, sc.far - sc.near);
    }
    this.shadowRT.scissorTest = false; this.shadowRT.viewport.set(0, 0, res * 2, res * 2);
    this.restoreVis(this.scene);
    this.r.setClearColor(0x000000, 0);
  }
  halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
  // full frame
  render(dt, opts = {}) {
    const r = this.r, cam = this.camera;
    r.info.reset();
    U.uFrame.value = (U.uFrame.value + 1) % 100000;
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    U.uCamPos.value.copy(cam.position);
    // unjittered matrices
    this.viewProjNJ.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.invViewProjNJ.copy(this.viewProjNJ).invert();
    // jitter
    const fi = (opts.jitterIndex !== undefined ? opts.jitterIndex : U.uFrame.value) % 16 + 1;
    const jx = (this.halton(fi, 2) - 0.5) * 2 / this.W, jy = (this.halton(fi, 3) - 0.5) * 2 / this.H;
    const jScale = opts.noJitter ? 0 : 1;
    cam.projectionMatrix.elements[8] += jx * jScale; cam.projectionMatrix.elements[9] += jy * jScale;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.jit.set(jx, jy);
    // sky LUT
    this.sky.update(U.uSunDir.value, this.moonDir || TMPV[3].set(0, -1, 0), cam.position.y);
    // shadows
    if (opts.shadows !== false) this.renderShadows();
    // prepass
    this.setPass(this.scene, 'pre');
    r.setRenderTarget(this.rtPre); r.setClearColor(0x000000, 0); r.clear(true, true, false);
    r.render(this.scene, cam);
    // GTAO
    if (QUALITY.ssao) {
      const tanY = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
      this.mGTAO.uniforms.uPre.value = this.rtPre.texture; this.mGTAO.uniforms.uTexel.value.set(1 / this.W, 1 / this.H); this.mGTAO.uniforms.uProj.value.set(tanY * cam.aspect, tanY, 1.4, 1.25);
      this.fs(this.mGTAO, this.rtAO[0]);
      this.mBlur.uniforms.uTex.value = this.rtAO[0].texture; this.mBlur.uniforms.uDir.value.set(1 / this.rtAO[0].width, 0); this.fs(this.mBlur, this.rtAO[1]);
      this.mBlur.uniforms.uTex.value = this.rtAO[1].texture; this.mBlur.uniforms.uDir.value.set(0, 1 / this.rtAO[0].height); this.fs(this.mBlur, this.rtAO[0]);
      U.uAOTex.value = this.rtAO[0].texture; U.uAOOn.value = 1;
    } else U.uAOOn.value = 0;
    // clouds
    const invVP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    let cloudTex = null;
    if (opts.clouds !== false) {
      const cu = this.cloudU; cu.uInvViewProj.value.copy(this.invViewProjNJ); cu.uSteps.value = QUALITY.cloudSteps; cu.uJitter.value = opts.cloudJitter !== undefined ? opts.cloudJitter : (U.uFrame.value * 0.618034) % 1;
      cu.uOffset.value.set(opts.noJitter ? 0 : (this.halton(fi, 2) - 0.5) / this.rtCloud[0].width, opts.noJitter ? 0 : (this.halton(fi, 3) - 0.5) / this.rtCloud[0].height);
      this.fs(this.mCloud, this.rtCloud[2]);
      const ct = this.mCloudT.uniforms; const cur = this.rtCloud[this.cloudI], prev = this.rtCloud[1 - this.cloudI];
      ct.uCur.value = this.rtCloud[2].texture; ct.uHist.value = prev.texture; ct.uInvViewProj.value.copy(this.invViewProjNJ); ct.uPrevViewProj.value.copy(this.prevViewProj); ct.uBlend.value = (this.resetHistory || opts.noTemporal) ? 0 : 0.88;
      this.fs(this.mCloudT, cur); cloudTex = cur.texture; this.cloudI = 1 - this.cloudI;
    }
    // main opaque pass
    this.setPass(this.scene, 'main');
    r.setRenderTarget(this.rtHDR); r.clear(true, false, false);
    r.render(this.scene, cam);
    this.restoreVis(this.scene);
    // sky behind everything
    this.mSky.uniforms.uInvViewProj.value.copy(this.invViewProjNJ); this.mSky.uniforms.uClouds.value = cloudTex; this.mSky.uniforms.uCloudOn.value = cloudTex ? 1 : 0;
    this.quad.material = this.mSky; r.render(this.qScene, this.qCam);
    // copy for refraction, then transparents
    this.mCopy.uniforms.uTex.value = this.rtHDR.texture; this.fs(this.mCopy, this.rtCopy);
    U.uSceneCopy && (U.uSceneCopy.value = this.rtCopy.texture);
    r.setRenderTarget(this.rtHDR); r.render(this.transScene, cam);
    // volumetric fog / aerial perspective
    const fu = this.fogU; fu.uPre.value = this.rtPre.texture; fu.uInvViewProj.value.copy(this.invViewProjNJ); fu.uVolSteps.value = QUALITY.volSteps;
    this.fs(this.mFog, this.rtFog);
    const fc = this.mFogComp.uniforms; { const ty = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2); fc.uTanHalf.value.set(ty * cam.aspect, ty); fc.uSSR.value = QUALITY.ssr ? 1 : 0; } fc.uHDR.value = this.rtHDR.texture; fc.uFog.value = this.rtFog.texture; fc.uPre.value = this.rtPre.texture; fc.uFogTexel.value.set(1 / this.rtFog.width, 1 / this.rtFog.height);
    this.fs(this.mFogComp, this.rtComp);
    // restore unjittered projection for viewmodel & next frame
    cam.projectionMatrix.elements[8] -= jx * jScale; cam.projectionMatrix.elements[9] -= jy * jScale; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    // viewmodel (own depth, composited inside TAA)
    r.setRenderTarget(this.rtVM); r.setClearColor(0x000000, 0); r.clear(true, true, false);
    if (this.vmScene.children.length && !opts.noVM && G.started) {
      const vc = this.vmCamera; vc.updateProjectionMatrix(); vc.projectionMatrix.elements[8] += jx * jScale; vc.projectionMatrix.elements[9] += jy * jScale;
      const saveCam = U.uCamPos.value.clone();
      r.render(this.vmScene, vc);
      vc.updateProjectionMatrix();
    }
    // TAA
    const tu = this.mTAA.uniforms, hist = this.rtTAA[1 - this.taaIdx], out = this.rtTAA[this.taaIdx];
    tu.uCur.value = this.rtComp.texture; tu.uHist.value = hist.texture; tu.uPre.value = this.rtPre.texture; tu.uVM.value = this.rtVM.texture; tu.uPrevViewProj.value.copy(this.prevViewProj); tu.uInvViewProjNJ.value.copy(this.invViewProjNJ); tu.uTexel.value.set(1 / this.W, 1 / this.H); tu.uReset.value = (this.resetHistory || opts.noTemporal) ? 1 : 0;
    this.fs(this.mTAA, out); this.taaIdx = 1 - this.taaIdx;
    this.prevViewProj.copy(this.viewProjNJ); this.resetHistory = false;
    const result = out.texture;
    if (opts.accumulate) return result; // caller composes (demo)
    this.post(result, dt, opts);
    return result;
  }
  post(src, dt, opts = {}, target = null) {
    const r = this.r;
    // exposure
    this.mLum.uniforms.uTex.value = src; this.fs(this.mLum, this.lum);
    const a = this.mAdapt.uniforms; a.uLum.value = this.lum.texture; a.uPrev.value = this.expo[this.expoI].texture; a.uDt.value = Math.min(dt, 0.1);
    a.uForce.value = this.overrides.ev !== undefined ? 1 : 0; a.uInstant.value = this.overrides.instant ? 1 : 0; a.uForceEV.value = this.overrides.ev || 0;
    this.fs(this.mAdapt, this.expo[1 - this.expoI]); this.expoI = 1 - this.expoI;
    // bloom
    const b = this.bloom, bu = this.bloomUp, d = this.mBDown.uniforms;
    for (let i = 0; i < b.length; i++) { d.uTex.value = i === 0 ? src : b[i - 1].texture; const sw = i === 0 ? this.W : b[i - 1].width, sh = i === 0 ? this.H : b[i - 1].height; d.uTexel.value.set(1 / sw, 1 / sh); d.uFirst.value = i === 0 ? 1 : 0; this.fs(this.mBDown, b[i]); }
    const u = this.mBUp.uniforms;
    for (let i = b.length - 2; i >= 0; i--) { u.uTex.value = i === b.length - 2 ? b[i + 1].texture : bu[i + 1].texture; u.uBase.value = b[i].texture; u.uTexel.value.set(1 / b[i + 1].width, 1 / b[i + 1].height); u.uRadius.value = 1.0; this.fs(this.mBUp, bu[i]); }
    // final
    const f = this.finalU; f.uTex.value = src; f.uBloom.value = bu[0].texture; f.uExpo.value = this.expo[this.expoI].texture; f.uTexel.value.set(1 / this.W, 1 / this.H);
    f.uGrain.value = this.cinema.on ? this.cinema.grain : 0; f.uVignette.value = this.cinema.on ? this.cinema.vignette : 0.18; f.uCA.value = this.cinema.on ? this.cinema.ca : 0;
    const g = this.grade; f.uSat.value = g.sat; f.uContrast.value = g.contrast; f.uTemp.value = g.temp;
    // sun flare visibility: project sun
    const sp = TMPV[0].copy(U.uSunDir.value).multiplyScalar(5000).add(this.camera.position).applyMatrix4(this.viewProjNJ);
    const onScreen = sp.z < 1 && Math.abs(sp.x) < 1.2 && Math.abs(sp.y) < 1.2 && U.uSunDir.value.y > -0.02;
    f.uSunUV.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    f.uSunVis.value = onScreen ? (this.sunVis !== undefined ? this.sunVis : 0) : 0;
    this.fs(this.mFinal, target);
  }
}
