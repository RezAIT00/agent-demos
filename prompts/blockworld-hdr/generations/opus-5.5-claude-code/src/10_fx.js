// --------------------------------------------------------------------- fx -----
// Sky dome, water (SSR + refraction + absorption + foam), waterfall sheet,
// particles (spray, mist, embers, fireflies, chimney smoke, splashes) and heat haze.
const FX = {};

// ---------------------------------------------------------------- sky dome ---
const SKY_VERT = /* glsl */`
out vec3 vDir;
void main(){
  vDir = position;
  vec4 wp = vec4(cameraPosition + position, 1.0);
  gl_Position = projectionMatrix*viewMatrix*wp;
}
`;
const SKY_FRAG = /* glsl */`
${GLSL_COMMON}
in vec3 vDir;
float HG(float c, float g){ float gg = g*g; return (1.0 - gg)/(4.0*PI*pow(max(1.0 + gg - 2.0*g*c, 1e-4), 1.5)); }
void main(){
  vec3 d = normalize(vDir);
  vec3 col = textureLod(uEnv, equirectUV(d), 0.0).rgb;
  float cs = dot(d, uSunDir);
  // clouds: a thin, wind-sheared altocumulus / cirrus layer lit by the low sun
  if (d.y > 0.0){
    float tC = 2400.0/max(d.y, 0.035);
    vec2 cp = d.xz*tC;
    vec2 q = vec2(cp.x*0.00055 + cp.y*0.00022, cp.y*0.0011) + vec2(uTime*0.0025, uTime*0.001);
    float base = fbm(q*1.0 + 3.0, 5)*0.5 + 0.5;
    float detail = fbm(q*5.5 + 11.0 + uTime*0.004, 4)*0.5 + 0.5;
    float cov = base + 0.22*(detail - 0.5);
    float c = smoothstep(0.56, 0.82, cov);
    float wisps = smoothstep(0.55, 0.9, fbm(vec2(q.x*7.0, q.y*1.2) + 5.0, 4)*0.5 + 0.5)*0.45;
    c = max(c, wisps*smoothstep(0.45, 0.6, base));
    c *= smoothstep(0.015, 0.10, d.y)*(1.0 - 0.6*smoothstep(0.96, 0.999, cs));
    float thick = c*(0.5 + 0.5*detail);
    vec3 sunLit = uSunColor*(0.05 + HG(cs, 0.65)*1.2 + HG(cs, -0.2)*0.4);
    vec3 amb = shIrr(vec3(0.0, -1.0, 0.0))*0.35 + shIrr(vec3(0.0, 1.0, 0.0))*0.12;
    vec3 cl = (sunLit*exp(-thick*1.5) + amb)*0.6;
    float haze = exp(-tC*0.00004);
    col = mix(col, mix(col, cl, haze), c*0.92);
  }
  // sun disk with limb darkening
  float sunR = 0.0085;
  float ang = acos(clamp(cs, -1.0, 1.0));
  if (ang < sunR*1.15){
    float r = ang/sunR;
    float limb = r < 1.0 ? 1.0 - 0.55*(1.0 - sqrt(max(1.0 - r*r, 0.0))) : 0.0;
    float edge = 1.0 - smoothstep(0.96, 1.04, r);
    col += uSunColor*limb*edge*900.0;
  }
  gl_FragColor = vec4(min(col, vec3(30000.0)), 1.0);
}
`;

// ------------------------------------------------------------------ water ----
const WATER_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_FACE}
uniform sampler2D uScene;      // opaque colour (rgb) + linear view depth (a)
uniform mat4 uProjM;
uniform vec2 uInvRes;
uniform float uPixAng;
uniform vec4 uRipples[10];
flat in vec4 vInfo; in float vAO; in vec3 vWorld; in float vViewZ;

float wH(vec2 p, float fw){
  float h = 0.0, a = 0.55, f = 0.55;
  for (int i = 0; i < 5; i++){
    float lam = 1.0/f;
    float k = 1.0 - smoothstep(lam*0.12, lam*0.35, fw);
    h += a*k*gnoise(p*f + float(i)*7.31);
    f *= 2.35; a *= 0.42;
  }
  return h;
}
vec2 wGrad(vec2 p, float fw){ const float e = 0.025; float h0 = wH(p, fw); return vec2(wH(p + vec2(e, 0.0), fw) - h0, wH(p + vec2(0.0, e), fw) - h0)/e; }
vec2 rippleGrad(vec2 p){
  vec2 g = vec2(0.0);
  for (int i = 0; i < 10; i++){
    vec4 R = uRipples[i];
    if (R.w <= 0.0) continue;
    float age = uTime - R.z;
    if (age < 0.0 || age > 4.5) continue;
    vec2 d = p - R.xy; float r = length(d) + 1e-4;
    float x = r - (age*0.62 + 0.04);
    float env = exp(-x*x*5.0)*exp(-age*0.8)*R.w/(1.0 + r*1.5);
    g += d/r*cos(x*16.0)*env*0.35;
  }
  return g;
}
float HG(float c, float g){ float gg = g*g; return (1.0 - gg)/(4.0*PI*pow(max(1.0 + gg - 2.0*g*c, 1e-4), 1.5)); }

void main(){
  int face = int(vInfo.y + 0.5);
  vec3 N0, T0, B0; faceFrame(face, N0, T0, B0);
  vec3 P = vWorld;
  vec3 V = normalize(cameraPosition - P);
  float dist = length(cameraPosition - P);
  float fw = dist*uPixAng;
  vec2 wmUV = (P.xz - uWM.xy)/uWM.zw;
  vec4 wm = (wmUV.x > 0.0 && wmUV.x < 1.0 && wmUV.y > 0.0 && wmUV.y < 1.0) ? texture(uWorldMap, wmUV) : vec4(0.0, 39.88, 0.0, 0.75);
  vec2 flow = wm.ba;
  bool top = face == 2;
  vec2 sp = top ? P.xz : vec2(dot(P, T0), P.y);
  vec2 fl = top ? flow : vec2(0.0, -2.5);
  const float TT = 2.4;
  float ph0 = fract(uTime/TT), ph1 = fract(uTime/TT + 0.5);
  float w0 = 1.0 - abs(1.0 - 2.0*ph0);
  vec2 g = wGrad(sp - fl*ph0*TT, fw)*w0 + wGrad(sp - fl*ph1*TT + vec2(17.3, 9.1), fw)*(1.0 - w0);
  g += wGrad(sp*2.7 + uTime*vec2(-0.12, 0.45), fw*2.7)*0.3;
  float spd = length(flow);
  float dFall = length(P.xz - vec2(-20.0, -70.5));
  float churn = smoothstep(11.0, 1.5, dFall);
  float amp = 0.075 + 0.16*spd + churn*0.45;
  g = g*amp + rippleGrad(P.xz);
  vec3 N = top ? normalize(vec3(-g.x, 1.0, -g.y)) : normalize(N0 + T0*g.x*0.5);
  vec3 Nv = normalize(N0 + (N - N0)*0.35);    // softened normal for refraction

  // ---- refraction & absorption
  vec2 suv = gl_FragCoord.xy*uInvRes;
  vec4 S0 = texture(uScene, suv);
  float waterZ = vViewZ;
  vec3 nView = (viewMatrix*vec4(Nv, 0.0)).xyz;
  float th0 = max(S0.a - waterZ, 0.0);
  vec2 roff = nView.xy*0.09*clamp(th0, 0.0, 1.6)/(1.0 + waterZ*0.03);
  vec4 S1 = texture(uScene, suv + roff);
  if (S1.a < waterZ + 0.02) S1 = S0;
  float thick = max(S1.a - waterZ, 0.0);
  float pathLen = min(thick*dist/max(waterZ, 1e-3), 60.0);
  float vdepth = pathLen*max(V.y, 0.03);
  vec3 sigma = vec3(0.40, 0.13, 0.095);
  vec3 Tr = exp(-sigma*pathLen);
  Amb am = ambientAt(P + vec3(0.0, 0.6, 0.0));
  float sunSh = sunShadow(P, vec3(0.0, 1.0, 0.0), IGN(gl_FragCoord.xy)*6.2831, 1);
  vec3 skyUp = shIrr(vec3(0.0, 1.0, 0.0))*am.sky*uSkyMul;
  vec3 inLight = uSunColor*sunSh*(0.25 + HG(dot(uSunDir, -V), 0.5)*2.0) + skyUp + am.emis + am.bounce*PI;
  vec3 scatAlb = vec3(0.010, 0.040, 0.038);
  vec3 refr = S1.rgb*Tr + scatAlb*inLight*(1.0 - Tr);

  // ---- reflection: screen-space march, sky fallback
  vec3 R = reflect(-V, N);
  if (top && R.y < 0.02){ R.y = 0.02; R = normalize(R); }
  vec3 Pv = (viewMatrix*vec4(P, 1.0)).xyz;
  vec3 Rv = normalize((viewMatrix*vec4(R, 0.0)).xyz);
  vec3 skyR = envLod(R, 0.5)*am.sky + am.bounce*PI*(1.0 - am.sky)*0.5;
  vec3 refl = skyR;
  float stepL = 0.18 + dist*0.012;
  vec3 q = Pv + Rv*stepL*IGN(gl_FragCoord.xy + 7.0);
  float hitW = 0.0;
  vec3 hitC = vec3(0.0);
  if (Rv.z < 0.6){
    for (int i = 0; i < 56; i++){
      q += Rv*stepL; stepL *= 1.07;
      vec4 cl = uProjM*vec4(q, 1.0);
      vec2 uv = cl.xy/cl.w*0.5 + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || cl.w < 0.0) break;
      float sz = texture(uScene, uv).a;
      float qz = -q.z;
      if (qz > sz && qz - sz < stepL*2.5 + 0.4){
        vec3 a = q - Rv*stepL, b = q;
        for (int j = 0; j < 6; j++){
          vec3 m = (a + b)*0.5; vec4 cm = uProjM*vec4(m, 1.0); vec2 um = cm.xy/cm.w*0.5 + 0.5;
          if (-m.z > texture(uScene, um).a) b = m; else a = m;
        }
        vec4 cb = uProjM*vec4(b, 1.0); vec2 ub = cb.xy/cb.w*0.5 + 0.5;
        vec4 hs = texture(uScene, ub);
        if (hs.a < 2500.0){
          vec2 e = smoothstep(vec2(0.0), vec2(0.06), ub)*smoothstep(vec2(0.0), vec2(0.06), 1.0 - ub);
          hitW = e.x*e.y*(1.0 - smoothstep(0.3, 0.6, Rv.z));
          hitC = hs.rgb;
        }
        break;
      }
    }
  }
  refl = mix(skyR, hitC, hitW);
  float NoV = clamp(dot(N, V), 0.0, 1.0);
  float F = 0.02 + 0.98*pow(1.0 - NoV, 5.0);
  vec3 col = mix(refr, refl, F);
  // sun glitter
  vec3 L = uSunDir, H = normalize(L + V);
  float NoH = clamp(dot(N, H), 0.0, 1.0), NoL = clamp(dot(N, L), 0.0, 1.0);
  float a = 0.045 + churn*0.1, a2 = a*a;
  float dd = NoH*NoH*(a2 - 1.0) + 1.0;
  float D = a2/(PI*dd*dd);
  float Fs = 0.02 + 0.98*pow(1.0 - clamp(dot(V, H), 0.0, 1.0), 5.0);
  col += uSunColor*sunSh*min(D*Fs*0.25/max(NoV, 0.05), 400.0)*NoL*smoothstep(0.0, 0.02, NoL);

  // ---- foam
  vec2 fp = P.xz*1.6;
  float fA = fbm(fp - flow*ph0*TT*1.6, 4), fB = fbm(fp - flow*ph1*TT*1.6 + 9.0, 4);
  float foamN = (fA*w0 + fB*(1.0 - w0))*0.5 + 0.5;
  float shore = 1.0 - smoothstep(0.0, 0.10 + 0.22*foamN, vdepth);
  float streak = smoothstep(0.62, 0.82, foamN)*smoothstep(0.55, 0.95, spd)*0.45;
  float pool = smoothstep(9.5, 1.0, dFall)*smoothstep(0.30, 0.62, foamN + 0.35*smoothstep(7.0, 0.0, dFall));
  float foam = clamp(max(max(shore*0.75, streak), pool), 0.0, 1.0);
  if (!top) foam = max(foam, 0.6);
  vec3 foamAlb = vec3(0.78, 0.82, 0.84);
  vec3 foamCol = foamAlb/PI*(uSunColor*sunSh*(0.25 + 0.6*HG(dot(uSunDir, -V), 0.3)*4.0) + skyUp + am.emis + am.bounce*PI);
  col = mix(col, foamCol, foam*0.92);
  gl_FragColor = vec4(col, 1.0);
}
`;

// --------------------------------------------------------------- waterfall ---
const FALLS_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_FACE}
flat in vec4 vInfo; in float vAO; in vec3 vWorld; in float vViewZ;
float HG(float c, float g){ float gg = g*g; return (1.0 - gg)/(4.0*PI*pow(max(1.0 + gg - 2.0*g*c, 1e-4), 1.5)); }
void main(){
  int face = int(vInfo.y + 0.5);
  vec3 N0, T0, B0; faceFrame(face, N0, T0, B0);
  vec3 P = vWorld; vec3 V = normalize(cameraPosition - P);
  float u = dot(P, T0);
  float drop = max(69.9 - P.y, 0.0);
  float vel = 1.5 + sqrt(2.0*9.8*drop)*0.85;
  const float TT = 1.3;
  float ph0 = fract(uTime/TT), ph1 = fract(uTime/TT + 0.5);
  float w0 = 1.0 - abs(1.0 - 2.0*ph0);
  float yy = P.y*0.16;
  vec2 c0 = vec2(u*2.6, yy + vel*ph0*TT*0.16), c1 = vec2(u*2.6 + 5.1, yy + vel*ph1*TT*0.16 + 3.7);
  float n = fbm(c0*vec2(1.0, 1.0), 5)*w0 + fbm(c1, 5)*(1.0 - w0);
  float fine = vnoise(vec2(u*14.0, P.y*1.2 + uTime*vel*1.2))*0.5 + vnoise(vec2(u*31.0, P.y*2.3 + uTime*vel*2.3))*0.5;
  float sheet = clamp(0.62 + 0.75*n + 0.25*(fine - 0.5), 0.0, 1.0);
  float topCurl = smoothstep(68.2, 69.9, P.y);
  float bottom = smoothstep(43.5, 40.0, P.y);
  float alpha = clamp(sheet*0.9 + bottom*0.4 + topCurl*0.1, 0.0, 0.97);
  vec3 alb = mix(vec3(0.42, 0.52, 0.52), vec3(0.86, 0.90, 0.92), smoothstep(0.35, 0.85, sheet));
  alb = mix(alb, vec3(0.88, 0.91, 0.93), bottom);
  vec3 N = normalize(N0 + T0*(fine - 0.5)*0.5 + vec3(0.0, 1.0, 0.0)*(n*0.3));
  float sh = sunShadow(P, N0, IGN(gl_FragCoord.xy)*6.2831, 0);
  Amb am = ambientAt(P + N0*0.6);
  vec3 skyE = shIrr(N)*am.sky*uSkyMul;
  vec3 col = alb/PI*(skyE + am.bounce*PI + am.emis);
  col += alb*uSunColor*sh*(max(dot(N, uSunDir), 0.0)/PI + HG(dot(uSunDir, -V), 0.55)*1.4*(1.0 - 0.5*sheet));
  float F = 0.02 + 0.98*pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  col += envLod(reflect(-V, N), 3.0)*F*am.sky*0.6;
  gl_FragColor = vec4(col*alpha, alpha);
}
`;

// --------------------------------------------------------------- particles ---
const PART_VERT = /* glsl */`
${GLSL_COMMON}
in vec4 iSeed; in vec4 iEmit;
out vec2 vUv; out vec4 vCol; out float vViewZ; flat out float vType; out float vSoftR; flat out float vSeed;
float HG(float c, float g){ float gg = g*g; return (1.0 - gg)/(4.0*PI*pow(max(1.0 + gg - 2.0*g*c, 1e-4), 1.5)); }
vec3 litPuff(vec3 p, vec3 alb, float g, float shMul){
  vec3 V = normalize(cameraPosition - p);
  float sh = sunShadowFast(p)*shMul;
  Amb am = ambientAt(p);
  vec3 sun = uSunColor*sh*(HG(dot(uSunDir, -V), g)*2.5 + 0.08);
  return alb*(sun + shIrr(vec3(0.0, 1.0, 0.0))*am.sky*0.5/PI*uSkyMul + am.bounce + am.emis/PI);
}
void main(){
  int type = int(iEmit.w + 0.5);
  vec4 s = iSeed; vec3 E = iEmit.xyz;
  float t = uTime;
  vec3 pos = E; float size = 0.1; vec4 col = vec4(0.0); vec3 vel = vec3(0.0);
  float soft = 0.5, rot = s.w*6.2831;
  vec2 wd = normalize(vec2(-0.35, 1.0));
  if (type == 0){            // waterfall spray clumps
    float life = 1.3 + s.y*0.9; float tt = t + s.x*40.0; float k = floor(tt/life); float age = tt - k*life;
    vec3 r = hash33(vec3(k, s.z*91.0, s.w*37.0));
    vec3 v0 = vec3((r.x - 0.5)*5.0, 1.5 + r.y*5.0, 1.0 + r.z*4.5);
    pos = E + vec3((s.z - 0.5)*6.4, 0.3, 0.6) + v0*age + vec3(0.0, -4.9*age*age, 0.0);
    pos.y = max(pos.y, 39.9);
    size = 0.35 + age*1.1 + s.w*0.4;
    float a = smoothstep(0.0, 0.12, age)*(1.0 - smoothstep(life*0.45, life, age));
    col = vec4(litPuff(pos, vec3(0.80), 0.6, 1.0), 0.20*a);
    soft = 0.8;
  } else if (type == 1){     // billowing mist from the plunge pool
    float life = 5.5 + s.y*2.5; float tt = t + s.x*60.0; float k = floor(tt/life); float age = tt - k*life;
    vec3 r = hash33(vec3(k*1.7, s.z*53.0, s.w*11.0));
    pos = E + vec3((r.x - 0.5)*8.0, 0.4 + age*(0.8 + r.y*1.2), 0.5 + age*(0.9 + r.z*0.9)) + vec3(wd.x, 0.0, wd.y)*age*0.6;
    size = 2.5 + age*1.1 + r.z*2.0;
    float a = smoothstep(0.0, 1.0, age)*(1.0 - smoothstep(life*0.5, life, age));
    col = vec4(litPuff(pos, vec3(0.85), 0.55, 1.0), 0.05*a);
    soft = 2.5;
  } else if (type == 2){     // embers rising from the lava
    float life = 2.2 + s.y*2.6; float tt = t + s.x*50.0; float k = floor(tt/life); float age = tt - k*life;
    vec3 r = hash33(vec3(k*3.1, s.z*71.0, s.w*29.0));
    float ang = r.x*6.2831, rad = sqrt(r.y)*(s.z > 0.75 ? 1.2 : 4.6);
    vec3 o = s.z > 0.75 ? vec3(1.2 + r.y*0.8, (r.x - 0.5)*12.0, (r.z - 0.5)*4.0) : vec3(cos(ang)*rad, 0.0, sin(ang)*rad);
    vec3 b = s.z > 0.75 ? vec3(-68.0, 48.0, 31.5) : E;
    float rise = 0.9 + r.z*1.6;
    vec3 turb = vec3(sin(age*2.3 + r.x*20.0) + 0.5*sin(age*5.1 + r.y*13.0), 0.0, cos(age*1.9 + r.z*17.0) + 0.5*sin(age*4.3 + r.x*7.0))*0.35*age;
    pos = b + o + vec3(0.0, rise*age, 0.0) + turb;
    vel = vec3(cos(age*2.3 + r.x*20.0)*0.8, rise, -sin(age*1.9 + r.z*17.0)*0.7);
    size = 0.03 + r.y*0.035;
    float heat = 1.0 - age/life;
    vec3 c = mix(vec3(1.0, 0.10, 0.01), vec3(1.0, 0.45, 0.08), heat*heat);
    float flick = 0.7 + 0.3*sin(t*23.0 + s.x*91.0);
    col = vec4(c*(30.0 + 90.0*heat*heat)*flick*uFlicker, 1.0)*smoothstep(0.0, 0.15, age)*(1.0 - smoothstep(life*0.7, life, age));
    soft = 0.1;
  } else if (type == 3){     // fireflies
    vec3 o = vec3(sin(t*(0.35 + s.y*0.3) + s.x*20.0) + 0.4*sin(t*1.3 + s.z*9.0), 0.45*sin(t*(0.5 + s.z*0.4) + s.w*13.0), cos(t*(0.3 + s.w*0.3) + s.y*17.0) + 0.4*cos(t*1.1 + s.x*5.0))*1.1;
    pos = E + o;
    float blink = pow(max(sin(t*(1.1 + s.y*1.4) + s.x*31.0), 0.0), 5.0);
    size = 0.028;
    col = vec4(vec3(0.55, 1.0, 0.18)*(0.6 + 28.0*blink), 1.0);
    soft = 0.1;
  } else if (type == 4){     // chimney smoke
    float life = 9.0 + s.y*3.0; float tt = t + s.x*80.0; float k = floor(tt/life); float age = tt - k*life;
    vec3 r = hash33(vec3(k*2.3, s.z*17.0, s.w*43.0));
    vec3 drift = vec3(wd.x, 0.0, wd.y)*pow(age, 1.25)*0.55;
    vec3 turb = vec3(sin(age*0.9 + r.x*30.0), 0.0, cos(age*0.7 + r.y*30.0))*0.25*age;
    pos = E + vec3((r.x - 0.5)*0.3, age*(0.65 + r.z*0.25), (r.y - 0.5)*0.3) + drift + turb;
    size = 0.35 + age*0.5;
    float a = smoothstep(0.0, 1.2, age)*(1.0 - smoothstep(life*0.25, life, age));
    col = vec4(litPuff(pos, vec3(0.50, 0.50, 0.54), 0.45, 1.0), 0.13*a/(1.0 + age*0.15));
    soft = 0.6;
  } else if (type == 5){     // splash droplets (fish jump)
    float t0 = s.z > 0.5 ? E.y : E.y + 0.95;
    float age = t - t0;
    vec3 r = hash33(vec3(s.x*91.0, s.y*37.0, s.w*13.0));
    vec3 v0 = vec3((r.x - 0.5)*2.6, 1.6 + r.y*2.6, (r.z - 0.5)*2.6);
    vec3 b = vec3(E.x, 39.88, E.z + (s.z > 0.5 ? 0.8 : -0.8));
    pos = b + v0*age + vec3(0.0, -4.9*age*age, 0.0);
    size = 0.035 + r.y*0.03;
    float a = (age > 0.0 && pos.y > 39.85) ? 1.0 : 0.0;
    col = vec4(litPuff(pos, vec3(0.9), 0.7, 1.0)*1.5, 0.85*a);
    vel = v0 + vec3(0.0, -9.8*age, 0.0);
    soft = 0.05;
  }
  vec4 mvc = viewMatrix*vec4(pos, 1.0);
  vec2 corner = position.xy;
  vec3 offs;
  if ((type == 2 || type == 5) && length(vel) > 0.01){
    vec3 vv = (viewMatrix*vec4(vel, 0.0)).xyz;
    vec2 ax = normalize(vv.xy + vec2(1e-5, 0.0));
    float len = size + length(vv.xy)*(1.0/45.0);
    offs = vec3(ax*corner.y*len + vec2(-ax.y, ax.x)*corner.x*size, 0.0);
  } else {
    float cr = cos(rot), sr = sin(rot);
    offs = vec3(mat2(cr, sr, -sr, cr)*corner*size, 0.0);
  }
  mvc.xyz += offs;
  vUv = uv; vCol = col; vViewZ = -mvc.z; vType = float(type); vSoftR = soft; vSeed = s.x*17.0 + s.y*5.0;
  gl_Position = projectionMatrix*mvc;
}
`;
const PART_FRAG = /* glsl */`
precision highp float;
${GLSL_NOISE}
uniform sampler2D uScene; uniform vec2 uInvRes;
in vec2 vUv; in vec4 vCol; in float vViewZ; flat in float vType; in float vSoftR; flat in float vSeed;
void main(){
  vec2 p = vUv*2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  int type = int(vType + 0.5);
  float shape;
  bool add = (type == 2 || type == 3);
  if (add) shape = exp(-r2*3.5);
  else if (type == 5) shape = smoothstep(1.0, 0.3, r2);
  else {
    float n = fbm(vUv*2.2 + vSeed, 4)*0.5 + 0.5;
    shape = (1.0 - r2)*(1.0 - r2)*smoothstep(0.15, 0.75, n + 0.25*(1.0 - r2));
  }
  float sceneZ = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0).a;
  float soft = clamp((sceneZ - vViewZ)/vSoftR, 0.0, 1.0)*smoothstep(0.2, 1.2, vViewZ);
  float a = vCol.a*shape*soft;
  if (add) gl_FragColor = vec4(vCol.rgb*shape*soft, 0.0);
  else gl_FragColor = vec4(vCol.rgb*a, a);
}
`;

// ------------------------------------------------------------- heat haze ----
const HAZE_VERT = /* glsl */`
in vec4 iEmit;
out vec2 vUv; out float vViewZ; flat out float vSeed;
void main(){
  vec4 mvc = viewMatrix*vec4(iEmit.xyz, 1.0);
  mvc.xy += position.xy*vec2(iEmit.w, iEmit.w*1.3);
  vUv = uv; vViewZ = -mvc.z; vSeed = iEmit.x*0.37 + iEmit.z*0.71;
  gl_Position = projectionMatrix*mvc;
}
`;
const HAZE_FRAG = /* glsl */`
precision highp float;
${GLSL_NOISE}
uniform sampler2D uScene; uniform vec2 uInvRes; uniform float uTime;
in vec2 vUv; in float vViewZ; flat in float vSeed;
void main(){
  vec2 p = vUv*2.0 - 1.0;
  float m = (1.0 - smoothstep(0.3, 1.0, abs(p.x)))*(1.0 - smoothstep(0.2, 1.0, abs(p.y)))*smoothstep(-1.0, -0.5, p.y);
  vec2 suv = gl_FragCoord.xy*uInvRes;
  float sceneZ = texture(uScene, suv).a;
  m *= clamp((sceneZ - vViewZ)/1.5, 0.0, 1.0);
  if (m < 0.01) discard;
  vec2 q = vUv*vec2(3.0, 2.0) + vec2(vSeed, -uTime*1.6);
  vec2 off = vec2(gnoise(q*2.0), gnoise(q*2.0 + 7.3)) + 0.5*vec2(gnoise(q*4.5 + 3.0), gnoise(q*4.5 + 11.0));
  vec2 duv = off*0.0045*m/(1.0 + vViewZ*0.02);
  vec4 c = texture(uScene, suv + duv);
  if (c.a < vViewZ) c = texture(uScene, suv);
  gl_FragColor = vec4(c.rgb*m, m);
}
`;

function buildFX() {
  // sky dome
  const skyGeo = new THREE.SphereGeometry(2800, 64, 32);
  FX.sky = new THREE.Mesh(skyGeo, new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }));
  FX.sky.frustumCulled = false; FX.sky.renderOrder = -10;
  // water
  const ripples = []; for (let i = 0; i < 10; i++) ripples.push(new THREE.Vector4());
  FX.ripples = ripples;
  FX.waterMat = new THREE.ShaderMaterial({
    vertexShader: TERRAIN_VERT, fragmentShader: WATER_FRAG,
    uniforms: { ...U, uScene: { value: null }, uProjM: { value: new THREE.Matrix4() }, uInvRes: { value: new THREE.Vector2(1 / RW, 1 / RH) }, uPixAng: { value: 0.0004 }, uRipples: { value: ripples } },
  });
  FX.water = new THREE.Mesh(MESH.water.toGeometry(), FX.waterMat); FX.water.frustumCulled = false;
  FX.fallsMat = new THREE.ShaderMaterial({
    vertexShader: TERRAIN_VERT, fragmentShader: FALLS_FRAG, uniforms: { ...U },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
  });
  FX.falls = new THREE.Mesh(MESH.falls.toGeometry(), FX.fallsMat); FX.falls.frustumCulled = false; FX.falls.renderOrder = 2;

  // particles
  const seeds = [], emits = [];
  const rnd = mulberry32(31337);
  const add = (n, type, ex, ey, ez) => { for (let i = 0; i < n; i++) { seeds.push(rnd(), rnd(), rnd(), rnd()); emits.push(ex, ey, ez, type); } };
  add(900, 0, -20.5, 40.0, -71.2);
  add(110, 1, -20.5, 40.0, -70.0);
  add(420, 2, CAVE.pool[0], 41.6, CAVE.pool[1]);
  // fireflies: in the shade of the west meadow, along the cave approach and the river banks near the start
  const ffZones = [[-28, 44.0, 10, 7], [-22, 43.5, 40, 8], [-20, 42.6, 60, 6], [6, 42.6, 70, 6], [-22, 42.4, 86, 6], [-40, 44.5, 14, 4]];
  for (let i = 0; i < 190; i++) {
    const z = ffZones[i % ffZones.length];
    const x = z[0] + (rnd() - 0.5) * 2 * z[3], zz = z[2] + (rnd() - 0.5) * 2 * z[3];
    const gy = Math.max(groundAt(x, zz), 40);
    seeds.push(rnd(), rnd(), rnd(), rnd()); emits.push(x, gy + 0.6 + rnd() * 1.6, zz, 3);
  }
  for (const s of SMOKES) add(46, 4, s[0], s[1] - 1.5, s[2]);
  const J = FISH_JUMP;
  for (let i = 0; i < 70; i++) { seeds.push(rnd(), rnd(), i < 35 ? 0.9 : 0.1, rnd()); emits.push(J.x, J.t0, J.z, 5); }
  const pg = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  pg.index = quad.index; pg.setAttribute('position', quad.attributes.position); pg.setAttribute('uv', quad.attributes.uv);
  pg.setAttribute('iSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  pg.setAttribute('iEmit', new THREE.InstancedBufferAttribute(new Float32Array(emits), 4));
  pg.instanceCount = seeds.length / 4;
  FX.partMat = new THREE.ShaderMaterial({
    vertexShader: PART_VERT, fragmentShader: PART_FRAG,
    uniforms: { ...U, uScene: { value: null }, uInvRes: { value: new THREE.Vector2(1 / RW, 1 / RH) } },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  FX.particles = new THREE.Mesh(pg, FX.partMat); FX.particles.frustumCulled = false; FX.particles.renderOrder = 5;
  // heat haze billboards over the lava pool and in front of the lava fall
  const hz = [];
  for (const [x, y, z, s] of [[-63.5, 43.5, 31, 5.5], [-61, 43.2, 27.5, 4], [-61.5, 43.0, 34.5, 4], [-66.0, 47, 31, 4.5], [-66.2, 52, 31, 4.0], [-59, 43.0, 31, 3.5]]) hz.push(x, y, z, s);
  const hg = new THREE.InstancedBufferGeometry();
  hg.index = quad.index; hg.setAttribute('position', quad.attributes.position); hg.setAttribute('uv', quad.attributes.uv);
  hg.setAttribute('iEmit', new THREE.InstancedBufferAttribute(new Float32Array(hz), 4));
  hg.instanceCount = hz.length / 4;
  FX.hazeMat = new THREE.ShaderMaterial({
    vertexShader: HAZE_VERT, fragmentShader: HAZE_FRAG,
    uniforms: { uScene: { value: null }, uInvRes: { value: new THREE.Vector2(1 / RW, 1 / RH) }, uTime: U.uTime },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  FX.haze = new THREE.Mesh(hg, FX.hazeMat); FX.haze.frustumCulled = false; FX.haze.renderOrder = 1;
}

function updateFX(t) {
  const R = FX.ripples;
  let i = 0;
  const set = (x, z, t0, a) => { if (i < R.length) R[i++].set(x, z, t0, a); };
  const b = PROPS.bobber || [7.1, 39.86, 36.4];
  const per = 1.25;
  const base = Math.floor(t / per) * per;
  for (let k = 0; k < 3; k++) set(b[0], b[2], base - k * per, 0.35);
  const J = FISH_JUMP;
  set(J.x, J.z + J.len * 0.5, J.t0 + 0.05, 1.6);
  set(J.x, J.z - J.len * 0.5, J.t0 + J.dur - 0.05, 2.2);
  // fish rising for insects near the opening shot
  const rises = [[-1.0, 74, 0.2], [6.5, 66, 2.1], [2.0, 55, 3.4], [-2.5, 80, 4.8]];
  for (const [x, z, t0] of rises) set(x, z, t0, 0.8);
  while (i < R.length) R[i++].set(0, 0, -100, 0);
}
