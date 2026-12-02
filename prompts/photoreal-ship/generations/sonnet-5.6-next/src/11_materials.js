// ---------------------------------------------------------------------------
// G-buffer "uber" material: every surface of the ship and its world is drawn
// procedurally from object-space coordinates in real metres.
// ---------------------------------------------------------------------------
const MAT = {
  HULL: 1, DECK: 2, WHITE: 3, VARNISH: 4, SPAR: 5, BLACKWOOD: 6, IRON: 7, BRASS: 8, GILT: 9, CARVED: 10, CANVAS: 11, TARP: 12, HEMP: 13,
  LAMPGLASS: 14, SKIN: 15, CLOTH: 16, OILSKIN: 17, LEATHER: 18, HAIR: 19, PAPER: 20, ROCK: 21, MASONRY: 22, PANEL: 23, BEAM: 24,
  HOLDWOOD: 25, CASK: 26, BURLAP: 27, CRATE: 28, FABRIC: 29, BOOK: 30, PLAIN: 31, BULWARK: 32, BOATPAINT: 33, FEATHER: 34, CREATURE: 35, WINDOWGLOW: 36, BILGE: 37, LOGBOOK: 38,
};
const ROOM = { OUT: 0, CABIN: 1, SALOON: 2, GALLEY: 3, FOCSLE: 4, HOLD: 5 };
const EMIT = { LANTERN: 0, PORT: 1, STBD: 2, MASTHEAD: 3, BINNACLE: 4, STERN: 5, WINDOW: 6, STOVE: 7, LIGHTHOUSE: 8, PRISM: 9, CABINLAMP: 10, SMALL: 11 };

defU('uEmit', Array.from({ length: 12 }, () => V3()));
defU('uDeckHoles', vec4Array(16));
defU('uRustX', vec4Array(24));

const VS_GBUF = GLSL_PREC + `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aux; in vec3 tint;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
#ifdef USE_INSTANCING
in mat4 instanceMatrix;
#endif
#ifdef SKIN
in vec4 skinIndex; in vec4 skinWeight; uniform mat4 uBones[24];
#endif
out vec3 vWorld; out vec3 vNormalW; out vec3 vObj; out vec3 vObjN; out vec2 vUv; out vec4 vAux; out vec3 vTint;
void main(){
  vec3 p = position; vec3 n = normal;
#ifdef SKIN
  mat4 sm = uBones[int(skinIndex.x)]*skinWeight.x + uBones[int(skinIndex.y)]*skinWeight.y + uBones[int(skinIndex.z)]*skinWeight.z + uBones[int(skinIndex.w)]*skinWeight.w;
  p = (sm*vec4(position,1.0)).xyz; n = normalize(mat3(sm)*normal);
#endif
#ifdef USE_INSTANCING
  mat4 mm = modelMatrix*instanceMatrix;
#else
  mat4 mm = modelMatrix;
#endif
  vec4 w = mm*vec4(p,1.0);
  vWorld = w.xyz; vNormalW = normalize(mat3(mm)*n); vObj = position; vObjN = normal; vUv = uv; vAux = aux; vTint = tint;
#ifdef USE_INSTANCING_COLOR
  vTint = tint*instanceColor;
#endif
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const FS_GBUF = GLSL_PREC + GLSL_COMMON + `
in vec3 vWorld; in vec3 vNormalW; in vec3 vObj; in vec3 vObjN; in vec2 vUv; in vec4 vAux; in vec3 vTint;
layout(location=0) out vec4 gA; layout(location=1) out vec4 gB; layout(location=2) out vec4 gC;
uniform vec3 uCamPos; uniform vec4 uClipPlane; uniform float uTime, uWet, uRain, uDebugBack;
uniform vec2 uWindDir;
uniform vec4 uSection;
uniform sampler2D uNoiseTex, uWoodTex, uGrimeTex, uCanvasTex;
uniform vec3 uEmit[12]; uniform vec4 uDeckHoles[16]; uniform vec4 uRustX[24];
uniform mat4 uShipInv;
${GLSL_FOCUS}
${GLSL_OCEANSAMPLE}

float gPix;   // pixel footprint in metres
float fineF(float size){ return 1.0 - smoothstep(size*0.45, size*1.6, gPix); }
// box-filtered coverage of a line of half width w at signed distance d
float lineAA(float d, float w){ float p = max(gPix, 1e-4); return clamp((d+w)/p+0.5,0.0,1.0) - clamp((d-w)/p+0.5,0.0,1.0); }
float wrapDist(float x, float period){ return abs(fract(x/period+0.5)-0.5)*period; }
vec4 NT(vec2 u){ return texture(uNoiseTex, u); }
vec4 wood(vec2 u){ return texture(uWoodTex, u); }
vec4 grime(vec2 u){ return texture(uGrimeTex, u); }
vec2 voronoiD(vec2 p){ vec2 i=floor(p), f=fract(p); float d=9.0, id=0.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=hash22(i+g); float dd=length(g+o-f); if(dd<d){d=dd; id=hash12(i+g+3.3);} } return vec2(d,id); }
// triplanar helper for object-space noise
float tri3(vec3 p, vec3 n){ vec3 w = abs(n); w = pow(w, vec3(4.0)); w /= (w.x+w.y+w.z); return NT(p.yz).g*w.x + NT(p.xz).g*w.y + NT(p.xy).g*w.z; }

vec3 bump(vec3 N, vec3 p, float h){
  vec3 dpx = dFdx(p), dpy = dFdy(p); vec3 r1 = cross(dpy,N), r2 = cross(N,dpx);
  float det = dot(dpx,r1); vec3 g = sign(det)*(dFdx(h)*r1 + dFdy(h)*r2);
  return normalize(abs(det)*N - g);
}

struct Surf { vec3 alb; float rough; float metal; float trans; vec3 emit; float h; float ao; float porous; float gloss; };

// knots: dark heartwood eyes with their own rings, scattered through the timber
void knots(inout Surf s, vec2 uv, float density){
  vec2 cell = uv/vec2(0.85, 0.19); vec2 id = floor(cell); vec3 h = hash33(vec3(id, 3.0));
  if(h.z > density) return;
  vec2 c = (id + 0.25 + 0.5*h.xy)*vec2(0.85, 0.19);
  vec2 d = (uv - c)*vec2(0.55, 1.25);
  float r = length(d) / (0.010 + 0.017*hash12(id + 9.0));
  if(r > 3.2) return;
  float vis = fineF(0.035);
  float eye = 1.0 - smoothstep(0.8, 1.15, r);
  float rings = (0.5 + 0.5*sin(r*9.0 + h.x*6.0))*(1.0 - smoothstep(1.1, 3.0, r))*step(1.0, r);
  float check = lineAA(d.y + d.x*0.2*(h.x-0.5), 0.0011)*step(r, 1.3);
  s.alb = mix(s.alb, s.alb*vec3(0.34,0.24,0.17), eye*0.88*vis);
  s.alb *= 1.0 - rings*0.34*vis;
  s.alb *= 1.0 - check*0.55*vis;
  s.rough = mix(s.rough, s.rough*0.82, eye);
  s.h += (eye*0.0011 - check*0.001)*vis;
}
// sawn end grain: growth rings about an off-centre pith, split by radial checks
void endGrain(inout Surf s, vec2 uv){
  vec2 pith = vec2(0.05, -0.07) + (hash22(vec2(vAux.y, 3.0))-0.5)*0.05;
  vec2 d = uv - pith; float r = length(d), a = atan(d.y, d.x);
  float wob = NT(uv*5.0).g*0.012;
  float ring = pow(0.5 + 0.5*sin((r + wob)*720.0), 3.0);
  float ray = pow(max(0.0, sin(a*23.0 + NT(uv*2.0).r*7.0)), 18.0);
  float check = lineAA(sin(a*3.0 + 1.0)*r, 0.0016)*smoothstep(0.015, 0.05, r);
  float vis = fineF(0.012);
  s.alb *= 0.74;
  s.alb *= 1.0 - ring*0.40*vis + ray*0.16*vis;
  s.alb *= 1.0 - check*0.62*fineF(0.02);
  s.rough = min(1.0, s.rough + 0.30); s.h += (-ring*0.0004 - check*0.0016)*vis;
}

void hull(inout Surf s){
  float x = vObj.x, y = vObj.y, zr = vAux.z, u = vUv.x, g = vUv.y;
  float side = vObj.z < 0.0 ? 1.0 : 0.0;
  float wig = (NT(vec2(u*0.055, side*0.37)).g-0.5)*0.05;
  vec4 gr = grime(vec2(u*0.21 + side*0.43, y*0.33));
  if(y < 0.30 + wig*0.3){
    // ---- copper sheathing: overlapping plates with nail rows ----
    float ph = 0.43, pw = 1.22;
    float row = floor(g/ph); float uu = u + row*0.53 + hash11(row)*0.4; float col = floor(uu/pw);
    float fu = uu - col*pw, fv = g - row*ph;
    float pid = hash12(vec2(col,row) + side*7.0);
    float edge = max(lineAA(min(fu, pw-fu), 0.004), lineAA(min(fv, ph-fv), 0.004));
    vec2 nail = vec2(wrapDist(fu, 0.062), min(abs(fv-0.022), abs(fv-ph+0.022)));
    float nd = min(length(nail), length(vec2(min(abs(fu-0.022), abs(fu-pw+0.022)), wrapDist(fv, 0.062))));
    float nails = (1.0 - smoothstep(0.006, 0.0095, nd))*fineF(0.02);
    s.h += (-edge*0.0018 + nails*0.0016 + 0.0012*(1.0-fv/ph) + (NT(vec2(fu,fv)*2.3 + pid*13.0).b-0.5)*0.0022)*fineF(0.05);
    float pat = NT(vec2(u*0.083, y*0.19)+side*0.3).r*0.62 + NT(vec2(u*0.47, y*0.9)).g*0.38 + (pid-0.5)*0.22;
    float pid2 = hash12(vec2(col,row)*1.7 + side*3.0 + 11.0), pid3 = hash12(vec2(col,row)*0.37 + 29.0);
    float inPlate = NT(vec2(fu, fv)*1.7 + pid2*13.0).b - 0.5;                           // no sheet is one flat tone
    vec3 brown = mix(vec3(0.130,0.058,0.033), vec3(0.182,0.090,0.040), clamp(pid2 + inPlate*1.1, 0.0, 1.0))*(0.86+0.28*pid + inPlate*0.35);
    brown = mix(brown, vec3(0.098,0.056,0.050), step(0.90, pid3)*0.75);                // a few gone purple-dark
    brown = mix(brown, vec3(0.215,0.132,0.056), step(pid3, 0.07)*0.8);                 // a few replaced, still yellow
    vec3 verd = mix(vec3(0.058,0.140,0.113), vec3(0.092,0.170,0.122), pid3)*(0.8+0.5*NT(vec2(u,y)*1.9).a);
    pat += (pid2 - 0.5)*0.11 + inPlate*0.16;
    float v = smoothstep(0.49, 0.63, pat);
    // oxide rings creeping in from the lapped edges
    v = max(v, smoothstep(0.55, 0.75, NT(vec2(fu, fv)*3.1 + pid2*7.0).g)*exp(-min(min(fu, pw-fu), min(fv, ph-fv))/0.07)*0.85);
    s.alb = mix(brown, verd, v); s.metal = mix(0.72, 0.12, v); s.rough = mix(0.44, 0.74, v);
    float scour = smoothstep(-0.55,0.0,y)*(1.0-smoothstep(0.18,0.30,y));
    float rub = smoothstep(0.52,0.70, NT(vec2(u*0.11, y*1.35)).g*0.7 + gr.g*0.3)*scour;
    s.alb = mix(s.alb, vec3(0.47,0.215,0.12), rub*0.85); s.metal = mix(s.metal, 0.95, rub); s.rough = mix(s.rough, 0.33, rub);
    s.alb *= 1.0 - edge*0.45; s.alb = mix(s.alb, s.alb*1.35, nails*0.5);
    // weed trailing just below the waterline
    float wb = smoothstep(-0.62,-0.18,y)*(1.0-smoothstep(0.03,0.2,y));
    float weed = smoothstep(0.50,0.68, NT(vec2(u*0.9, y*0.35 - NT(vec2(u*0.31,0.5)).r)).b*0.65 + NT(vec2(u*0.17,0.21)).r*0.55 - 0.1)*wb;
    float strand = NT(vec2(u*5.5 + sin(y*9.0+u*3.0)*0.05, y*0.7)).a;
    float weedA = weed*smoothstep(0.36,0.62,strand);
    s.alb = mix(s.alb, mix(vec3(0.018,0.032,0.006), vec3(0.075,0.068,0.014), strand), weedA); s.metal *= 1.0-weedA; s.rough = mix(s.rough, 0.46, weedA);
    s.h += weedA*0.004*fineF(0.06);
    vec2 vb = voronoiD(vec2(u, g)*26.0);
    float bc = smoothstep(0.57,0.72, NT(vec2(u*0.23, y*0.41)+0.7).b)*smoothstep(-1.25,-0.55,y)*(1.0-smoothstep(-0.06,0.06,y));
    float barn = (1.0-smoothstep(0.24,0.36,vb.x))*step(0.42,vb.y)*bc*fineF(0.04);
    s.alb = mix(s.alb, vec3(0.30,0.28,0.22)*(0.7+0.5*vb.y), barn); s.metal *= 1.0-barn; s.rough = mix(s.rough, 0.82, barn); s.h += barn*(0.009 - smoothstep(0.0,0.1,vb.x)*0.003);
    s.porous = 0.75; s.gloss = 0.7;
  } else if(y < 0.50 + wig){
    s.alb = vec3(0.115,0.026,0.018)*(0.8+0.45*gr.b); s.rough = 0.48; s.porous = 0.75;
    s.alb = mix(s.alb, vec3(0.09,0.06,0.04), gr.r*0.35);
  } else {
    // ---- carvel planking ----
    float PW = 0.236; float rowF = (zr + 5.0)/PW; float row = floor(rowF); float fv = (rowF - row)*PW;
    float L = 5.4 + hash11(row*3.1 + side)*2.6; float uu = u + hash11(row*7.7+side*3.0)*L;
    float seg = floor(uu/L); float pid = hash12(vec2(seg, row) + side*11.0);
    float seam = lineAA(min(fv, PW-fv), 0.0048);
    float butt = lineAA(wrapDist(uu, L), 0.0048);
    float joint = max(seam, butt);
    float fx = wrapDist(u + 0.13, 0.76);
    float tn = length(vec2(fx, min(abs(fv-0.062), abs(fv-PW+0.062))));
    float tn2 = length(vec2(abs(wrapDist(uu, L)-0.075), min(abs(fv-0.062), abs(fv-PW+0.062))));
    float tree = (1.0-smoothstep(0.014,0.019,min(tn,tn2)))*fineF(0.045);
    float cup = sin(PI*fv/PW);
    s.h += (cup*0.0022 + (pid-0.5)*0.002)*fineF(0.2) - joint*0.0042*fineF(0.025) + tree*0.0013 + (wood(vec2(u*0.19+pid, fv*1.7+row*0.13)).r-0.5)*0.0011*fineF(0.04);
    bool ochre = zr > -0.66 && zr < -0.17;
    vec3 paint = ochre ? vec3(0.36,0.205,0.048) : vec3(0.0135,0.0135,0.0150);
    paint *= 0.82 + 0.36*pid;
    float brush = wood(vec2(u*0.07+pid*3.0, fv*2.3)).a;
    paint *= 0.9 + 0.22*brush;
    s.alb = paint; s.rough = (ochre?0.46:0.40) + 0.2*gr.b + 0.08*brush;
    // scuffed paint along the rail and where gear chafes, showing primer and bare wood
    float scuffZone = smoothstep(-0.30, 0.02, zr)*0.9 + smoothstep(24.0, 28.0, x)*smoothstep(0.6,1.6,y)*0.5 + (1.0-smoothstep(0.5,1.15,y))*0.55;
    // scuffs are drawn out along the run of the hull, clustered where boats and lighters rub
    float cl = smoothstep(0.50,0.72, NT(vec2(u*0.071, y*0.31)+0.31).r*0.7 + NT(vec2(u*0.31, y*0.9)).g*0.45 - 0.08 + scuffZone*0.10);
    float chip = max(grime(vec2(u*0.47, y*2.3)).r*0.8, grime(vec2(u*1.9, y*5.1)+0.37).r*0.55) * cl * clamp(scuffZone+0.10, 0.0, 1.0);
    vec3 under = mix(vec3(0.070,0.050,0.032), vec3(0.085,0.034,0.020), step(0.62, NT(vec2(u*0.9, y*0.4)).a));
    under = mix(under, vec3(0.125,0.115,0.098), step(0.64, gr.b));
    s.alb = mix(s.alb, under, chip*0.8); s.rough = mix(s.rough, 0.75, chip); s.h -= chip*0.0009*fineF(0.03);
    s.alb = mix(s.alb, s.alb*0.25, joint*0.85); s.rough = mix(s.rough, 0.3, joint);
    s.alb = mix(s.alb, s.alb*(ochre?0.62:1.9)+0.002, tree*0.55);
    // thin mouldings edging the ochre band
    float mold = max(lineAA(zr+0.17, 0.016), lineAA(zr+0.66, 0.016));
    s.alb = mix(s.alb, vec3(0.008), mold); s.h += mold*0.006;
    // salt: dried spray streaks and tide lines
    float saltZone = (1.0-smoothstep(0.55, 2.5, y))*(1.0 + smoothstep(14.0,30.0,x)*0.8);
    float streaks = smoothstep(0.50,0.74, grime(vec2(u*0.33, y*0.075)).g)*smoothstep(0.30,0.62, NT(vec2(u*0.071, y*0.16)).r);
    float tide = exp(-pow((y-0.60-wig*2.4 - (NT(vec2(u*0.4,0.7)).b-0.5)*0.12)/0.022, 2.0)) + 0.55*exp(-pow((y-0.86-(NT(vec2(u*0.23,0.2)).g-0.5)*0.35)/0.03, 2.0));
    float speck = grime(vec2(u*0.9, y*1.2)).b;
    float salt = clamp(streaks*saltZone*0.55 + tide*0.42*(0.4+speck) + speck*saltZone*0.12, 0.0, 1.0);
    s.alb = mix(s.alb, vec3(0.30,0.31,0.30), salt*0.52); s.rough = mix(s.rough, 0.82, salt*0.8);
    // rust bleeding down from iron fittings
    float rust = 0.0;
    for(int i=0;i<24;i++){
      vec4 r = uRustX[i]; if(r.w <= 0.0) continue;
      if(r.z != 0.0 && sign(vObj.z) != r.z) continue;
      float below = r.y - y; if(below < -0.04 || below > 3.2) continue;
      float dx = x - r.x - (NT(vec2(y*0.8, float(i)*0.13)).b-0.5)*0.09*clamp(below,0.0,1.0);
      float wdt = 0.022 + below*0.03;
      rust += exp(-dx*dx/(wdt*wdt))*exp(-below/(0.35+r.w*0.8))*r.w*(0.45+0.9*NT(vec2(x*2.7, y*0.35)).a);
    }
    // green-brown tongues below every freeing port and scupper
    float pk = abs(fract((x + 12.4)/4.85 + 0.5) - 0.5)*4.85;
    float sk = abs(fract((x + 14.6)/3.9 + 0.5) - 0.5)*3.9;
    float mouth = max(exp(-pk*pk/0.075)*step(zr, 0.14), exp(-sk*sk/0.012)*step(zr, -0.04))*step(abs(x - 2.5), 18.6);
    float run = smoothstep(0.35, 0.72, NT(vec2(x*3.1 + side*0.3, y*0.17)).b)*0.75 + 0.35;
    float stain = clamp(mouth*run*exp(min(zr, 0.0)/1.15), 0.0, 1.0)*step(0.35, y);
    s.alb = mix(s.alb, mix(vec3(0.052,0.040,0.016), vec3(0.030,0.052,0.034), NT(vec2(x*0.7, y*0.9)).g), stain*0.62);
    s.rough = mix(s.rough, 0.62, stain);
    rust = clamp(rust, 0.0, 1.0);
    s.alb = mix(s.alb, mix(vec3(0.075,0.026,0.008), vec3(0.20,0.082,0.018), gr.a), rust*0.78); s.rough = mix(s.rough, 0.72, rust);
    s.porous = ochre ? 0.78 : 0.82;
  }
}

void deck(inout Surf s){
  float x = vObj.x, z = vObj.z;
  float PW = 0.142; float rowF = z/PW + 100.0; float row = floor(rowF); float fv = (rowF-row)*PW;
  float L = 5.6 + hash11(row*1.7)*2.4; float uu = x + hash11(row*5.3)*L;
  float pid = hash12(vec2(floor(uu/L), row));
  float seam = lineAA(min(fv, PW-fv), 0.0046), butt = lineAA(wrapDist(uu, L), 0.0044);
  float pitch = max(seam, butt);
  vec4 w1 = wood(vec2(x*0.31 + pid*5.0, z*1.9 + pid)), w2 = wood(vec2(x*0.11 + pid, z*0.7));
  vec3 base = mix(vec3(0.235,0.172,0.105), vec3(0.40,0.325,0.215), clamp(w2.a*1.3-0.15 + (pid-0.5)*0.75, 0.0, 1.0));
  base *= 0.82 + 0.32*w1.r;
  base = mix(base, base*0.55, w1.g*0.5*fineF(0.01));
  base = mix(base, vec3(0.10,0.075,0.048), w1.b*0.55);
  // paths bleached and worn smooth by feet and holystones
  float walk = exp(-pow((abs(z)-2.35)/1.05, 2.0))*0.8 + exp(-pow((x+28.4)/1.6,2.0) - pow(z/1.9,2.0)) + 0.25;
  walk *= smoothstep(0.30,0.68, NT(vec2(x*0.047, z*0.13)).r*0.62 + NT(vec2(x*0.21, z*0.33)).g*0.38);
  base = mix(base, vec3(0.46,0.40,0.29)*(0.9+0.2*w1.r), clamp(walk,0.0,1.0)*0.62);
  // salt-grey weathering and grime
  float grey = smoothstep(0.45,0.75, NT(vec2(x*0.031, z*0.052)+0.4).g);
  base = mix(base, vec3(dot(base, vec3(0.333)))*vec3(1.02,1.0,0.96), grey*0.4);
  vec4 gr = grime(vec2(x*0.29, z*0.29));
  float edgeG = smoothstep(0.55, 0.1, vAux.z);     // aux.z = distance to the waterway
  base *= 1.0 - edgeG*0.38 - gr.b*0.10;
  base = mix(base, vec3(0.045,0.032,0.02), smoothstep(0.66,0.8, gr.a*0.6+NT(vec2(x,z)*0.37).b*0.4)*0.42);
  // treenail plugs at the beams
  float bm = wrapDist(x + 0.21, 1.18);
  float plug = length(vec2(bm, min(abs(fv-0.038), abs(fv-PW+0.038))));
  float plug2 = length(vec2(abs(wrapDist(uu,L)-0.06), min(abs(fv-0.038), abs(fv-PW+0.038))));
  float pm = (1.0-smoothstep(0.0095,0.013,min(plug,plug2)))*fineF(0.03);
  base = mix(base, base*0.58, pm*0.8);
  // pitch squeezed up from the seams in the sun and trodden flat
  float blob = smoothstep(0.66, 0.74, NT(vec2(x*2.3, row*0.173)).a)*smoothstep(0.52, 0.66, NT(vec2(x*0.31, row*0.61)).g);
  pitch = max(pitch, blob*(1.0 - smoothstep(0.006, 0.019, min(fv, PW-fv))));
  // brown stains running to each scupper along the waterway
  float sc = abs(fract((x + 14.6)/3.9 + 0.5) - 0.5)*3.9;
  base = mix(base, vec3(0.062,0.040,0.020), exp(-sc*sc/0.09)*smoothstep(0.75, 0.0, vAux.z)*step(abs(x-2.0), 18.0)*0.62*(0.5+NT(vec2(x*1.7, z*2.9)).b));
  // scars where casks and spars have been dragged
  float scar = smoothstep(0.80, 0.86, NT(vec2(x*0.09 + z*0.05, z*2.7 - x*0.4)).b)*smoothstep(0.55, 0.7, NT(vec2(x,z)*0.07).r);
  base = mix(base, base*1.5 + 0.02, scar*0.5);
  s.alb = mix(base, vec3(0.0085,0.0072,0.0062), pitch*0.94);
  s.rough = mix(0.76 - walk*0.12 + gr.b*0.08, 0.30, pitch);
  s.h += (-pitch*0.0021 + (w1.g*0.5 - w1.b)*0.0007 + sin(PI*fv/PW)*0.0012)*fineF(0.03) + (pid-0.5)*0.0016*fineF(0.1);
  s.porous = 0.52; s.gloss = 0.88;
}

void paintWood(inout Surf s, vec3 col, float rough, float wear){
  vec3 q = vObj;
  vec4 gr = grime(vUv*0.43 + vec2(q.x, q.y)*0.05);
  s.alb = col*(0.90 + 0.18*NT(vUv*0.21).g);
  float streak = smoothstep(0.52,0.78, grime(vec2((q.x+q.z)*0.62, q.y*0.12)).g)*(1.0-abs(vObjN.y));
  s.alb = mix(s.alb, s.alb*vec3(0.62,0.52,0.38), streak*0.55*wear);
  vec4 fine = grime(vUv*1.37 + vec2(q.z, q.y)*0.11);
  float area = smoothstep(0.50,0.80, NT(vUv*0.31+0.3).b)*wear;
  float chip = max(gr.r*0.82, fine.r*0.6)*area;                             // through the top coat
  float deep = chip*smoothstep(0.42, 0.62, NT(vUv*2.9 + 0.71).a);           // and on to the wood
  vec3 primer = hash12(floor(vUv*0.7)) > 0.5 ? vec3(0.185,0.058,0.030) : vec3(0.21,0.205,0.185);
  s.alb = mix(s.alb, primer, chip*0.92);
  vec4 wd = wood(vUv*vec2(0.6, 2.4));
  s.alb = mix(s.alb, mix(vec3(0.075,0.050,0.028), vec3(0.205,0.140,0.075), wd.r), deep);
  float lip = clamp(fwidth(chip)*1.8, 0.0, 1.0)*fineF(0.008);
  s.alb *= 1.0 - lip*0.22; s.h -= (chip*0.00045 + deep*0.0004)*fineF(0.012);
  s.alb *= 1.0 - gr.b*0.14*wear;
  s.rough = rough + gr.b*0.18 + chip*0.22 + deep*0.12;
  float tg = lineAA(wrapDist(vUv.y, 0.135), 0.0022)*step(0.5, vAux.z);
  s.alb *= 1.0 - tg*0.45;
  s.h += (-tg*0.002 + (wood(vUv*vec2(0.3,2.1)).r-0.5)*0.00045)*fineF(0.02);
  s.porous = 0.8;
}
void varnish(inout Surf s, vec3 deep, vec3 light, float rough){
  vec4 w = wood(vUv*vec2(0.42, 1.65) + vAux.w*0.31);
  vec4 w2 = wood(vUv*vec2(0.13, 0.52) + 0.4);
  s.alb = mix(deep, light, clamp(w.r*0.75 + w2.a*0.5 - 0.2, 0.0, 1.0));
  s.alb *= 1.0 - w.g*0.28*fineF(0.006);
  vec4 gr = grime(vUv*0.7);
  float worn = smoothstep(0.55,0.78, NT(vUv*0.19).r);
  s.rough = rough + worn*0.22 + gr.b*0.1;
  s.alb = mix(s.alb, s.alb*vec3(1.2,1.12,1.0)+0.012, worn*0.35);
  s.h += (w.g*-0.0003 + (w.r-0.5)*0.00025)*fineF(0.01);
  s.porous = 0.72;
  knots(s, vUv + vAux.w*0.17, 0.10);
}

void material(inout Surf s, int id){
  if(id==1){ hull(s); }
  else if(id==2){ deck(s); }
  else if(id==3){ paintWood(s, vec3(0.60,0.575,0.50)*vTint, 0.40, 0.85); }
  else if(id==32){ paintWood(s, vec3(0.50,0.485,0.40)*vTint, 0.46, 1.0); }
  else if(id==4){ varnish(s, vec3(0.045,0.014,0.0055)*vTint, vec3(0.185,0.075,0.026)*vTint, 0.24); }
  else if(id==5){ varnish(s, vec3(0.145,0.068,0.022), vec3(0.40,0.235,0.096), 0.36);
    float gz = smoothstep(0.52,0.76, NT(vUv*vec2(0.09,0.4)+vAux.w).g); s.alb = mix(s.alb, vec3(0.17,0.14,0.10), gz*0.4); s.porous = 0.65; }
  else if(id==6){ paintWood(s, vec3(0.0125,0.012,0.012), 0.38, 0.7); }
  else if(id==7){
    float r = smoothstep(0.48,0.70, grime(vUv*0.9 + vObj.xy*0.11).a*0.62 + tri3(vObj*1.7, vObjN)*0.48);
    s.alb = mix(vec3(0.019,0.018,0.0175), mix(vec3(0.088,0.030,0.008), vec3(0.19,0.078,0.022), grime(vUv*2.3).b), r*0.82);
    float bloom = smoothstep(0.62, 0.78, tri3(vObj*11.0+3.0, vObjN))*smoothstep(0.30, 0.55, r);
    s.alb = mix(s.alb, vec3(0.34,0.125,0.022), bloom*0.75);
    s.alb = mix(s.alb, vec3(0.016,0.012,0.009), smoothstep(0.66, 0.74, tri3(vObj*5.3+19.0, vObjN))*0.8);   // old tar clinging
    s.rough = mix(0.45, 0.84, r); s.metal = mix(0.55, 0.05, r); s.h += (tri3(vObj*7.0, vObjN)-0.5)*0.0007*r*fineF(0.01); s.porous = 0.85;
  } else if(id==8){
    float pol = clamp(vAux.z + (tri3(vObj*2.3, vObjN)-0.5)*1.5, 0.0, 1.0);
    vec3 tarn = mix(vec3(0.125,0.098,0.040), vec3(0.055,0.145,0.105), smoothstep(0.56,0.72, tri3(vObj*4.9+7.0, vObjN)));
    s.alb = mix(tarn, vec3(0.86,0.60,0.245), pol); s.metal = mix(0.35, 1.0, pol); s.rough = mix(0.58, 0.19, pol) + grime(vUv*3.0).b*0.07; s.porous = 0.95;
  } else if(id==9){
    float dirt = smoothstep(0.50,0.74, tri3(vObj*3.1, vObjN)*0.65 + grime(vUv*1.3).a*0.35);
    s.alb = mix(vec3(0.84,0.585,0.19), vec3(0.085,0.052,0.014), dirt*0.72); s.metal = mix(0.96, 0.4, dirt); s.rough = mix(0.30, 0.62, dirt); s.porous = 0.95;
  } else if(id==10){
    paintWood(s, vTint, 0.40, 0.55);
    float fz = tri3(vObj*5.5, vObjN); s.alb *= 0.78 + 0.45*fz; s.h += (fz-0.5)*0.0018*fineF(0.02);
  } else if(id==11){
    vec4 cv = texture(uCanvasTex, vUv*3.1);
    s.alb = vec3(0.52,0.465,0.35)*(0.78+0.36*NT(vUv*0.23+vAux.w).g)*vTint;
    s.alb = mix(s.alb, s.alb*vec3(0.7,0.62,0.48), smoothstep(0.55,0.8, texture(uCanvasTex, vUv*0.23).a)*0.6);
    float cr = NT(vec2(vUv.x*1.9, vUv.y*0.24) + NT(vUv*0.31).r*0.3).b;
    s.h += (cr-0.5)*0.026*fineF(0.06) + (cv.r-0.5)*0.0005*fineF(0.01);
    s.rough = 0.92; s.porous = 0.58; s.gloss = 0.35;
  } else if(id==12){
    vec4 cv = texture(uCanvasTex, vUv*4.0);
    s.alb = vec3(0.020,0.022,0.019)*(0.7+0.7*NT(vUv*0.4).g); s.rough = 0.46 + 0.2*NT(vUv).b;
    s.h += (NT(vUv*0.85).g-0.5)*0.016*fineF(0.1) + (cv.r+cv.g-1.0)*0.0005*fineF(0.01); s.porous = 0.8;
  } else if(id==13){
    float tw = fract(vUv.x*26.0 + vUv.y*38.0);
    float st = sin(tw*PI);
    s.alb = mix(vec3(0.15,0.098,0.045), vec3(0.37,0.27,0.135), NT(vUv*0.7+vAux.w).g)*(0.55+0.55*st*fineF(0.012)+0.28*(1.0-fineF(0.012)));
    s.alb *= vTint; s.rough = 0.88; s.h += st*0.0035*fineF(0.014); s.porous = 0.5; s.gloss = 0.4;
  } else if(id==14){
    int e = int(vAux.z+0.5);
    s.alb = vec3(0.02); s.rough = 0.08; s.emit = uEmit[e]*(0.75 + 0.5*pow(max(0.0, dot(normalize(vNormalW), normalize(uCamPos-vWorld))), 2.0));
  } else if(id==36){
    int e = int(vAux.z+0.5);
    float mul = max(lineAA(wrapDist(vUv.x, 0.16), 0.008), lineAA(wrapDist(vUv.y, 0.2), 0.008));
    float curtain = 0.55 + 0.75*NT(vUv*0.9 + vAux.w*3.0).g;
    s.alb = mix(vec3(0.012,0.016,0.019), vec3(0.03,0.015,0.007), mul); s.rough = mix(0.04, 0.35, mul); s.emit = uEmit[e]*curtain*(1.0-mul);
  } else if(id==15){
    s.alb = vTint*(0.84+0.3*tri3(vObj*9.0, vObjN)); s.rough = 0.54; s.porous = 0.92; s.gloss = 0.5;
  } else if(id==16){
    float w = tri3(vObj*21.0, vObjN), f = tri3(vObj*vec3(3.0,9.0,3.0), vObjN);
    s.alb = vTint*(0.80+0.34*w)*(0.86+0.28*tri3(vObj*2.0, vObjN)); s.rough = 0.93; s.h += (f-0.5)*0.012*fineF(0.05); s.porous = 0.48; s.gloss = 0.3;
  } else if(id==17){
    float f = tri3(vObj*vec3(3.5,10.0,3.5), vObjN);
    s.alb = vTint*(0.82+0.32*tri3(vObj*2.6, vObjN)); s.rough = 0.40; s.h += (f-0.5)*0.014*fineF(0.05); s.porous = 0.85; s.gloss = 0.95;
  } else if(id==18){
    s.alb = vTint*(0.7+0.6*tri3(vObj*11.0, vObjN)); s.rough = 0.47; s.porous = 0.75;
  } else if(id==19){
    s.alb = vTint*(0.6+0.8*tri3(vObj*vec3(40.0,8.0,40.0), vObjN)); s.rough = 0.66; s.porous = 0.7;
  } else if(id==20){
    vec2 u = vUv;
    vec3 paper = vec3(0.58,0.50,0.345)*(0.9+0.2*NT(u*1.7).g);
    paper = mix(paper, paper*vec3(0.72,0.6,0.42), smoothstep(0.56,0.8,NT(u*0.7+0.3).r)*0.6);
    float land = NT(u*0.62+vec2(0.13,0.52)).r*0.75 + NT(u*2.3).g*0.25 + (u.y-0.5)*0.22;
    float isLand = smoothstep(0.545,0.550,land);
    paper = mix(paper, vec3(0.43,0.335,0.19)*(0.9+0.2*NT(u*9.0).b), isLand);
    vec3 ink = vec3(0.045,0.028,0.014);
    float aaU = max(fwidth(u.x), 0.0006);
    float coast = 1.0 - smoothstep(0.0012, 0.0012+aaU*2.0, abs(land-0.547)*0.35);
    float c2 = (1.0 - smoothstep(0.0004, 0.0004+aaU*2.0, abs(land-0.522)*0.35))*0.5 + (1.0 - smoothstep(0.0004, 0.0004+aaU*2.0, abs(land-0.495)*0.35))*0.3;
    vec2 gc = u*vec2(44.0,30.0); vec2 id2 = floor(gc); vec2 fp = fract(gc)-0.5-(hash22(id2)-0.5)*0.5;
    float snd = step(0.45, hash12(id2+3.0))*(1.0-isLand)*step(abs(fp.y),0.16)*step(abs(fp.x),0.2)*step(0.5, hash12(floor((fp+0.5)*vec2(9.0,6.0))+id2));
    float grat = max(1.0-smoothstep(0.0006, 0.0006+aaU, wrapDist(u.x,0.166)), 1.0-smoothstep(0.0006, 0.0006+aaU, wrapDist(u.y,0.2)));
    vec2 rc = (u-vec2(0.78,0.30))*vec2(1.5,1.0); float rr = length(rc); float an = atan(rc.y,rc.x);
    float rose = max(1.0-smoothstep(0.001,0.001+aaU,abs(rr-0.12)), 1.0-smoothstep(0.001,0.001+aaU,abs(rr-0.095)));
    rose = max(rose, (1.0-smoothstep(0.0008,0.0008+aaU, wrapDist(an, PI/16.0)*rr))*step(rr,0.12)*step(0.02,rr));
    vec2 A=vec2(0.12,0.16), B=vec2(0.36,0.36), C=vec2(0.57,0.40), D=vec2(0.71,0.62);
    float course = 1e3; vec2 P0[3] = vec2[3](A,B,C); vec2 P1[3] = vec2[3](B,C,D);
    for(int k=0;k<3;k++){ vec2 pa=u-P0[k], ba=P1[k]-P0[k]; float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); course=min(course, length((pa-ba*h)*vec2(1.5,1.0))); }
    float pencil = 1.0-smoothstep(0.0014, 0.0014+aaU*1.5, course);
    float fix = 0.0; vec2 F[4] = vec2[4](A,B,C,D);
    for(int k=0;k<4;k++){ float d = length((u-F[k])*vec2(1.5,1.0)); fix = max(fix, max(1.0-smoothstep(0.0013,0.0013+aaU,abs(d-0.016)), 1.0-smoothstep(0.003,0.003+aaU,d))); }
    float border = 1.0-smoothstep(0.002,0.002+aaU, abs(min(min(u.x,1.0-u.x), min(u.y,1.0-u.y))-0.03));
    paper = mix(paper, ink, clamp(coast*0.85 + c2 + snd*0.7 + grat*0.3 + rose*0.55 + border*0.8, 0.0, 1.0));
    paper = mix(paper, vec3(0.09,0.09,0.10), max(pencil*0.78, fix*0.85));
    s.alb = paper; s.rough = 0.82; s.porous = 0.7; s.h += (NT(u*3.1).g-0.5)*0.0012*fineF(0.01);
  } else if(id==21){
    float a = tri3(vObj*0.043, vObjN), b = tri3(vObj*0.19, vObjN), c = tri3(vObj*0.8, vObjN);
    s.alb = mix(vec3(0.042,0.037,0.030), vec3(0.135,0.118,0.092), clamp(a*0.7+b*0.6-0.15,0.0,1.0))*(0.75+0.5*c);
    float strat = 0.5+0.5*sin(vObj.y*1.35 + a*9.0); s.alb *= 0.82+0.3*strat;
    float turf = smoothstep(0.72,0.9,vObjN.y + (b-0.5)*0.35)*smoothstep(8.0,16.0,vObj.y);
    s.alb = mix(s.alb, vec3(0.040,0.050,0.018)*(0.7+0.7*c), turf);
    s.alb = mix(s.alb, s.alb*0.35, 1.0-smoothstep(1.5,4.5,vObj.y + (b-0.5)*3.0));
    s.rough = 0.9; s.h += (b-0.5)*0.9*fineF(2.0) + (c-0.5)*0.18*fineF(0.5); s.porous = 0.6;
  } else if(id==22){
    float blk = max(lineAA(wrapDist(vObj.y, 0.46), 0.011), lineAA(wrapDist(vUv.x + floor(vObj.y/0.46)*0.45, 0.9), 0.01));
    s.alb = vec3(0.66,0.65,0.60)*(0.85+0.25*tri3(vObj*0.9, vObjN))*vTint;
    s.alb *= 1.0 - blk*0.28 - smoothstep(0.5,0.75, grime(vec2((vObj.x+vObj.z)*0.4, vObj.y*0.06)).g)*0.28;
    s.rough = 0.85; s.h += -blk*0.012; s.porous = 0.65;
  } else if(id==23){
    float pw = 0.56, ph = 0.86;
    vec2 c = vec2(wrapDist(vUv.x, pw), wrapDist(vUv.y - 0.12, ph));
    float inset = smoothstep(0.052,0.062,c.x)*smoothstep(0.052,0.062,c.y);
    vec2 q = vec2(pw*0.5 - c.x, ph*0.5 - c.y);
    varnish(s, vec3(0.040,0.012,0.0048), vec3(0.17,0.066,0.022), 0.23);
    s.alb *= mix(0.86, 1.22, inset);
    float bevelM = lineAA(min(c.x,c.y)-0.060, 0.008);
    s.h += inset*-0.006 + bevelM*0.004; s.alb *= 1.0 - bevelM*0.25;
  } else if(id==24){
    paintWood(s, vec3(0.50,0.46,0.37)*vTint, 0.48, 0.65);
  } else if(id==25){
    float PW = 0.27; float row = floor(vUv.y/PW); float pid = hash11(row+floor(vUv.x/3.7+hash11(row))*13.0);
    vec4 w = wood(vUv*vec2(0.27,1.2) + pid);
    s.alb = mix(vec3(0.046,0.028,0.014), vec3(0.175,0.115,0.062), clamp(w.r*0.8+pid*0.5-0.15,0.0,1.0));
    float seam = lineAA(wrapDist(vUv.y, PW), 0.006) + lineAA(wrapDist(vUv.x + hash11(row)*3.7, 3.7), 0.004);
    vec4 gr = grime(vUv*0.31);
    s.alb *= 1.0 - min(seam,1.0)*0.75; s.alb = mix(s.alb, vec3(0.018,0.012,0.007), gr.a*0.42);
    s.rough = 0.80 - gr.b*0.1; s.h += (-min(seam,1.0)*0.005 + (w.r-0.5)*0.0016 - w.b*0.001)*fineF(0.02); s.porous = 0.55;
  } else if(id==26){
    float stave = lineAA(wrapDist(vUv.x, 0.115), 0.0028);
    float sid = hash11(floor(vUv.x/0.115) + vAux.w*91.0);
    vec4 w = wood(vec2(vUv.y*0.55 + sid*3.0, vUv.x*2.1));
    s.alb = mix(vec3(0.062,0.032,0.012), vec3(0.235,0.140,0.058), clamp(w.r*0.75+sid*0.4-0.1,0.0,1.0))*vTint;
    s.alb *= 1.0 - stave*0.7;
    float H = max(vAux.z, 0.2); float t = vUv.y/H;
    float hoop = max(max(lineAA((t-0.07)*H, 0.024), lineAA((t-0.93)*H, 0.024)), max(lineAA((t-0.27)*H, 0.019), lineAA((t-0.73)*H, 0.019)));
    float rr = smoothstep(0.45,0.7, grime(vUv*1.7).a);
    s.alb = mix(s.alb, mix(vec3(0.022,0.021,0.020), vec3(0.12,0.046,0.012), rr), hoop);
    s.metal = hoop*(1.0-rr)*0.6; s.rough = mix(0.68, 0.5, hoop); s.h += -stave*0.002 + hoop*0.004; s.porous = 0.6;
  } else if(id==27){
    vec2 p = vUv*95.0; float wv = 0.5+0.25*sin(p.x*TAU)*fineF(0.012) + 0.25*sin(p.y*TAU)*fineF(0.012);
    s.alb = vec3(0.235,0.165,0.082)*(0.62+0.62*wv)*(0.8+0.4*NT(vUv*0.6+vAux.w).g)*vTint; s.rough = 0.95;
    s.h += (wv-0.5)*0.0022 + (NT(vUv*0.9).g-0.5)*0.014*fineF(0.1); s.porous = 0.5;
  } else if(id==28){
    float PW = 0.16; float row = floor(vUv.y/PW); float pid = hash11(row*3.3+vAux.w*17.0);
    vec4 w = wood(vUv*vec2(0.5,1.9) + pid);
    s.alb = mix(vec3(0.115,0.072,0.032), vec3(0.34,0.23,0.115), clamp(w.r*0.7+pid*0.5-0.1,0.0,1.0))*vTint;
    s.alb *= 1.0 - lineAA(wrapDist(vUv.y, PW), 0.004)*0.72;
    vec2 st = vUv*vec2(13.0,19.0); float mark = step(0.62, hash12(floor(st*vec2(1.0,0.5))+vAux.w*7.0))*step(abs(fract(vUv.x*1.3+vAux.w)-0.5),0.2)*step(abs(fract(vUv.y*2.1)-0.5),0.12)*step(0.45,hash12(floor(st*2.0)));
    s.alb = mix(s.alb, vec3(0.012,0.01,0.008), mark*0.75); s.rough = 0.78; s.h += (w.r-0.5)*0.0012*fineF(0.02); s.porous = 0.55;
  } else if(id==29){
    float f = tri3(vObj*vec3(4.0,7.0,4.0), vObjN);
    s.alb = vTint*(0.78+0.4*tri3(vObj*13.0, vObjN)); s.rough = 0.95; s.h += (f-0.5)*0.022*fineF(0.07); s.porous = 0.5; s.gloss = 0.3;
  } else if(id==30){
    s.alb = vTint*(0.75+0.5*NT(vUv*2.0+vAux.w).g); s.rough = 0.55;
    float band = lineAA(abs(vUv.y-0.045), 0.004) + lineAA(abs(vUv.y-0.17), 0.004);
    s.alb = mix(s.alb, vec3(0.6,0.42,0.13), min(band,1.0)*0.8); s.metal = min(band,1.0)*0.7;
  } else if(id==31){
    s.alb = vTint; s.rough = vAux.z; s.metal = vAux.w;
  } else if(id==33){
    paintWood(s, vTint, 0.42, 0.75);
    float lap = fract(vUv.y/0.145);
    s.h += (lap*0.007)*fineF(0.07); s.alb *= 1.0 - lineAA(wrapDist(vUv.y,0.145),0.004)*0.38;
  } else if(id==34){
    float f = tri3(vObj*vec3(14.0,40.0,14.0), vObjN);
    s.alb = vTint*(0.82+0.36*f); s.rough = 0.72;
  } else if(id==38){
    // a ruled log page filled in by hand: columns for hour, knots, fathoms, courses, winds and remarks
    vec2 u = vUv; float aa = max(max(fwidth(u.x), fwidth(u.y)), 0.0004);
    vec3 paper = vec3(0.60,0.535,0.38)*(0.9+0.2*NT(u*1.9+vAux.z).g);
    paper = mix(paper, paper*vec3(0.74,0.62,0.44), smoothstep(0.55,0.8,NT(u*0.8+0.7+vAux.z).r)*0.65);
    float rowH = 0.047; float row = floor((u.y-0.1)/rowH); float ry = u.y - 0.1 - (row+0.5)*rowH;
    float ruled = 1.0 - smoothstep(0.0, aa*1.6, abs(abs(ry) - rowH*0.5));
    ruled *= step(0.1,u.y)*step(u.y,0.95)*step(0.04,u.x)*step(u.x,0.97);
    float col = 0.0; float cx[5] = float[5](0.04, 0.14, 0.23, 0.33, 0.52);
    for(int i=0;i<5;i++) col = max(col, 1.0 - smoothstep(0.0, aa*1.6, abs(u.x-cx[i])));
    col *= step(0.05,u.y)*step(u.y,0.95);
    // cursive strokes: looping lines broken into words; later rows not yet written
    float word = step(0.22, hash12(vec2(floor(u.x*17.0 + hash11(row)*3.0), row + vAux.z*31.0)));
    float fill = step(row, 11.0 + vAux.z*3.0) * step(0.0,row) * step(0.05,u.x) * step(u.x, vAux.z > 0.5 ? 0.35 + 0.6*hash11(row*3.7) : 0.96);
    float ph = u.x*610.0 + row*7.3;
    float wy = ry + 0.0085*sin(ph)*sin(u.x*173.0+row*2.0) + 0.004*sin(ph*0.53+1.0) - 0.002;
    float lean = 0.006*sin(u.x*401.0 + row*5.0);
    float stroke = (1.0 - smoothstep(0.0012, 0.0012+aa*1.4, abs(wy - lean))) * word * fill;
    float dense = word*fill*step(abs(ry), 0.012)*0.22*smoothstep(0.0015, 0.004, aa);
    float head = (1.0 - smoothstep(0.003, 0.003+aa*2.0, abs(u.y-0.055 + 0.01*sin(u.x*220.0)*sin(u.x*57.0))))*step(0.2,u.x)*step(u.x,0.8);
    paper = mix(paper, vec3(0.30,0.10,0.08), ruled*0.34);
    paper = mix(paper, vec3(0.25,0.09,0.07), col*0.55);
    paper = mix(paper, vec3(0.025,0.018,0.016), clamp(stroke*0.9 + dense + head*0.9, 0.0, 1.0));
    float gutter = vAux.z > 0.5 ? u.x : 1.0-u.x;
    paper *= 0.55 + 0.45*smoothstep(0.0, 0.14, gutter);
    s.alb = paper; s.rough = 0.8; s.porous = 0.7;
  } else if(id==37){
    vec2 q = vObj.xz;
    float h1 = sin(q.x*5.1 + uTime*2.3 + sin(q.y*3.0)) * 0.5 + sin(q.y*7.7 - uTime*3.1 + q.x*1.3)*0.3 + (NT(q*0.7 + uTime*0.07).g-0.5)*1.4;
    s.alb = vec3(0.011,0.0085,0.005) + vec3(0.03,0.024,0.012)*smoothstep(0.62,0.8, NT(q*1.3 - uTime*0.02).b);
    s.rough = 0.035; s.h += h1*0.0055;
  } else if(id==35){
    s.alb = vTint*(0.92+0.16*tri3(vObj*3.0, vObjN)); s.rough = 0.19; s.porous = 1.0;
  } else { s.alb = vTint; s.rough = 0.6; }
}

void main(){
  if(uClipPlane.y > 0.5 && vWorld.y < uClipPlane.w) discard;
  int id = int(vAux.x + 0.5);
  float room = vAux.y;
  // openings cut through decks and deckheads (hatches, skylights, companionway)
  if(vAux.w > 0.5 && vAux.w < 1.5){
    for(int i=0;i<16;i++){
      vec4 h = uDeckHoles[i]; if(h.y <= h.x) continue;
      if(vObj.x > h.x && vObj.x < h.y && vObj.z > h.z && vObj.z < h.w) discard;
    }
  }
  if(uSection.w > 0.5){ vec3 sp_ = (uShipInv*vec4(vWorld,1.0)).xyz; if(uSection.x*sp_.x + uSection.y*sp_.z > uSection.z) discard; }
  if(vAux.w > 1.5 && vAux.w < 2.5){ if(vObj.y > 2.86 && vObj.y < 3.74){ for(int i=0;i<5;i++){ if(abs(vObj.z - (float(i)-2.0)*1.05) < 0.37) discard; } } }
  gPix = max(length(dFdx(vObj)), length(dFdy(vObj)));
  Surf s = Surf(vec3(0.5), 0.6, 0.0, 0.0, vec3(0.0), 0.0, 0.0, 0.7, 0.8);
  material(s, id);
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(uCamPos - vWorld);
  if(!gl_FrontFacing) N = -N;
  vec3 Ng = N;
  N = bump(N, vWorld, s.h);
  bool timber = id==3 || id==4 || id==5 || id==6 || id==11 || id==28 || id==32 || id==33;
  if(vAux.w > 2.5 && vAux.w < 3.5) endGrain(s, vUv);
  else if(id==5 || id==28 || id==25) knots(s, vUv, id==5 ? 0.16 : 0.26);
  if(room < 0.5){
    float upF = smoothstep(0.55, 0.95, Ng.y);
    // sun bleach on whatever faces the sky
    if(timber || id==1){
      float bleach = upF*smoothstep(0.30, 0.72, NT(vObj.xz*0.19 + vObj.y*0.07).r);
      float g_ = luma(s.alb);
      s.alb = mix(s.alb, vec3(g_)*vec3(1.08,1.03,0.94)*1.22 + 0.016, bleach*(id==6?0.30:0.46));
      s.rough = mix(s.rough, min(1.0, s.rough+0.26), bleach);
    }
    // salt crystals left by dried spray: hard little glints
    if(uWet < 0.55 && id != 2){
      vec3 cell = floor(vObj*210.0);
      float zone = (1.0 - smoothstep(0.7, 6.5, vObj.y))*(0.35 + 0.65*smoothstep(-8.0, 30.0, vObj.x));
      float cluster = smoothstep(0.50, 0.74, tri3(vObj*1.9, vObjN));
      float xtal = step(0.968, hash13(cell))*cluster*zone*(1.0 - uWet*1.6)*fineF(0.011);
      float crust = cluster*zone*0.16*(1.0 - fineF(0.02))*(1.0-uWet);
      s.alb = mix(s.alb, vec3(0.62,0.64,0.66), clamp(xtal + crust*0.5, 0.0, 1.0));
      s.rough = mix(s.rough, 0.10, xtal);
      if(xtal > 0.2) N = normalize(N + (hash33(cell+7.0)-0.5)*1.1);
    }
  }
  // ---------------- water on exterior surfaces --------------------------
  if(room < 0.5){
    float splash = 0.0;
    if(vWorld.y < 4.5){
      float wh = oceanHeightAt(vWorld.xz);
      float above = vWorld.y - wh;
      float nz = NT(vec2(vObj.x*0.21 + vObj.z*0.17, uTime*0.013)).g;
      splash = 1.0 - smoothstep(0.18, 0.55 + nz*0.75, above);
      if(id==1 && vObj.y < 0.35) splash = max(splash, 0.35);
    }
    float up = clamp(Ng.y, 0.0, 1.0);
    // spray lands hardest forward, low down and on the side facing the wind
    float facing = clamp(-(Ng.x*uWindDir.x + Ng.z*uWindDir.y), 0.0, 1.0);
    float reach = 0.62 + 0.30*smoothstep(-6.0, 28.0, vObj.x) + 0.22*facing + 0.14*(1.0 - smoothstep(1.0, 9.0, vObj.y));
    float patchy = NT(vec2(vObj.x*0.13 + vObj.z*0.19, vObj.y*0.21 + vObj.z*0.07)).g;
    float gw = clamp(uWet*(0.66 + 0.34*up)*mix(reach + (patchy-0.5)*0.55, 1.0, smoothstep(0.72, 1.0, uWet)), 0.0, 1.0);
    // runnels trickling down vertical faces
    if(uWet > 0.12 && abs(Ng.y) < 0.62){
      float hc = vObj.x*7.3 + vObj.z*7.9;
      float lane = NT(vec2(hc*0.031, 0.83)).a;
      float run = smoothstep(0.60,0.74, NT(vec2(hc*0.043, vObj.y*0.11 + uTime*(0.05+lane*0.09))).b);
      float thin = smoothstep(0.55,0.75, NT(vec2(hc*0.31, vObj.y*0.35 + uTime*0.21)).a);
      float rn = run*thin*smoothstep(0.1,0.5,uWet)*fineF(0.06);
      gw = clamp(gw*0.86 + rn*0.42, 0.0, 1.0);
      N = normalize(N + vec3(0.0, rn*0.05, 0.0));
    }
    // water beads up on varnish, brass and good paint
    if((id==4 || id==6 || id==8 || id==3) && uWet > 0.18 && up > 0.35){
      vec2 bq = (abs(Ng.y) > 0.6 ? vObj.xz : vec2(vObj.x + vObj.z, vObj.y))*74.0;
      vec2 cid = floor(bq); vec3 bh = hash33(vec3(cid, 5.0));
      if(bh.z < uWet*0.55){
        vec2 bd = fract(bq) - (0.28 + 0.44*bh.xy); float br = length(bd)/(0.12 + 0.2*hash12(cid+1.7));
        float bead = (1.0 - smoothstep(0.82, 1.05, br))*fineF(0.016);
        vec3 tx = normalize(cross(Ng, vec3(0.31,0.2,0.93))), ty = cross(Ng, tx);
        N = normalize(mix(N, normalize(Ng*sqrt(max(0.05, 1.0-br*br*0.8)) + (tx*bd.x + ty*bd.y)*3.4), bead));
        s.rough = mix(s.rough, 0.025, bead); s.alb *= 1.0 - bead*0.22;
      }
    }
    float wet = clamp(max(splash, gw), 0.0, 1.0);
    if(wet > 0.001){
      s.alb *= mix(1.0, s.porous, wet);
      s.rough = mix(s.rough, mix(s.rough, 0.085 + 0.09*NT(vObj.xz*0.37+vObj.y*0.21).g, s.gloss), wet);
      N = normalize(mix(N, Ng, wet*0.35));
    }
    // standing water on the deck
    if(id==2 && uWet > 0.35){
      float low = smoothstep(0.9, 0.15, vAux.z);
      float pud = smoothstep(0.58, 0.68, NT(vObj.xz*0.113).r*0.6 + NT(vObj.xz*0.47).g*0.4 + low*0.16 + (uRain-0.5)*0.08)*up*smoothstep(0.35,0.75,uWet);
      if(pud > 0.001){
        s.rough = mix(s.rough, 0.035, pud); s.alb *= mix(1.0, 0.8, pud); N = normalize(mix(N, Ng, pud));
      }
      if(uRain > 0.05){
        vec2 g = vec2(0.0); vec2 q = vObj.xz*6.5; vec2 c = floor(q);
        for(int yy=-1;yy<=1;yy++) for(int xx=-1;xx<=1;xx++){
          vec2 cc = c+vec2(xx,yy); vec3 hh = hash33(vec3(cc, 3.0)); float ph = fract(uTime*(1.6+hh.z) + hh.x*9.0);
          vec2 d = q-(cc+hh.xy); float r = length(d); float ring = exp(-pow((r-ph*0.85)*13.0, 2.0))*(1.0-ph)*(1.0-ph)*step(hh.z, uRain);
          g += (r>1e-3?d/r:vec2(0.0))*ring*sin((r-ph*0.85)*40.0);
        }
        N = normalize(N + vec3(g.x, 0.0, g.y)*0.55*(0.35+0.65*pud)*up*fineF(0.05));
      }
    }
  }
  // specular antialiasing: widen the lobe where normals vary inside a pixel
  vec3 dn = fwidth(N); float varN = dot(dn,dn);
  s.rough = sqrt(clamp(s.rough*s.rough + min(varN*0.45, 0.18), 0.0, 1.0));
  if(uDebugBack > 0.5 && !gl_FrontFacing){ s.emit = vec3(1.4,0.0,1.4); s.alb = vec3(0.0); s.metal = 0.0; s.rough = 1.0; room = 6.0; }
  gA = vec4(sqrt(clamp(s.alb,0.0,1.0)), clamp(s.rough,0.02,1.0));
  gB = vec4(N, s.trans > 0.0 ? -s.trans : s.metal);
  gC = vec4(s.emit, floor(room + 0.5) + 0.125 + clamp(s.ao,0.0,0.99)*0.75);
}`;

const FS_SHADOWDEPTH = GLSL_PREC + `
in vec3 vWorld; in vec3 vObj; in vec4 vAux; out vec4 o;
uniform vec4 uDeckHoles[16];
void main(){
  if(vAux.w > 0.5 && vAux.w < 1.5){ for(int i=0;i<16;i++){ vec4 h = uDeckHoles[i]; if(h.y <= h.x) continue; if(vObj.x > h.x && vObj.x < h.y && vObj.z > h.z && vObj.z < h.w) discard; } }
  if(vAux.w > 1.5 && vAux.w < 2.5){ if(vObj.y > 2.86 && vObj.y < 3.74){ for(int i=0;i<5;i++){ if(abs(vObj.z - (float(i)-2.0)*1.05) < 0.37) discard; } } }
  o = vec4(1.0);
}`;
const FS_POINTDEPTH = GLSL_PREC + `
in vec3 vWorld; in vec3 vObj; in vec4 vAux; out vec4 o; uniform vec3 uLampPos;
uniform vec4 uDeckHoles[16];
void main(){
  if(vAux.w > 0.5 && vAux.w < 1.5){ for(int i=0;i<16;i++){ vec4 h = uDeckHoles[i]; if(h.y <= h.x) continue; if(vObj.x > h.x && vObj.x < h.y && vObj.z > h.z && vObj.z < h.w) discard; } }
  if(vAux.w > 1.5 && vAux.w < 2.5){ if(vObj.y > 2.86 && vObj.y < 3.74){ for(int i=0;i<5;i++){ if(abs(vObj.z - (float(i)-2.0)*1.05) < 0.37) discard; } } }
  float d = length(vWorld - uLampPos); if(d < 0.11) discard; o = vec4(d, 0.0, 0.0, 1.0);
}`;
const lampUniform = { value: V3() };

function makeMaterialSet(defines = {}, extra = {}) {
  const mk = (frag, more = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS_GBUF, fragmentShader: frag, defines: Object.assign({}, defines),
    uniforms: autoUniforms(VS_GBUF + frag, Object.assign({}, extra, more)), side: THREE.DoubleSide,
  });
  return {
    gbuf: mk(FS_GBUF),
    shadow: mk(FS_SHADOWDEPTH),
    pshadow: mk(FS_POINTDEPTH, { uLampPos: lampUniform }),
  };
}
