// Meshes are generated from the same numbers the physics uses; every reaction is a pure function of time.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, DEG, clamp, lerp, smooth, add, sub, mul, mad, norm, cross, dot, len, polar, radialDir, tangentDir, rng, besselJ } from './math.js';
import {
  colliders, elements, elementByKey, pendulums, NETS, CUP, netPoint, netProfile, RAILS, TURRET, MORTAR, HOPPER, SUMP, ELEV, ESCAPE, STAIR,
  BELLS, bellFrame, ZITHER, zitherStrings, zitherFrame, TONGUE, GONG, marimbaBeams, MARIMBA, drums, cymbals, BALL_R, HEAVY_R,
  turretTheta, tubeAz, tubePivot, aimVec,
} from './layout.js';
import { ELEVATOR, HEAVY_CRADLE, dumpPoint, QREC, REC, M_FREE } from './machine.js';
import { DT } from './physics.js';
import * as TEX from './textures.js';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const UP = new THREE.Vector3(0, 1, 0);

export function buildScene({ renderer, machine, launches, film, quality }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010102);
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.04, 60);
  const updaters = [];
  const pickables = [];
  // Every transparent layer is drawn in a single-sample pass after the MSAA resolve. Overlapping blends
  // inside the multisampled half-float target were not always bit-reproducible, and renderAt() must be.
  const fxScene = new THREE.Scene();
  const fxDepth = { tFxDepth: { value: null }, uFxRes: { value: new THREE.Vector2(1, 1) } };
  function fxDepthTested(mat) {
    mat.depthTest = false;
    mat.depthWrite = false;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.tFxDepth = fxDepth.tFxDepth;
      sh.uniforms.uFxRes = fxDepth.uFxRes;
      sh.fragmentShader = 'uniform sampler2D tFxDepth;\nuniform vec2 uFxRes;\n' + sh.fragmentShader.replace(/\}\s*$/, '  if (gl_FragCoord.z > texture2D(tFxDepth, gl_FragCoord.xy / uFxRes).x + 0.00002) discard;\n}');
    };
    mat.customProgramCacheKey = () => 'fx-depth-' + mat.type;
    return mat;
  }

  // ================================================================ materials
  const brushedTex = TEX.brushed(3, 150, 255);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const M = {
    brass: std({ color: 0xe0ae58, metalness: 1, roughness: 0.27, roughnessMap: brushedTex }),
    brassBright: std({ color: 0xf0c470, metalness: 1, roughness: 0.14 }),
    brassDark: std({ color: 0x8d6a34, metalness: 1, roughness: 0.42, roughnessMap: brushedTex }),
    blued: phys({ color: 0x243457, metalness: 1, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.22 }),
    bluedDark: std({ color: 0x121a2c, metalness: 0.95, roughness: 0.4 }),
    chrome: std({ color: 0xdadde2, metalness: 1, roughness: 0.14 }),
    steelDark: std({ color: 0x4a4e55, metalness: 1, roughness: 0.35 }),
    black: std({ color: 0x0a0909, metalness: 0.3, roughness: 0.55 }),
    rubber: std({ color: 0x0c0b0a, roughness: 0.85 }),
    ebony: phys({ color: 0x1a100c, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    leather: std({ color: 0x2b160c, roughness: 0.75 }),
    cord: std({ color: 0xb9a57c, roughness: 0.85 }),
    lacquer: phys({ color: 0x35070a, metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }),
    lacquerBlack: phys({ color: 0x070709, metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }),
  };

  const mesh = (geo, mat, parent = scene, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  function orient(obj, a, b) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    obj.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    obj.quaternion.setFromUnitVectors(UP, d.normalize());
  }
  // static parts are merged per material to keep draw calls low
  const buckets = new Map();
  function stat(geo, mat, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    let l = buckets.get(mat);
    if (!l) buckets.set(mat, (l = []));
    l.push(g);
  }
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
  const matrixAt = (p, q = new THREE.Quaternion(), s = ONE) => new THREE.Matrix4().compose(v3(p), q, s);
  function rod(a, b, r, mat, seg = 14, r2 = r) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new THREE.CylinderGeometry(r2, r, d.length(), seg, 1);
    tmpQ.setFromUnitVectors(UP, d.clone().normalize());
    stat(g, mat, matrixAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], tmpQ));
  }
  const ball = (p, r, mat) => stat(new THREE.SphereGeometry(r, 16, 12), mat, matrixAt(p));
  function ring(c, n, R, r, mat, seg = 64) {
    const g = new THREE.TorusGeometry(R, r, 10, seg);
    tmpQ.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(n).normalize());
    stat(g, mat, matrixAt(c, tmpQ));
  }
  function pipe(points, r, mat, seg, radial = 8) {
    const curve = new THREE.CatmullRomCurve3(points.map(v3), false, 'centripetal');
    stat(new THREE.TubeGeometry(curve, seg ?? points.length * 6, r, radial, false), mat);
  }
  function lathe(profile, mat, p = [0, 0, 0], seg = 72, q) {
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    stat(g, mat, matrixAt(p, q));
  }
  function foot(p, r = 0.05) { lathe([[0, 0], [r, 0], [r * 0.9, 0.012], [r * 0.35, 0.03], [0, 0.032]], M.brassDark, [p[0], 0, p[2]], 28); }

  // ripples of light across a struck surface
  function rippled(mat) {
    const u = { uHit: { value: [new THREE.Vector4(0, -9, 0, 9), new THREE.Vector4(0, -9, 0, 9), new THREE.Vector4(0, -9, 0, 9)] }, uAmp: { value: new THREE.Vector3() } };
    mat.userData.rip = u;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uHit = u.uHit; sh.uniforms.uAmp = u.uAmp;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRipW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRipW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRipW;\nuniform vec4 uHit[3];\nuniform vec3 uAmp;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        for (int i = 0; i < 3; i++) {
          float age = uHit[i].w; float amp = uAmp[i];
          if (amp > 0.0001) {
            float d = distance(vRipW, uHit[i].xyz);
            float front = age * 1.25 + 0.012;
            float ringv = exp(-pow((d - front) / (0.014 + age * 0.05), 2.0)) + 0.35 * exp(-pow((d - front * 0.55) / 0.012, 2.0));
            float core = exp(-pow(d / 0.045, 2.0)) * exp(-age / 0.05);
            totalEmissiveRadiance += vec3(1.0, 0.74, 0.42) * amp * (ringv * exp(-age / 0.16) * 0.55 + core * 1.1);
          }
        }`);
    };
    mat.customProgramCacheKey = () => 'ripple';
    return mat;
  }

  // collision log grouped by collider
  const hitsBy = new Map();
  for (const e of machine.events) if (e.type === 'hit' && e.tuned) {
    let l = hitsBy.get(e.coll);
    if (!l) hitsBy.set(e.coll, (l = []));
    l.push(e);
  }
  const extraHits = []; // balls fired by the viewer in interactive mode
  function recent(coll, t, win) {
    const out = [];
    const l = hitsBy.get(coll);
    if (l) {
      let lo = 0, hi = l.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (l[m].t <= t) lo = m + 1; else hi = m; }
      for (let i = lo - 1; i >= 0 && t - l[i].t < win; i--) out.push(l[i]);
    }
    for (const e of extraHits) if (e.coll === coll && e.t <= t && t - e.t < win) out.unshift(e);
    return out;
  }
  function setRipple(mat, coll, t, boost = 1) {
    const u = mat.userData.rip;
    const h = recent(coll, t, 0.55);
    const amp = [0, 0, 0];
    for (let i = 0; i < Math.min(3, h.length); i++) {
      u.uHit.value[i].set(h[i].p[0], h[i].p[1], h[i].p[2], t - h[i].t);
      amp[i] = clamp(h[i].vn / 4, 0.15, 1.6) * boost;
    }
    u.uAmp.value.set(amp[0], amp[1], amp[2]);
  }
  const contactDepth = (e, t) => { const a = t - e.t, d = e.dur || 0.003; return a >= 0 && a < d ? (e.depth || 0) * Math.sin((Math.PI * a) / d) : 0; };
  const pendAt = (() => {
    const out = [0, 0, 0, 0];
    return (i, t) => machine.ps.eval(i, t, out);
  })();
  const userSwing = (pendId, t, out) => {
    // a viewer's ball nudges bells and cymbals too
    for (const e of extraHits) if (e.pend === pendId && e.t <= t) {
      const P = pendulums[pendId], a = t - e.t;
      const rel = sub(e.p, P.pivot);
      for (let k = 0; k < 2; k++) {
        const arm = dot(cross(P.axes[k], rel), mul(e.n, -1));
        out[k] += ((e.J * arm) / P.I[k] / P.omega[k]) * Math.exp(-P.gamma[k] * a) * Math.sin(P.omega[k] * a);
      }
    }
    return out;
  };
  function swing(group, basePivot, pendId, t) {
    const P = pendulums[pendId];
    const s = userSwing(pendId, t, pendAt(pendId, t).slice(0, 2));
    const ax = new THREE.Vector3(P.axes[0][0] * s[0] + P.axes[1][0] * s[1], P.axes[0][1] * s[0] + P.axes[1][1] * s[1], P.axes[0][2] * s[0] + P.axes[1][2] * s[1]);
    const ang = ax.length();
    if (ang > 1e-7) group.quaternion.setFromAxisAngle(ax.divideScalar(ang), ang); else group.quaternion.identity();
    group.position.copy(v3(basePivot));
  }

  // ================================================================ stage
  {
    const wood = TEX.stageFloor();
    const floorMat = phys({ map: wood.map, roughnessMap: wood.rough, roughness: 0.98, metalness: 0, clearcoat: 0.14, clearcoatRoughness: 0.3, color: 0xe2c3a4, envMapIntensity: 0.55 });
    const floor = mesh(new THREE.CircleGeometry(6.1, 128), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    ring([0, -0.004, 0], [0, 1, 0], 6.1, 0.025, M.brassDark, 200);
    ring([0, 0.002, 0], [0, 1, 0], 4.35, 0.006, M.brassDark, 200);
    ring([0, 0.002, 0], [0, 1, 0], 0.55, 0.006, M.brass, 100);
    const velvetTex = TEX.velvet(); velvetTex.repeat.set(1, 1);
    const curtain = mesh(new THREE.CylinderGeometry(10.5, 10.5, 9, 360, 1, true), std({ map: velvetTex, roughness: 0.95, side: THREE.BackSide }), scene, false);
    curtain.position.y = 4.0;
    const cp = curtain.geometry.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), z = cp.getZ(i), a = Math.atan2(x, z);
      const k = 1 + 0.018 * Math.sin(a * 62) + 0.007 * Math.sin(a * 151 + 1.7);
      cp.setX(i, x * k); cp.setZ(i, z * k);
    }
    curtain.geometry.computeVertexNormals();
    const apron = mesh(new THREE.RingGeometry(6.1, 14, 128), std({ color: 0x040303, roughness: 0.95 }), scene, false);
    apron.rotation.x = -Math.PI / 2; apron.position.y = -0.03;
  }

  // ================================================================ turret
  const tubeSchedule = Array.from({ length: TURRET.N }, () => []);
  for (const L of launches) if (L.tube >= 0) tubeSchedule[L.tube].push(L);
  const IDLE = { yawRel: 0, pitch: 0.48 };
  const override = new Map();
  function tubeAim(i, t) {
    const o = override.get(i);
    if (o && t > o.tL - 0.35 && t < o.tL + 0.3) return o;
    const list = tubeSchedule[i];
    let prev = IDLE, prevEnd = -10;
    for (const L of list) {
      const hold = L.tL - L.barrelDur - 0.02;
      if (t >= hold && t <= L.tL + 0.1) return L;
      if (t < hold) {
        const f = smooth(Math.max(prevEnd, hold - 0.55), hold, t);
        return { yawRel: lerp(prev.yawRel, L.yawRel, f), pitch: lerp(prev.pitch, L.pitch, f) };
      }
      prev = L; prevEnd = L.tL + 0.1;
    }
    const f = smooth(prevEnd, prevEnd + 0.7, t);
    return { yawRel: lerp(prev.yawRel, IDLE.yawRel, f), pitch: lerp(prev.pitch, IDLE.pitch, f) };
  }
  const recoilOf = (i, t) => {
    let r = 0;
    for (const L of tubeSchedule[i]) { const a = t - L.tL; if (a >= 0 && a < 0.6) r = Math.max(r, 0.034 * (a < 0.012 ? a / 0.012 : Math.exp(-(a - 0.012) / 0.085))); }
    return r;
  };
  {
    // pedestal
    lathe([[0, 0], [0.50, 0], [0.50, 0.035], [0.44, 0.05], [0.42, 0.09], [0.31, 0.12], [0.285, 0.17], [0, 0.17]], M.brassDark);
    lathe([[0, 0.15], [0.23, 0.15], [0.19, 0.28], [0.17, 0.62], [0.19, 0.88], [0.25, 0.98], [0, 0.98]], M.blued);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 360;
      pipe([polar(0.34, a, 0.12), polar(0.255, a, 0.30), polar(0.222, a, 0.62), polar(0.255, a, 0.90), polar(0.32, a, 1.1)], 0.016, M.brass, 40, 10);
      ball(polar(0.34, a, 0.135), 0.028, M.brassBright);
    }
    ring([0, 0.34, 0], [0, 1, 0], 0.205, 0.014, M.brass);
    ring([0, 0.72, 0], [0, 1, 0], 0.19, 0.012, M.brass);
    lathe([[0, 1.05], [0.30, 1.05], [0.34, 1.09], [0.34, 1.13], [0.27, 1.15], [0.27, 1.30], [0, 1.30]], M.brass);
    ring([0, 1.22, 0], [0, 1, 0], 0.272, 0.01, M.brassBright);
    for (let i = 0; i < 36; i++) ball(polar(0.343, i * 10, 1.11), 0.009, M.brassBright);
  }
  function gear(radius, teeth, thick, mat) {
    const s = new THREE.Shape();
    const n = teeth * 4;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      const r = i % 4 < 2 ? radius : radius - Math.min(0.024, radius * 0.14);
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.25, h = new THREE.Path();
      h.absarc(Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, radius * 0.19, 0, TAU, true);
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    return mesh(g, mat);
  }
  const bigGear = gear(0.405, 72, 0.022, M.brass); bigGear.position.y = 1.325;
  const pinions = [30, 150, 270].map((a, i) => {
    const g = gear(0.095, 17, 0.026, i === 1 ? M.blued : M.brassBright);
    g.position.fromArray(polar(0.488, a, 1.323));
    rod(polar(0.488, a, 1.08), polar(0.488, a, 1.37), 0.012, M.chrome);
    pipe([polar(0.27, a, 1.10), polar(0.40, a, 1.09), polar(0.488, a, 1.12)], 0.018, M.brassDark);
    return g;
  });
  const deck = new THREE.Group(); scene.add(deck);
  {
    const disc = mesh(new THREE.LatheGeometry([[0, 1.36], [0.345, 1.36], [0.375, 1.378], [0.375, 1.402], [0.35, 1.425], [0.20, 1.425], [0, 1.425]].map(([r, y]) => new THREE.Vector2(r, y)), 96), M.blued, deck);
    const trim = mesh(new THREE.TorusGeometry(0.376, 0.008, 10, 120), M.brassBright, deck);
    trim.rotation.x = Math.PI / 2; trim.position.y = 1.39;
    const hubProfile = [[0.0, 1.42], [0.215, 1.42], [0.215, 1.445], [0.185, 1.462], [0.18, 1.70], [0.205, 1.715], [0.205, 1.745], [0.15, 1.765], [0, 1.765]];
    mesh(new THREE.LatheGeometry(hubProfile.map(([r, y]) => new THREE.Vector2(r, y)), 72), M.brass, deck);
    for (let i = 0; i < 12; i++) {
      const w = mesh(new RoundedBoxGeometry(0.052, 0.17, 0.016, 3, 0.006), M.blued, deck);
      w.position.fromArray(polar(0.18, i * 30 + 15, 1.58)); w.rotation.y = (i * 30 + 15) * DEG;
    }
  }
  const tubes = [];
  {
    const L = TURRET.barrelL;
    const barrelGeo = new THREE.CylinderGeometry(0.037, 0.037, L + 0.045, 32, 1, true, Math.PI * 0.5 + 0.82, TAU - 1.64);
    barrelGeo.rotateX(Math.PI / 2); barrelGeo.translate(0, 0, (L - 0.045) / 2);
    const inner = std({ color: 0x2c1f10, metalness: 0.9, roughness: 0.5, side: THREE.BackSide });
    const barrelOuter = M.blued;
    const torus = (r, t) => new THREE.TorusGeometry(r, t, 10, 40);
    const muzzleG = torus(0.0385, 0.007), bandG = torus(0.0385, 0.0045);
    const breechG = new THREE.SphereGeometry(0.039, 20, 12, 0, TAU, 0, Math.PI / 2); breechG.rotateX(-Math.PI / 2);
    const pistonG = new THREE.CylinderGeometry(0.0115, 0.0115, 0.17, 12); pistonG.rotateX(Math.PI / 2);
    const yokeG = new RoundedBoxGeometry(0.013, 0.075, 0.05, 2, 0.004);
    for (let i = 0; i < TURRET.N; i++) {
      const yawG = new THREE.Group(), pitchG = new THREE.Group(), slide = new THREE.Group();
      scene.add(yawG); yawG.add(pitchG); pitchG.add(slide);
      mesh(barrelGeo, barrelOuter, slide);
      mesh(barrelGeo, inner, slide, false).scale.set(0.95, 0.95, 1);
      const mz = mesh(muzzleG, M.brassBright, slide); mz.position.z = L;
      for (const z of [0.07, 0.17]) { const b = mesh(bandG, M.brass, slide); b.position.z = z; }
      const br = mesh(breechG, M.brass, slide); br.position.z = -0.044;
      const pn = mesh(pistonG, M.chrome, slide); pn.position.set(0, -0.05, 0.05);
      const pn2 = mesh(pistonG, M.brassDark, pitchG); pn2.position.set(0, -0.05, -0.0); pn2.scale.set(1.5, 1.5, 0.5);
      for (const x of [-0.047, 0.047]) { const y = mesh(yokeG, M.brass, yawG); y.position.set(x, -0.035, 0.0); }
      const stem = mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.07, 12), M.brassDark, yawG); stem.position.y = -0.062;
      tubes.push({ yawG, pitchG, slide });
    }
  }
  // collar above the ring: carries the hopper and the gong cannon
  lathe([[0, 1.765], [0.12, 1.765], [0.17, 1.78], [0.172, 1.83], [0.135, 1.86], [0.135, 1.94], [0.165, 1.965], [0.12, 2.0], [0.07, 2.035], [0, 2.035]], M.blued);
  ring([0, 1.80, 0], [0, 1, 0], 0.174, 0.008, M.brassBright);
  ring([0, 1.955, 0], [0, 1, 0], 0.165, 0.008, M.brassBright);

  // hopper: brass cone with an open spindle cage so the pile stays visible
  {
    const cone = [];
    for (let i = 0; i <= 12; i++) { const r = 0.045 + (HOPPER.R - 0.045) * (i / 12); cone.push([r + 0.004, HOPPER.y0 + HOPPER.k * r - 0.006]); }
    const outer = new THREE.LatheGeometry(cone.map(([r, y]) => new THREE.Vector2(r, y)), 96);
    mesh(outer, std({ color: 0xdcaa55, metalness: 1, roughness: 0.2, side: THREE.DoubleSide }));
    const rimY = HOPPER.y0 + HOPPER.k * HOPPER.R;
    ring([0, rimY, 0], [0, 1, 0], HOPPER.R + 0.006, 0.014, M.brassBright, 96);
    ring([0, rimY + 0.175, 0], [0, 1, 0], HOPPER.R + 0.006, 0.0085, M.brassBright, 96);
    ring([0, rimY + 0.085, 0], [0, 1, 0], HOPPER.R + 0.006, 0.0042, M.brass, 96);
    for (let i = 0; i < 24; i++) { const a = i * 15 + 4; rod(polar(HOPPER.R + 0.008, a, rimY), polar(HOPPER.R + 0.008, a, rimY + 0.175), 0.0048, M.brass, 8); ball(polar(HOPPER.R + 0.008, a, rimY + 0.186), 0.0095, M.brassBright); }
  }
  // the gong cannon
  const mortarGroup = new THREE.Group(), mortarSlide = new THREE.Group();
  const heavyL = launches.find((l) => l.heavy);
  {
    scene.add(mortarGroup); mortarGroup.add(mortarSlide);
    mortarGroup.position.fromArray(MORTAR.pivot);
    const d = heavyL ? aimVec(heavyL.yaw, heavyL.pitch) : norm([0, 0.4, -1]);
    mortarGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(d));
    const L = MORTAR.barrelL;
    const g = new THREE.CylinderGeometry(0.078, 0.09, L + 0.06, 48, 1, true, Math.PI * 0.5 + 0.9, TAU - 1.8);
    g.rotateX(Math.PI / 2); g.translate(0, 0, (L - 0.06) / 2);
    mesh(g, std({ color: 0x22314f, metalness: 1, roughness: 0.28, side: THREE.DoubleSide }), mortarSlide);
    for (const [z, r, t, m] of [[L, 0.082, 0.014, M.brassBright], [0.30, 0.083, 0.008, M.brass], [0.17, 0.086, 0.008, M.brass], [0.02, 0.092, 0.012, M.brassBright]]) { const o = mesh(new THREE.TorusGeometry(r, t, 12, 56), m, mortarSlide); o.position.z = z; }
    const cap = new THREE.SphereGeometry(0.092, 32, 16, 0, TAU, 0, Math.PI / 2); cap.rotateX(-Math.PI / 2);
    mesh(cap, M.brass, mortarSlide).position.z = -0.06;
    ring([HEAVY_CRADLE[0], HEAVY_CRADLE[1] - 0.048, HEAVY_CRADLE[2]], [0, 1, 0], 0.046, 0.006, M.brassBright, 40);
    for (let i = 0; i < 3; i++) rod(add(HEAVY_CRADLE, [0.04 * Math.cos(i * 2.09), -0.05, 0.04 * Math.sin(i * 2.09)]), add(MORTAR.pivot, [0.05 * Math.cos(i * 2.09), 0.02, 0.05 * Math.sin(i * 2.09)]), 0.006, M.brass, 8);
  }

  // ================================================================ chain elevator and sump
  const chainLinks = Math.floor(ELEVATOR.L / 0.035);
  const linkMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(0.014, 0.03, 0.009, 2, 0.003), M.steelDark, chainLinks * 2);
  const bucketGeo = (() => {
    const cup = new THREE.SphereGeometry(0.034, 18, 10, 0, TAU, Math.PI * 0.56, Math.PI * 0.44);
    const lip = new THREE.TorusGeometry(0.0334, 0.0028, 6, 24); lip.rotateX(Math.PI / 2); lip.translate(0, -0.0062, 0);
    return mergeGeometries([cup.toNonIndexed(), lip.toNonIndexed()]);
  })();
  const bucketMesh = new THREE.InstancedMesh(bucketGeo, std({ color: 0xe3b35e, metalness: 1, roughness: 0.22, side: THREE.DoubleSide }), ELEVATOR.nb);
  linkMesh.castShadow = bucketMesh.castShadow = true;
  linkMesh.frustumCulled = bucketMesh.frustumCulled = false;
  scene.add(linkMesh, bucketMesh);
  const sprockets = [ELEV.yBot, ELEV.yTop].map((y) => {
    const g = gear(ELEVATOR.rs - 0.004, 20, 0.014, M.brassBright);
    const holder = new THREE.Group(); holder.position.fromArray([ELEVATOR.mid[0], y, ELEVATOR.mid[2]]);
    scene.remove(g); g.rotation.x = Math.PI / 2; g.position.z = -0.007; holder.add(g);
    holder.rotation.y = ELEV.az * DEG - Math.PI / 2;
    scene.add(holder);
    return g;
  });
  const elevSide = tangentDir(ELEV.az);
  for (const s of [-1, 1]) {
    const base = mad(ELEVATOR.mid, elevSide, 0.062 * s);
    rod([base[0], 0.0, base[2]], [base[0], ELEV.yTop + 0.06, base[2]], 0.013, M.brass);
    ball([base[0], ELEV.yTop + 0.085, base[2]], 0.026, M.brassBright);
    foot(base, 0.06);
    for (const y of [ELEV.yBot, ELEV.yTop]) rod([base[0], y, base[2]], [ELEVATOR.mid[0], y, ELEVATOR.mid[2]], 0.009, M.chrome);
  }
  for (let y = 0.55; y < ELEV.yTop - 0.2; y += 0.42) {
    const mid = mad(ELEVATOR.mid, radialDir(ELEV.az), 0.015);
    rod(mad([mid[0], y, mid[2]], elevSide, -0.062), mad([mid[0], y, mid[2]], elevSide, 0.062), 0.006, M.brassDark, 8);
  }
  {
    // dump chute: two guide wires under the ball's path into the hopper
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 1; i <= 14; i++) { const p = dumpPoint(i / 14.6); pts.push(mad([p[0], p[1] - 0.026, p[2]], elevSide, 0.021 * s)); }
      pipe(pts, 0.005, M.brassBright, 48);
    }
    const prof = [];
    for (let i = 0; i <= 10; i++) { const r = 0.012 + (SUMP.R - 0.012) * (i / 10); prof.push([r, SUMP.y0 + SUMP.k * r - 0.006]); }
    mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 64), std({ color: 0xc89a4c, metalness: 1, roughness: 0.3, side: THREE.DoubleSide })).position.set(SUMP.cx, 0, SUMP.cz);
    ring([SUMP.cx, SUMP.y0 + SUMP.k * SUMP.R, SUMP.cz], [0, 1, 0], SUMP.R + 0.004, 0.011, M.brassBright, 64);
    lathe([[0, 0], [0.12, 0], [0.11, 0.02], [0.035, 0.05], [0.025, SUMP.y0 - 0.012], [0, SUMP.y0 - 0.012]], M.brassDark, [SUMP.cx, 0, SUMP.cz], 40);
  }

  // ================================================================ rails
  function railPair(path, withPosts, from = 0.035) {
    const L = path.length;
    const sideAt = (s) => {
      const t = path.tangent(s);
      const sd = cross(t, [0, 1, 0]);
      return len(sd) > 0.25 ? norm(sd) : null;
    };
    const n = Math.ceil((L - from) / 0.028) + 1;
    const left = [], right = [];
    let last = [1, 0, 0];
    for (let i = 0; i < n; i++) {
      const s = from + ((L - from) * i) / (n - 1);
      const p = path.at(s);
      last = sideAt(s) || last;
      left.push([p[0] + last[0] * 0.0235, p[1] - 0.0255, p[2] + last[2] * 0.0235]);
      right.push([p[0] - last[0] * 0.0235, p[1] - 0.0255, p[2] - last[2] * 0.0235]);
    }
    pipe(left, 0.0052, M.brassBright, n * 2, 8);
    pipe(right, 0.0052, M.brassBright, n * 2, 8);
    last = [1, 0, 0];
    let k = 0;
    for (let s = from + 0.05; s < L - 0.02; s += 0.125, k++) {
      const p = path.at(s);
      last = sideAt(s) || last;
      const a = [p[0] + last[0] * 0.026, p[1] - 0.031, p[2] + last[2] * 0.026], b = [p[0] - last[0] * 0.026, p[1] - 0.031, p[2] - last[2] * 0.026];
      const mid = [p[0], p[1] - 0.045, p[2]];
      pipe([a, mid, b], 0.0038, M.brassDark, 8, 6);
      if (withPosts && k % 4 === 1 && p[1] > 0.1) { rod([p[0], 0, p[2]], [p[0], p[1] - 0.045, p[2]], 0.005, M.steelDark, 8); lathe([[0, 0], [0.018, 0], [0.006, 0.012], [0, 0.012]], M.brassDark, [p[0], 0, p[2]], 16); }
    }
  }
  for (const r of RAILS) {
    if (r.net === 'cup') continue;
    railPair(r.path, true);
  }
  {
    const end = RAILS.find((r) => r.heavy).path.at(1e9);
    ring([end[0], end[1] - 0.045, end[2]], [0, 1, 0], 0.062, 0.009, M.brassBright, 40);
    rod([end[0], 0, end[2]], [end[0], end[1] - 0.07, end[2]], 0.012, M.brassDark);
  }

  // ================================================================ catch nets
  const netTex = TEX.netting();
  for (const n of NETS) {
    if (n.cup) continue;
    const rings = 20, segs = 96;
    const pos = [], uv = [], idx = [];
    const hole = n.throatR * 0.9;
    for (let i = 0; i <= rings; i++) {
      const rho = lerp(Math.max(hole / n.halfR, 0.05), 1, i / rings);
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * TAU, c = Math.cos(a), s = Math.sin(a);
        const u = rho * Math.sign(c) * Math.pow(Math.abs(c), 2 / 3), w = rho * Math.sign(s) * Math.pow(Math.abs(s), 2 / 3);
        const p = netPoint(n, u, w);
        pos.push(p[0], p[1] - 0.003, p[2]);
        const r = Math.hypot(p[0], p[2]), az = Math.atan2(p[0], p[2]);
        uv.push((r + (az - n.psi) * n.rc) / 0.085, (r - (az - n.psi) * n.rc) / 0.085);
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const nm = std({ color: 0x4f3d26, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.5, alphaMap: netTex, alphaTest: 0.46, side: THREE.DoubleSide });
    mesh(g, nm).castShadow = false;
    // rim tube, ribs, legs and the throat ferrule
    const rim = [];
    for (let j = 0; j <= 120; j++) {
      const a = (j / 120) * TAU, c = Math.cos(a), s = Math.sin(a);
      rim.push(netPoint(n, Math.sign(c) * Math.pow(Math.abs(c), 2 / 3), Math.sign(s) * Math.pow(Math.abs(s), 2 / 3)));
    }
    pipe(rim, 0.0095, M.brassDark, 240, 8);
    const th = polar(n.rc, n.psiDeg, n.yThroat - 0.004);
    ring(th, [0, 1, 0], n.throatR * 0.95, 0.007, M.brass, 40);
    for (const [u, w] of [[0.72, 0.9], [0.72, -0.9], [-0.75, 0.9], [-0.75, -0.9]]) {
      const p = netPoint(n, u, w);
      rod([p[0], 0, p[2]], [p[0], p[1] - 0.008, p[2]], 0.008, M.steelDark, 8);
      ball([p[0], p[1] - 0.002, p[2]], 0.014, M.brass);
      foot(p, 0.032);
    }
  }

  // ================================================================ marimba
  const flexers = [];
  function barGeometry(L, thick, width, arch) {
    const nx = 36;
    const section = (x) => {
      const e = 2 * x / L;
      const under = -thick / 2 + arch * thick * Math.max(0, 1 - (e * e) / 0.62) ** 1.4;
      const w = width / 2, r = Math.min(0.0045, thick * 0.3), top = thick / 2;
      const pts = [];
      const corner = (cz, cy, a0) => { for (let k = 0; k <= 3; k++) { const a = a0 + (k / 3) * (Math.PI / 2); pts.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
      corner(w - r, top - r, 0); corner(-w + r, top - r, Math.PI / 2); corner(-w + r, under + r, Math.PI); corner(w - r, under + r, 1.5 * Math.PI);
      pts.push(pts[0]);
      return pts;
    };
    const pos = [], uv = [], idx = [];
    const m = section(0).length;
    for (let i = 0; i <= nx; i++) {
      const x = -L / 2 + (L * i) / nx;
      section(x).forEach(([z, y], j) => { pos.push(x, y, z); uv.push(i / nx, (j / (m - 1)) * 2.2); });
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    // end caps
    for (const [i, flip] of [[0, true], [nx, false]]) {
      const base = pos.length / 3;
      const sec = section(-L / 2 + (L * i) / nx);
      for (const [z, y] of sec) { pos.push(-L / 2 + (L * i) / nx, y, z); uv.push(z / width * 0.2, y / thick * 0.2); }
      for (let j = 1; j < sec.length - 2; j++) idx.push(base, base + (flip ? j + 1 : j), base + (flip ? j : j + 1));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const flat = g.toNonIndexed();
    const sm = g.clone(); sm.computeVertexNormals();
    return sm;
  }
  const beamShape1 = (x) => {
    const b = 4.73004, s = (Math.cosh(b) - Math.cos(b)) / (Math.sinh(b) - Math.sin(b));
    const f = (q) => Math.cosh(b * q) + Math.cos(b * q) - s * (Math.sinh(b * q) + Math.sin(b * q));
    return f(x) / -f(0.5);
  };
  function barElement(el, mat, thick, width, arch, ringHz, ringAmp) {
    const c = colliders[el.coll];
    const L = c.h[0] * 2;
    const g = barGeometry(L, thick, width, arch);
    const m = mesh(g, mat);
    const basis = new THREE.Matrix4().makeBasis(v3(c.ax), v3(c.ay), v3(c.az));
    m.quaternion.setFromRotationMatrix(basis);
    m.position.fromArray(c.c);
    m.userData.key = el.key;
    pickables.push(m);
    const base = Float32Array.from(g.attributes.position.array);
    const shape = new Float32Array(base.length / 3);
    for (let i = 0; i < shape.length; i++) shape[i] = beamShape1(clamp(base[i * 3] / L + 0.5, 0, 1));
    flexers.push({ m, g, base, shape, coll: el.coll, bent: 0, ringHz, ringAmp, mat });
    // nodal supports
    for (const s of [-0.276, 0.276]) {
      const p = mad(mad(c.c, c.ax, s * L), c.ay, -thick / 2 - 0.007);
      rod(mad(p, c.ay, -0.014), mad(p, c.ay, 0.008), 0.0065, M.rubber, 10);
    }
  }
  const woods = [TEX.rosewood(11), TEX.rosewood(23), TEX.rosewood(37), TEX.rosewood(51)];
  elements.filter((e) => e.inst === 'marimba').forEach((el, i) => {
    const mat = rippled(phys({ map: woods[i % 4], roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.18, color: 0xffffff, envMapIntensity: 0.8 }));
    barElement(el, mat, MARIMBA.thick, MARIMBA.width, 0.46, 19 + (i % 3) * 2.3, 0.0038);
    // quarter-wave resonator under the bar
    const res = colliders.find((c) => c.name === 'res:' + el.pitch);
    const a = res.a, b = res.b;
    const g = new THREE.CylinderGeometry(0.0255, 0.0255, a[1] - b[1], 28, 1, true);
    stat(g, std({ color: 0xd9a955, metalness: 1, roughness: 0.19, side: THREE.DoubleSide }), matrixAt([a[0], (a[1] + b[1]) / 2, a[2]]));
    ring(a, [0, 1, 0], 0.0262, 0.0038, M.brassBright, 28);
    ring(b, [0, 1, 0], 0.0262, 0.0045, M.brassDark, 28);
    lathe([[0, -0.012], [0.015, -0.009], [0.0258, 0]], M.brassDark, b, 28);
  });
  marimbaBeams.forEach((pts) => {
    const all = [pts[0], ...pts, pts[pts.length - 1]];
    pipe(pts, 0.0115, M.ebony, 90, 10);
    for (const p of [pts[0], pts[pts.length - 1]]) { ball(p, 0.019, M.brassBright); }
  });
  for (const i of [0, marimbaBeams[0].length - 1]) {
    const a = marimbaBeams[0][i], b = marimbaBeams[1][i];
    rod(a, b, 0.012, M.brass);
    for (const p of [a, b]) {
      const out = norm([p[0], 0, p[2]]);
      const side = i === 0 ? -1 : 1;
      const f = [p[0] + side * 0.1 * out[2], 0, p[2] - side * 0.1 * out[0]];
      pipe([p, [lerp(p[0], f[0], 0.7), p[1] * 0.55, lerp(p[2], f[2], 0.7)], [f[0], 0.02, f[2]]], 0.014, M.brass, 30, 10);
      foot(f, 0.04);
    }
  }

  // ================================================================ drums
  const heads = [];
  const headTex = TEX.drumhead();
  function drumVisual(el) {
    const kick = el.inst === 'kick', snare = el.inst === 'snare';
    const R = el.R, n = el.n, depth = el.depth;
    const e1 = el.e1, e2 = el.e2;
    const basis = new THREE.Matrix4().makeBasis(v3(e1), v3(n), v3(mul(e2, -1)));
    const q = new THREE.Quaternion().setFromRotationMatrix(basis);
    const rings = 34, segs = 72;
    const pos = [0, 0.004, 0], uv = [0.5, 0.5], idx = [];
    for (let i = 1; i <= rings; i++) for (let j = 0; j < segs; j++) {
      const r = (i / rings) * R, a = (j / segs) * TAU;
      pos.push(Math.cos(a) * r, 0.004, Math.sin(a) * r);
      uv.push(0.5 + (Math.cos(a) * i) / rings / 2, 0.5 + (Math.sin(a) * i) / rings / 2);
    }
    for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
    for (let i = 1; i < rings; i++) for (let j = 0; j < segs; j++) {
      const a = 1 + (i - 1) * segs + j, b = 1 + (i - 1) * segs + ((j + 1) % segs), c = a + segs, d = b + segs;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
    g.setIndex(idx); g.computeVertexNormals();
    const mat = rippled(phys({ map: headTex, vertexColors: true, roughness: 0.58, clearcoat: 0.16, clearcoatRoughness: 0.34, color: kick ? 0x968c7a : 0xb2a896, envMapIntensity: 0.65 }));
    // flesh hoop: closes the seam between the membrane and the shell
    stat(new THREE.LatheGeometry([[R - 0.0005, 0.0036], [R + 0.004, 0.0032], [R + 0.0072, -0.001], [R + 0.0068, -0.012]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 96), snare ? M.chrome : M.brass, matrixAt(el.c, q));
    const m = mesh(g, mat);
    m.quaternion.copy(q); m.position.fromArray(el.c); m.userData.key = el.key; pickables.push(m);
    heads.push({ el, m, g, base: Float32Array.from(pos), mat, dirty: false });
    const shellMat = snare ? M.chrome : kick ? M.lacquerBlack : M.lacquer;
    stat(new THREE.CylinderGeometry(R + 0.006, R + 0.006, depth, 72, 1, true), shellMat, matrixAt(mad(el.c, n, -depth / 2 - 0.004), q));
    stat(new THREE.CircleGeometry(R, 56), M.black, matrixAt(mad(el.c, n, -depth - 0.004), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(mul(n, -1)))));
    for (const d of [-0.008, -depth + 0.006]) ring(mad(el.c, n, d), n, R + 0.0095, 0.0072, M.chrome, 96);
    ring(mad(el.c, n, -depth * 0.5), n, R + 0.0075, 0.0028, M.brassBright, 96);
    const lugs = kick ? 12 : 8;
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * TAU + 0.3;
      const radial = add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a)));
      const base = mad(el.c, radial, R + 0.02);
      rod(mad(base, n, -0.01), mad(base, n, -depth * 0.46), 0.0042, M.chrome, 8);
      ball(mad(base, n, -0.008), 0.0085, M.chrome);
      rod(mad(mad(el.c, radial, R + 0.013), n, -depth * 0.42), mad(mad(el.c, radial, R + 0.013), n, -depth * 0.72), 0.0095, M.brassBright, 10);
    }
    const under = mad(el.c, n, -depth * 0.62);
    if (kick) {
      for (const s of [-1, 1]) { const p = mad(under, e1, s * (R + 0.01)); const f = [p[0] + e1[0] * s * 0.09, 0, p[2] + e1[2] * s * 0.09]; rod(p, f, 0.014, M.chrome); foot(f, 0.034); }
    } else {
      const hub = [under[0], under[1] - R * 0.5, under[2]];
      rod([hub[0], 0.28, hub[2]], hub, 0.017, M.chrome);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + el.psi * DEG;
        const rim = mad(under, add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), R * 0.86);
        rod(hub, rim, 0.0085, M.chrome, 8);
        const f = [hub[0] + Math.sin(a) * 0.17, 0, hub[2] + Math.cos(a) * 0.17];
        rod([hub[0], 0.3, hub[2]], f, 0.0095, M.chrome, 8); foot(f, 0.028);
      }
    }
  }
  drums.forEach(drumVisual);

  // ================================================================ cymbals
  const brass2 = TEX.latheRings(61, [208, 163, 84]);
  const platters = [];
  function cymbalGeo(R, drop = 0.0) {
    const prof = [];
    for (let i = 0; i <= 40; i++) {
      const f = i / 40, r = f * R;
      let y;
      if (f < 0.2) y = 0.004 + 0.020 * Math.cos((f / 0.2) * Math.PI * 0.5) ** 1.3;
      else y = 0.0042 - 0.0075 * smooth(0.82, 1, f);
      prof.push(new THREE.Vector2(Math.max(r, 0.0005), y - drop));
    }
    const g = new THREE.LatheGeometry(prof, 96);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * R), 0.5 + p.getZ(i) / (2 * R));
    return g;
  }
  cymbals.forEach((el) => {
    const mat = rippled(std({ map: brass2.map, bumpMap: brass2.bump, bumpScale: 0.35, roughnessMap: brass2.rough, roughness: 0.55, metalness: 1, color: 0xffffff, side: THREE.DoubleSide }));
    const basis = new THREE.Matrix4().makeBasis(v3(el.e1), v3(el.n), v3(mul(el.e2, -1)));
    const baseQ = new THREE.Quaternion().setFromRotationMatrix(basis);
    const pivot = new THREE.Group(); scene.add(pivot);
    const tilt = new THREE.Group(); tilt.quaternion.copy(baseQ); pivot.add(tilt);
    const g = cymbalGeo(el.R);
    // the lathe winds with its outer face downward at the bell; double sided material covers both
    const m = mesh(g, mat, tilt); m.userData.key = el.key; pickables.push(m);
    const nut = mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.03, 18), M.chrome, tilt); nut.position.y = 0.036;
    const felt = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 24), M.leather, tilt); felt.position.y = 0.026;
    platters.push({ el, pivot, g, base: Float32Array.from(g.attributes.position.array), mat, dirty: false });
    const c = el.c;
    if (el.inst === 'hat') {
      const lower = new THREE.Group(); lower.quaternion.copy(baseQ); lower.position.fromArray(mad(c, el.n, -0.03)); scene.add(lower);
      const lm = mesh(cymbalGeo(el.R), std({ map: brass2.map, roughness: 0.4, metalness: 1, side: THREE.DoubleSide }), lower); lm.rotation.x = Math.PI; lm.position.y = 0.008;
    }
    rod([c[0], 0.25, c[2]], [c[0], c[1] - 0.075, c[2]], 0.012, M.chrome);
    rod([c[0], c[1] - 0.08, c[2]], mad(c, el.n, -0.02), 0.0065, M.chrome, 10);
    ball([c[0], c[1] - 0.08, c[2]], 0.02, M.brassBright);
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; const f = [c[0] + Math.sin(a) * 0.21, 0, c[2] + Math.cos(a) * 0.21]; rod([c[0], 0.34, c[2]], f, 0.009, M.chrome, 8); foot(f, 0.03); }
  });

  // ================================================================ tubular bells
  const bellGroups = [];
  elements.filter((e) => e.inst === 'bell').forEach((el) => {
    const P = pendulums[el.pend];
    const g = new THREE.Group(); scene.add(g);
    const mat = rippled(std({ color: 0xf2cd82, metalness: 1, roughness: 0.13 }));
    const rel = (p) => sub(p, P.pivot);
    const top = rel(el.top), bot = rel(el.bot);
    const tubeM = mesh(new THREE.CylinderGeometry(BELLS.rr, BELLS.rr, el.L, 40, 1, true), mat, g);
    tubeM.position.fromArray([0, (top[1] + bot[1]) / 2, 0]);
    tubeM.userData.key = el.key; pickables.push(tubeM);
    const capM = mesh(new THREE.CylinderGeometry(BELLS.rr + 0.0045, BELLS.rr + 0.0045, 0.03, 40), M.brassDark, g); capM.position.y = top[1] - 0.012;
    const lid = mesh(new THREE.SphereGeometry(BELLS.rr, 28, 12, 0, TAU, 0, Math.PI / 2), M.brassBright, g); lid.position.y = top[1] + 0.002; lid.scale.y = 0.45;
    for (const dy of [0.2, el.L - 0.04]) { const r = mesh(new THREE.TorusGeometry(BELLS.rr + 0.0012, 0.0028, 8, 40), M.brass, g); r.rotation.x = Math.PI / 2; r.position.y = top[1] - dy; }
    const dark = mesh(new THREE.CircleGeometry(BELLS.rr * 0.9, 24), M.black, g, false); dark.rotation.x = Math.PI / 2; dark.position.y = bot[1] + 0.004;
    const cordLen = -top[1] - 0.012;
    for (const s of [-1, 1]) {
      const cm = mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 1, 6), M.cord, g, false);
      orient(cm, [0, 0, 0], [s * 0.012, top[1] + 0.012, 0]);
      cm.scale.y = Math.hypot(0.012, cordLen);
    }
    bellGroups.push({ el, g, P, mat });
    ball([el.top[0], P.pivot[1] + 0.012, el.top[2]], 0.012, M.brassBright);
  });
  pipe(bellFrame.arc, 0.022, M.brass, 90, 14);
  pipe(bellFrame.arc.map((p) => [p[0], p[1] + 0.07, p[2]]), 0.009, M.brassDark, 90, 8);
  bellFrame.arc.forEach((p, i) => { if (i % 2 === 0) rod(p, [p[0], p[1] + 0.07, p[2]], 0.006, M.brass, 8); });
  bellFrame.posts.forEach(([a, b]) => {
    rod(a, b, 0.026, M.brass, 20);
    for (const y of [0.35, 1.2, 2.2]) ring([lerp(a[0], b[0], y / b[1]), y, lerp(a[2], b[2], y / b[1])], [0, 1, 0], 0.029, 0.007, M.brassBright, 28);
    lathe([[0, 0], [0.03, 0], [0.04, 0.03], [0.016, 0.06], [0.03, 0.09], [0, 0.12]], M.brassBright, [b[0], b[1] + 0.02, b[2]], 28);
    foot(a, 0.09);
  });

  // ================================================================ zither
  const strings = [];
  {
    const along = radialDir(ZITHER.psi);
    elements.filter((e) => e.inst === 'string').forEach((el, j) => {
      const mat = rippled(std({ color: j % 3 === 0 ? 0xd98d4e : 0xe8dcc0, metalness: 1, roughness: 0.22 }));
      const r = 0.0034 - j * 0.00013;
      const make = (material) => {
        const g = new THREE.CylinderGeometry(r, r, 1, 8, 48, true);
        const m = new THREE.Mesh(g, material);
        m.frustumCulled = false; (material.transparent ? fxScene : scene).add(m);
        return { g, m, base: Float32Array.from(g.attributes.position.array) };
      };
      const main = make(mat);
      const ghost = () => make(fxDepthTested(new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending })));
      const gh = [ghost(), ghost()];
      main.m.castShadow = true;
      main.m.userData.key = el.key; pickables.push(main.m);
      strings.push({ el, main, gh, mat });
      // tuning pins and bridge pins
      for (const [p, s] of [[el.a, -1], [el.b, 1]]) {
        const q = mad(p, along, s * 0.025);
        rod([q[0], q[1] - 0.012, q[2]], [q[0], q[1] + 0.022, q[2]], 0.0055, M.chrome, 10);
        rod(q, p, r, M.chrome, 6);
      }
    });
    pipe(zitherFrame.inner, 0.0125, M.ebony, 120, 12);
    pipe(zitherFrame.outer, 0.0125, M.ebony, 120, 12);
    pipe(zitherFrame.inner.map((p) => [p[0], p[1] - 0.016, p[2]]), 0.0045, M.brassBright, 120, 8);
    pipe(zitherFrame.outer.map((p) => [p[0], p[1] - 0.016, p[2]]), 0.0045, M.brassBright, 120, 8);
    zitherFrame.ends.forEach(([a, b]) => { rod(a, b, 0.016, M.brass, 16); ball(a, 0.024, M.brassBright); ball(b, 0.024, M.brassBright); });
    zitherFrame.posts.forEach(([a, b]) => { rod(a, b, 0.015, M.brass); foot(a, 0.05); });
  }

  // ================================================================ steel tongue drum
  const tongues = [];
  let tongueMat;
  {
    const g = TONGUE.geo;
    const basis = new THREE.Matrix4().makeBasis(v3(g.e1), v3(g.n), v3(mul(g.e2, -1)));
    const q = new THREE.Quaternion().setFromRotationMatrix(basis);
    tongueMat = rippled(phys({ color: 0x1d4152, metalness: 0.85, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide }));
    const R = TONGUE.R;
    const prof = [[0.0005, 0.010], [R * 0.9, 0.010], [R * 0.975, 0.006], [R, -0.012], [R * 0.985, -0.05], [R * 0.9, -0.1], [R * 0.66, -0.14], [0.05, -0.152], [0.0005, -0.152]];
    const body = mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 96), tongueMat);
    body.quaternion.copy(q); body.position.fromArray(g.c); body.userData.tongue = true; pickables.push(body);
    ring(mad(g.c, g.n, -0.006), g.n, R + 0.001, 0.006, M.brassBright, 96);
    ring(mad(g.c, g.n, 0.0102), g.n, 0.028, 0.0028, M.brass, 40);
    const holder = new THREE.Group(); holder.quaternion.copy(q); holder.position.fromArray(g.c); scene.add(holder);
    elements.filter((e) => e.inst === 'tongue').forEach((el, i) => {
      const [x, y, ang] = g.centres[i];
      // tongue frame: local x points from the hinge (near the rim) toward the free tip
      const w = 0.062 - i * 0.002, l = 0.118 - (el.freq - 200) * 0.00005;
      const shape = new THREE.Shape();
      shape.moveTo(0, -w / 2); shape.lineTo(l - w / 2, -w / 2); shape.absarc(l - w / 2, 0, w / 2, -Math.PI / 2, Math.PI / 2, false); shape.lineTo(0, w / 2); shape.closePath();
      const tg = new THREE.ExtrudeGeometry(shape, { depth: 0.0008, bevelEnabled: false, curveSegments: 20 });
      tg.rotateX(-Math.PI / 2);
      const hinge = new THREE.Group();
      const ca = Math.atan2(y, x);
      const hr = TONGUE.ring + l * 0.55;
      hinge.position.set(Math.cos(ca) * hr, 0.0102, -Math.sin(ca) * hr);
      hinge.rotation.y = ca + Math.PI;
      holder.add(hinge);
      const flap = new THREE.Group(); hinge.add(flap);
      mesh(tg, tongueMat, flap, false);
      const pts = shape.getPoints(30).map((p) => new THREE.Vector3(p.x, 0.0012, -p.y));
      const slot = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, -1)), 90, 0.0024, 6, false);
      mesh(slot, M.black, flap, false);
      const dotM = mesh(new THREE.CircleGeometry(0.007, 20), M.brassBright, flap, false); dotM.rotation.x = -Math.PI / 2; dotM.position.set(l * 0.72, 0.0014, 0);
      tongues.push({ el, flap });
    });
    const c = g.c;
    rod([c[0], 0, c[2]], [c[0], c[1] - 0.15, c[2]], 0.024, M.brass, 20);
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 1; const f = [c[0] + Math.sin(a) * 0.2, 0, c[2] + Math.cos(a) * 0.2]; rod([c[0], 0.3, c[2]], f, 0.012, M.brass, 10); foot(f, 0.032); }
    ring([c[0], c[1] - 0.17, c[2]], [0, 1, 0], 0.06, 0.01, M.brassBright, 40);
  }

  // ================================================================ spiral staircase
  {
    const bars = elements.filter((e) => e.inst === 'glock');
    const under = [[], []];
    bars.forEach((el, i) => {
      const mat = rippled(std({ color: 0xcdd6e4, metalness: 1, roughness: 0.2, roughnessMap: null }));
      const c = colliders[el.coll];
      barElement(el, mat, STAIR.thick, STAIR.width, 0.0, 23 + (i % 4) * 2, 0.0016);
      for (const s of [0, 1]) under[s].push(mad(mad(c.c, c.ax, (s ? 0.276 : -0.276) * c.h[0] * 2), c.ay, -STAIR.thick / 2 - 0.024));
      ball(mad(mad(c.c, c.ax, 0.4 * c.h[0] * 2), c.ay, 0.004), 0.0052, M.brassBright);
      ball(mad(mad(c.c, c.ax, -0.4 * c.h[0] * 2), c.ay, 0.004), 0.0052, M.brassBright);
    });
    if (bars.length) {
      for (const line of under) {
        pipe(line, 0.0095, M.brass, 120, 10);
        line.forEach((p, i) => { if (i % 4 === 1 || i === line.length - 1) { rod([p[0], 0, p[2]], p, 0.009, M.brassDark, 10); foot(p, 0.03); ring([p[0], p[1] * 0.5, p[2]], [0, 1, 0], 0.012, 0.004, M.brassBright, 20); } });
      }
      under[0].forEach((p, i) => rod(p, under[1][i], 0.0055, M.brassDark, 8));
    }
  }
  // catch cup, chute and escapement gate
  const gateFlap = new THREE.Group();
  {
    const pos = [], idx = [];
    const rings = 10, segs = 48;
    for (let i = 0; i <= rings; i++) {
      const rho = lerp(0.2, 1, i / rings);
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * TAU, c = Math.cos(a), s = Math.sin(a);
        const p = netPoint(CUP, rho * Math.sign(c) * Math.pow(Math.abs(c), 2 / 3), rho * Math.sign(s) * Math.pow(Math.abs(s), 2 / 3));
        pos.push(p[0], p[1] - 0.004, p[2]);
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    mesh(g, std({ color: 0xd6a552, metalness: 1, roughness: 0.28, side: THREE.DoubleSide }));
    const rim = [];
    for (let j = 0; j <= 60; j++) { const a = (j / 60) * TAU, c = Math.cos(a), s = Math.sin(a); rim.push(netPoint(CUP, Math.sign(c) * Math.pow(Math.abs(c), 2 / 3), Math.sign(s) * Math.pow(Math.abs(s), 2 / 3))); }
    pipe(rim, 0.0085, M.brassBright, 120, 8);
    const cp = polar(CUP.rc + 0.14, CUP.psiDeg, 0);
    rod(cp, [cp[0], CUP.yRim - 0.02, cp[2]], 0.012, M.brassDark, 10); foot(cp, 0.045);
    rod([cp[0], CUP.yRim - 0.04, cp[2]], polar(CUP.rc + 0.05, CUP.psiDeg, CUP.yThroat - 0.01), 0.008, M.brass, 10);
    // brackets that visibly carry the feed chute and the escapement gate off the cup post
    for (const s of [0.13, ESCAPE.chute.length - 0.004]) {
      const q = ESCAPE.chute.at(s);
      const under = [q[0], q[1] - 0.05, q[2]];
      rod([cp[0], under[1] - 0.07, cp[2]], under, 0.0065, M.brass, 8);
      ball(under, 0.011, M.brassBright);
    }
    ring([cp[0], ESCAPE.gate[1] - 0.12, cp[2]], [0, 1, 0], 0.016, 0.005, M.brassBright, 24);
    railPair(ESCAPE.chute, false, 0.03);
    const side = norm(cross(ESCAPE.dir, [0, 1, 0]));
    for (const s of [-1, 1]) rod(mad([ESCAPE.gate[0], ESCAPE.gate[1] - 0.0255, ESCAPE.gate[2]], side, 0.0235 * s), mad([ESCAPE.lip[0], ESCAPE.lip[1] - 0.0255, ESCAPE.lip[2]], side, 0.0235 * s), 0.0052, M.brassBright, 8);
    scene.add(gateFlap);
    const gp = mad(ESCAPE.gate, ESCAPE.dir, BALL_R + 0.005);
    gateFlap.position.set(gp[0], gp[1] + 0.032, gp[2]);
    gateFlap.rotation.y = Math.atan2(ESCAPE.dir[0], ESCAPE.dir[2]);
    const leaf = mesh(new RoundedBoxGeometry(0.07, 0.056, 0.006, 2, 0.002), M.blued, gateFlap); leaf.position.y = -0.028;
    const axle = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.09, 10), M.brassBright, gateFlap); axle.rotation.z = Math.PI / 2;
  }

  // ================================================================ the gong
  let gongRig;
  {
    const skin = TEX.gongSkin();
    const mat = rippled(std({ map: skin.map, normalMap: skin.normal, normalScale: new THREE.Vector2(1.1, 1.1), roughnessMap: skin.rough, metalness: 1, roughness: 0.62, color: new THREE.Color(1.15, 1.1, 1.02), envMapIntensity: 1.7 }));
    const R = GONG.R;
    const prof = [];
    for (let i = 0; i <= 44; i++) { const f = i / 44; prof.push([Math.max(0.0005, f * R * 0.955), 0.0135 + (f < 0.1 ? 0.001 * Math.cos((f / 0.1) * 1.571) : 0) + 0.002 * Math.exp(-(((f - 0.64) / 0.03) ** 2))]); }
    prof.push([R * 0.98, 0.012], [R, 0.0], [R * 1.004, -0.03], [R * 0.992, -0.055]);
    const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 144);
    const gp = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < gp.count; i++) uv.setXY(i, 0.5 + gp.getX(i) / (2 * R), 0.5 - gp.getZ(i) / (2 * R));
    const geo = GONG.geo;
    const rig = new THREE.Group(); scene.add(rig);
    const body = new THREE.Group(); rig.add(body);
    const e1 = geo.e1, n = geo.n;
    const basis = new THREE.Matrix4().makeBasis(v3(e1), v3(n), v3(cross(e1, n)));
    body.quaternion.setFromRotationMatrix(basis);
    body.position.fromArray(sub(geo.c, geo.pivot));
    mat.side = THREE.DoubleSide;
    // normals computed the same way before and after the first strike, so any frame renders identically
    g.computeVertexNormals();
    const m = mesh(g, mat, body); m.userData.key = 'gong'; pickables.push(m);
    const trim = mesh(new THREE.TorusGeometry(R * 1.0, 0.012, 12, 160), std({ color: 0x8a5f2a, metalness: 1, roughness: 0.28 }), body); trim.rotation.x = Math.PI / 2; trim.position.y = -0.012;
    for (const s of [-1, 1]) {
      const a = add(sub(geo.c, geo.pivot), add(mul(e1, s * R * 0.42), [0, R * 0.9, 0]));
      const cm = mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 8), M.cord, rig);
      const b = mul(e1, s * 0.27); b[1] = 0.06;
      orient(cm, a, b); cm.scale.y = len(sub(a, b));
    }
    gongRig = { rig, g, base: Float32Array.from(gp.array), mat, dirty: false };
    const [pa, pb] = GONG.frame.beam;
    rod(pa, pb, 0.04, M.ebony, 20);
    rod([pa[0], pa[1] - 0.1, pa[2]], [pb[0], pb[1] - 0.1, pb[2]], 0.011, M.brass, 10);
    for (const [a, b] of GONG.frame.posts) {
      rod(a, b, 0.036, M.ebony, 20);
      for (const y of [0.12, 0.9, 1.9, 2.72]) ring([a[0], y, a[2]], [0, 1, 0], 0.039, 0.009, M.brassBright, 28);
      lathe([[0, 0], [0.04, 0], [0.058, 0.045], [0.02, 0.09], [0.036, 0.13], [0, 0.19]], M.brassBright, [b[0], b[1] + 0.02, b[2]], 32);
      const t = tangentDir(GONG.psi), back = radialDir(GONG.psi);
      for (const s of [-1, 1]) { const f = mad([a[0], 0, a[2]], back, s * 0.28); rod([a[0], 0.42, a[2]], f, 0.018, M.brass, 10); foot(f, 0.05); }
    }
  }

  // ================================================================ balls
  const scuffs = TEX.ballScuffs();
  const ballMat = std({ color: 0xe9edf2, metalness: 1, roughness: 0.22, roughnessMap: scuffs });
  const N = machine.N;
  const ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 36, 24), ballMat, N - 1);
  ballMesh.castShadow = true; ballMesh.receiveShadow = true; ballMesh.frustumCulled = false;
  scene.add(ballMesh);
  const heavyGroup = new THREE.Group(); scene.add(heavyGroup);
  {
    mesh(new THREE.SphereGeometry(HEAVY_R, 48, 32), std({ color: 0x9aa6bd, metalness: 1, roughness: 0.2, roughnessMap: scuffs }), heavyGroup);
    for (const r of [0, Math.PI / 2]) { const t = mesh(new THREE.TorusGeometry(HEAVY_R * 0.992, 0.0036, 8, 72), M.brassBright, heavyGroup); t.rotation.x = Math.PI / 2; t.rotation.y = r; }
  }
  const extraBalls = [];
  const extraMesh = new THREE.InstancedMesh(ballMesh.geometry, ballMat, 24);
  extraMesh.castShadow = true; extraMesh.frustumCulled = false; extraMesh.count = 0; scene.add(extraMesh);

  // motion streaks give fast balls the blur a film shutter would
  const streakGeo = new THREE.CylinderGeometry(1, 0.35, 1, 14, 1, true); streakGeo.translate(0, -0.5, 0);
  {
    const a = new Float32Array(streakGeo.attributes.position.count);
    for (let i = 0; i < a.length; i++) a[i] = 1 + streakGeo.attributes.position.getY(i);
    streakGeo.setAttribute('aFade', new THREE.BufferAttribute(a, 1));
  }
  const streakMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute float aFade; varying float vF; varying vec3 vN; varying vec3 vV; void main(){ vF=aFade; vec4 mv = modelViewMatrix*instanceMatrix*vec4(position,1.0); vN = normalize(normalMatrix*mat3(instanceMatrix)*normal); vV=-mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform float uK; varying float vF; varying vec3 vN; varying vec3 vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(0.55,0.58,0.64)*uK, 0.30*vF*vF*f*f); }',
    uniforms: { uK: { value: 0.5 } },
  });
  const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, 96);
  fxDepthTested(streakMat);
  streakMesh.frustumCulled = false; fxScene.add(streakMesh);

  // ================================================================ effects
  const glintTex = TEX.glintSprite();
  const glints = [];
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffffff }));
    fxDepthTested(s.material);
    s.visible = false; fxScene.add(s); glints.push(s);
  }
  // dust and air puffs: camera-facing quads (real triangles, so repeated renders are bit-identical;
  // GL point sprites are emulated on D3D11 and did not blend reproducibly)
  const MAXP = 4000;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(MAXP * 12), pInfo = new Float32Array(MAXP * 8), pCorner = new Float32Array(MAXP * 8), pIndex = new Uint32Array(MAXP * 6);
  for (let i = 0; i < MAXP; i++) {
    pCorner.set([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], i * 8);
    pIndex.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aInfo', new THREE.BufferAttribute(pInfo, 2));
  pGeo.setAttribute('aCorner', new THREE.BufferAttribute(pCorner, 2));
  pGeo.setIndex(new THREE.BufferAttribute(pIndex, 1));
  // Drawn in their own single-sample pass after the MSAA resolve, depth-tested by hand against the scene's
  // depth texture (soft edges where they meet surfaces). Heavy overlapping alpha blending inside the
  // multisampled half-float target was not bit-reproducible, and renderAt() must be.
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    uniforms: { uScale: { value: 1000 }, uColor: { value: new THREE.Color(0.8, 0.7, 0.56) }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.04 }, uFar: { value: 60 } },
    vertexShader: 'attribute vec2 aInfo; attribute vec2 aCorner; uniform float uScale; varying float vA; varying vec2 vD; varying float vZ; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); float z = max(-mv.z,0.05); float px = aInfo.x*uScale/z; vA = aInfo.y * min(1.0, 90.0/max(px,1.0)); vD = aCorner; vZ = z; mv.xy += aCorner * (clamp(px, 1.0, 160.0)*z/uScale); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear, uFar; varying float vA; varying vec2 vD; varying float vZ; void main(){ float d = texture2D(tDepth, gl_FragCoord.xy/uRes).x; float zs = (uNear*uFar)/(uFar - d*(uFar-uNear)); float soft = clamp((zs - vZ)/0.025 + 0.35, 0.0, 1.0); float a = smoothstep(0.5,0.05,length(vD)) * soft; if (a <= 0.001) discard; gl_FragColor = vec4(uColor, a*vA); }',
  });
  const puffs = new THREE.Mesh(pGeo, pMat); puffs.frustumCulled = false;
  fxScene.add(puffs);

  const fxEvents = machine.events.map((e, i) => ({ e, i })).filter(({ e }) => (e.type === 'hit' && (e.tuned || (e.mat === 'net' && e.vn > 1.2))) || e.type === 'launch' || (e.type === 'ballball' && e.vn > 0.5));
  const fxT = fxEvents.map((x) => x.e.t);
  function eventsBetween(a, b) {
    let lo = 0, hi = fxT.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (fxT[m] < a) lo = m + 1; else hi = m; }
    const out = [];
    for (let i = lo; i < fxT.length && fxT[i] <= b; i++) out.push(fxEvents[i]);
    return out;
  }
  function drawEffects(t, level) {
    let gi = 0, pc = 0;
    const list = eventsBetween(t - 1.4, t);
    for (const x of extraHits) if (x.t <= t && x.t > t - 1.4) list.push({ e: x, i: 77777 });
    for (let q = list.length - 1; q >= 0; q--) {
      const { e, i } = list[q];
      const age = t - e.t;
      const isHit = e.type === 'hit' && e.tuned;
      const inst = isHit && e.el >= 0 ? elements[e.el].inst : null;
      if (gi < glints.length && ((isHit && age < 0.2) || (e.type === 'ballball' && age < 0.08))) {
        const s = glints[gi++];
        const strength = clamp(e.vn / 4, 0.2, 1.5) * (inst === 'gong' ? 2.6 : 1);
        const n = e.n || [0, 1, 0];
        s.visible = true;
        s.position.set(e.p[0] + n[0] * 0.012, e.p[1] + n[1] * 0.012, e.p[2] + n[2] * 0.012);
        const size = (0.07 + 0.09 * strength) * (0.65 + 0.35 * Math.exp(-age / 0.03));
        s.scale.set(size, size, 1);
        const k = (isHit ? 3.4 : 1.2) * strength * Math.exp(-age / 0.05);
        s.material.color.setRGB(k, k * 0.82, k * 0.58);
        s.material.rotation = (i % 7) * 0.23 - 0.6;
      }
      let count = 0, kind = 0;
      if (e.type === 'launch') { count = e.heavy ? 90 : 12; kind = 1; if (age > (e.heavy ? 0.9 : 0.45)) count = 0; } else if (inst === 'tom' || inst === 'snare' || inst === 'kick') { count = Math.round(10 + 14 * clamp(e.vn / 4, 0, 1.6)); kind = 2; if (age > 1.3) count = 0; } else if (inst === 'gong') { count = 150; kind = 3; } else if (e.type === 'hit' && e.mat === 'net') { count = age < 0.6 ? 4 : 0; kind = 4; }
      if (!count) continue;
      const R = rng(i * 31 + 7);
      for (let k = 0; k < count && pc < MAXP; k++, pc++) {
        const a = R() * TAU, u = R(), w = R(), z = R();
        let x, y, zz, size, alpha;
        const drag = (v, kd) => (v * (1 - Math.exp(-kd * age))) / kd;
        if (kind === 1) {
          const d = e.dir, sp = (e.heavy ? 1.8 : 1.15) * (0.4 + u);
          const spread = (e.heavy ? 0.6 : 0.3);
          const vx = d[0] * sp + Math.cos(a) * w * spread, vy = d[1] * sp + (z - 0.5) * spread * 1.4, vz = d[2] * sp + Math.sin(a) * w * spread;
          x = e.p[0] + drag(vx, 8); y = e.p[1] + drag(vy, 8) + 0.03 * age; zz = e.p[2] + drag(vz, 8);
          size = (e.heavy ? 0.05 : 0.022) + age * (e.heavy ? 0.24 : 0.12);
          alpha = (e.heavy ? 0.2 : 0.17) * Math.exp(-age / (e.heavy ? 0.28 : 0.13));
        } else {
          const n = e.n;
          const t1 = norm(cross(n, [0.3, 0.1, 0.9])), t2 = cross(n, t1);
          const spread = (kind === 3 ? 1.5 : 0.52) * (0.25 + u) * clamp(e.vn / 4, 0.3, 1.5);
          const rise = (kind === 3 ? 0.5 : 0.65) * w * clamp(e.vn / 4, 0.3, 1.5);
          const start = kind === 3 ? 0.75 * Math.sqrt(z) : 0.035 * z;
          const vx = (t1[0] * Math.cos(a) + t2[0] * Math.sin(a)) * spread + n[0] * rise;
          const vy = (t1[1] * Math.cos(a) + t2[1] * Math.sin(a)) * spread + n[1] * rise;
          const vz = (t1[2] * Math.cos(a) + t2[2] * Math.sin(a)) * spread + n[2] * rise;
          x = e.p[0] + (t1[0] * Math.cos(a) + t2[0] * Math.sin(a)) * start + drag(vx, 5.5);
          y = e.p[1] + (t1[1] * Math.cos(a) + t2[1] * Math.sin(a)) * start + drag(vy, 5.5) - 0.07 * age * age;
          zz = e.p[2] + (t1[2] * Math.cos(a) + t2[2] * Math.sin(a)) * start + drag(vz, 5.5);
          size = kind === 3 ? 0.006 + 0.012 * z : 0.0045 + 0.008 * z + age * 0.006;
          alpha = (kind === 4 ? 0.25 : kind === 3 ? 0.7 : 0.62) * Math.exp(-age / (kind === 3 ? 0.8 : 0.42)) * smooth(0, 0.025, age);
        }
        for (let v = 0; v < 4; v++) {
          const o = pc * 12 + v * 3;
          pPos[o] = x; pPos[o + 1] = y; pPos[o + 2] = zz;
          pInfo[pc * 8 + v * 2] = size; pInfo[pc * 8 + v * 2 + 1] = alpha;
        }
      }
    }
    for (; gi < glints.length; gi++) glints[gi].visible = false;
    pGeo.setDrawRange(0, pc * 6);
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.aInfo.needsUpdate = true;
    pMat.uniforms.uColor.value.setRGB(0.85 * level, 0.74 * level, 0.58 * level);
  }

  // ================================================================ lights
  const spot = (color, pos, target, angle, penumbra, base, shadow, vol, key) => {
    const l = new THREE.SpotLight(color, base, 18, angle, penumbra, 2);
    l.position.fromArray(pos);
    l.target.position.fromArray(target);
    scene.add(l, l.target);
    if (shadow) {
      l.castShadow = true;
      l.shadow.mapSize.set(shadow, shadow);
      l.shadow.camera.near = 2.0; l.shadow.camera.far = 12;
      l.shadow.bias = -0.00012; l.shadow.normalBias = 0.006; l.shadow.radius = 3;
    }
    return { light: l, base, vol, key, volShadow: !!shadow };
  };
  const rig = [
    spot(0xffdfb4, [1.15, 5.6, 2.1], [0, 1.55, 0], 0.17, 0.55, 190, 2048, 0.80, 'turret'),
    spot(0xffeacc, [-2.4, 6.4, 3.7], [0.0, 0.65, 0.25], 0.60, 0.75, 185, 4096, 0.06, 'house'),
    spot(0xa9c0f5, [3.0, 4.9, -5.2], [0.1, 1.1, -0.7], 0.50, 0.7, 105, 0, 0.17, 'rim'),
    spot(0xffc27e, [-1.7, 4.9, -0.2], [0.1, 1.62, -2.82], 0.27, 0.65, 235, 2048, 0.26, 'gong'),
    spot(0xffa45e, [-5.3, 4.5, -0.4], [-1.7, 0.95, -0.8], 0.36, 0.65, 125, 0, 0.22, 'house'),
    spot(0xffe0bc, [5.2, 4.8, 1.0], [1.75, 1.35, -0.7], 0.34, 0.65, 125, 0, 0.22, 'bells'),
    spot(0x93aaf0, [-3.6, 4.2, -4.4], [-1.1, 1.0, -0.5], 0.44, 0.8, 45, 0, 0.12, 'rim'),
  ];
  const hemi = new THREE.HemisphereLight(0x2d3242, 0x180e07, 0.2); scene.add(hemi);
  // a low grazing lamp rakes across the gong so the hammer marks read
  const graze = new THREE.SpotLight(0xffcf96, 0, 12, 0.34, 0.8, 2);
  graze.position.set(2.25, 3.05, -1.75); graze.target.position.fromArray(GONG.geo.c); scene.add(graze, graze.target);
  const flareLight = new THREE.PointLight(0xffd49a, 0, 7, 2); flareLight.position.fromArray(mad(GONG.geo.c, GONG.geo.n, 0.35)); scene.add(flareLight);
  const lensFlare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
  lensFlare.position.fromArray(mad(GONG.geo.c, GONG.geo.n, 0.12)); lensFlare.visible = false; fxScene.add(lensFlare);

  // ---------------------------------------------------------------- studio environment for reflections
  {
    const env = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP);
        vec3 c = mix(vec3(0.078,0.043,0.022), vec3(0.016,0.013,0.014), smoothstep(-0.25,0.35,d.y));
        c = mix(c, vec3(0.006,0.006,0.008), smoothstep(0.35,0.95,d.y));
        float a = atan(d.x, d.z);
        c += vec3(0.10,0.045,0.03) * smoothstep(0.30,0.0,abs(d.y-0.12)) * (0.55+0.45*sin(a*17.0));
        gl_FragColor = vec4(c,1.0); }`,
    }));
    env.add(sky);
    const panel = (w, h, pos, color, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.fromArray(pos); m.lookAt(0, 1.2, 0); env.add(m);
    };
    panel(5.0, 1.6, [-1.5, 6.5, 4.5], 0xfff1dd, 4.2);
    panel(0.55, 4.6, [-6.5, 2.8, 1.0], 0xe6ecff, 4.4);
    panel(0.7, 4.2, [6.4, 2.6, -0.5], 0xffd8a8, 4.6);
    panel(4.5, 0.45, [1.0, 4.6, -6.5], 0xc2d2ff, 3.0);
    panel(0.28, 3.2, [3.6, 2.2, 6.2], 0xffffff, 2.6);
    panel(7.0, 2.2, [0, -3.2, 3.0], 0x5a321a, 0.45);
    for (const [x, y, z, k] of [[2.4, 6.0, 1.6, 26], [-3.8, 5.6, -1.4, 18], [0.6, 6.8, -2.6, 20], [5.0, 4.4, 3.2, 12], [-5.2, 3.6, 4.2, 9]]) panel(0.42, 0.42, [x, y, z], 0xffe6c4, k);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.0, 0.1, 60).texture;
    pm.dispose();
  }

  // merge all static geometry
  for (const [mat, list] of buckets) {
    const g = mergeGeometries(list, false);
    const m = mesh(g, mat);
    m.matrixAutoUpdate = false;
  }

  // ================================================================ per-frame animation
  const dummy = new THREE.Object3D();
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const P0 = [0, 0, 0], P1 = [0, 0, 0];
  function quatAt(i, t, out) {
    const u = clamp(t / (QREC * DT), 0, machine.nQ - 1.001), f = u | 0, a = u - f;
    qa.fromArray(machine.quat, (f * N + i) * 4); qb.fromArray(machine.quat, ((f + 1) * N + i) * 4);
    return out.copy(qa).slerp(qb, a);
  }

  function animate(t) {
    // turret
    const th = turretTheta(t);
    deck.rotation.y = th;
    bigGear.rotation.y = th + t * 0.0;
    pinions.forEach((p, i) => { p.rotation.y = -th * (72 / 17) + i * 0.3; });
    for (let i = 0; i < TURRET.N; i++) {
      const az = tubeAz(i, t), aim = tubeAim(i, t), T = tubes[i];
      T.yawG.position.fromArray(tubePivot(az));
      T.yawG.rotation.set(0, az + aim.yawRel, 0);
      T.pitchG.rotation.set(-aim.pitch, 0, 0);
      T.slide.position.z = -recoilOf(i, t);
    }
    {
      const a = heavyL ? t - heavyL.tL : -1;
      mortarSlide.position.z = a >= 0 ? -0.075 * (a < 0.014 ? a / 0.014 : Math.exp(-(a - 0.014) / 0.18)) : 0;
    }
    // chain elevator
    const s0 = ELEV.speed * t;
    const place = (inst, k, s, off, side) => {
      const p = ELEVATOR.at(s), p2 = ELEVATOR.at(s + 0.004);
      dummy.position.set(p[0] + side[0] * off, p[1], p[2] + side[2] * off);
      const d = new THREE.Vector3(p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]).normalize();
      dummy.quaternion.setFromUnitVectors(UP, d);
      dummy.updateMatrix();
      inst.setMatrixAt(k, dummy.matrix);
    };
    const inward = radialDir(ELEV.az);
    for (let k = 0; k < chainLinks; k++) for (let s = 0; s < 2; s++) place(linkMesh, k * 2 + s, s0 + (k * ELEVATOR.L) / chainLinks, s ? 0.02 : -0.02, elevSide);
    for (let k = 0; k < ELEVATOR.nb; k++) {
      const s = ELEVATOR.bucketS(k, t), p = ELEVATOR.at(s);
      // cups hang level on the way up and tip over the top sprocket
      const tip = s < ELEVATOR.H ? 0 : s < ELEVATOR.H + Math.PI * ELEVATOR.rs ? (s - ELEVATOR.H) / ELEVATOR.rs : Math.PI;
      dummy.position.set(p[0], p[1] - 0.001, p[2]);
      dummy.quaternion.setFromAxisAngle(v3(elevSide), -tip);
      dummy.updateMatrix();
      bucketMesh.setMatrixAt(k, dummy.matrix);
    }
    linkMesh.instanceMatrix.needsUpdate = true; bucketMesh.instanceMatrix.needsUpdate = true;
    sprockets.forEach((g) => { g.rotation.set(Math.PI / 2, (s0 / ELEVATOR.rs), 0, 'XYZ'); });

    // balls and their streaks
    let ns = 0;
    for (let i = 1; i < N; i++) {
      machine.sample(i, t, P0);
      dummy.position.fromArray(P0);
      quatAt(i, t, dummy.quaternion);
      dummy.updateMatrix();
      ballMesh.setMatrixAt(i - 1, dummy.matrix);
      if (machine.modeAt(i, t) === M_FREE && ns < 96) {
        machine.sample(i, t - 1 / 90, P1);
        const dx = P0[0] - P1[0], dy = P0[1] - P1[1], dz = P0[2] - P1[2], L = Math.hypot(dx, dy, dz);
        const speed = L * 90;
        if (speed > 2.2 && L < 0.2) {
          dummy.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx / L, dy / L, dz / L));
          dummy.scale.set(BALL_R * 0.93, L * 1.15, BALL_R * 0.93);
          dummy.updateMatrix();
          streakMesh.setMatrixAt(ns++, dummy.matrix);
          dummy.scale.set(1, 1, 1);
        }
      }
    }
    ballMesh.instanceMatrix.needsUpdate = true;
    streakMesh.count = ns; streakMesh.instanceMatrix.needsUpdate = true;
    machine.sample(0, t, P0);
    heavyGroup.position.fromArray(P0); quatAt(0, t, heavyGroup.quaternion);
    let ne = 0;
    for (const x of extraBalls) {
      const p = x.at(t);
      if (!p || ne >= 24) continue;
      dummy.position.fromArray(p); dummy.quaternion.identity(); dummy.updateMatrix();
      extraMesh.setMatrixAt(ne++, dummy.matrix);
    }
    extraMesh.count = ne; extraMesh.instanceMatrix.needsUpdate = true;

    // bars: compliant sag during contact, then the first bending mode ringing (slowed to a visible rate)
    for (const f of flexers) {
      const h = recent(f.coll, t, 0.9);
      let a = 0;
      for (const e of h) {
        const age = t - e.t;
        a += contactDepth(e, t) * 1.0 + f.ringAmp * clamp(e.vn / 4, 0.2, 1.4) * Math.exp(-age / 0.22) * Math.sin(TAU * f.ringHz * age);
      }
      setRipple(f.mat, f.coll, t, 0.8);
      if (Math.abs(a) < 1e-6) a = 0;
      if (a === 0 && f.bent === 0) continue;
      const arr = f.g.attributes.position.array;
      for (let i = 0; i < f.shape.length; i++) arr[i * 3 + 1] = f.base[i * 3 + 1] + a * f.shape[i];
      f.g.attributes.position.needsUpdate = true;
      f.bent = a === 0 ? 0 : 1;
    }

    // drumheads: the ball wraps into the membrane, then modes and a travelling ripple ring out
    for (const H of heads) {
      const el = H.el;
      const hs = recent(el.coll, t, 0.8);
      setRipple(H.mat, el.coll, t, 0.3);
      if (!hs.length && !H.dirty) continue;
      const arr = H.g.attributes.position.array, shade = H.g.attributes.color.array;
      const prep = hs.slice(0, 4).map((e) => {
        const age = t - e.t, R = el.R;
        const dur = e.dur || 0.01;
        const rel = sub(e.p, el.c);
        const cx = dot(rel, el.e1), cz = -dot(rel, el.e2);
        let bl = null;
        if (age < dur) {
          const bp = [0, 0, 0];
          if (e.extra) { const q = e.extra.at(t) || e.p; bp[0] = q[0]; bp[1] = q[1]; bp[2] = q[2]; } else machine.sample(e.ball, t, bp);
          const d = sub(bp, el.c);
          bl = { x: dot(d, el.e1), y: dot(d, el.n), z: -dot(d, el.e2), r: e.r };
        }
        return { age, cx, cz, theta: Math.atan2(cz, cx), depth: contactDepth(e, t), bl, A: 0.0046 * clamp(e.vn / 4, 0.2, 1.5) * Math.exp(-age / 0.15) * smooth(0, dur, age) };
      });
      for (let i = 0; i < H.base.length; i += 3) {
        const x = H.base[i], z = H.base[i + 2];
        const rr = Math.hypot(x, z) / el.R;
        const edge = Math.max(0, 1 - rr * rr);
        let w = 0;
        for (const p of prep) {
          const d = Math.hypot(x - p.cx, z - p.cz);
          if (p.depth > 0) w -= p.depth * Math.pow(Math.max(0, 1 - d / (el.R * 0.85)), 2.2) * Math.min(1, edge * 2.5);
          if (p.A > 1e-5) {
            const th2 = Math.atan2(z, x);
            w += p.A * edge * (0.7 * besselJ(0, 2.4048 * rr) * -Math.sin(TAU * 13.5 * p.age) + 0.5 * besselJ(1, 3.8317 * rr) * Math.cos(th2 - p.theta) * Math.sin(TAU * 21 * p.age));
            const front = 1.1 * p.age;
            w += p.A * 0.75 * edge * Math.exp(-(((d - front) / 0.028) ** 2)) * Math.cos((d - front) * 180) * Math.exp(-p.age / 0.1);
          }
        }
        let y = 0.004 + w;
        for (const p of prep) if (p.bl) {
          const hx = x - p.bl.x, hz = z - p.bl.z, h2 = hx * hx + hz * hz, r2 = p.bl.r * p.bl.r;
          if (h2 < r2) y = Math.min(y, p.bl.y - Math.sqrt(r2 - h2) - 0.0004);
        }
        arr[i + 1] = y;
        // a depression sees less of the room: darken it in proportion to its depth
        const ao = 1 - 0.46 * clamp((0.004 - y) / 0.02, 0, 1);
        const dk = 1 - ao; // exactly white when flat, so a struck head returns to its untouched state
        shade[i] = ao; shade[i + 1] = ao - dk * 0.05; shade[i + 2] = ao - dk * 0.1;
      }
      H.g.attributes.color.needsUpdate = true;
      H.g.attributes.position.needsUpdate = true;
      H.g.computeVertexNormals();
      H.dirty = hs.length > 0;
    }

    // cymbals: rocking comes straight from the physics; flexural waves ride on top
    for (const C of platters) {
      swing(C.pivot, C.el.c, C.el.pend, t);
      setRipple(C.mat, C.el.coll, t, 0.7);
      const hs = recent(C.el.coll, t, 2.4);
      if (!hs.length && !C.dirty) continue;
      const arr = C.g.attributes.position.array;
      const prep = hs.slice(0, 3).map((e) => { const age = t - e.t; const rel = sub(e.p, C.el.c); return { age, th: Math.atan2(-dot(rel, C.el.e2), dot(rel, C.el.e1)), A: 0.0052 * clamp(e.vn / 4, 0.2, 1.5) * Math.exp(-age / (C.el.inst === 'hat' ? 0.2 : 0.65)) }; });
      for (let i = 0; i < arr.length; i += 3) {
        const x = C.base[i], z = C.base[i + 2], rr = Math.hypot(x, z) / C.el.R, a = Math.atan2(z, x);
        let w = 0;
        for (const p of prep) w += p.A * rr * rr * (Math.cos(2 * (a - p.th)) * Math.sin(TAU * 11.3 * p.age) + 0.45 * Math.cos(5 * (a - p.th)) * Math.sin(TAU * 23.7 * p.age) * rr);
        arr[i + 1] = C.base[i + 1] + w;
      }
      C.g.attributes.position.needsUpdate = true;
      C.dirty = hs.length > 0;
    }
    for (const B of bellGroups) { swing(B.g, B.P.pivot, B.el.pend, t); setRipple(B.mat, B.el.coll, t, 0.9); }
    {
      const el = elementByKey.get('gong');
      swing(gongRig.rig, GONG.geo.pivot, el.pend, t);
      setRipple(gongRig.mat, el.coll, t, 1.3);
      const hs = recent(el.coll, t, 7);
      if (hs.length || gongRig.dirty) {
        const arr = gongRig.g.attributes.position.array, R = GONG.R;
        const e = hs[0], age = e ? t - e.t : 0;
        for (let i = 0; i < arr.length; i += 3) {
          const x = gongRig.base[i], z = gongRig.base[i + 2], rr = Math.min(1, Math.hypot(x, z) / R), a = Math.atan2(z, x);
          let w = 0;
          if (e) w = 0.014 * Math.exp(-age / 1.3) * (besselJ(0, 3.83 * rr) * Math.sin(TAU * 8.2 * age) * 0.5 + rr * rr * Math.cos(2 * a) * Math.sin(TAU * 11.7 * age) * 0.7)
            + 0.0045 * Math.exp(-age / 2.2) * smooth(0, 0.5, age) * rr * (Math.cos(7 * a) * Math.sin(TAU * 19.3 * age) + Math.cos(11 * a + 1) * Math.sin(TAU * 26.9 * age) * 0.6);
          arr[i + 1] = gongRig.base[i + 1] + w;
        }
        gongRig.g.attributes.position.needsUpdate = true;
        gongRig.g.computeVertexNormals();
        gongRig.dirty = hs.length > 0;
      }
    }
    // strings: pushed aside by the passing ball, then ringing as a blurred standing wave
    {
      const side = tangentDir(ZITHER.psi);
      for (const S of strings) {
        const el = S.el;
        const hs = recent(el.coll, t, 2.2);
        setRipple(S.mat, el.coll, t, 1.6);
        const mid = mul(add(el.a, el.b), 0.5);
        let amp = 0, osc = 0, push = null, glow = 0;
        for (const e of hs) {
          const age = t - e.t;
          const A = 0.012 * clamp(e.vn / 5, 0.3, 1.4) * Math.exp(-age / 0.5) * smooth(0.0, 0.03, age);
          amp += A; osc += A * Math.cos(TAU * (23 + el.freq * 0.004) * age);
          glow += 1.6 * Math.exp(-age / 0.16);
          if (age < 0.03) {
            const bp = [0, 0, 0];
            if (e.extra) { const q = e.extra.at(t); if (q) { bp[0] = q[0]; bp[1] = q[1]; bp[2] = q[2]; } } else machine.sample(e.ball, t, bp);
            push = { bp, r: e.r };
          }
        }
        S.mat.emissive.setRGB(0.5 * glow, 0.34 * glow, 0.18 * glow);
        let px = null;
        if (push) {
          const along = norm(sub(el.b, el.a));
          const s = clamp(dot(sub(push.bp, el.a), along) / el.L, 0.05, 0.95);
          const q = mad(el.a, along, s * el.L);
          const d = sub(q, push.bp), dl = len(d), need = push.r + 0.0034;
          if (dl < need) px = { s, off: mul(norm(d), need - dl) };
        }
        const write = (obj, scaleA, k) => {
          const arr = obj.g.attributes.position.array;
          const dir = sub(el.b, el.a);
          const q = tmpQ.setFromUnitVectors(UP, v3(dir).normalize());
          const v = new THREE.Vector3();
          for (let i = 0; i < arr.length; i += 3) {
            const f = obj.base[i + 1] + 0.5;
            v.set(obj.base[i], 0, obj.base[i + 2]).applyQuaternion(q);
            let ox = 0, oy = 0, oz = 0;
            const sw = Math.sin(Math.PI * f) * scaleA;
            ox += (side[0] * 0.55) * sw; oy += 0.83 * sw; oz += (side[2] * 0.55) * sw;
            if (px && k === 0) { const tri = f < px.s ? f / px.s : (1 - f) / (1 - px.s); ox += px.off[0] * tri; oy += px.off[1] * tri; oz += px.off[2] * tri; }
            arr[i] = el.a[0] + dir[0] * f + v.x + ox;
            arr[i + 1] = el.a[1] + dir[1] * f + v.y + oy;
            arr[i + 2] = el.a[2] + dir[2] * f + v.z + oz;
          }
          obj.g.attributes.position.needsUpdate = true;
          obj.g.computeVertexNormals();
        };
        const live = amp > 1e-5 || !!px;
        if (!live) { amp = 0; osc = 0; }
        if (live || S.live !== false) {
          write(S.main, osc, 0);
          write(S.gh[0], amp, 1); write(S.gh[1], -amp, 1);
          S.live = !!live;
        }
        const o = clamp(amp / 0.012, 0, 1) * 0.22;
        S.gh[0].m.material.opacity = o; S.gh[1].m.material.opacity = o;
        S.gh[0].m.visible = S.gh[1].m.visible = o > 0.003;
      }
    }
    for (const T of tongues) {
      let a = 0;
      for (const e of recent(TONGUE.geo.coll, t, 1.2)) if (e.el === T.el.index) { const age = t - e.t; a += 0.075 * clamp(e.vn / 4, 0.2, 1.4) * Math.exp(-age / 0.3) * Math.sin(TAU * 15.5 * age); }
      T.flap.rotation.z = a;
    }
    setRipple(tongueMat, TONGUE.geo.coll, t, 0.9);
    {
      let open = 0;
      for (const L of launches) if (L.stair) { const a = t - L.stair.tRelease; if (a > -0.05) open = Math.max(open, smooth(-0.05, 0.02, a) * (1 - smooth(0.7, 0.9, a))); }
      gateFlap.rotation.x = -open * 1.62;
    }
  }

  function applyLights(t, cue) {
    const level = { turret: cue.turret, house: cue.house, rim: cue.rim, gong: cue.gong, bells: cue.bells };
    for (const r of rig) {
      let k = level[r.key];
      if (cue.flare > 0) k *= 1 + cue.flare * (r.key === 'gong' ? 1.7 : 0.62);
      r.light.intensity = r.base * k;
    }
    // the first spotlight sweeps in to find the turret
    const turretL = rig[0].light;
    turretL.target.position.set(lerp(1.25, 0, cue.aim), lerp(0.2, 1.55, cue.aim), lerp(1.2, 0, cue.aim));
    hemi.intensity = 0.03 + 0.14 * cue.house + 0.07 * cue.flare;
    flareLight.intensity = cue.flare * 13;
    // the lens answers the strike: a warm anamorphic bloom centred on the gong
    lensFlare.visible = cue.flare > 0.004;
    if (lensFlare.visible) {
      const f = Math.pow(cue.flare, 1.25);
      lensFlare.scale.set(5.6 + 2.4 * (1 - cue.flare), 2.1, 1);
      lensFlare.material.color.setRGB(1.5 * f, 1.0 * f, 0.55 * f);
    }
    graze.intensity = 62 * cue.gong * (1 + 0.5 * cue.flare);
    scene.environmentIntensity = cue.env * (1 + 0.22 * cue.flare);
  }

  return {
    scene, camera, rig, pickables, extraHits, extraBalls, override, fxScene, fxMaterial: pMat, fxDepth,
    update(t, cam, cue) {
      camera.position.fromArray(cam.pos);
      camera.fov = cam.fov;
      camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
      camera.updateProjectionMatrix();
      applyLights(t, cue);
      animate(t);
      pMat.uniforms.uScale.value = (quality.height * quality.ss) / (2 * Math.tan((cam.fov * DEG) / 2));
      drawEffects(t, clamp(0.25 + cue.house * 0.7 + cue.turret * 0.2, 0.1, 1.1));
      streakMat.uniforms.uK.value = 0.2 + 0.5 * cue.house;
      scene.updateMatrixWorld(true);
    },
  };
}
