// Frames 258-271: mayonnaise spread over a toasted bun with a white spatula (top-down).
// Built as a lit height-field: bun, spread (growing behind the blade) and blade are signed-distance shapes.
import * as THREE from 'three';
import { NOISE, CURVE } from '../core/glsl.js';
import { curveFor } from '../core/data.js';
import { track } from '../core/util.js';
import { camXform } from '../core/data.js';

// spatula outline per key frame (screen px, same vertex order)
const SPAT = [
  [258, [[1450, 390], [1540, 400], [1790, 480], [1880, 540], [2040, 700], [2050, 1160], [1380, 1160], [1360, 860], [1340, 620], [1380, 480]]],
  [259, [[1360, 330], [1450, 340], [1700, 420], [1790, 480], [1950, 640], [1960, 1160], [1290, 1160], [1270, 800], [1250, 560], [1290, 420]]],
  [262, [[790, 262], [900, 250], [1150, 300], [1380, 400], [1500, 520], [1545, 700], [1585, 1160], [790, 1160], [750, 600], [752, 360]]],
  [265, [[425, 325], [520, 300], [800, 345], [1040, 420], [1130, 490], [1175, 560], [1255, 1160], [480, 1160], [440, 760], [405, 480]]],
  [266, [[170, 500], [280, 470], [640, 480], [860, 540], [950, 620], [1000, 700], [1170, 1160], [290, 1160], [220, 800], [140, 590]]],
  [268, [[150, 868], [260, 835], [740, 815], [860, 860], [910, 930], [940, 990], [1030, 1160], [170, 1160], [140, 1040], [120, 940]]],
  [271, [[270, 920], [420, 870], [870, 758], [990, 800], [1050, 870], [1120, 960], [1250, 1160], [330, 1160], [300, 1040], [250, 970]]],
];
const SPREAD = [[90, 1160], [88, 1030], [70, 860], [80, 667], [131, 567], [271, 446], [412, 416], [533, 336], [673, 232], [748, 172], [770, 236], [900, 236], [1035, 200], [1196, 158], [1316, 164], [1477, 262], [1558, 346], [1678, 486], [1839, 647], [1909, 748], [1990, 900], [1990, 1160], [1200, 1175], [600, 1175]];

const FRAG = /* glsl */`
${NOISE}
uniform vec2 uSpread[24]; uniform vec2 uSpat[30]; uniform float uFront; uniform vec4 uView;
${CURVE}
float sdPoly24(vec2 p){
  float d = 1e9; float s = 1.0; vec2 vj = uSpread[23];
  for(int i=0;i<24;i++){ vec2 vi = uSpread[i]; vec2 e = vj-vi, w = p-vi;
    vec2 b = w - e*clamp(dot(w,e)/dot(e,e),0.0,1.0); d = min(d, dot(b,b));
    bvec3 c = bvec3(p.y>=vi.y, p.y<vj.y, e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.0; vj = vi; }
  return s*sqrt(d);
}
float sdSpat(vec2 p){
  float d = 1e9; float s = 1.0; vec2 vj = uSpat[29];
  for(int i=0;i<30;i++){ vec2 vi = uSpat[i]; vec2 e = vj-vi, w = p-vi;
    vec2 b = w - e*clamp(dot(w,e)/dot(e,e),0.0,1.0); d = min(d, dot(b,b));
    bvec3 c = bvec3(p.y>=vi.y, p.y<vj.y, e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.0; vj = vi; }
  return s*sqrt(d);
}
float bunSd(vec2 p){
  vec2 q = p - vec2(972.0, 1035.0); q.x *= 0.99;
  float a = atan(q.y, q.x);
  return length(q) - 1026.0 - 9.0*fbm2o(vec3(a*9.0, 1.0, 2.0)) - 4.0*gnoise(vec3(a*40.0, 3.0, 1.0));
}
// returns height; mat: 0 table, 1 bun, 2 mayo, 3 blade
vec2 height(vec2 p){
  float h = 0.0, m = 0.0;
  float bd = bunSd(p);
  if(bd < 0.0){
    float edge = smoothstep(0.0, -46.0, bd);
    vec3 c1 = cells(vec3(p*0.062, 0.5) + vec3(gnoise(vec3(p*0.03,1.0))*0.8));
    vec3 c2 = cells(vec3(p*0.14, 2.5));
    float pore = smoothstep(0.5, 0.05, c1.x)*step(0.3, c1.z);
    h = 46.0*sqrt(edge) - pore*7.0 - smoothstep(0.45,0.1,c2.x)*2.4 + fbm(vec3(p*0.012,3.0))*10.0;
    m = 1.0;
  }
  vec2 wp = p + vec2(gnoise(vec3(p*0.012, 4.0)), gnoise(vec3(p*0.012, 8.0)))*13.0;
  float sd = sdPoly24(wp);
  // the spread only exists behind (right of) the travelling blade
  float front = uFront + max(0.0, p.y - 520.0)*0.04 + gnoise(vec3(p*0.011, 2.0))*26.0;
  sd = max(sd, front - p.x);
  float sp = sdSpat(p);
  // paste dragged along the leading (top and left) edge of the blade
  float lead = smoothstep(120.0, 8.0, sp + gnoise(vec3(p*0.015, 5.0))*30.0) * step(p.x, uSpat[9].x + 140.0);
  float ridge = max(0.0, 1.0 - abs(sp - 30.0 - gnoise(vec3(p*0.017,2.0))*22.0)/52.0) * step(p.x, uSpat[6].x + 90.0) * (1.0 - smoothstep(uSpat[0].y + 420.0, uSpat[0].y + 620.0, p.y));
  if(sd < 0.0 || ridge > 0.02){
    float inD = max(-sd, 0.0);
    float lip = smoothstep(0.0, 16.0, inD) * (1.0 + 0.9*exp(-pow((inD-30.0)/24.0, 2.0)));
    vec3 dp = cells(vec3(p*0.016, 6.0));
    float dimple = (1.0 - smoothstep(0.05, 0.19, dp.x))*step(0.84, dp.z)*smoothstep(40.0, 90.0, inD);
    float body = 22.0*lip + fbm(vec3(p*vec2(0.006,0.011), 1.0))*13.0 + gnoise(vec3(p*vec2(0.02,0.008),3.0))*2.4 - dimple*7.0;
    float mh = sd < 0.0 ? body : 0.0;
    mh = max(mh, ridge*(34.0 + fbm(vec3(p*0.02, 9.0))*30.0));
    if(mh > 0.5){ h = (m > 0.5 ? h*0.15 + 44.0 : 0.0) + mh; m = 2.0; }
  }
  if(sp < 0.0){ h = 108.0 + smoothstep(0.0, -34.0, sp)*7.0 + (p.x - uSpat[0].x)*0.012; m = 3.0; }
  return vec2(h, m);
}
float shadowAt(vec2 p, float h){
  // march toward the key light (upper left)
  float s = 1.0;
  for(int i=1;i<=6;i++){ float k = float(i)*11.0; vec2 q = p + vec2(-0.72,-0.55)*k; float hh = height(q).x; s = min(s, 1.0 - clamp((hh - (h + k*0.9))/14.0, 0.0, 1.0)); }
  return s;
}
void main(){
  vec2 sp0 = vec2(gl_FragCoord.x, 1080.0 - gl_FragCoord.y);
  vec2 p = (sp0 - uView.yz)/uView.x;
  vec2 hm = height(p); float h = hm.x, m = hm.y;
  float e = 2.2;
  vec2 hx = height(p+vec2(e,0.0)), hy = height(p+vec2(0.0,e)), hx0 = height(p-vec2(e,0.0)), hy0 = height(p-vec2(0.0,e));
  vec3 N = normalize(vec3(-(hx.x-hx0.x)/(2.0*e), -(hy.x-hy0.x)/(2.0*e), 1.0));
  vec3 L = normalize(vec3(-0.6, -0.5, 0.66));
  float dif = max(dot(N, L), 0.0);
  float sh = shadowAt(p, h);
  vec3 H = normalize(L + vec3(0.0,0.0,1.0));
  vec3 col;
  if(m < 0.5){
    // blurred mottled tray surface
    float a = fbm(vec3(p*0.0042, 2.0)), b = fbm(vec3(p*0.008, 11.0));
    col = mix(vec3(0.36,0.37,0.33), vec3(0.26,0.29,0.27), smoothstep(-0.25,0.25,a));
    col = mix(col, vec3(0.55,0.38,0.33), smoothstep(0.12,0.3,b));
    col *= 0.94 + 0.12*gnoise(vec3(p*0.05, 1.0));
    float drop = smoothstep(90.0, 0.0, bunSd(p - vec2(34.0, 26.0)));
    col *= 1.0 - drop*0.55;
  } else if(m < 1.5){
    float bd = bunSd(p);
    vec3 c1 = cells(vec3(p*0.062, 0.5) + vec3(gnoise(vec3(p*0.03,1.0))*0.8));
    float t = fbm(vec3(p*0.0065, 7.0)) + fbm(vec3(p*0.03, 3.0))*0.4;
    col = mix(vec3(0.63,0.39,0.21), vec3(0.45,0.22,0.09), smoothstep(-0.2,0.22,t));
    col = mix(col, vec3(0.83,0.66,0.46), smoothstep(0.55,0.12,c1.x)*step(0.42,c1.z)*0.8);
    vec3 c3 = cells(vec3(p*0.13, 4.0));
    col = mix(col, vec3(0.28,0.12,0.04), smoothstep(0.4,0.1,c3.x)*step(0.62,c3.z)*0.55);
    float crust = smoothstep(-74.0, -44.0, bd + fbm2o(vec3(p*0.02,1.0))*26.0) * (1.0 - smoothstep(-20.0, -6.0, bd));
    col = mix(col, vec3(0.2,0.08,0.025), crust*0.82);
    col = mix(col, vec3(0.80,0.68,0.50), smoothstep(-22.0, -8.0, bd)*(0.35 + 0.65*smoothstep(900.0, 200.0, p.x)));
    // lighter crumb at the lower left
    col = mix(col, vec3(0.80,0.66,0.46), smoothstep(380.0, 40.0, p.x)*smoothstep(560.0, 900.0, p.y)*0.45);
    float spec = pow(max(dot(N,H),0.0), 30.0);
    col *= 0.42 + 0.72*dif*mix(0.45,1.0,sh);
    col += vec3(1.0,0.85,0.65)*spec*0.16;
  } else if(m < 2.5){
    col = vec3(0.83,0.80,0.71);
    col = mix(col, vec3(0.80,0.77,0.75), smoothstep(500.0, 1300.0, p.x)*0.5);
    col *= 0.60 + 0.43*dif*mix(0.55,1.0,sh) + 0.09*N.z;
    col += vec3(1.0,0.97,0.9)*(pow(max(dot(N,H),0.0), 60.0)*0.35 + pow(max(dot(N,H),0.0), 9.0)*0.06);
  } else {
    col = mix(vec3(0.84,0.84,0.81), vec3(0.785,0.795,0.775), smoothstep(uSpat[0].x, uSpat[0].x+900.0, p.x));
    col *= 0.985 + 0.018*gnoise(vec3(p*vec2(0.012,0.003), 1.0));
    col *= 0.8 + 0.3*dif;
    col += pow(max(dot(N,H),0.0), 40.0)*0.1;
  }
  // soft contact shadow thrown by the blade onto the spread
  if(m < 2.5){ float s2 = sdSpat(p - vec2(26.0, 14.0)); float s1 = sdSpat(p); col *= 1.0 - 0.2*smoothstep(26.0, -6.0, s2)*step(0.0, s1)*step(uSpat[6].x - 100.0, p.x); }
  // warm falloff from the lamp
  col *= 1.04 - 0.24*smoothstep(300.0, 1500.0, length(sp0 - vec2(520.0, 150.0)));
  col += (h12(sp0 + uView.x*100.0) - 0.5)*0.018;
  outColor = vec4(shotCurve(clamp(col,0.0,1.0)), 1.0);
}`;

const flatKeys = SPAT.map(([f, p]) => [f, p.flat()]);

export default {
  id: 'mayo',
  render(f, E, g) {
    const v = track(flatKeys, f);
    // round the traced blade outline with a Catmull-Rom curve (30 points)
    const ctrl = [];
    for (let i = 0; i < 10; i++) ctrl.push(new THREE.Vector3(v[i * 2], v[i * 2 + 1], 0));
    const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
    const spat = [];
    for (let i = 0; i < 30; i++) { const p = curve.getPoint(i / 30); spat.push(new THREE.Vector2(p.x, p.y)); }
    const front = track([[258, 1330], [259, 1250], [260, 1090], [261, 910], [262, 700], [263, 520], [264, 320], [265, 270], [266, 90], [267, 50], [271, 40]], f);
    const m = camXform('mayo', f);
    E.fxPass(g, E.stage, FRAG, {
      uSpread: SPREAD.map(([x, y]) => new THREE.Vector2(x, y)),
      uSpat: spat, uFront: front, uView: new THREE.Vector4(m.s, m.tx, m.ty, 0), uLut: curveFor(f),
    }, 'mayo');
  },
};
