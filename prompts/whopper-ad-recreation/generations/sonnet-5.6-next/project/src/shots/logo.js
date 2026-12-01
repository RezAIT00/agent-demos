// Frames 659-721: the "You Rule" end ident - defocused gold fly-in, fireball, expanding ring of fire
// over charred rock, gold-foil lettering. Radius / scale curves measured from the reference.
import * as THREE from 'three';
import { NOISE } from '../core/glsl.js';
import { drawTraced, path } from '../text/traced.js';
import { camXform } from '../core/data.js';
import { track, rng } from '../core/util.js';
import { zoomBlur } from '../fx/post2d.js';

const R_KEYS = [[665, 40], [666, 120], [667, 205], [668, 240], [669, 266], [671, 296], [674, 324], [677, 356], [680, 374], [683, 398], [686, 413], [689, 424], [692, 441], [695, 470], [698, 480], [701, 498], [704, 510], [707, 521], [710, 530], [713, 544], [716, 569], [721, 594]];
const K = {
  fill: [[665, 0], [666, 0.35], [667, 0.92], [669, 1.05], [672, 1.0], [674, 0.72], [677, 0.32], [680, 0.1], [684, 0]],
  ring: [[665, 0], [666, 0.4], [667, 0.95], [669, 1.2], [674, 1.18], [680, 1.05], [689, 0.98], [698, 0.9], [707, 0.76], [713, 0.66], [721, 0.58]],
  red: [[666, 1], [668, 0.9], [669, 0.45], [672, 0]],
  width: [[667, 120], [671, 135], [677, 118], [686, 100], [698, 84], [710, 68], [721, 58]],
  gaps: [[686, 0], [695, 0.04], [701, 0.12], [707, 0.34], [713, 0.52], [721, 0.66]],
  rock: [[674, 0], [680, 0.25], [686, 0.6], [692, 0.9], [701, 1]],
  smoke: [[684, 0], [692, 0.45], [701, 0.85], [721, 1]],
  glow: [[665, 0], [667, 0.7], [669, 0.9], [674, 1.0], [680, 0.7], [689, 0.45], [701, 0.25], [721, 0.12]],
  logoScale: [[663, 2.2], [664, 1.45], [665, 1.075], [666, 0.95], [668, 0.92], [674, 0.937], [680, 0.952], [689, 0.978]],
  over: [[665, 0], [666, 0.35], [667, 0.75], [669, 0.93], [671, 0.86], [674, 0.55], [677, 0.22], [680, 0]],
};

const FIRE = /* glsl */`
${NOISE}
uniform float uR, uFill, uRing, uRed, uWidth, uGaps, uRock, uSmoke, uGlow, uTime, uZoom, uEmber, uHot;
vec3 ramp(float h, float red){
  vec3 c = mix(vec3(0.0), mix(vec3(0.15,0.03,0.012), vec3(0.2,0.01,0.01), red), smoothstep(0.02,0.26,h));
  c = mix(c, mix(vec3(0.56,0.17,0.05), vec3(0.62,0.07,0.04), red), smoothstep(0.22,0.5,h));
  c = mix(c, mix(vec3(0.97,0.60,0.27), vec3(0.97,0.34,0.16), red), smoothstep(0.42,0.68,h));
  c = mix(c, vec3(1.0,0.86,0.55), smoothstep(0.66,0.88,h));
  return mix(c, vec3(1.0,0.985,0.9), smoothstep(0.88,1.12,h));
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, 1080.0 - gl_FragCoord.y);
  vec3 col = texture(t, gl_FragCoord.xy/uRes).rgb;
  vec2 d = (px - vec2(962.0, 545.0)) * vec2(0.985, 1.01);
  float r = length(d) + 1e-3; vec2 dir = d/r; float a = atan(d.y, d.x);
  // charred rock disc
  if(uRock > 0.0){
    vec3 c1 = cells(vec3((px-vec2(962.0,545.0))/uZoom*0.058, 1.0));
    vec3 c2 = cells(vec3((px-vec2(962.0,545.0))/uZoom*0.14, 4.0));
    float n = fbm(vec3((px-vec2(962.0,545.0))/uZoom*0.012, 2.0));
    float lit = clamp(0.5 + (c1.y-c1.x)*0.5 + (c2.x-0.5)*0.35 + n*0.7, 0.0, 1.4);
    vec3 rock = mix(vec3(0.052,0.042,0.04), vec3(0.215,0.175,0.15), lit*0.8);
    float disc = 1.0 - smoothstep(uR*0.82, uR*1.04, r + n*80.0);
    col = mix(col, rock*(0.72+0.5*exp(-r/360.0)), disc*uRock*0.96);
    // dim tongues of flame breathing across the rock, brighter toward the ring
    vec2 fq = vec2(atan(d.y, d.x)*5.2, r*0.0135 - uTime*0.07);
    vec2 fw = vec2(fbm(vec3(px*0.012, uTime*0.045)), fbm(vec3(px*0.012+9.0, uTime*0.045)));
    float inner = fbm(vec3(fq + fw*2.4, uTime*0.03)) + 0.45*fbm(vec3(px*0.03 + fw*3.0, uTime*0.09));
    float band = smoothstep(uR*0.04, uR*0.82, r);
    vec3 ember = mix(vec3(0.30,0.065,0.040), vec3(0.88,0.40,0.24), smoothstep(0.10,0.52,inner));
    col *= 1.0 - disc*uRock*0.35*smoothstep(0.1,-0.35,inner)*band;
    col = mix(col, vec3(dot(col, vec3(0.3,0.55,0.15)))*vec3(0.94,0.95,1.08), disc*uRock*(1.0-uEmber)*0.7);
    col += ember * smoothstep(-0.12, 0.34, inner) * band * disc * uRock * 1.15 * uEmber;
  }
  // outer glow
  float outerD = max(r - uR, 0.0);
  vec3 gcol = mix(vec3(0.42,0.25,0.09), vec3(0.42,0.06,0.04), uRed);
  col += gcol * uGlow * exp(-outerD/150.0) * (r > uR*0.55 ? 1.0 : r/(uR*0.55));
  if(uRing > 0.0){
    float tm = uTime*0.11;
    // swirl the sampling position so the puffs curl like rolling flame
    vec2 w = vec2(fbm(vec3(px*0.017, tm)), fbm(vec3(px*0.017 + 7.3, tm*1.1)));
    vec2 w2 = vec2(fbm(vec3(px*0.045 + w*2.2, tm*1.6)), fbm(vec3(px*0.045 + w*2.2 + 3.1, tm*1.5)));
    vec2 dw = d + w*26.0 + w2*15.0;
    float heat = 0.0, smk = 0.0;
    for(int i=0;i<30;i++){
      float fi = float(i);
      vec3 rn = h33(vec3(fi, 3.7, 11.1));
      float ang = (fi + (rn.x-0.5)*0.75)/30.0*6.2831853 + uTime*0.004*(rn.y-0.5);
      float size = (30.0 + 38.0*rn.z) * clamp(uWidth/90.0, 0.92, 1.4) * (0.9 + 0.1*sin(uTime*0.35 + fi*2.1));
      float rad = uR + (rn.y-0.5)*30.0 + 8.0*sin(uTime*0.21 + fi*1.7) - size*0.18;
      vec2 c = vec2(cos(ang), sin(ang))*rad;
      vec2 q = dw - c;
      // squash along the radius: curls are wider than deep
      vec2 er = c/max(rad,1.0); vec2 et = vec2(-er.y, er.x);
      float ql = length(vec2(dot(q,er)*1.12, dot(q,et)*0.9));
      float shape = 1.0 - smoothstep(size*0.62, size*1.16, ql);
      if(shape <= 0.0) continue;
      float alive = 1.0 - smoothstep(-0.05, 0.16, uGaps*1.04 - rn.x*0.9 - 0.08);
      float outerSide = smoothstep(-size*0.7, size*0.75, dot(q, er));
      float rimv = smoothstep(size*0.25, size*0.9, ql);
      float h = shape * (0.46 + 0.34*outerSide + 0.2*rimv + 0.18*(rn.x-0.5));
      heat = max(heat, h*alive);
      smk = max(smk, shape*(1.0-alive));
    }
    float ridge = 1.0 - abs(fbm(vec3(px*0.031 + w2*2.6, tm*1.8 + 4.0))*2.1);
    float f = fbm(vec3(px*0.026 + w*3.0 - dir*tm, tm*1.2));
    float fine = fbm2o(vec3(px*0.085 + w2*3.0, tm*2.4));
    heat = heat*(0.74 + pow(max(ridge,0.0), 3.0)*0.62 + f*0.95 + fine*0.24);
    // tongues licking outward past the ring
    vec2 lq = vec2(atan(d.y, d.x)*uR*0.021, (r - uR)*0.017 - tm*2.6);
    float lick = fbm(vec3(lq + w2*1.7, tm*0.8)) + 0.5*fbm2o(vec3(lq*2.3 + w*2.0, tm*1.5));
    float lickMask = smoothstep(-uWidth*0.1, uWidth*0.3, r - uR) * (1.0 - smoothstep(uWidth*0.55, uWidth*1.75, r - uR));
    heat = max(heat, lickMask*smoothstep(0.02, 0.55, lick)*0.62*uRing*(1.0 - uGaps*0.65));
    // continuous inner band that ties the puffs together while the fire is young
    float bandD = r - (uR - uWidth*0.25) + w.x*26.0;
    float band = (1.0 - smoothstep(0.0, uWidth*0.32, bandD)) * smoothstep(-uWidth*1.25, -uWidth*0.1, bandD);
    heat = max(heat, band*(0.5 + f*0.8 + pow(max(ridge,0.0),3.0)*0.4)*(1.0 - smoothstep(0.0, 0.45, uGaps)));
    heat *= uRing*1.12;
    float streak = fbm2o(vec3(dir*17.0 + w*0.9, r*0.008 - tm*1.4));
    float wisp = smoothstep(-0.05, 0.5, streak + w2.x*0.25) * smoothstep(uR*0.25, uR*0.88, r) * (1.0 - smoothstep(uR*0.9, uR*1.0, r));
    heat = max(heat, wisp*0.5*uRing*(1.0 - uRock*0.72));
    vec3 fc = ramp(heat, uRed);
    float al = smoothstep(0.02, 0.36, heat);
    col = col*(1.0 - al*0.82) + fc*al;
    col += gcol * uRing * 0.26 * exp(-abs(r-uR)/52.0);
    float sn = smoothstep(-0.25, 0.4, f + fine*0.3);
    col += vec3(0.15,0.135,0.165) * smk * sn * uSmoke * (1.0 - al);
  }
  if(uFill > 0.0){
    vec2 w = vec2(fbm(vec3(px*0.014, uTime*0.13)), fbm(vec3(px*0.014+5.0, uTime*0.13)));
    float lob = abs(gnoise(vec3(dir*7.5 + w*0.5, uTime*0.09)))*58.0;
    float edge = 1.0 - smoothstep(uR*0.9, uR*1.12, r + w.x*30.0 - lob*0.75);
    float f = fbm(vec3(dir*9.0 + w, r*0.014 - uTime*0.18));
    float heat = edge*(0.82 + f*0.62 + 0.36*(1.0 - r/(uR+1.0)));
    heat *= min(uFill, 1.15);
    vec3 fc = ramp(heat*(1.0 + uHot*0.28), uRed);
    fc = mix(fc, vec3(1.0,0.95,0.76), uHot*0.55*smoothstep(0.45,1.0,heat));
    col = mix(col, fc, clamp(edge*uFill*(1.0+uHot*0.4), 0.0, 1.0));
    col += vec3(0.5,0.36,0.16)*uHot*exp(-max(r-uR,0.0)/95.0)*0.5*smoothstep(uR*0.4,uR,r);
  }
  outColor = vec4(col, 1.0);
}`;

const GOLD = /* glsl */`
${NOISE}
uniform sampler2D tMask, tSoft; uniform float uAlpha, uSheenX, uSheen, uHot, uOver, uTime, uZoom; uniform vec2 uOff;
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  vec3 bg = texture(t, uv).rgb;
  vec2 px = vec2(gl_FragCoord.x, 1080.0 - gl_FragCoord.y);
  float m = texture(tMask, uv).a;
  // drop shadow
  float sh = texture(tSoft, uv + vec2(-6.0, 9.0)/uRes).a;
  bg *= 1.0 - sh*0.62*uAlpha*(1.0 - uOver);
  if(m > 0.001){
    vec2 e = vec2(2.2)/uRes;
    float hx = texture(tSoft, uv + vec2(e.x,0.0)).a - texture(tSoft, uv - vec2(e.x,0.0)).a;
    float hy = texture(tSoft, uv + vec2(0.0,e.y)).a - texture(tSoft, uv - vec2(0.0,e.y)).a;
    vec2 q = (px - uOff)/uZoom;
    vec3 cr = cells(vec3(q*0.19, 3.0) + vec3(fbm2o(vec3(q*0.06, 1.0))*1.6));
    float n1 = fbm(vec3(q*0.018, 4.0)), n2 = gnoise(vec3(q*0.085, 9.0));
    float nx = fbm2o(vec3(q*0.21 + 3.0, 1.0)) - hx*2.6, ny = fbm2o(vec3(q*0.21 - 5.0, 2.0)) - hy*2.6;
    vec3 N = normalize(vec3(nx*0.42, ny*0.42, 1.0));
    vec3 L = normalize(vec3(-0.45, 0.62, 0.64));
    float dif = max(dot(N, L), 0.0);
    float spec = pow(max(dot(reflect(-L, N), vec3(0.0,0.0,1.0)), 0.0), 14.0);
    vec3 gold = mix(vec3(0.74,0.60,0.31), vec3(0.97,0.87,0.58), clamp(0.6 + n1*0.9 + (cr.y-cr.x-0.35)*0.22, 0.0, 1.0));
    gold = mix(gold, vec3(1.0,0.96,0.76), clamp(0.5 - (q.y-300.0)*0.0016 - (q.x-660.0)*0.0006 + n1*0.6, 0.0, 1.0)*0.55);
    gold *= 0.8 + 0.34*dif + n2*0.045;
    gold += vec3(1.0,0.95,0.78)*spec*0.26;
    float band = exp(-pow((q.x - uSheenX + (q.y-540.0)*0.35)/95.0, 2.0));
    gold = mix(gold, vec3(1.0,0.99,0.93), clamp(band*uSheen, 0.0, 1.0));
    float hot = exp(-dot(px-vec2(962.0,545.0), px-vec2(962.0,545.0))/(2.0*95.0*95.0));
    gold = mix(gold, vec3(1.0,0.98,0.93), clamp(hot*uHot, 0.0, 1.0));
    gold = mix(gold, bg, uOver*(0.55 + 0.45*smoothstep(0.55, 0.95, dot(bg, vec3(0.33)))));
    bg = mix(bg, gold, m*uAlpha);
  }
  float flare = exp(-dot(px-vec2(962.0,548.0), px-vec2(962.0,548.0))/(2.0*55.0*55.0));
  bg += vec3(1.0,0.9,0.75)*flare*uHot*0.85;
  outColor = vec4(bg, 1.0);
}`;

let S = null;
function init() {
  const mk = () => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; return c; };
  const mask = mk(), soft = mk();
  const tm = new THREE.CanvasTexture(mask), ts = new THREE.CanvasTexture(soft);
  for (const t of [tm, ts]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  const r = rng(404);
  const sparks = Array.from({ length: 150 }, () => ({ a: r() * 6.283, v: 3 + r() * r() * 16, r0: 60 + r() * 380, s: 0.8 + r() * r() * 3.2, ph: r() * 30, l: 14 + r() * 26, hot: r() }));
  const bokeh = Array.from({ length: 46 }, () => ({ x: r() * 1920, y: r() * 1080, s: 5 + r() * r() * 20, a: 0.08 + r() * 0.3, vx: (r() - 0.5) * 1.6, vy: -r() * 1.2, hot: r() }));
  S = { mask, soft, tm, ts, sparks, bokeh };
}

function logoTransform(f) {
  if (f >= 690) { const m = camXform('logo', f); return [m.s, m.tx, m.ty]; }
  const s = track(K.logoScale, f);
  const cx = 987, cy = 540;
  const m = camXform('logo', 690);
  const c0 = [m.s * cx + m.tx, m.s * cy + m.ty];
  const c = f >= 678 ? c0 : [track([[663, 1040], [665, 990], [668, 975], [678, c0[0]]], f), track([[663, 560], [665, 552], [668, 545], [678, c0[1]]], f)];
  return [s, c[0] - s * cx, c[1] - s * cy];
}

function drawLogoMask(f) {
  const [s, tx, ty] = logoTransform(f);
  const g = S.mask.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1920, 1080);
  g.setTransform(s, 0, 0, s, tx, ty);
  drawTraced(g, 'logo', { fill: '#fff' });
  drawTraced(g, 'logo_bk', { fill: '#fff' });
  g.fillStyle = '#fff'; g.font = '800 21px "Figtree"'; g.fillText('TM', 1279, 636);
  const q = S.soft.getContext('2d');
  q.clearRect(0, 0, 1920, 1080); q.filter = `blur(${3.2 * s}px)`; q.drawImage(S.mask, 0, 0); q.filter = 'none';
  S.tm.needsUpdate = true; S.ts.needsUpdate = true;
  return [s, tx, ty];
}

function backdrop(g, f) {
  g.fillStyle = '#020101'; g.fillRect(0, 0, 1920, 1080);
  const warm = track([[659, 0.5], [662, 0.8], [668, 0.8], [674, 1], [690, 0.85], [721, 0.5]], f);
  const soft = (x, y, rx, ry, rgb, a) => {
    g.save(); g.translate(x, y); g.scale(rx, ry);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.55, `rgba(${rgb},${a * 0.5})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
  };
  soft(1060, 1030, 800, 470, '44,27,14', 0.75 * warm);
  soft(960, 545, 780, 620, '34,19,11', 0.8 * warm);
  soft(700, 980, 340, 220, '30,20,12', 0.5 * warm);
}

function embers(g, f) {
  const amt = track([[662, 0], [663, 1], [674, 0.9], [690, 0.55], [721, 0.35]], f);
  if (amt <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const b of S.bokeh) {
    const x = b.x + b.vx * (f - 663), y = b.y + b.vy * (f - 663);
    const dx = (x - 960) / 960, dy = (y - 545) / 540;
    if (dx * dx + dy * dy < 0.5) continue;
    const gr = g.createRadialGradient(x, y, 0, x, y, b.s);
    const col = b.hot > 0.5 ? '150,70,24' : '90,80,46';
    gr.addColorStop(0, `rgba(${col},${b.a * amt})`); gr.addColorStop(0.7, `rgba(${col},${b.a * amt * 0.7})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, b.s, 0, 7); g.fill();
  }
  for (const p of S.sparks) {
    const age = (f - 663 + p.ph) % p.l;
    const rr = p.r0 + p.v * age * (f < 690 ? 1.3 : 0.7);
    const x = 962 + Math.cos(p.a) * rr, y = 545 + Math.sin(p.a) * rr * 0.9 - age * 0.8;
    const k = Math.sin((Math.PI * age) / p.l) * amt;
    g.strokeStyle = p.hot > 0.72 ? `rgba(255,236,190,${k})` : `rgba(235,110,40,${k * 0.8})`;
    g.lineWidth = p.s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(p.a) * p.s * 2.4, y - Math.sin(p.a) * p.s * 2.4); g.stroke();
  }
  g.restore();
}

export default {
  id: 'logo',
  render(f, E, g) {
    if (!S) init();
    backdrop(g, f);
    if (f <= 661) return;
    if (f === 662) {
      // the incoming ident, far too close and completely defocused
      g.save(); g.filter = 'blur(46px)';
      const blob = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, -0.12, 0, 7); g.fill(); };
      blob(1150, 960, 560, 360, 'rgba(78,62,30,0.95)'); blob(240, 900, 520, 330, 'rgba(58,56,48,0.9)'); blob(1850, 520, 270, 420, 'rgba(48,44,26,0.85)'); blob(740, 1040, 420, 220, 'rgba(70,56,30,0.8)');
      g.restore();
      return;
    }
    if (f >= 666) {
      E.fxPass(g, E.stage, FIRE, {
        uR: track(R_KEYS, f), uFill: track(K.fill, f), uRing: track(K.ring, f), uRed: track(K.red, f), uWidth: track(K.width, f),
        uGaps: track(K.gaps, f), uRock: track(K.rock, f), uSmoke: track(K.smoke, f), uGlow: track(K.glow, f), uTime: f - 663,
        uZoom: f >= 690 ? camXform('logo', f).s : 0.98,
        uEmber: track([[674, 0.9], [680, 1.0], [686, 0.75], [692, 0.42], [699, 0.2], [707, 0.08], [721, 0.05]], f),
        uHot: track([[668, 0.0], [670, 0.6], [672, 1.0], [676, 0.9], [680, 0.35], [684, 0]], f),
      }, 'fire');
    }
    const [s, tx, ty] = drawLogoMask(f);
    E.fxPass(g, E.stage, GOLD, {
      tMask: S.tm, tSoft: S.ts, uAlpha: f === 663 ? 0.92 : 1,
      uSheenX: track([[680, 560], [683, 690], [686, 880], [689, 1190], [692, 800], [695, 900], [698, 1330], [709, 560], [721, 900]], f),
      uSheen: track([[680, 0], [683, 1], [689, 0.95], [692, 0.65], [698, 0.25], [704, 0], [712, 0], [716, 0.55], [721, 0.6]], f),
      uHot: track([[663, 0], [664, 0.25], [665, 1.0], [666, 0.75], [667, 0.2], [668, 0]], f),
      uOver: track(K.over, f), uTime: f, uZoom: s, uOff: new THREE.Vector2(tx, ty),
    }, 'gold');
    embers(g, f);
    if (f === 663) zoomBlur(E, g, 960, 545, 0.2);
    if (f === 664) zoomBlur(E, g, 960, 545, 0.1);
    if (f === 665) zoomBlur(E, g, 960, 545, 0.035);
  },
};
export { path };
