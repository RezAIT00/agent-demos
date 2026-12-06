// ---------------------------------------------------------------------------
// One material system for the whole microscopic world: PBR sun + shadows,
// analytic box environment, street lamps that pulse per ring, tower flare
// lights, aerial perspective, interior-mapped facades.
// ---------------------------------------------------------------------------
const NFL = 24;
const G = {
  uTime: { value: 0 },
  uTune: { value: 0 },           // musical time (differs from uTime in explore mode)
  uSunDir: { value: SUN },
  uSunColor: { value: new THREE.Vector3(5.6, 3.35, 1.75) },
  uAlb: { value: null }, uNrm: { value: null }, uSign: { value: null },
  uShadow0: { value: null }, uShadow1: { value: null }, uShadow2: { value: null },
  uShadowMat0: { value: new THREE.Matrix4() }, uShadowMat1: { value: new THREE.Matrix4() }, uShadowMat2: { value: new THREE.Matrix4() },
  uShadowTexel: { value: new THREE.Vector3(0.1, 0.4, 1.2) },
  uRingPulse: { value: new Float32Array(N_TEETH) },
  uToothDefl: { value: new Float32Array(N_TEETH) },
  uTowerTex: { value: null },
  uFlPos: { value: Array.from({ length: NFL }, () => new THREE.Vector4()) },
  uFlCol: { value: Array.from({ length: NFL }, () => new THREE.Vector3()) },
  uFogAmt: { value: 1 },
  uRattle: { value: new THREE.Vector4(0, 0, 0, 0) },
  uLampPos: { value: new THREE.Vector3(1900, 1100, -1100) },
  uSunVis: { value: 1 },
  uGlitter: { value: 0 },          // rises as the camera leaves the box: the city as jewellery
};

const GLSL_COMMON = /* glsl */`
#define PI 3.14159265
uniform float uTime;
uniform vec3 uSunDir, uSunColor;
float h11(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float noise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float n=i.x+i.y*57.+i.z*113.;
  return mix(mix(mix(h11(n),h11(n+1.),f.x), mix(h11(n+57.),h11(n+58.),f.x), f.y),
             mix(mix(h11(n+113.),h11(n+114.),f.x), mix(h11(n+170.),h11(n+171.),f.x), f.y), f.z); }
`;

const GLSL_LIGHT = /* glsl */`
uniform sampler2DShadow uShadow0, uShadow1, uShadow2;
uniform mat4 uShadowMat0, uShadowMat1, uShadowMat2;
uniform vec3 uShadowTexel;
uniform float uRingPulse[${N_TEETH}];
uniform vec4 uFlPos[${NFL}];
uniform vec3 uFlCol[${NFL}];
uniform float uFogAmt;
uniform vec3 uLampPos;
uniform float uSunVis;
uniform float uGlitter;

const vec2 POISSON[8] = vec2[8](vec2(-.613,.617), vec2(.170,-.040), vec2(-.299,-.575), vec2(.645,.493),
  vec2(-.883,-.128), vec2(.442,-.767), vec2(.919,-.113), vec2(.046,.885));
float pcf(sampler2DShadow m, vec3 c, float rad){
  float a = h21(gl_FragCoord.xy)*6.2831; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 tx = rad/vec2(textureSize(m,0));
  float s=0.;
  for(int i=0;i<8;i++) s+=textureGrad(m, vec3(c.xy + R*POISSON[i]*tx, c.z), vec2(0.), vec2(0.));
  return s*.125;
}
bool inMap(vec3 c){ return c.x>.01&&c.x<.99&&c.y>.01&&c.y<.99&&c.z<1.&&c.z>0.; }
float sunShadow(vec3 p, vec3 n){
  vec3 c = (uShadowMat0*vec4(p + n*uShadowTexel.x*1.6,1.)).xyz;
  if(inMap(c)) return pcf(uShadow0, c, 2.2);
  c = (uShadowMat1*vec4(p + n*uShadowTexel.y*1.6,1.)).xyz;
  if(inMap(c)) return pcf(uShadow1, c, 1.7);
  c = (uShadowMat2*vec4(p + n*uShadowTexel.z*1.6,1.)).xyz;
  if(inMap(c)) return pcf(uShadow2, c, 1.3);
  return 1.;
}
// 1 where the comb and its bedplate overhang the city
float underComb(vec3 p){
  if(abs(p.x)>506. || p.z<=0.) return 0.;
  float yc = ${R_TIP.toFixed(1)} + p.z*${TB.toFixed(5)};
  return smoothstep(2.,55.,p.z) * smoothstep(yc+3., yc-8., p.y) * smoothstep(560.,380.,p.z);
}
float nightness(vec3 p){
  float r = length(p.yz);
  float k = dot(vec3(0., p.yz/max(r,1.)), uSunDir);
  float n = smoothstep(.20, -.13, k) * smoothstep(520., 330., r);
  return max(n, underComb(p)*.72);
}
vec3 ambientIrr(vec3 n, float night){
  float up = n.y*.5+.5;
  vec3 day = mix(vec3(.26,.14,.075), vec3(.36,.40,.58), up);
  day += vec3(.42,.20,.09)*max(dot(n, vec3(.62,.30,.72)),0.)*.55;
  day += vec3(.20,.19,.30)*max(dot(n, vec3(-.62,.25,-.74)),0.)*.55;
  vec3 nite = mix(vec3(.028,.022,.032), vec3(.078,.115,.235), up);
  nite += vec3(.020,.035,.090)*max(dot(n, vec3(-.62,.25,-.74)),0.);
  return mix(day, nite, night);
}
vec3 envColor(vec3 R, float rough, float night){
  float y = R.y;
  vec3 c = mix(vec3(.050,.026,.012), vec3(.23,.135,.075), smoothstep(-.75,.05,y));
  c = mix(c, vec3(.24,.27,.40), smoothstep(.10,.85,y));
  // strata of the wooden walls
  c *= 1. + (noise3(vec3(R.y*26., R.x*2., R.z*2.))-.5)*.6*(1.-smoothstep(.1,.5,abs(y)))*(1.-rough);
  // the bedroom window: the bright thing every polished surface can see
  const vec3 wc = vec3(-.800,.395,-.452);
  float d = dot(R,wc);
  if(d>.25){
    vec3 wx = normalize(vec3(-wc.z,0.,wc.x)); vec3 wy = cross(wx,wc);
    vec2 q = vec2(dot(R,wx), dot(R,wy))/d;
    float soft = .015 + rough*rough*1.1;
    float m = smoothstep(.46+soft,.46-soft,abs(q.x)) * smoothstep(.36+soft,.36-soft,abs(q.y));
    float bars = smoothstep(.008,.022+soft,abs(q.x)) * smoothstep(.008,.022+soft,abs(abs(q.y)-.12));
    m *= mix(mix(.3,1.,bars), 1., smoothstep(.15,.45,rough));
    vec3 sky = mix(vec3(2.5,1.15,.50), vec3(.50,.72,1.35), smoothstep(-.28,.24,q.y*(abs(wy.y)>0.?sign(wy.y):1.)));
    c += sky*m;
  }
  float s = max(dot(R,uSunDir),0.);
  float pw = mix(1400., 6., sqrt(rough));
  c += uSunColor * pow(s,pw) * min((pw+2.)/260., 3.5) * uSunVis;
  float l = max(dot(R, vec3(.620,.383,.685)),0.);
  c += vec3(2.1,1.05,.42) * pow(l, mix(220., 4., rough));
  return c*mix(1., .20, night) + vec3(.010,.018,.045)*night;
}
vec3 envBRDF(vec3 F0, float rough, float NoV){
  vec4 r = rough*vec4(-1.,-.0275,-.572,.022) + vec4(1.,.0425,1.04,-.04);
  float a = min(r.x*r.x, exp2(-9.28*NoV))*r.x + r.y;
  vec2 AB = vec2(-1.04,1.04)*a + r.zw;
  return F0*AB.x + AB.y;
}
vec3 ggx(vec3 N, vec3 V, vec3 L, float rough, vec3 F0){
  vec3 H=normalize(V+L); float a=max(rough*rough,.012), a2=a*a;
  float NoH=max(dot(N,H),0.), NoV=max(dot(N,V),1e-3), NoL=max(dot(N,L),0.), VoH=max(dot(V,H),0.);
  float d=NoH*NoH*(a2-1.)+1.; float D=a2/(PI*d*d);
  float k=(rough+1.)*(rough+1.)*.125; float Gv=NoV/(NoV*(1.-k)+k), Gl=NoL/(NoL*(1.-k)+k);
  vec3 F=F0+(1.-F0)*pow(1.-VoH,5.);
  return min(D*Gv*Gl*F/(4.*NoV*NoL+1e-4), vec3(30.));
}
// pools of light under the lamps of the fifty ring streets (cylinder-local)
vec3 streetLamps(vec3 pl, vec3 nl, float night){
  float r = length(pl.yz); float h = r - ${R_CYL}.;
  if(night < .02 || h > 14. || h < -3. || abs(pl.x) > 500.) return vec3(0.);
  float phi = atan(-pl.z, pl.y); float arc = phi*${R_CYL}.;
  vec3 er = vec3(0., pl.y/r, pl.z/r);
  vec3 et = vec3(0., -sin(phi), -cos(phi));
  vec3 nf = vec3(nl.x, dot(nl,er), dot(nl,et));
  float fi = clamp(floor((pl.x+500.)/20.), 0., 49.);
  float xi = -490. + 20.*fi;
  float off = fract(fi*0.618034);          // same formula as lampOff() in JS
  float sp = ${(CIRC / 72).toFixed(6)};
  float j = floor(arc/sp - off);
  float acc = 0.;
  for(int k=0;k<2;k++){
    float jj = j + float(k);
    float side = mod(jj + fi, 2.) < 1. ? 2.35 : -2.35;
    vec3 d = vec3(xi + side - pl.x, 3.7 - h, (jj+off)*sp - arc);
    float d2 = dot(d,d);
    acc += clamp(dot(nf, d*inversesqrt(d2+1e-4))*.75+.25, 0., 1.) / (1. + d2*.16) * smoothstep(15., 5., sqrt(d2));
  }
  float pulse = uRingPulse[int(fi)];
  // the whole ring floor glows faintly as its note sounds: the living piano roll
  float ringGlow = pulse * smoothstep(7.5, 2.0, abs(pl.x - xi)) * smoothstep(9., 0., h) * .17;
  return vec3(1.0,.54,.20) * (acc*(3.3 + 11.0*pulse) + ringGlow*1.3) * night;
}
vec3 flareLights(vec3 p, vec3 n){
  vec3 acc=vec3(0.);
  for(int i=0;i<${NFL};i++){
    float rr=uFlPos[i].w; if(rr<=0.) break;
    vec3 d=uFlPos[i].xyz-p; float d2=dot(d,d); if(d2>rr*rr) continue;
    float dist=sqrt(d2); float f=1.-dist/rr;
    acc += uFlCol[i] * (f*f/(1.+d2*.012)) * clamp(dot(n,d/max(dist,.01))*.8+.2,0.,1.);
  }
  return acc;
}
vec3 duskSky(vec3 dir){
  float y = dir.y;
  vec3 c = mix(vec3(.205,.125,.115), vec3(.098,.100,.180), smoothstep(-.05,.32,y));
  c = mix(c, vec3(.036,.054,.135), smoothstep(.25,.85,y));
  // the bedroom window far off is the setting sun, the bedside lamp a second one
  float w = max(dot(dir, vec3(-.800,.395,-.452)), 0.);
  c += vec3(.75,.36,.16)*pow(w, 6.)*.50;
  float l = max(dot(dir, normalize(uLampPos - cameraPosition)), 0.);
  c += vec3(.80,.40,.15)*(pow(l, 40.)*.50 + pow(l, 5.)*.10);
  float n = noise3(dir*5.5)*.65 + noise3(dir*17.)*.35;
  return c*(.84 + .32*n);
}
// warm dusty air
vec3 aerial(vec3 c, vec3 p, float night){
  vec3 v = p - cameraPosition; float d = length(v); vec3 dir = v/max(d,.001);
  float f = (1. - exp(-max(d-60.,0.)/2300.)) * uFogAmt;
  float s = pow(max(dot(dir,uSunDir),0.), 3.);
  vec3 fc = mix(vec3(.23,.155,.135), vec3(.95,.52,.24), s);
  fc = mix(fc, vec3(.030,.043,.100), night*.9);
  return mix(c, fc, f);
}
`;

// ---------------------------------------------------------------------------
function walkPalettes() {
  const pal = (name, list) => {
    const c = list.map(h => { const k = new THREE.Color(h); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; });
    return `const vec3 ${name}[${c.length}] = vec3[${c.length}](${c.join(',')});`;
  };
  return [
    pal('COATS', ['#8e2f28', '#2f4d6e', '#3f5a3a', '#a0702c', '#5b3a62', '#c9b48a', '#7a4630', '#27384a', '#a8503a', '#4d6a68', '#d3c3a0', '#33303a']),
    pal('LEGSC', ['#2b2a30', '#3d3128', '#26364a', '#4a4036', '#5a2f28']),
    pal('ACCENTSC', ['#c63a2e', '#e0a22f', '#2c7a74', '#e8dcc0', '#35508f', '#7b2f4f']),
    pal('HAIRC', ['#1c120c', '#3b2415', '#6b4423', '#a97a42', '#555050', '#c9c2b4']),
  ].join('\n');
}

const UBER_VS = /* glsl */`
in vec3 aColor;
in vec4 aMat;
in vec4 aFace;
out vec3 vW, vL, vN, vLN;
out vec2 vUv;
out vec3 vColor;
flat out vec4 vMat;
out vec4 vFace;
uniform float uTime;
uniform sampler2D uTowerTex;
#ifdef TOOTH
uniform float uToothDefl[${N_TEETH}];
#endif
#ifdef BIRD
in vec4 aBird;
#endif
#ifdef WALK
in vec4 aInstA, aInstB, aInstC;
uniform float uTune;
${walkPalettes()}
void rotX(inout vec3 p, float piv, float a){ float c=cos(a), s=sin(a); vec2 d=vec2(p.y-piv, p.z); p.y = piv + d.x*c + d.y*s; p.z = -d.x*s + d.y*c; }
void rotZ(inout vec3 p, vec2 piv, float a){ float c=cos(a), s=sin(a); vec2 d=p.xy-piv; p.xy = piv + vec2(d.x*c - d.y*s, d.x*s + d.y*c); }
#endif
void main(){
  vec3 p = position; vec3 n = normal;
  vMat = aMat; vFace = aFace; vUv = uv; vColor = aColor;
#ifdef BIRD
  {
    float fl = sin(uTime*aBird.y*6.2831 + aBird.x);
    p.y += aFace.x*fl*.62;
    p.x *= 1. - aFace.x*abs(fl)*.12;
    vColor = vec3(aBird.z, aBird.w, aBird.w*.98);
  }
#endif
#ifdef WALK
  {
    int bone = int(aFace.x+.5), slot = int(aFace.y+.5);
    if(slot==1) vColor = COATS[int(aInstC.x+.5)];
    else if(slot==2) vColor = LEGSC[int(aInstC.y+.5)];
    else if(slot==3) vColor = ACCENTSC[int(aInstC.z+.5)];
    else if(slot==4) vColor = HAIRC[int(aInstC.z+.5)];
    float seed = aInstB.z; int kind = int(aInstB.w+.5);
    float yaw = aInstA.w;
    float x = aInstA.x, phi = aInstA.y + aInstB.y*uTime;
    if(aInstB.x != 0.){
      float m = mod(abs(aInstB.x)*uTime, 88.);
      x += sign(aInstB.x) * (m>44. ? 88.-m : m);
      if(m>44.) yaw += 3.14159265;
    }
    float speed = abs(aInstB.x) + abs(aInstB.y)*200.;
    float bob = 0.;
    float arm = bone==3 ? -1. : 1.;
    if(kind==1){
      float cyc = uTime*speed*3.6 + seed*40.;
      float sw = sin(cyc);
      if(bone==1){ rotX(p,.88, sw*.52); rotX(n,0., sw*.52); }
      if(bone==2){ rotX(p,.88,-sw*.52); rotX(n,0.,-sw*.52); }
      if(bone==3){ rotX(p,1.40,-sw*.42); rotX(n,0.,-sw*.42); }
      if(bone==4){ rotX(p,1.40, sw*.42); rotX(n,0., sw*.42); }
      bob = abs(cos(cyc))*.035;
    } else if(kind==4){
      // bracing: both hands out to the rail, weight forward, knees giving
      if(bone==3||bone==4){ rotX(p,1.40,1.02); rotX(n,0.,1.02); }
      float shake = sin(uTime*31.+seed*20.)*.012 * step(uTune,.4);
      float lean = -.17 - .02*sin(uTime*2.3+seed*9.) - shake;
      if(bone==0||bone>=3){ rotX(p,.86,lean); rotX(n,0.,lean); }
      if(bone==1) rotX(p,.88,.16);
      if(bone==2) rotX(p,.88,-.20);
      // after the note, they straighten and look up
      float after = smoothstep(.55,1.5,uTune);
      if(bone==5){ rotX(p,1.55, after*.35); }
    } else {
      float phase = uTime*(1.2+fract(seed*3.7)) + seed*31.;
      if(kind==3 && sin(phase*.35)>-.4){
        float both = step(.55, fract(seed*11.3));
        if(bone==4){ rotZ(p, vec2(.25,1.40), 2.55+.35*sin(phase*5.)); rotZ(n, vec2(0.), 2.55+.35*sin(phase*5.)); }
        if(bone==3 && both>0.){ rotZ(p, vec2(-.25,1.40), -2.55-.3*sin(phase*5.+1.)); rotZ(n, vec2(0.), -2.55-.3*sin(phase*5.+1.)); }
        bob = both*max(0.,sin(phase*5.))*.05;
      }
      if(bone==5){ float a = sin(phase*.4)*.5; float c=cos(a), s=sin(a); p.xz = vec2(c*p.x+s*p.z, -s*p.x+c*p.z); }
    }
    float sc = .935 + .045*fract(seed*5.3);
    p *= sc; p.y += bob;
    float cy = cos(yaw), sy = sin(yaw);
    p.xz = vec2(cy*p.x + sy*p.z, -sy*p.x + cy*p.z);
    n.xz = vec2(cy*n.x + sy*n.z, -sy*n.x + cy*n.z);
    float cf = cos(phi), sf = sin(phi);
    vec3 er = vec3(0., cf, -sf), ez = vec3(0., sf, cf);
    p = vec3(x + p.x, 0., 0.) + er*(${R_CYL}. + aInstA.z + p.y) + ez*p.z;
    n = normalize(vec3(n.x,0.,0.) + er*n.y + ez*n.z);
  }
#endif
#ifdef TOOTH
  {
    float w = uToothDefl[int(aFace.z + .5)];
    float xi = clamp(1. - aFace.x/aFace.y, 0., 1.);
    float shp = (3.*xi*xi - xi*xi*xi)*.5;
    vec3 dirS = vec3(0., ${SB.toFixed(6)}, ${CB.toFixed(6)});
    vec3 up = vec3(0., ${CB.toFixed(6)}, ${(-SB).toFixed(6)});
    p += up*(w*shp);
    float slope = -w*(6.*xi - 3.*xi*xi)*.5/aFace.y;
    n = normalize(n - dirS*slope*dot(n,up));
  }
#endif
  vec3 lp = p;
#ifdef USE_INSTANCING
  p = (instanceMatrix*vec4(p,1.)).xyz;
  n = normalize(mat3(instanceMatrix)*n);
  lp = p;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor *= instanceColor;
#endif
#ifdef TOWER
  {
    float flex = texelFetch(uTowerTex, ivec2(int(aMat.y+.5), 0), 0).g;
    float r = length(p.yz); float h = clamp((r - ${R_CYL + 47}.)/8., 0., 1.);   // only the spire bends
    float phi = atan(-p.z, p.y);
    p += vec3(0., -sin(phi), -cos(phi)) * (flex*h*h*1.1);
  }
#endif
#ifdef SWAY
  {
    float amp = aFace.x;
    if(amp > 0.){
      float s = sin(uTime*1.9 + aFace.y*6.28 + p.x*.31) + .5*sin(uTime*3.7 + aFace.y*11. + p.z*.23);
      p += n*(s*amp*.5) + vec3(s*amp*.35, 0., 0.);
    }
  }
#endif
  vL = lp; vLN = n;
  vec4 w = modelMatrix*vec4(p,1.);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix)*n);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const UBER_FS = /* glsl */`
precision highp sampler2DArray;
in vec3 vW, vL, vN, vLN;
in vec2 vUv;
in vec3 vColor;
flat in vec4 vMat;
in vec4 vFace;
uniform sampler2DArray uAlb, uNrm;
uniform sampler2D uSign, uTowerTex;
uniform vec4 uRattle;
${GLSL_COMMON}
${GLSL_LIGHT}

struct Surf { vec3 alb; float rough; float metal; vec3 n; vec3 emi; float ao; float alpha; float f0; vec3 spt; float cool; };

mat3 tbnFrame(vec3 N, vec3 p, vec2 uv){
  vec3 dp1=dFdx(p), dp2=dFdy(p); vec2 du1=dFdx(uv), du2=dFdy(uv);
  vec3 dp2p=cross(dp2,N), dp1p=cross(N,dp1);
  vec3 T=dp2p*du1.x+dp1p*du2.x, B=dp2p*du1.y+dp1p*du2.y;
  float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
  return mat3(T*im, B*im, N);
}
// textured material: returns linear albedo, fills normal / rough / cavity
vec3 matTex(float layer, vec2 uv, mat3 tbn, float bump, inout Surf s){
  vec4 a = texture(uAlb, vec3(uv, layer));
  vec4 m = texture(uNrm, vec3(uv, layer));
  vec2 nxy = (m.xy*2.-1.)*bump;
  vec3 tn = vec3(nxy, sqrt(max(1.-dot(nxy,nxy), .08)));
  s.n = normalize(tbn*tn);
  s.rough = m.z; s.ao *= m.w;
  return pow(a.rgb, vec3(2.2));
}

// ------------------------------------------------------------- facades
void facade(inout Surf s, int style, mat3 tbn, vec3 V, float night){
  vec2 uv = vUv;
  float fwid=vFace.x, fh=vFace.y, fl=vFace.z, bw=vFace.w, seed=vMat.z;
  vec3 wall; float aaw = max(fwidth(uv.x), fwidth(uv.y));
  if(style==0) wall = matTex(1., uv/4. + seed*3.1, tbn, 1., s);
  else if(style==1) wall = matTex(3., uv/6. + seed*5.7, tbn, .8, s);
  else if(style==2) wall = mix(vec3(.37,.31,.255), matTex(6., uv.yx/4. + seed*2.3, tbn, .6, s), .38);
  else wall = matTex(2., uv/3. + seed*4.3, tbn, 1., s);
  wall *= vColor;
  float wallRough = s.rough; vec3 wallN = s.n;
  // weathering
  wall *= .80 + .30*noise3(vec3(uv*.35, seed*40.));
  wall *= mix(.62, 1., smoothstep(0., 3.2, uv.y));
  vec3 trim = style==2 ? vec3(.50,.30,.15) : (style==3 ? vec3(.52,.44,.32) : vec3(.60,.52,.38));

  float nb = max(1., floor((fwid-.5)/bw));
  float margin = (fwid - nb*bw)*.5;
  float bx = (uv.x-margin)/bw; float bi = floor(bx);
  float fx = (fract(bx)-.5)*bw;
  float fi = floor(uv.y/fl); float fy = uv.y - fi*fl;
  float h2 = h21(vec2(bi*7.13 + seed*311., fi*3.71 + seed*117.));
  float h3 = h21(vec2(bi*2.9 + seed*71., fi*9.1 + seed*53.));
  float ww = min(1.20, bw*.56), wh = fl*.56, sill = fl*.24;
  if(style==2){ ww = bw-.20; wh = fl-.55; sill=.16; }
  bool ground = fi < .5; bool door=false;
  if(ground){
    if(h21(vec2(bi+seed*13.,4.))<.34){ door=true; ww=1.15; wh=2.25; sill=0.; }
    else { ww=min(bw*.76,2.5); wh=2.25; sill=.42; }
  }
  bool grid = bi>=0. && bi<nb && fi*fl+sill+wh < fh-.2;
  vec2 q = vec2(fx, fy - sill - wh*.5);
  vec2 hf = vec2(ww,wh)*.5;
  float aa = max(aaw, .004);
  // masonry trim
  float t = 0.;
  if(grid){
    if(!door && fy>sill-.16 && fy<sill && abs(fx)<hf.x+.14) t=1.;
    if(fy>sill+wh && fy<sill+wh+.22 && abs(fx)<hf.x+.12) t=max(t,.85);
    if(abs(q.x)<hf.x+.11 && abs(q.y)<hf.y+.02) t=max(t,.7);
  }
  if(fi>.5 && fy<.17) t=max(t,.9);
  if(fh-uv.y<.42) t = max(t, step(.12, fract(uv.x*2.6)) );
  if(style!=2 && (uv.x<.42 || fwid-uv.x<.42) && fract(uv.y*1.55)<.62) t=max(t,.8);
  float near = 1.-smoothstep(.12,.5,aaw);
  vec3 col = mix(wall, trim*(.8+.3*noise3(vec3(uv*3.,seed))), min(t*1.4, .97)*near);
  // dressed stone covers the coursing behind it: flat face, no mortar shadows
  float dressed = smoothstep(.45,.68,t)*near;
  wallN = normalize(mix(wallN, vN, dressed));
  s.ao = mix(s.ao, 1., dressed);
  // contact shadow under sills, lintels and cornices
  float shade = 1.;
  if(grid && fy<sill-.16 && fy>sill-.42 && abs(fx)<hf.x+.14) shade = .72 + .28*smoothstep(sill-.16, sill-.42, fy);
  if(fh-uv.y>.42 && fh-uv.y<.85) shade *= .65 + .35*smoothstep(.42,.85,fh-uv.y);
  if(fi>.5 && fy>fl-.35) shade *= .85;
  col *= shade;

  float sd = max(abs(q.x)-hf.x, abs(q.y)-hf.y);
  float inside = grid ? 1. - smoothstep(-aa*.7, aa*.7, sd) : 0.;
  float litProb = mix(.12,.70,night) + (ground?.18:0.) + uGlitter*.34;
  float lit = step(h2, litProb);
  vec3 warm = mix(vec3(1.0,.55,.22), vec3(1.0,.74,.44), h3);
  if(h3>.93) warm = vec3(.62,.78,1.0);
  float lum = .16 + (ground ? .17 : 0.) + 1.55*night + uGlitter*1.7;

  // distant facades average out instead of shimmering
  float far = smoothstep(.28, .85, aaw);

  vec3 emi = vec3(0.); float rough = wallRough; float f0 = .04; vec3 n = wallN;
  if(inside > .001 && far < .999){
    vec3 vt = V*tbn; vt.z = max(vt.z, .12);
    float rs = uRattle.w * smoothstep(90., 20., distance(vW, uRattle.xyz));
    vec2 jit = rs>0. ? vec2(sin(uTime*97.+h2*40.), cos(uTime*83.+h3*20.))*rs*.045 : vec2(0.);
    float recess = door ? .30 : (style==2 ? .055 : .22);
    vec2 pin = q - vt.xy/vt.z*recess + jit;
    vec3 wc; float wr=.5; vec3 we=vec3(0.); float wf=.04; vec3 wn=vN;
    if(abs(pin.x)>hf.x || abs(pin.y)>hf.y){
      wc = col*(pin.y<-hf.y ? .95 : .45); wr=.8;
    } else {
      vec3 frameCol = style==2 ? vec3(.16,.09,.045) : (h21(vec2(seed,7.))<.5 ? vec3(.62,.55,.40) : vec3(.10,.17,.15));
      float fr = .085;
      bool isFrame = hf.x-abs(pin.x)<fr || hf.y-abs(pin.y)<fr;
      if(!door){
        if(style==2) isFrame = isFrame || abs(fract((pin.x+hf.x)/1.15)-.5)>.47;
        else if(!ground) isFrame = isFrame || abs(pin.x)<.035 || abs(pin.y-hf.y*.34)<.035;
        else isFrame = isFrame || abs(fract((pin.x+hf.x)/.8)-.5)>.46 || abs(pin.y-hf.y*.55)<.05;
      }
      if(door && !(pin.y>hf.y*.45)){
        float plank = step(.06, abs(fract(pin.x*3.4)-.5));
        wc = mix(vec3(.10,.045,.02), vec3(.25,.12,.055), h3) * (.6+.4*plank);
        if(length(pin-vec2(hf.x-.2,-hf.y+1.05))<.07){ wc=vec3(.9,.6,.2); wr=.2; wf=.7; }
        wr = .45;
      } else if(isFrame){ wc = frameCol; wr=.5; }
      else {
        // interior mapping: a real little room behind the pane
        float D = ground ? 4.5 : 3.2;
        vec3 ro = vec3(pin.x, pin.y + sill + wh*.5, 0.);
        vec3 rd = -vt; rd.z = min(rd.z, -.05);
        float hx = max(bw*.5, hf.x+.05);
        float tx = (sign(rd.x)*hx - ro.x)/(abs(rd.x)<1e-4?1e-4:rd.x);
        float ty = ((rd.y>0.?fl:0.) - ro.y)/(abs(rd.y)<1e-4?1e-4:rd.y);
        float tz = D/(-rd.z);
        float th = min(min(tx,ty),tz);
        vec3 hp = ro + rd*th;
        vec3 paper = mix(mix(vec3(.55,.34,.20), vec3(.22,.34,.32), step(.6,h3)), vec3(.62,.50,.34), step(.85,h2*1.4));
        vec3 rc;
        if(th==tz){
          rc = paper*(.9+.1*step(.5,fract(hp.x*5.)));
          float fur = step(abs(hp.x-(h3-.5)*hx), .55) * step(hp.y, .9+h2*.9);
          rc = mix(rc, vec3(.09,.05,.03), fur);
          float pic = step(abs(hp.x+(h2-.5)*hx),.3)*step(abs(hp.y-1.9),.25);
          rc = mix(rc, vec3(.75,.6,.35), pic);
          if(ground){ float shelf = step(.5,fract(hp.y*1.9))*step(.25,fract(hp.x*3.1+floor(hp.y*1.9)*.37)); rc = mix(rc, vec3(.55,.30,.14)*(.5+h21(floor(hp.xy*vec2(3.1,1.9)))), shelf*.8); }
        } else if(th==ty){ rc = rd.y>0. ? vec3(.62,.56,.45) : vec3(.20,.10,.045)*(.8+.4*step(.5,fract(hp.x*3.))); }
        else {
          rc = paper*.62;
          if(ground){
            // goods on shelves down the side of the shop
            vec2 cell = vec2(hp.z*2.4 + floor(hp.y*1.7)*.41, hp.y*1.7);
            float item = step(.45, fract(cell.y))*step(.18, fract(cell.x))*step(hp.y, 2.4);
            rc = mix(rc, mix(vec3(.55,.20,.10), vec3(.20,.34,.30), h21(floor(cell)))*(.5 + 1.2*h21(floor(cell) + 7.)), item*.9);
            rc = mix(rc, vec3(.12,.07,.035), step(.90, fract(cell.y + .55))*step(hp.y, 2.5));
          } else rc *= 1. - .35*step(abs(hp.y - 1.4), .75)*step(abs(hp.z + 1.5), .5);
        }
        float lampd = length(vec3((hp.x-(h2-.5)*bw*.5), hp.y-fl*.72, hp.z+D*.55));
        float lamp = 1./(1.+lampd*lampd*.55);
        // by day an unlit room still catches the street's light near its window
        vec3 inner = lit>0. ? rc*warm*(.25+1.9*lamp)*lum
          : rc*(.030 + .26*(1.-night)/(1. + .55*max(-hp.z, 0.))) + vec3(.002,.003,.008);
        if(h3<.45 && !ground && style!=2){
          float cur = smoothstep(.55,.62,abs(pin.x)/hf.x + .06*sin(pin.x*38.));
          vec3 cc = mix(vec3(.55,.10,.08), vec3(.80,.68,.48), step(.25,h3));
          inner = mix(inner, cc*(lit>0.? warm*.55*lum : vec3(.035)+.08*(1.-night))*(.8+.2*sin(pin.x*38.)), cur);
        }
        we = inner; wc = vec3(.015); wr = .05; wf = .09;
        if(style==2){ wf = .17; we *= .86; wc = vec3(.012,.022,.028); }
        wn = normalize(vN + (vec3(h2,h3,fract(h2*7.))-.5)*.05 + vec3(jit.x, jit.y, 0.)*1.5);
      }
    }
    col = mix(col, wc, inside); rough = mix(rough, wr, inside); emi = we*inside; f0 = mix(f0, wf, inside);
    s.ao = mix(s.ao, 1., inside);
    n = inside>.5 ? wn : wallN;
  }
  if(far>0.){
    float frac = clamp(ww*wh/(bw*fl), 0., .7) * ((bi>=0.&&bi<nb)?1.:0.);
    vec3 avgCol = mix(wall, vec3(.04,.035,.035), frac);
    vec3 avgEmi = warm*(litProb*frac*lum*.42);
    col = mix(col, avgCol, far); emi = mix(emi, avgEmi, far); rough = mix(rough,.6,far); n = normalize(mix(n, vN, far));
  }
  s.alb = col; s.rough = rough; s.emi += emi; s.f0 = f0; s.n = n; s.metal = 0.;
  s.ao *= mix(.55,1., smoothstep(0.,7.,uv.y));
}

void main(){
  int id = int(vMat.x + .5);
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  Surf s = Surf(vColor, .7, 0., N, vec3(0.), 1., 1., .04, vec3(1.), 0.);
  mat3 tbn = tbnFrame(N, vW, vUv);
  float night = nightness(vW);
#ifdef ROOM
  night = 0.;
#endif
  float hgt = length(vL.yz) - ${R_CYL}.;

  if(id==0){
    s.rough = vMat.w>0.? vMat.w : .72;
#ifdef ROOM
    s.alb *= .93 + .14*noise3(vL*.011);
    if(vMat.y > .5){
      // striped wallpaper with a fine pin line between the broad bands
      float u = (vW.x + vW.z)/430.;
      float band = smoothstep(-.03, .03, abs(fract(u) - .5) - .25);
      float pin = 1. - smoothstep(.008, .022, abs(abs(fract(u) - .5) - .25));
      s.alb *= 1. + ((band - .5)*.17 + pin*.22)*(1. - smoothstep(.12, .40, fwidth(u)));
    }
#else
    s.alb *= .9 + .2*mix(noise3(vL*1.7), .5, smoothstep(.3,1.1, length(fwidth(vL))*1.7));
#endif
  }
  else if(id==1){ s.alb = matTex(1., vUv/4., tbn, 1., s)*vColor; }
  else if(id==2){ s.alb = matTex(2., vUv/3., tbn, 1., s)*vColor; }
  else if(id==3){ s.alb = matTex(3., vUv/6., tbn, .9, s)*vColor; }
  else if(id==4){ s.alb = matTex(4., vUv/3. + vMat.z, tbn, 1., s)*vColor; s.f0=.05; }
  else if(id==5){ s.alb = matTex(5., vUv/3. + vMat.z, tbn, 1., s)*vColor; }
  else if(id==6){ s.alb = matTex(6., vUv/4. + vMat.z*3., tbn, 1., s)*vColor; }
  else if(id==7 || id==8 || id==31){
    float scl = id==31 ? 60. : 8.;
    vec3 a = matTex(7., vUv/scl + vMat.z, tbn, .6, s);
    s.alb = a*vColor; s.metal = 1.;
    float blot = noise3(vL*.09)*.65 + noise3(vL*.41)*.35;
    if(id==8){
      float tarn = smoothstep(.42,.74,blot);
      s.alb = mix(s.alb*.85, s.alb*vec3(.34,.33,.25), tarn); s.rough = clamp(s.rough + .08 + tarn*.30, 0., .9);
    } else s.rough = clamp(s.rough*.8 + smoothstep(.55,.8,blot)*.14, .08, .8);
  }
  else if(id==9 || id==32){
    // blued spring steel: a deep cobalt oxide film over ground metal
    vec3 a = matTex(8., vec2(vUv.x/12., vUv.y/46.), tbn, .35, s);
    a = mix(vec3(.62), a, .45);
    float k = id==9 ? clamp(vFace.x/max(vFace.y,1.), 0., 1.) : .45;     // 0 at the tip, 1 at the root
    float nz = noise3(vec3(vUv.x*.10, vUv.y*.022, vMat.z*9.));
    float t = k + (nz-.5)*.34;
    vec3 blue = vec3(.045,.105,.355), violet = vec3(.10,.065,.28), peacock = vec3(.045,.18,.39);
    vec3 temper = mix(blue, peacock, smoothstep(.34,.02,t)*.75);
    temper = mix(temper, violet, smoothstep(.62,.95,t));
    float tid = h11(floor(vMat.y + .5)*3.1 + 1.7);
    // each blade took the temper a little differently, in soft bands along its length
    float band = noise3(vec3(vUv.y*.035, tid*40., vUv.x*.02));
    temper *= mix(.78, 1.12, tid) * (.86 + .28*band);
    temper = mix(temper, vec3(.20,.11,.09), smoothstep(.86,1.04,t)*.7);
    s.alb = a*temper*1.45*vColor*(1. - .48*uGlitter); s.metal = .9;
    float mill = noise3(vec3(vUv.x*1.9, vUv.y*.06, 3.));
    // cross-grinding left by the tuner's wheel, fading out before it can alias
    float cmk = mix(noise3(vec3(vUv.y*1.6 + vUv.x*.12, vUv.x*.07, 5.)), .5, smoothstep(.25,.8,fwidth(vUv.y)));
    s.alb *= .95 + .10*cmk;
    s.rough = clamp(s.rough*.6 + (mill-.5)*.14 + (cmk-.5)*.12 + .05, .12, .55);
    if(id==9){
      // arcs left by the milling cutter, one every 0.8 m down the length of each blade
      float ux = vW.x - (-490. + 20.*floor(vMat.y+.5));
      float m = fract((vUv.y - sqrt(max(144. - ux*ux, 1.)))/.8);
      float groove = smoothstep(.0,.12,m)*(1.-smoothstep(.2,.55,m));
      float keep = (1.-smoothstep(.12,.40,fwidth(vUv.y))) * step(abs(ux), 8.1)
        * (.45 + .9*noise3(vec3(ux*.35, vUv.y*.11, vMat.y*7.)));
      s.alb *= 1. + (groove-.3)*.20*keep;
      s.rough = clamp(s.rough + (groove-.3)*.16*keep, .08, .6);
      // a few long scratches from a century of picks
      float sc = noise3(vec3(ux*2.6, vUv.y*.07, vMat.y*3.));
      s.alb *= 1. + smoothstep(.80,.93,sc)*.45*(1.-smoothstep(.1,.35,fwidth(ux)));
    }
    s.spt = vec3(.55,.78,1.3); s.cool = .85;
  }
  else if(id==10){ vec3 a = matTex(8., vUv/3., tbn, .4, s); s.alb = mix(vec3(.6), a, .6)*vec3(.62,.64,.70)*vColor; s.metal=1.; s.rough = .24; s.cool = .55; s.spt = vec3(.82,.92,1.12); }
  else if(id==11){ vec3 a = matTex(3., vUv/9., tbn, 1.6, s); float blob = noise3(vec3(vUv*.55, vMat.z*9.)); s.alb = mix(vec3(.5), a, .55)*mix(vec3(.44,.47,.52), vec3(.60,.62,.66), smoothstep(.2,.85,blob))*vColor; s.metal=.45; s.rough=.50 + .2*blob; s.cool=.35; s.spt=vec3(.8,.9,1.1); }
  else if(id==12){
#ifdef ROOM
    // walnut: the grain of the case as furniture
    vec3 a = matTex(9., vec2(vUv.x/520., vUv.y/230.) + vMat.z, tbn, .5, s);
    vec3 fine = pow(texture(uAlb, vec3(vUv.x/41., vUv.y/19., 9.)).rgb, vec3(2.2));
    s.alb = a*mix(vec3(1.), fine*3.2, .35)*vColor; s.rough = .26 + .15*noise3(vec3(vUv*.02, 1.)); s.f0=.05;
#else
    // the same walls seen from the city: grain as the strata of a canyon, level and layered
    float x = vUv.x + vMat.z*977.;
    float y = vUv.y + (noise3(vec3(x/410., 1.7, vMat.z*5.))-.5)*46. + (noise3(vec3(x/97., 4.1, 2.))-.5)*9.;
    float b1 = noise3(vec3(y/47., x/2600., 3.)), b2 = noise3(vec3(y/13.5, x/900., 7.)), b3 = noise3(vec3(y/4.1, x/260., 11.));
    float tone = clamp(b1*.55 + b2*.33 + b3*.24 - .06, 0., 1.);
    vec3 c = mix(vec3(.040,.021,.013), vec3(.225,.128,.062), smoothstep(.22,.82,tone));
    float seam = smoothstep(.07,.0,abs(fract(y/23. + b2*.9)-.5)-.015);
    c *= 1. - seam*.45;
    c = mix(c, vec3(.34,.225,.115), smoothstep(.74,.86,b1)*.6);
    c *= .86 + .28*noise3(vec3(x*.55, y*.045, 5.));
    s.alb = c*vColor; s.rough = .5; s.f0 = .035;
#endif
  }
  else if(id==13){ vec3 a = matTex(3., vUv/5., tbn, .8, s); float st = noise3(vL*.8);
    s.alb = mix(vec3(.11,.36,.28), vec3(.36,.19,.08), smoothstep(.62,.8,st))*a*1.6*vColor; s.metal=.35; s.rough=.5; }
  else if(id==14){ s.alb = matTex(0., vUv/3., tbn, 1., s)*vColor; s.rough *= .85; }
  else if(id==15){ s.alb = matTex(10., vUv/6., tbn, 1., s)*vColor; }
  else if(id==16){ s.alb = matTex(11., vUv/5., tbn, 1., s)*vColor; s.alb *= .75+.5*noise3(vL*.13); }
  else if(id==17){
    vec3 a = matTex(12., vUv/1., tbn, .5, s);
    float st = vMat.w>0. ? step(.5, fract(vUv.x/vMat.w)) : 0.;
    s.alb = mix(vColor, vec3(.82,.76,.62), st)*a*1.2; s.rough=.92;
  }
  else if(id==18){ s.alb = vec3(.02,.025,.03)*vColor; s.rough=.05; s.f0=.12; }
  else if(id==19){
    int mode = int(vMat.w+.5); float e = 1.;
    if(mode==0) e = .25 + 4.2*night;
    else if(mode==1) e = .22 + night*(3.0 + 11.*uRingPulse[int(vMat.y+.5)]);
    else if(mode==2){ float f = texelFetch(uTowerTex, ivec2(int(vMat.y+.5),0), 0).r; e = .55 + 2.6*night + 19.*f; }
    else if(mode==4) e = 2.2 + 3.2*night;
    else if(mode==5) e = 3.2;
    else e = 1.;
    if(mode==6) e = .06 + 2.6*night;
    e += uGlitter*5.;
    float glassy = .75 + .25*abs(dot(N,V));
    s.alb = vColor*.12; s.emi = vColor*e*glassy; s.rough=.2;
    // a window pane: it mirrors the street by day and glows after dark
    if(mode==6){ s.alb = vec3(.016,.022,.028); s.rough = .05; s.f0 = .09; }
  }
  else if(id>=20 && id<=23){
    facade(s, id-20, tbn, V, night);
  }
  else if(id==24){ vec3 a = matTex(9., vec2(vUv.y/9., vUv.x/2.), tbn, 1.5, s); s.alb = a*vec3(.6,.55,.5)*vColor; s.rough=.95; }
  else if(id==25){
    vec4 a = texture(uAlb, vec3(vUv, 13.));
    ivec3 sz = textureSize(uAlb, 0);
    float lod = max(0., .5*log2(max(dot(dFdx(vUv*float(sz.x)),dFdx(vUv*float(sz.x))), dot(dFdy(vUv*float(sz.x)),dFdy(vUv*float(sz.x))))));
    float edge = 1. - smoothstep(.36, .5, length(fract(vUv)-.5));
    s.alpha = clamp((a.a*(1.+lod*.32) - .42)/max(fwidth(a.a),.08) + .5, 0., 1.) * step(.01, edge);
    if(s.alpha < .02) discard;
    s.alb = pow(a.rgb,vec3(2.2))*vColor*1.25; s.rough=.62;
    s.n = normalize(N + vec3(0.,.35,0.));
  }
  else if(id==26){
    float phi = atan(-vL.z, vL.y); vec2 wp = vec2(vL.x, phi*${R_CYL}.);
    vec2 g = vec2(0.);
    for(int i=0;i<5;i++){ float fi=float(i); float ang = fi*2.4+.6; vec2 d = vec2(cos(ang), sin(ang)); float fq = 1.3 + fi*1.05;
      g += d*cos(dot(wp,d)*fq + uTime*(1.1+fi*.5))*(.05/(1.+fi*.35)); }
    g += (vec2(noise3(vec3(wp*1.7, uTime*.6)), noise3(vec3(wp*1.7+31., uTime*.6)))-.5)*.10;
    float th = atan(-vW.z, vW.y);
    vec3 er = normalize(vec3(0., vW.y, vW.z)), et = vec3(0., -sin(th), -cos(th));
    s.n = normalize(er + vec3(1.,0.,0.)*g.x + et*g.y);
    s.alb = vec3(.012,.045,.050); s.rough=.07; s.f0=.08;
  }
  else if(id==27){
    // clock face without numerals
    vec2 c = vUv; float r = length(c);
    float th = atan(c.x, c.y);
    float tick = step(.86, cos(th*12.)*.5+.5) * step(.72,r) * step(r,.9);
    float rim = step(.9,r);
    float a1 = abs(atan(sin(th - uTime*.45 - vMat.z*6.), cos(th - uTime*.45 - vMat.z*6.)))*r;
    float a2 = abs(atan(sin(th - 2.1 - vMat.z*3.), cos(th - 2.1 - vMat.z*3.)))*r;
    float hand = max(step(a1,.04)*step(r,.74), step(a2,.065)*step(r,.48));
    vec3 face = mix(vec3(.82,.76,.60), vec3(.06,.04,.03), max(max(tick,hand), step(r,.07)));
    face = mix(face, vec3(.55,.38,.13), rim);
    s.alb = face; s.rough=.35; s.emi = face*vec3(1.,.75,.45)*(.9*night)*(1.-rim);
  }
  else if(id==28){ vec3 a = texture(uSign, vUv).rgb; s.alb = pow(a, vec3(2.2)); s.rough=.3; s.emi = s.alb*(.05+.5*night); s.n = N; }
  else if(id==29){
    // the cylinder itself: lathe-turned brass bedrock, darkened in the alleys
    float phi = atan(-vL.z, vL.y);
    vec2 cuv = vec2(vL.x/8., phi*${R_CYL}./8.);
    vec3 a = matTex(7., cuv, tbn, .5, s);
    float groove = .5+.5*sin(vL.x*6.2831/.55 + noise3(vec3(vL.x*2.,0.,0.))*2.);
    float aaG = 1.-smoothstep(.08,.25,fwidth(vL.x));
    float xr = fract((vL.x+500.)/20.)*20.-10.;
    float alley = smoothstep(2.5, 6.5, abs(xr));
    float blot = noise3(vL*.07)*.6 + noise3(vL*.5)*.4;
    float tarn = clamp(smoothstep(.35,.75,blot)*.7 + alley*.55, 0., 1.);
    s.alb = mix(a*vec3(.95,.92,.9), a*vec3(.27,.22,.15), tarn) * (1. - groove*.16*aaG);
    s.metal = 1.; s.rough = clamp(.22 + tarn*.36 + groove*.12*aaG, 0., .85);
  }
  else if(id==30){ vec3 a = matTex(14., vUv/46., tbn, 1., s); float blot = noise3(vL*.06);
    // the engraver worked in framed panels; some were left plain and burnished
    vec2 pc = vUv/vec2(92.,69.), pid = floor(pc), pf = fract(pc);
    float edge = min(min(pf.x, 1.-pf.x)*92., min(pf.y, 1.-pf.y)*69.);
    float plain = step(.52, h21(pid + 3.1)) * smoothstep(7.5, 9., edge);
    float blur = max(.25, fwidth(edge));
    float groove = 1. - smoothstep(.9-blur, .9+blur, abs(edge - 4.6));
    float bead = 1. - smoothstep(.6-blur, .6+blur, abs(edge - 6.6));
    a = mix(a, vec3(.74,.55,.29)*(.88+.24*noise3(vL*.21)), plain*.85);
    a *= (1. - groove*.55) * (1. + bead*.4);
    s.n = normalize(mix(s.n, N, plain*.8));
    s.alb = a*vColor*mix(.95,.45, smoothstep(.45,.8,blot)) * (.82 + .32*h21(pid + 9.7)); s.metal=1.; s.rough = clamp(s.rough + smoothstep(.5,.8,blot)*.25 - plain*.08, 0.,.8); }

#ifdef CYL
  float aoGround = 1.;
  if(id!=26 && hgt < 9. && !(id>=20 && id<=23)) aoGround = mix(.55, 1., smoothstep(-.5, 7., hgt + (abs(dot(vLN, normalize(vec3(0.,vL.yz))))>.7 ? 3.5 : 0.)));
  s.ao *= aoGround;
#endif

  // ------------------------------------------------------------ lighting
  vec3 n = s.n;
  float NoV = max(dot(n,V), 1e-3);
  vec3 F0 = mix(vec3(s.f0), s.alb, s.metal);
  vec3 diff = s.alb*(1.-s.metal);
  vec3 col;
#ifdef ROOM
  {
    vec3 Ld = uLampPos - vW; float ld = length(Ld); Ld/=ld;
    vec3 lampE = vec3(4.8,2.55,1.05) * (1./(1.+pow(ld/3400.,2.)));
    vec3 W = vec3(-.800,.395,-.452);
    vec3 winE = vec3(.55,.72,1.35)*.9;
    float sh = 1.;
    float boxShadow = 1.;
    col = (diff/PI + ggx(n,V,Ld,s.rough,F0))*lampE*max(dot(n,Ld),0.)*boxShadow;
    col += (diff/PI + ggx(n,V,W,s.rough,F0))*winE*max(dot(n,W),0.);
    col += diff*mix(vec3(.050,.034,.036), vec3(.085,.095,.16), n.y*.5+.5)*s.ao;
    // soft warm light off the far wall of the bedroom, so the face of the case reads
    vec3 Fd = vec3(.337,.436,.834);
    col += (diff/PI + ggx(n,V,Fd,max(s.rough,.3),F0))*vec3(1.45,.92,.60)*max(dot(n,Fd),0.)*s.ao;
    vec3 R = reflect(-V,n);
    col += envColor(R, s.rough, 0.)*envBRDF(F0, s.rough, NoV)*s.ao*.75;
    col += s.emi;
    // From the floor of the box the bedroom is kilometres off: the dusty air folds
    // its walls and ceiling into a dusk sky. It clears as the camera leaves.
    if(uFogAmt > 0.){
      vec3 dv = vW - cameraPosition; float dd = length(dv);
      float f = (1. - exp(-max(dd - 1100., 0.)/4200.)) * uFogAmt;
      col = mix(col - s.emi, duskSky(dv/max(dd, 1.)), f) + s.emi*(1. - .45*f);
    }
  }
#else
  {
    float ndl = max(dot(n,uSunDir),0.);
    float sh = ndl>0. ? sunShadow(vW, N) : 0.;
    float dayK = 1. - smoothstep(.55, 1., night)*.85;
    col = (diff/PI + ggx(n,V,uSunDir,s.rough,F0)*s.spt) * uSunColor * (ndl*sh*dayK*uSunVis);
#ifdef LEAFY
    col += s.alb*uSunColor*.05*pow(max(dot(-V,uSunDir),0.),2.)*sh;
#endif
    float ao = s.ao;
    float uc = underComb(vW);
    ao *= 1. - uc*.35;
    col += diff*ambientIrr(n, night)*ao;
    vec3 R = reflect(-V,n);
    vec3 envC = envColor(R, s.rough, night);
    if(s.cool > 0.){
      // oxide film: whatever the steel mirrors comes back blue
      vec3 coolC = dot(envC, vec3(.3,.59,.11))*vec3(.66,.84,1.48) + vec3(.045,.080,.190)*(1.-night*.7);
      // faces that look down on the city mirror its lamps instead of the sky
      float below = smoothstep(.30, .92, -n.y);
      envC = mix(envC, coolC, s.cool*(1. - .62*below));
      envC = mix(envC, envC*.35 + vec3(.20,.105,.042)*(.6 + .7*smoothstep(.55,.95,noise3(vW*.07))), below*.6);
      col += vec3(.010,.030,.115)*pow(1.-NoV, 2.5)*(1.-night*.55)*(1.-below*.8);
    }
    col += envC*envBRDF(F0, s.rough, NoV)*s.spt*ao*mix(1.,.65+.35*sh,.8);
    // warm bounce off the streets onto everything hanging under the comb
    col += (diff + F0*.10)*vec3(.36,.21,.10)*max(-n.y, 0.)*(.45 + .9*night)*underComb(vW - vec3(0.,9.,0.));
#ifdef CYL
    vec3 lampL = streetLamps(vL, vLN, max(night, .06));
    col += (diff + F0*.35)*lampL;
#endif
    col += (diff + F0*mix(.16, .055, s.metal))*flareLights(vW, n);
    if(id==9 || id==32){
      // ground lengthwise, so the lamp and the window smear into long moving bands
      vec3 T = vec3(0., .2079, .9781);
      float ux = id==9 ? vW.x - (-490. + 20.*floor(vMat.y+.5)) : vW.x;
      float br = 1. + (noise3(vec3(ux*3.1, vUv.y*.012, vMat.y*5.))-.5)*1.15*(1.-smoothstep(.10,.40,fwidth(ux)))
               + (noise3(vec3(ux*.30, vUv.y*.007, vMat.y*2.))-.5)*.42;
      float t1 = dot(normalize(V + vec3(.620,.383,.685)), T);
      float t2 = dot(normalize(V + vec3(-.800,.395,-.452)), T);
      float t3 = dot(normalize(V + vec3(.12,.99,-.08)), T);
      vec3 sheen = vec3(.62,.40,.36)*exp(-t1*t1*70.) + vec3(.30,.52,1.0)*exp(-t2*t2*40.) + vec3(.20,.36,.82)*exp(-t3*t3*160.);
      col += sheen*br*.29*(1. + .7*uGlitter)*smoothstep(-.15,.45,n.y)*(1. - night*.6);
    }
    col += s.emi;
    col = aerial(col, vW, night);
  }
#endif
  gl_FragColor = vec4(col, s.alpha);
}`;

const DEPTH_FS = /* glsl */`
precision highp sampler2DArray;
in vec2 vUv;
uniform sampler2DArray uAlb;
void main(){
#ifdef LEAFY
  if(texture(uAlb, vec3(vUv,13.)).a < .45 || length(fract(vUv)-.5)>.5) discard;
#endif
  gl_FragColor = vec4(1.);
}`;

const matCache = new Map();
// flags: TOOTH TOWER SWAY CYL ROOM LEAFY  (+ side: 'double')
function uberMaterial(flags = [], opts = {}) {
  const key = flags.join(',') + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const defines = {};
  for (const f of flags) defines[f] = '';
  const m = new THREE.ShaderMaterial({
    defines: { ...defines },
    vertexShader: UBER_VS,
    fragmentShader: UBER_FS,
    uniforms: { ...G },
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (flags.includes('LEAFY')) m.alphaToCoverage = true;
  const d = new THREE.ShaderMaterial({
    defines: { ...defines },
    vertexShader: UBER_VS,
    fragmentShader: DEPTH_FS,
    uniforms: { ...G },
    side: THREE.DoubleSide,
    colorWrite: false,
    polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
  });
  m.userData.depth = d;
  matCache.set(key, m);
  return m;
}
function makeMesh(geometry, material, parent, opts = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.depth = material.userData.depth;
  mesh.userData.cast = opts.cast !== false;
  mesh.matrixAutoUpdate = opts.dynamic === true;
  if (!mesh.matrixAutoUpdate) mesh.updateMatrix();
  if (parent) parent.add(mesh);
  return mesh;
}
