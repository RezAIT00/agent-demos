/* =====================================================================
   Shared GLSL
   ===================================================================== */
const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

const GLSL_NOISE = /* glsl */`
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm2(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*vnoise2(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
float fbm3(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.02+vec3(1.7,9.2,4.1); a*=0.5; } return s; }
`;

/* Moonlight arriving through the clerestory windows and the glass dome.
   Analytic: trace from p towards the moon and test the opening hit. */
const GLSL_MOON = /* glsl */`
uniform vec3 uMoon;
uniform float uShatter;
float archMask(float u, float y, float hw, float sill, float spring, float apex, float soft){
  float au = abs(u);
  float h = apex - spring;
  float k = clamp(au/hw, 0.0, 1.0);
  float top = spring + h*sqrt(max(1.0 - pow((k + 0.55)/1.55, 2.0), 0.0))/0.9344;
  return smoothstep(hw+soft, hw-soft, au) * smoothstep(sill-soft, sill+soft, y) * smoothstep(top+soft, top-soft, y);
}
float windowMoon(vec3 p){
  float s = (-9.2 - p.x)/uMoon.x;
  if (s < 0.0) return 0.0;
  vec3 q = p + uMoon*s;
  if (q.z > 56.0 || q.z < -100.0) return 0.0;
  float u = mod(q.z - 28.0 + 4.0, 8.0) - 4.0;
  float soft = 0.04 + s*0.006;
  float m = archMask(u, q.y, 1.75, 16.0, 20.0, 23.2, soft);
  if (m <= 0.0) return 0.0;
  /* mullions and transoms */
  float bar = 0.07 + s*0.0015;
  m *= smoothstep(bar*0.4, bar*1.6, abs(abs(u) - 0.6));
  m *= smoothstep(bar*0.4, bar*1.6, abs(mod(q.y - 16.0, 1.9) - 0.95));
  /* the pillars interrupt the shafts */
  float zk = 32.0 - 8.0*floor((32.0 - p.z)/8.0 + 0.5);
  for (int i = 0; i < 2; i++) {
    float px = i == 0 ? -5.4 : 5.4;
    float tp = (px - p.x)/uMoon.x;
    if (tp > 0.0) {
      float cz = p.z + uMoon.z*tp;
      float czk = 32.0 - 8.0*floor((32.0 - cz)/8.0 + 0.5);
      m *= mix(1.0, smoothstep(0.35, 0.75, abs(cz - czk)), step(p.y + uMoon.y*tp, 20.0));
    }
  }
  return m;
}
float domeMoon(vec3 p){
  vec2 rel = p.xz - vec2(0.0, -124.0);
  if (dot(rel,rel) > 24.5*24.5 || p.y > 43.0) return 0.0;
  vec3 rad = vec3(18.0, 16.0, 18.0);
  vec3 o = (p - vec3(0.0, 26.0, -124.0))/rad;
  vec3 d = uMoon/rad;
  float a = dot(d,d), b = dot(o,d), c = dot(o,o) - 1.0;
  float h = b*b - a*c;
  if (h < 0.0) return 0.0;
  float s = (-b + sqrt(h))/a;
  if (s < 0.0) return 0.0;
  vec3 q = o + d*s;
  if (q.y < 0.03) return 0.0;
  float through = 1.0;
  if (p.y < 26.0) {
    vec2 at26 = p.xz + uMoon.xz*((26.0 - p.y)/uMoon.y) - vec2(0.0, -124.0);
    through = smoothstep(18.6, 15.8, length(at26));
    if (through <= 0.0) return 0.0;
  }
  float lat = asin(clamp(q.y,-1.0,1.0));
  float az = atan(q.z, q.x);
  float ribA = abs(fract(az/6.2831853*16.0) - 0.5);
  float rib = smoothstep(0.5, 0.43, ribA);
  float ring = smoothstep(0.018, 0.05, abs(fract(lat/0.38) - 0.5)*0.38);
  float glass = rib*ring*0.7;
  float hole = smoothstep(0.50, 0.75, lat)*uShatter;
  return mix(glass, 1.0, hole)*through;
}
float moonMask(vec3 p){ return max(windowMoon(p), domeMoon(p)); }
`;

const GLSL_LIGHT = /* glsl */`
precision highp sampler3D;
uniform highp sampler3D uLF;
uniform highp sampler3D uLD;
uniform vec3 uLFMin;
uniform vec3 uLFInv;
uniform vec4 uPL[12];
uniform float uTime;
uniform vec3 uCam;
uniform sampler2D uNoise;

const vec3 CANDLE = vec3(1.0, 0.54, 0.21);
const vec3 MOONCOL = vec3(0.34, 0.52, 0.92);

float flickerAt(vec3 p){
  return 1.0 + 0.060*sin(uTime*11.3 + p.x*1.31 + p.z*0.73)
             + 0.045*sin(uTime*17.9 + p.y*2.13 - p.z*1.87)
             + 0.040*sin(uTime*6.7  + p.z*0.41 + p.x*2.29);
}
vec3 candleField(vec3 p, out vec3 Ld, out float dirness){
  vec3 uvw = (p - uLFMin)*uLFInv;
  vec3 c = texture(uLF, uvw).rgb;
  vec4 d = texture(uLD, uvw);
  Ld = normalize(d.xyz*2.0 - 1.0 + vec3(0.0,1e-4,0.0));
  dirness = d.a;
  vec3 inb = step(vec3(0.0), uvw)*step(uvw, vec3(1.0));
  return c*inb.x*inb.y*inb.z*flickerAt(p);
}
float ggxSpec(vec3 N, vec3 V, vec3 L, float rough){
  vec3 H = normalize(L+V);
  float NH = max(dot(N,H),0.0), NL = max(dot(N,L),0.0), NV = max(dot(N,V),1e-3);
  float a = max(rough*rough, 0.015), a2 = a*a;
  float d = NH*NH*(a2-1.0)+1.0;
  float D = a2/(3.14159*d*d);
  float k = (rough+1.0)*(rough+1.0)*0.125;
  float G = (NL/(NL*(1.0-k)+k))*(NV/(NV*(1.0-k)+k));
  return D*G*NL/(4.0*NL*NV+1e-4);
}
vec3 fresnel(vec3 F0, vec3 V, vec3 H){ return F0 + (1.0-F0)*pow(1.0 - max(dot(V,H),0.0), 5.0); }

float roomAO(vec3 p){
  float a = 1.0;
  float ax = abs(p.x);
  if (p.z > -100.0 && ax > 7.75 && ax < 9.8) {
    if (p.y < 5.1)  a *= 1.0 - 0.5*smoothstep(3.6, 5.1, p.y);
    if (p.y < 10.1 && p.y > 5.2) a *= 1.0 - 0.5*smoothstep(8.8, 10.1, p.y);
  }
  a *= 0.55 + 0.45*smoothstep(0.0, 1.3, p.y);
  return a;
}

/* interior lighting for any surface */
vec3 shadeInterior(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float metal, float ao){
  vec3 Ld; float dirn;
  vec3 irr = candleField(P + N*0.25, Ld, dirn);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 diffC = albedo*(1.0-metal);
  float ndl = dot(N, Ld);
  float wrap = mix(0.62, clamp((ndl+0.35)/1.35, 0.0, 1.0), clamp(dirn*1.25,0.0,1.0));
  vec3 col = diffC*irr*(0.30 + 0.95*wrap);
  vec3 H = normalize(Ld+V);
  col += irr*fresnel(F0,V,H)*ggxSpec(N,V,Ld,rough)*3.2*(0.25+dirn);
  col += F0*irr*metal*0.22;
  /* nearest flames: crisp local falloff and glints */
  for (int i=0;i<12;i++){
    vec4 l = uPL[i];
    if (l.w <= 0.0) continue;
    vec3 D = l.xyz - P; float d2 = dot(D,D);
    if (d2 > 49.0) continue;
    vec3 L = D*inversesqrt(d2+1e-5);
    float att = l.w/(d2+0.18) * (1.0 - smoothstep(16.0, 49.0, d2));
    float nl = max(dot(N,L),0.0);
    vec3 Hh = normalize(L+V);
    col += CANDLE*att*(diffC*nl*0.14 + fresnel(F0,V,Hh)*ggxSpec(N,V,L,rough)*0.85);
  }
  float mm = moonMask(P + N*0.03);
  float nm = max(dot(N,uMoon),0.0);
  if (mm > 0.0) {
    vec3 Hm = normalize(uMoon+V);
    col += MOONCOL*mm*1.7*(diffC*nm + fresnel(F0,V,Hm)*ggxSpec(N,V,uMoon,rough)*2.0);
  }
  /* ambient: cold from above, warm bounce from below */
  vec3 amb = mix(vec3(0.020,0.011,0.006), vec3(0.010,0.016,0.030), N.y*0.5+0.5);
  amb += vec3(0.007,0.010,0.019)*smoothstep(11.0, 21.0, P.y);
  /* with the dome gone, moonlight pours down into the rotunda and shows its emptied shelves */
  float open = (1.0 - smoothstep(24.5, 29.0, length(P.xz - vec2(0.0,-124.0))))*smoothstep(39.0, 50.0, uTime)*(1.0 - smoothstep(56.8, 57.6, uTime));
  amb += vec3(0.095,0.160,0.310)*open*(0.40 + 0.60*smoothstep(1.0, 22.0, P.y));
  col += amb*(diffC + F0*metal*0.6);
  return col*ao*roomAO(P);
}

vec3 interiorFog(vec3 col, vec3 P){
  float d = length(P - uCam);
  float fg = 1.0 - exp(-max(d - 9.0, 0.0)*0.0125);
  return mix(col, vec3(0.0105,0.0075,0.0070), fg);
}
`;

/* exterior (night sky) lighting */
const GLSL_EXT = /* glsl */`
vec3 shadeExterior(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float metal){
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 diffC = albedo*(1.0-metal);
  float nl = max(dot(N,uMoon),0.0);
  vec3 H = normalize(uMoon+V);
  vec3 moon = vec3(0.50,0.66,1.0)*2.1;
  vec3 col = moon*(diffC*(nl*0.85 + 0.08) + fresnel(F0,V,H)*ggxSpec(N,V,uMoon,rough)*1.6);
  col += diffC*mix(vec3(0.030,0.026,0.030), vec3(0.070,0.115,0.235), N.y*0.5+0.5);
  float rim = pow(1.0 - clamp(abs(dot(N,V)),0.0,1.0), 3.0);
  col += vec3(0.10,0.17,0.34)*rim*(0.35 + 0.9*max(dot(-V,uMoon),0.0));
  col += F0*metal*vec3(0.10,0.15,0.28);
  return col;
}
vec3 exteriorFog(vec3 col, vec3 P){
  float d = length(P - uCam);
  float fg = 1.0 - exp(-max(d - 60.0, 0.0)*0.00062);
  fg *= 0.9;
  return mix(col, vec3(0.012,0.022,0.050), fg);
}
`;
