import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Core helpers. Everything here is deterministic: no Math.random, no clocks.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2;
const DUR = 30;
const FPS = 60;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const clamp01 = x => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const fract = x => x - Math.floor(x);
const mod = (a, n) => ((a % n) + n) % n;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }

// Gradient noise on the CPU (for procedural data built at load time).
const PERM = new Uint8Array(512);
{
  const r = mulberry32(1337);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const GRAD2 = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
function noise2(x, y) {
  const X = Math.floor(x), Y = Math.floor(y);
  const xf = x - X, yf = y - Y;
  const xi = X & 255, yi = Y & 255;
  const g = (ix, iy, dx, dy) => { const v = GRAD2[PERM[PERM[ix] + iy] & 7]; return v[0] * dx + v[1] * dy; };
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = g(xi, yi, xf, yf), b = g(xi + 1, yi, xf - 1, yf);
  const c = g(xi, yi + 1, xf, yf - 1), d = g(xi + 1, yi + 1, xf - 1, yf - 1);
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
}
function fbm2(x, y, oct = 5, lac = 2.03, gain = 0.5) {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); n += a; x = x * lac + 17.1; y = y * lac - 9.3; a *= gain; }
  return s / n;
}

// ---------------------------------------------------------------------------
// GLSL shared chunks
// ---------------------------------------------------------------------------
const GLSL_HASH = /* glsl */`
float hash11(float p){ p=fract(p*0.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2  hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3  hash33(vec3 p3){ p3=fract(p3*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
`;

// Simplex noise (Ashima / IQ style, MIT).
const GLSL_NOISE = GLSL_HASH + /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<3;i++){ s+=a*snoise(p); p=p*2.03+vec3(11.5,-3.1,7.7); a*=0.5;} return s; }
float fbm5(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*snoise(p); p=p*2.03+vec3(11.5,-3.1,7.7); a*=0.5;} return s; }
float fbm7(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<7;i++){ s+=a*snoise(p); p=p*2.03+vec3(11.5,-3.1,7.7); a*=0.5;} return s; }
float ridged(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ float n=1.0-abs(snoise(p)); s+=a*n*n; p=p*2.07+vec3(3.1,9.2,-4.4); a*=0.5;} return s; }
vec3 voronoi3(vec3 p){ vec3 b=floor(p), f=fract(p); float d1=8.0,d2=8.0, id=0.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k)); vec3 r=g+hash33(b+g)-f; float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;id=hash13(b+g+7.3);} else if(d<d2){d2=d;} }
  return vec3(sqrt(d1),sqrt(d2),id); }
`;

// Dusk sky model shared by the coast, city, water reflections and fog.
const GLSL_SKY = /* glsl */`
uniform vec3 uSunDir;
vec3 duskSky(vec3 d){
  float e = d.y;
  vec2 hd = normalize(d.xz + vec2(1e-5));
  vec2 hs = normalize(uSunDir.xz);
  float toward = clamp(dot(hd,hs)*0.5+0.5,0.0,1.0);
  float tw = pow(toward,3.0);
  vec3 zen = vec3(0.016,0.040,0.125);
  vec3 mid = mix(vec3(0.085,0.095,0.235), vec3(0.17,0.12,0.28), toward);
  vec3 low = mix(vec3(0.17,0.145,0.29), vec3(0.78,0.28,0.22), tw);
  vec3 hor = mix(vec3(0.26,0.19,0.30), vec3(1.9,0.72,0.20), tw);
  float ee = max(e,0.0);
  vec3 c = mix(hor, low, smoothstep(0.0,0.07,ee));
  c = mix(c, mid, smoothstep(0.04,0.20,ee));
  c = mix(c, zen, smoothstep(0.14,0.62,ee));
  float mu = max(dot(d,uSunDir),0.0);
  c += vec3(2.6,1.05,0.30)*pow(mu,220.0) + vec3(0.55,0.2,0.07)*pow(mu,18.0)*(1.0-smoothstep(0.0,0.45,ee));
  // belt of Venus opposite the sun
  c += vec3(0.10,0.035,0.055)*(1.0-toward)*exp(-pow((ee-0.07)/0.05,2.0));
  c *= mix(1.0, 0.55, smoothstep(0.0,-0.12,e));
  return c;
}
vec3 aerialFog(vec3 col, vec3 viewDir, float distKm, float camAltKm, float ptAltKm){
  // exponential height fog integrated along the segment
  float H = 0.9;
  float a = camAltKm/H, b = ptAltKm/H;
  float dh = b - a;
  float dens = abs(dh) < 0.001 ? exp(-a) : (exp(-a)-exp(-b))/dh;
  float f = 1.0 - exp(-distKm*0.062*max(dens,0.0));
  vec3 hd = normalize(vec3(viewDir.x, max(viewDir.y,0.0)*0.5+0.012, viewDir.z));
  return mix(col, duskSky(hd)*0.86, clamp(f,0.0,1.0));
}
`;

// Outline of the town in city metres (positive inside): a rounded, torn shape.
// Needs snoise. Shared by the town's ground and the land around it.
const GLSL_TOWN = /* glsl */`
float townEdge(vec2 m){
  const float r=470.0;
  vec2 d=abs(m-vec2(20.0,-380.0))-vec2(640.0,640.0)+r;
  float inside=-(length(max(d,0.0))+min(max(d.x,d.y),0.0)-r);
  return inside-45.0-150.0*snoise(vec3(m*0.0052,2.0))-55.0*snoise(vec3(m*0.019,6.0));
}
`;
