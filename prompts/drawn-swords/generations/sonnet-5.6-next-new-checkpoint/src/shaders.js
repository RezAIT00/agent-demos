// All GLSL. Style numbers: 0 paint, 1 sakuga, 2 ink, 3 cartoon, 4 deadpan, 5 serious, 6 woodblock.
// Each style has its own shading model in the surface, grass, sky and cloud shaders, and its own
// line renderer. None is a filter over another style's picture.

const GLSL_COMMON = /* glsl */`
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm2(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn2(p); p=p*2.03+17.1; a*=.5; } return s; }
float fbm3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.02+11.7; a*=.5; } return s; }
// screentone: 1 where a dot of the given coverage sits
float toneDot(vec2 fc, float sp, float ang, float d){
  float c=cos(ang), s=sin(ang); vec2 q = vec2(c*fc.x - s*fc.y, s*fc.x + c*fc.y)/sp;
  vec2 g = fract(q)-.5; float r = sqrt(clamp(d,0.,.78)/3.14159);
  float aa = .7/sp;
  return d<=0.001 ? 0. : 1.-smoothstep(r-aa, r+aa, length(g));
}
// pen hatching: 1 on a stroke. cover = fraction of the gap that is ink.
float hatchLine(vec2 fc, float sp, float ang, float cover){
  float c=cos(ang), s=sin(ang); float u = c*fc.x + s*fc.y; float v = -s*fc.x + c*fc.y;
  u += (vn2(vec2(v*.02, floor(u/sp)))-.5)*sp*.5;
  float g = abs(fract(u/sp)-.5)*2.;
  float w = cover*(.55+.9*vn2(vec2(v*.035, floor(u/sp)*7.3)));
  return 1.-smoothstep(w-.12, w+.12, g);
}
`;

// ---------------------------------------------------------------- surfaces
const UBER_VS = /* glsl */`
in float aId;
in float aFace;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec3 vO; out float vId; out float vFace;
void main(){
  vec3 p = position; vec3 n = normal;
  #ifdef USE_INSTANCING
    p = (instanceMatrix*vec4(p,1.)).xyz; n = mat3(instanceMatrix)*n;
  #endif
  vec4 w = modelMatrix*vec4(p,1.);
  vW = w.xyz; vN = normalize(mat3(modelMatrix)*n); vUv = uv; vO = position; vId = aId; vFace = aFace;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

const SHADOW_GLSL = /* glsl */`
uniform highp sampler2D uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowOn;
float shadowAt(vec3 wp, vec3 n, float soft){
  if(uShadowOn < .5) return 1.;
  vec4 sc = uShadowMat*vec4(wp + n*.035, 1.);
  vec3 p = sc.xyz/sc.w;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
  float s=0.; float t = soft/4096.;
  for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++)
    s += step(p.z-.0016, texture(uShadowMap, p.xy+vec2(i,j)*t).r);
  return s/25.;
}
`;

const UBER_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 gColor;
layout(location=1) out vec4 gInfo;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec3 vO; in float vId; in float vFace;

uniform int uStyle;
uniform vec3 uBase, uShade, uLight, uBack;
uniform vec3 uTone;           // ink: fill (0 black, 1 white), tone in light, tone in shadow
uniform float uKind;          // 0 cloth 1 skin 2 hair 3 metal 4 stone 5 bark 6 ground 7 leaf 8 face 9 flat 10 peak
uniform float uPattern;       // woodblock cloth / wraps
uniform float uLineA;         // how strongly edges of this surface are inked
uniform float uFill;          // camera-side fill so faces never go black
uniform float uChar;          // 1 on the fighters: the silhouettes of an impact frame
uniform vec3 uImpactCol2;
uniform float uIdBase, uHasBack, uImpact, uCutOn, uCutSide, uCrack, uFaceOn, uFogMax, uMoss;
uniform vec3 uImpactCol, uSunDir, uSunCol, uAmbCol, uRimDir, uRimCol, uFogCol, uPattern2;
uniform vec4 uCutPlane;
uniform sampler2D uFaceTex;
uniform float uTime, uNight;
uniform vec2 uFog;
${GLSL_COMMON}
${SHADOW_GLSL}

float fresnelAt(vec3 N, vec3 V){ return 1. - clamp(dot(N,V),0.,1.); }

// folds drawn along a cloth tube
float folds(vec2 uv, float seed){
  float f = 0.;
  for(int i=0;i<3;i++){
    float u0 = h11(seed+float(i)*3.1);
    float v0 = h11(seed+float(i)*7.7)*.7;
    float L = .18 + h11(seed+float(i)*5.3)*.35;
    float t = (uv.y - v0)/L;
    if(t>0. && t<1.){
      float x = abs(fract(uv.x - u0 - .06*sin(t*3.)+.5)-.5);
      f = max(f, 1.-smoothstep(.0, .012*sin(t*3.14159)+.001, x));
    }
  }
  return f;
}

void main(){
  if(uCutOn > .5){ float s = dot(vO, uCutPlane.xyz) - uCutPlane.w; if(s*uCutSide < 0.) discard; }
  vec3 N = normalize(vN);
  bool back = !gl_FrontFacing;
  if(back) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  vec3 L = uSunDir;
  vec3 base = uBase, shade = uShade, light = uLight;
  if(back && uHasBack > .5){ base = uBack; shade = uBack*.68; light = min(uBack*1.12, vec3(1.)); }
  float kind = uKind;

  // surface variation that belongs to the object, so it turns with it
  float n1 = fbm3(vW*(kind==6. ? 2.2 : kind==4. ? 3.5 : 14.));
  if(kind==4.){
    // weathered stone: blotches and moss on the upper faces
    float moss = smoothstep(.52,.68, fbm3(vO*2.7+4.) + max(0.,N.y)*.22);
    vec3 mc = uPattern2;
    base = mix(base, mc, moss*uMoss); shade = mix(shade, mc*.55, moss*uMoss); light = mix(light, mc*1.25, moss*uMoss);
    base *= .86 + .3*fbm3(vO*7.);
  }
  if(kind==5.){
    float bark = vn2(vec2(vUv.x*26., vUv.y*5.)) ;
    base *= .74 + .52*bark; shade *= .8+.4*bark;
  }
  if(kind==6.){
    float slope = 1.-N.y;
    float rocky = smoothstep(.18,.34, slope + (n1-.5)*.25);
    vec3 rc = uPattern2;
    base = mix(base * (.82+.36*fbm2(vW.xz*.9)), rc*(.75+.5*fbm3(vW*1.3)), rocky);
    shade = mix(shade, rc*.45, rocky); light = mix(light, rc*1.3, rocky);
    if(rocky>.5){ kind = 4.; }
  }

  float snow = 0.;
  if(kind==10.){
    snow = smoothstep(.70,.76, vUv.y + (fbm3(vO*.085)-.5)*.42 + (fbm3(vO*.4)-.5)*.1);
    float streak = fbm3(vec3(vO.x*.22, vO.y*.045, vO.z*.22));
    base *= .84+.32*streak; shade *= .88+.24*streak;
    base = mix(base, light, snow); shade = mix(shade, mix(light, shade, .45), snow);
  }
  float ndl = dot(N,L);
  float sh = shadowAt(vW, N, uStyle==1||uStyle==3||uStyle==5 ? .9 : 2.2);
  float lit = min(ndl, mix(-.35, 1., sh));
  lit = mix(lit, max(lit, dot(N, normalize(L*.5+V))*.9 - .36), uFill);
  float fres = fresnelAt(N,V);
  float rimSide = smoothstep(-.1,.5, dot(N, uRimDir));
  vec3 H = normalize(L+V);
  float spec = max(dot(N,H),0.);
  vec3 col = base;
  vec2 fc = gl_FragCoord.xy;

  float crackLine = 0.;
  if(uCrack > 0. && kind==4.){
    // broken stone: the edges of irregular cells, only here and there
    vec3 cp = vO*3.0 + (vec3(vn3(vO*8.), vn3(vO*8.+9.), vn3(vO*8.+19.))-.5)*.5;
    vec3 ci = floor(cp), cf = fract(cp); float d1=9., d2=9.;
    for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec3 g = vec3(x,y,z); vec3 o = vec3(h31(ci+g), h31(ci+g+17.), h31(ci+g+43.));
      float d = length(g+o-cf); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d;
    }
    float reach = smoothstep(0., .25, uCrack*3.4 - vO.y - vn3(vO*1.7)*.8);
    float keep = smoothstep(.44,.6, vn3(vO*1.6+3.));
    crackLine = (1.-smoothstep(.014,.045, d2-d1))*reach*keep;
  }

  if(uStyle==0){
    // painted: two soft tones laid with a brush, warm light, cool shadow
    float brush = fbm3(vec3(vW.x*9.+vW.z*4., vW.y*26., vW.z*9.));
    if(kind==1.) brush = mix(.5, brush, .25);
    float t = lit + (brush-.5)*.42;
    col = mix(shade, base, smoothstep(-.06,.2,t));
    col = mix(col, light, smoothstep(.62,.95,t)*.85);
    col *= .93 + .14*brush;
    col *= mix(vec3(1.), uAmbCol, (1.-smoothstep(-.2,.5,lit))*.5);
    col *= mix(vec3(1.), uSunCol, smoothstep(0.,.6,lit)*.55);
    col += uRimCol * smoothstep(.55,.95,fres)*rimSide*.34*(kind==6.?0.:1.);
    if(kind==2.){ float band = exp(-pow((dot(N,H)-.9)*18.,2.)); col = mix(col, light, band*.4*vn2(vec2(vUv.x*60.,vUv.y*3.))); }
    if(kind==3.){ col = mix(col, vec3(1.), pow(spec,24.)*.8); }
    if(kind==0.){ col = mix(col, shade*.8, folds(vUv, vId*3.7)*.55); col = mix(col, light, folds(vUv+vec2(.035,.0), vId*3.7)*.28*step(0.,lit)); }
    if(uChar > .5) col += uRimCol * smoothstep(.42,.9,fres)*rimSide*.3;
  } else if(uStyle==1){
    // sakuga: hard three-tone cel, hard rim light, glossy hair and steel
    col = lit > .02 ? base : shade;
    if(lit < -.45) col = shade*vec3(.86,.82,.95);
    if(lit > .78 && kind!=6. && kind!=1.) col = mix(base, light, .8);
    if(kind==1. && lit > .86) col = light;
    col *= lit > .02 ? uSunCol : mix(vec3(1.), uAmbCol, .75);
    float rim = step(.6, fres)*step(.05, dot(N,uRimDir));
    if(kind!=6.) col = mix(col, uRimCol, rim*.88);
    if(kind==2.){
      float ang = atan(vW.z, vW.x);
      float ring = dot(N, normalize(V+vec3(0.,.75,0.)));
      float j = vn2(vec2(vUv.x*90.,0.))*.07;
      float gl = step(.87+j, ring)*step(ring, .965+j*.4);
      col = mix(col, light, gl*.95);
    }
    if(kind==3.){
      float st = step(.9, spec) + step(.55, vn2(vec2(vUv.x*3.+dot(R_(V,N), vec3(2.,3.,1.))*1.6, 1.)))*.35;
      col = mix(col, vec3(1.), clamp(st,0.,1.));
    }
    if(kind==0.) col = mix(col, col*.55, folds(vUv, vId*3.7)*.8);
  } else if(uStyle==2){
    // ink manga: black, white, screentone and hatching
    float fill = uTone.x;
    float dens = lit > .08 ? uTone.y : uTone.z;
    if(kind==4.) { fill=1.; dens = lit>.3 ? .06 : lit>-.1 ? .22 : .48; }
    if(kind==5.) { fill=1.; dens = lit>.2 ? .18 : .6; }
    if(kind==6.) { fill=1.; dens = lit>.25 ? 0. : .16; if(sh<.5) dens=.42; }
    if(kind==7.) { fill=1.; dens = lit>.2 ? .2 : .72; }
    if(kind==10.) { fill=1.; dens = snow>.5 ? (lit>.0?0.:.1) : (lit>.2 ? .16 : .42); }
    float ink;
    if(fill < .5){
      // solid black with white struck into the highlights
      ink = 1.;
      float hl = 0.;
      if(kind==2.){ float ring = dot(N, normalize(V+vec3(0.,.8,0.))); float j = vn2(vec2(vUv.x*110.,2.)); hl = step(.84+j*.1, ring)*step(ring, .93+j*.05); }
      else { hl = step(.72, fres)*step(.1, dot(N,uRimDir)); if(lit>.7) hl = max(hl, hatchLine(fc, 11., .9, .42)*step(.86,lit)); }
      ink -= hl;
    } else {
      ink = dens >= .78 ? 1. : toneDot(fc, 11.5, .42, dens);
      if(lit < -.25 && kind!=1.) ink = max(ink, hatchLine(fc, 12., 1.05, .34));
      if(kind==6. || kind==4. || kind==5.){
        float scratch = hatchLine(vec2(fc.x, fc.y), 15., -1.1, .22)*smoothstep(.55,.75, fbm3(vW*3.));
        ink = max(ink, scratch*(lit<.35?1.:.5));
      }
      if(kind==0.) ink = max(ink, folds(vUv, vId*3.7));
      if(kind==3.) ink = max(step(.62, vn2(vec2(vUv.x*2.+dot(R_(V,N),vec3(1.,2.,1.)), 3.)))*.9, ink);
    }
    col = mix(vec3(.985,.975,.955), vec3(.045,.035,.035), clamp(ink,0.,1.));
  } else if(uStyle==3){
    // cartoon: flat candy colour, one crisp shade and one fat highlight
    col = lit > -.12 ? base : shade;
    if(spec > .955 && kind!=6. && kind!=1. && kind!=4.) col = light;
    if(kind==1. && spec > .985) col = light;
    if(kind==6.) col = lit>-.1 ? uBase : uShade;
  } else if(uStyle==4){
    // deadpan: one flat tint, no light at all
    col = base;
    col *= .975 + .05*h21(floor(fc/5.));
    if(kind==6.) col = vec3(.93,.935,.86);
    if(kind==4.) col = vec3(.84,.83,.815);
  } else if(uStyle==5){
    // serious: heavy black shadow, cross-hatching, grit and a burning rim
    float grit = fbm3(vW*38.);
    float t = lit + (grit-.5)*.22;
    col = mix(kind==1.? mix(shade, base, .42) : shade*mix(.55,.8,uFill), base, smoothstep(-.08,.28,t));
    col = mix(col, light, smoothstep(.62,.9,t));
    col *= mix(mix(uAmbCol*.78, vec3(.84,.7,.82), uFill*(kind==1.?1.:.45)), uSunCol, smoothstep(-.1,.4,t));
    float dark = 1.-smoothstep(-.05,.42,t);
    float h = hatchLine(fc, 12., .72, dark*.55);
    if(dark>.7) h = max(h, hatchLine(fc, 13., -.62, (dark-.7)*1.5));
    col = mix(col, vec3(.045,.025,.035), h*.88*(kind==1.? smoothstep(.78,1.,dark)*.5 : 1.));
    if(kind==0.){ float f = folds(vUv, vId*3.7)+folds(vUv*vec2(1.,1.4), vId*9.1); col = mix(col, vec3(.04,.02,.03), clamp(f,0.,1.)*.85); }
    if(kind==1.){ float m = folds(vUv*vec2(1.,1.), vId*5.3); col = mix(col, col*.5, m*.5); }
    col *= .9 + .22*grit;
    col = mix(col, uRimCol*1.1, smoothstep(.62,.86,fres)*step(.0,dot(N,uRimDir))*.9);
    if(kind==3.) col = mix(col, vec3(1.), pow(spec,40.));
  } else {
    // woodblock: flat blocks, bokashi and printed cloth patterns
    col = base;
    float bk = smoothstep(.0,1., vUv.y);
    if(kind==0. || kind==2.) col = mix(base, shade, smoothstep(.45,1.,vUv.y)*.9);
    if(kind==4.){ col = mix(light, shade, smoothstep(.2,2.9, vO.y + (fbm3(vO*1.4)-.5)*1.2)); col = mix(col, base, .45); }
    if(kind==6.) col = mix(uBase, uLight, smoothstep(.55,.75,fbm2(vW.xz*.55)));
    if(lit < -.3 && kind!=1.) col = mix(col, shade, .65);
    if(uPattern > .5 && !back){
      vec2 q = vec2(vUv.x*uPattern2.x, vUv.y*uPattern2.y);
      if(uPattern < 1.5){
        q.y *= 2.; float row = floor(q.y); q.x += mod(row,2.)*.5;
        vec2 c = vec2(fract(q.x)-.5, (fract(q.y)-1.)*.5);
        float r = length(c);
        float ln = step(abs(r-.46),.035)+step(abs(r-.3),.03)+step(abs(r-.15),.028);
        col = mix(col, col*.58, clamp(ln,0.,1.)*step(c.y,0.));
      } else if(uPattern < 2.5){
        vec2 d = vec2(q.x+q.y, q.x-q.y);
        float ln = max(step(abs(fract(d.x)-.5),.05), step(abs(fract(d.y)-.5),.05));
        col = mix(col, col*.62, ln);
      } else {
        float ln = step(abs(fract(q.y + abs(fract(q.x)-.5))-.5), .09);
        col = mix(col, light, ln*.75);
      }
    }
    if(kind==3.) col = mix(base, light, step(.5, vUv.x));
  }
  if(kind==5. && uStyle!=2 && uStyle!=4) col *= .85+.3*step(.42, vn2(vec2(vUv.x*40., vUv.y*3.)));

  if(uFaceOn > .5 && vFace > .001){
    vec4 ft = texture(uFaceTex, vUv);
    col = mix(col, ft.rgb, ft.a*smoothstep(0.,.35,vFace));
  }
  col = mix(col, uStyle==2||uStyle==4 ? vec3(.05) : vec3(.07,.045,.05), crackLine*(uStyle==0 ? .62 : .9));

  // air between us and the far things
  float dist = length(vW-cameraPosition);
  float fog = smoothstep(uFog.x, uFog.y, dist)*uFogMax;
  col = mix(col, uFogCol, fog);
  if(uImpact > .5) col = uChar > .5 ? uImpactCol2 : uImpactCol;

  vec3 vnrm = normalize((viewMatrix*vec4(N,0.)).xyz);
  gColor = vec4(col, 1.);
  gInfo = vec4(vnrm.xy*.5+.5, clamp((vId+uIdBase)/255.,0.,1.), uLineA);
}
`.replace(/R_\(V,N\)/g, 'reflect(-V,N)');

// ---------------------------------------------------------------- grass
const GRASS_VS = /* glsl */`
in vec4 aRoot;      // x, y, z, yaw
in vec4 aBlade;     // height, width, phase, tint
uniform float uTime, uStride, uWidth;
uniform vec4 uShock[6];   // x, z, age(s), power
uniform vec4 uPush[2];    // x, z, radius, strength (feet)
out vec3 vW; out float vT; out float vTint; out float vPh; out vec3 vN;
${GLSL_COMMON}
void main(){
  float t = position.y;       // 0 root, 1 tip
  float side = position.x;
  vec3 root = aRoot.xyz;
  float h = aBlade.x, wdt = aBlade.y*uWidth;
  if(uStride > 1.5){ if(mod(floor(aBlade.z*977.), uStride) > .5) { h = 0.; wdt = 0.; } }
  float gust = vn2(root.xz*.28 + vec2(uTime*1.35, 0.));
  float bend = .22 + .52*gust + .09*sin(uTime*3.1 + aBlade.z*6.283 + root.x*.8);
  vec2 dir = normalize(vec2(-1., -.22 + .5*(vn2(root.xz*.7)-.5)));
  vec2 lean = dir*bend;
  float flat_ = 0.;
  for(int i=0;i<6;i++){
    vec4 s = uShock[i];
    if(s.w <= 0. || s.z < 0.) continue;
    vec2 d = root.xz - s.xy; float r = length(d)+1e-4;
    float front = s.z*13.;
    float k = clamp((front - r)*1.6,0.,1.) * exp(-max(0., s.z - r/13.)*2.4) * s.w * clamp(1.3 - r/(3.+s.w*6.), 0., 1.);
    lean += d/r*k*1.9; flat_ = max(flat_, k);
  }
  for(int i=0;i<2;i++){
    vec4 s = uPush[i];
    vec2 d = root.xz - s.xy; float r = length(d)+1e-4;
    float k = s.w*smoothstep(s.z, 0., r);
    lean += d/r*k*1.5; flat_ = max(flat_, k*.8);
  }
  float amt = min(length(lean), 1.45);
  vec2 ld = lean/max(length(lean),1e-4);
  float a = amt*t;
  float hh = h*(1.-flat_*.3);
  vec3 p = root + vec3(ld.x*sin(a)*hh*t, cos(a*.85)*hh*t, ld.y*sin(a)*hh*t);
  vec3 across = vec3(cos(aRoot.w), 0., sin(aRoot.w));
  p += across*side*wdt*(1.-t*t*.92);
  vW = p; vT = t; vTint = aBlade.w; vPh = aBlade.z;
  vN = normalize(vec3(ld.x*-cos(a), 1.2+sin(a), ld.y*-cos(a)));
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
const GRASS_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 gColor;
layout(location=1) out vec4 gInfo;
in vec3 vW; in float vT; in float vTint; in float vPh; in vec3 vN;
uniform int uStyle;
uniform vec3 uG0, uG1, uG2, uG3, uSunDir, uSunCol, uAmbCol, uRimCol, uFogCol, uImpactCol;
uniform float uImpact, uFogMax, uTime;
uniform vec2 uFog;
${GLSL_COMMON}
${SHADOW_GLSL}
void main(){
  float sh = shadowAt(vW, vec3(0.,1.,0.), 2.);
  float clump = vn2(vW.xz*.75);
  vec3 root = uG2, mid = mix(uG0, uG1, smoothstep(.35,.75,clump)), tip = uG1;
  if(clump < .32) mid = mix(uG3, uG0, .35);
  if(vTint > .9) { mid = uG1; tip = uG3; }
  vec3 V = normalize(cameraPosition - vW);
  float back = pow(max(dot(-V, uSunDir),0.),3.);
  vec3 col;
  if(uStyle==0){
    col = mix(root, mid, smoothstep(0.,.55,vT)); col = mix(col, tip, smoothstep(.55,1.,vT)*(.5+.5*vTint));
    col *= mix(uAmbCol, uSunCol, sh*.8+.2);
    col += uRimCol*back*vT*.35*sh;
  } else if(uStyle==1){
    col = mix(root, mid, smoothstep(.2,.5,vT)); col = mix(col, tip, smoothstep(.72,.86,vT)*step(.45,vTint));
    col *= sh>.5 ? uSunCol : uAmbCol;
    if(back>.35 && vT>.72) col = mix(col, uRimCol, .7*sh);
  } else if(uStyle==2){
    float ink = vTint>.52 ? 1. : 0.;
    if(sh<.5 && vT<.7) ink = 1.;
    col = mix(vec3(.985,.975,.955), vec3(.045,.035,.035), ink);
  } else if(uStyle==3){
    col = vT > .55 && clump > .4 ? uG1 : uG0; if(sh<.5) col = uG2;
  } else if(uStyle==4){
    col = vec3(.2,.195,.22);
  } else if(uStyle==5){
    col = mix(root*.45, mid, smoothstep(.1,.8,vT)); col = mix(col, tip, step(.82,vT)*step(.5,vTint));
    col *= mix(uAmbCol*.7, uSunCol, sh);
    col += uRimCol*back*step(.7,vT)*.8*sh;
  } else {
    col = clump>.55 ? uG1 : uG0; if(vT<.35) col = uG2; if(vTint>.82) col = uG3;
  }
  float dist = length(vW-cameraPosition);
  col = mix(col, uFogCol, smoothstep(uFog.x,uFog.y,dist)*uFogMax);
  if(uImpact>.5) col = uImpactCol;
  gColor = vec4(col,1.);
  gInfo = vec4(.5,.7, 2./255., 0.);
}
`;

// ---------------------------------------------------------------- sky and the sea of clouds
const FULL_VS = /* glsl */`
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`;

const BG_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 gColor;
layout(location=1) out vec4 gInfo;
in vec2 vUv;
uniform int uStyle;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSky0, uSky1, uSky2, uSky3, uSunDisc, uC0, uC1, uC2, uC3;
uniform vec3 uSunSky, uCloudSun, uImpactCol;
uniform float uTime, uMoon, uNight, uImpact, uCanyon, uCanyonW, uSunSize, uSea;
uniform vec2 uResBg;
uniform sampler2D uPano;
${GLSL_COMMON}

float domes(vec2 p){
  vec2 i = floor(p), f = fract(p); float m = 0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g = vec2(x,y); vec2 o = h22(i+g); float r = .62 + .42*h21(i+g+7.3);
    vec2 d = g + o - f; float q = r*r - dot(d,d);
    if(q>0.) m = max(m, sqrt(q));
  }
  return m;
}
float canyonDist(vec2 p, out float along){
  vec2 a = vec2(0., -9.), b = vec2(-34., -420.);
  vec2 ab = b-a; float t = clamp(dot(p-a,ab)/dot(ab,ab), 0., 1.);
  along = t;
  // the cut is torn through cloud, so its edges billow
  return length(p - a - ab*t - vec2(vn2(p*.11)*5.-2.5, 0.)) + (domes(p*.13+5.1)-.55)*7.5 + (domes(p*.33+1.7)-.5)*2.6;
}
float seaH(vec2 p, int oct){
  vec2 q = p + vec2(uTime*.55, uTime*.12);
  float h = domes(q*.062)*4.2 + domes(q*.15+3.1)*1.9;
  if(oct > 2) h += domes(q*.37+9.7)*.7 + vn2(q*1.1)*.22;
  h = -13.6 + h;
  if(uCanyon > 0.){
    float al; float d = canyonDist(p, al);
    float reach = smoothstep(uCanyon*1.2, uCanyon*1.2-.12, al);
    float w = (6.0 + al*30.)*uCanyonW*min(1.,uCanyon*1.6);
    float k = (1.-smoothstep(w*.45, w, d))*reach;
    float lip = smoothstep(w*1.9, w, d)*smoothstep(w*.6, w, d)*reach;
    h = mix(h + lip*3.2*uCanyon, -42. + domes(p*.09+2.)*9., k);
    h += (domes(p*.24+8.)*4.2 + domes(p*.6+3.)*1.1)*k*(1.-k)*3.*uCanyon;
  }
  return h;
}

vec3 skyColour(vec3 rd){
  float el = rd.y;
  vec3 col;
  vec2 fc = gl_FragCoord.xy;
  if(uStyle==2){
    float d = smoothstep(.08,.62,el)*.34;
    col = mix(vec3(.985,.975,.955), vec3(.045,.035,.035), toneDot(fc*2., 11.5, .26, d));
  } else if(uStyle==4){
    col = vec3(.968,.956,.918);
  } else if(uStyle==3){
    col = el < .05 ? uSky3 : el < .13 ? uSky2 : uSky1;
  } else if(uStyle==6){
    col = uSky2;
    float wob = (vn2(vec2(atan(rd.z,rd.x)*9., 0.))-.5)*.012;
    col = mix(col, vec3(.06,.17,.36), smoothstep(.2,.42,el+wob));
    col = mix(col, vec3(.2,.38,.57), smoothstep(.13,.24,el+wob)*(1.-smoothstep(.2,.42,el)));
    col = mix(col, uSky3, (1.-smoothstep(.0,.09,el)));
  } else {
    float s = el + (uStyle==0 || uStyle==5 ? (fbm2(vec2(atan(rd.z,rd.x)*7., el*40.))-.5)*.05 : 0.);
    col = mix(uSky3, uSky2, smoothstep(-.01,.07,s));
    col = mix(col, uSky1, smoothstep(.06,.22,s));
    col = mix(col, uSky0, smoothstep(.2,.62,s));
  }
  // painted cloud wall
  vec2 puv = vec2(atan(rd.x, -rd.z)/6.28318+.5 + uTime*.0007, (el+.035)/.5);
  if(puv.y > 0. && puv.y < 1.){
    vec4 c = texture(uPano, puv);
    if(uNight > .5){
      // night clouds are dim, and they part around the moon
      float md = acos(clamp(dot(rd, uSunSky), -1., 1.));
      c.a *= smoothstep(uSunSize*1.0, uSunSize*2.4, md);
      c.rgb *= .62 + .2*smoothstep(.5, .15, md);
    }
    col = mix(col, c.rgb, c.a);
  }
  float sd = dot(rd, uSunSky);
  if(uNight > .5){
    // stars and the moon
    vec3 st = rd*260.; vec3 ci = floor(st);
    float s = h31(ci);
    if(s > .9925 && el > .02){ float d = length(fract(st)-.5); col += vec3(.8,.85,1.)*smoothstep(.34,.0,d)*smoothstep(.02,.25,el)*(.6+.4*sin(uTime*2.+s*90.)); }
  }
  float ang = acos(clamp(sd,-1.,1.));
  float R = uSunSize;
  if(uStyle==0 || uStyle==1 || uStyle==5){
    col += uSunDisc*exp(-ang*ang/(R*R*14.))*.42;
    col += uSunDisc*exp(-ang*18.)*.12;
  }
  float disc = smoothstep(R*1.03, R*.97, ang);
  vec3 dc = uSunDisc;
  if(uNight > .5){
    vec3 t1 = normalize(cross(uSunSky, vec3(0,1,0))), t2 = cross(t1, uSunSky);
    vec2 m = vec2(dot(rd,t1), dot(rd,t2))/R;
    float mare = smoothstep(.42,.66, fbm2(m*2.3+5.))*.4 + smoothstep(.6,.8, vn2(m*7.))*.12;
    dc = mix(vec3(.96,.975,1.), vec3(.62,.69,.86), mare);
    dc *= 1.-.22*smoothstep(.55,1.,length(m));
  }
  if(uStyle==2){
    if(disc>0.) col = mix(col, dc, disc);
    float ring = smoothstep(.0016,.0, abs(ang-R*1.04)); col = mix(col, vec3(.05), ring);
    vec3 s1 = normalize(cross(uSunSky,vec3(0,1,0))); float a2 = atan(dot(rd,s1), dot(rd,cross(s1,uSunSky)));
    float ray = step(.72, h11(floor(a2*38.)))*smoothstep(R*1.25,R*1.4,ang)*smoothstep(R*3.4,R*1.6,ang);
    col = mix(col, vec3(.05), ray*step(abs(fract(a2*38.)-.5), .5-(ang-R)*3.));
  } else {
    col = mix(col, dc, disc);
    if(uStyle==3 || uStyle==4) col = mix(col, vec3(.09,.06,.1), smoothstep(.0028,.0012, abs(ang-R*1.0)));
    if(uStyle==3){
      vec3 s1 = normalize(cross(uSunSky,vec3(0,1,0))); float a2 = atan(dot(rd,s1), dot(rd,cross(s1,uSunSky)));
      float ray = step(abs(fract(a2*12./6.28318 + uTime*.12)-.5), .16*(1.-(ang-R*1.25)/(R*.8)))*step(R*1.25,ang)*step(ang,R*2.05);
      col = mix(col, uSunDisc, ray);
    }
  }
  return col;
}

void main(){
  vec4 far = uInvViewProj*vec4(vUv*2.-1., 1., 1.);
  vec3 rd = normalize(far.xyz/far.w - uCamPos);
  vec3 ro = uCamPos;
  vec3 col = skyColour(rd);
  float hitT = 4000.; float litv = 0.; float cell = 0.;
  const float TOP = -4.;
  if(uSea > .5 && rd.y < .02){
    float t = ro.y > TOP ? (ro.y - TOP)/max(-rd.y, 1e-4) : 0.;
    float tp = t; bool hit = false;
    for(int i=0;i<150;i++){
      if(t > 900.) break;
      vec3 p = ro + rd*t;
      float d = p.y - seaH(p.xz, t < 90. ? 3 : 2);
      if(d < 0.){ hit = true; break; }
      tp = t;
      t += max(.12 + t*.006, d*.42);
    }
    if(hit){
      float a = tp, b = t;
      for(int i=0;i<6;i++){ float m = .5*(a+b); vec3 p = ro+rd*m; if(p.y - seaH(p.xz, 3) < 0.) b = m; else a = m; }
      t = b;
      vec3 p = ro + rd*t;
      float e = .12 + t*.0022;
      float h0 = seaH(p.xz, 3);
      vec3 n = normalize(vec3(h0 - seaH(p.xz+vec2(e,0.),3), e, h0 - seaH(p.xz+vec2(0.,e),3)));
      float ndl = dot(n, uCloudSun);
      float occ = 0.;
      for(int i=1;i<=5;i++){ float s = float(i)*1.25; vec3 q = p + uCloudSun*s; occ = max(occ, clamp((seaH(q.xz,2)-q.y)*.55, 0., 1.)); }
      float lit = ndl - occ*.85;
      float depth = clamp((p.y + 13.6)/6.5, 0., 1.);
      float deep = clamp((-13.6 - p.y)/18., 0., 1.);
      float grain = fbm3(p*.9);
      vec2 fc = gl_FragCoord.xy*2.;
      vec3 c;
      if(uStyle==0){
        c = mix(uC2, uC1, smoothstep(-.35,.35, lit + (grain-.5)*.5));
        c = mix(c, uC0, smoothstep(.3,.82, lit + (grain-.5)*.4));
        c = mix(uC3, c, .35+.65*depth);
      } else if(uStyle==1){
        c = lit > .5 ? uC0 : lit > .08 ? uC1 : uC2;
        if(depth < .28) c = mix(c, uC3, .7);
        float rim = step(.74, 1.-max(dot(n,-rd),0.))*step(.1,lit);
        c = mix(c, vec3(1.), rim*.7);
      } else if(uStyle==2){
        float d = lit > .3 ? 0. : lit > -.05 ? .16 : .38;
        if(depth < .22) d = .52;
        float ink = toneDot(fc, 11.5, .35, d);
        if(lit<-.2) ink = max(ink, hatchLine(fc, 13., .5, .24));
        c = mix(vec3(.985,.975,.955), vec3(.045,.035,.035), ink);
      } else if(uStyle==3){
        c = lit > .02 && depth > .24 ? uC0 : uC2;
      } else if(uStyle==4){
        c = vec3(.97,.965,.95) - vec3(.07,.06,.03)*step(lit,.0);
      } else if(uStyle==5){
        float g2 = lit + (grain-.5)*.4;
        c = mix(uC3, uC2, smoothstep(-.5,-.05,g2)); c = mix(c, uC1, smoothstep(.0,.38,g2)); c = mix(c, uC0, smoothstep(.5,.85,g2));
        float dk = 1.-smoothstep(-.1,.4,g2);
        c = mix(c, vec3(.06,.045,.09), hatchLine(fc, 12., .75, dk*.5)*.8);
      } else {
        // printed bands that follow the swell, each billow ringed like a woodblock cloud
        float q = depth*.8 + lit*.22;
        c = q > .62 ? vec3(.95,.915,.8) : q > .48 ? vec3(.74,.8,.76) : q > .34 ? vec3(.46,.62,.68) : q > .2 ? vec3(.24,.43,.62) : vec3(.12,.27,.49);
        float rings = abs(fract(p.y*1.35)-.5);
        c = mix(c, vec3(.11,.22,.38), (1.-smoothstep(.03,.07,rings))*step(depth,.8)*.75);
      }
      if(deep > 0. && uStyle==2){
        float dd = smoothstep(.08,.8,deep);
        float k2 = max(toneDot(fc, 11.5, .35, min(.6, dd*.75)), hatchLine(fc, 9., 1.45, max(0., dd-.35)*.9));
        c = mix(c, vec3(.045,.035,.035), max(k2, step(.9, dd))*step(.04, dd));
      } else if(deep > 0.){
        vec3 abyss = uStyle==2 ? vec3(.04) : uStyle==3 ? vec3(.3,.52,.86) : uStyle==4 ? vec3(.8,.84,.9) : uStyle==6 ? vec3(.07,.15,.3) : mix(uC3, uSky1, .45)*.8;
        c = mix(c, abyss, smoothstep(.08,.8,deep));
      }
      if(uCanyon > 0.){
        // the torn lips of the cut catch the light, so it reads as one long stroke
        float al; float dc_ = canyonDist(p.xz, al);
        float w = (6.0 + al*30.)*uCanyonW*min(1.,uCanyon*1.6);
        float reach = smoothstep(uCanyon*1.2, uCanyon*1.2-.12, al);
        float rim = exp(-pow((dc_ - w*1.02)/(w*.17), 2.))*reach;
        if(uStyle==2) rim = smoothstep(.45,.55,rim);
        vec3 lipC = uStyle==2 ? vec3(.04) : uStyle==3 ? vec3(1.) : uStyle==6 ? vec3(.97,.93,.82) : mix(vec3(1.), uSunDisc, .35);
        c = mix(c, lipC, clamp(rim*(uStyle==2 ? .9 : .95), 0., 1.));
      }
      vec3 haze = uStyle==2||uStyle==4 ? vec3(.975,.968,.95) : uSky3;
      float f = smoothstep(55., 640., t);
      if(uStyle==3 || uStyle==6) f = floor(f*5.+.5)/5.;
      c = mix(c, haze, f*(uStyle==2?.85:.94));
      col = c; hitT = t; litv = lit;
      cell = depth;
    } else if(rd.y < 0.){
      col = mix(col, uStyle==2||uStyle==4 ? vec3(.975,.968,.95) : uSky3, .6);
    }
  }
  if(uImpact>.5) col = uImpactCol;
  gColor = vec4(col, 1.);
  gInfo = vec4(hitT, litv, cell, 1.);
}
`;

// ---------------------------------------------------------------- the pen: outlines and surface
const STYLE_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D tColor, tInfo, tBg, tBgInfo, tPaper, tGouache, tWood;
uniform highp sampler2D tDepth;
uniform mat4 uInvProj;
uniform vec2 uGres;
uniform float uBoil, uSS, uImpact, uLineScale, uHasBg;
uniform vec3 uBgFlat;
uniform int uStyle;
${GLSL_COMMON}

float geoDist(vec2 uv){
  float d = texture(tDepth, uv).r;
  if(d >= .999999) return 1e5;
  vec4 v = uInvProj*vec4(uv*2.-1., d*2.-1., 1.);
  return length(v.xyz/v.w);
}
float cloudDist(vec2 uv){ return uHasBg > .5 ? texture(tBgInfo, uv).r : 4000.; }

vec3 picture(vec2 uv){
  vec3 bg = uHasBg > .5 ? texture(tBg, uv).rgb : uBgFlat;
  return geoDist(uv) < cloudDist(uv) ? texture(tColor, uv).rgb : bg;
}
// The painter's renderer lays colour in dabs: each pixel takes the calmest of the four patches
// around it, so surfaces knit into strokes while edges stay crisp.
vec3 dabs(vec2 uv, float R){
  vec2 step_ = (1./uGres)*uSS*R/3.;
  vec3 sum = vec3(0.); float wsum = 0.;
  for(int q=0;q<4;q++){
    vec2 dir = vec2((q&1)==0 ? -1. : 1., q<2 ? -1. : 1.);
    vec3 m = vec3(0.), s2 = vec3(0.);
    for(int j=0;j<4;j++) for(int i=0;i<4;i++){
      vec3 c = picture(uv + dir*vec2(i,j)*step_);
      m += c; s2 += c*c;
    }
    m /= 16.; vec3 var = max(s2/16. - m*m, 0.);
    float w = 1./pow(.0006 + var.r + var.g + var.b, 4.);
    w = min(w, 1e12);
    sum += m*w; wsum += w;
  }
  return sum/wsum;
}

void main(){
  vec2 px = 1./uGres;
  // colour: four samples of the large buffer, each choosing surface or sky
  vec3 col = vec3(0.);
  for(int i=0;i<4;i++){
    vec2 o = (vec2(i&1, i>>1) - .5)*px*uSS*.5;
    vec2 uv = vUv + o;
    float dg = geoDist(uv), dc = cloudDist(uv);
    vec3 bg = uHasBg > .5 ? texture(tBg, uv).rgb : uBgFlat;
    col += dg < dc ? texture(tColor, uv).rgb : bg;
  }
  col *= .25;
  float dg = geoDist(vUv), dc = cloudDist(vUv);
  bool geo = dg < dc;
  float d0 = geo ? dg : dc;
  if(uStyle==0 && uImpact < .5 && uHasBg > .5){
    vec2 s0 = vUv*vec2(1920.,1080.);
    vec2 brush = vec2(vn2(s0*vec2(.085,.04) + 3.7), vn2(s0*vec2(.04,.085) + 31.)) - .5;
    float far_ = smoothstep(2.2, 13., d0);
    col = dabs(vUv + brush*px*uSS*mix(2.2, 7., far_), mix(2.4, 6.5, far_));
    // long strokes whose direction drifts across the board, and a little broken colour
    vec2 r = mat2(.94,-.34,.34,.94)*s0;
    vec2 r2 = mat2(.82,.57,-.57,.82)*s0;
    float turn = smoothstep(.42,.58, vn2(s0*.0042));
    float st = mix(fbm2(r*vec2(.018,.11)), fbm2(r2*vec2(.018,.11) + 17.), turn);
    col *= 1. + (st-.5)*mix(.07, .17, far_);
    float hue = vn2(r*vec2(.012,.05) + 9.) - .5;
    col *= vec3(1. + hue*.09, 1., 1. - hue*.1);
  }
  vec4 i0 = geo ? texture(tInfo, vUv) : vec4(.5,.5,0.,0.);

  // line weight of this style, in large-buffer pixels, with pen pressure
  float w; float press = 0.;
  if(uStyle==0){ w = 1.35; press = .5; }
  else if(uStyle==1){ w = 1.9; press = .55; }
  else if(uStyle==2){ w = 2.7; press = .75; }
  else if(uStyle==3){ w = 4.4; press = .06; }
  else if(uStyle==4){ w = 2.6; press = .15; }
  else if(uStyle==5){ w = 2.9; press = .6; }
  else { w = 1.65; press = .22; }
  vec2 sc = vUv*vec2(1920.,1080.);
  w *= 1. - press*.5 + press*vn2(sc*.021 + uBoil*7.7);
  w *= uSS*.5*uLineScale;
  // thinner far away
  w *= mix(1.15, .55, smoothstep(2., 30., d0));
  vec2 jit = vec2(0.);
  if(uStyle==4) jit = (vec2(vn2(sc*.035+uBoil*3.1), vn2(sc*.035+17.+uBoil*3.1))-.5)*7.;
  else if(uStyle==2 || uStyle==0 || uStyle==5) jit = (vec2(vn2(sc*.06+uBoil*3.1), vn2(sc*.06+17.+uBoil*3.1))-.5)*(uStyle==2?2.4:1.4);
  vec2 c = vUv + jit*px*uSS*.5;

  float cdg = geoDist(c), cdc = cloudDist(c);
  bool cg = cdg < cdc;
  float cd = cg ? cdg : cdc;
  vec4 ci = cg ? texture(tInfo, c) : vec4(.5,.5,0.,0.);
  vec2 cn = ci.xy*2.-1.;
  float edge = 0.; float soft = 0.; float nearest = cd;
  bool cloudLines = uStyle==2 || uStyle==3 || uStyle==4 || uStyle==6;
  for(int k=0;k<16;k++){
    float a = float(k)*6.28318/16.;
    float r = (k&1)==0 ? 1. : .56;
    vec2 uv = c + vec2(cos(a), sin(a))*w*r*px*1.15;
    float sg = geoDist(uv), sd = cloudDist(uv);
    bool g = sg < sd;
    float d = g ? sg : sd;
    vec4 s = g ? texture(tInfo, uv) : vec4(.5,.5,0.,0.);
    float e = 0.;
    if(g != cg){ e = g ? s.a : ci.a; }
    else if(g){
      // a line belongs to the nearer surface
      float lw = d < cd ? s.a : ci.a;
      bool turf = abs(s.b*255.-2.) < .6 && abs(ci.b*255.-2.) < .6;
      if(turf){ if(abs(d - cd) > .22*min(d,cd) + 1.2) e = max(s.a, ci.a)*.8; }
      else if(abs(s.b - ci.b) > .0019) e = lw;
      else if(abs(d - cd) > .035*min(d,cd) + .012) e = lw;
      else { vec2 sn = s.xy*2.-1.; if(distance(sn, cn) > (uStyle==5 ? .62 : .86)) e = min(s.a, ci.a)*.8; }
    } else if(cloudLines && uHasBg > .5 && d < 700.){
      if(abs(d - cd) > .07*min(d,cd) + .5) e = .75;
    }
    if(e > 0.){ edge += e; nearest = min(nearest, d); }
  }
  float line = smoothstep(.6, 4.2, edge);
  float haze = smoothstep(18., 160., nearest);
  line *= 1. - haze*(uStyle==3 || uStyle==2 ? .45 : .8);

  vec3 lc;
  if(uStyle==0) lc = col*vec3(.36,.24,.22) + vec3(.04,.01,.0);
  else if(uStyle==1) lc = vec3(.085,.045,.16);
  else if(uStyle==2) lc = vec3(.04,.03,.03);
  else if(uStyle==3) lc = vec3(.09,.06,.11);
  else if(uStyle==4) lc = vec3(.2,.19,.23);
  else if(uStyle==5) lc = vec3(.04,.02,.03);
  else lc = vec3(.085,.065,.055);
  float la = uStyle==0 ? .88 : .97;
  if(uImpact < .5) col = mix(col, lc, line*la);

  // the surface the picture is made on
  vec2 suv = sc;
  if(uImpact < .5){
    if(uStyle==0){
      float gq = texture(tGouache, suv/1024.).r;
      col *= 1. + (gq-.5)*.34;
      col *= mix(vec3(1.), texture(tPaper, suv/768.).rgb, .5);
    } else if(uStyle==6){
      float grain = texture(tWood, suv/1700.).r;
      col *= mix(1., grain, .55);
      col *= mix(vec3(1.), texture(tPaper, suv/640.).rgb, .85);
      col *= .96 + .08*vn2(suv*.35);
    } else if(uStyle==2){
      col *= mix(vec3(1.), texture(tPaper, suv/768.).rgb, .7);
    } else if(uStyle==5){
      col *= mix(vec3(1.), texture(tPaper, suv/768. + uBoil*.31).rgb, .65);
      col *= 1. - .18*smoothstep(.45,.95,length(vUv-.5)*1.35);
    } else if(uStyle==4){
      col *= mix(vec3(1.), texture(tPaper, suv/768.).rgb, .6);
    } else if(uStyle==1){
      col *= 1. - .12*smoothstep(.55,1.,length(vUv-.5)*1.3);
    }
  }
  outColor = vec4(col, min(d0, 60000.));
}
`;

// ---------------------------------------------------------------- lens: focus, bloom, light shafts
const DOF_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D tSrc, tBlur;
uniform float uFocus, uAperture, uMaxR, uBloom, uRays;
uniform vec2 uSun;
uniform vec3 uRayCol;
${GLSL_COMMON}
float coc(float d){ return clamp(abs(1./max(uFocus,.05) - 1./max(d,.05))*uAperture, 0., uMaxR); }
void main(){
  vec4 c0 = texture(tSrc, vUv);
  vec3 col = c0.rgb;
  vec2 px = 1./vec2(1920.,1080.);
  if(uAperture > 0.){
    float r0 = coc(c0.a);
    vec3 acc = c0.rgb; float tot = 1.;
    float ang = h21(gl_FragCoord.xy)*6.28;
    for(int i=1;i<64;i++){
      float rr = sqrt(float(i)/64.)*uMaxR;
      float a = ang + float(i)*2.39996;
      vec4 s = texture(tSrc, vUv + vec2(cos(a),sin(a))*rr*px);
      float cs = coc(s.a);
      if(s.a > c0.a) cs = min(cs, r0*1.6);
      float m = smoothstep(rr-1.5, rr+.5, cs);
      acc += mix(acc/tot, s.rgb, m); tot += 1.;
    }
    col = acc/tot;
  }
  if(uBloom > 0.){
    vec3 b = texture(tBlur, vUv).rgb;
    col = 1. - (1.-col)*(1.-min(b*uBloom, vec3(1.)));
  }
  if(uRays > 0.){
    vec2 d = (uSun - vUv)/40.;
    vec2 p = vUv + d*h21(gl_FragCoord.xy);
    float acc = 0., w = 1.;
    for(int i=0;i<40;i++){
      p += d;
      vec4 s = texture(tSrc, p);
      float sky = step(1500., s.a);
      acc += sky*w*smoothstep(.55,1., max(s.r,s.g));
      w *= .955;
    }
    float fall = exp(-length((vUv-uSun)*vec2(1.78,1.))*1.5);
    col += uRayCol*acc*.03*uRays*fall;
  }
  outColor = vec4(col, c0.a);
}
`;
const BLUR_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uDir;
uniform float uThresh;
void main(){
  vec3 acc = vec3(0.); float tot = 0.;
  for(int i=-9;i<=9;i++){
    float w = exp(-float(i*i)/30.);
    vec3 s = texture(tSrc, vUv + uDir*float(i)).rgb;
    if(uThresh > 0.) s = max(s - uThresh, 0.)/(1.-uThresh);
    acc += s*w; tot += w;
  }
  outColor = vec4(acc/tot, 1.);
}
`;

// ---------------------------------------------------------------- the law of the styles, in 3D
const TRANS_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D tPrev, tNew;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos, uP0, uN, uInkCol;
uniform float uMode, uRadius, uQ, uSeed, uLineAmt, uReach, uFlood, uDepthNew;
uniform vec2 uSlide, uFrom;
${GLSL_COMMON}
vec3 rayDir(vec2 uv){ vec4 f = uInvViewProj*vec4(uv*2.-1., 1., 1.); return normalize(f.xyz/f.w - uCamPos); }
vec3 worldAt(vec2 uv, float d){ return uCamPos + rayDir(uv)*min(d, 60.); }
void main(){
  vec4 a = texture(tPrev, vUv);
  vec4 b = texture(tNew, vUv);
  vec3 P = worldAt(vUv, uDepthNew > .5 ? b.a : a.a);
  vec4 col = a;
  if(uMode < .5){
    // a real plane through the world: the far side of it is already the next style
    float s = dot(P - uP0, uN);
    col = s > 0. ? b : a;
    float fw = max(fwidth(s), 1e-5);
    float px = abs(s)/fw;
    // the hairline runs out from the point of contact
    float reach = smoothstep(uReach+.03, uReach-.03, distance(vUv*vec2(1.78,1.), uFrom*vec2(1.78,1.)));
    float core = (1.-smoothstep(1.2, 2.6, px))*reach;
    float glow = exp(-px/9.)*reach;
    float dark = (1.-smoothstep(3., 6., px))*step(s,0.)*reach;
    col.rgb = mix(col.rgb, vec3(.03,.02,.04), dark*uLineAmt*.75);
    col.rgb += vec3(1.,.97,.9)*glow*.42*uLineAmt;
    col.rgb = mix(col.rgb, vec3(1.), core*uLineAmt);
  } else if(uMode < 1.5){
    // the cut opens: the plane drives on through the world and takes the old drawing with it
    float s = dot(P - uP0, uN);
    float off = uQ*uQ*uQ*75. + uQ*uQ*3. + uQ*.5;
    float s2 = s + off;
    float fw = clamp(fwidth(s), 1e-5, .25);
    if(s2 > 0.){
      col = b;
      if(s <= 0.) col.rgb += vec3(1.,.95,.86)*(1.-uQ)*.1;
    } else {
      vec2 q = vUv + uSlide*uQ*.035;
      col = texture(tPrev, clamp(q, 0., 1.));
      col.rgb *= 1. - .22*uQ;
    }
    float px = abs(s2)/fw;
    float k = 1.-uQ*uQ*.6;
    col.rgb = mix(col.rgb, vec3(.03,.02,.04), (1.-smoothstep(5.,10.,px))*step(s2,0.)*.7*k);
    col.rgb += vec3(1.,.97,.9)*exp(-px/16.)*.55*k;
    col.rgb = mix(col.rgb, vec3(1.), (1.-smoothstep(1.6,3.4,px))*k);
  } else {
    // style soaking outwards from an iris: a sphere growing through the world, wet-edged
    vec3 d3 = P - uP0;
    float dist = length(d3);
    vec3 dir = d3/max(dist,1e-4);
    float wob = fbm3(dir*3.2 + uSeed) - .5;
    float fine = fbm3(dir*17. + uSeed*2. + dist*.7) - .5;
    float r = uRadius*(1. + wob*.55 + fine*.16);
    float e = dist - r;
    float band = uRadius*.07 + .004;
    col = e < 0. ? b : a;
    float wet = 1.-smoothstep(0., band, abs(e));
    float bleed = smoothstep(.62,.74, fbm3(dir*34. + dist*3./max(uRadius,.1))) * (1.-smoothstep(0., band*3.5, e))*step(0.,e);
    float ink = clamp(wet*(.65+.6*fbm3(dir*60.)) + bleed, 0., 1.)*uLineAmt;
    col.rgb = mix(col.rgb, uInkCol, ink);
    // a flood of solid ink running ahead of the new drawing
    if(uFlood > 0. && e < 0.) col.rgb = mix(col.rgb, uInkCol, 1.-smoothstep(uRadius*uFlood*(.8+wob*1.6+fine), uRadius*uFlood*(1.0+wob*1.6+fine)+band, -e));
    col.rgb += vec3(1.)*(1.-smoothstep(band, band*1.6, abs(e+band*1.2)))*.22*uLineAmt;
  }
  outColor = col;
}
`;
const COPY_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D tSrc;
uniform vec4 uRings[4];   // x, y (uv), radius, width
uniform float uAmp[4];
uniform float uAberr, uZoom, uExpose;
uniform vec2 uCentre;
void main(){
  vec2 uv = vUv;
  // shockwaves bend the picture behind them
  for(int i=0;i<4;i++){
    if(uAmp[i] <= 0.) continue;
    vec2 d = (uv - uRings[i].xy)*vec2(1.7778,1.);
    float r = length(d);
    float x = (r - uRings[i].z)/uRings[i].w;
    float k = exp(-x*x)*x*uAmp[i];
    uv -= normalize(d+1e-5)*k/vec2(1.7778,1.);
  }
  vec3 col;
  if(uAberr > 0. || uZoom > 0.){
    vec3 acc = vec3(0.);
    for(int i=0;i<12;i++){
      float t = float(i)/11.;
      vec2 u2 = mix(uv, uCentre, t*uZoom);
      vec2 o = (u2 - uCentre)*uAberr;
      acc += vec3(texture(tSrc, u2+o).r, texture(tSrc, u2).g, texture(tSrc, u2-o).b);
    }
    col = acc/12.;
  } else col = texture(tSrc, uv).rgb;
  outColor = vec4(col*uExpose, 1.);
}
`;
const OVERLAY_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D tSrc;
void main(){ outColor = texture(tSrc, vUv); }
`;
