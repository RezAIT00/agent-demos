// ---------------------------------------------------------------------------
// Sails: CPU cloth model (deterministic, closed form in time), so that the
// same surface positions the sheets, clewlines and buntlines.
// ---------------------------------------------------------------------------
const SAIL_NU = 40, SAIL_NV = 34;

class Sail {
  constructor(id, type, def) {
    this.id = id; this.type = type; this.def = def;
    const nu = type === 'tri' ? 28 : SAIL_NU, nv = type === 'tri' ? 30 : SAIL_NV;
    this.nu = nu; this.nv = nv;
    const n = (nu + 1) * (nv + 1);
    this.pos = new Float32Array(n * 3); this.nrm = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2), aux = new Float32Array(n * 4), tint = new Float32Array(n * 3);
    const idx = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, l = k + nu + 1; idx.push(k, k + 1, l, k + 1, l + 1, l); }
    const g = new THREE.BufferGeometry();
    const dyn = a => { a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('position', dyn(new THREE.BufferAttribute(this.pos, 3)));
    g.setAttribute('normal', dyn(new THREE.BufferAttribute(this.nrm, 3)));
    g.setAttribute('uv', dyn(new THREE.BufferAttribute(uv, 2)));
    g.setAttribute('aux', dyn(new THREE.BufferAttribute(aux, 4)));
    g.setAttribute('tint', dyn(new THREE.BufferAttribute(tint, 3)));
    g.setIndex(idx);
    this.geo = g;
    this.mesh = new THREE.Mesh(g, null);
    this.set = 1; this.visible = true;
    this.seed = ihash(id.length * 7919 + id.charCodeAt(0) * 31 + id.charCodeAt(id.length - 1));
    this.width = 10; this.height = 8;
  }
  idx(i, j) { return j * (this.nu + 1) + i; }
  // bilinear sample of the deformed surface; off pushes along the surface normal
  sample(u, v, out, off = 0) {
    const fi = sat(u) * this.nu, fj = sat(v) * this.nv;
    const i = Math.min(Math.floor(fi), this.nu - 1), j = Math.min(Math.floor(fj), this.nv - 1);
    const a = fi - i, b = fj - j;
    const k00 = this.idx(i, j) * 3, k10 = k00 + 3, k01 = this.idx(i, j + 1) * 3, k11 = k01 + 3;
    const P = this.pos, N = this.nrm;
    const f = (arr, c) => (arr[k00 + c] * (1 - a) + arr[k10 + c] * a) * (1 - b) + (arr[k01 + c] * (1 - a) + arr[k11 + c] * a) * b;
    out.set(f(P, 0), f(P, 1), f(P, 2));
    if (off) out.set(out.x + f(N, 0) * off, out.y + f(N, 1) * off, out.z + f(N, 2) * off);
    return out;
  }
  finish(widthAtV, height, kindCode) {
    const { nu, nv, pos, nrm } = this;
    const uv = this.geo.attributes.uv.array, aux = this.geo.attributes.aux.array, tint = this.geo.attributes.tint.array;
    const a = V3(), b = V3(), c = V3();
    for (let j = 0; j <= nv; j++) {
      const w = widthAtV(j / nv);
      for (let i = 0; i <= nu; i++) {
        const k = this.idx(i, j);
        const iu0 = this.idx(Math.max(i - 1, 0), j) * 3, iu1 = this.idx(Math.min(i + 1, nu), j) * 3;
        const jj = this.type === 'tri' ? Math.min(j, nv - 1) : j;
        const iv0 = this.idx(i, Math.max(jj - 1, 0)) * 3, iv1 = this.idx(i, Math.min(jj + 1, nv)) * 3;
        a.set(pos[iu1] - pos[iu0], pos[iu1 + 1] - pos[iu0 + 1], pos[iu1 + 2] - pos[iu0 + 2]);
        b.set(pos[iv1] - pos[iv0], pos[iv1 + 1] - pos[iv0 + 1], pos[iv1 + 2] - pos[iv0 + 2]);
        c.crossVectors(a, b).normalize();
        nrm[k * 3] = c.x; nrm[k * 3 + 1] = c.y; nrm[k * 3 + 2] = c.z;
        uv[k * 2] = (i / nu) * w; uv[k * 2 + 1] = (j / nv) * height;
        aux[k * 4] = kindCode; aux[k * 4 + 1] = this.seed; aux[k * 4 + 2] = w; aux[k * 4 + 3] = height;
        tint[k * 3] = i / nu; tint[k * 3 + 1] = j / nv; tint[k * 3 + 2] = this.def.reefBands ? 1 : 0;
      }
    }
    this.width = widthAtV(0.6); this.height = height;
    for (const n of ['position', 'normal', 'uv', 'aux', 'tint']) this.geo.attributes[n].needsUpdate = true;
  }
}

const _sA = V3(), _sB = V3(), _sC = V3(), _sD = V3(), _sP = V3(), _sQ = V3(), _sN = V3();

// square sail between a yard and either the yard below or its own clews
function shapeSquare(sail, S) {
  const d = sail.def, t = S.t;
  const head = S.yards[d.yard];
  const set = S.sailSet[sail.id];
  const furl = smooth(0.02, 1.0, set);
  sail.visible = set > 0.045;
  const Y = YARD_BY_ID[d.yard];
  // head corners on the jackstay
  const HP = onYard(head, -0.925, -head.r * 0.75, head.r * 0.55, V3()), HS = onYard(head, 0.925, -head.r * 0.75, head.r * 0.55, V3());
  const clew = side => {
    let c;
    if (d.footYard) {
      const low = S.yards[d.footYard];
      c = onYard(low, side * 0.915, low.r + 0.1, low.r + 0.16, V3());
    } else {
      const cb = Math.cos(head.beta), sb = Math.sin(head.beta);
      const fwd = yardOffset(Y) + d.clewFwd, hw = side * Y.L * 0.462;
      c = V3(mastXAt(Y.mast, d.clewY) + fwd * cb - hw * sb, d.clewY, fwd * sb + hw * cb);
    }
    const up = onYard(head, side * 0.47, -0.42, head.r + 0.2, V3());
    return up.lerp(c, furl);
  };
  const CP = clew(-1), CS = clew(1);
  const wHead = HP.distanceTo(HS), wFoot = CP.distanceTo(CS);
  const hgt = (HP.distanceTo(CP) + HS.distanceTo(CS)) / 2;
  // apparent wind against the face of the sail
  const wind = S.windShip;
  const wn = wind.x * head.n.x + wind.z * head.n.z;
  const wcross = wind.x * head.d.x + wind.z * head.d.z;
  const fill = smooth(1.2, 9.0, S.wind);
  const strong = smooth(9, 24, S.wind);
  const gust = 1 + 0.16 * fbm1(t * 0.85 + sail.seed * 40, 3, 3) * (0.4 + strong);
  const wide = Math.max((wHead + wFoot) / 2, 0.5);
  const aback = wn < -0.15;
  const mag = clamp(Math.abs(wn) * 1.6, 0.14, 1.0);
  const depth = (aback ? -0.45 : 1) * wide * (0.028 + 0.128 * fill) * mag * gust * furl * (1 - 0.32 * (d.reefBands ? S.reef : 0)) * (1 - 0.2 * strong);
  const luff = clamp(1 - smooth(0.12, 0.5, wn) + 0.22 * strong, 0, 1) * smooth(2.5, 8, S.wind);
  const windward = wcross > 0 ? 0 : 1; // leech the wind meets first
  const flog = S.flog[sail.id] || 0;
  const slack = 1 - fill;
  const buntU = d.bunts || [0.34, 0.66];
  const { nu, nv, pos } = sail;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, su = u * 2 - 1;
      _sA.lerpVectors(HP, HS, u); _sB.lerpVectors(CP, CS, u);
      _sP.lerpVectors(_sA, _sB, v);
      // roach of the foot and hollow of the leeches
      _sP.y += (d.roach || 0.055) * wide * Math.sin(Math.PI * u) * v * v * v;
      const hollow = -Math.sign(su) * Math.pow(Math.abs(su), 6) * Math.sin(Math.PI * v) * wide * 0.022;
      _sP.addScaledVector(head.d, hollow);
      const pu = Math.pow(Math.max(Math.sin(Math.PI * u), 0), 0.72);
      const pv = Math.pow(Math.max(Math.sin(Math.PI * clamp(v * 0.9 + (d.footYard ? 0.025 : 0.05), 0, 1)), 0), 0.66);
      let off = depth * pu * pv;
      // creases where the buntlines girdle the cloth
      for (let b = 0; b < buntU.length; b++) { const q = (u - buntU[b]) * wide / 0.26; off -= Math.sign(depth) * 0.085 * Math.exp(-q * q) * pv * smooth(0.12, 0.6, v) * fill; }
      // tension wrinkles radiating from the clews and earings
      for (let c = 0; c < 4; c++) {
        const cu = c & 1, cv = c >> 1;
        const dx = (u - cu) * wide, dy = (v - cv) * hgt;
        const r = Math.hypot(dx, dy);
        if (r < 4.2) {
          const ang = Math.atan2(Math.abs(dy), Math.abs(dx));
          off += (cv ? 0.062 : 0.03) * Math.sin(ang * 15 + sail.seed * 9 + c) * Math.exp(-r / 1.5) * smooth(0.15, 0.9, r) * (0.35 + 0.65 * fill);
        }
      }
      // breathing ripples travelling across a drawing sail
      off += 0.05 * strong * pu * pv * Math.sin(u * 9.0 - t * 5.4 + v * 4.0 + sail.seed * 20);
      off += 0.022 * fill * pu * pv * Math.sin(u * 4.1 - t * 2.1 + v * 7.0 + sail.seed * 13);
      // hanging folds when there is no wind to fill it
      if (slack > 0.02) {
        off += slack * pu * (0.20 * Math.sin(u * 17 + Math.sin(v * 3.1 + sail.seed * 8) * 1.4 + t * 0.35) * (0.25 + v * 0.75) + 0.12 * Math.sin(v * 9.5 + u * 3 + t * 0.5));
        _sP.y -= slack * 0.22 * Math.sin(Math.PI * u) * v;
      }
      // shivering along the weather leech
      if (luff > 0.02) {
        const edge = windward ? u : 1 - u;
        const e = edge * edge * edge;
        off += luff * e * Math.sin(Math.PI * clamp(v * 0.94 + 0.03, 0, 1)) * (0.20 * Math.sin(edge * 13 - t * 17.3 + v * 6.1 + sail.seed * 30) + 0.11 * Math.sin(edge * 23 - t * 26.0 - v * 11.0)) * (0.5 + 0.8 * strong);
      }
      // festoons while clewed up part way
      if (set < 0.995) {
        const part = sat(4 * furl * (1 - furl));
        _sP.y -= 0.85 * part * Math.abs(Math.sin(Math.PI * u * 3)) * v * v;
        off += part * 0.42 * Math.sin(v * 21 + u * 5) * pu * 0.6 + part * 0.2 * Math.sin(t * 6 + u * 11 + v * 7) * v;
      }
      // flogging
      if (flog > 0.01) {
        const a = flog * (0.15 + Math.pow(v, 0.8)) * (0.3 + 0.7 * pu);
        off += a * (1.15 * Math.sin(v * 7.2 - t * 12.5 + u * 3.9 + sail.seed * 5) + 0.62 * Math.sin(u * 14.0 + v * 9.0 - t * 19.7) + 0.3 * Math.sin(u * 31 - t * 29 + v * 17));
        _sP.y += a * 0.45 * Math.sin(u * 6.3 - t * 9.7 + v * 4.0);
      }
      _sP.addScaledVector(head.n, off);
      // belly lifts the cloth a little and draws it in
      _sP.y += Math.abs(off) * 0.10 * v;
      const k = sail.idx(i, j) * 3;
      pos[k] = _sP.x; pos[k + 1] = _sP.y; pos[k + 2] = _sP.z;
    }
  }
  sail.finish(vv => lerp(wHead, wFoot, vv), hgt, d.reefBands ? 1 : 0);
}

// jibs and staysails: luff on a stay, clew sheeted to leeward
function shapeTri(sail, S) {
  const d = sail.def, t = S.t;
  const set = S.sailSet[sail.id];
  sail.visible = set > 0.06;
  const A = S.rig.P(d.stayA), B = S.rig.P(d.stayB);
  const furl = smooth(0.04, 1, set);
  const tack = V3().lerpVectors(B, A, d.tack);
  const headFull = V3().lerpVectors(B, A, d.head);
  const head = V3().lerpVectors(V3().lerpVectors(B, A, d.tack + 0.04), headFull, 0.12 + 0.88 * furl);
  const lee = S.leeSign;
  const flog = S.flog[sail.id] || 0;
  const strong = smooth(9, 24, S.wind);
  const fill = smooth(1.0, 8.0, S.wind);
  const clewZ = lee * d.clewZ * (0.35 + 0.65 * fill) + flog * 1.5 * Math.sin(t * 8.3 + sail.seed * 9);
  const clew = V3(d.clewX + flog * 0.7 * Math.sin(t * 6.1), d.clewY + (1 - fill) * -0.5 + flog * 0.6 * Math.sin(t * 9.4 + 2), clewZ);
  clew.lerpVectors(V3().lerpVectors(tack, head, 0.12).add(V3(-0.4, 0, lee * 0.2)), clew, 0.2 + 0.8 * furl);
  sail.clew = clew; sail.head = head; sail.tack = tack;
  _sN.subVectors(head, tack).cross(_sD.subVectors(clew, tack)).normalize();
  if (_sN.z * lee < 0) _sN.negate();
  const chord = clew.distanceTo(tack);
  const gust = 1 + 0.16 * fbm1(t * 0.9 + sail.seed * 17, 5, 3) * (0.4 + strong);
  const depth = chord * (0.03 + 0.12 * fill) * gust * furl * (1 - 0.3 * strong);
  const luff = (0.18 + 0.5 * strong) * smooth(3, 10, S.wind);
  const { nu, nv, pos } = sail;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    _sA.lerpVectors(tack, head, v); _sB.lerpVectors(clew, head, v);
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      _sP.lerpVectors(_sA, _sB, u);
      // curved foot and slightly hollow leech
      _sP.y -= 0.045 * chord * Math.sin(Math.PI * u) * Math.pow(1 - v, 5);
      const pu = Math.sin(Math.PI * Math.pow(u, 0.82) * 0.93);
      const pv = Math.pow(Math.max(Math.sin(Math.PI * (0.07 + 0.88 * v)), 0), 0.7);
      let off = depth * pu * pv * (1 - v * 0.35);
      const dx = (1 - u) * chord * (1 - v), r = Math.hypot(dx, v * chord);
      if (r < 3.5) off += 0.04 * Math.sin(Math.atan2(v * chord, dx + 1e-3) * 14) * Math.exp(-r / 1.3) * smooth(0.15, 0.8, r);
      off += luff * u * u * u * 0.17 * Math.sin(u * 17 - t * 18.5 + v * 15 + sail.seed * 11) * Math.sin(Math.PI * v);
      off += (1 - fill) * 0.16 * Math.sin(v * 13 + u * 6 + t * 0.4) * Math.sin(Math.PI * u) * (1 - v * 0.5);
      off += 0.03 * strong * pu * pv * Math.sin(u * 8 - t * 6.2 + v * 9);
      if (flog > 0.01) off += flog * (0.2 + u) * (1 - v * 0.6) * (0.95 * Math.sin(u * 8 - t * 13.0 + v * 6 + sail.seed * 4) + 0.5 * Math.sin(u * 19 + v * 13 - t * 21));
      off *= smooth(0.0, 0.06, u);
      _sP.addScaledVector(_sN, off);
      const k = sail.idx(i, j) * 3;
      pos[k] = _sP.x; pos[k + 1] = _sP.y; pos[k + 2] = _sP.z;
    }
  }
  sail.finish(vv => Math.max(chord * (1 - vv), 0.02), tack.distanceTo(head), 2);
}

function spankerPose(S) {
  const lee = S.leeSign;
  const ang = lee * (0.30 - 0.12 * smooth(14, 26, S.wind)) + 0.012 * fbm1(S.t * 0.7, 21, 2) * lee;
  const bA = SPANKER.boomA(), gA = SPANKER.gaffA();
  const dirB = V3(-Math.cos(ang), 0.055, Math.sin(ang)).normalize();
  const ga = ang * 1.45;
  const dirG = V3(-Math.cos(ga) * Math.cos(SPANKER.gaffRise), Math.sin(SPANKER.gaffRise), Math.sin(ga) * Math.cos(SPANKER.gaffRise)).normalize();
  return { bA, gA, bE: bA.clone().addScaledVector(dirB, SPANKER.boomLen), gE: gA.clone().addScaledVector(dirG, SPANKER.gaffLen), dirB, dirG };
}
function shapeSpanker(sail, S) {
  const set = S.sailSet[sail.id], t = S.t;
  sail.visible = set > 0.06;
  const sp = S.spanker;
  const furl = smooth(0.04, 1, set);
  const throat = sp.gA.clone().add(V3(-0.18, -0.2, 0)), peak = sp.gE.clone().addScaledVector(sp.dirG, -0.35).add(V3(0, -0.14, 0));
  const tack = sp.bA.clone().add(V3(-0.18, 0.24, 0)), clewFull = sp.bE.clone().addScaledVector(sp.dirB, -0.4).add(V3(0, 0.22, 0));
  const clew = V3().lerpVectors(tack, clewFull, 0.05 + 0.95 * furl);
  const peakF = V3().lerpVectors(throat, peak, 0.05 + 0.95 * furl);
  const n = V3().subVectors(peak, tack).cross(V3().subVectors(clewFull, throat)).normalize();
  if (n.z * S.leeSign < 0) n.negate();
  const fill = smooth(1, 8, S.wind), strong = smooth(9, 24, S.wind);
  const depth = 8.5 * (0.02 + 0.095 * fill) * (1 + 0.14 * fbm1(t * 0.8, 31, 3)) * furl;
  const flog = S.flog[sail.id] || 0;
  const { nu, nv, pos } = sail;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      _sA.lerpVectors(throat, peakF, u); _sB.lerpVectors(tack, clew, u);
      _sP.lerpVectors(_sA, _sB, v);
      _sP.y -= 0.35 * Math.sin(Math.PI * u) * v * v * v * v;
      let off = depth * Math.sin(Math.PI * Math.pow(u, 0.85) * 0.95) * Math.pow(Math.max(Math.sin(Math.PI * (0.05 + 0.9 * v)), 0), 0.6);
      off += (0.1 + 0.4 * strong) * u * u * u * 0.17 * Math.sin(u * 16 - t * 16 + v * 13) * Math.sin(Math.PI * v);
      off += (1 - fill) * 0.14 * Math.sin(v * 11 + u * 7 + t * 0.4) * Math.sin(Math.PI * u);
      if (flog > 0.01) off += flog * (0.2 + u) * 0.9 * Math.sin(u * 9 - t * 12.4 + v * 5);
      off *= smooth(0.0, 0.05, u);
      _sP.addScaledVector(n, off);
      const k = sail.idx(i, j) * 3;
      pos[k] = _sP.x; pos[k + 1] = _sP.y; pos[k + 2] = _sP.z;
    }
  }
  sail.finish(vv => lerp(throat.distanceTo(peakF), tack.distanceTo(clew), vv), (throat.distanceTo(tack) + peakF.distanceTo(clew)) / 2, 3);
}

// bunting: ensign at the gaff peak and the long pennant at the main truck
function shapeFlag(flag, S) {
  const t = S.t, w = flag.def;
  const hoist = w.hoistFn(S);
  const wd = S.windShip.clone(); wd.y = 0; if (wd.lengthSq() < 1e-4) wd.set(-1, 0, 0); wd.normalize();
  const fill = smooth(0.8, 9, S.wind);
  const strong = smooth(9, 25, S.wind);
  const dir = V3(wd.x, -(1 - fill) * 1.5 - 0.05, wd.z).normalize();
  const side = V3(-dir.z, 0, dir.x).normalize();
  const { nu, nv, pos } = flag;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const taper = w.pennant ? 1 - u * 0.85 : 1;
      const p = _sP.copy(hoist).addScaledVector(dir, u * w.len);
      p.y -= v * w.hgt * taper + (w.pennant ? 0 : (1 - taper) * 0.5);
      const amp = (0.06 + 0.22 * strong + (w.pennant ? 0.3 : 0)) * Math.pow(u, 0.8) * fill;
      const ph = u * (w.pennant ? 17 : 8.5) - t * (6 + S.wind * 0.55) + v * 1.7;
      p.addScaledVector(side, amp * (Math.sin(ph) + 0.4 * Math.sin(ph * 2.2 + 1.3)));
      p.y += amp * 0.4 * Math.sin(ph * 0.8 + 2) - (1 - fill) * u * u * 0.8;
      const k = flag.idx(i, j) * 3;
      pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
    }
  }
  flag.finish(() => w.len, w.hgt, w.pennant ? 5 : 4);
}

const FS_SAIL = GLSL_PREC + GLSL_COMMON + `
in vec3 vWorld; in vec3 vNormalW; in vec3 vObj; in vec3 vObjN; in vec2 vUv; in vec4 vAux; in vec3 vTint;
layout(location=0) out vec4 gA; layout(location=1) out vec4 gB; layout(location=2) out vec4 gC;
uniform vec3 uCamPos; uniform vec4 uClipPlane; uniform float uWet, uTime;
uniform sampler2D uNoiseTex, uCanvasTex;
uniform vec4 uSection; uniform mat4 uShipInv;
float gPix;
float lineAA(float d, float w){ float p = max(gPix,1e-4); return clamp((d+w)/p+0.5,0.0,1.0) - clamp((d-w)/p+0.5,0.0,1.0); }
float fineF(float s){ return 1.0 - smoothstep(s*0.45, s*1.6, gPix); }
vec3 bump(vec3 N, vec3 p, float h){ vec3 dpx=dFdx(p), dpy=dFdy(p); vec3 r1=cross(dpy,N), r2=cross(N,dpx); float det=dot(dpx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*N-g); }
void main(){
  if(uClipPlane.y > 0.5 && vWorld.y < uClipPlane.w) discard;
  if(uSection.w > 0.5){ vec3 sp_ = (uShipInv*vec4(vWorld,1.0)).xyz; if(uSection.x*sp_.x + uSection.y*sp_.z > uSection.z) discard; }
  int kind = int(vAux.x+0.5); float seed = vAux.y; float W = vAux.z, H = vAux.w;
  float um = vUv.x, vm = vUv.y; float u = vTint.x, v = vTint.y;
  gPix = max(length(dFdx(vUv)), length(dFdy(vUv)));
  vec3 alb; float h = 0.0; float rough = 0.90; float trans = 0.62;
  if(kind >= 4){
    // ensign: storm-blue field, ochre border, a white petrel; pennant: ochre and blue
    vec3 blue = vec3(0.012,0.030,0.095), ochre = vec3(0.46,0.24,0.045), white = vec3(0.62,0.61,0.56);
    if(kind==4){
      alb = blue;
      float bd = min(min(u,1.0-u)*1.7, min(v,1.0-v)); if(bd < 0.075) alb = ochre;
      vec2 q = vec2((u-0.5)*1.7, 0.5-v);
      float body = length(q*vec2(1.0,2.6)) - 0.16;
      float wx = abs(q.x); float wingY = 0.17*sin(clamp(wx/0.46,0.0,1.0)*2.4) - 0.02; float wing = abs(q.y - wingY) - 0.055*(1.0-clamp(wx/0.48,0.0,1.0));
      if(wx > 0.47) wing = 1.0;
      float tail = max(abs(q.y + 0.02) - 0.07*clamp(-q.x/0.3,0.0,1.0), max(q.x, -q.x-0.3));
      float d = min(min(body, wing), tail);
      alb = mix(white, alb, smoothstep(-0.004, 0.006, d));
    } else { alb = u < 0.28 ? ochre : (fract(v*1.0) < 0.5 ? blue : white); }
    trans = 0.5; rough = 0.8;
    h = (texture(uCanvasTex, vUv*3.0).r-0.5)*0.0005;
  } else {
    // sailcloth: cloths sewn side by side, double-stitched seams
    float cloth = 0.61;
    float cid = floor(um/cloth + seed*7.0);
    vec4 cv = texture(uCanvasTex, vUv*2.6 + seed);
    vec4 mott = texture(uNoiseTex, vUv*0.055 + seed*3.0);
    vec4 stain = texture(uCanvasTex, vUv*0.083 + seed*1.7);
    alb = mix(vec3(0.47,0.405,0.28), vec3(0.66,0.60,0.455), clamp(mott.r*1.35 - 0.2 + (hash11(cid+seed*40.0)-0.5)*0.42, 0.0, 1.0));
    alb *= 0.90 + 0.2*mott.g;
    alb = mix(alb, alb*vec3(0.66,0.58,0.45), smoothstep(0.54,0.82, stain.a)*0.6);
    alb *= 0.93 + 0.14*cv.b;
    float sd = abs(fract(um/cloth + seed*7.0 + 0.5)-0.5)*cloth;
    float overlap = lineAA(sd, 0.024);
    float stitch = max(lineAA(sd-0.021, 0.0023), lineAA(sd+0.021, 0.0023));
    float stDash = 0.55 + 0.45*step(0.4, fract(vm*42.0))*fineF(0.02);
    alb *= 1.0 - overlap*0.07 - stitch*stDash*0.26;
    trans *= 1.0 - overlap*0.34;
    h += overlap*0.0022 + (cv.r+cv.g-1.0)*0.00045*fineF(0.012);
    // slack between the seams pulls into narrow vertical puckers
    h += (sin(fract(um/cloth+seed*7.0)*PI)*0.010 + (textureLod(uNoiseTex, vec2(um*0.52, vm*0.09)+seed, 1.5).r-0.5)*0.017)*fineF(0.3);
    h += (textureLod(uNoiseTex, vec2(um*0.31+vm*0.13, vm*0.22-um*0.09)+seed*2.0, 2.0).g-0.5)*0.034;
    // tabling round every edge and the bolt rope sewn to it
    float edgeD;
    if(kind==2){ edgeD = min(min(um, max(W-um,0.0)), vm); }
    else edgeD = min(min(um, W-um), min(vm, H-vm));
    float tab = 1.0 - smoothstep(0.17,0.19, edgeD);
    alb *= 1.0 - tab*0.10; trans *= 1.0 - tab*0.45; h += tab*0.002;
    float bolt = 1.0 - smoothstep(0.028,0.046, edgeD);
    alb = mix(alb, vec3(0.24,0.17,0.085), bolt); trans *= 1.0-bolt;
    alb *= 1.0 - lineAA(edgeD-0.172, 0.003)*0.3 - lineAA(edgeD-0.075, 0.0025)*0.25;
    // reef bands with their eyelets
    if(vTint.z > 0.5){
      for(int k=0;k<3;k++){
        float rv = (0.15 + float(k)*0.135)*H;
        float band = 1.0 - smoothstep(0.075,0.085, abs(vm-rv));
        alb *= 1.0 - band*0.14; trans *= 1.0 - band*0.4; h += band*0.0024;
        alb *= 1.0 - max(lineAA(abs(vm-rv)-0.07,0.0028),0.0)*0.24;
        float ex = abs(fract(um/cloth + seed*7.0)-0.5)*cloth;
        float eye = 1.0 - smoothstep(0.018,0.026, length(vec2(ex, vm-rv)));
        alb = mix(alb, vec3(0.08,0.055,0.028), eye);
      }
    }
    // corner patches at clews and earings
    float patchA = 0.0;
    if(kind!=2){
      for(int c=0;c<4;c++){ vec2 corner = vec2(float(c&1)*W, float(c>>1)*H); vec2 dd = abs(vUv - corner); float tri = 1.0 - smoothstep(1.02,1.06, dd.x*0.8 + dd.y); patchA = max(patchA, tri*(c>1?1.0:0.8));
        float ring = 1.0 - smoothstep(0.02,0.03, abs(length(dd - vec2(0.16))-0.065)); alb = mix(alb, vec3(0.05,0.035,0.02), ring*step(0.5,float(c>>1))); }
    } else {
      patchA = max(1.0 - smoothstep(1.0,1.04, um + vm), 1.0 - smoothstep(1.0,1.04, max(W-um,0.0)*0.9 + vm*0.7));
    }
    alb *= 1.0 - patchA*0.12; trans *= 1.0 - patchA*0.5; h += patchA*0.0018;
    // old repairs
    for(int k=0;k<3;k++){ vec2 c = vec2(hash11(seed*31.0+float(k)), hash11(seed*57.0+float(k)))*vec2(max(W-1.5,0.5),max(H-1.5,0.5))+0.5; vec2 hs = vec2(0.18,0.22) + 0.25*hash22(c);
      vec2 dd = abs(vUv-c)-hs; float edge_ = max(dd.x,dd.y); float m = 1.0 - smoothstep(-0.006,0.006, edge_); if(hash11(c.x*7.0) > 0.36){ alb = mix(alb, alb*(hash11(c.y*3.0)>0.5?1.16:0.82)*(hash11(c.y*11.0)>0.7?vec3(1.04,0.98,0.9):vec3(1.0)), m); trans *= 1.0-m*0.35; h += m*0.0016;
        // two rows of hand stitching round the patch, uneven as sail needles leave them
        float along = dd.x > dd.y ? vUv.y : vUv.x; float jit = (texture(uNoiseTex, vec2(along*3.1, seed+float(k))).a-0.5)*0.006;
        float row1 = lineAA(edge_+0.016+jit, 0.0022), row2 = lineAA(edge_-0.012+jit, 0.0018);
        float dash = mix(0.6, step(0.42, fract(along*58.0 + hash11(floor(along*58.0))*0.3)), fineF(0.013));
        alb = mix(alb, vec3(0.17,0.125,0.07), clamp(row1+row2,0.0,1.0)*dash*0.85); h += (row1+row2)*dash*0.0007*fineF(0.01); } }
    // rain and salt water have left tide marks, and mildew has got into the folds
    {
      vec2 sq = vUv*0.27 + seed*5.0;
      float f1 = texture(uNoiseTex, sq).r*0.68 + texture(uNoiseTex, sq*3.3).g*0.32;
      float body_ = smoothstep(0.565, 0.60, f1), tide = body_*(1.0 - smoothstep(0.585, 0.615, f1));
      alb = mix(alb, alb*vec3(0.84,0.76,0.60), body_*0.38); alb = mix(alb, alb*vec3(0.60,0.48,0.30), tide*0.52);
      float colony = smoothstep(0.58, 0.72, texture(uNoiseTex, vUv*0.11 + seed*9.0).g);
      vec2 mq = vUv*41.0 + (texture(uNoiseTex, vUv*0.9 + seed).rg - 0.5)*1.4; vec2 mc = floor(mq); vec3 mh = hash33(vec3(mc, 3.0));
      float md = length(fract(mq) - (0.28 + 0.44*mh.xy));
      float mr = 0.08 + 0.24*mh.x*mh.x;
      float dots = step(0.66, mh.z)*(1.0 - smoothstep(mr*0.55, mr + gPix*20.0, md))*colony*fineF(0.05);
      alb = mix(alb, vec3(0.115,0.12,0.082), dots*0.55 + colony*0.10);
      // rust weeping from the iron cringles down the cloth
      float cr_ = 0.0; for(int k=0;k<4;k++){ vec2 corner = vec2(float(k&1)*W, float(k>>1)*H); float dx_ = abs(vUv.x - corner.x - (k==0||k==2?0.16:-0.16)); float dy_ = (vUv.y - corner.y)*(k<2?1.0:-1.0); if(dy_ > 0.0) cr_ += exp(-dx_*dx_/0.0035)*exp(-dy_/0.7)*step(0.4, hash11(seed*17.0+float(k))); }
      alb = mix(alb, vec3(0.26,0.12,0.04), clamp(cr_,0.0,1.0)*0.5);
    }
    // damp, dingy foot where spray reaches
    if(vWorld.y < 10.0) alb *= 1.0 - smoothstep(10.0, 4.0, vWorld.y)*0.12*texture(uNoiseTex, vUv*0.2).g;
  }
  // wet canvas: darker, glossier, heavier
  if(uWet > 0.02){
    float wm = clamp(uWet*(0.72 + 0.55*texture(uNoiseTex, vec2(um*0.19, vm*0.047 - uTime*0.01)+seed).b), 0.0, 1.0);
    alb *= mix(1.0, 0.58, wm); rough = mix(rough, 0.42, wm); trans *= 1.0 - 0.28*wm;
  }
  vec3 N = normalize(vNormalW); if(!gl_FrontFacing) N = -N;
  N = bump(N, vWorld, h*fineF(0.04));
  vec3 dn = fwidth(N); rough = sqrt(clamp(rough*rough + min(dot(dn,dn)*0.4, 0.15), 0.0, 1.0));
  gA = vec4(sqrt(clamp(alb,0.0,1.0)), rough);
  gB = vec4(N, -clamp(trans,0.0,0.99));
  gC = vec4(0.0, 0.0, 0.0, 0.125);
}`;

function makeSailMaterials() {
  const mk = frag => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_GBUF, fragmentShader: frag, uniforms: autoUniforms(VS_GBUF + frag), side: THREE.DoubleSide });
  return { gbuf: mk(FS_SAIL), shadow: mk(FS_SHADOWDEPTH), pshadow: mk(FS_POINTDEPTH.replace('uniform vec3 uLampPos;', 'uniform vec3 uLampPos;')) };
}

// furled sail: a lumpy bundle snugged to the yard with gaskets
function furlBundleGeo(len, r, seed) {
  const G = new Geo();
  const n = Math.max(24, Math.round(len * 7));
  const pts = [];
  const rnd = mulberry32(seed);
  for (let i = 0; i <= n; i++) { const z = (i / n - 0.5) * len; pts.push(V3(0.012 * Math.sin(i * 1.7), 0.02 * Math.sin(i * 0.9 + seed), z)); }
  const gaskets = Math.max(3, Math.round(len / 1.35));
  G.tube(pts, (s, i) => {
    const g = Math.abs(fract(s * gaskets + 0.5) - 0.5) * (len / gaskets);
    const pinch = 1 - 0.34 * Math.exp(-g * g / 0.012);
    const bunt = 1 + 0.45 * Math.exp(-(((s - 0.5) * 3.2) ** 2));
    const ends = Math.pow(Math.sin(Math.PI * clamp(s * 0.94 + 0.03, 0, 1)), 0.35);
    return r * pinch * bunt * ends * (1 + 0.16 * vnoise1(s * len * 2.7, seed));
  }, 14, { mat: MAT.CANVAS, flat: 0.86, up: V3(0, 1, 0) });
  for (let k = 0; k <= gaskets; k++) {
    const s = clamp((k) / gaskets, 0.03, 0.97), z = (s - 0.5) * len;
    const rr = r * 0.74 * (1 + 0.45 * Math.exp(-(((s - 0.5) * 3.2) ** 2))) * Math.pow(Math.sin(Math.PI * clamp(s * 0.94 + 0.03, 0, 1)), 0.35);
    G.add(new THREE.TorusGeometry(rr + 0.012, 0.016, 6, 22), mT(0, 0, z), { mat: MAT.HEMP, uvScale: [1.2, 0.1] });
    G.tube([V3(rr * 0.7, -rr * 0.6, z), V3(rr * 0.9, -rr * 1.3, z + 0.05), V3(rr * 0.6, -rr * 1.65, z + 0.02)], 0.014, 5, { mat: MAT.HEMP });
  }
  return G.build();
}
