// The extreme close-ups, built in 3D: an eyeball with a bulging cornea over a recessed iris, lids
// that close over it, lashes that part one at a time, brows, hair, and the other fighter rendered
// from this eye's own point of view and laid on the glass.
// Stage units: 1 = half the width of an eye. u runs from the outer corner (-1) to the nose (+1).

const LIDS = {
  A: {
    open: [[-1.0, -0.04], [-0.76, -0.38], [-0.34, -0.57], [0.18, -0.58], [0.62, -0.41], [0.9, -0.12], [1.02, 0.13]],
    shut: [[-1.0, 0.02], [-0.76, 0.17], [-0.34, 0.29], [0.18, 0.31], [0.62, 0.25], [0.9, 0.17], [1.02, 0.14]],
    low: [[-1.0, -0.02], [-0.68, 0.31], [-0.22, 0.43], [0.28, 0.4], [0.72, 0.27], [1.02, 0.14]],
    lowShut: [[-1.0, 0.03], [-0.68, 0.22], [-0.22, 0.31], [0.28, 0.3], [0.72, 0.22], [1.02, 0.14]],
    iris: [0.0, -0.045], r: 0.47,
  },
  B: {
    open: [[-1.04, -0.2], [-0.72, -0.38], [-0.26, -0.36], [0.24, -0.25], [0.66, -0.1], [0.9, 0.02], [1.04, 0.14]],
    shut: [[-1.04, -0.04], [-0.72, 0.03], [-0.26, 0.11], [0.24, 0.15], [0.66, 0.15], [0.9, 0.14], [1.04, 0.14]],
    low: [[-1.04, -0.2], [-0.72, 0.06], [-0.28, 0.19], [0.24, 0.22], [0.68, 0.18], [1.04, 0.14]],
    lowShut: [[-1.04, -0.06], [-0.72, 0.01], [-0.28, 0.1], [0.24, 0.14], [0.68, 0.13], [1.04, 0.14]],
    iris: [0.02, -0.07], r: 0.31,
  },
  toon: {
    open: [[-0.98, 0.05], [-0.82, -0.62], [-0.38, -0.96], [0.1, -1.02], [0.58, -0.84], [0.9, -0.42], [0.98, 0.08]],
    shut: [[-0.98, 0.05], [-0.82, 0.12], [-0.38, 0.2], [0.1, 0.22], [0.58, 0.18], [0.9, 0.12], [0.98, 0.08]],
    low: [[-0.98, 0.05], [-0.72, 0.52], [-0.28, 0.76], [0.26, 0.75], [0.72, 0.5], [0.98, 0.08]],
    lowShut: [[-0.98, 0.05], [-0.72, 0.16], [-0.28, 0.22], [0.26, 0.22], [0.72, 0.17], [0.98, 0.08]],
    iris: [0.04, -0.1], r: 0.56,
  },
};
// catmull-rom through control points whose first coordinate rises
function curveY(pts, u) {
  const n = pts.length;
  if (u <= pts[0][0]) return pts[0][1];
  if (u >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0;
  while (u > pts[i + 1][0]) i++;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
  const t = (u - p1[0]) / (p2[0] - p1[0]);
  const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * (p2[0] - p1[0]);
  const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * (p2[0] - p1[0]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}

const EYE_R = 1.38;
const EYE_VS = /* glsl */`
out vec3 vW; out vec3 vN;
void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }
`;
const EYE_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 gColor;
layout(location=1) out vec4 gInfo;
in vec3 vW; in vec3 vN;
uniform int uStyle;
uniform vec3 uCtr, uGaze, uC0, uC1, uC2, uC3, uSunDir;
uniform float uIrisR, uPupil, uReflOn, uMirror, uTime, uImpact;
uniform float uLidU[11];
uniform sampler2D tRefl;
${GLSL_COMMON}
float lidAt(float u){
  float x = clamp((u+1.05)/2.1*10., 0., 9.999); int i = int(floor(x));
  return mix(uLidU[i], uLidU[i+1], x - float(i));
}
void main(){
  vec3 f = normalize(uGaze);
  vec3 rt = normalize(cross(vec3(0.,1.,0.), f));
  vec3 up = cross(f, rt);
  vec3 V = normalize(vW - cameraPosition);
  vec3 d = normalize(vW - uCtr);
  // the cornea curves more sharply than the white around it
  vec3 n = normalize(vW - (uCtr + f*.55));
  float D = sqrt(max(.01, ${EYE_R.toFixed(2)}*${EYE_R.toFixed(2)} - uIrisR*uIrisR)) - .05;
  vec3 P0 = uCtr + f*D;
  vec3 T = refract(V, n, 1./1.376);
  float t = dot(P0 - vW, f)/min(-1e-3, dot(T, f));
  vec3 hit = vW + T*max(t, 0.);
  vec2 q = vec2(dot(hit-P0, rt), dot(hit-P0, up))/uIrisR;
  vec2 s = vec2(dot(vW-P0, rt), dot(vW-P0, up))/uIrisR;
  float front = step(.5, dot(d, f));
  float rho = length(q) + (1.-front)*5.;
  float ang = atan(q.y, q.x);
  float u = (vW.x - uCtr.x)*uMirror;
  float under = smoothstep(.42, .02, lidAt(u) - vW.y);   // shadow the lid throws
  vec3 col;
  float iris = 1. - smoothstep(.965, 1.015, rho);
  float pr = .40*uPupil;
  float fib = vn2(vec2(ang*34., rho*3.2))*.6 + vn2(vec2(ang*91., rho*7.))*.4;
  float fib2 = vn2(vec2(ang*17. + 7., rho*5.));
  // ---------- white of the eye
  float edge = smoothstep(.55, 1.1, abs(u));
  vec3 sclera;
  if(uStyle==2){
    sclera = vec3(.985,.975,.955);
    float tn = max(toneDot(gl_FragCoord.xy, 11.5, .42, .3*under + .22*edge), step(.5,under)*hatchLine(gl_FragCoord.xy, 10., 1.05, under*.55));
    sclera = mix(sclera, vec3(.045,.035,.035), tn);
  } else if(uStyle==3){
    sclera = mix(vec3(1.), vec3(.78,.84,1.), step(.5, under)*.9);
  } else if(uStyle==5){
    sclera = vec3(.9,.855,.79);
    sclera = mix(sclera, vec3(.2,.1,.13), clamp(under*.9 + edge*.45, 0., 1.));
    sclera = mix(sclera, vec3(.05,.02,.03), hatchLine(gl_FragCoord.xy, 11., .72, under*.6)*.85);
    float vein = (1.-smoothstep(.0,.035, abs(vn2(vec2(u*5. + vn2(vW.xy*9.)*1.6, vW.y*7.))-.5)))*edge;
    sclera = mix(sclera, vec3(.6,.14,.12), vein*.55);
  } else {
    sclera = vec3(1.,.975,.955);
    sclera = mix(sclera, vec3(.95,.72,.68), smoothstep(.72,1.15,u)*.85);
    sclera = mix(sclera, vec3(.86,.79,.84), edge*.55);
    sclera = mix(sclera, uStyle==1 ? vec3(.58,.54,.82) : vec3(.68,.58,.66), uStyle==1 ? step(.45,under)*.85 : under*.8);
  }
  col = sclera;
  if(uStyle==3){
    // cartoon: no iris, a fat black pupil with a wedge of light out of it
    vec2 pq = vec2(s.x/.74, s.y/.92) / uPupil;
    float p = 1.-smoothstep(.97,1.03, length(pq)+(1.-front)*5.);
    col = mix(col, vec3(.09,.06,.11), p);
    vec2 hq = s - vec2(-.2,.34);
    col = mix(col, vec3(1.), (1.-smoothstep(.2,.23, length(hq*vec2(1.2,1.))))*p);
    col = mix(col, vec3(1.), (1.-smoothstep(.07,.09, length(s - vec2(.22,-.34))))*p);
  } else if(iris > 0.){
    vec3 ic;
    float bottom = smoothstep(.5, -.85, q.y);
    if(uStyle==2){
      float ray = step(.5 + (rho-.62)*.5, vn2(vec2(ang*38., rho*1.4)));
      ic = vec3(.985,.975,.955);
      ic = mix(ic, vec3(.045,.035,.035), toneDot(gl_FragCoord.xy, 10., .35, .42*(1.-bottom)+.1));
      ic = mix(ic, vec3(.045), ray*smoothstep(.34,.5,rho)*(1.-smoothstep(.86,.98,rho))*(1.-bottom*.6));
      ic = mix(ic, vec3(.045), smoothstep(.1,.65,q.y));
      ic = mix(ic, vec3(.045), smoothstep(.84,.9,rho));
      ic = mix(ic, vec3(.985,.975,.955), (1.-smoothstep(.0,.025,abs(rho - pr - .09 - .05*fib)))*bottom);
    } else {
      ic = mix(uC0, uC1, smoothstep(.55, -.1, q.y));
      ic = mix(ic, uC2, smoothstep(-.1, -.8, q.y));
      float streak = smoothstep(.46, .8, fib)*smoothstep(pr, pr+.16, rho)*(1.-smoothstep(.78,.97,rho));
      ic = mix(ic, uC3, streak*(.25+.6*bottom));
      ic = mix(ic, uC0*.55, smoothstep(.58,.2,fib)*smoothstep(pr,pr+.2,rho)*.55);
      // the ragged collar round the pupil
      float col_ = exp(-pow((rho - pr - .13 - (fib2-.5)*.14)*13., 2.));
      ic = mix(ic, uC3, col_*(.45+.4*bottom));
      if(uStyle==1){
        ic = mix(ic, uC3, (1.-smoothstep(.07,.1, abs(rho-.7)))*smoothstep(.05,-.5,q.y)*.9);
        ic = mix(ic, vec3(1.,.98,.85), step(.62, vn2(vec2(ang*26., 3.)))*(1.-smoothstep(.05,.09,abs(rho-.66)))*smoothstep(-.2,-.7,q.y));
      }
      ic = mix(ic, uC0*.34, smoothstep(.8, .97, rho));            // limbal ring
      if(uStyle==5) ic = mix(ic, vec3(.03,.015,.02), max(step(.7, vn2(vec2(ang*60.,rho*2.)))*smoothstep(.55,.95,rho), smoothstep(.0,.8,q.y)*.75));
    }
    float pup = 1.-smoothstep(pr-.025, pr+.025, rho + (fib2-.5)*.02);
    ic = mix(ic, uStyle==2 ? vec3(.045,.035,.035) : uC0*.14, pup);
    col = mix(col, ic, iris);
    col = mix(col, col*(uStyle==2 ? 1. : .45), under*.75*iris);
  }
  // ---------- the world on the glass: the one who stands in front of this eye
  if(uReflOn > 0. && front > .5){
    vec2 g = s*(.82 + .2*dot(s,s));
    float m = 1. - smoothstep(.78, 1.0, length(g*vec2(.95,1.05)));
    if(m > 0.){
      vec2 uv = vec2(.5 + g.x*.285*uMirror*uMirror, .52 + g.y*.5);
      vec3 w = texture(tRefl, uv).rgb;
      float lum = dot(w, vec3(.3,.6,.1));
      float k = uReflOn*m*(.5 + .34*smoothstep(.3,.85,lum) + .2*(1.-smoothstep(pr, pr+.2, rho)));
      col = mix(col, w, clamp(k,0.,1.));
    }
  }
  // ---------- highlights ride the surface, so they slide over the iris as the camera moves
  vec3 H = normalize(uSunDir - V);
  if(uStyle!=3){
    float wob = sin(uTime*13.)*.008;
    vec2 h1 = s - vec2(-.36+wob, .38); h1 = mat2(.8,-.6,.6,.8)*h1;
    float a = 1.-smoothstep(.2,.225, length(h1*vec2(1.5,1.)));
    float b = 1.-smoothstep(.075,.092, length(s - vec2(.42,-.4+wob)));
    float c = 1.-smoothstep(.03,.045, length(s - vec2(.24,-.54)));
    float soft = exp(-pow(length(s - vec2(-.36,.38))*2.6, 2.));
    if(uStyle==1){ a = 1.-smoothstep(.25,.268, length(h1*vec2(1.45,1.))); col += uC3*(1.-smoothstep(.0,.5,length(s-vec2(.0,-.62))))*.4*iris; }
    if(uStyle==5){ a = 1.-smoothstep(.1,.115, length(h1*vec2(2.4,1.))); b *= .8; c = 0.; }
    if(uStyle==0){ a *= .93; col += vec3(1.,.95,.85)*soft*.2*front; }
    col = mix(col, vec3(1.), clamp((a + b*.95 + c*.8)*front, 0., 1.));
    col += vec3(1.)*pow(max(dot(n,H),0.), 220.)*.7;
  }
  float line = uStyle==0 ? .45 : 1.;
  float id = iris > .5 && uStyle != 3 ? 138. : 130.;
  vec3 vn_ = normalize((viewMatrix*vec4(vN,0.)).xyz);
  gColor = vec4(uImpact>.5 ? vec3(1.) : col, 1.);
  gInfo = vec4(vn_.xy*.5+.5, id/255., line);
}
`;

const IRIS3 = {
  A: { paint: ['#5a2a0a', '#b4681c', '#eeac46', '#ffdc8c'], saku: ['#3a1004', '#d06204', '#ffb414', '#fff29a'], grim: ['#2a1004', '#94500e', '#e8a026', '#ffd878'], ink: ['#000000', '#000000', '#ffffff', '#ffffff'], toon: ['#000000', '#000000', '#000000', '#ffffff'] },
  B: { paint: ['#1e2c42', '#53688a', '#94aac4', '#d4e6f2'], saku: ['#0a1636', '#3458ac', '#78a8f4', '#dcf0ff'], grim: ['#06101e', '#2c466e', '#86acd8', '#e6f4ff'], ink: ['#000000', '#000000', '#ffffff', '#ffffff'], toon: ['#000000', '#000000', '#000000', '#ffffff'] },
};

const STAGE = {};
function initEyes() {
  const scene = new THREE.Scene();
  const mat = (name, role, o) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), surface(role, Object.assign({ fog: 0, line: 1 }, o)));
    m.frustumCulled = false;
    m.layers.enable(1);
    scene.add(m);
    STAGE.parts[name] = m;
  };
  STAGE.scene = scene;
  STAGE.parts = {};
  mat('skin', 'skin', { kind: 1, id: 120, fill: 0.7, side: THREE.DoubleSide, line: 0.5 });
  mat('lid', 'skin', { kind: 1, id: 122, fill: 0.7, line: 0.8 });
  mat('lash', 'hairB', { kind: 9, id: 150, line: 0.6 });
  mat('browA', 'hair', { kind: 9, id: 154, line: 0.3 });
  mat('hairA', 'hair', { kind: 2, id: 160, line: 1, fill: 0.3 });
  mat('hairB', 'hairB', { kind: 2, id: 180, line: 1, fill: 0.3 });
  mat('tear', 'inner', { kind: 9, id: 124, line: 0 });
  mat('crease', 'skin', { kind: 9, id: 126, line: 0 });
  STAGE.creaseMat = STAGE.parts.crease.material;
  STAGE.balls = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: EYE_VS, fragmentShader: EYE_FS,
      uniforms: {
        uStyle: SHARED.uStyle, uSunDir: SHARED.uSunDir, uTime: SHARED.uTime, uImpact: SHARED.uImpact,
        uCtr: U(new THREE.Vector3()), uGaze: U(new THREE.Vector3(0, 0, 1)), uC0: U(col3('#000')), uC1: U(col3('#000')), uC2: U(col3('#000')), uC3: U(col3('#000')),
        uIrisR: U(0.47), uPupil: U(1), uReflOn: U(0), uMirror: U(1), uLidU: U(new Array(11).fill(0.5)), tRefl: U(null),
      },
    }));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });
  STAGE.refl = new Map();
}

// the other fighter, rendered once from this eye in a given hand
function reflectionOf(viewer, style, phase) {
  const key = viewer + style + phase;
  let rt = STAGE.refl.get(key);
  if (rt) return rt;
  rt = GL.half(W, H);
  const sh = shotById('E1');
  const dir = viewer === 'A' ? 1 : -1;
  const cam = { pos: [-1.7 * dir, 1.42, 1.5], look: [1.75 * dir, 1.18, -0.45], fov: 38, roll: 0 };
  renderWorld(sh, 0, style, rt, { cam, phase, worldF: 0, noOverlay: true, noImpact: true, noTrails: true, noLens: true, hideA: viewer === 'A', hideB: viewer === 'B' });
  STAGE.refl.set(key, rt);
  return rt;
}

// ---------------------------------------------------------------- building the face around the eyes
// E = { who, shape, cx, mirror, open, squeeze, pupil, look:[x,y], brow, lashT }
function lidCurves(E3) {
  const L = LIDS[E3.shape];
  const o = E3.open, sq = E3.squeeze || 0;
  const up = (u) => {
    const a = curveY(L.shut, u), b = curveY(L.open, u);
    const bell = Math.max(0, 1 - u * u);
    return -(a + (b - a) * o + sq * 0.085 * bell);
  };
  const lo = (u) => {
    const a = curveY(L.lowShut, u), b = curveY(L.low, u);
    const bell = Math.max(0, 1 - u * u);
    return -(a + (b - a) * clamp(o, 0, 1.12) - sq * 0.17 * bell);
  };
  const u0 = L.open[0][0], u1 = L.open[L.open.length - 1][0];
  return { L, up, lo, u0, u1 };
}

function buildStage(spec) {
  const eyes = spec.eyes;
  const bufs = {};
  const m = (n) => bufs[n] || (bufs[n] = new MB());
  const toon = spec.style === 'toon', grim = spec.style === 'grim', ink = spec.style === 'ink';
  const curves = eyes.map(lidCurves);
  const noseX = eyes.length > 1 ? [(eyes[0].cx + eyes[1].cx) / 2] : [eyes[0].cx + eyes[0].mirror * 2.35];
  const ballZ = -EYE_R + 0.06;
  const zBall = (x, y, k) => {
    let z = -9;
    for (let i = 0; i < eyes.length; i++) {
      const L = curves[i].L;
      const dx = x - eyes[i].cx, r = EYE_R + k, d2 = r * r - dx * dx - y * y;
      const ix = dx - L.iris[0] * eyes[i].mirror, iy = y + L.iris[1];
      const swell3 = 0.13 * smooth(1.35 - Math.hypot(ix, iy) / L.r);
      if (d2 > 0) z = Math.max(z, ballZ + Math.sqrt(d2) + swell3);
    }
    return z;
  };
  const zFace = (x, y) => {
    let z = -0.5;
    z += 0.52 * Math.exp(-(((y - 1.12) / 0.5) ** 2));
    z += 0.2 * Math.exp(-(((y + 1.75) / 0.9) ** 2));
    for (const nx of noseX) z += (eyes.length > 1 ? 0.9 : 0.55) * Math.exp(-(((x - nx) / 0.52) ** 2)) * (0.55 + 0.45 * smooth(-y * 0.5 + 0.4));
    for (const e of eyes) z -= 0.18 * Math.exp(-(((x - e.cx) / 1.5) ** 2) - ((y - 0.15) / 0.8) ** 2);
    z -= Math.max(0, Math.abs(x - (eyes[0].cx + eyes[eyes.length - 1].cx) / 2) - 3.2) * 0.16 * (eyes.length > 1 ? 0.5 : 1);
    return z;
  };
  // the edge of the opening at any x: lids inside the corners, closed seam beyond them
  const edgeAt = (x, which) => {
    for (let i = 0; i < eyes.length; i++) {
      const e = eyes[i], c = curves[i], u = (x - e.cx) * e.mirror;
      if (u >= c.u0 && u <= c.u1) return which > 0 ? c.up(u) : c.lo(u);
    }
    // between and beyond the eyes: follow the nearest corner
    let best = 9, y = 0;
    for (let i = 0; i < eyes.length; i++) {
      const e = eyes[i], c = curves[i];
      for (const u of [c.u0, c.u1]) {
        const cx = e.cx + u * e.mirror, d = Math.abs(x - cx);
        if (d < best) { best = d; y = c.up(u); }
      }
    }
    return y;
  };
  const xs = [];
  const x0 = Math.min(...eyes.map((e) => e.cx)) - 6.5, x1 = Math.max(...eyes.map((e) => e.cx)) + 6.5;
  for (let x = x0; x <= x1; x += 0.065) xs.push(x);
  for (let i = 0; i < eyes.length; i++) xs.push(eyes[i].cx + curves[i].u0 * eyes[i].mirror, eyes[i].cx + curves[i].u1 * eyes[i].mirror);
  xs.sort((a, b) => a - b);
  for (const which of [1, -1]) {
    const grid = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const v = Math.pow(i / N, 1.7);
      grid.push(xs.map((x) => {
        const ye = edgeAt(x, which);
        const y = lerp(ye, which * 4.6, v);
        const dv = Math.abs(y - ye);
        const zf = zFace(x, y);
        const zl = zBall(x, y, 0.085);
        const k = smooth(dv / 0.62);
        let z = Math.max(zl > -8 ? lerp(zl, zf, k) : zf, zl);
        return [x, y, z];
      }));
    }
    m('skin').sheet(grid, { id: 1, flip: which < 0 });
  }
  eyes.forEach((e, i) => {
    const c = curves[i];
    const px = (u) => e.cx + u * e.mirror;
    const rim = (which, off, zoff, n = 30, from = 0, to = 1) => {
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const u = lerp(c.u0, c.u1, lerp(from, to, k / n));
        const y = (which > 0 ? c.up(u) : c.lo(u)) + off;
        pts.push([px(u), y, Math.max(zBall(px(u), y, 0.085), zFace(px(u), y) * 0.4) + zoff]);
      }
      return pts;
    };
    const shapeToon = toon;
    // the thickness of the lids
    m('lid').loft(rim(1, 0.015, 0.0), () => [0.045, 0.05], { id: 1 + i, sides: 10 });
    m('lid').loft(rim(-1, -0.02, -0.005), () => [0.036, 0.04], { id: 3 + i, sides: 10 });
    // the dark line of the upper lid, heaviest toward the outer corner
    const w = shapeToon ? 0.058 : e.who === 'A' ? 0.072 : 0.046;
    m('lash').loft(rim(1, 0.03, 0.055), (u) => { const k = shapeToon ? Math.sin(Math.PI * (u * 0.9 + 0.05)) : 0.3 + 0.9 * Math.pow(1 - u, 0.7) * smooth(u * 7 + 0.3); return [w * k, w * k * 0.75]; }, { id: 1 + i, sides: 8 });
    m('lash').loft(rim(-1, -0.015, 0.04, 22, shapeToon ? 0 : 0.04, shapeToon ? 1 : 0.8), (u) => [shapeToon ? 0.03 : 0.012 + 0.008 * (1 - u), 0.012], { id: 5 + i, sides: 6 });
    // wet line along the lower lid
    if (!shapeToon && e.open > 0.3) m('tear').loft(rim(-1, 0.018, 0.045, 24, 0.12, 0.92), (u) => { const k = Math.sin(Math.PI * u); return [0.004 + 0.015 * k * (0.6 + 0.4 * Math.sin(u * 17 + 1)), 0.006]; }, { id: 1 + i, sides: 6 });
    // fold above the eye
    const lift = shapeToon ? 0.16 : 0.2 + 0.07 * clamp(e.open);
    const crease = [];
    for (let k = 0; k <= 24; k++) {
      const u = lerp(c.u0 * 0.86, c.u1 * 0.82, k / 24);
      const y = c.up(u) + lift * (0.65 + 0.35 * Math.sin(Math.PI * (k / 24)));
      crease.push([px(u), y, Math.max(zBall(px(u), y, 0.09), zFace(px(u), y)) + 0.012]);
    }
    m('crease').loft(crease, (u) => { const k = Math.sin(Math.PI * (u * 0.9 + 0.05)); return [(grim ? 0.026 : ink ? 0.02 : 0.015) * k, 0.01 * k]; }, { id: 1 + i, sides: 6 });
    // lashes: each lets go of the lower lid in its own time
    const nUp = shapeToon ? 0 : e.who === 'A' ? (ink ? 24 : 36) : 20;
    for (let k = 0; k < nUp; k++) {
      const q = k / (nUp - 1);
      const u = lerp(c.u0 * 0.98, c.u1 * 0.72, Math.pow(q, 1.12));
      const jit = hash2(k, 31 + i);
      const y = c.up(u) + 0.045;
      const root = [px(u), y, zBall(px(u), y, 0.09) + 0.055];
      const parted = clamp((e.open + (e.lashT || 0) - 0.05 - hash2(k, 77 + i) * 0.55) / 0.2);
      const side = (u * 0.62 - 0.3) * e.mirror + (jit - 0.5) * 0.24;
      const dShut = V.norm([side * 0.8, -0.86, 0.42]);
      const dOpen = V.norm([side * 1.25, 0.62, 0.6]);
      const d = V.norm(V.lerp(dShut, dOpen, parted));
      const len3 = (e.who === 'A' ? 0.3 + 0.26 * Math.pow(1 - q, 0.8) : 0.15 + 0.13 * (1 - q)) * (0.8 + jit * 0.45) * (ink ? 1.12 : 1);
      const curl = [side * 0.25, parted > 0.5 ? 0.85 : 0.2, 0.1];
      const mid = V.mad(root, d, len3 * 0.55);
      const tip = V.mad(mid, V.norm(V.add(d, curl)), len3 * 0.5);
      strand(m('lash'), [root, mid, tip], [0.022, 0.014, 0.0015], [0.018, 0.01, 0.001], { id: 10 + (k % 5), n: 9, sides: 5 });
    }
    const nLo = shapeToon ? 0 : e.who === 'A' ? 15 : 9;
    for (let k = 0; k < nLo; k++) {
      const q = k / (nLo - 1);
      const u = lerp(c.u0 * 0.9, c.u1 * 0.42, q);
      const jit = hash2(k, 131 + i);
      const y = c.lo(u) - 0.045;
      const root = [px(u), y, zBall(px(u), y, 0.09) + 0.045];
      const d = V.norm([(u * 0.5 - 0.2) * e.mirror + (jit - 0.5) * 0.2, -0.7, 0.62]);
      const len3 = (0.09 + 0.1 * (1 - q)) * (0.7 + jit * 0.5);
      strand(m('lash'), [root, V.mad(root, d, len3 * 0.55), V.mad(V.mad(root, d, len3), [0, -1, 0], len3 * 0.2)], [0.012, 0.008, 0.0012], [0.01, 0.006, 0.001], { id: 20 + (k % 5), n: 7, sides: 4 });
    }
    // eyeball: white, then the swelling of the cornea round the line of sight
    const ball = STAGE.balls[i];
    const L = c.L;
    const look = e.look || [0, 0];
    const ic = [px(L.iris[0]) + look[0], -L.iris[1] + look[1]];
    const ctr = [e.cx, 0, ballZ];
    const gaze = V.norm([ic[0] - ctr[0], ic[1] - ctr[1], EYE_R]);
    const side = V.norm(V.cross([0, 1, 0], gaze)), upv = V.cross(gaze, side);
    const thc = Math.asin(clamp(L.r / EYE_R * 1.08));
    const grid = [];
    const NT = 46, NP = 64;
    for (let a = 0; a <= NT; a++) {
      const th = Math.pow(a / NT, 1.15) * 1.9 + 0.001;
      const bulge = th < thc ? 0.115 * Math.pow(Math.cos((th / thc) * Math.PI / 2), 1.3) : 0;
      const row = [];
      for (let b = 0; b <= NP; b++) {
        const ph = (b / NP) * TAU;
        const d = V.add(V.mul(gaze, Math.cos(th)), V.add(V.mul(side, Math.sin(th) * Math.cos(ph)), V.mul(upv, Math.sin(th) * Math.sin(ph))));
        row.push(V.mad(ctr, d, EYE_R + bulge * (shapeToon ? 1.5 : 1)));
      }
      grid.push(row);
    }
    const bb = new MB();
    bb.sheet(grid, { id: 1, flip: true });
    ball.geometry.dispose();
    ball.geometry = bb.geometry();
    ball.visible = true;
    const u = ball.material.uniforms;
    u.uCtr.value.set(...ctr);
    u.uGaze.value.set(...gaze);
    u.uIrisR.value = L.r;
    u.uPupil.value = e.pupil;
    u.uMirror.value = e.mirror;
    const ic4 = IRIS3[e.who][spec.style] || IRIS3[e.who].paint;
    u.uC0.value.set(ic4[0]); u.uC1.value.set(ic4[1]); u.uC2.value.set(ic4[2]); u.uC3.value.set(ic4[3]);
    for (let k = 0; k <= 10; k++) u.uLidU.value[k] = c.up(clamp(-1.05 + (k / 10) * 2.1, c.u0, c.u1));
    u.uReflOn.value = e.refl ? e.reflAmt ?? 1 : 0;
    u.tRefl.value = e.refl ? e.refl.texture : null;
    // the brow: many separate hairs, drawn down hard at the nose a frame after the lids
    const tense = e.brow || 0;
    const heavy = e.who === 'B';
    const browY = (q) => {
      // q 0 at the nose end, 1 at the tail
      const base = (heavy ? 0.78 : 0.94) + (shapeToon ? 0.52 : 0) + 0.24 * Math.sin(Math.PI * clamp(q * 0.82 + 0.05)) - q * q * 0.12;
      return base - tense * (0.3 * (1 - q) * (1 - q)) + tense * 0.07 * q;
    };
    const browX = (q) => px(lerp(0.92, -1.12, q));
    const browZ = (x, y) => Math.max(zFace(x, y), zBall(x, y, 0.09)) + 0.045;
    if (shapeToon) {
      const pts = [];
      for (let k = 0; k <= 16; k++) { const q = k / 16, x = browX(q), y = browY(q); pts.push([x, y, browZ(x, y) + 0.05]); }
      m('browA').loft(pts, (u2) => { const k = Math.sin(Math.PI * (u2 * 0.86 + 0.07)); return [0.1 * k, 0.07 * k]; }, { id: 1 + i, sides: 10 });
    } else {
      const n = heavy ? 150 : 92;
      for (let k = 0; k < n; k++) {
        const q = hash2(k, 5 + i);
        const dy = (hash2(k, 9 + i) - 0.5) * (heavy ? 0.22 : 0.13) * (1 - q * 0.6);
        const x = browX(q), y = browY(q) + dy;
        const dir = V.norm([-e.mirror * (0.5 + q * 0.6), 0.62 - q * 0.9 - tense * (1 - q) * 0.3, 0.12]);
        const len3 = (heavy ? 0.27 : 0.21) * (0.7 + hash2(k, 13) * 0.6);
        const a = [x, y, browZ(x, y)];
        const b = V.mad(a, dir, len3);
        b[2] = Math.max(b[2], browZ(b[0], b[1]));
        strand(m(heavy ? 'lash' : 'browA'), [a, V.add(V.lerp(a, b, 0.55), [0, 0.012, 0.02]), b], [heavy ? 0.02 : 0.015, 0.011, 0.0015], [0.012, 0.007, 0.001], { id: 30 + (k % 7), n: 6, sides: 4 });
      }
    }
    // lines of strain
    if (grim) {
      for (let k = 0; k < 4; k++) {
        const pts = [];
        for (let j = 0; j <= 8; j++) {
          const uu = lerp(-0.5 + k * 0.16, 0.78 - k * 0.06, j / 8);
          const y = c.lo(uu) - 0.2 - k * 0.13 - 0.05 * Math.sin((j / 8) * Math.PI);
          pts.push([px(uu), y, Math.max(zFace(px(uu), y), zBall(px(uu), y, 0.09)) + 0.01]);
        }
        m('lash').loft(pts, (u2) => { const kk = Math.sin(Math.PI * u2); return [(0.014 - k * 0.002) * kk, 0.006 * kk]; }, { id: 40 + k, sides: 5 });
      }
      for (let k = 0; k < 3; k++) {
        const x = px(1.12 + k * 0.16);
        strand(m('lash'), [[x, 0.95 - k * 0.1, zFace(x, 0.95) + 0.05], [x - e.mirror * 0.1, 0.55, zFace(x - 0.1, 0.55) + 0.05], [x - e.mirror * 0.06, 0.3, zFace(x, 0.3) + 0.04]], [0.003, 0.022 - k * 0.005, 0.003], [0.003, 0.012, 0.003], { id: 45 + k, n: 8, sides: 5 });
      }
    }
    // the scar through his brow
    if (e.who === 'B' && !shapeToon && i === 0) {
      const x = px(-0.34);
      strand(m('lid'), [[x - 0.1 * e.mirror, 1.5, zFace(x, 1.5) + 0.07], [x, 1.02, zFace(x, 1.02) + 0.12], [x + 0.04 * e.mirror, 0.76, zFace(x, 0.76) + 0.1]], [0.004, 0.03, 0.004], [0.004, 0.015, 0.004], { id: 60, n: 10, sides: 6 });
    }
  });
  // hair falling past the face, and one strand that the wind carries across the eye
  const t = spec.time;
  const hairName = eyes[0].who === 'A' ? 'hairA' : 'hairB';
  const lock = (pts, w, id) => {
    const sway = pts.map((p, k) => { const q = k / (pts.length - 1); return [p[0] + Math.sin(t * 2.7 + id + q * 3) * 0.11 * q, p[1] + Math.sin(t * 3.9 + id * 2 + q * 4) * 0.04 * q, p[2]]; });
    strand(m(hairName), sway, w, w.map((v) => v * 0.22), { id: 1 + (id % 9), n: 22, sides: 7, side: [1, 0, 0] });
  };
  if (!toon) {
    const left = Math.min(...eyes.map((e) => e.cx)), right = Math.max(...eyes.map((e) => e.cx));
    const A = eyes[0].who === 'A';
    const r = RNG(A ? 12 : 27);
    for (let k = 0; k < (A ? 30 : 16); k++) {
      const q = r();
      const x = lerp(left - 3.4, right + 3.4, k / (A ? 29 : 15)) + (r() - 0.5) * 0.5;
      const nearEye = eyes.some((e) => Math.abs(x - e.cx) < 1.35);
      const end = nearEye ? 1.5 + r() * 0.55 : A ? -0.5 + r() * 1.6 : 0.1 + r() * 1.3;
      const lean = (r() - 0.5) * 0.9 - 0.35;
      lock([[x - lean * 0.6, 3.9, 0.7], [x, 2.5, 1.05 + q * 0.2], [x + lean * 0.45, lerp(2.5, end, 0.6), 0.9 + q * 0.2], [x + lean, end, 0.75]], [0.09, 0.08 + r() * 0.11, 0.055, 0.002], k);
    }
    if (spec.wind !== false) {
      const w = spec.windT ?? 0.5;
      const e = eyes[0];
      const sx = e.cx - 2.4 * e.mirror;
      const flick = Math.sin(t * 5.1) * 0.12;
      strand(m(hairName), [[sx, 2.7, 0.95], [sx + e.mirror * (0.9 + w * 0.8), 1.2 + flick, 0.92], [sx + e.mirror * (1.7 + w * 1.5), 0.25 + flick * 1.7 - w * 0.2, 0.9], [sx + e.mirror * (2.5 + w * 1.9), -0.55 + Math.sin(t * 6.4) * 0.2, 0.86], [sx + e.mirror * (3.3 + w * 1.9), -0.9 + Math.sin(t * 7.7) * 0.26, 0.9]],
        [0.017, 0.019, 0.015, 0.009, 0.002], [0.006, 0.006, 0.005, 0.004, 0.001], { id: 12, n: 40, sides: 5 });
    }
  }
  for (const [name, mesh] of Object.entries(STAGE.parts)) {
    const b = bufs[name];
    mesh.visible = !!b && b.c > 0;
    if (!mesh.visible) continue;
    mesh.geometry.dispose();
    mesh.geometry = b.geometry();
  }
  for (let i = eyes.length; i < 2; i++) STAGE.balls[i].visible = false;
}

// camera of a close-up: {at:[x,y], dist, az, el, roll, fov}
function eyeCam(c) {
  const az = ((c.az || 0) * Math.PI) / 180, el = ((c.el || 0) * Math.PI) / 180;
  const look = [c.at[0], c.at[1], 0.2];
  return { pos: [look[0] + Math.sin(az) * Math.cos(el) * c.dist, look[1] + Math.sin(el) * c.dist, look[2] + Math.cos(az) * Math.cos(el) * c.dist], look, fov: c.fov || 20, roll: c.roll || 0 };
}

// one render of the close-up stage in one style
function renderEyes(spec, rt) {
  const cam = eyeCam(spec.cam);
  setCamera(CAMW, cam);
  renderStyle({
    scene: STAGE.scene, camera: CAMW, phase: spec.phase || 'gold', style: spec.style, time: spec.time, bg: null,
    bgFlat: '#2a1c22', shadow: null, boil: spec.style === 'ink' || spec.style === 'toon' || spec.style === 'grim' ? spec.boil || 0 : 0,
    build: () => {
      buildStage(spec);
      // the lid fold is a soft line in the colours of this skin
      const u = STAGE.creaseMat.uniforms;
      const dark = spec.style === 'ink' ? [0.05, 0.04, 0.04] : spec.style === 'grim' ? [0.09, 0.04, 0.05] : spec.style === 'toon' ? [0.1, 0.06, 0.1] : [0.55, 0.27, 0.24];
      u.uBase.value.setRGB(...dark); u.uShade.value.setRGB(...dark); u.uLight.value.setRGB(...dark);
    },
    overlay: spec.overlay,
    lens: spec.style === 'saku' ? () => ({ focus: spec.cam.dist - 0.2, aperture: 6, maxR: 6, bloom: 0.3, thresh: 0.82, rays: 0 }) : spec.style === 'paint' ? () => ({ focus: spec.cam.dist - 0.2, aperture: 8, maxR: 8, bloom: 0.22, thresh: 0.8, rays: 0 }) : null,
  }, rt);
}

// colour on the cheeks, and the sparkle or glint each hand puts in an eye
function eyeDressing(g, spec, style) {
  for (const e of spec.eyes) {
    const L = LIDS[e.shape];
    const c = project(CAMW, [e.cx + L.iris[0] * e.mirror, -L.iris[1], 0.3]);
    const unit = project(CAMW, [e.cx + 1, 0, 0.3])[0] - project(CAMW, [e.cx, 0, 0.3])[0];
    const k = Math.abs(unit);
    if ((style === 'paint' || style === 'saku') && e.who === 'A') {
      const p = project(CAMW, [e.cx - 0.45 * e.mirror, -1.3, 0.1]);
      glow(g, [p[0], p[1]], k * 0.95, '#ff7a6c', 0.2);
      if (style === 'saku') for (let i = 0; i < 6; i++) brush(g, [[p[0] - k * 0.5 + i * k * 0.2 + k * 0.05, p[1] - k * 0.12], [p[0] - k * 0.5 + i * k * 0.2 - k * 0.04, p[1] + k * 0.14]], swell(k * 0.022), '#d4504c', 0.65);
    }
    if (e.open < 0.5) continue;
    const a = clamp((e.open - 0.5) * 3);
    if (style === 'saku' && e.sparkle) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const pts = [[-0.17, -0.17, 0.2], [0.21, 0.19, 0.1], [0.06, 0.3, 0.06]];
      pts.forEach(([dx, dy, r], i) => {
        const tw = 0.65 + 0.35 * Math.sin(spec.time * 19 + i * 2.2);
        starGlint(g, [c[0] + dx * k, c[1] + dy * k], r * k * tw * e.sparkle, '#fff8e0', 0.9 * a);
      });
      g.restore();
    }
    if (style === 'ink') starGlint(g, [c[0] - 0.19 * k, c[1] - 0.18 * k], k * 0.34 * a * (0.8 + 0.2 * Math.sin(spec.time * 17)), '#fbf9f4', 1);
  }
  if (style === 'toon' && spec.strain > 0) {
    for (const e of spec.eyes) {
      for (const [dx, dy, a] of [[-1.35, 0.5, 0.5], [-1.45, -0.05, 0.05], [1.35, 0.45, 2.6], [1.45, -0.1, 3.1], [-0.4, -0.95, -1.9], [0.5, -0.9, -1.2]]) {
        const p = project(CAMW, [e.cx + dx, dy, 0.5]), q = project(CAMW, [e.cx + dx * 1.32, dy * 1.3 - 0.0, 0.5]);
        const j = vnoise(spec.time * 40 + dx * 9, 3) * 9;
        brush(g, [[p[0] + j, p[1]], [q[0] + j, q[1]]], swell(17 * spec.strain), '#17101c');
      }
    }
  }
  return true;
}

// ---------------------------------------------------------------- timing of an opening
// frames on ones: squeeze first, then open past the mark and settle
function opening(f, start, dur) {
  const k = (f - start) / dur;
  const keys = [[0, 0], [0.14, 0.1], [0.3, 0.14], [0.52, 0.82], [0.68, 1.2], [0.84, 0.95], [1.0, 1.02], [1.25, 1.0]];
  let o = 0;
  if (k >= 1.25) o = 1;
  else if (k > 0) {
    for (let i = 1; i < keys.length; i++) if (k <= keys[i][0]) { o = lerp(keys[i - 1][1], keys[i][1], smooth((k - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))); break; }
  }
  const pre = f - start;
  // a tiny squeeze and a flutter before it
  const squeeze = pre < 0 && pre >= -7 ? Math.sin(((pre + 7) / 7) * Math.PI) * 0.9 + (pre === -2 ? 0.35 : 0) : 0;
  const contract = clamp((f - start - dur * 0.5) / 9);
  const pupil = 1.34 - 0.62 * E.out3(contract) + (contract > 0 ? Math.sin(f * 2.7) * 0.07 * Math.exp(-(f - start - dur * 0.5) / 9) : 0);
  const brow = f >= start + dur * 0.75 + 1 ? E.back(clamp((f - start - dur * 0.75 - 1) / 5)) : 0;
  return { open: o, squeeze, pupil, brow, lashT: clamp((f - start) / dur - 0.2, 0, 0.3) };
}

function flatJoin(prev, next, out, s, f) {
  const u = GL.trans.uniforms;
  u.tPrev.value = prev.texture;
  u.tNew.value = next.texture;
  u.uInvViewProj.value.multiplyMatrices(CAMW.matrixWorld, CAMW.projectionMatrixInverse);
  u.uCamPos.value.copy(CAMW.position);
  u.uLineAmt.value = 1;
  u.uFlood.value = s.flood || 0;
  u.uDepthNew.value = s.depthNew || 0;
  if (s.cut) {
    u.uMode.value = 0;
    u.uP0.value.set(...s.p0);
    u.uN.value.set(...V.norm(s.n));
    u.uFrom.value.set(0.5, 0.5);
    u.uReach.value = 9;
  } else {
    u.uMode.value = 2;
    u.uP0.value.set(...s.p0);
    u.uRadius.value = s.radius;
    u.uSeed.value = s.seed || 1;
    u.uInkCol.value.set(s.ink || '#0c0810');
  }
  pass(GL.trans, out);
  u.uFlood.value = 0;
  u.uDepthNew.value = 0;
  return out;
}
const irisPoint = (e) => [e.cx + LIDS[e.shape].iris[0] * e.mirror, -LIDS[e.shape].iris[1], 0.18];

// ---------------------------------------------------------------- E1: the hook
function eyeShotE1(f) {
  const t = f / FPS;
  const o = opening(f, 33, 11);
  const refl = (style) => reflectionOf('A', style, 'gold');
  const camK = E.io2(clamp(f / 71));
  const cam = { at: [lerp(0.1, 0.0, camK), lerp(0.16, 0.08, camK)], dist: lerp(6.5, 5.7, camK) - 0.5 * E.out3(clamp((f - 36) / 12)), az: lerp(-15, 6, E.io(clamp(f / 71))), el: lerp(-1, 3, camK), fov: 24, roll: lerp(-0.05, 0.0, camK) };
  const eye = (style) => ({ who: 'A', shape: 'A', cx: 0, mirror: 1, open: o.open, squeeze: o.squeeze, pupil: o.pupil, brow: o.brow, lashT: o.lashT, look: [Math.sin(f * 0.9) * 0.004, 0], refl: f > 34 ? refl(style) : null, reflAmt: clamp((f - 35) / 8), sparkle: 0.6 });
  const spec = (style) => {
    const s = { style, eyes: [eye(style)], cam, time: t, windT: clamp(f / 80), boil: (f >> 2) % 5 };
    s.overlay = (g) => eyeDressing(g, s, style);
    return s;
  };
  const ink = target('S0'), paint = target('S1');
  renderEyes(spec('ink'), ink);
  renderEyes(spec('paint'), paint);
  // one hairline across the whole picture from the very first frame
  let cur = flatJoin(ink, paint, target('J0'), { cut: true, p0: [0.18, 0.1, 0.4], n: [0.9, -0.42, 0.06] }, f);
  if (f >= 46) {
    const k = clamp((f - 45.4) / 24.6);
    cur = flatJoin(cur, paint, target('J1'), { p0: irisPoint(eye('paint')), radius: 0.05 * Math.pow(22 / 0.05, Math.pow(k, 0.9)), ink: '#4a2c1c', seed: 3.1 }, f);
  }
  present(cur, f >= 44 && f < 50 ? { rings: [], aberr: 0.004 * (1 - (f - 44) / 6), zoom: 0, expose: 1, centre: [0.5, 0.5] } : null);
}

// ---------------------------------------------------------------- E2: he gets serious
function eyeShotE2(f) {
  const sh = shotById('E2');
  if (f < 444 || (f >= 452 && f < 471)) { composeWorld(sh, f); return; }
  const t = f / FPS;
  const late = f >= 471;
  const k = late ? E.io(clamp((f - 471) / 20)) : (f - 444) / 8;
  const cam = late ? { at: [lerp(0, -1.5, k * 0.5), 0.05], dist: lerp(15, 11.2, k), az: lerp(7, -4, k), el: -2, fov: 22, roll: 0 } : { at: [0, 0.1], dist: lerp(17.2, 16.2, k), az: -3, el: 0, fov: 22, roll: 0 };
  const narrow = late ? 1 - 0.1 * E.out3(clamp((f - 482) / 6)) : 1;
  const eyes = () => [-2.15, 2.15].map((cx, i) => ({
    who: 'B', shape: 'B', cx, mirror: i ? -1 : 1, open: 1.08 * narrow, squeeze: 0, pupil: late ? 1.05 - 0.35 * E.out3(clamp((f - 473) / 8)) + Math.sin(f * 2.9) * 0.03 : 1.15,
    brow: late ? 0.75 + 0.25 * E.back(clamp((f - 482) / 5)) : 0.8, lashT: 1, refl: late ? reflectionOf('B', 'grim', 'gold') : null, reflAmt: 0.75, look: [0, 0],
  }));
  const spec = (style) => ({ style, eyes: eyes(), cam, time: t, windT: late ? clamp((f - 471) / 20) : 0.2, boil: (f >> 1) % 6 });
  const grim = target('S1');
  renderEyes(spec('grim'), grim);
  if (late) {
    present(grim, { rings: [], aberr: f < 475 ? 0.006 * (1 - (f - 471) / 4) : 0, zoom: 0, expose: 1, centre: [0.5, 0.5] });
    return;
  }
  // the dots are gone in a single frame; the rest of him follows from the irises
  const flat = target('S0');
  setCamera(CAMW, eyeCam(cam));
  const dots = eyes().map((e) => project(CAMW, irisPoint(e)));
  renderDeadFace(flat, f, dots);
  setCamera(CAMW, eyeCam(cam));
  let cur = flat;
  const kk = (f - 444) / 8;
  eyes().forEach((e, i) => {
    cur = flatJoin(cur, grim, target('J' + i), { p0: irisPoint(e), radius: 1.12 + Math.pow(kk, 1.7) * 6.5, ink: '#12080c', seed: 7 + i, depthNew: 1 }, f);
  });
  present(cur, { rings: [], aberr: 0.012 * (1 - kk), zoom: 0.03 * (1 - kk), expose: f === 444 ? 1.35 : 1, centre: [0.5, 0.5] });
}
// the deadpan face this close: pencil, paper, and two dots
function renderDeadFace(rt, f, dots) {
  drawOverlayFull(rt, (g) => {
    g.fillStyle = '#f6f1e6';
    g.fillRect(0, 0, W, H);
    const j = Math.floor(f / 4);
    const wob = (pts, s) => boil(pts, s + j, 2.4, 0.02, false);
    line(g, wob(spline([[120, 1080], [180, 560], [300, 220], [960, 40], [1620, 220], [1740, 560], [1800, 1080]], false, 20), 3), 7, '#34323a');
    line(g, wob(quad([880, 700], [940, 750], [1010, 706], 20), 5), 7, '#34323a');
    line(g, wob([[860, 880], [1070, 884]], 8), 7, '#34323a');
    for (const d of dots) circle(g, [d[0], d[1]], 52, '#2c2a33');
    for (let i = 0; i < 9; i++) line(g, wob(quad([250 + i * 170, 70 + Math.abs(i - 4) * 20], [190 + i * 170, 200], [150 + i * 172, 290 + (i % 3) * 40], 14), 20 + i), 9, '#3a2c2c');
  });
}
function drawOverlayFull(rt, fn) {
  const g = GL.ovCtx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  g.save();
  fn(g);
  g.restore();
  GL.ovTex.needsUpdate = true;
  GL.R.setRenderTarget(rt);
  GL.R.setClearColor(0x000000, 1);
  GL.R.clear();
  pass(GL.overlay, rt);
}

// ---------------------------------------------------------------- E3: ink floods from the pupil
function eyeShotE3(f) {
  const t = f / FPS;
  const o = opening(f, 677, 11);
  if (f < 671) o.open = 0;
  const k = E.io(clamp((f - 672) / 47));
  const cam = { at: [lerp(-0.08, 0.02, k), 0.1], dist: lerp(6.8, 5.2, k) - 0.4 * E.out3(clamp((f - 681) / 9)), az: lerp(15, -5, k), el: lerp(4, -1, k), fov: 24, roll: lerp(0.06, -0.02, k) };
  const spec = (style) => {
    const s = { style, eyes: [{ who: 'A', shape: 'A', cx: 0, mirror: -1, open: o.open, squeeze: o.squeeze, pupil: o.pupil, brow: o.brow, lashT: o.lashT, look: [0, 0], refl: o.open > 0.5 ? reflectionOf('A', style, 'gold') : null, reflAmt: 0.85, sparkle: 1 }], cam, time: t, windT: clamp((f - 672) / 48), boil: (f >> 1) % 6 };
    s.overlay = (g) => eyeDressing(g, s, style);
    return s;
  };
  const saku = target('S0');
  renderEyes(spec('saku'), saku);
  if (f < 683) { present(saku, null); return; }
  const ink = target('S1');
  renderEyes(spec('ink'), ink);
  const kk = clamp((f - 682.4) / 21.6);
  const cur = flatJoin(saku, ink, target('J0'), { p0: irisPoint(spec('ink').eyes[0]), radius: 0.07 * Math.pow(16 / 0.07, Math.pow(kk, 0.85)), ink: '#050406', seed: 11, flood: 0.34 * (1 - sstep(0.55, 1, kk)) }, f);
  present(cur, null);
  if (f >= 706) {
    VG.save();
    focusLines(VG, 'ink', [W / 2, H / 2], 0.9 * sstep(706, 710, f), 900 + (f >> 1), 720);
    VG.restore();
  }
}

// ---------------------------------------------------------------- E4b: she forces them open
function eyeShotE4b(f) {
  const t = f / FPS;
  const o = opening(f, 912, 10);
  const shut = f < 912;
  const sq = shut ? 0.45 + 0.55 * sstep(896, 910, f) : 0;
  const open = shut ? 1 - E.out3(clamp((f - 896) / 3)) : o.open;
  const k = E.io(clamp((f - 896) / 38));
  const shake = shut ? vnoise(f * 2.1, 4) * 0.045 : 0;
  const cam = { at: [shake, 0.08], dist: lerp(15.6, 12.6, k) - (f >= 918 ? 1.2 * E.out3((f - 918) / 16) : 0), az: lerp(-8, 4, k), el: 2, fov: 22, roll: 0 };
  const spec = (style) => {
    const toon = style === 'toon';
    const s = { style, eyes: [-2.15, 2.15].map((cx, i) => ({ who: 'A', shape: toon ? 'toon' : 'A', cx, mirror: i ? -1 : 1, open: Math.max(0, open), squeeze: shut ? sq * 1.2 : o.squeeze, pupil: shut ? 1 : toon ? 1.1 - 0.4 * clamp((f - 918) / 6) : o.pupil, brow: shut ? 0.8 : toon ? 0.4 : o.brow, lashT: o.lashT, look: [0, 0], refl: !toon && open > 0.5 ? reflectionOf('A', style, 'gold') : null, reflAmt: 0.8, sparkle: 0.8 })), cam, time: t, windT: clamp((f - 896) / 38), boil: (f >> 1) % 6, strain: shut ? sstep(895, 899, f) : 0 };
    s.overlay = (g) => eyeDressing(g, s, style);
    return s;
  };
  const toon = target('S0');
  renderEyes(spec('toon'), toon);
  if (f < 918) { present(toon, null); return; }
  const saku = target('S1');
  renderEyes(spec('saku'), saku);
  const kk = clamp((f - 917.4) / 15.6);
  let cur = toon;
  spec('saku').eyes.forEach((e, i) => {
    cur = flatJoin(cur, saku, target('J' + i), { p0: irisPoint(e), radius: 0.12 * Math.pow(13 / 0.12, Math.pow(kk, 0.9)), ink: '#2a1448', seed: 5 + i }, f);
  });
  present(cur, { rings: [], aberr: f < 924 ? 0.006 * (1 - (f - 918) / 6) : 0, zoom: 0, expose: 1, centre: [0.5, 0.5] });
}

// ---------------------------------------------------------------- E5: both at once
function eyeShotE5(f) {
  const t = f / FPS;
  const o = opening(f, 1214, 11);
  const k = E.io(clamp((f - 1200) / 47));
  const push = E.in2(clamp((f - 1224) / 23));
  const half = (who, style, seen, mirror) => {
    const L = who === 'A' ? 'A' : 'B';
    const cam = { at: [lerp(0, 0.02, push), lerp(0.1, 0.03, push)], dist: lerp(12.4, 10.8, k) - push * (who === 'A' ? 5.0 : 5.6), az: (who === 'A' ? 1 : -1) * lerp(14, 1, k), el: 1, fov: 22, roll: 0 };
    const s = { style, cam, time: t, windT: k, boil: (f >> 1) % 6, phase: 'dusk', eyes: [{ who, shape: L, cx: 0, mirror, open: o.open, squeeze: o.squeeze, pupil: o.pupil * lerp(1, 1.08, push), brow: o.brow, lashT: o.lashT, look: [0, 0], refl: o.open > 0.4 ? reflectionOf(who, seen, 'dusk') : null, reflAmt: clamp((f - 1218) / 8), sparkle: 0.8 }] };
    s.overlay = (g) => eyeDressing(g, s, style);
    return s;
  };
  const left = cached('e5L', () => mkCanvas(W, H)), right = cached('e5R', () => mkCanvas(W, H));
  const a = target('S0');
  renderEyes(half('A', 'saku', 'wood', 1), a);
  present(a, null, left.getContext('2d'));
  renderEyes(half('B', 'grim', 'paint', -1), a);
  present(a, null, right.getContext('2d'));
  const top = [1078, -10], bot = [842, 1090];
  VG.save();
  VG.clip(pathOf([[-10, -10], top, bot, [-10, 1090]]));
  VG.drawImage(left, -480, 0);
  VG.restore();
  VG.save();
  VG.clip(pathOf([top, [1930, -10], [1930, 1090], bot]));
  VG.drawImage(right, 480, 0);
  VG.restore();
  line(VG, [top, bot], 20, '#0a0610');
  line(VG, [top, bot], 7, '#ffffff');
  glow(VG, [960, 540], 360, '#fff2d0', 0.16 + 0.34 * push);
}
