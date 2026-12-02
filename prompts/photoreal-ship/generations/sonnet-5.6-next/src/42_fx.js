// ---------------------------------------------------------------------------
// Water and weather in the air and on the ship. Every particle's position is a
// closed-form function of time, so any frame can be drawn in any order.
// ---------------------------------------------------------------------------
const GLSL_PLIGHT = GLSL_COMMON + GLSL_ATM + GLSL_SKY + GLSL_CLOUDSHADOW + GLSL_LIGHTS_NOSHADOW() + GLSL_IBL + GLSL_FORWARDFOG;
function GLSL_LIGHTS_NOSHADOW() { return GLSL_LIGHTS.replace(/float pointShadow[\s\S]*?return sum\/8\.0;\n}/, ''); }

const GLSL_AIRLIGHT = `
uniform vec3 uKeyDir, uKeyColor, uBoltLight, uSunLight;
// light reaching a speck of water in the air, seen along view direction rd (camera -> speck)
vec3 speckLight(vec3 P, vec3 rd, float g){
  float cs = cloudShadowAt(P, uKeyDir);
  float c = dot(rd, uKeyDir);
  vec3 col = uKeyColor*cs*(phaseHG(c, g)*0.85 + phaseHG(c, -0.25)*0.35 + 0.045);
  col += shIrradiance(vec3(0.0,1.0,0.0))*0.20 + shIrradiance(-rd)*0.06;
  col += uBoltLight*0.11;
  for(int i=0;i<uNumLights;i++){
    if(uLightMeta[i].x > 0.5) continue;
    vec3 d = uLightPos[i].xyz - P; float d2 = dot(d,d); float rg = uLightPos[i].w; if(d2 > rg*rg) continue;
    float m = lightMask(i, -d); if(m <= 0.0) continue;
    float fw = 0.6 + 1.6*pow(max(dot(rd, d*inversesqrt(d2)),0.0), 5.0);
    col += uLightCol[i].rgb*m*lightAtten(d2, 0.35, rg)*fw*0.085;
  }
  return col;
}
// the bow seen in sunlit spray: 42 degrees (red) to 40 degrees (violet) from the antisolar point
vec3 rainbow(vec3 rd){
  float a = degrees(acos(clamp(dot(rd, -uSunDir), -1.0, 1.0)));
  if(a < 38.8 || a > 43.6) return vec3(0.0);
  float x = (a - 40.2)/2.2;        // 0 violet .. 1 red
  vec3 c = vec3(smoothstep(0.38,0.82,x) + 0.34*exp(-pow((x-0.0)*5.0,2.0)), exp(-pow((x-0.52)*3.4,2.0)), exp(-pow((x-0.18)*3.6,2.0)));
  return c*smoothstep(-0.25,0.05,x)*(1.0-smoothstep(1.0,1.35,x));
}`;

const VS_SPRAY = GLSL_PREC + GLSL_COMMON + `
in vec3 position; in vec4 aSeed; in vec4 aKind;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform float uTime, uPixelAngle, uWindSpeed, uShipSpeed, uEmitBow, uShipYaw, uSpindrift, uHs;
uniform vec2 uWindDir;
uniform vec4 uBurst[12];      // xyz origin (render space), w = age in seconds
uniform vec4 uBurstP[12];     // strength, kind, side, seed
uniform mat4 uShipMat;
${GLSL_FOCUS}
${GLSL_OCEANSAMPLE}
out vec3 vWorld; out vec2 vC; out float vAlpha; out float vType; out float vSoft; out float vSeed;
// motion under gravity with linear drag toward the wind
vec3 fly(vec3 p0, vec3 v0, vec3 vw, float k, float a){
  float e = (1.0 - exp(-k*a))/k;
  return p0 + vw*a + (v0 - vw)*e + vec3(0.0,-9.81,0.0)*(a - e)/k;
}
void main(){
  int group = int(aKind.x + 0.5);       // 0 bow wave, 1 burst, 2 spindrift
  float type = aKind.y;                 // 0 droplet, 1 mist puff
  vec3 vw = vec3(uWindDir.x, 0.0, uWindDir.y)*uWindSpeed*0.72;
  vec3 P = vec3(0.0), vel = vec3(0.0); float alpha = 0.0, size = 0.02, life = 1.0, a = 0.0;
  if(group == 0){
    // sheet of spray peeling off the bow wave
    life = type > 0.5 ? 2.4 : 1.15;
    a = mod(uTime + aSeed.x*life, life);
    float cycle = floor((uTime + aSeed.x*life)/life);
    vec3 h = hash33(vec3(aSeed.yz*91.0, cycle));
    float side = aSeed.w > 0.5 ? 1.0 : -1.0;
    float lx = 29.4 - h.x*h.x*7.5;
    float hbz = 0.35 + (29.4 - lx)*0.42;
    vec3 local = vec3(lx, 0.25 + h.y*0.35, side*min(hbz, 4.9));
    vec3 o = (uShipMat*vec4(local,1.0)).xyz;
    o.y = oceanHeightAt(o.xz) + 0.1 + h.y*0.45;
    o.x -= uShipSpeed*a;
    float k = uEmitBow;
    vec3 v0 = vec3(uShipSpeed*(0.55 + 0.45*h.z), (0.8 + 2.9*h.y*h.y)*(0.45+0.7*k), side*(0.7 + 2.3*h.x)*(0.5+0.5*k));
    P = fly(o, v0, vw, type > 0.5 ? 2.2 : 0.55, a);
    vel = v0 + (vec3(0.0,-9.81,0.0))*a*0.8;
    size = type > 0.5 ? 0.18 + a*0.42 : 0.010 + 0.030*h.z*h.z;
    alpha = step(h.x*0.999, k*1.15)*smoothstep(0.0, 0.07, a)*(1.0 - smoothstep(life*0.55, life, a))*(type > 0.5 ? 0.036*k : 0.88);
  } else if(group == 1){
    int slot = int(aKind.z + 0.5);
    vec4 B = uBurst[slot], Q = uBurstP[slot];
    a = B.w - aSeed.x*aSeed.x*0.38;
    life = type > 0.5 ? 3.4 : 2.4;
    if(Q.x > 0.0 && a > 0.0 && a < life){
      vec3 h = hash33(vec3(aSeed.yzw*53.0 + Q.w));
      float s = Q.x;
      float side = h.x > 0.5 ? 1.0 : -1.0;
      vec3 spread = vec3((h.z - 0.35)*5.5, (h.y)*0.9, side*(0.4 + aSeed.y*2.6));
      vec3 o = B.xyz + vec3(spread.x*0.7, spread.y*0.5, spread.z);
      vec3 v0;
      if(Q.y < 0.5) v0 = vec3(uShipSpeed*0.45 + (aSeed.z-0.45)*6.0, (3.0 + 9.5*pow(aSeed.w, 1.6))*s, side*(1.2 + 6.5*h.z*aSeed.y)*s);
      else v0 = vec3(-4.0 - 9.0*aSeed.z, (1.5 + 5.0*aSeed.w)*s, side*(0.5 + 3.5*h.z));       // green water breaking aft over the deck
      P = fly(o, v0, vw, type > 0.5 ? 1.7 : 0.42, a);
      vel = v0*exp(-0.5*a) + vec3(0.0,-9.81,0.0)*a*0.75 + vw*(1.0-exp(-a));
      size = type > 0.5 ? (0.35 + a*1.0)*(0.7+aSeed.y*0.6) : 0.012 + 0.048*pow(h.y,3.0);
      alpha = smoothstep(0.0,0.05,a)*(1.0 - smoothstep(life*0.42, life, a))*(type > 0.5 ? 0.078 : 0.9)*min(s*1.25, 1.0);
      if(P.y < oceanHeightAt(P.xz) - 0.25) alpha = 0.0;
    }
  } else {
    // spindrift torn from the crests and blown along the wind
    life = 1.4 + aSeed.w*1.6;
    a = mod(uTime + aSeed.x*life, life);
    float cycle = floor((uTime + aSeed.x*life)/life);
    vec3 h = hash33(vec3(aSeed.yz*77.0, cycle));
    float R = 7.0 + 190.0*h.z*h.z;
    float ang = h.x*TAU;
    vec2 o2 = cameraPosition.xz + vec2(cos(ang), sin(ang))*R;
    float wh = oceanHeightAt(o2);
    float crest = smoothstep(uHs*0.16, uHs*0.42, wh);
    vec3 o = vec3(o2.x, wh + 0.15, o2.y);
    vec3 v0 = vw*0.55 + vec3((h.y-0.5)*2.0, 1.2 + 3.2*h.y, (aSeed.y-0.5)*2.0);
    P = fly(o, v0, vw*1.12, 1.5, a);
    vel = mix(v0, vw*1.12, 1.0 - exp(-1.5*a));
    size = type > 0.5 ? 0.5 + a*1.5 : 0.02 + 0.03*h.y;
    alpha = crest*uSpindrift*smoothstep(0.0, 0.18, a)*(1.0-smoothstep(life*0.5, life, a))*(type > 0.5 ? 0.12 : 0.5);
  }
  vec3 toCam = cameraPosition - P; float dist = length(toCam);
  if(alpha <= 0.001 || dist < 0.35){ gl_Position = vec4(2.0,2.0,2.0,1.0); vWorld=P; vC=vec2(0.0); vAlpha=0.0; vType=type; vSoft=1.0; vSeed=0.0; return; }
  vec3 fwd = toCam/dist;
  float px = dist*uPixelAngle;
  vec3 right, up; float sx = size, sy = size;
  if(type < 0.5){
    // droplets smear along their motion over the shutter
    vec3 vr = vel - vec3(0.0);
    vec3 axis = vr - fwd*dot(vr, fwd); float al = length(axis); up = al > 1e-3 ? axis/al : vec3(0.0,1.0,0.0);
    right = normalize(cross(up, fwd));
    float w = max(size, px*0.75); float cover = min(1.0, size/(px*0.75));
    sx = w; sy = w + al*0.0075;
    alpha *= cover*cover*0.6 + cover*0.4; alpha *= clamp(w/sy*2.4, 0.25, 1.0);
  } else {
    right = normalize(cross(vec3(0.0,1.0,0.0), fwd)); up = cross(fwd, right);
    alpha *= smoothstep(1.2, 5.0, dist);
  }
  vec3 wp = P + right*position.x*sx + up*position.y*sy;
  vWorld = wp; vC = position.xy; vAlpha = alpha; vType = type; vSoft = max(size*1.2, 0.1); vSeed = aSeed.y*37.0 + a*0.13;
  gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0);
}`;

const FS_SPRAY = () => GLSL_PREC + GLSL_PLIGHT + GLSL_AIRLIGHT + `
in vec3 vWorld; in vec2 vC; in float vAlpha; in float vType; in float vSoft; in float vSeed;
out vec4 o;
uniform sampler2D uSoftDepth, uNoiseTex; uniform vec2 uViewport, uNearFar; uniform vec3 uCamPos;
float lin(float d){ return uNearFar.x*uNearFar.y/(uNearFar.y - d*(uNearFar.y-uNearFar.x)); }
void main(){
  float r = length(vC); if(r > 1.0) discard;
  float a = vAlpha;
  if(vType < 0.5) a *= smoothstep(1.0, 0.25, r);
  else {
    float n = textureLod(uNoiseTex, vC*0.19 + vSeed*0.137, 0.0).g*0.65 + textureLod(uNoiseTex, vC*0.47 - vSeed*0.071, 0.0).b*0.35;
    a *= smoothstep(1.0, 0.05, r + (0.55 - n)*1.25)*smoothstep(0.24, 0.72, n)*1.6;
  }
  // fade where the sprite meets a surface
  float sd = lin(textureLod(uSoftDepth, gl_FragCoord.xy/uViewport, 0.0).r);
  a *= clamp((sd - 1.0/gl_FragCoord.w)/vSoft, 0.0, 1.0);
  a = clamp(a, 0.0, 0.95);
  if(a < 0.002) discard;
  vec3 rd = normalize(vWorld - uCamPos);
  vec3 col = speckLight(vWorld, rd, vType < 0.5 ? 0.62 : 0.5)*(vType < 0.5 ? 1.15 : 1.0);
  float sunVis = cloudShadowAt(vWorld, uSunDir)*clamp(uSunDir.y*8.0, 0.0, 1.0);
  col += rainbow(rd)*uSunLight*sunVis*(vType < 0.5 ? 0.075 : 0.115);
  col = forwardFog(col, vWorld, uCamPos, 1.0);
  o = vec4(col*a, a);
}`;

const VS_RAIN = GLSL_PREC + GLSL_COMMON + `
in vec3 position; in vec4 aSeed;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform float uTime, uPixelAngle, uRain, uWindSpeed; uniform vec2 uWindDir, uOceanOrigin; uniform mat4 uShipInv; uniform sampler2D uHullLUT; uniform vec4 uHullLUTXf;
out vec3 vWorld; out vec2 vC; out float vAlpha;
void main(){
  vec3 box = vec3(46.0, 30.0, 46.0);
  float gust = 0.85 + 0.3*sin(uTime*1.3 + aSeed.w*6.28) + 0.15*sin(uTime*2.9 + aSeed.x*17.0);
  vec3 vel = vec3(uWindDir.x*uWindSpeed*0.62*gust, -(7.5 + 2.5*aSeed.w), uWindDir.y*uWindSpeed*0.62*gust);
  vec3 steady = vec3(uWindDir.x*uWindSpeed*0.62, -(7.5 + 2.5*aSeed.w), uWindDir.y*uWindSpeed*0.62);
  vec3 anchor = vec3(uOceanOrigin.x, 0.0, uOceanOrigin.y);
  vec3 centre = cameraPosition;
  vec3 p = aSeed.xyz*box + steady*uTime - anchor - centre;
  p = mod(p, box) - box*0.5 + centre;
  float amount = step(fract(aSeed.w*13.7), uRain);
  // no rain below decks or inside the deckhouse
  vec3 sl = (uShipInv*vec4(p,1.0)).xyz;
  vec2 huv = (sl.xy - uHullLUTXf.xy)/uHullLUTXf.zw;
  float hb = (huv.x>0.0&&huv.x<1.0&&huv.y>0.0&&huv.y<1.0) ? textureLod(uHullLUT, huv, 0.0).r : -10.0;
  float deckTop = sl.x < -16.0 ? 4.4 + pow(max(-sl.x,0.0)/32.5, 2.0)*0.6 : (sl.x > 20.6 ? 4.2 : 2.35);
  if(hb > 0.0 && abs(sl.z) < hb - 0.05 && sl.y < deckTop) amount = 0.0;
  if(sl.x > 2.3 && sl.x < 7.7 && abs(sl.z) < 2.35 && sl.y < 4.6) amount = 0.0;
  if(p.y < 0.0) amount *= 0.35;
  vec3 toCam = cameraPosition - p; float dist = length(toCam); vec3 f = toCam/max(dist,1e-3);
  vec3 axis = normalize(vel); vec3 right = normalize(cross(axis, f));
  float px = dist*uPixelAngle; float w = max(0.0016, px*0.62); float cover = min(1.0, 0.0016/(px*0.62));
  float len = length(vel)*(1.0/85.0)*(0.7+0.6*aSeed.y);
  vec3 wp = p + right*position.x*w + axis*position.y*len*0.5;
  vWorld = wp; vC = position.xy;
  vAlpha = amount*mix(0.20, 1.0, cover)*0.62*smoothstep(0.55, 2.2, dist)*(1.0-smoothstep(17.0, 23.0, dist));
  gl_Position = vAlpha > 0.001 ? projectionMatrix*viewMatrix*vec4(wp,1.0) : vec4(2.0,2.0,2.0,1.0);
}`;
const FS_RAIN = () => GLSL_PREC + GLSL_PLIGHT + GLSL_AIRLIGHT + `
in vec3 vWorld; in vec2 vC; in float vAlpha; out vec4 o; uniform vec3 uCamPos;
void main(){
  float a = vAlpha*(1.0-abs(vC.x))*smoothstep(1.0, 0.35, abs(vC.y));
  if(a < 0.002) discard;
  vec3 rd = normalize(vWorld - uCamPos);
  vec3 col = speckLight(vWorld, rd, 0.7)*2.6 + uBoltLight*0.42 + shIrradiance(vec3(0.0,1.0,0.0))*0.35;
  o = vec4(col*a, a*0.55);
}`;

// splashes where drops strike the planking
const VS_SPLASH = GLSL_PREC + GLSL_COMMON + `
in vec3 position; in vec3 aBase; in vec4 aSeed;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uTime, uRain, uPixelAngle;
out vec3 vWorld; out vec2 vC; out float vAlpha;
void main(){
  float per = 0.22 + aSeed.x*0.35; float c = floor((uTime + aSeed.y*per)/per); float a = fract((uTime + aSeed.y*per)/per);
  vec3 h = hash33(vec3(aSeed.zw*41.0, c));
  vec3 local = aBase + vec3((h.x-0.5)*1.1, 0.012, (h.y-0.5)*0.8);
  vec3 P = (modelMatrix*vec4(local,1.0)).xyz;
  vec3 f = normalize(cameraPosition - P); vec3 right = normalize(cross(vec3(0.0,1.0,0.0), f));
  float dist = length(cameraPosition - P);
  float size = 0.018 + 0.035*a;
  vec3 wp = P + right*position.x*size + vec3(0.0,1.0,0.0)*(position.y*0.5+0.5)*size*0.85*(1.0-a*0.5);
  vWorld = wp; vC = vec2(position.x, position.y*0.5+0.5);
  vAlpha = step(h.z, uRain*0.9)*(1.0-a)*(1.0-a)*0.55*(1.0-smoothstep(24.0, 40.0, dist));
  gl_Position = vAlpha > 0.001 ? projectionMatrix*viewMatrix*vec4(wp,1.0) : vec4(2.0,2.0,2.0,1.0);
}`;
const FS_SPLASH = () => GLSL_PREC + GLSL_PLIGHT + GLSL_AIRLIGHT + `
in vec3 vWorld; in vec2 vC; in float vAlpha; out vec4 o; uniform vec3 uCamPos;
void main(){
  // a little crown of thrown droplets
  float x = abs(vC.x), y = vC.y;
  float crown = smoothstep(0.16, 0.0, abs(y - (0.15 + 0.75*x*x)))*(1.0-smoothstep(0.7,1.0,x)) + smoothstep(0.12,0.0,length(vec2(x-0.55, y-0.78)));
  float a = vAlpha*clamp(crown,0.0,1.0); if(a < 0.003) discard;
  vec3 col = speckLight(vWorld, normalize(vWorld-uCamPos), 0.55)*1.3;
  o = vec4(col*a, a);
}`;

// drips, streams, steam, smoke, bubbles and drifting motes
const VS_MOTE = GLSL_PREC + GLSL_COMMON + `
in vec3 position; in vec3 aBase; in vec4 aSeed; in vec4 aKind;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform float uTime, uPixelAngle, uDrip, uPour, uWindSpeed, uSteam, uUnder, uShipSpeed; uniform vec2 uWindDir, uOceanOrigin; uniform mat4 uShipInv;
out vec3 vWorld; out vec2 vC; out float vAlpha; out float vType; out float vSeed;
void main(){
  int kind = int(aKind.x + 0.5);   // 0 drip, 1 scupper stream, 2 steam, 3 funnel smoke, 4 wake bubble, 5 marine snow
  vec3 P = vec3(0.0); float size = 0.01, alpha = 0.0, stretch = 0.0, a = 0.0; vec3 axis = vec3(0.0,1.0,0.0);
  if(kind == 0){
    float per = 1.1 + aSeed.x*3.4; a = mod(uTime + aSeed.y*per, per);
    float hang = per - 0.55;
    float fall = max(a - hang, 0.0);
    vec3 b = (modelMatrix*vec4(aBase,1.0)).xyz;
    P = b + vec3(0.0, -4.9*fall*fall - 0.012, 0.0) + vec3(uWindDir.x, 0.0, uWindDir.y)*fall*fall*uWindSpeed*0.12*aKind.y;
    size = 0.0048*(0.5 + 0.5*smoothstep(0.0, hang, min(a,hang)));
    stretch = fall*9.81*0.012;
    alpha = step(aSeed.z, uDrip)*0.85*(1.0-smoothstep(0.45, 0.55, fall));
  } else if(kind == 1){
    float life = 0.75; a = mod(uTime + aSeed.x*life, life);
    float side = aKind.y;
    vec3 b = (modelMatrix*vec4(aBase,1.0)).xyz;
    vec3 outw = mat3(modelMatrix)*vec3(0.0, 0.0, side);
    float flow = uPour*(0.55 + 0.45*sin(uTime*2.3 + aBase.x*1.7));
    vec3 v0 = outw*(0.7 + 1.9*aSeed.y)*(0.5+flow) + vec3((aSeed.z-0.5)*0.8, -0.2, 0.0);
    P = b + v0*a + vec3(0.0,-4.9*a*a,0.0) + vec3((aSeed.w-0.5)*0.55, 0.0, (aSeed.z-0.5)*0.12)*(0.3+a);
    size = 0.016 + 0.07*a*aSeed.w;
    axis = normalize(v0 + vec3(0.0,-9.81*a,0.0)); stretch = 0.05 + 0.12*a;
    alpha = step(aSeed.y*0.8, flow)*0.6*(1.0 - smoothstep(0.45, 0.75, a))*step(0.02, uPour);
  } else if(kind == 2 || kind == 3){
    float life = kind==2 ? 1.8 : 5.0; a = mod(uTime + aSeed.x*life, life);
    vec3 b = (modelMatrix*vec4(aBase,1.0)).xyz;
    vec3 drift = kind==2 ? vec3(0.02*sin(uTime*1.7+aSeed.y*9.0), 0.0, 0.015*sin(uTime*2.3+aSeed.z*7.0)) : vec3(uWindDir.x,0.0,uWindDir.y)*uWindSpeed*0.55 - vec3(uShipSpeed*0.6,0.0,0.0);
    float rise = kind==2 ? 0.34*a : 0.75*a*(1.0 - a*0.06);
    P = b + drift*a*(kind==2?1.0:0.9) + vec3((aSeed.y-0.5)*0.05*a, rise, (aSeed.z-0.5)*0.05*a);
    size = kind==2 ? 0.012 + 0.07*a : 0.12 + 0.42*a;
    alpha = uSteam*(kind==2 ? 0.16 : 0.05)*smoothstep(0.0, 0.14, a)*(1.0-smoothstep(life*0.35, life, a));
  } else if(kind == 4){
    float life = 3.5; a = mod(uTime + aSeed.x*life, life);
    float cycle = floor((uTime + aSeed.x*life)/life); vec3 h = hash33(vec3(aSeed.yz*33.0, cycle));
    vec3 b = (modelMatrix*vec4(aBase + vec3((h.x-0.5)*3.0, (h.y-0.5)*1.2, (h.z-0.5)*1.4),1.0)).xyz;
    P = b + vec3(-uShipSpeed*a*0.8, 0.35*a + 0.1*sin(a*7.0 + h.x*9.0), 0.25*sin(a*3.0+h.y*8.0) + (h.z-0.5)*a);
    size = 0.006 + 0.026*pow(h.y, 3.0) + a*0.003;
    alpha = uUnder*0.7*smoothstep(0.0,0.2,a)*(1.0-smoothstep(2.2, 3.5, a))*step(P.y, -0.35);
  } else {
    vec3 box = vec3(14.0, 8.0, 14.0);
    vec3 q = aSeed.xyz*box + vec3(0.05,-0.03,0.04)*uTime - vec3(uOceanOrigin.x, 0.0, uOceanOrigin.y) - cameraPosition;
    P = mod(q, box) - box*0.5 + cameraPosition + vec3(sin(uTime*0.7 + aSeed.w*20.0)*0.04, sin(uTime*0.9+aSeed.x*30.0)*0.04, 0.0);
    size = 0.0028 + 0.006*aSeed.w;
    alpha = uUnder*0.40*step(P.y, -0.45);
  }
  vec3 toCam = cameraPosition - P; float dist = length(toCam); vec3 f = toCam/max(dist,1e-3);
  if(alpha <= 0.001 || dist < 0.18){ gl_Position = vec4(2.0,2.0,2.0,1.0); vWorld=P; vC=vec2(0.0); vAlpha=0.0; vType=0.0; vSeed=0.0; return; }
  float px = dist*uPixelAngle;
  vec3 up_, right_;
  if(stretch > 0.0){ vec3 ax = axis - f*dot(axis,f); float l = length(ax); up_ = l>1e-3?ax/l:vec3(0.0,1.0,0.0); right_ = normalize(cross(up_, f)); }
  else { right_ = normalize(cross(vec3(0.0,1.0,0.0), f)); up_ = cross(f, right_); }
  float w = max(size, px*0.7); float cover = min(1.0, size/(px*0.7));
  vec3 wp = P + right_*position.x*w + up_*position.y*(w + stretch);
  vWorld = wp; vC = position.xy; vAlpha = alpha*mix(0.3,1.0,cover); vType = float(kind); vSeed = aSeed.w*19.0 + a*0.2;
  gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0);
}`;
const FS_MOTE = () => GLSL_PREC + GLSL_PLIGHT + GLSL_AIRLIGHT + `
in vec3 vWorld; in vec2 vC; in float vAlpha; in float vType; in float vSeed; out vec4 o;
uniform vec3 uCamPos; uniform sampler2D uNoiseTex; uniform float uMoteRoom; uniform vec3 uRoomAmb[8];
void main(){
  float r = length(vC); if(r > 1.0) discard;
  int k = int(vType + 0.5); float a = vAlpha;
  if(k==2 || k==3){ float n = textureLod(uNoiseTex, vC*0.21 + vSeed*0.17, 0.0).g; a *= smoothstep(1.0, 0.1, r + (0.55-n)*1.4); }
  else if(k==4){ a *= smoothstep(1.0, 0.82, r)*(0.25 + 0.75*smoothstep(0.35, 0.92, r) + smoothstep(0.3,0.0,length(vC - vec2(-0.3,0.4)))); }
  else a *= smoothstep(1.0, 0.3, r);
  if(a < 0.002) discard;
  vec3 rd = normalize(vWorld - uCamPos);
  vec3 col;
  if(k==2) col = uMoteRoom > 0.5 ? uRoomAmb[int(uMoteRoom+0.5)]*1.1 + vec3(0.016,0.011,0.007) : speckLight(vWorld, rd, 0.5);
  else if(k==3) col = speckLight(vWorld, rd, 0.45)*0.72;
  else if(k>=4) col = (shIrradiance(vec3(0.0,1.0,0.0))*0.16 + uKeyColor*0.035)*vec3(0.45,0.85,0.90)*exp(min(vWorld.y,0.0)*0.09);
  else col = speckLight(vWorld, rd, 0.72)*1.25;
  if(k < 4 && uMoteRoom < 0.5) col = forwardFog(col, vWorld, uCamPos, 1.0);
  o = vec4(col*a, a*(k==3 ? 1.0 : 0.85));
}`;

// ---------------- glass ----------------------------------------------------
const VS_GLASS = GLSL_PREC + `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aux; in vec3 tint;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vWorld; out vec3 vN; out vec2 vUv; out vec4 vAux; out vec3 vTint; out vec3 vObj; out vec3 vObjN;
void main(){ vec4 w = modelMatrix*vec4(position,1.0); vWorld = w.xyz; vN = mat3(modelMatrix)*normal; vUv = uv; vAux = aux; vTint = tint; vObj = position; vObjN = normal; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FS_GLASS = () => GLSL_PREC + GLSL_PLIGHT + `
in vec3 vWorld; in vec3 vN; in vec2 vUv; in vec4 vAux; in vec3 vTint; in vec3 vObj; in vec3 vObjN; out vec4 o;
uniform sampler2D uSceneBehind, uNoiseTex; uniform vec2 uViewport; uniform vec3 uCamPos, uKeyDir, uKeyColor, uBoltLight; uniform float uTime, uRain, uWet;
uniform vec3 uRoomAmb[8], uEmit[12]; uniform float uCamRoom;
// water on a vertical pane: beads that sit and rivulets that run
vec3 dropField(vec2 uv, float amount){
  vec2 off = vec2(0.0); float cover = 0.0;
  for(int L=0; L<2; L++){
    float cell = L==0 ? 0.034 : 0.017;
    vec2 g = uv/cell; vec2 id = floor(g);
    vec3 h = hash33(vec3(id, float(L)));
    if(h.z < amount*0.75){
      vec2 c = id + 0.25 + 0.5*h.xy; vec2 d = g - c; float R = 0.18 + 0.22*hash12(id+3.0);
      float r = length(d*vec2(1.0,0.86))/R;
      if(r < 1.0){ off += -d*0.9; cover = max(cover, 1.0-smoothstep(0.7,1.0,r)); }
    }
  }
  float lane = floor(uv.x/0.062); vec3 h = hash33(vec3(lane, 7.0, 1.0));
  float speed = 0.10 + 0.35*h.x; float head = fract(uTime*speed*0.9 + h.y)*1.5;
  float x = (uv.x/0.062 - lane - 0.5) + 0.18*sin(uv.y*34.0 + lane*3.0) + 0.09*sin(uv.y*91.0+lane);
  float yfall = 1.0 - uv.y;
  if(h.z < amount){
    float trail = smoothstep(0.10, 0.02, abs(x))*step(yfall, head)*exp(-(head-yfall)*3.2);
    float drop = 1.0 - smoothstep(0.7, 1.0, length(vec2(x/0.22, (yfall-head)/0.035)));
    off += vec2(-x*0.9, (yfall-head)*6.0)*max(drop, trail*0.5); cover = max(cover, max(drop, trail*0.7));
  }
  return vec3(off, cover);
}
void main(){
  vec3 V = normalize(uCamPos - vWorld); vec3 N = normalize(vN); if(dot(N,V) < 0.0) N = -N;
  int kind = int(vAux.x+0.5); int room = int(vAux.y+0.5);
  vec2 suv = gl_FragCoord.xy/uViewport;
  // old crown glass is never quite flat
  vec2 wav = vec2(textureLod(uNoiseTex, vUv*0.9, 0.0).g, textureLod(uNoiseTex, vUv*0.9+0.37, 0.0).g) - 0.5;
  vec2 off = wav*(kind==1 ? 0.020 : 0.0045);
  float cover = 0.0;
  bool outsidePane = room == 0 && kind != 2;
  float rainAmt = outsidePane ? clamp(uRain*1.1 + max(uWet-0.75,0.0)*0.8, 0.0, 1.0) : 0.0;
  if(rainAmt > 0.02){ vec3 df = dropField(vUv, rainAmt); off += df.xy*0.016; cover = df.z; }
  vec3 behind = textureLod(uSceneBehind, clamp(suv + off, 0.001, 0.999), 0.0).rgb;
  float cosi = clamp(abs(dot(N,V)), 0.0, 1.0);
  float F = 0.04 + 0.96*pow(1.0-cosi, 5.0);
  if(kind==1) F = 0.04 + 0.9*pow(1.0-cosi, 2.6);
  vec3 R = reflect(-V, N);
  vec3 refl = uCamRoom > 0.5 ? uRoomAmb[int(uCamRoom+0.5)]*0.55*(0.4+0.6*max(R.y,0.0)) : envRadiance(R, 0.06);
  vec3 col = behind*mix(vec3(1.0), vTint, kind==1 ? 0.55 : 0.28)*(1.0-F) + refl*F;
  // glints from lamps
  for(int i=0;i<uNumLights;i++){
    vec3 d = uLightPos[i].xyz - vWorld; float d2 = dot(d,d); if(d2 > 36.0) continue;
    vec3 H = normalize(V + d*inversesqrt(d2));
    col += uLightCol[i].rgb*lightAtten(d2, 0.2, uLightPos[i].w)*pow(max(dot(N,H),0.0), kind==1 ? 140.0 : 420.0)*(kind==1?1.6:0.7);
  }
  col += uKeyColor*pow(max(dot(R,uKeyDir),0.0), 600.0)*0.5*(uCamRoom > 0.5 ? 0.0 : 1.0);
  col += cover*(shIrradiance(R)*0.025 + uBoltLight*0.05);
  if(kind == 3){
    // diamond leading
    vec2 q = vec2(vUv.x + vUv.y, vUv.x - vUv.y)/0.168;
    vec2 d = abs(fract(q)-0.5);
    float w = 0.5 - 0.030;
    float fw = fwidth(q.x)+1e-4;
    float lead = max(smoothstep(w-fw, w+fw, d.x), smoothstep(w-fw, w+fw, d.y));
    // each quarry sits at its own slight angle and catches the light differently
    vec2 cell = floor(q);
    col *= 0.90 + 0.2*hash12(cell);
    // from outside after dark the cabin glows through
    vec3 sl = (uShipInv*vec4(uCamPos,1.0)).xyz;
    if(sl.x < -30.9){ float shade = 0.55 + 0.7*textureLod(uNoiseTex, vObj.zy*0.21, 0.0).g; col += uEmit[6]*0.30*shade*(0.8+0.4*hash12(cell+5.0)); }
    col = mix(col, vec3(0.012,0.012,0.013)*(1.0 + 3.0*F), lead);
  }
  if(kind == 2){ col = mix(behind*vec3(0.5,0.86,0.8), refl, F*0.8) + uEmit[9] + shIrradiance(vec3(0.0,1.0,0.0))*vec3(0.008,0.022,0.020); }
  o = vec4(max(col, vec3(0.0)), 1.0);
}`;

// ---------------- green water and standing water on deck ---------------------
const VS_DECKWATER = GLSL_PREC + GLSL_COMMON + `
in vec3 position; in vec2 uv; in vec2 aEdge;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime, uPool, uRollAngle, uPitchAngle; uniform vec4 uGreen[4]; uniform sampler2D uNoiseTex;
out vec3 vWorld; out vec3 vObj; out float vDepth; out float vFoam;
float waterDepth(vec3 p, out float foam){
  foam = 0.0; float d = 0.0;
  // water lying on the deck seeks the low side as she rolls and pitches
  float low = p.z*sin(uRollAngle) - (p.x - 2.0)*sin(uPitchAngle)*0.45 - (p.y - 2.35)*0.35;
  float slosh = textureLod(uNoiseTex, p.xz*0.045 + vec2(uTime*0.07, uTime*0.031), 0.0).r - 0.5;
  d += max(0.0, uPool*(0.02 + low*0.34 + slosh*0.11));
  for(int i=0;i<4;i++){
    vec4 g = uGreen[i]; float a = g.x;
    if(g.y <= 0.0 || a < 0.0 || a > 7.0) continue;
    float front = 30.5 - 9.5*a*exp(-a*0.10) - 1.2*(textureLod(uNoiseTex, vec2(p.z*0.09, g.w), 0.0).g - 0.5)*4.0;
    float behind = p.x - front;
    if(behind > -0.2){
      float head = smoothstep(-0.2, 0.9, behind);
      float body = exp(-max(behind - 1.5, 0.0)/8.5);
      float h = g.y*head*body*exp(-a/2.3)*(0.62 + 0.75*textureLod(uNoiseTex, p.xz*0.12 + vec2(a*0.55, g.w), 0.0).g);
      d += h*0.62;
      foam += exp(-pow((behind - 0.9)/1.6, 2.0))*g.y*exp(-a/2.8)*1.5 + h*0.8;
    }
  }
  return d;
}
void main(){
  float foam; float d = waterDepth(position, foam);
  d *= aEdge.x;
  vec3 p = position + vec3(0.0, d - 0.015, 0.0);
  vec4 w = modelMatrix*vec4(p,1.0); vWorld = w.xyz; vObj = p; vDepth = d; vFoam = foam;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FS_DECKWATER = () => GLSL_PREC + GLSL_PLIGHT + `
in vec3 vWorld; in vec3 vObj; in float vDepth; in float vFoam; out vec4 o;
uniform sampler2D uSceneBehind, uFoamTex, uNoiseTex, uRippleTex; uniform vec2 uViewport; uniform vec3 uCamPos, uKeyDir, uKeyColor, uBoltLight, uBoltDir; uniform float uTime, uSubSample; uniform mat4 uShipMat;
void main(){
  if(vDepth < 0.006) discard;
  vec2 q = vObj.xz;
  vec4 r1 = texture(uRippleTex, q/1.7 + vec2(uTime*0.9, uTime*0.13)), r2 = texture(uRippleTex, q/0.67 - vec2(uTime*0.55, -uTime*0.21));
  vec3 gn = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if(gn.y < 0.0) gn = -gn;
  vec4 r3 = texture(uRippleTex, q/3.9 + vec2(uTime*1.7, -uTime*0.4));
  vec3 N = normalize(gn + vec3(r1.x + r2.x*0.7 + r3.x*(0.8 + 1.6*vFoam), 0.0, r1.y + r2.y*0.7 + r3.y*(0.8 + 1.6*vFoam))*0.2);
  vec3 V = normalize(uCamPos - vWorld); if(dot(N,V) < 0.03) N = normalize(N + V*(0.03-dot(N,V)));
  float F = 0.02 + 0.98*pow(1.0 - clamp(dot(N,V),0.0,1.0), 5.0);
  vec2 suv = gl_FragCoord.xy/uViewport;
  vec3 behind = textureLod(uSceneBehind, clamp(suv + N.xz*0.018, 0.001, 0.999), 0.0).rgb;
  vec3 Ta = exp(-vec3(1.5,0.52,0.46)*vDepth*3.6);
  vec3 amb = shIrradiance(vec3(0.0,1.0,0.0));
  vec3 body = (amb + uKeyColor*0.5)*vec3(0.012,0.05,0.05)/PI*2.0;
  vec3 col = behind*Ta + body*(1.0-Ta);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  col = mix(col, envRadiance(R, 0.04), F);
  float cs = cloudShadowAt(vWorld, uKeyDir);
  vec3 H = normalize(V + uKeyDir); col += uKeyColor*cs*pow(max(dot(N,H),0.0), 380.0)*2.2*F*4.0;
  for(int i=0;i<uNumLights;i++){
    if(uLightMeta[i].x > 0.5) continue;
    vec3 d = uLightPos[i].xyz - vWorld; float d2 = dot(d,d); float rg = uLightPos[i].w; if(d2 > rg*rg) continue;
    vec3 L = d*inversesqrt(d2); vec3 E = uLightCol[i].rgb*lightMask(i,-d)*lightAtten(d2, uLightMeta[i].z, rg);
    col += E*pow(max(dot(N, normalize(V+L)),0.0), 220.0)*0.9 + E*vec3(0.0008,0.0021,0.0022);
  }
  vec4 la = texture(uFoamTex, q/2.6 + vec2(uTime*0.55, 0.0)), lb = texture(uFoamTex, q/0.95 + vec2(uTime*0.9, uTime*0.07));
  float lace = la.r*0.55 + lb.g*0.45;
  float rafts = textureLod(uNoiseTex, q*0.19 + vec2(uTime*0.34, uTime*0.05), 0.0).g*0.65 + textureLod(uNoiseTex, q*0.61 + vec2(uTime*0.62, -uTime*0.11), 0.0).r*0.35;
  float cov = clamp(vFoam*0.7*smoothstep(0.36, 0.66, rafts)*1.7 + (1.0-smoothstep(0.01, 0.06, vDepth))*0.2, 0.0, 0.78);
  float foam = smoothstep(1.08 - cov, 1.34 - cov, lace)*smoothstep(0.0, 0.15, cov)*0.92;
  vec3 foamC = (amb + uKeyColor*cs*(0.3+0.6*max(uKeyDir.y,0.0)) + uBoltLight*0.5)*0.52/PI*(0.6+0.55*lb.g)*(0.7 + 0.6*la.r);
  for(int i=0;i<uNumLights;i++){ if(uLightMeta[i].x > 0.5) continue; vec3 d = uLightPos[i].xyz - vWorld; float d2 = dot(d,d); float rg = uLightPos[i].w; if(d2 > rg*rg) continue; foamC += uLightCol[i].rgb*lightMask(i,-d)*lightAtten(d2, uLightMeta[i].z, rg)*0.05; }
  col = mix(col, foamC, foam);
  col = forwardFog(col, vWorld, uCamPos, 1.0);
  float a = smoothstep(0.006, 0.035, vDepth);
  o = vec4(col*a, a);
}`;

// ---------------- lightning ------------------------------------------------
function boltSegments(seed) {
  const rnd = mulberry32(seed * 7919);
  const segs = [];
  const branch = (a, b, width, depth, disp) => {
    let pts = [a, b];
    for (let it = 0; it < (depth === 0 ? 7 : 5); it++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1], len = p.distanceTo(q);
        const m = V3().lerpVectors(p, q, 0.4 + 0.2 * rnd());
        m.x += (rnd() - 0.5) * len * disp; m.z += (rnd() - 0.5) * len * disp; m.y += (rnd() - 0.5) * len * disp * 0.4;
        out.push(m, q);
      }
      pts = out;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / pts.length;
      segs.push([pts[i], pts[i + 1], width * (1 - t * (depth === 0 ? 0.25 : 0.8)), depth]);
      if (depth < 2 && rnd() < (depth === 0 ? 0.045 : 0.03)) {
        const p = pts[i];
        const end = p.clone().add(V3((rnd() - 0.5) * 340, -(40 + rnd() * 240), (rnd() - 0.5) * 340).multiplyScalar(depth === 0 ? 1 : 0.5));
        if (end.y > 8) branch(p, end, width * 0.38, depth + 1, 0.62);
      }
    }
  };
  branch(V3((rnd() - 0.5) * 140, 620 + rnd() * 80, (rnd() - 0.5) * 140), V3(0, 0, 0), 1.0, 0, 0.46);
  return segs;
}
const VS_BOLT = GLSL_PREC + `
in vec3 position; in vec4 iA; in vec4 iB; in vec4 iM;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uPixelAngle;
out float vAcross; out float vCore; out float vDepth;
void main(){
  vec3 A = (modelMatrix*vec4(iA.xyz,1.0)).xyz, B = (modelMatrix*vec4(iB.xyz,1.0)).xyz;
  vec3 axis = normalize(B-A); vec3 P = mix(A,B,position.y); float dist = length(cameraPosition-P);
  vec3 side = normalize(cross(axis, normalize(cameraPosition-P)));
  float core = max(iA.w*0.55, dist*uPixelAngle*0.75*iA.w);
  float halo = core*9.0;
  P += side*position.x*halo + axis*(position.y*2.0-1.0)*core*0.6;
  vAcross = position.x; vCore = core/halo; vDepth = iM.x;
  gl_Position = projectionMatrix*viewMatrix*vec4(P,1.0);
}`;
const FS_BOLT = GLSL_PREC + `
in float vAcross; in float vCore; in float vDepth; out vec4 o; uniform float uBoltFlash;
void main(){
  float x = abs(vAcross);
  float core = 1.0 - smoothstep(vCore*0.55, vCore*1.5, x);
  float glow = exp(-x*x*22.0)*0.045 + exp(-x*x*90.0)*0.11;
  float k = vDepth < 0.5 ? 1.0 : (vDepth < 1.5 ? 0.42 : 0.2);
  vec3 col = (vec3(0.93,0.95,1.0)*core*9.0 + vec3(0.42,0.50,1.0)*glow*5.0)*uBoltFlash*k;
  o = vec4(col, 0.0);
}`;

class FX {
  constructor(app) { this.app = app; this.world = app.world; }

  makeInstanced(count, attrs, vs, fs, o = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(attrs[k][0], attrs[k][1]));
    g.instanceCount = count;
    const uniforms = autoUniforms(vs + fs, Object.assign({}, this.shared, o.uniforms || {}));
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, depthTest: o.depthTest !== false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = o.order || 5;
    mesh.matrixAutoUpdate = false;
    (o.parent || this.world.fx).add(mesh);
    return mesh;
  }

  build() {
    this.shared = {
      uShipSpeed: { value: 0 }, uShipYaw: { value: 0 }, uEmitBow: { value: 0 }, uSpindrift: { value: 0 },
      uBurst: { value: vec4Array(12) }, uBurstP: { value: vec4Array(12) }, uDrip: { value: 0 }, uPour: { value: 0 }, uSteam: { value: 1 }, uUnder: { value: 0 },
      uNearFar: { value: new THREE.Vector2(0.12, 60000) }, uCamRoom: { value: 0 }, uMoteRoom: { value: 0 },
      uPool: { value: 0 }, uRollAngle: { value: 0 }, uPitchAngle: { value: 0 }, uGreen: { value: vec4Array(4) }, uBoltFlash: { value: 0 },
    };
    const rnd = mulberry32(90210);
    const rand4 = n => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
    // ---- spray ------------------------------------------------------------
    {
      const bowN = 9000, bowM = 420, burstD = 22000, burstM = 1300, drift = 9000, driftM = 1100;
      const n = bowN + bowM + burstD + burstM + drift + driftM;
      const kind = new Float32Array(n * 4);
      let i = 0;
      const put = (count, group, type, slots) => { for (let k = 0; k < count; k++, i++) kind.set([group, type, slots ? k % slots : 0, 0], i * 4); };
      put(bowN, 0, 0); put(bowM, 0, 1); put(burstD, 1, 0, 12); put(burstM, 1, 1, 12); put(drift, 2, 0); put(driftM, 2, 1);
      this.spray = this.makeInstanced(n, { aSeed: [rand4(n), 4], aKind: [kind, 4] }, VS_SPRAY, FS_SPRAY(), { order: 6 });
    }
    // ---- rain ------------------------------------------------------------
    this.rain = this.makeInstanced(46000, { aSeed: [rand4(46000), 4] }, VS_RAIN, FS_RAIN(), { order: 7 });
    {
      const bases = [];
      for (let i = 0; i < 2600; i++) {
        const x = -31 + rnd() * 62, z = (rnd() * 2 - 1) * Math.max(hullHalf(x, deckAt(x)) - 0.5, 0.2);
        if (x > 2.2 && x < 7.8 && Math.abs(z) < 2.4) { bases.push(x, sheerY(x) + 2.28, z); continue; }
        bases.push(x, walkDeckY(x, z), z);
      }
      const n = bases.length / 3;
      this.splash = this.makeInstanced(n, { aBase: [new Float32Array(bases), 3], aSeed: [rand4(n), 4] }, VS_SPLASH, FS_SPLASH(), { parent: this.world.shipFx, order: 4 });
    }
    // ---- drips, scupper streams, steam, smoke, bubbles, motes --------------
    {
      const base = [], kind = [];
      const R = this.app.ship.rig.R;
      // drips gather along the undersides of ropes, spars and sail feet
      const lines = R.ropes.filter(r => !r.dynamic && (r.kind === 'standing' || r.kind === 'ratline'));
      for (let i = 0; i < 2400; i++) {
        const r = lines[(rnd() * lines.length) | 0], k = (rnd() * (r.nodes.length - 1)) | 0;
        const p = V3().lerpVectors(R.P(r.nodes[k]), R.P(r.nodes[k + 1]), rnd());
        if (p.y < 4.5 && rnd() < 0.7) p.y += 6;
        base.push(p.x, p.y, p.z); kind.push(0, 1, 0, 0);
      }
      for (const Y of YARDS) if (Y.lvl < 2) for (let i = 0; i < 60; i++) { const u = rnd() * 1.8 - 0.9; base.push(mastXAt(Y.mast, Y.yH, Y.sec) + 0.5, Y.lvl === 0 ? SQUARE_SAILS.find(q => q.id === Y.id).clewY + 0.4 : Y.yL - 0.4, u * Y.L / 2); kind.push(0, 1, 0, 0); }
      // oilskins dripping onto the fo'c'sle sole
      for (const [x, z] of [[28.5, -0.62], [28.5, 0.12], [28.52, 0.95], [20.95, -2.25], [20.95, 2.22]]) for (let i = 0; i < 5; i++) { base.push(x + (rnd() - 0.5) * 0.1, focsFloor(x) + 0.66 + rnd() * 0.07, z + (rnd() - 0.5) * 0.34); kind.push(0, 0, 0, 0); }
      // water jetting from the freeing ports and scuppers
      for (const side of [-1, 1]) {
        for (let k = 0; k < 7; k++) { const x = -12.4 + k * 4.85, y = sheerY(x) + 0.1; for (let i = 0; i < 90; i++) { base.push(x + (rnd() - 0.5) * 0.7, y + rnd() * 0.09, side * (hullHalf(x, y) + 0.07)); kind.push(1, side, 0, 0); } }
        for (let x = -14.6; x < 19.5; x += 3.9) { const y = sheerY(x) - 0.05; for (let i = 0; i < 14; i++) { base.push(x, y, side * (hullHalf(x, y) + 0.1)); kind.push(1, side, 0, 0); } }
      }
      // kettle steam, the pot, the galley funnel
      const ks = this.app.interior.kettleSpout;
      for (let i = 0; i < 46; i++) { base.push(ks.x, ks.y, ks.z); kind.push(2, 0, 0, 0); }
      for (let i = 0; i < 20; i++) { base.push(6.75, ks.y + 0.1, -0.48); kind.push(2, 0, 0, 0); }
      for (let i = 0; i < 60; i++) { base.push(6.46, sheerY(6.7) + 3.46, 0.95); kind.push(3, 0, 0, 0); }
      for (let i = 0; i < 1800; i++) { const side = i % 2 ? 1 : -1; if (i < 1100) base.push(-29.6 - rnd() * 3.0, -1.2 - rnd() * 2.6, side * rnd() * 0.5); else { const x = -26 + rnd() * 52; base.push(x, -0.7 - rnd() * 0.9, side * (hullHalf(x, -1) + 0.12 + rnd() * 0.4)); } kind.push(4, 0, 0, 0); }
      for (let i = 0; i < 2600; i++) { base.push(0, 0, 0); kind.push(5, 0, 0, 0); }
      const n = base.length / 3;
      this.motes = this.makeInstanced(n, { aBase: [new Float32Array(base), 3], aSeed: [rand4(n), 4], aKind: [new Float32Array(kind), 4] }, VS_MOTE, FS_MOTE(), { parent: this.world.shipFx, order: 5 });
    }
    // ---- glass -----------------------------------------------------------
    {
      const geo = this.app.ship.glass.g.build();
      const u = autoUniforms(VS_GLASS + FS_GLASS(), this.shared);
      const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_GLASS, fragmentShader: FS_GLASS(), uniforms: u, side: THREE.DoubleSide, transparent: false, depthWrite: false, depthTest: true });
      const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
      this.world.shipFx.add(mesh);
    }
    // ---- green water on deck ----------------------------------------------
    {
      const pos = [], uv = [], edge = [], idx = [];
      const part = (xa, xb, yfn, nx, nz) => {
        const base = pos.length / 3;
        for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
          const x = lerp(xa, xb, i / nx), t = j / nz * 2 - 1, w = Math.max(hullHalf(x, yfn(x, 0)) - 0.2, 0.05), z = t * w;
          pos.push(x, yfn(x, z) + 0.004, z); uv.push(x, z);
          let e = 1;
          for (const o of Object.values(OPENINGS)) if (x > o[0] - 0.25 && x < o[1] + 0.25 && z > o[2] - 0.25 && z < o[3] + 0.25 && Math.abs(yfn(x, z) - walkDeckY((o[0] + o[1]) / 2, (o[2] + o[3]) / 2)) < 1) e = 0;
          if (x > 2.2 && x < 7.8 && Math.abs(z) < 2.4) e = 0;
          edge.push(e, 0);
        }
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      };
      part(POOP_X + 0.1, FOCS_X - 0.1, mainDeckY, 190, 56);
      part(FOCS_X + 0.1, 31.0, focsDeckY, 70, 32);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 2)); g.setIndex(idx);
      const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_DECKWATER, fragmentShader: FS_DECKWATER(), uniforms: autoUniforms(VS_DECKWATER + FS_DECKWATER(), this.shared), side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
      this.deckWater = new THREE.Mesh(g, m); this.deckWater.renderOrder = 3; this.deckWater.frustumCulled = false; this.deckWater.matrixAutoUpdate = false;
      this.world.shipFx.add(this.deckWater);
    }
    // ---- lightning bolts ----------------------------------------------------
    this.bolts = FILM_STRIKES.map(s => this.makeBolt(s.seed));
    this.liveBolts = [201, 317, 433].map(seed => this.makeBolt(seed));
  }

  makeBolt(seed) {
    const segs = boltSegments(seed);
    const buf = makeRopeGeometry(segs.length, false);
    segs.forEach((s, i) => buf.data.set([s[0].x, s[0].y, s[0].z, s[2] * 1.25, s[1].x, s[1].y, s[1].z, s[2], s[3], 0, 0, 0], i * 12));
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_BOLT, fragmentShader: FS_BOLT, uniforms: autoUniforms(VS_BOLT + FS_BOLT, this.shared), side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(buf.g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 0;
    this.world.fx.add(mesh);
    return mesh;
  }

  update(t, W, d, m, cam, room, shipM, track, S) {
    const u = this.shared;
    const wind = W.wind;
    u.uShipSpeed.value = m.speed; u.uShipYaw.value = m.yaw;
    u.uCamRoom.value = room; u.uNearFar.value.set(cam.near, cam.far);
    const emit = smooth(1.8, 6.5, m.speed) * clamp(0.28 + W.spray * 0.5 + Math.max(0, -m.bowVel) * 0.42, 0, 1) * lerp(0.72, 1.0, smooth(10, 18, wind));
    u.uEmitBow.value = emit;
    u.uSpindrift.value = smooth(15, 24, wind);
    // spray bursts from the bow's impacts: anchored where each one happened
    const ev = d.events || (d.film && this.app.director.events);
    const list = [];
    if (ev) {
      for (const s of ev.slams) { const age = t - s.t; if (age >= 0 && age < 4.2) list.push({ age, strength: s.strength, kind: 0, seed: s.t * 17.3, at: s.t, x: 28.6, y: 0.4 }); }
      for (const g of ev.green) { const age = t - g.t; if (age >= -0.05 && age < 3.8) list.push({ age: age + 0.02, strength: g.strength, kind: 1, seed: g.t * 29.1, at: g.t, x: 27.2, y: 3.6 }); }
    }
    const sc = this.app.scenery;
    if (sc && sc.splashes) for (const s of sc.splashes) list.push({ age: s.age, strength: s.strength, kind: 2, seed: s.seed, at: t - s.age, px: s.x, py: s.y, pz: s.z });
    list.sort((a, b) => a.age - b.age);
    for (let i = 0; i < 12; i++) {
      // each particle slot cycles through the events, three slots apiece
      const e = list.length ? list[i % Math.min(list.length, 12)] : null;
      if (!e || (i >= list.length * 4)) { u.uBurst.value[i].set(0, -100, 0, -1); u.uBurstP.value[i].set(0, 0, 0, 0); continue; }
      if (e.kind === 2) { u.uBurst.value[i].set(e.px, e.py, e.pz, e.age); u.uBurstP.value[i].set(e.strength, 0.2, 0, e.seed + i * 11.7); continue; }
      const past = track && d.film ? track.sample(e.at) : m;
      const back = d.film ? past.x - m.x : -m.speed * e.age;
      const o = V3(e.x, e.y, 0);
      if (e.kind === 0) { u.uBurst.value[i].set(back + e.x, Math.max(0.2, past.heave + e.x * Math.sin(past.pitch) * 0.4), (i % 4 - 1.5) * 0.35, e.age); }
      else { o.applyMatrix4(shipM); u.uBurst.value[i].set(o.x, o.y, o.z, e.age); }
      u.uBurstP.value[i].set(e.strength * (1 - 0.1 * Math.floor(i / Math.max(list.length, 1))), e.kind, 0, e.seed + i * 11.7);
    }
    // green water flooding the deck, and the pool that runs about with the roll
    for (let i = 0; i < 4; i++) u.uGreen.value[i].set(-1, 0, 0, 0);
    if (ev) {
      let k = 0;
      for (const g of ev.green) { const age = t - g.t; if (age >= 0 && age < 7 && k < 4) u.uGreen.value[k++].set(age, g.strength, 0, fract(g.t * 0.37)); }
    }
    const storm = smooth(17, 23.5, wind) * smooth(0.35, 0.8, W.rain);
    const after = Math.max(0, 1 - smooth(50, 56, t)) ;
    const pool = Math.max(storm, d.film && t > 46 && t < 56 ? 0.35 * after : 0) * 0.40 + W.rain * 0.08;
    u.uPool.value = pool; u.uRollAngle.value = m.roll; u.uPitchAngle.value = m.pitch;
    u.uPour.value = clamp(storm * 0.75 + (ev ? ev.green.reduce((a, g) => { const age = t - g.t; return a + (age > 0.35 && age < 5 ? g.strength * Math.exp(-(age - 0.35) / 1.6) : 0); }, 0) : 0), 0, 1.3);
    u.uDrip.value = clamp(Math.max((W.wet - 0.3) * 0.9, W.rain * 0.7), 0, 0.85) * (1 - 0.5 * smooth(14, 24, wind));
    u.uSteam.value = 1.0;
    const under = this.app.director.lastUnder;
    u.uUnder.value = cam.position.y < 1.2 && room === 0 ? 1 : 0;
    u.uMoteRoom.value = room === ROOM.GALLEY ? room : 0;
    this.rain.visible = W.rain > 0.015 && room === 0;
    this.spray.visible = room === 0;
    this.splash.visible = W.rain > 0.015 && room === 0;
    this.deckWater.visible = pool > 0.02 || u.uGreen.value[0].y > 0;
    // lightning: the stroke itself, only while it burns
    u.uBoltFlash.value = 0;
    for (const b of this.bolts) b.visible = false;
    for (const b of this.liveBolts) b.visible = false;
    const f = d.flash;
    if (f && f.intensity > 0.03) {
      const mesh = f.live ? this.liveBolts[f.index % 3] : this.bolts[f.index];
      if (mesh) {
        mesh.visible = true;
        mesh.matrix.makeTranslation(f.world.x - m.x, 0, f.world.z - m.z); mesh.matrixWorldNeedsUpdate = true;
        u.uBoltFlash.value = Math.min(f.intensity, 1.2) * 2.2;
      }
    }
  }
}
