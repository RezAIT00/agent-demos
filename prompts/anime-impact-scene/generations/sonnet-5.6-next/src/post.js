// post.js : procedural sky + the compositing pipeline (WebGL2)
'use strict';

const VS = `#version 300 es
in vec2 a; out vec2 v;
void main(){ v = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;

const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; mat2 m=mat2(1.62,1.18,-1.18,1.62);
  for(int i=0;i<6;i++){ s+=a*vn(p); p=m*p+3.1; a*=.5; } return s; }
`;

function mkGL(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, premultipliedAlpha: false });
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return gl;
}
function program(gl, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'a');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const cache = {};
  return {
    p,
    use() { gl.useProgram(p); return this; },
    loc(n) { return n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)); },
    f(n, ...v) { const l = this.loc(n); if (l) gl['uniform' + v.length + 'f'](l, ...v); return this; },
    i(n, v) { const l = this.loc(n); if (l) gl.uniform1i(l, v); return this; },
    v4(n, arr) { const l = this.loc(n); if (l) gl.uniform4fv(l, arr); return this; },
    v2(n, arr) { const l = this.loc(n); if (l) gl.uniform2fv(l, arr); return this; },
    c(n, c) { const [r, g, b] = hex(c); return this.f(n, r / 255, g / 255, b / 255); }
  };
}

// ============================ SKY ============================
const SKY_FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform float uTime, uStars, uCloud, uHorizon, uRays, uFlash, uMoonA, uCrater, uScale;
uniform vec3 uTop, uMid, uHor, uLit, uShade, uDeep, uMoonCol, uGlow, uFlashCol, uRayCol;
uniform vec4 uMoon;   // x, y, radius, glow
uniform vec4 uHole;   // x, y, radius, amount
uniform vec2 uPan, uRayC;
${NOISE}
float cloudD(vec2 p, float t){
  // p in screen px, y down
  float hy = uHorizon;
  float up = max(hy - p.y, 0.) / 1080.;
  float depth = 1.0/(up*1.5 + .22);
  vec2 q = vec2((p.x-960.)/1080.*depth*2.1, depth*2.6) ;
  q += vec2(t*.035, -t*.02);
  vec2 w = vec2(fbm(q*1.1 + 7.3), fbm(q*1.1 + 1.9));
  float d = fbm(q*1.25 + w*1.35);
  // towering cumulus bank near the horizon
  vec2 r = vec2(p.x/390. + t*.018, p.y/300.);
  vec2 w2 = vec2(fbm(r*1.7+4.), fbm(r*1.7+9.));
  float bankTop = hy - 120. - 330.*smoothstep(.35,.75,fbm(vec2(p.x/520.+t*.012, 2.7)));
  float bank = smoothstep(bankTop-120., bankTop+170., p.y) * (fbm(r*2.3+w2*1.6)+.18);
  return max(d*smoothstep(-.02,.3,up+.04), bank);
}
void main(){
  vec2 sp = vec2(v.x*1920., (1.-v.y)*1080.);
  vec2 p = (sp - vec2(960.,540.))/uScale + vec2(960.,540.) + uPan;
  float hy = uHorizon;
  float g = clamp(p.y/hy, 0., 1.);
  vec3 col = mix(uTop, uMid, smoothstep(0.,.62,g));
  col = mix(col, uHor, smoothstep(.55,1.,g));

  // stars
  vec2 sg = floor(p/3.2);
  float s = h21(sg);
  if(s > .9972){ float tw = .6+.4*sin(uTime*3.+s*900.); vec2 f = fract(p/3.2)-.5;
    col += uStars*tw*smoothstep(.5,.0,length(f))*(1.-g*.8)*vec3(.8,.9,1.); }

  // moon
  float md = length(p - uMoon.xy);
  float R = uMoon.z;
  if(R > 0.){
    vec3 halo = uGlow * (exp(-max(md-R,0.)/(R*.28))*.55 + exp(-max(md-R,0.)/(R*1.25))*.38) * uMoon.w;
    col += halo*uMoonA;
    float disc = smoothstep(R+1.5, R-1.5, md);
    if(disc>0.){
      vec2 m = (p-uMoon.xy)/R;
      float z = sqrt(max(1.-dot(m,m),0.));
      vec2 sm = m/(.55+.45*z);
      float maria = smoothstep(.46,.62,fbm(sm*2.1+11.));
      float fine = fbm(sm*9.+3.);
      float cr = 0.;
      for(int i=0;i<3;i++){ float sc = 4.+float(i)*4.5; vec2 c = floor(sm*sc), f = fract(sm*sc);
        vec2 jit = vec2(h21(c+float(i)*17.), h21(c.yx+float(i)*31.))*.5+.25; float rad = .08+.22*h21(c+9.);
        if(h21(c+5.)>.55){ float d = length(f-jit); cr += smoothstep(.04,0.,abs(d-rad))*.6 - smoothstep(rad,rad*.2,d)*.28; } }
      vec3 mc = uMoonCol * (1. - maria*.24 - (fine-.5)*.2 + cr*.2*uCrater);
      mc *= .82 + .18*z;
      mc += uGlow * pow(1.-z, 3.)*.55;
      col = mix(col, mc, disc*uMoonA);
    }
  }

  // clouds (with an optional hole punched through them)
  vec2 cp = p; float ring = 0.; float cut = 1.;
  if(uHole.w > 0.){
    vec2 d = (p - uHole.xy)*vec2(1., 1.75);
    float dl = length(d);
    float hr = uHole.z;
    float rough = (fbm(vec2(atan(d.y,d.x)*3.2, dl*.006 - uTime*.4))-.5)*hr*.34;
    float x = (dl + rough - hr)/(hr*.2+30.);
    cut = mix(1., smoothstep(-1.1, .25, x), uHole.w);
    ring = exp(-pow(x-.7, 2.)*1.1)*uHole.w;
    cp -= normalize(d+1e-4) * hr * .62 * exp(-pow(max(dl-hr,0.)/(hr*1.2+60.), 2.)) * uHole.w;
  }
  float t = uTime;
  float d0 = cloudD(cp, t) + ring*.2;
  vec2 L = uMoon.xy - p;
  if(uRays > 0.) L = uRayC - p;
  L = normalize(L+1e-3);
  float d1 = cloudD(cp + L*26., t) + ring*.2;
  float th = mix(.78, .42, uCloud);
  float a = smoothstep(th, th+.075, d0) * cut;
  float core = smoothstep(th+.05, th+.34, d0);
  float rim = clamp((d0 - d1)*7.5, 0., 1.);
  float near = exp(-length(p-uMoon.xy)/(R*2.2+260.));
  if(uRays>0.) near = exp(-length(p-uRayC)/560.);
  vec3 cc = mix(uShade, uDeep, core);
  float band = smoothstep(.18,.34,rim)*.45 + smoothstep(.52,.64,rim)*.55;
  cc = mix(cc, uLit, clamp(band*(.35+near*1.25), 0., 1.));
  cc += uGlow*near*.22*(1.-core*.6);
  cc = mix(cc, uHor, smoothstep(hy-260., hy+40., p.y)*.55);
  col = mix(col, cc, a);
  // thin wisps
  float wi = smoothstep(.55,.82,fbm(vec2(cp.x/620.+t*.05, cp.y/95.)));
  col = mix(col, mix(uShade,uLit,.35+near*.6), wi*.28*cut);

  // god rays
  if(uRays > 0.){
    vec2 rd = p - uRayC; float an = atan(rd.y, rd.x); float rl = length(rd);
    float beams = smoothstep(.42,.9, fbm(vec2(an*9.+uTime*.07, uTime*.11))) + .5*smoothstep(.5,.85,fbm(vec2(an*23.-uTime*.1, 4.)));
    col += uRayCol * beams * uRays * exp(-rl/1050.) * smoothstep(30.,260.,rl) * (1.-a*.55);
    col += uRayCol * exp(-rl/170.)*uRays*.75;
  }
  col = mix(col, uFlashCol, uFlash*(.35 + .65*a*(.4+rim)));
  col += (h21(sp+fract(uTime))-.5)/160.;
  o = vec4(clamp(col,0.,1.), 1.);
}`;

const SKY_PAL = {
  night: { top: '#03061a', mid: '#0e2258', hor: '#3f6a9e', lit: '#a9d4ff', shade: '#1f3568', deep: '#0a1334', moon: '#e4f3ff', glow: '#5aa6ff' },
  omen: { top: '#08030f', mid: '#2a0f35', hor: '#7a2340', lit: '#ff7a68', shade: '#35123a', deep: '#10061c', moon: '#ffd0c4', glow: '#ff4a3a' },
  blood: { top: '#120004', mid: '#6a0312', hor: '#ff3a1c', lit: '#ffb06a', shade: '#52030f', deep: '#180006', moon: '#fff0d8', glow: '#ff4a22' },
  void: { top: '#000000', mid: '#05030c', hor: '#150a24', lit: '#5a4a88', shade: '#0d0818', deep: '#030206', moon: '#bcb4e0', glow: '#4a3a88' },
  dawn: { top: '#1d2764', mid: '#a4528a', hor: '#ffb768', lit: '#fff0c4', shade: '#8e4a80', deep: '#432a62', moon: '#fff6e0', glow: '#ffc36a' }
};

class Sky {
  constructor() {
    this.canvas = newCanvas();
    this.gl = mkGL(this.canvas);
    this.prog = program(this.gl, SKY_FS);
  }
  render(o) {
    const gl = this.gl, P = this.prog.use();
    const A = SKY_PAL[o.pal || 'night'], B = SKY_PAL[o.pal2 || o.pal || 'night'], k = o.palMix || 0;
    const col = n => k > 0 ? mix(A[n], B[n], k) : A[n];
    gl.viewport(0, 0, W, H);
    P.f('uTime', o.time || 0).f('uStars', o.stars === undefined ? .9 : o.stars)
      .f('uCloud', o.cloud === undefined ? .55 : o.cloud).f('uHorizon', o.horizon || 930)
      .f('uRays', o.rays || 0).f('uFlash', o.flash || 0).f('uCrater', 1)
      .f('uScale', o.scale || 1).f('uMoonA', o.moonA === undefined ? 1 : o.moonA)
      .c('uTop', col('top')).c('uMid', col('mid')).c('uHor', col('hor')).c('uLit', col('lit'))
      .c('uShade', col('shade')).c('uDeep', col('deep')).c('uMoonCol', col('moon')).c('uGlow', col('glow'))
      .c('uFlashCol', o.flashCol || '#cfe8ff').c('uRayCol', o.rayCol || '#ffd79a')
      .f('uMoon', ...(o.moon || [1320, 300, 190, 1]))
      .f('uHole', ...(o.hole || [960, 400, 1, 0]))
      .f('uPan', ...(o.pan || [0, 0])).f('uRayC', ...(o.rayC || [960, 300]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.canvas;
  }
}

// ============================ POST ============================
const BRIGHT_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D uBase, uEmit; uniform float uThr, uBaseB;
void main(){
  vec3 b = texture(uBase,v).rgb; float l = dot(b, vec3(.299,.587,.114));
  o = vec4(texture(uEmit,v).rgb + b*smoothstep(uThr,1.,l)*uBaseB, 1.);
}`;
const COPY_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
void main(){ o = (texture(uT,v+uPx*vec2(-1,-1))+texture(uT,v+uPx*vec2(1,-1))+texture(uT,v+uPx*vec2(-1,1))+texture(uT,v+uPx*vec2(1,1)))*.25; }`;
const BLUR_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uD;
void main(){
  vec4 s = texture(uT,v)*.227027;
  s += (texture(uT,v+uD*1.3846)+texture(uT,v-uD*1.3846))*.316216;
  s += (texture(uT,v+uD*3.2308)+texture(uT,v-uD*3.2308))*.070270;
  o = s;
}`;

const COMP_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D uBase, uEmit, uB0, uB1, uB2, uB3, uSoft, uShard;
uniform vec2 uShake, uZoomC, uCAC, uRadC;
uniform float uRot, uZoom, uCA, uRadial, uShardAmt, uHaze, uTime, uBloom, uDiffuse;
uniform vec4 uWaveA[4]; uniform vec2 uWaveB[4];
uniform vec3 uLift, uGamma, uGain; uniform float uSat, uCon;
uniform vec4 uCW; uniform vec3 uCW0,uCW1,uCW2,uCW3;
uniform int uMode; uniform vec3 uToneA,uToneB,uToneC; uniform vec2 uThr;
uniform vec4 uFlash; uniform float uVig, uGrain, uBars, uSeed;
${NOISE}
vec2 toUV(vec2 p){ return vec2(p.x/1920., 1.-p.y/1080.); }
vec2 mirrorP(vec2 p){ vec2 s=vec2(1920.,1080.); return s - abs(s - abs(p)); }
vec3 scr(vec3 a, vec3 b){ return 1.-(1.-a)*(1.-clamp(b,0.,1.)); }
vec3 tapScene(vec2 p){ vec2 u = toUV(mirrorP(p)); return scr(texture(uBase,u).rgb, texture(uEmit,u).rgb); }
void main(){
  vec2 sp = vec2(v.x*1920., (1.-v.y)*1080.);
  // camera
  vec2 q = sp - uZoomC;
  float c = cos(-uRot), s = sin(-uRot);
  q = mat2(c,s,-s,c)*q / uZoom + uZoomC - uShake;
  if(uHaze>0.){
    q += (vec2(vn(q/90.+vec2(0.,uTime*7.)), vn(q/90.+vec2(5.,uTime*6.)))-.5)*uHaze;
  }
  // shockwaves: refraction + bright lip
  float lip = 0.; float split = 0.;
  for(int i=0;i<4;i++){
    float amp = uWaveA[i].w; if(amp==0.) continue;
    vec2 d = q - uWaveA[i].xy; d.y /= uWaveB[i].y;
    float dl = length(d); float x = (dl - uWaveA[i].z)/uWaveB[i].x;
    if(abs(x) < 2.5){
      float bell = exp(-x*x*1.6);
      vec2 n = normalize(d+1e-4);
      q -= n * vec2(1.,uWaveB[i].y) * amp * bell * (1. - x*.8);
      split += bell*abs(amp)*.12;
      lip += exp(-pow((x-.35)*3.4,2.)) * clamp(abs(amp)/70.,0.,1.);
    }
  }
  // fractured space
  float shardTint = 0.;
  if(uShardAmt > 0.){
    vec3 sh = texture(uShard, toUV(clamp(q, vec2(0.), vec2(1920.,1080.)))).rgb;
    vec2 off = sh.rg - .502;
    q += off * 2. * uShardAmt;
    shardTint = (sh.b - .502);
    split += length(off)*uShardAmt*.18;
  }
  vec2 cad = q - uCAC; float cal = length(cad);
  vec2 cav = cad/(cal+1e-4) * (uCA*(cal/1100.) + split);
  vec3 col = vec3(0.);
  if(uRadial > 0.0005){
    float jit = h21(sp + uSeed);
    for(int i=0;i<14;i++){
      float k = (float(i)+jit)/14.;
      vec2 qq = uRadC + (q-uRadC)*(1. - uRadial*k);
      col.r += tapScene(qq+cav).r; col.g += tapScene(qq).g; col.b += tapScene(qq-cav).b;
    }
    col /= 14.;
  } else {
    col = vec3(tapScene(q+cav).r, tapScene(q).g, tapScene(q-cav).b);
  }
  vec2 qu = toUV(mirrorP(q));
  vec3 bloom = texture(uB0,qu).rgb*.55 + texture(uB1,qu).rgb*.6 + texture(uB2,qu).rgb*.62 + texture(uB3,qu).rgb*.7;
  col = scr(col, bloom*uBloom);
  vec3 soft = texture(uSoft,qu).rgb;
  col = mix(col, scr(col, soft*soft*1.15), uDiffuse);
  col += shardTint * .55 * min(uShardAmt/14., 1.);
  col += vec3(1.,.96,.92)*lip*.5;

  // grade
  col = max(col*uGain + uLift*(1.-col), 0.);
  col = pow(col, 1./max(uGamma, vec3(.05)));
  col = (col-.5)*uCon + .5;
  float lu = dot(col, vec3(.299,.587,.114));
  col = mix(vec3(lu), col, uSat);
  col = clamp(col, 0., 1.);

  // travelling colour wave: repaints everything it has passed over
  if(uCW.w > 0.){
    vec2 d = (q - uCW.xy)*vec2(1.,1.18);
    float ang = atan(d.y,d.x);
    float dl = length(d) + (fbm(vec2(ang*7., uTime*2.))-.5)*70.;
    float inside = smoothstep(uCW.z+3., uCW.z-3., dl);
    float l = clamp(dot(col, vec3(.299,.587,.114)), 0., 1.);
    vec3 m = l<.25 ? mix(uCW0,uCW1,l/.25) : l<.62 ? mix(uCW1,uCW2,(l-.25)/.37) : mix(uCW2,uCW3,(l-.62)/.38);
    m = mix(m, col, .16);
    col = mix(col, m, inside*uCW.w);
    float edge = exp(-pow((dl-uCW.z)/13.,2.));
    float glowE = exp(-pow((dl-uCW.z+55.)/90.,2.))*inside;
    col = scr(col, (uCW3*edge*1.35 + uCW2*glowE*.55)*uCW.w);
  }

  if(uMode==1){        // three-tone print look
    float l = dot(col, vec3(.299,.587,.114)) + (vn(sp/2.2+uSeed*13.)-.5)*.07;
    col = l < uThr.x ? uToneA : (l < uThr.y ? uToneB : uToneC);
  } else if(uMode==2){ col = 1.-col; }
  else if(uMode==3){   // negative, re-inked in the hero's colour against the red
    float n = clamp((.5 - dot(col, vec3(.299,.587,.114)))*1.55 + .5, 0., 1.);
    col = n<.4 ? mix(vec3(.02,0.,.06), vec3(.07,.1,.52), n/.4)
        : n<.72 ? mix(vec3(.07,.1,.52), vec3(.08,.84,1.), (n-.4)/.32)
        : mix(vec3(.08,.84,1.), vec3(1.), (n-.72)/.28);
  }

  col = mix(col, uFlash.rgb, uFlash.a);
  vec2 vv = (sp-vec2(960.,540.))/vec2(1160.,760.);
  col *= 1. - uVig*smoothstep(.45,1.35,length(vv));
  float gr = h21(floor(sp/1.5) + fract(uSeed*.713)*311.) - .5;
  col += gr*uGrain*(1.-.5*dot(col,vec3(.333)));
  if(sp.y < uBars || sp.y > 1080.-uBars) col = vec3(0.);
  o = vec4(clamp(col,0.,1.), 1.);
}`;

class Post {
  constructor(canvas) {
    const gl = this.gl = mkGL(canvas);
    this.bright = program(gl, BRIGHT_FS);
    this.copy = program(gl, COPY_FS);
    this.blur = program(gl, BLUR_FS);
    this.comp = program(gl, COMP_FS);
    this.tBase = this.tex(W, H); this.tEmit = this.tex(W, H); this.tShard = this.tex(960, 540);
    const mk = (w, h) => [this.fbo(w, h), this.fbo(w, h)];
    this.lv = [mk(960, 540), mk(480, 270), mk(240, 135), mk(120, 68)];
    this.soft = mk(480, 270); this.softHalf = this.fbo(960, 540);
  }
  tex(w, h) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    return t;
  }
  fbo(w, h) {
    const gl = this.gl, t = this.tex(w, h), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  }
  upload(t, canvas) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }
  pass(target, prog, texs, setup) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null);
    gl.viewport(0, 0, target ? target.w : W, target ? target.h : H);
    prog.use();
    texs.forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); prog.i(name, i); });
    if (setup) setup(prog);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gauss(pair, spread) {
    const [a, b] = pair;
    this.pass(b, this.blur, [['uT', a.t]], p => p.f('uD', spread / a.w, 0));
    this.pass(a, this.blur, [['uT', b.t]], p => p.f('uD', 0, spread / a.h));
  }
  render(base, emit, shard, fx) {
    this.upload(this.tBase, base);
    this.upload(this.tEmit, emit);
    if (fx.shard > 0 && shard) this.upload(this.tShard, shard);
    this.pass(this.lv[0][0], this.bright, [['uBase', this.tBase], ['uEmit', this.tEmit]],
      p => p.f('uThr', fx.thr).f('uBaseB', fx.baseBloom));
    this.gauss(this.lv[0], 1.2);
    for (let i = 1; i < 4; i++) {
      const src = this.lv[i - 1][0];
      this.pass(this.lv[i][0], this.copy, [['uT', src.t]], p => p.f('uPx', .5 / src.w, .5 / src.h));
      this.gauss(this.lv[i], 1.15);
      this.gauss(this.lv[i], 1.9);
    }
    this.pass(this.softHalf, this.copy, [['uT', this.tBase]], p => p.f('uPx', .5 / W, .5 / H));
    this.pass(this.soft[0], this.copy, [['uT', this.softHalf.t]], p => p.f('uPx', .5 / 960, .5 / 540));
    this.gauss(this.soft, 1.4); this.gauss(this.soft, 2.4);

    const A = new Float32Array(16), B = new Float32Array(8);
    fx.waves.slice(0, 4).forEach((w, i) => {
      A.set([w.x, w.y, w.r, w.amp], i * 4); B.set([w.w || 60, w.sq || 1], i * 2);
    });
    for (let i = 0; i < 4; i++) if (!B[i * 2]) B.set([1, 1], i * 2);
    this.pass(null, this.comp, [['uBase', this.tBase], ['uEmit', this.tEmit], ['uB0', this.lv[0][0].t], ['uB1', this.lv[1][0].t],
      ['uB2', this.lv[2][0].t], ['uB3', this.lv[3][0].t], ['uSoft', this.soft[0].t], ['uShard', this.tShard]], p => {
      p.f('uShake', ...fx.shake).f('uRot', fx.rot).f('uZoom', fx.zoom).f('uZoomC', ...fx.zoomC)
        .f('uCA', fx.ca).f('uCAC', ...(fx.caC || fx.zoomC)).f('uRadial', fx.radial).f('uRadC', ...(fx.radC || [960, 540]))
        .f('uShardAmt', fx.shard).f('uHaze', fx.haze).f('uTime', fx.time).f('uBloom', fx.bloom).f('uDiffuse', fx.diffuse)
        .v4('uWaveA[0]', A).v2('uWaveB[0]', B)
        .f('uLift', ...fx.lift).f('uGamma', ...fx.gamma).f('uGain', ...fx.gain).f('uSat', fx.sat).f('uCon', fx.con)
        .f('uCW', ...fx.cw).c('uCW0', fx.cwPal[0]).c('uCW1', fx.cwPal[1]).c('uCW2', fx.cwPal[2]).c('uCW3', fx.cwPal[3])
        .i('uMode', fx.mode).c('uToneA', fx.tones[0]).c('uToneB', fx.tones[1]).c('uToneC', fx.tones[2]).f('uThr', ...fx.toneThr)
        .f('uFlash', ...fx.flash).f('uVig', fx.vig).f('uGrain', fx.grain).f('uBars', fx.bars).f('uSeed', fx.seed);
    });
  }
}

function defaultFX() {
  return {
    shake: [0, 0], rot: 0, zoom: 1, zoomC: [960, 540], ca: 1.6, caC: null, radial: 0, radC: null,
    waves: [], shard: 0, haze: 0, time: 0, bloom: .85, diffuse: .22, thr: .78, baseBloom: .35,
    lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], sat: 1.04, con: 1.04,
    cw: [960, 540, 0, 0], cwPal: ['#12020a', '#7a0a1c', '#ff5a1e', '#fff3c8'],
    mode: 0, tones: ['#000000', '#ffffff', '#ffffff'], toneThr: [.35, .7],
    flash: [1, 1, 1, 0], vig: .36, grain: .045, bars: 138, seed: 0
  };
}
