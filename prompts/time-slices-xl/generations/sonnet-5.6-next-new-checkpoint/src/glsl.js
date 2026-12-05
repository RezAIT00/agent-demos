// ───────────────────────────────────────────────────────────────────────────
// Shared GLSL: noise, sky, shadows, lighting, local lights, aerial perspective.
// Every surface shader in the world is lit through these functions.
// ───────────────────────────────────────────────────────────────────────────
import { R_SLICE, THICK, STEP, R_HELIX } from './config.js';

export const GLSL_NOISE = /* glsl */ `
uniform sampler2D uNoise;      // r,g: value fbm  b: cellular  a: ridged   (tiling)
uniform sampler2D uNoiseN;     // rg: gradient of r   ba: gradient of ridged
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y);
}
// tiling noise texture lookups (1 uv unit = 1 tile = 256 lattice cells / 16 base cells)
vec4 ntex(vec2 uv){ return texture(uNoise, uv); }
// triplanar sample of the noise texture, scale = metres per tile
vec4 triNoise(vec3 p, vec3 n, float scale){
  vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x+w.y+w.z);
  return texture(uNoise, p.zy/scale)*w.x + texture(uNoise, p.xz/scale+0.37)*w.y + texture(uNoise, p.xy/scale+0.71)*w.z;
}
float aastep(float edge, float v){ float w = fwidth(v)*0.7+1e-6; return smoothstep(edge-w, edge+w, v); }
// antialiased grid line: returns 1 on lines of width 'lw' at spacing 1 (v in cell units)
float gridLine(float v, float lw){
  float w = fwidth(v);
  float d = abs(fract(v+0.5)-0.5);
  float l = 1.0 - smoothstep(lw*0.5 - w*0.5, lw*0.5 + w*0.5 + 1e-5, d);
  return mix(l, lw, clamp(w*1.6-0.5, 0.0, 1.0));   // fade to average when sub-pixel
}
// interleaved gradient noise (stable per pixel; deterministic)
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }
`;

export const GLSL_SKY = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
vec3 skyBase(vec3 d){
  float y = d.y;
  float sa = max(dot(d, uSunDir), 0.0);
  vec2 hd = normalize(d.xz + vec2(1e-5));
  vec2 hs = normalize(uSunDir.xz);
  float az = clamp(dot(hd, hs)*0.5+0.5, 0.0, 1.0);       // 1 toward the sun
  vec3 zen = vec3(0.030,0.085,0.235);
  vec3 mid = vec3(0.120,0.245,0.500);
  vec3 horCool = vec3(0.500,0.470,0.555);
  vec3 horWarm = vec3(1.300,0.640,0.315);
  vec3 hor = mix(horCool, horWarm, pow(az, 2.2));
  vec3 band = mix(vec3(0.62,0.45,0.50), vec3(1.15,0.72,0.46), az); // peach belt
  vec3 c = mix(hor, band, smoothstep(0.0, 0.07, y));
  c = mix(c, mid, smoothstep(0.04, 0.30, y));
  c = mix(c, zen, smoothstep(0.22, 0.85, y));
  c += vec3(1.0,0.50,0.18) * pow(sa, 6.0) * 0.55 * (1.0 - smoothstep(0.0,0.5,y));
  c += vec3(1.0,0.72,0.42) * pow(sa, 48.0) * 0.8;
  // below the horizon: warm grey haze over the cloud sea
  vec3 under = mix(vec3(0.43,0.39,0.44), vec3(0.95,0.62,0.38), pow(az,2.0));
  c = mix(c, under, smoothstep(0.0, -0.10, y));
  return c;
}
`;

// Uniforms every lit material needs.
export const GLSL_LIGHT_UNIFORMS = /* glsl */ `
uniform float uTime;
uniform highp sampler2DShadow uShadowNear0;
uniform highp sampler2DShadow uShadowNear1;
uniform highp sampler2DShadow uShadowSlice;
uniform mat4 uShadowMat0;
uniform mat4 uShadowMat1;
uniform mat4 uShadowMatSlice;
uniform float uFocusSlice;
uniform float uSliceId;
uniform vec4 uPointPos[8];
uniform vec3 uPointCol[8];
uniform sampler2D uLightMap;
uniform sampler2D uHeightMap;
uniform samplerCube uEnvMap;
uniform vec4 uHaze;         // rgb colour, a density (local haze over this slice only)
uniform mat4 uSliceInv;
uniform float uClipY;       // world-space clip for planar reflection pass
uniform float uExposure;
`;

export const GLSL_SHADOW = /* glsl */ `
float pcf(highp sampler2DShadow sm, vec3 uvz, float radius, vec2 texel){
  float ang = ign(gl_FragCoord.xy) * 6.2831853;
  float s = sin(ang), c = cos(ang);
  mat2 R = mat2(c, s, -s, c);
  float acc = 0.0;
  const vec2 K[8] = vec2[8](vec2(-0.613,0.617), vec2(0.170,-0.040), vec2(-0.299,-0.781), vec2(0.645,0.493),
                            vec2(-0.883,-0.126), vec2(0.421,-0.784), vec2(0.081,0.931), vec2(0.870,-0.206));
  for(int i=0;i<8;i++){
    vec2 o = R * K[i] * radius * texel;
    acc += texture(sm, vec3(uvz.xy + o, uvz.z));
  }
  return acc/8.0;
}
bool inBox(vec3 p){ return p.x>0.002 && p.x<0.998 && p.y>0.002 && p.y<0.998 && p.z>0.0 && p.z<1.0; }
float sliceShadow(vec3 wp, vec3 n){
  vec4 q = uShadowMatSlice * vec4(wp + n*0.9, 1.0);
  if(!inBox(q.xyz)) return 1.0;
  return pcf(uShadowSlice, vec3(q.xy, q.z + 0.00025), 1.6, vec2(1.0/3072.0));
}
float sunShadow(vec3 wp, vec3 n){
  if(abs(uSliceId - uFocusSlice) > 0.5) return sliceShadow(wp, n);
  vec4 q0 = uShadowMat0 * vec4(wp + n*0.045, 1.0);
  if(inBox(q0.xyz)){
    float e = min(min(q0.x, 1.0-q0.x), min(q0.y, 1.0-q0.y));
    float s0 = pcf(uShadowNear0, vec3(q0.xy, q0.z + 0.0006), 2.2, vec2(1.0/2048.0));
    if(e > 0.08) return s0;
    vec4 q1 = uShadowMat1 * vec4(wp + n*0.22, 1.0);
    float s1 = inBox(q1.xyz) ? pcf(uShadowNear1, vec3(q1.xy, q1.z + 0.0005), 1.6, vec2(1.0/2048.0)) : sliceShadow(wp, n);
    return mix(s1, s0, clamp(e/0.08, 0.0, 1.0));
  }
  vec4 q1 = uShadowMat1 * vec4(wp + n*0.22, 1.0);
  if(inBox(q1.xyz)){
    float e = min(min(q1.x, 1.0-q1.x), min(q1.y, 1.0-q1.y));
    float s1 = pcf(uShadowNear1, vec3(q1.xy, q1.z + 0.0005), 1.6, vec2(1.0/2048.0));
    if(e > 0.08) return s1;
    return mix(sliceShadow(wp, n), s1, clamp(e/0.08, 0.0, 1.0));
  }
  return sliceShadow(wp, n);
}
// Soft, partial shadow of the slab one step up (artistically weak so every era stays lit).
float helixShadow(vec3 wp){
  int up = int(uSliceId + 0.5) + 1;
  if(up > 9) return 1.0;
  float topY = float(up)*${STEP.toFixed(1)} - ${(THICK * 0.5).toFixed(1)};
  float t = (topY - wp.y)/uSunDir.y;
  if(t <= 0.0) return 1.0;
  vec3 h = wp + uSunDir*t;
  float a = radians(36.0*float(up));
  vec2 c = vec2(sin(a), cos(a))*${R_HELIX.toFixed(1)};
  float d = length(h.xz - c);
  return 1.0 - 0.20*(1.0 - smoothstep(${(R_SLICE * 0.8).toFixed(1)}, ${(R_SLICE * 1.12).toFixed(1)}, d));
}
`;

export const GLSL_LIGHTING = /* glsl */ `
struct Surf {
  vec3 albedo;
  vec3 n;          // world normal (shading)
  vec3 ng;         // world normal (geometric, for shadow bias)
  float rough;
  float metal;
  float ao;
  vec3 emit;
  float trans;     // translucency (leaves, cloth, ice)
  float spec;      // dielectric reflectance scale
};
Surf newSurf(){
  Surf s; s.albedo = vec3(0.5); s.n = vec3(0,1,0); s.ng = vec3(0,1,0); s.rough = 0.8; s.metal = 0.0;
  s.ao = 1.0; s.emit = vec3(0.0); s.trans = 0.0; s.spec = 1.0; return s;
}
vec3 ambientLight(vec3 n){
  float up = n.y*0.5+0.5;
  vec3 sky = vec3(0.245,0.350,0.610)*1.12;
  vec3 gnd = vec3(0.420,0.300,0.200)*0.78;
  vec3 a = mix(gnd, sky, up);
  float toSun = max(dot(normalize(n.xz+vec2(1e-4)), normalize(uSunDir.xz)), 0.0)*(1.0-abs(n.y));
  a += vec3(0.30,0.17,0.08)*toSun;
  return a;
}
float D_GGX(float NoH, float a){ float a2=a*a; float f=(NoH*a2-NoH)*NoH+1.0; return a2/(3.14159265*f*f+1e-7); }
float V_Smith(float NoV, float NoL, float a){ float k=a*0.5; return 0.25/((NoV*(1.0-k)+k)*(NoL*(1.0-k)+k)+1e-5); }
vec3 F_Schlick(vec3 f0, float u){ return f0 + (1.0-f0)*pow(max(1.0-u, 0.0), 5.0); }

vec3 envSample(vec3 r, float rough){
  vec3 e = textureLod(uEnvMap, r, rough*6.0).rgb;
  return e;
}

vec3 localLights(vec3 wp, vec3 n, vec3 albedo){
  vec3 lp = (uSliceInv*vec4(wp,1.0)).xyz;
  vec3 acc = vec3(0.0);
  vec2 uv = lp.xz/2048.0 + 0.5;
  vec4 lm = texture(uLightMap, uv);
  if(lm.r+lm.g+lm.b > 0.002){
    float gh = texture(uHeightMap, uv).r;
    float h = max(lp.y - gh, 0.0);
    // lamps light what stands above the ground, not the cut face below it
    float att = exp(-h/11.0) * smoothstep(-9.0, -1.0, lp.y - gh);
    float fl = 1.0;
    if(lm.a > 0.01){
      fl = 1.0 - lm.a*0.45*(0.5 + 0.5*sin(uTime*11.0 + lp.x*0.31 + lp.z*0.17)*sin(uTime*17.3 + lp.z*0.23));
    }
    acc += lm.rgb*lm.rgb*7.0*att*fl*(0.55+0.45*max(n.y,0.0));
  }
  for(int i=0;i<8;i++){
    vec4 p = uPointPos[i];
    if(p.w <= 0.0) continue;
    vec3 d = p.xyz - wp;
    float r2 = dot(d,d);
    if(r2 > p.w*p.w) continue;
    float r = sqrt(r2);
    float win = 1.0 - pow(r/p.w, 4.0); win *= win;
    float ndl = max(dot(n, d/(r+1e-4)), 0.0)*0.8+0.2;
    acc += uPointCol[i]*win*ndl/(1.0 + r2*0.045);
  }
  return acc*albedo;
}

vec3 shadeSurface(Surf s, vec3 wp){
  vec3 V = normalize(cameraPosition - wp);
  vec3 L = uSunDir;
  vec3 N = s.n;
  float NoL = dot(N, L);
  float NoLc = max(NoL, 0.0);
  float NoV = max(dot(N, V), 1e-3);
  vec3 H = normalize(V+L);
  float NoH = max(dot(N,H), 0.0);
  float VoH = max(dot(V,H), 0.0);
  float sh = 0.0;
  if(NoL > -0.35 || s.trans > 0.0) sh = sunShadow(wp, s.ng) * helixShadow(wp);
  vec3 sun = uSunColor * sh;
  float a = max(s.rough*s.rough, 0.02);
  vec3 f0 = mix(vec3(0.04*s.spec), s.albedo, s.metal);
  vec3 F = F_Schlick(f0, VoH);
  vec3 spec = D_GGX(NoH, a)*V_Smith(NoV, NoLc, a)*F;
  vec3 diff = s.albedo*(1.0-s.metal)/3.14159265;
  vec3 col = (diff + min(spec, vec3(24.0)))*sun*NoLc*3.14159265;
  // translucency: light through thin matter, strongest when looking toward the sun
  if(s.trans > 0.0){
    float back = pow(max(dot(-V, L), 0.0), 3.0)*0.9 + 0.25;
    col += s.albedo*vec3(1.15,1.05,0.55)*uSunColor*sh*s.trans*back*max(-NoL*0.7+0.5, 0.0)*0.85;
  }
  vec3 amb = ambientLight(N)*s.ao;
  col += s.albedo*(1.0-s.metal)*amb;
  // environment reflection
  vec3 R = reflect(-V, N);
  vec3 Fa = f0 + (max(vec3(1.0-s.rough), f0) - f0)*pow(max(1.0-NoV, 0.0), 5.0);
  float gloss = 1.0 - s.rough;
  if(s.metal > 0.05 || gloss > 0.45){
    vec3 env = envSample(R, s.rough);
    col += env*Fa*mix(0.35, 1.0, gloss)*mix(1.0, s.ao, 0.7);
  } else {
    col += ambientLight(R)*Fa*0.25*s.ao;
  }
  col += localLights(wp, N, s.albedo)*s.ao;
  // the cut faces and everything buried in them are filled by the golden cloud sea
  float under = smoothstep(-2.0, -7.0, (uSliceInv*vec4(wp,1.0)).y);
  if(under > 0.0) col += s.albedo*(1.0-s.metal)*(vec3(0.95,0.58,0.30)*0.52 + vec3(0.18,0.25,0.44)*0.30)*s.ao*under;
  col += s.emit;
  return col;
}
`;

export const GLSL_FOG = /* glsl */ `
// Aerial perspective with exponential height falloff plus the slice-local haze cylinder.
vec3 applyAtmosphere(vec3 col, vec3 wp){
  vec3 d = wp - cameraPosition;
  float dist = length(d);
  vec3 dir = d/max(dist, 1e-4);
  const float H = 2600.0;
  const float base = -900.0;
  float y0 = cameraPosition.y, y1 = wp.y;
  float h0 = exp(-max(y0-base, 0.0)/H), h1 = exp(-max(y1-base, 0.0)/H);
  float avg = abs(y1-y0) > 1.0 ? abs(h0-h1)*H/abs(y1-y0) : h0;
  float od = dist*avg*0.000048;
  float T = exp(-od);
  vec3 fdir = normalize(vec3(dir.x, max(dir.y, 0.015)*0.6+0.012, dir.z));
  vec3 ins = skyBase(fdir)*0.88 + vec3(0.02,0.035,0.07);
  ins = mix(ins, vec3(0.30,0.37,0.55), 0.22);
  col = col*T + ins*(1.0-T);
  // local haze: integrate through a short vertical cylinder above this slice
  if(uHaze.a > 0.0){
    vec3 lo = (uSliceInv*vec4(cameraPosition,1.0)).xyz;
    vec3 lp = (uSliceInv*vec4(wp,1.0)).xyz;
    vec3 ld = lp - lo;
    float A = dot(ld.xz, ld.xz), B = 2.0*dot(lo.xz, ld.xz), Cc = dot(lo.xz, lo.xz) - 1080.0*1080.0;
    float disc = B*B - 4.0*A*Cc;
    if(disc > 0.0 && A > 1e-3){
      float sq = sqrt(disc);
      float ta = clamp((-B - sq)/(2.0*A), 0.0, 1.0), tb = clamp((-B + sq)/(2.0*A), 0.0, 1.0);
      if(abs(ld.y) > 1e-3){
        float t0 = (-40.0 - lo.y)/ld.y, t1 = (260.0 - lo.y)/ld.y;
        ta = max(ta, min(t0,t1)); tb = min(tb, max(t0,t1));
      } else if(lo.y > 260.0 || lo.y < -40.0) tb = ta;
      if(tb > ta){
        float len = (tb-ta)*length(ld);
        // exact average of an exponential height profile along the segment
        float ya = max(lo.y + ld.y*ta, 0.0), yb = max(lo.y + ld.y*tb, 0.0);
        float prof = abs(yb - ya) > 0.5 ? (exp(-ya/90.0) - exp(-yb/90.0))*90.0/(yb - ya) : exp(-ya/90.0);
        float dens = uHaze.a*prof;
        float f = 1.0 - exp(-len*dens);
        float sa = pow(max(dot(dir, uSunDir), 0.0), 4.0);
        vec3 hc = uHaze.rgb*(1.0 + sa*1.2);
        col = mix(col, hc, f*0.92);
      }
    }
  }
  return col;
}
`;

export const GLSL_FRAG_HEADER = GLSL_LIGHT_UNIFORMS + GLSL_NOISE + GLSL_SKY + GLSL_SHADOW + GLSL_LIGHTING + GLSL_FOG;

// Standard dithered fade for LOD cross-fades (vFade 0..1, vFadeSign picks the complementary pattern)
export const GLSL_DITHER = /* glsl */ `
void ditherFade(float fade){
  if(fade < 0.999){
    float n = ign(gl_FragCoord.xy + 17.0);
    if(fade >= 0.0){ if(n > fade) discard; }
    else { if(n <= 1.0 + fade) discard; }
  }
}
`;
