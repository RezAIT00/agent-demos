// ---------------------------------------------------------------- shared GLSL
const GLSL_NOISE = /* glsl */`
#ifndef PI
#define PI 3.14159265359
#endif
#define TAU 6.28318530718
float sq(float x){ return x*x; }
float sat(float x){ return clamp(x,0.0,1.0); }
vec3 sat3(vec3 x){ return clamp(x,0.0,1.0); }
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i+vec3(0,0,0)),hash13(i+vec3(1,0,0)),f.x),
                 mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),
                 mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s/0.9375; }
float fbm3o(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<3;i++){ s+=a*vnoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s/0.875; }
// Worley: returns (F1, F2, cell hash)
vec3 voronoi3(vec3 x){
  vec3 p = floor(x), f = fract(x);
  float f1=8.0, f2=8.0, id=0.0;
  for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec3 b = vec3(i,j,k);
    vec3 o = hash33(p+b);
    vec3 r = b + o - f;
    float d = dot(r,r);
    if(d<f1){ f2=f1; f1=d; id=hash13(p+b+17.0); } else if(d<f2){ f2=d; }
  }
  return vec3(sqrt(f1), sqrt(f2), id);
}
vec3 voronoi2(vec2 x){
  vec2 p = floor(x), f = fract(x);
  float f1=8.0, f2=8.0, id=0.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 b = vec2(i,j);
    vec2 o = hash22(p+b);
    vec2 r = b + o - f;
    float d = dot(r,r);
    if(d<f1){ f2=f1; f1=d; id=hash12(p+b+31.0); } else if(d<f2){ f2=d; }
  }
  return vec3(sqrt(f1), sqrt(f2), id);
}
`;

const GLSL_LIGHT = /* glsl */`
precision highp sampler2DShadow;
// Perturb a normal from a scalar height field h evaluated at world position P (derivative based).
vec3 bumpNormal(vec3 N, vec3 P, float h, float strength){
  vec3 dpdx = dFdx(P), dpdy = dFdy(P);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * N - strength * grad);
}
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform sampler2DShadow uShadow0;
uniform sampler2DShadow uShadow1;
uniform sampler2DShadow uSkyShadow;
uniform mat4 uShadowM0;
uniform mat4 uShadowM1;
uniform mat4 uSkyM;
uniform vec4 uShadowP;     // x: texel0 mm, y: texel1 mm, z: sky texel mm, w: sky strength
uniform samplerCube uEnv;
uniform float uEnvMips;
uniform vec3 uSH[9];
uniform float uTime;

struct Surface {
  vec3 albedo; vec3 N; vec3 Ng; float rough; vec3 F0; float metal; float ao;
  vec3 emissive; vec3 transColor; float trans; float wrap;
  float coat; float coatRough; vec3 coatN; float alpha; float sheen;
  vec3 sunScale; vec3 ambScale;
};
Surface defaultSurface(){
  Surface s;
  s.albedo=vec3(0.5); s.N=vec3(0,1,0); s.Ng=vec3(0,1,0); s.rough=0.6; s.F0=vec3(0.04); s.metal=0.0; s.ao=1.0;
  s.emissive=vec3(0); s.transColor=vec3(0); s.trans=0.0; s.wrap=0.0; s.coat=0.0; s.coatRough=0.1; s.coatN=vec3(0,1,0);
  s.alpha=1.0; s.sheen=0.0; s.sunScale=vec3(1); s.ambScale=vec3(1);
  return s;
}
uniform vec3 uAmbTint;
uniform vec3 uSkyTop, uSkyHor;
uniform float uSkyW;
// the sky of whichever fruit world we are inside (soft gradient, no detail)
vec3 worldSky(vec3 d){
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uSkyHor, uSkyTop, pow(h, 0.55));
  return mix(c, uSkyHor*0.45, smoothstep(0.0, -0.35, d.y));
}
uniform vec3 uSkyGlow, uSunAz, uSkyCentre;
uniform vec2 uSkyRad;
uniform float uStars, uCloud;
uniform mat4 uSkyRayM; uniform vec3 uSkyEye; uniform vec2 uSkyRes;
// direction of this pixel from the pin-hole camera, so that stars stay points instead of smearing over the aperture
vec3 skyRay(){
  vec4 p = uSkyRayM * vec4(gl_FragCoord.xy/uSkyRes*2.0 - 1.0, 0.5, 1.0);
  return normalize(p.xyz/p.w - uSkyEye);
}
// 0 inside the fruit we are visiting, 1 beyond its rim: there the kitchen gives way to that world's sky
float beyondWorld(vec3 P){
  float o = smoothstep(1.02, 1.2, length((P.xz - uSkyCentre.xz)/uSkyRad));
  vec3 d = normalize(P - cameraPosition);
  // only the far, level view becomes sky; looking down still shows the (re-lit) table
  return max(o, 1.0 - smoothstep(uSkyCentre.y - 22.0, uSkyCentre.y - 12.0, P.y)) * smoothstep(-0.36, -0.22, d.y);
}
vec3 skyBackdrop(vec3 d){
  float el = (d.y + 0.30)*2.3;
  vec3 c = mix(uSkyHor, uSkyTop, pow(clamp(el, 0.0, 1.0), 0.8));
  c = mix(c, uSkyHor*0.5, smoothstep(0.0, -0.45, el));
  vec2 dh = normalize(d.xz + 1e-5);
  float toward = max(0.0, dot(dh, normalize(uSunAz.xz + 1e-5)));
  c += uSkyGlow * pow(toward, 5.0) * exp(-abs(el - 0.08)*6.0);
  if (uCloud > 0.0) {
    float cl = fbm(vec3(d.x*4.0, d.y*13.0, d.z*4.0) + vec3(uTime*0.006, 0.0, 0.0));
    c = mix(c, mix(uSkyHor, vec3(1.0), 0.35)*1.15 + uSkyGlow*0.2, smoothstep(0.52, 0.78, cl) * uCloud * smoothstep(-0.1, 0.2, el));
  }
  if (uStars > 0.0) {
    vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y,-1.0,1.0))) * 42.0;
    vec2 cell = floor(sp);
    float rnd = hash12(cell);
    if (rnd > 0.86) {
      vec2 sc = cell + 0.22 + 0.56*hash22(cell + 5.0);
      float tw = 0.75 + 0.25*sin(uTime*2.1 + rnd*90.0);
      float mag = pow(fract(rnd*57.0), 3.0);
      c += vec3(1.6, 1.7, 2.1) * uStars * tw * smoothstep(0.045 + 0.05*mag, 0.008, length(sp - sc)) * (0.5 + 3.5*mag) * smoothstep(0.15, 0.5, el);
    }
  }
  return c;
}
vec3 irradiance(vec3 n){
  return uAmbTint * max(vec3(0.0),
      uSH[0]*0.282095
    + uSH[1]*(0.488603*n.y) + uSH[2]*(0.488603*n.z) + uSH[3]*(0.488603*n.x)
    + uSH[4]*(1.092548*n.x*n.y) + uSH[5]*(1.092548*n.y*n.z) + uSH[6]*(0.315392*(3.0*n.z*n.z-1.0))
    + uSH[7]*(1.092548*n.x*n.z) + uSH[8]*(0.546274*(n.x*n.x-n.y*n.y)));
}
vec3 envSpec(vec3 r, float rough){ vec3 e = textureLod(uEnv, r, clamp(rough,0.0,1.0)*(uEnvMips-1.0)).rgb * uAmbTint; return mix(e, worldSky(r)*0.9, uSkyW*0.75); }
vec2 envBRDF(float NdV, float rough){
  vec4 c0 = vec4(-1.0,-0.0275,-0.572,0.022), c1 = vec4(1.0,0.0425,1.04,-0.04);
  vec4 r = rough*c0 + c1;
  float a004 = min(r.x*r.x, exp2(-9.28*NdV))*r.x + r.y;
  return vec2(-1.04,1.04)*a004 + r.zw;
}
float shadowTap(sampler2DShadow m, vec3 c, float t){
  float s = 0.0;
  s += texture(m, vec3(c.xy + vec2(-t,-t), c.z));
  s += texture(m, vec3(c.xy + vec2( t,-t), c.z));
  s += texture(m, vec3(c.xy + vec2(-t, t), c.z));
  s += texture(m, vec3(c.xy + vec2( t, t), c.z));
  return s*0.25;
}
float sunShadow(vec3 P, vec3 N){
  vec4 a = uShadowM0 * vec4(P + N*uShadowP.x*1.6, 1.0);
  vec3 c = a.xyz / a.w;
  vec2 e = abs(c.xy - 0.5);
  float edge = max(e.x, e.y);
  float s0 = 1.0, w0 = 0.0;
  if (edge < 0.5 && c.z < 1.0 && c.z > 0.0) { s0 = shadowTap(uShadow0, vec3(c.xy, c.z - 0.00004), 0.6/4096.0); w0 = 1.0 - smoothstep(0.44, 0.495, edge); }
  if (w0 >= 1.0) return s0;
  vec4 b = uShadowM1 * vec4(P + N*uShadowP.y*1.6, 1.0);
  vec3 d = b.xyz / b.w;
  float s1 = 1.0;
  if (max(abs(d.x-0.5), abs(d.y-0.5)) < 0.5 && d.z < 1.0) s1 = shadowTap(uShadow1, vec3(d.xy, d.z - 0.00006), 0.7/4096.0);
  return mix(s1, s0, w0);
}
float skyVis(vec3 P, vec3 N){
  vec4 a = uSkyM * vec4(P + N*uShadowP.z*2.0, 1.0);
  vec3 c = a.xyz / a.w;
  vec2 e = abs(c.xy - 0.5);
  float edge = max(e.x, e.y);
  if (edge >= 0.5 || c.z >= 1.0) return 1.0;
  float s = shadowTap(uSkyShadow, vec3(c.xy, c.z - 0.0002), 1.2/2048.0);
  float w = (1.0 - smoothstep(0.4, 0.5, edge)) * uShadowP.w;
  return mix(1.0, s, w);
}
float D_GGX(float NdH, float a){ float a2=a*a; float d = NdH*NdH*(a2-1.0)+1.0; return a2/(PI*d*d + 1e-7); }

vec3 shade(Surface s, vec3 P, vec3 V){
  vec3 N = s.N, L = uSunDir;
  float NdLr = dot(N, L);
  float NdL = sat((NdLr + s.wrap) / ((1.0 + s.wrap)*(1.0 + s.wrap)));
  float NdV = max(dot(N, V), 1e-4);
  vec3 sun = uSunColor * s.sunScale;
  float sh = sunShadow(P, s.Ng);
  vec3 H = normalize(L + V);
  float NdH = sat(dot(N,H)), VdH = sat(dot(V,H));
  vec3 diffC = s.albedo * (1.0 - s.metal);
  vec3 F0 = mix(s.F0, s.albedo, s.metal);
  float a = max(s.rough*s.rough, 0.0025);
  float nl = sat(NdLr);
  float k = a*0.5;
  float Vis = 0.25 / ((NdV*(1.0-k)+k) * (nl*(1.0-k)+k) + 1e-4);
  vec3 F = F0 + (1.0-F0)*pow(1.0-VdH, 5.0);
  vec3 spec = min(vec3(40.0), D_GGX(NdH, a) * Vis * F * nl);
  vec3 col = (diffC / PI * NdL + spec) * sun * sh;
  if (s.trans > 0.0) {
    vec3 Lt = normalize(L + N*0.3);
    float fwd = pow(sat(dot(V, -Lt)), 4.0);
    float thru = fwd*1.6 + sat(-NdLr)*0.55 + 0.16;
    col += s.transColor * s.trans * thru * sun / PI * mix(1.0, sh, 0.45);
  }
  float sv = skyVis(P, s.Ng);
  float ao = s.ao * sv;
  vec2 ab = envBRDF(NdV, s.rough);
  vec3 R = reflect(-V, N);
  float horiz = sat(1.0 + 1.2*dot(R, s.Ng));
  float specOcc = sat(pow(NdV + ao, 2.0) - 1.0 + ao) * horiz*horiz;
  col += diffC * irradiance(N) * s.ambScale * ao;
  col += s.transColor * s.trans * irradiance(-N) * s.ambScale * 0.35 * mix(1.0, ao, 0.5);
  col += envSpec(R, s.rough) * (F0*ab.x + ab.y) * specOcc * s.ambScale;
  if (s.sheen > 0.0) col += s.albedo * s.sheen * pow(1.0 - NdV, 3.0) * (irradiance(N)*ao + sun*nl*sh*0.2);
  if (s.coat > 0.0) {
    vec3 cn = s.coatN;
    float cNdV = max(dot(cn,V), 1e-4);
    float cF = 0.025 + 0.975*pow(1.0-cNdV, 5.0);
    float ca = max(s.coatRough*s.coatRough, 0.003);
    float cNdL = sat(dot(cn,L));
    float cNdH = sat(dot(cn,H));
    float cF2 = 0.025 + 0.975*pow(1.0-VdH,5.0);
    float cspec = min(60.0, D_GGX(cNdH, ca) * cF2 * 0.25 / max(0.15, cNdV*0.5+cNdL*0.5) * step(0.001,cNdL));
    vec3 cR = reflect(-V, cn);
    float ch = sat(1.0 + 1.2*dot(cR, s.Ng));
    col = col*(1.0 - s.coat*cF) + s.coat*(cF*envSpec(cR, s.coatRough)*specOcc*ch + cspec*sun*sh);
  }
  col += s.emissive;
  return col;
}
`;
