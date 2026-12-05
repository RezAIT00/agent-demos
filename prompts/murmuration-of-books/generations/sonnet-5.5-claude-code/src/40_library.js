/* =====================================================================
   Geometry helpers
   ===================================================================== */
function tagged(g, m) {
  const n = g.attributes.position.count;
  g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(n).fill(m), 1));
  return g;
}
const gBox = (x0, x1, y0, y1, z0, z1, m) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return tagged(g, m); };
const gCyl = (rb, rt, h, seg, x, y, z, m, open) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!open); g.translate(x, y + h / 2, z); return tagged(g, m); };
const gLathe = (pts, seg, x, y, z, m) => { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg); g.translate(x, y, z); return tagged(g, m); };
const gTube = (pts, r, seg, rseg, m) => tagged(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rseg, false), m);
const gSphere = (r, x, y, z, m, ws, hs) => { const g = new THREE.SphereGeometry(r, ws || 10, hs || 8); g.translate(x, y, z); return tagged(g, m); };
const gMerge = (list) => mergeGeometries(list, false);
const M4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ry), V3(sx, sy, sz));

const WOOD = 0, STONE = 1, BRASS = 2, GREEN = 4, WAX = 5, GLASSW = 6, TABLE = 7, IRON = 8, LAMPGLOW = 9, PAPER = 10, LEATHER = 11, STONE_L = 12;

/* ---------- the one material for architecture ---------- */
const ARCH_VERT = /* glsl */`
attribute float aMat;
varying vec3 vP; varying vec3 vN; varying vec2 vUv; flat varying int vMat;
void main(){
  vec4 wp = vec4(position,1.0); vec3 n = normal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix*wp; n = mat3(instanceMatrix)*n;
  #endif
  wp = modelMatrix*wp; n = mat3(modelMatrix)*n;
  vP = wp.xyz; vN = n; vUv = uv; vMat = int(aMat+0.5);
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const ARCH_FRAG = /* glsl */`
layout(location=0) out highp vec4 outColor;
varying vec3 vP; varying vec3 vN; varying vec2 vUv; flat varying int vMat;
${GLSL_NOISE}
${GLSL_MOON}
${GLSL_LIGHT}
void main(){
  vec3 P = vP;
  vec3 V = normalize(cameraPosition - P);
  vec3 N = normalize(vN);
  if (dot(N,V) < 0.0 && !gl_FrontFacing) N = -N;
  vec3 an = abs(N);
  vec2 q = an.x > max(an.y, an.z) ? P.zy : (an.z > an.y ? P.xy : P.xz);
  vec3 alb = vec3(0.1); float rough = 0.6, metal = 0.0, ao = 1.0; vec3 emis = vec3(0.0);
  if (vMat == ${WOOD} || vMat == ${TABLE}) {
    vec2 gq = an.y > 0.7 ? vec2(P.x*3.1, P.z*0.22) : vec2(q.x*3.1, q.y*0.22);
    float g1 = texture(uNoise, gq*0.55).g;
    float g2 = texture(uNoise, gq*vec2(2.3,1.4) + g1*0.25).a;
    float fig = texture(uNoise, q*0.09).r;
    alb = mix(vec3(0.030,0.013,0.007), vec3(0.150,0.070,0.030), clamp(g1*0.9 + fig*0.55 - 0.28, 0.0, 1.0));
    alb *= 0.75 + 0.5*g2;
    rough = 0.34 + 0.25*g2;
    if (vMat == ${TABLE}) { alb *= 1.15; rough = 0.2 + 0.12*g2; }
    N = normalize(N + (vec3(texture(uNoise,q*1.7).g, texture(uNoise,q*1.7+0.37).g, texture(uNoise,q*1.7+0.71).g)-0.5)*0.14);
  } else if (vMat == ${STONE} || vMat == ${STONE_L}) {
    float row = floor(q.y/0.62);
    float u = q.x + mod(row,2.0)*0.67;
    vec2 cell = vec2(floor(u/1.34), row);
    vec2 f2 = vec2(fract(u/1.34)*1.34, fract(q.y/0.62)*0.62);
    float edge = min(min(f2.x, 1.34-f2.x), min(f2.y, 0.62-f2.y));
    float fw = max(fwidth(q.x), fwidth(q.y));
    float mortar = (1.0 - smoothstep(0.008, 0.02 + fw, edge)) * clamp(1.0 - fw*18.0, 0.0, 1.0);
    float h = hash12(cell);
    float n1 = texture(uNoise, q*0.23).r, n2 = texture(uNoise, q*1.35).g;
    alb = vec3(0.165,0.138,0.112) * (0.66 + 0.5*h + 0.55*(n1-0.5)) * (0.8 + 0.4*n2);
    if (vMat == ${STONE_L}) alb *= 1.45;
    alb *= 1.0 - 0.55*mortar;
    rough = 0.82;
    N = normalize(N + (vec3(texture(uNoise,q*0.9).g, texture(uNoise,q*0.9+0.31).g, texture(uNoise,q*0.9+0.67).g)-0.5)*0.5);
  } else if (vMat == ${BRASS}) {
    float n = texture(uNoise, q*3.0).g;
    alb = vec3(0.83,0.55,0.20)*(0.7+0.45*n); metal = 1.0; rough = 0.24 + 0.2*n;
  } else if (vMat == ${GREEN}) {
    alb = vec3(0.004,0.046,0.027); rough = 0.12;
    float fall = smoothstep(0.0, 1.0, 1.0 - abs(N.y - 0.25));
    emis = vec3(0.012,0.105,0.048)*(0.30 + 0.9*fall)*flickerAt(P) + vec3(0.05,0.03,0.006)*pow(fall, 3.0);
  } else if (vMat == ${WAX}) {
    alb = vec3(0.62,0.50,0.32); rough = 0.5;
    emis = vec3(1.0,0.45,0.13)*pow(clamp(vUv.y,0.0,1.0), 5.0)*0.55*step(abs(N.y),0.7)*flickerAt(P);
  } else if (vMat == ${GLASSW}) {
    bool endWall = P.z > 55.0 || P.z < -211.0;
    float u = endWall ? P.x : (abs(P.x) > 8.6 && P.z > -101.0 ? P.z : atan(P.x, P.z+124.0)*24.0);
    vec2 d = vec2(u + P.y, u - P.y)*3.4;
    vec2 fd = abs(fract(d) - 0.5);
    float lead = smoothstep(0.43, 0.485, max(fd.x, fd.y)) * clamp(1.0 - fwidth(d.x)*1.2, 0.0, 1.0);
    float pane = hash12(floor(d));
    float moonSide = endWall ? 0.8 : (P.x < 0.0 ? 1.0 : 0.28);
    vec3 sk = mix(vec3(0.030,0.075,0.175), vec3(0.16,0.30,0.55), smoothstep(endWall ? 8.0 : 16.0, 24.0, P.y))*(endWall ? 0.72 : 1.0);
    sk *= (0.65 + 0.7*pane) * (0.75 + 0.5*texture(uNoise, vec2(u, P.y)*0.21).r);
    emis = sk*moonSide*(1.0 - lead*0.92)*1.35;
    outColor = vec4(interiorFog(emis, P), 1.0); return;
  } else if (vMat == ${IRON}) {
    alb = vec3(0.045,0.042,0.045); metal = 0.85; rough = 0.42;
  } else if (vMat == ${LAMPGLOW}) {
    outColor = vec4(vec3(2.6,1.6,0.62)*flickerAt(P), 1.0); return;
  } else if (vMat == ${PAPER}) {
    alb = vec3(0.52,0.42,0.26)*(0.85+0.3*texture(uNoise,P.xz*1.9).g); rough = 0.85;
  } else if (vMat == ${LEATHER}) {
    float h = hash13(floor(P*vec3(3.0,14.0,3.0)));
    alb = h < 0.33 ? vec3(0.13,0.022,0.016) : (h < 0.66 ? vec3(0.025,0.065,0.032) : vec3(0.12,0.062,0.022));
    alb *= 0.8 + 0.5*texture(uNoise,q*5.0).g; rough = 0.42;
  }
  vec3 col = shadeInterior(P, N, V, alb, rough, metal, ao) + emis;
  outColor = vec4(interiorFog(col, P), 1.0);
}`;
let archMat, archMatDS;

/* ---------- wall module: face at x=0, aisle +x, spans z -4..4 ---------- */
function buildBayModule(open) {
  const p = [];
  const spans = (y0, y1) => (open && y0 < 5.0 ? [[-4, -2.25], [2.25, 4]] : [[-4, 4]]);
  for (const [z0, z1] of spans(0, 5)) p.push(gBox(-0.62, -0.55, 0, 5.2, z0, z1, WOOD));
  p.push(gBox(-0.62, -0.55, 5.2, SHELF_TOP, -4, 4, WOOD));
  /* main pilaster at z=-4 */
  p.push(gBox(-0.56, 0.05, 0, SHELF_TOP, -4.21, -3.79, WOOD));
  for (const [y0, y1] of [[0.55, 4.55], [5.9, 9.55], [10.9, 14.55]]) {
    for (const dz of [-0.11, 0, 0.11]) p.push(gCyl(0.036, 0.036, y1 - y0, 6, 0.052, y0, -4 + dz, WOOD, true));
    p.push(gBox(0.0, 0.14, y1, y1 + 0.09, -4.24, -3.76, WOOD), gBox(0.0, 0.18, y1 + 0.09, y1 + 0.16, -4.27, -3.73, WOOD));
    p.push(gBox(0.0, 0.13, y0 - 0.12, y0, -4.24, -3.76, WOOD));
    p.push(gSphere(0.06, 0.12, y1 + 0.05, -4, BRASS, 8, 6));
  }
  for (const z of [-2, 0, 2]) {
    for (const [y0, y1] of [[0, 5.06], [5.2, 10.06], [10.2, SHELF_TOP]]) {
      if (open && y0 === 0) continue;
      p.push(gBox(-0.56, 0.014, y0, y1, z - 0.04, z + 0.04, WOOD));
    }
  }
  for (const [yb] of ROWS) {
    for (const [z0, z1] of spans(yb, yb + 0.5)) {
      p.push(gBox(-0.56, 0.004, yb - 0.04, yb, z0, z1, WOOD));
      p.push(gBox(0.004, 0.018, yb - 0.032, yb - 0.008, z0, z1, WOOD));
    }
  }
  for (const [z0, z1] of spans(0, 1)) p.push(gBox(-0.56, 0.1, 0, 0.19, z0, z1, WOOD));
  if (open) {
    for (const z of [-2.25, 2.25]) p.push(gBox(-0.62, 0.1, 0, 4.2, z - 0.17, z + 0.17, STONE));
    const arch = [];
    for (let i = 0; i <= 14; i++) { const u = -1 + i / 7; arch.push(V3(0.03, 3.9 + 1.05 * Math.sqrt(Math.max(0, 1 - Math.pow((Math.abs(u) + 0.5) / 1.5, 2))) / 0.943, u * 2.25)); }
    p.push(gTube(arch, 0.16, 28, 6, STONE_L));
    p.push(gBox(-0.62, -0.05, 4.75, 5.06, -2.2, 2.2, WOOD));
  }
  /* balconies */
  for (const Y of BALC_Y) {
    p.push(gBox(-0.2, 1.16, Y - 0.14, Y, -4, 4, WOOD));
    p.push(gBox(1.16, 1.24, Y - 0.17, Y + 0.015, -4, 4, WOOD));
    p.push(gBox(1.14, 1.27, Y - 0.07, Y - 0.04, -4, 4, BRASS));
    for (const z of [-3.9, -2, 0, 2, 3.9]) {
      if (z === 3.9) continue;
      p.push(gTube([V3(0.03, Y - 1.05, z), V3(0.2, Y - 0.62, z), V3(0.55, Y - 0.36, z), V3(1.02, Y - 0.19, z)], 0.055, 10, 6, WOOD));
      p.push(gBox(0.0, 0.1, Y - 1.14, Y - 0.14, z - 0.07, z + 0.07, WOOD), gBox(0.0, 1.05, Y - 0.2, Y - 0.14, z - 0.05, z + 0.05, WOOD));
      p.push(gSphere(0.075, 0.22, Y - 0.56, z, WOOD, 8, 6));
    }
    p.push(gBox(1.04, 1.18, Y + 0.96, Y + 1.05, -4, 4, WOOD));
    p.push(gTubeStraight(V3(1.11, Y + 1.075, -4), V3(1.11, Y + 1.075, 4), 0.032, BRASS));
    p.push(gBox(1.06, 1.16, Y, Y + 0.09, -4, 4, WOOD));
    for (const z of [-4, 0]) p.push(gBox(1.03, 1.19, Y, Y + 1.12, z - 0.08, z + 0.08, WOOD), gSphere(0.085, 1.11, Y + 1.2, z, BRASS, 8, 6));
  }
  /* crown cornice */
  p.push(gBox(-0.56, 0.1, 15.05, 15.22, -4, 4, WOOD), gBox(-0.56, 0.24, 15.22, 15.38, -4, 4, WOOD), gBox(-0.56, 0.36, 15.38, 15.56, -4, 4, WOOD));
  for (let z = -3.8; z < 4; z += 0.4) p.push(gBox(0.1, 0.2, 15.1, 15.22, z - 0.07, z + 0.07, WOOD));
  p.push(gBox(0.36, 0.38, 15.45, 15.49, -4, 4, BRASS));
  /* ladder rail */
  for (const [z0, z1] of spans(4.4, 4.5)) p.push(gTubeStraight(V3(0.13, 4.5, z0), V3(0.13, 4.5, z1), 0.022, BRASS));
  for (const z of [-3.2, -0.9, 0.9, 3.2]) if (!(open && Math.abs(z) < 2.2)) p.push(gBox(0.0, 0.13, 4.48, 4.52, z - 0.015, z + 0.015, BRASS));
  return gMerge(p);
}
function gTubeStraight(a, b, r, m) {
  const d = b.clone().sub(a), l = d.length();
  const g = new THREE.CylinderGeometry(r, r, l, 8, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return tagged(g, m);
}
function buildLadder() {
  const p = [];
  const top = V3(0.15, 4.62, 0), bot = V3(1.15, 0.12, 0);
  for (const z of [-0.27, 0.27]) {
    p.push(gTubeStraight(V3(bot.x, bot.y, z), V3(top.x, top.y, z), 0.032, WOOD));
    p.push(gTube([V3(top.x, top.y, z), V3(top.x - 0.03, top.y + 0.16, z), V3(0.09, top.y + 0.1, z), V3(0.1, top.y - 0.08, z)], 0.02, 10, 6, BRASS));
    const w = new THREE.TorusGeometry(0.09, 0.025, 6, 14); w.translate(bot.x, 0.11, z); p.push(tagged(w, BRASS));
  }
  for (let i = 1; i < 15; i++) {
    const s = i / 15;
    p.push(gTubeStraight(V3(lerp(bot.x, top.x, s), lerp(bot.y, top.y, s), -0.27), V3(lerp(bot.x, top.x, s), lerp(bot.y, top.y, s), 0.27), 0.019, WOOD));
  }
  return gMerge(p);
}
const balusterGeo = () => gLathe([[0.045, 0], [0.045, 0.06], [0.024, 0.1], [0.052, 0.27], [0.026, 0.55], [0.018, 0.74], [0.04, 0.8], [0.04, 0.88]], 7, 0, 0, 0, WOOD);

/* ---------- clerestory wall with a pointed window ---------- */
function windowOutline(hw, sill, spring, apex) {
  const pts = [new THREE.Vector2(-hw, sill), new THREE.Vector2(hw, sill)];
  for (let i = 0; i <= 28; i++) {
    const u = hw * (1 - i / 14);
    const k = Math.abs(u) / hw;
    pts.push(new THREE.Vector2(u, spring + (apex - spring) * Math.sqrt(Math.max(0, 1 - Math.pow((k + 0.55) / 1.55, 2))) / 0.9344));
  }
  return pts;
}
function buildClerestory(y0, y1, hw, sill, spring, apex) {
  const p = [];
  const shape = new THREE.Shape([new THREE.Vector2(-4.02, y0), new THREE.Vector2(4.02, y0), new THREE.Vector2(4.02, y1), new THREE.Vector2(-4.02, y1)]);
  const outline = windowOutline(hw, sill, spring, apex);
  shape.holes.push(new THREE.Path(outline));
  const wall = new THREE.ShapeGeometry(shape); wall.rotateY(PI / 2); wall.translate(-0.2, 0, 0); p.push(tagged(wall, STONE));
  const glass = new THREE.ShapeGeometry(new THREE.Shape(outline)); glass.rotateY(PI / 2); glass.translate(-0.46, 0, 0); p.push(tagged(glass, GLASSW));
  const frame = outline.map((v) => V3(-0.2, v.y, v.x)); frame.push(frame[0].clone());
  const c = new THREE.CurvePath(); for (let i = 0; i < frame.length - 1; i++) c.add(new THREE.LineCurve3(frame[i], frame[i + 1]));
  p.push(tagged(new THREE.TubeGeometry(c, 120, 0.13, 6, false), STONE_L));
  for (const u of [-0.6, 0.6]) p.push(gBox(-0.36, -0.24, sill, spring + (apex - spring) * 0.8, u - 0.05, u + 0.05, STONE_L));
  for (let y = sill + 0.95; y < apex - 0.4; y += 1.9) { const w = y < spring ? hw : hw * (1 - (y - spring) / (apex - spring)) + 0.2; p.push(gBox(-0.34, -0.26, y - 0.04, y + 0.04, -Math.min(w, hw), Math.min(w, hw), STONE_L)); }
  p.push(gBox(-0.2, 0.06, sill - 0.2, sill, -hw - 0.25, hw + 0.25, STONE_L));
  for (const z of [-4, -2.7, 2.7]) p.push(gCyl(0.09, 0.09, 17.0 - y0, 6, -0.12, y0, z, STONE_L, true), gBox(-0.2, 0.08, 16.85, 17.12, z - 0.18, z + 0.18, STONE_L));
  return gMerge(p);
}

/* ---------- end walls of the long axis: great tracery windows over low shelving ---------- */
function buildEndWall() {
  const p = [];
  const vp = (u) => Math.sqrt(Math.max(0, 1 - Math.pow((Math.min(1, Math.abs(u)) + 0.5) / 1.5, 2))) / 0.9428;
  const outline = (cx, hw, sill, spring, apex) => {
    const pts = [new THREE.Vector2(cx - hw, sill), new THREE.Vector2(cx + hw, sill)];
    for (let i = 0; i <= 24; i++) { const u = 1 - i / 12; pts.push(new THREE.Vector2(cx + u * hw, spring + (apex - spring) * vp(u))); }
    return pts;
  };
  const windows = [[0, 4.6, 5.8, 15.0, 22.2], [-6.9, 0.95, 5.8, 12.4, 15.0], [6.9, 0.95, 5.8, 12.4, 15.0]];
  const shape = new THREE.Shape();
  shape.moveTo(-10.9, 0); shape.lineTo(10.9, 0); shape.lineTo(10.9, 17); shape.lineTo(9.2, 17);
  for (let i = 0; i <= 48; i++) { const x = 9.2 - 18.4 * i / 48; shape.lineTo(x, VAULT_SPRING + VAULT_RISE * vp(x / 9.2) + 0.1); }
  shape.lineTo(-9.2, 17); shape.lineTo(-10.9, 17); shape.lineTo(-10.9, 0);
  for (const w of windows) shape.holes.push(new THREE.Path(outline(...w)));
  p.push(tagged(new THREE.ShapeGeometry(shape), STONE));
  for (const w of windows) {
    const o = outline(...w);
    const glass = new THREE.ShapeGeometry(new THREE.Shape(o)); glass.translate(0, 0, -0.34); p.push(tagged(glass, GLASSW));
    const c = new THREE.CurvePath();
    for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; if (a.distanceTo(b) > 1e-3) c.add(new THREE.LineCurve3(V3(a.x, a.y, 0), V3(b.x, b.y, 0))); }
    p.push(tagged(new THREE.TubeGeometry(c, 160, 0.17, 6, false), STONE_L));
    p.push(gBox(w[0] - w[1] - 0.3, w[0] + w[1] + 0.3, w[2] - 0.25, w[2], -0.1, 0.22, STONE_L));
  }
  /* mullions, sub-arches, transoms and a rose */
  for (const x of [-1.55, 1.55]) p.push(gBox(x - 0.09, x + 0.09, 5.8, 16.4, -0.22, -0.06, STONE_L));
  for (const x of [-6.9, 6.9]) p.push(gBox(x - 0.05, x + 0.05, 5.8, 13.6, -0.22, -0.08, STONE_L));
  for (const cx of [-3.07, 0, 3.07]) {
    const pts = []; for (let i = 0; i <= 16; i++) { const u = -1 + i / 8; pts.push(V3(cx + u * 1.52, 14.9 + 1.7 * vp(u), -0.12)); }
    p.push(gTube(pts, 0.08, 32, 5, STONE_L));
  }
  for (const y of [9.1, 12.2, 15.0]) p.push(gBox(-4.55, 4.55, y - 0.05, y + 0.05, -0.2, -0.08, STONE_L));
  for (const [r, t] of [[2.15, 0.12], [0.62, 0.08]]) { const g = new THREE.TorusGeometry(r, t, 6, 48); g.translate(0, 18.6, -0.12); p.push(tagged(g, STONE_L)); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; p.push(gTubeStraight(V3(Math.cos(a) * 0.62, 18.6 + Math.sin(a) * 0.62, -0.12), V3(Math.cos(a) * 2.15, 18.6 + Math.sin(a) * 2.15, -0.12), 0.06, STONE_L)); }
  /* low shelving and its cornice */
  p.push(gBox(-9.0, 9.0, 0, 4.7, -0.04, 0.03, WOOD));
  for (let i = 0; i < 9; i++) p.push(gBox(-9.0, 9.0, ROWS[i][0] - 0.04, ROWS[i][0], 0.03, 0.62, WOOD));
  for (const x of [-9.0, -8.2, -0.2, 0.2, 8.2, 9.0]) p.push(gBox(x - 0.1, x + 0.1, 0, 5.05, 0.03, 0.66, WOOD));
  p.push(gBox(-9.1, 9.1, 5.0, 5.2, 0.0, 0.75, WOOD), gBox(-9.1, 9.1, 5.2, 5.3, 0.0, 0.86, WOOD));
  return gMerge(p);
}

/* ---------- groin vault (spans the nave, one bay) ---------- */
const vprof = (u) => Math.sqrt(Math.max(0, 1 - Math.pow((Math.min(1, Math.abs(u)) + 0.5) / 1.5, 2))) / 0.9428;
const vaultY = (x, z) => VAULT_SPRING + VAULT_RISE * Math.max(vprof(x / 9.2), vprof(z / 4));
function buildVault() {
  const p = [];
  const NX = 72, NZ = 36;
  const g = new THREE.PlaneGeometry(1, 1, NX, NZ);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 18.4, z = pos.getY(i) * 8;
    pos.setXYZ(i, x, vaultY(x, z), z);
  }
  g.computeVertexNormals();
  const idx = g.index.array;
  /* make sure faces look downwards */
  const nor = g.attributes.normal;
  let sum = 0; for (let i = 0; i < nor.count; i++) sum += nor.getY(i);
  if (sum > 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.computeVertexNormals(); }
  p.push(tagged(g, STONE));
  const rib = (fn, r, mat) => { const pts = []; for (let i = 0; i <= 32; i++) { const s = -1 + i / 16; const [x, z] = fn(s); pts.push(V3(x, vaultY(x, z) - r * 0.55, z)); } p.push(gTube(pts, r, 64, 7, mat)); };
  rib((s) => [9.15 * s, -4], 0.24, STONE_L);
  rib((s) => [9.15 * s, 4 * s], 0.13, STONE_L);
  rib((s) => [9.15 * s, -4 * s], 0.13, STONE_L);
  rib((s) => [0, 4 * s], 0.08, STONE_L);
  rib((s) => [-9.12, 3.98 * s], 0.11, STONE_L);
  rib((s) => [9.12, 3.98 * s], 0.11, STONE_L);
  p.push(gCyl(0.42, 0.3, 0.22, 12, 0, VAULT_SPRING + VAULT_RISE - 0.36, 0, STONE_L));
  p.push(gSphere(0.17, 0, VAULT_SPRING + VAULT_RISE - 0.42, 0, BRASS));
  return gMerge(p);
}

function buildPillar(H) {
  const p = [];
  p.push(gBox(-0.72, 0.72, 0, 0.35, -0.72, 0.72, STONE_L));
  p.push(gLathe([[0.7, 0.35], [0.68, 0.5], [0.6, 0.55], [0.64, 0.66], [0.52, 0.74], [0.45, 0.9]], 16, 0, 0, 0, STONE_L));
  p.push(gCyl(0.4, 0.4, H - 0.8, 16, 0, 0.8, 0, STONE, true));
  for (let k = 0; k < 8; k++) {
    const a = k * PI / 4 + PI / 8;
    p.push(gCyl(0.11, 0.11, H - 0.8, 8, Math.cos(a) * 0.45, 0.8, Math.sin(a) * 0.45, STONE_L, true));
  }
  for (const y of [5.15, 10.15, 17.0]) p.push(gLathe([[0.52, -0.25], [0.6, -0.12], [0.57, -0.06], [0.72, 0.06], [0.72, 0.16], [0.56, 0.2], [0.5, 0.3]], 16, 0, y, 0, STONE_L));
  return gMerge(p);
}

/* ---------- reading table with lamps and a candelabrum ---------- */
function buildTable(candleLocal, lampLocal) {
  const p = [];
  p.push(gBox(-0.6, 0.6, 0.77, 0.84, -2.2, 2.2, TABLE), gBox(-0.54, 0.54, 0.68, 0.77, -2.12, 2.12, WOOD));
  const leg = [[0.1, 0], [0.1, 0.06], [0.05, 0.12], [0.085, 0.3], [0.05, 0.5], [0.07, 0.6], [0.075, 0.69]];
  for (const x of [-0.45, 0.45]) for (const z of [-2.0, 0, 2.0]) p.push(gLathe(leg, 10, x, 0, z, WOOD));
  p.push(gBox(-0.04, 0.04, 0.12, 0.18, -2.0, 2.0, WOOD));
  for (const z of [-1.35, 1.35]) {
    p.push(gLathe([[0, 0], [0.13, 0], [0.12, 0.025], [0.03, 0.045], [0.018, 0.3], [0.03, 0.33], [0.014, 0.35]], 14, 0, 0.84, z, BRASS));
    const sh = new THREE.CylinderGeometry(0.1, 0.1, 0.46, 20, 1, true, -PI / 2, PI);
    sh.rotateX(-PI / 2); sh.translate(0, 1.2, z); p.push(tagged(sh, GREEN));
    p.push(gBox(-0.085, 0.085, 1.197, 1.205, z - 0.21, z + 0.21, LAMPGLOW));
    for (const dz of [-0.23, 0.23]) { const c = new THREE.CircleGeometry(0.1, 14, 0, PI); c.translate(0, 1.2, z + dz); p.push(tagged(c, GREEN)); }
    p.push(gTubeStraight(V3(0, 1.17, z), V3(0, 1.3, z), 0.012, BRASS));
    lampLocal.push(V3(0, 1.12, z));
  }
  /* candelabrum */
  p.push(gLathe([[0, 0], [0.16, 0], [0.15, 0.03], [0.05, 0.07], [0.028, 0.2], [0.06, 0.24], [0.025, 0.3], [0.02, 0.62], [0.04, 0.66]], 14, 0, 0.84, 0, BRASS));
  const arms = [[0, 1.52]];
  for (const s of [-1, 1]) for (const [d, y] of [[0.17, 1.42], [0.32, 1.34]]) {
    p.push(gTube([V3(0, 1.1, 0), V3(0, 1.12, s * d * 0.7), V3(0, y - 0.1, s * d), V3(0, y, s * d)], 0.012, 12, 6, BRASS));
    arms.push([s * d, y]);
  }
  for (const [z, y] of arms) {
    p.push(gCyl(0.032, 0.045, 0.025, 10, 0, y, z, BRASS));
    candleLocal.push({ p: V3(0, y + 0.025, z), h: 0.13 });
  }
  /* books and papers left on the table */
  const rnd = rand(404);
  for (const z of [-0.8, 0.72]) {
    let y = 0.84;
    for (let i = 0; i < 3; i++) { const w = 0.17 + rnd() * 0.07, d = 0.25 + rnd() * 0.08, h = 0.045 + rnd() * 0.035; const x = (rnd() - 0.5) * 0.25; p.push(gBox(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, LEATHER), gBox(x - w / 2 + 0.012, x + w / 2 + 0.003, y + 0.008, y + h - 0.008, z - d / 2 + 0.012, z + d / 2 - 0.012, PAPER)); y += h; }
  }
  for (const s of [-1, 1]) {
    const pg = new THREE.PlaneGeometry(0.24, 0.34, 8, 1); pg.rotateX(-PI / 2);
    const a = pg.attributes.position;
    for (let i = 0; i < a.count; i++) { const u = a.getX(i) / 0.24 + 0.5; a.setY(i, 0.045 * Math.sin(u * PI * 0.9) * (s > 0 ? 1 - u : u) * 1.6); a.setX(i, a.getX(i) + s * 0.122); }
    pg.computeVertexNormals(); pg.translate(0.2, 0.875, 1.9); p.push(tagged(pg, PAPER));
  }
  p.push(gBox(-0.07, 0.47, 0.84, 0.87, 1.7, 2.1, LEATHER));
  return gMerge(p);
}

function buildChandelier(candleLocal) {
  const p = [];
  for (const [r, y, n] of [[1.35, 0, 12], [0.72, 0.62, 6]]) {
    const t = new THREE.TorusGeometry(r, 0.04, 6, 48); t.rotateX(PI / 2); t.translate(0, y, 0); p.push(tagged(t, BRASS));
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      p.push(gCyl(0.05, 0.07, 0.04, 8, x, y + 0.02, z, BRASS));
      candleLocal.push({ p: V3(x, y + 0.06, z), h: 0.24 });
      p.push(gTube([V3(x, y, z), V3(x * 0.55, y + 0.1, z * 0.55), V3(0, y + 0.45, 0)], 0.018, 10, 5, BRASS));
    }
  }
  p.push(gCyl(0.1, 0.06, 1.1, 8, 0, 0.35, 0, BRASS), gSphere(0.16, 0, 0.3, 0, BRASS));
  p.push(gCyl(0.02, 0.02, 4.9, 5, 0, 1.45, 0, BRASS, true));
  return gMerge(p);
}

function buildStand(candleLocal) {
  const p = [];
  p.push(gLathe([[0, 0], [0.24, 0], [0.22, 0.05], [0.06, 0.12], [0.035, 0.5], [0.07, 0.56], [0.03, 0.64], [0.025, 1.22], [0.05, 1.28]], 12, 0, 0, 0, BRASS));
  const list = [[0, 0, 1.46]];
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU, x = Math.cos(a) * 0.24, z = Math.sin(a) * 0.24;
    p.push(gTube([V3(0, 1.08, 0), V3(x * 0.7, 1.06, z * 0.7), V3(x, 1.2, z), V3(x, 1.28, z)], 0.013, 10, 5, BRASS));
    list.push([x, z, 1.28]);
  }
  for (const [x, z, y] of list) { p.push(gCyl(0.035, 0.05, 0.03, 8, x, y, z, BRASS)); candleLocal.push({ p: V3(x, y + 0.03, z), h: 0.17 }); }
  return gMerge(p);
}

/* =====================================================================
   Shelf books
   ===================================================================== */
function shelfBookGeometry() {
  const pos = [], face = [], curve = [], idx = [];
  const zs = [-0.5, -0.33, 0, 0.33, 0.5];
  const add = (x, y, z, fc, cv) => { pos.push(x, y, z); face.push(fc); curve.push(cv); return face.length - 1; };
  const fr = [];
  for (const z of zs) fr.push([add(0, 0, z, 0, 4 * z * z), add(0, 1, z, 0, 4 * z * z)]);
  for (let i = 0; i < 4; i++) { const [a, b] = fr[i], [c, d] = fr[i + 1]; idx.push(a, b, d, a, d, c); }
  /* top */
  const tf = zs.map((z) => add(0, 1, z, 1, 4 * z * z));
  const bl = add(-1, 1, -0.5, 1, 0), br = add(-1, 1, 0.5, 1, 0);
  idx.push(bl, tf[1], tf[0], bl, tf[2], tf[1], bl, br, tf[2], br, tf[3], tf[2], br, tf[4], tf[3]);
  /* sides */
  for (const s of [-1, 1]) {
    const z = 0.5 * s;
    const a = add(-1, 0, z, 2 + (s > 0 ? 0 : 1), 0), b = add(0, 0, z, 2 + (s > 0 ? 0 : 1), 1), c = add(0, 1, z, 2 + (s > 0 ? 0 : 1), 1), d = add(-1, 1, z, 2 + (s > 0 ? 0 : 1), 0);
    if (s > 0) idx.push(a, b, c, a, c, d); else idx.push(b, a, d, b, d, c);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.setAttribute('aCurve', new THREE.Float32BufferAttribute(curve, 1));
  g.setIndex(idx);
  return g;
}

const GLSL_PALETTE = /* glsl */`
vec3 leatherColor(float i){
  int k = int(i+0.5);
  if (k==0) return vec3(0.165,0.022,0.014);
  if (k==1) return vec3(0.022,0.072,0.033);
  if (k==2) return vec3(0.082,0.040,0.018);
  if (k==3) return vec3(0.235,0.112,0.030);
  if (k==4) return vec3(0.045,0.024,0.014);
  if (k==5) return vec3(0.016,0.028,0.058);
  if (k==6) return vec3(0.115,0.016,0.030);
  if (k==7) return vec3(0.270,0.160,0.050);
  if (k==8) return vec3(0.070,0.072,0.018);
  return vec3(0.020,0.016,0.014);
}
const vec3 GOLD = vec3(1.0,0.66,0.22);
`;

const SHELF_VERT = /* glsl */`
attribute float aFace; attribute float aCurve;
attribute vec3 aPos; attribute vec3 aSize; attribute vec2 aOri; attribute vec4 aData;
uniform float uTime;
varying vec3 vP; varying vec3 vN; varying vec3 vL; flat varying vec4 vD; flat varying int vFace; flat varying vec3 vS;
void main(){
  if (uTime >= aData.z) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  float bulge = aSize.z*0.24;
  vec3 p = position*aSize.xyz;
  p = vec3(position.x*aSize.x - aCurve*bulge, position.y*aSize.y, position.z*aSize.z);
  vec3 n;
  if (aFace < 0.5) n = normalize(vec3(1.0, 0.0, 8.0*bulge*position.z/aSize.z));
  else if (aFace < 1.5) n = vec3(0.0,1.0,0.0);
  else n = vec3(0.0,0.0, aFace < 2.5 ? 1.0 : -1.0);
  float cl = cos(aOri.y), sl = sin(aOri.y);
  p = vec3(p.x, p.y*cl - p.z*sl, p.y*sl + p.z*cl);
  n = vec3(n.x, n.y*cl - n.z*sl, n.y*sl + n.z*cl);
  float c = cos(aOri.x), s = sin(aOri.x);
  p = vec3(p.x*c + p.z*s, p.y, -p.x*s + p.z*c);
  n = vec3(n.x*c + n.z*s, n.y, -n.x*s + n.z*c);
  vec4 wp = modelMatrix*vec4(p + aPos, 1.0);
  vP = wp.xyz; vN = n; vL = position; vD = aData; vFace = int(aFace+0.5); vS = aSize;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const SHELF_FRAG = /* glsl */`
layout(location=0) out highp vec4 outColor;
uniform sampler2D uSpine;
varying vec3 vP; varying vec3 vN; varying vec3 vL; flat varying vec4 vD; flat varying int vFace; flat varying vec3 vS;
${GLSL_NOISE}
${GLSL_MOON}
${GLSL_LIGHT}
${GLSL_PALETTE}
void main(){
  vec3 V = normalize(cameraPosition - vP);
  vec3 N = normalize(vN);
  float seed = vD.w;
  vec3 base = leatherColor(vD.x)*(0.72 + 0.62*fract(seed*7.31));
  vec3 alb = base; float rough = 0.44 + 0.2*fract(seed*3.7), metal = 0.0, ao = 1.0;
  vec2 nq = vec2(vL.z*vS.z, vL.y*vS.y)*5.0 + seed*13.0;
  float grain = texture(uNoise, nq*0.9).g;
  float blot = texture(uNoise, nq*0.17).r;
  alb *= (0.74 + 0.52*grain)*(0.72 + 0.56*blot);
  if (vFace == 0) {
    float u = clamp(vL.z + 0.5, 0.02, 0.98), v = vL.y;
    vec2 auv = vec2((vD.y + u)/16.0, v);
    vec2 dx = dFdx(vec2(vL.z/16.0, vL.y)), dy = dFdy(vec2(vL.z/16.0, vL.y));
    vec3 a = textureGrad(uSpine, auv, dx, dy).rgb;
    float up = textureGrad(uSpine, auv + vec2(0.0,0.006), dx, dy).g;
    float dn = textureGrad(uSpine, auv - vec2(0.0,0.006), dx, dy).g;
    N = normalize(N + vec3(0.0, (dn - up)*1.3, 0.0));
    float label = a.b;
    float lk = fract(seed*11.7);
    alb = mix(alb, lk < 0.5 ? vec3(0.19,0.025,0.015) : (lk < 0.75 ? vec3(0.012,0.012,0.014) : vec3(0.025,0.07,0.035)), label*0.85);
    float wearEdge = smoothstep(0.34, 0.5, abs(vL.z)) + smoothstep(0.05, 0.0, v) + smoothstep(0.95, 1.0, v);
    float wear = clamp(wearEdge*(texture(uNoise, nq*0.6).a*1.9 - 0.75), 0.0, 1.0);
    alb = mix(alb, vec3(0.30,0.19,0.095), wear*0.75);
    float gildAmt = 0.35 + 0.65*fract(seed*5.13);
    float gilt = a.r*gildAmt*(1.0 - wear)*(0.65 + 0.7*blot);
    gilt = clamp(gilt, 0.0, 1.0);
    alb = mix(alb, GOLD*0.82, gilt); metal = gilt; rough = mix(rough, 0.27, gilt);
    ao *= 0.62 + 0.38*smoothstep(0.5, 0.28, abs(vL.z));
  } else if (vFace == 1) {
    float edge = smoothstep(0.36, 0.42, abs(vL.z));
    float str = 0.8 + 0.2*sin(vL.z*vS.z*2400.0)*clamp(1.0 - fwidth(vL.z*vS.z)*900.0, 0.0, 1.0);
    alb = mix(vec3(0.34,0.25,0.13)*str*(0.6+0.7*blot), base, edge);
    rough = 0.8;
  } else {
    ao *= 0.8;
  }
  /* occlusion by the shelf above and by neighbours */
  float hy = vL.y*vS.y;
  ao *= 0.30 + 0.70*smoothstep(0.0, 0.17, 0.54 - hy);
  ao *= 0.74 + 0.26*smoothstep(0.0, 0.06, hy);
  ao *= 1.0 + 0.5*vL.x;
  vec3 col = shadeInterior(vP, N, V, alb, rough, metal, clamp(ao,0.0,1.0));
  outColor = vec4(interiorFog(col, vP), 1.0);
}`;

/* =====================================================================
   Assembly
   ===================================================================== */
const interior = new THREE.Group();
const candles = [];           // {p, h, I}
const lamps = [];
const bookChunks = [];        // arrays of book records
const releasable = [];        // nave books that may take flight

function pickColor(r) {
  const w = [0.2, 0.15, 0.17, 0.12, 0.13, 0.05, 0.08, 0.04, 0.03, 0.03];
  let x = r, i = 0; while (i < 9 && x > w[i]) { x -= w[i]; i++; }
  return i;
}
/* fill one run of shelving. frame: origin (x,y,z) and yaw; local z is along the shelf. */
function fillShelves(chunk, origin, yaw, zScale, rows, comps, seed, nave) {
  const rnd = rand(seed);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const place = (lx, y, lz) => V3(origin.x + lx * c + lz * s, y, origin.z - lx * s + lz * c);
  for (const ri of rows) {
    const [yb, hmax] = ROWS[ri];
    let setColor = pickColor(rnd()), setLeft = 0, setH = 0.4, setPat = 0;
    for (const [a0, a1] of comps) {
      let z = a0 * zScale + 0.005;
      const end = a1 * zScale - 0.005;
      while (z < end - 0.04) {
        const roll = rnd();
        if (roll < 0.012) { z += 0.07 + rnd() * 0.2; continue; }
        if (roll < 0.02 && end - z > 0.42) {         /* a few lying flat */
          let y = yb; const n = 2 + Math.floor(rnd() * 3); let longest = 0;
          for (let i = 0; i < n; i++) {
            const t = 0.04 + rnd() * 0.04, h = 0.28 + rnd() * 0.1;
            if (y + t > yb + hmax - 0.02) break;
            const p = place(-0.012 - rnd() * 0.04, y + t / 2, z + (rnd() * 0.03));
            chunk.push({ x: p.x, y: p.y, z: p.z, d: h * 0.68, h: h, t: t, yaw, lean: PI / 2, col: pickColor(rnd()), pat: Math.floor(rnd() * 16), seed: rnd(), rel: 1e4 });
            y += t; longest = Math.max(longest, h);
          }
          z += longest + 0.05; continue;
        }
        if (setLeft <= 0 && rnd() < 0.09) { setLeft = 3 + Math.floor(rnd() * 8); setColor = pickColor(rnd()); setH = 0.34 + rnd() * (hmax - 0.35); setPat = Math.floor(rnd() * 16); }
        const inSet = setLeft > 0;
        const t = inSet ? 0.062 : 0.042 + Math.pow(rnd(), 1.6) * 0.075;
        let h = inSet ? setH : 0.30 + rnd() * (hmax - 0.31);
        h = Math.min(h, hmax - 0.012);
        if (z + t > end) break;
        /* a tilted book rests its head against its left-hand neighbour */
        let lean = 0;
        if (!inSet && rnd() < 0.018 && z + t + h * 0.4 < end) lean = 0.12 + rnd() * 0.2;
        const reach = lean ? Math.sin(lean) * h : 0;
        const zc = z + t / 2 + reach;
        const depth = h * 0.7;
        const p = place(-0.006 - (inSet ? 0.004 : rnd() * 0.035), yb + (lean ? Math.sin(lean) * t * 0.5 : 0), zc);
        const rec = { x: p.x, y: p.y, z: p.z, d: depth, h, t: t - 0.0025, yaw, lean: -lean, col: inSet ? setColor : pickColor(rnd()), pat: inSet ? setPat : Math.floor(rnd() * 16), seed: rnd(), rel: 1e4, row: ri };
        chunk.push(rec);
        if (nave && !lean) releasable.push(rec);
        setLeft--;
        z += t + reach;
      }
    }
  }
}
const COMPS = [[-3.78, -2.045], [-1.955, -0.045], [0.045, 1.955], [2.045, 3.78]];
const ALLROWS = ROWS.map((_, i) => i);
const UPPERROWS = ALLROWS.slice(9);

function bookChunkMesh(chunk, material, baseGeo) {
  const n = chunk.length;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', baseGeo.attributes.position);
  g.setAttribute('aFace', baseGeo.attributes.aFace);
  g.setAttribute('aCurve', baseGeo.attributes.aCurve);
  g.setIndex(baseGeo.index);
  const aPos = new Float32Array(n * 3), aSize = new Float32Array(n * 3), aOri = new Float32Array(n * 2), aData = new Float32Array(n * 4);
  const box = new THREE.Box3();
  const v = V3();
  chunk.forEach((b, i) => {
    aPos.set([b.x, b.y, b.z], i * 3); aSize.set([b.d, b.h, b.t], i * 3); aOri.set([b.yaw, b.lean], i * 2);
    aData.set([b.col, b.pat, b.rel, b.seed], i * 4);
    box.expandByPoint(v.set(b.x, b.y, b.z));
  });
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 3));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 3));
  g.setAttribute('aOri', new THREE.InstancedBufferAttribute(aOri, 2));
  g.setAttribute('aData', new THREE.InstancedBufferAttribute(aData, 4));
  g.instanceCount = n;
  box.expandByScalar(0.8);
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return new THREE.Mesh(g, material);
}

function addInstances(geo, material, list) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((mm, i) => m.setMatrixAt(i, mm));
  m.computeBoundingSphere();
  interior.add(m);
  return m;
}

const NAVE_BAYS = [52, 44, 36, 28, 20, 12, 4, -4, -12, -20, -28, -36, -44, -52, -60, -68, -76, -84, -92];
const FAR_BAYS = [-152, -160, -168, -176, -184, -192, -200, -208];
const OPEN_BAYS = new Set([-4, -52]);

function buildLibrary() {
  archMat = mat({ vertexShader: ARCH_VERT, fragmentShader: ARCH_FRAG });
  archMatDS = mat({ vertexShader: ARCH_VERT, fragmentShader: ARCH_FRAG, side: THREE.DoubleSide });
  const bayGeo = buildBayModule(false), openGeo = buildBayModule(true);
  const bays = [], opens = [], clere = [], vaults = [], ladders = [], balusters = [], pillars = [], sconces = [];
  const allBays = NAVE_BAYS.concat(FAR_BAYS);

  const addCandle = (x, y, z, h, I) => candles.push({ p: V3(x, y, z), h: h || 0.16, I: I === undefined ? 1 : I });
  const sconceCandle = [];

  /* nave walls */
  allBays.forEach((zb, bi) => {
    for (const side of [-1, 1]) {
      const x = side * NAVE_HW, ry = side < 0 ? 0 : PI;
      const open = OPEN_BAYS.has(zb);
      (open ? opens : bays).push(M4(x, 0, zb, ry));
      clere.push(M4(x, 0, zb, ry));
      /* balusters */
      for (const Y of BALC_Y) for (let z = -3.85; z < 3.95; z += 0.22) {
        if (Math.abs(z) < 0.14 || Math.abs(z + 4) < 0.2) continue;
        balusters.push(M4(x - side * 1.11, Y + 0.08, zb + z, 0));
      }
      /* books */
      const chunk = [];
      const nave = zb <= 36 && zb >= -92;
      fillShelves(chunk, V3(x, 0, zb), ry, 1, open ? UPPERROWS : ALLROWS, COMPS, 1000 + bi * 31 + (side > 0 ? 7 : 0), nave);
      if (open) fillShelves(chunk, V3(x, 0, zb), ry, 1, ALLROWS.slice(0, 9), [[-3.78, -2.45], [2.45, 3.78]], 2000 + bi * 31 + (side > 0 ? 7 : 0), nave);
      bookChunks.push(chunk);
      /* ladders */
      if ((bi + (side > 0 ? 1 : 0)) % 3 === 0 && !open && !(side > 0 && zb === 12)) ladders.push(M4(x, 0, zb + (side > 0 ? -2.6 : 1.1) * (bi % 2 ? 1 : -1), ry));
      /* sconces on the main pilasters: both lower levels */
      const zp = zb + (side > 0 ? 4 : -4);
      for (const [y, I] of [[2.75, 1.0], [7.6, 0.8]]) { sconces.push(M4(x, y, zp, ry)); addCandle(x - side * 0.32, y + 0.06, zp, 0.18, I); }
      if (bi % 2 === 0) { sconces.push(M4(x, 12.6, zp, ry)); addCandle(x - side * 0.32, 12.66, zp, 0.18, 0.7); }
      /* candles on the balcony rails */
      for (const Y of BALC_Y) for (const z of [-2.0, 2.0]) {
        if ((bi + (Y > 6 ? 1 : 0) + (z > 0 ? 1 : 0)) % 2) continue;
        if (side > 0 && zb === 12 && Y < 6) continue;
        addCandle(x - side * 1.11, Y + 1.2, zb + z, 0.16, 0.75);
      }
    }
    vaults.push(M4(0, 0, zb, 0));
  });
  /* half bay closing the nave at the rotunda */
  for (const side of [-1, 1]) {
    bays.push(M4(side * NAVE_HW, 0, -98, side < 0 ? 0 : PI, 1, 1, 0.5));
    clere.push(M4(side * NAVE_HW, 0, -98, side < 0 ? 0 : PI, 1, 1, 0.5));
    const chunk = [];
    fillShelves(chunk, V3(side * NAVE_HW, 0, -98), side < 0 ? 0 : PI, 0.5, ALLROWS, COMPS, 3300 + side, false);
    bookChunks.push(chunk);
  }
  vaults.push(M4(0, 0, -98, 0, 1, 1, 0.5));

  /* the hero's own candle: a sconce just beside the oxblood book */
  sconces.push(M4(9, 3.28, 14.0, PI)); addCandle(8.68, 3.34, 14.0, 0.2, 1.25);

  /* pillars */
  const pillarZ = [];
  for (let z = 48; z >= -96; z -= 8) pillarZ.push(z);
  for (let z = -156; z >= -212; z -= 8) pillarZ.push(z);
  for (const z of pillarZ) for (const sx of [-1, 1]) {
    pillars.push(M4(sx * PILLAR_X, 0, z, 0));
    sconces.push(M4(sx * (PILLAR_X + 0.52), 3.4, z, sx > 0 ? PI : 0));
    addCandle(sx * (PILLAR_X + 0.52 - sx * sx * 0.0) - sx * 0.32, 3.46, z, 0.18, 0.9);
    sconces.push(M4(sx * PILLAR_X, 3.4, z + 0.52, -PI / 2));
    addCandle(sx * PILLAR_X, 3.46, z + 0.84, 0.18, 0.9);
  }

  /* reading tables, lamps, candelabra */
  const tableCandle = [], lampLocal = [];
  const tableGeo = buildTable(tableCandle, lampLocal);
  const tables = [];
  const TABLE_BAYS = [[28, -1], [28, 1], [20, -1], [12, -1], [4, -1], [4, 1], [-12, -1], [-12, 1], [-28, -1], [-28, 1], [-44, -1], [-44, 1], [-60, -1], [-60, 1], [-76, -1], [-76, 1], [-88, -1], [-88, 1], [44, -1], [44, 1], [-164, -1], [-164, 1], [-188, -1], [-188, 1]];
  for (const [z, s] of TABLE_BAYS) {
    tables.push(M4(s * 2.95, 0, z, 0));
    for (const c of tableCandle) addCandle(s * 2.95 + c.p.x, c.p.y + c.h, z + c.p.z, c.h, 0.5);
    for (const l of lampLocal) lamps.push({ p: V3(s * 2.95, l.y, z + l.z), I: 0.85 });
  }

  /* chandeliers */
  const chandLocal = [];
  const chandGeo = buildChandelier(chandLocal);
  const chands = [];
  for (const z of [36, 20, 4, -12, -28, -44, -60, -76, -92, -160, -184]) {
    chands.push(M4(0, 17.6, z, 0));
    for (const c of chandLocal) addCandle(c.p.x, 17.6 + c.p.y + c.h, z + c.p.z, c.h, 0.62);
  }

  /* ---------- end walls ---------- */
  for (const [z, ry] of [[-212.0, 0], [56.0, PI]]) {
    const m = new THREE.Mesh(buildEndWall(), archMatDS);
    m.position.set(0, 0, z); m.rotation.y = ry; interior.add(m);
    const dir = ry === 0 ? 1 : -1;
    const chunk = [];
    for (const x of [-4.2, 4.2]) fillShelves(chunk, V3(x, 0, z + dir * 0.6), ry - PI / 2, 1, ALLROWS.slice(0, 8), COMPS, 8800 + (x > 0 ? 1 : 0) + (ry ? 5 : 0), false);
    bookChunks.push(chunk);
    for (const x of [-3.4, 3.4]) addCandle(x, 5.46, z + dir * 0.72, 0.2, 1.1);
  }

  /* ---------- side corridors ---------- */
  const corr = [];
  const corrGeoParts = [];
  {
    const p = corrGeoParts;
    /* local: runs towards -x from the wall face; walls at z = +-1.95 */
    for (const s of [-1, 1]) {
      p.push(gBox(-28, -0.55, 0, 5.0, s * 2.32 - 0.04, s * 2.32 + 0.04, WOOD));
      for (let k = 0; k < 9; k++) p.push(gBox(-28, -0.62, ROWS[k][0] - 0.04, ROWS[k][0], Math.min(s * 1.95, s * 2.3), Math.max(s * 1.95, s * 2.3), WOOD));
      for (let x = -0.9; x > -28; x -= 2.9) p.push(gBox(x - 0.1, x + 0.1, 0, 5.0, Math.min(s * 1.9, s * 2.3), Math.max(s * 1.9, s * 2.3), WOOD));
    }
    const ceil = new THREE.CylinderGeometry(2.35, 2.35, 27.4, 20, 1, true, 0, PI);
    ceil.rotateZ(PI / 2); ceil.scale(1, 0.55, 1); ceil.translate(-14.3, 4.95, 0); p.push(tagged(ceil, STONE));
    for (let x = -3.8; x > -28; x -= 5.8) {
      const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * PI; pts.push(V3(x, 4.95 + Math.sin(a) * 1.25, Math.cos(a) * 2.25)); }
      p.push(gTube(pts, 0.12, 24, 6, STONE_L));
    }
    p.push(gBox(-28.4, -28, 0, 6.4, -2.4, 2.4, WOOD));
  }
  const corrGeo = gMerge(corrGeoParts);
  const corridorAt = (x, z, ry, seed) => {
    corr.push(M4(x, 0, z, ry));
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const side of [-1, 1]) {
      /* shelf run: face towards the corridor axis */
      const chunk = [];
      const lx = -14.6, lz = side * 1.955;
      const origin = V3(x + lx * c + lz * s, 0, z - lx * s + lz * c);
      const yaw = ry + (side > 0 ? PI / 2 : -PI / 2);
      const comps = []; for (let a = -13.6; a < 13.0; a += 2.9) comps.push([a + 0.12, a + 2.68]);
      fillShelves(chunk, origin, yaw, 1, ALLROWS.slice(0, 9), comps, seed + side * 3, false);
      bookChunks.push(chunk);
    }
    for (let d = 4.5, k = 0; d < 26; d += 7.5, k++) {
      const lx = -d, lz = (k % 2 ? 1 : -1) * 1.7;
      addCandle(x + lx * c + lz * s, 2.9, z - lx * s + lz * c, 0.18, 0.85);
    }
  };
  for (const zb of OPEN_BAYS) { corridorAt(-NAVE_HW, zb, 0, 4100 + zb); corridorAt(NAVE_HW, zb, PI, 4500 + zb); }

  /* ---------- rotunda ---------- */
  const rotSkip = new Set([19, 0, 1, 9, 10, 11]);
  const rotClere = buildClerestory(15.55, 26.2, 1.9, 17.2, 22.0, 25.2);
  const rotCl = [];
  const standLocal = [];
  const standGeo = buildStand(standLocal);
  const stands = [];
  const addStand = (x, z, I) => { stands.push(M4(x, 0, z, 0)); for (const c of standLocal) addCandle(x + c.p.x, c.p.y + c.h, z + c.p.z, c.h, I); };
  for (let k = 0; k < 20; k++) {
    const th = k * TAU / 20;
    if (rotSkip.has(k)) continue;
    const x = ROT.x + ROT.r * Math.sin(th), z = ROT.z + ROT.r * Math.cos(th);
    const ry = Math.atan2(Math.cos(th), -Math.sin(th));
    const open = k === 5 || k === 15;
    (open ? opens : bays).push(M4(x, 0, z, ry, 1, 1, 0.952));
    rotCl.push(M4(x, 0, z, ry, 1, 1, 0.952));
    const chunk = [];
    fillShelves(chunk, V3(x, 0, z), ry, 0.952, open ? UPPERROWS : ALLROWS, COMPS, 6000 + k * 17, false);
    if (open) { fillShelves(chunk, V3(x, 0, z), ry, 0.952, ALLROWS.slice(0, 9), [[-3.78, -2.45], [2.45, 3.78]], 6500 + k, false); corridorAt(x, z, ry, 6800 + k); }
    bookChunks.push(chunk);
    for (const Y of BALC_Y) {
      const c = Math.cos(ry), s = Math.sin(ry);
      for (let lz = -3.6; lz < 3.7; lz += 0.22) balusters.push(M4(x + 1.11 * c + lz * s, Y + 0.08, z - 1.11 * s + lz * c, ry));
      for (const lz of [-2, 2]) addCandle(x + 1.11 * c + lz * s, Y + 1.2, z - 1.11 * s + lz * c, 0.16, 0.8);
    }
    sconces.push(M4(x + 0.06 * Math.cos(ry), 2.75, z - 0.06 * Math.sin(ry), ry));
  }
  /* drum above the openings */
  for (const k of rotSkip) {
    const th = k * TAU / 20;
    const x = ROT.x + ROT.r * Math.sin(th), z = ROT.z + ROT.r * Math.cos(th);
    const ry = Math.atan2(Math.cos(th), -Math.sin(th));
    const g = gMerge([gBox(-0.3, -0.18, 24.2, 26.2, -4.0, 4.0, STONE), gBox(-0.18, 0.1, 24.2, 24.5, -4.0, 4.0, STONE_L)]);
    interior.add(new THREE.Mesh(g.applyMatrix4(M4(x, 0, z, ry, 1, 1, 0.952)), archMatDS));
  }
  /* arch spandrels where the nave vaults meet the drum, and the corner piers */
  for (const zz of [-100, -148]) {
    const shape = new THREE.Shape();
    shape.moveTo(-10.9, 15.2); shape.lineTo(-9.2, 15.2); shape.lineTo(-9.2, 17);
    for (let i = 0; i <= 48; i++) { const x = -9.2 + 18.4 * i / 48; shape.lineTo(x, VAULT_SPRING + VAULT_RISE * vprof(x / 9.2)); }
    shape.lineTo(9.2, 17); shape.lineTo(9.2, 15.2); shape.lineTo(10.9, 15.2); shape.lineTo(10.9, 26.2); shape.lineTo(-10.9, 26.2);
    const g = new THREE.ShapeGeometry(shape); g.translate(0, 0, zz);
    interior.add(new THREE.Mesh(tagged(g, STONE), archMatDS));
    const pts = []; for (let i = 0; i <= 48; i++) { const x = -9.2 + 18.4 * i / 48; pts.push(V3(x, VAULT_SPRING + VAULT_RISE * vprof(x / 9.2), zz)); }
    interior.add(new THREE.Mesh(gTube(pts, 0.42, 96, 8, STONE_L), archMat));
    const zc = zz === -100 ? -101.4 : -146.6;
    for (const s of [-1, 1]) interior.add(new THREE.Mesh(gMerge([gBox(s * 10.4 - 0.85, s * 10.4 + 0.85, 0, 26.2, zc - 1.6, zc + 1.6, STONE), gBox(s * 10.4 - 1.0, s * 10.4 + 1.0, 0, 0.5, zc - 1.75, zc + 1.75, STONE_L), gCyl(0.28, 0.28, 17, 10, s * 9.5, 0, zc + (zz === -100 ? -1.5 : 1.5), STONE_L, true)]), archMat));
  }
  /* ring ceiling around the dome, with cornice */
  {
    const ring = new THREE.RingGeometry(17.9, 24.9, 80, 3); ring.rotateX(PI / 2); ring.translate(0, 26.2, ROT.z);
    interior.add(new THREE.Mesh(tagged(ring, STONE), archMatDS));
    const parts = [];
    for (const [r, y, th] of [[18.0, 26.0, 0.34], [18.7, 26.05, 0.14], [23.6, 25.9, 0.3], [23.9, 15.7, 0.18]]) { const t = new THREE.TorusGeometry(r, th, 8, 120); t.rotateX(PI / 2); t.translate(0, y, ROT.z); parts.push(tagged(t, STONE_L)); }
    const g = new THREE.TorusGeometry(18.0, 0.07, 6, 160); g.rotateX(PI / 2); g.translate(0, 25.68, ROT.z); parts.push(tagged(g, BRASS));
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; parts.push(gTubeStraight(V3(Math.cos(a) * 18.1, 26.05, ROT.z + Math.sin(a) * 18.1), V3(Math.cos(a) * 24, 25.7, ROT.z + Math.sin(a) * 24), 0.18, STONE_L)); }
    interior.add(new THREE.Mesh(gMerge(parts), archMat));
  }
  /* great pillars of the rotunda */
  const rotPillar = buildPillar(26.1);
  const rotPillars = [];
  for (let k = 0; k < 20; k++) {
    const th = (k + 0.5) * TAU / 20;
    const deg = ((th * 180 / PI) % 360);
    if (deg < 30 || deg > 330 || (deg > 150 && deg < 210)) continue;
    rotPillars.push(M4(ROT.x + 21.2 * Math.sin(th), 0, ROT.z + 21.2 * Math.cos(th), th));
  }
  /* candle stands */
  for (let k = 0; k < 14; k++) {
    const th = (k + 0.5) * TAU / 14;
    if (Math.abs(Math.sin(th)) < 0.3) continue;
    addStand(ROT.x + 17.0 * Math.sin(th), ROT.z + 17.0 * Math.cos(th), 0.62);
  }
  const chamberStick = (cx, cz, I) => {
    const handle = new THREE.TorusGeometry(0.032, 0.008, 6, 20); handle.rotateX(PI / 2); handle.translate(cx - 0.1, 0.022, cz); tagged(handle, BRASS);
    interior.add(new THREE.Mesh(gMerge([
      gLathe([[0, 0.004], [0.07, 0.004], [0.084, 0.02], [0.074, 0.022], [0.062, 0.012], [0.03, 0.012], [0.034, 0.04], [0.027, 0.042], [0, 0.042]], 32, cx, 0, cz, BRASS),
      handle,
      gCyl(0.024, 0.023, 0.12, 24, cx, 0.035, cz, WAX),
      gSphere(0.0235, cx, 0.152, cz, WAX, 20, 8),
      gCyl(0.0018, 0.0015, 0.016, 5, cx, 0.172, cz, IRON),
    ]), archMat));
    addCandle(cx, 0.182, cz, 0.062, I);
  };
  /* the pool of candlelight where the page lands, and one left on the floor where the first book falls */
  chamberStick(LAND.x - 0.43, LAND.z - 0.17, 0.6);
  chamberStick(7.62, 12.05, 1.5);
  addStand(-6.5, -131.0, 0.55); addStand(7.8, -127.0, 0.55); addStand(-7.4, -113.5, 0.55);

  /* ---------- instancing ---------- */
  const clereGeo = buildClerestory(15.55, 25.2, 1.75, 16.0, 20.0, 23.2);
  addInstances(bayGeo, archMat, bays);
  addInstances(openGeo, archMat, opens);
  addInstances(clereGeo, archMatDS, clere);
  addInstances(rotClere, archMatDS, rotCl);
  addInstances(buildVault(), archMatDS, vaults);
  addInstances(buildLadder(), archMat, ladders);
  addInstances(balusterGeo(), archMat, balusters);
  addInstances(buildPillar(22.2), archMat, pillars);
  addInstances(rotPillar, archMat, rotPillars);
  addInstances(tableGeo, archMatDS, tables);
  addInstances(chandGeo, archMat, chands);
  addInstances(corrGeo, archMatDS, corr);
  addInstances(standGeo, archMat, stands);
  const sconceGeo = gMerge([
    gBox(0.0, 0.025, -0.23, -0.07, -0.04, 0.04, IRON),
    gCyl(0.018, 0.034, 0.05, 8, 0.02, -0.17, 0, BRASS),
    gTube([V3(0.03, -0.16, 0), V3(0.17, -0.2, 0), V3(0.3, -0.1, 0), V3(0.32, 0.0, 0)], 0.016, 12, 6, BRASS),
    gCyl(0.03, 0.075, 0.035, 10, 0.32, -0.01, 0, BRASS),
  ]);
  addInstances(sconceGeo, archMat, sconces);

  /* soft contact shadows under the tables */
  {
    const g = new THREE.PlaneGeometry(2.6, 6.0); g.rotateX(-PI / 2); g.translate(0, 0.012, 0);
    const m = mat({
      transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0); }`,
      fragmentShader: `layout(location=0) out highp vec4 outColor; varying vec2 vUv; void main(){ vec2 d = abs(vUv-0.5)*vec2(2.6,6.0); float a = (1.0-smoothstep(0.4,1.25,d.x))*(1.0-smoothstep(1.9,2.9,d.y)); outColor = vec4(0.0,0.0,0.0,a*0.72); }`,
    });
    addInstances(g, m, tables);
  }
}

/* ---------- floor ---------- */
function buildFloor() {
  const g = new THREE.PlaneGeometry(120, 320, 1, 1); g.rotateX(-PI / 2); g.translate(0, 0, -80);
  const m = mat({
    vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
    layout(location=0) out highp vec4 outColor;
    varying vec3 vP;
    ${GLSL_NOISE}
    ${GLSL_MOON}
    ${GLSL_LIGHT}
    void main(){
      vec3 P = vP; vec3 V = normalize(cameraPosition - P);
      vec2 q = P.xz;
      vec2 rel = q - vec2(0.0,-124.0); float rr = length(rel);
      vec2 cell, fr; float size;
      if (rr < 23.5) {
        float ring = floor(rr/1.6);
        float n = max(1.0, floor((ring+0.5)*1.6*6.2831853/1.7));
        float a = atan(rel.y, rel.x)/6.2831853*n + ring*0.37;
        cell = vec2(floor(a), ring + 100.0);
        fr = vec2(fract(a)*rr*6.2831853/n, fract(rr/1.6)*1.6);
        size = min(min(fr.x, rr*6.2831853/n - fr.x), min(fr.y, 1.6-fr.y));
      } else {
        vec2 u = q/1.3 + vec2(0.5, 0.0);
        u.y += mod(floor(u.x),2.0)*0.5;
        cell = floor(u); fr = fract(u)*1.3;
        size = min(min(fr.x,1.3-fr.x), min(fr.y,1.3-fr.y));
      }
      float fw = max(fwidth(P.x), fwidth(P.z));
      float grout = 1.0 - smoothstep(0.006, 0.018 + fw, size);
      float h = hash12(cell);
      float n1 = texture(uNoise, q*0.11 + h).r, n2 = texture(uNoise, q*0.9).g, vein = texture(uNoise, q*0.21 + h*3.0).a;
      vec3 alb = mix(vec3(0.115,0.092,0.072), vec3(0.060,0.050,0.046), step(0.5, mod(cell.x+cell.y,2.0)));
      float calm = 1.0 - smoothstep(1.5, 5.0, distance(P.xz, vec2(2.2,-117.8)));
      alb *= 0.7 + 0.45*h + 0.6*(n1-0.5)*(1.0 - 0.7*calm);
      vein *= 1.0 - 0.8*calm;
      alb += vec3(0.09,0.07,0.05)*smoothstep(0.80, 0.97, vein)*0.6;
      alb *= 0.85 + 0.3*n2;
      float fine = texture(uNoise, q*4.7 + h).g, pit = texture(uNoise, q*2.3).a;
      alb *= (0.84 + 0.32*fine)*(1.0 - 0.35*smoothstep(0.72, 0.92, pit));
      alb *= 1.0 - 0.6*grout;
      float rough = 0.16 + 0.22*n1 + 0.4*grout + 0.12*n2 + 0.35*calm;
      /* rotunda inlay */
      if (rr < 23.5) {
        float brass = smoothstep(0.07+fw, 0.04, abs(rr - 4.8)) + smoothstep(0.1+fw, 0.06, abs(rr - 11.2));
        alb = mix(alb, vec3(0.45,0.30,0.12), clamp(brass,0.0,1.0)*0.8);
        rough = mix(rough, 0.25, clamp(brass,0.0,1.0));
      }
      float metal = 0.0;
      /* runner carpet down the nave */
      if (rr > 23.0 && abs(P.x) < 1.35 && P.z > -99.0) {
        float bord = smoothstep(0.05+fw, 0.02, abs(abs(P.x)-1.12)) + smoothstep(0.03+fw, 0.012, abs(abs(P.x)-0.98));
        float diam = smoothstep(0.34, 0.27, abs(fract(P.z/1.5)-0.5)*1.5 + abs(P.x));
        float weave = texture(uNoise, q*5.0).g;
        alb = vec3(0.085,0.012,0.010)*(0.7+0.6*weave)*(1.0+0.5*diam);
        alb = mix(alb, vec3(0.30,0.18,0.055)*(0.7+0.6*weave), clamp(bord,0.0,1.0));
        rough = 0.9;
      }
      vec3 N = normalize(vec3((texture(uNoise,q*0.37).g-0.5)*0.05, 1.0, (texture(uNoise,q*0.37+0.5).g-0.5)*0.05));
      float ao = 0.8 + 0.2*smoothstep(0.0, 1.6, 9.0 - abs(P.x));
      if (rr < 24.0) ao = 1.0;
      float near = 1.0 - smoothstep(2.0, 7.0, distance(P, uCam));
      N = normalize(N + vec3(texture(uNoise,q*3.1).g - 0.5, 0.0, texture(uNoise,q*3.1+0.5).g - 0.5)*0.22*near);
      vec3 col = shadeInterior(P, N, V, alb, rough, metal, ao*1.55);
      vec3 toC = vec3(${f(LAND.x - 0.43)}, 0.24, ${f(LAND.z - 0.17)}) - P;
      float dc2 = dot(toC, toC);
      vec3 Lc = toC*inversesqrt(dc2);
      float pool = 0.20/(0.10 + dc2)*exp(-dc2*0.22)*flickerAt(vec3(1.0,2.0,3.0));
      col += vec3(1.0,0.55,0.21)*pool*(alb*max(dot(N,Lc),0.0)*1.5 + 0.008*ggxSpec(N,V,Lc,max(rough,0.55)));
      /* its wider spill, so the leaf is seen coming down into a circle of light */
      float spill = smoothstep(0.7, 2.6, sqrt(dc2))*exp(-dc2*0.07)*flickerAt(vec3(1.0,2.0,3.0));
      col += vec3(1.0,0.55,0.21)*alb*spill*0.20;
      outColor = vec4(interiorFog(col, P), 1.0);
    }`,
  });
  const mesh = new THREE.Mesh(g, m);
  interior.add(mesh);
}

/* =====================================================================
   Light field: every candle and lamp splatted into a volume
   ===================================================================== */
const LF = { min: V3(-32, -0.5, -216), size: V3(64, 28, 280), nx: 92, ny: 40, nz: 400 };
function bakeLightField() {
  const { nx, ny, nz, min, size } = LF;
  const vx = size.x / nx, vy = size.y / ny, vz = size.z / nz;
  const col = new Float32Array(nx * ny * nz * 3), dir = new Float32Array(nx * ny * nz * 3), wsum = new Float32Array(nx * ny * nz);
  const splat = (p, I, r, g, b, R) => {
    const x0 = Math.max(0, Math.floor((p.x - R - min.x) / vx)), x1 = Math.min(nx - 1, Math.ceil((p.x + R - min.x) / vx));
    const y0 = Math.max(0, Math.floor((p.y - R - min.y) / vy)), y1 = Math.min(ny - 1, Math.ceil((p.y + R - min.y) / vy));
    const z0 = Math.max(0, Math.floor((p.z - R - min.z) / vz)), z1 = Math.min(nz - 1, Math.ceil((p.z + R - min.z) / vz));
    for (let k = z0; k <= z1; k++) {
      const dz = p.z - (min.z + (k + 0.5) * vz);
      for (let j = y0; j <= y1; j++) {
        const dy = p.y - (min.y + (j + 0.5) * vy);
        for (let i = x0; i <= x1; i++) {
          const dx = p.x - (min.x + (i + 0.5) * vx);
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= R * R) continue;
          const win = 1 - d2 / (R * R);
          const w = I * win * win / (d2 + 0.75);
          const n = (k * ny + j) * nx + i, il = 1 / Math.sqrt(d2 + 1e-4);
          col[n * 3] += w * r; col[n * 3 + 1] += w * g; col[n * 3 + 2] += w * b;
          dir[n * 3] += w * dx * il; dir[n * 3 + 1] += w * dy * il; dir[n * 3 + 2] += w * dz * il;
          wsum[n] += w;
        }
      }
    }
  };
  for (const c of candles) splat(c.p, c.I * 1.0, 1.0, 0.53, 0.20, 7.2);
  for (const z of [36, 20, 4, -12, -28, -44, -60, -76, -92, -160, -184]) splat(V3(0, 19.4, z), 3.4, 1.0, 0.55, 0.22, 10.5);
  for (const l of lamps) { splat(V3(l.p.x, l.p.y - 0.1, l.p.z), l.I * 0.75, 1.0, 0.66, 0.30, 3.6); splat(V3(l.p.x, l.p.y + 0.45, l.p.z), l.I * 0.28, 0.16, 0.9, 0.42, 2.8); }
  const cData = new Uint16Array(nx * ny * nz * 4), dData = new Uint8Array(nx * ny * nz * 4);
  const toH = THREE.DataUtils.toHalfFloat;
  for (let n = 0; n < nx * ny * nz; n++) {
    /* soft knee so voxels right next to a flame do not blow out */
    const r = col[n * 3], g = col[n * 3 + 1], b = col[n * 3 + 2];
    const k = 1 / (1 + r * 0.42);
    cData[n * 4] = toH(r * k); cData[n * 4 + 1] = toH(g * k); cData[n * 4 + 2] = toH(b * k); cData[n * 4 + 3] = toH(1);
    const dx = dir[n * 3], dy = dir[n * 3 + 1], dz = dir[n * 3 + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
    dData[n * 4] = (dx / l * 0.5 + 0.5) * 255; dData[n * 4 + 1] = (dy / l * 0.5 + 0.5) * 255; dData[n * 4 + 2] = (dz / l * 0.5 + 0.5) * 255;
    dData[n * 4 + 3] = wsum[n] > 0 ? Math.min(1, l / wsum[n]) * 255 : 0;
  }
  const mk = (data, type) => {
    const t = new THREE.Data3DTexture(data, nx, ny, nz);
    t.format = THREE.RGBAFormat; t.type = type; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  };
  G.uLF.value = mk(cData, THREE.HalfFloatType);
  G.uLD.value = mk(dData, THREE.UnsignedByteType);
  G.uLFMin.value.copy(min);
  G.uLFInv.value.set(1 / size.x, 1 / size.y, 1 / size.z);
}

/* the twelve flames nearest the lens get analytic glints; weights fade so nothing pops */
const _near = [];
function updateNearLights(pos) {
  _near.length = 0;
  for (const c of candles) {
    const dx = c.p.x - pos.x, dy = c.p.y - pos.y, dz = c.p.z - pos.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 30) _near.push([d, c]);
  }
  _near.sort((a, b) => a[0] - b[0]);
  const limit = _near.length > 12 ? _near[12][0] : 30;
  for (let i = 0; i < 12; i++) {
    const u = G.uPL.value[i];
    if (i < _near.length) {
      const [d, c] = _near[i];
      const fade = sat((limit - d) / (limit * 0.25 + 1e-4));
      u.set(c.p.x, c.p.y + 0.05, c.p.z, c.I * 0.9 * fade);
    } else u.set(0, -100, 0, 0);
  }
}
