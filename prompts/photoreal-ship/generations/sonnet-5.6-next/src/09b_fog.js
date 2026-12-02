// ---------------------------------------------------------------------------
// Atmosphere pass: aerial perspective, fog bank and surface mist, airlight
// halos, lighthouse beam, dust shafts below decks, and the underwater medium
// including a clean waterline when the camera straddles the surface.
// ---------------------------------------------------------------------------
const GLSL_FOGCOMMON = `
uniform vec4 uFog;      // extinction per metre, fog layer height, patchiness, surface mist
float heightTau(float beta, float H, float y0, float ry, float d){
  float a = beta*exp(-max(y0,0.0)/H);
  float k = ry/H;
  if(abs(k*d) < 1e-3) return a*d;
  return a*(1.0 - exp(-clamp(k*d, -6.0, 80.0)))/k;
}
`;

const FS_FOG = GLSL_COMMON + GLSL_ATM + GLSL_SKY + GLSL_SHADOW + GLSL_CLOUDSHADOW + GLSL_LIGHTS + GLSL_IBL + GLSL_FOGCOMMON + GLSL_FOCUS + GLSL_OCEANSAMPLE + `
out vec4 o;
uniform sampler2D uColor, uDepthT, uNoiseTex, uHullLUT, uShafts; uniform vec4 uHullLUTXf;
uniform mat4 uInvViewProj; uniform vec3 uCamPos, uKeyDir, uKeyColor, uBoltDir, uBoltLight;
uniform float uTime, uRain, uWindSpeed; uniform vec2 uWindDir, uOceanOrigin;
uniform vec3 uLHPos, uLHDir; uniform vec4 uLHInfo;   // intensity, half angle (rad), on
uniform vec4 uRoomInfo;                              // camera room, shaft density, dust, underwater possible
uniform vec4 uPrism[12]; uniform int uPrismCount; uniform vec3 uPrismCol;
uniform float uUnderState;                           // 0 above, 1 under, 2 straddling the surface
uniform float uRays, uRayMean, uCloudBaseY;
uniform float uSteps;

vec3 worldAt(float d){ vec4 p = uInvViewProj*vec4(vUv*2.0-1.0, d*2.0-1.0, 1.0); return p.xyz/p.w; }

void main(){
  vec4 base = textureLod(uColor, vUv, 0.0);
  float depth = textureLod(uDepthT, vUv, 0.0).r;
  gl_FragDepth = depth;
  vec3 col = base.rgb;
  vec3 pn = worldAt(0.0);
  vec3 far = worldAt(0.5);
  vec3 dir = normalize(far - uCamPos);
  bool sky = depth >= 1.0;
  float dist = sky ? 60000.0 : length(worldAt(depth) - uCamPos);
  float jit = ign(gl_FragCoord.xy + uSubSample*vec2(59.0,11.0));
  int room = int(uRoomInfo.x + 0.5);

  // ---- is the lens under water at this pixel? --------------------------
  float under = uUnderState > 0.5 ? 1.0 : 0.0;
  float lineW = 0.0;
  if(uUnderState > 1.5){
    float hw = oceanHeightAt(pn.xz);
    under = pn.y < hw ? 1.0 : 0.0;
    float px = max(fwidth(pn.y), 1e-5);
    lineW = 1.0 - smoothstep(1.2, 4.5, abs(pn.y - hw)/px);
    if(under < 0.5){
      if(sky && dir.y < -0.004) under = 1.0;
      else if(!sky && dist < 60.0){ vec3 hp = worldAt(depth); if(hp.y < oceanHeightAt(hp.xz) - 0.12) under = 1.0; }
    }
  }
  if(under > 0.5){
    float dw = min(dist, 160.0);
    vec3 ext = vec3(0.25, 0.052, 0.043);
    vec3 T = exp(-ext*dw);
    vec3 skyUp = shIrradiance(vec3(0.0,1.0,0.0));
    float depthCam = max(-uCamPos.y, 0.0);
    vec3 waterCol = (skyUp*0.55 + uKeyColor*max(uKeyDir.y,0.06)*0.20)*vec3(0.004, 0.040, 0.066);
    float up = clamp(dir.y*0.5+0.5, 0.0, 1.0);
    vec3 ins = waterCol*(0.30 + 1.35*up*up)*exp(-depthCam*0.07);
    col = col*T*1.15 + ins*(1.0 - exp(-dw*0.075));
    // shafts of light fanning down from the moving surface
    vec3 Lr = normalize(vec3(uKeyDir.x/1.333, max(uKeyDir.y,0.15)+0.35, uKeyDir.z/1.333));
    float shaft = 0.0; int N = int(uSteps); float ml = min(dist, 30.0);
    for(int i=0;i<N;i++){
      float s = ml*(float(i)+jit)/float(N);
      vec3 p = uCamPos + dir*s; if(p.y > 0.2) continue;
      vec2 q = p.xz - Lr.xz*(p.y/Lr.y) + uOceanOrigin;
      float a = textureLod(uNoiseTex, q/17.0 + uTime*vec2(0.021,0.013), 0.0).b;
      float b = textureLod(uNoiseTex, q/11.0 - uTime*vec2(0.017,0.026), 0.0).b;
      float c = pow(clamp(1.0 - abs(a-b)*4.2, 0.0, 1.0), 5.0);
      shaft += c*exp(p.y*0.16)*exp(-s*0.085);
    }
    shaft *= ml/float(N);
    float ph = 0.25 + 1.6*pow(max(dot(dir, Lr),0.0), 5.0);
    col += uKeyColor*vec3(0.06,0.30,0.31)*shaft*ph*0.034;
  } else if(room == 0){
    // ---- air ------------------------------------------------------------
    float vis = 3.912/max(uFog.x, 1e-6);
    float fogness = 1.0 - smoothstep(450.0, 9000.0, vis);
    float d = dist;
    float patchM = 1.0;
    if(uFog.z > 0.01){
      float acc = 0.0; float reach = min(d, 420.0);
      for(int i=0;i<5;i++){ float s = reach*(float(i)+jit)/5.0; vec3 p = uCamPos + dir*s; vec2 q = p.xz + uOceanOrigin - uWindDir*uTime*3.0;
        float n = textureLod(uNoiseTex, q/190.0 + vec2(p.y/160.0, -p.y/240.0), 0.0).r*0.6 + textureLod(uNoiseTex, q/61.0 + p.y/47.0, 0.0).g*0.4;
        acc += clamp(1.0 + (n-0.5)*4.2, 0.12, 2.3); }
      patchM = mix(1.0, acc/5.0, uFog.z);
    }
    float tau = heightTau(uFog.x*patchM, uFog.y, uCamPos.y, dir.y, d);
    if(sky) tau = heightTau(uFog.x*patchM, min(uFog.y, 70.0 + 60.0*fogness), uCamPos.y, max(dir.y,0.012), 60000.0)*smoothstep(0.25, 0.95, fogness);
    // wisps of mist lying on the water at dawn
    float mistTau = 0.0;
    if(uFog.w > 0.01){
      float reach = min(d, 900.0);
      for(int i=0;i<10;i++){
        float f = (float(i)+jit)/10.0; float s = reach*f*f;
        float ds = reach*2.0*f/10.0;
        vec3 p = uCamPos + dir*s; if(p.y > 26.0) continue;
        vec2 q = p.xz + uOceanOrigin - uWindDir*uTime*1.4;
        float n = textureLod(uNoiseTex, q/330.0, 0.0).g*0.65 + textureLod(uNoiseTex, q/87.0 + uTime*0.002, 0.0).b*0.35;
        mistTau += smoothstep(0.50, 0.76, n)*exp(-max(p.y,0.0)/2.2)*ds*0.0072*uFog.w*smoothstep(8.0, 90.0, s);
      }
      mistTau += heightTau(0.00022*uFog.w, 16.0, uCamPos.y, sky ? max(dir.y,0.006) : dir.y, min(d, 2200.0));
    }
    vec3 hd = normalize(vec3(dir.x, 0.085, dir.z));
    vec3 horiz = skyEnv(hd, 6.0);
    vec3 amb = shIrradiance(vec3(0.0,1.0,0.0))/PI;
    vec3 fogC = mix(horiz, amb*1.08 + horiz*0.12, fogness);
    float cosS = dot(dir, uKeyDir);
    float csCam = cloudShadowAt(uCamPos + dir*min(d,300.0), uKeyDir);
    vec3 sunS = uKeyColor*(phaseHG(cosS, 0.72)*0.75 + phaseHG(cosS, 0.25)*0.25)*csCam;
    fogC += sunS*fogness*0.55*clamp(uKeyDir.y*6.0+0.2, 0.0, 1.0);
    fogC += uBoltLight*0.012*fogness;
    // deep inside a fog bank the light is scattered so often that it loses its colour
    fogC = mix(fogC, vec3(luma(fogC))*vec3(0.86, 0.97, 1.13), 0.82*fogness);
    if(!sky) fogC *= mix(0.80, 1.0, fogness);
    float T = exp(-tau);
    col = col*T + fogC*(1.0-T);
    if(mistTau > 0.0){
      vec3 mc = amb*0.70 + horiz*0.42 + uKeyColor*(phaseHG(cosS,0.55)*0.35+0.04)*csCam;
      if(!sky) mc *= 0.86;
      float Tm = exp(-mistTau); col = col*Tm + mc*(1.0-Tm);
    }
  }

  if(under < 0.5 && room == 0 && uRays > 0.001){
    float reach = min(dist, 5600.0);
    float cosS = dot(dir, uKeyDir);
    float lobe = phaseHG(cosS, 0.62)*0.85 + 0.015;
    float acc = 0.0; const int RN = 24;
    for(int i=0;i<RN;i++){
      float f = (float(i)+jit)/float(RN); float s = reach*f*f + 20.0; float ds = reach*2.0*f/float(RN);
      vec3 p = uCamPos + dir*s;
      if(p.y > uCloudBaseY) break;
      float lit = cloudShadowAt(p, uKeyDir);
      acc += (lit - uRayMean)*exp(-s/4200.0)*ds*exp(-max(p.y,0.0)/900.0);
    }
    col = max(col + uKeyColor*lobe*acc*uRays*0.000115, col*0.55);
  }
  if(under < 0.5){
    // ---- airlight halos around lamps in fog, spray and rain -------------
    float vis = 3.912/max(uFog.x,1e-6);
    float scatter = uFog.x*(1.0 - smoothstep(2000.0, 14000.0, vis))*1.9 + uRain*0.0030 + 0.00016;
    for(int i=0;i<uNumLights;i++){
      if(uLightMeta[i].w < 0.5) continue;
      float lr = uLightMeta[i].x;
      if(room > 0 && abs(lr - float(room)) > 0.5) continue;
      if(room == 0 && lr > 0.5) continue;
      float sc = room > 0 ? 0.0045 : scatter*uLightMeta[i].w;
      vec3 q = uLightPos[i].xyz - uCamPos; float b = dot(q, dir);
      float h = sqrt(max(dot(q,q) - b*b, 0.0) + uLightMeta[i].z*uLightMeta[i].z*1.5);
      float dd = min(dist, 400.0);
      float integ = (atan((dd - b)/h) + atan(b/h))/h;
      if(integ <= 0.0) continue;
      vec3 pc = uCamPos + dir*clamp(b, 0.0, dd);
      float msk = lightMask(i, pc - uLightPos[i].xyz);
      float rr = uLightPos[i].w*3.0;
      float win = 1.0 - smoothstep(rr*0.5, rr, h);
      float ph = 0.55 + 1.5*pow(clamp(dot(dir, normalize(q))*0.5+0.5,0.0,1.0), 12.0);
      col += uLightCol[i].rgb*integ*sc*msk*win*ph*(1.0/(4.0*PI))*exp(-uFog.x*max(b,0.0)*0.45)*mix(2.4 + 2.6*(1.0 - smoothstep(450.0, 1800.0, vis)), 1.35, smoothstep(0.26, 0.8, uRain));
    }
    // ---- the lighthouse beams sweeping through fog and rain -------------
    if(uLHInfo.z > 0.5){
      float sc = uFog.x*(1.0 - smoothstep(2500.0, 16000.0, vis))*0.8 + uRain*0.0012 + 0.00004;
      vec3 beam = vec3(0.0);
      for(int k=0;k<2;k++){
        vec3 ax = k==0 ? uLHDir : vec3(-uLHDir.x, uLHDir.y, -uLHDir.z);
        vec3 w0 = uCamPos - uLHPos;
        // equi-angular samples about the lantern: dense where a ray passes close to the light, and
        // well behaved even when looking straight up the beam
        float sMax = min(dist, 2600.0);
        float sLamp = -dot(dir, w0);
        float D = max(length(w0 + dir*sLamp), 5.0);
        float tA = atan(-sLamp/D), tB = atan((sMax - sLamp)/D);
        for(int i=0;i<48;i++){
          float th = mix(tA, tB, (float(i)+jit)/48.0);
          float sAt = sLamp + D*tan(th);
          float ds = min(D*(tB - tA)/(48.0*max(cos(th)*cos(th), 1e-4)), 140.0);
          vec3 p = uCamPos + dir*sAt;
          vec3 v = p - uLHPos; float u = dot(v, ax); if(u <= 1.0) continue;
          float radial = length(v - ax*u);
          float ang = radial/(u*uLHInfo.y + 1.5 + 7.0*exp(-u/55.0));   // fog spreads the glare round the lantern
          float f = exp(-ang*ang*1.6);
          if(f < 0.004) continue;
          vec2 q = p.xz + uOceanOrigin - uWindDir*uTime*4.0;
          float n = 0.55 + 0.9*textureLod(uNoiseTex, q/97.0 + p.y/60.0, 0.0).g;
          float ph = 0.35 + 2.2*pow(max(dot(-dir, ax),0.0), 6.0);
          beam += vec3(1.0,0.93,0.78)*f*ds*n*ph/(1.0 + u/90.0)*exp(-uFog.x*(u*0.05 + sAt*0.17));
        }
      }
      col += beam*(uLHInfo.x/6500.0)*sc*(0.16 + 6.6*(1.0 - smoothstep(500.0, 1500.0, vis)));
    }
    // ---- dust in the light below decks (marched at half size, then smoothed) ----
    if(room > 0 && uRoomInfo.y > 0.0) col += textureLod(uShafts, vUv, 0.0).rgb;
  }
  if(lineW > 0.0){ col = mix(col, col*0.28 + shIrradiance(vec3(0.0,1.0,0.0))*vec3(0.004,0.013,0.015), lineW*0.85); }
  o = vec4(max(col, vec3(0.0)), under);
}`;

// compact fog for forward-shaded things (ropes, spray, glass, rain)
const GLSL_FORWARDFOG = GLSL_FOGCOMMON + `
vec3 forwardFog(vec3 col, vec3 P, vec3 camP, float alpha){
  vec3 d = P - camP; float dist = length(d); vec3 dir = d/max(dist,1e-4);
  float vis = 3.912/max(uFog.x,1e-6);
  float fogness = 1.0 - smoothstep(450.0, 9000.0, vis);
  float tau = heightTau(uFog.x, uFog.y, camP.y, dir.y, dist) + heightTau(0.00022*uFog.w, 16.0, camP.y, dir.y, min(dist, 2200.0));
  vec3 horiz = skyEnv(normalize(vec3(dir.x,0.045,dir.z)), 4.0);
  vec3 amb = shIrradiance(vec3(0.0,1.0,0.0))/PI;
  vec3 fogC = mix(horiz, amb*1.08 + horiz*0.12, fogness);
  float T = exp(-tau);
  return col*T + fogC*(1.0-T)*alpha;
}
`;

const FS_SHAFTS = GLSL_COMMON + GLSL_ATM + GLSL_SHADOW + `
out vec4 o;
uniform sampler2D uDepthT; uniform mat4 uInvViewProj, uShipInv; uniform vec3 uCamPos, uKeyDir, uKeyColor, uPrismCol;
uniform vec4 uRoomInfo; uniform vec4 uPrism[12]; uniform int uPrismCount; uniform float uSteps, uTime;
vec3 worldAt(float d){ vec4 p = uInvViewProj*vec4(vUv*2.0-1.0, d*2.0-1.0, 1.0); return p.xyz/p.w; }
void main(){
  float depth = textureLod(uDepthT, vUv, 0.0).r;
  vec3 dir = normalize(worldAt(0.5) - uCamPos);
  float dist = depth >= 1.0 ? 16.0 : length(worldAt(depth) - uCamPos);
  float jit = fract(ign(gl_FragCoord.xy) + uSubSample*0.6180339);
  float ml = min(dist, 14.0); int N = int(uSteps)+8;
  float ds = ml/float(N); vec3 acc = vec3(0.0);
  float sunUp = clamp(uKeyDir.y*5.0, 0.0, 1.0);
  for(int i=0;i<N;i++){
    vec3 p = uCamPos + dir*(ds*(float(i)+jit));
    vec3 ps = (uShipInv*vec4(p,1.0)).xyz;
    float dust = 0.55 + 0.95*vnoise3(ps*1.7 + vec3(uTime*0.05, -uTime*0.03, uTime*0.02));
    vec4 s0 = uShadowMat0*vec4(p,1.0);
    if(max(abs(s0.x-0.5),abs(s0.y-0.5)) < 0.49 && s0.z < 1.0){
      float lit = shadowTexel(uAtlas0, s0.xy) >= s0.z - 0.00012 ? 1.0 : 0.0;
      float cosS = dot(dir, uKeyDir);
      acc += uKeyColor*lit*(phaseHG(cosS,0.55)*0.8+0.03)*dust*sunUp;
    }
    for(int k=0;k<uPrismCount;k++){
      vec3 v = ps - uPrism[k].xyz; if(v.y > 0.0) continue;
      float r = length(v.xz - vec2(uPrism[k].w, 0.0)*(-v.y)*0.12);
      float w = 0.10 + 0.20*(-v.y);
      if(r > w*2.5) continue;
      acc += uPrismCol*exp(-r*r/(w*w))/(0.5 + v.y*v.y*0.30)*dust*0.12;
    }
  }
  o = vec4(acc*ds*uRoomInfo.y, dist);
}`;
const FS_SHAFTBLUR = `out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){ vec4 c = textureLod(uTex, vUv, 0.0); vec3 sum = c.rgb; float w = 1.0;
  for(int i=-6;i<=6;i++){ if(i==0) continue; vec4 s = textureLod(uTex, vUv + uDir*float(i), 0.0);
    float k = exp(-float(i*i)/18.0)*exp(-abs(s.a-c.a)/(0.18*c.a+0.12)); sum += s.rgb*k; w += k; }
  o = vec4(sum/w, c.a); }`;
