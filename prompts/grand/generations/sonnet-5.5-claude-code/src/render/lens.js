// The camera: pose from the film's camera path, a thin lens with a nine-blade aperture, and the
// fixed sample patterns used for accumulation.
//
// Sensor: 28.8 x 36 mm (4:5, upright), as in film/storyboard.js; a camera path may export its
// own SENSOR. Focal lengths are in mm on that sensor. Aperture diameter = focal / fNumber, measured in real millimetres of the
// camera's own world: in the city 1 unit = 1 citizen metre; in the hall the same camera is
// 1000 times larger in units (lensScale 1000).

export const SENSOR_HEIGHT = 36;

export const fovFromFocal = (focal, sensor = SENSOR_HEIGHT) => (2 * Math.atan(sensor / (2 * focal)) * 180) / Math.PI;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** City camera (1) below about 500 units of focus distance, hall camera (1000) beyond 3000. */
export const autoLensScale = (focus) => Math.exp(smooth(Math.log(500), Math.log(3000), Math.log(Math.max(1, focus))) * Math.log(1000));

// ---------------------------------------------------------------- sample patterns
const mulberry = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const radical = (base, i) => {
  let f = 1, r = 0;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
};
const permutation = (n, seed) => {
  const r = mulberry(seed);
  const p = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p;
};

function disk(u, v) {
  // concentric map, then a softly nine-sided iris
  const a = 2 * u - 1, b = 2 * v - 1;
  if (a === 0 && b === 0) return [0, 0];
  let r, th;
  if (Math.abs(a) > Math.abs(b)) {
    r = a;
    th = (Math.PI / 4) * (b / a);
  } else {
    r = b;
    th = Math.PI / 2 - (Math.PI / 4) * (a / b);
  }
  const x = r * Math.cos(th), y = r * Math.sin(th);
  const sector = (2 * Math.PI) / 9;
  const ang = Math.atan2(y, x) + 10 * Math.PI;
  const poly = Math.cos(Math.PI / 9) / Math.cos((ang % sector) - sector / 2);
  const k = 0.3 + 0.7 * poly;
  return [x * k, y * k];
}

const tent = (u) => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u));

const tables = new Map();
/**
 * N points in every dimension the renderer integrates over. The same table is used for every
 * frame, so the noise is fixed and the last frame of the film matches the first.
 */
export function sampleTable(n) {
  if (tables.has(n)) return tables.get(n);
  const sets = Array.from({ length: 6 }, (_, k) => permutation(n, 977 + 131 * k));
  const pair = (k, i, base) => {
    const j = sets[k][i];
    return [(j + 0.5) / n, (radical(base, j) + 0.5 / n) % 1];
  };
  const table = Array.from({ length: n }, (_, i) => {
    const [px, py] = pair(1, i, 2);
    const [lu, lv] = pair(2, i, 2);
    const [ax, ay] = disk(lu, lv);
    const [ku, kv] = pair(3, i, 3);
    const [su, sv] = pair(4, i, 2);
    if (n === 1) return { time: 0.5, jx: 0, jy: 0, ax: 0, ay: 0, kx: 0, ky: 0, sx: 0.3, sy: 0.2, sc: 0.1 };
    return {
      time: (sets[0][i] + 0.5) / n,
      jx: tent(px) * 0.75,
      jy: tent(py) * 0.75,
      ax,
      ay,
      kx: ku,
      ky: kv,
      sx: su,
      sy: sv,
      sc: (sets[5][i] + 0.5) / n,
    };
  });
  tables.set(n, table);
  return table;
}

// ---------------------------------------------------------------- camera path
const asVec = (THREE, v, out) => {
  if (!v) return null;
  if (Array.isArray(v)) return out.set(v[0], v[1], v[2]);
  return out.set(v.x, v.y, v.z);
};

/** Turn whatever the camera path returns into a full pose. */
export function normalizePose(THREE, raw, out) {
  const p = out || {
    position: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3(),
    forward: new THREE.Vector3(), right: new THREE.Vector3(), trueUp: new THREE.Vector3(),
  };
  asVec(THREE, raw.position, p.position);
  asVec(THREE, raw.target, p.target);
  if (!asVec(THREE, raw.up, p.up)) p.up.set(0, 1, 0);
  p.forward.subVectors(p.target, p.position);
  const dist = p.forward.length() || 1;
  p.forward.divideScalar(dist);
  if (raw.roll) p.up.applyAxisAngle(p.forward, raw.roll);
  p.right.crossVectors(p.forward, p.up);
  if (p.right.lengthSq() < 1e-8) p.right.set(1, 0, 0);
  p.right.normalize();
  p.trueUp.crossVectors(p.right, p.forward);
  p.focal = raw.focalLength || (raw.fov ? SENSOR_HEIGHT / (2 * Math.tan((raw.fov * Math.PI) / 360)) : 35);
  p.fstop = raw.fNumber || 4;
  p.focus = raw.focusDistance || dist;
  p.lensScale = raw.lensScale || autoLensScale(p.focus);
  p.exposure = raw.exposure ?? 1;
  p.haze = raw.haze;
  p.grade = raw.grade;
  return p;
}

/**
 * Put the three.js camera at one point of the lens: shift the eye across the aperture and shear
 * the frustum so the focus plane stays still, then jitter by part of a pixel.
 */
export function applyLens(camera, pose, sample, origin, width, height, aperture = true) {
  const radius = aperture ? ((pose.focal / pose.fstop) / 2 / 1000) * pose.lensScale : 0;
  const dx = sample.ax * radius, dy = sample.ay * radius;
  camera.position.copy(pose.position).sub(origin).addScaledVector(pose.right, dx).addScaledVector(pose.trueUp, dy);
  const m = camera.matrix.makeBasis(pose.right, pose.trueUp, pose.forward.clone().negate());
  camera.quaternion.setFromRotationMatrix(m);
  camera.fov = fovFromFocal(pose.focal, pose.sensor || SENSOR_HEIGHT);
  camera.aspect = width / height;
  camera.near = 0.1;
  camera.far = 2e6;
  camera.updateProjectionMatrix();
  const e = camera.projectionMatrix.elements;
  e[8] += (-e[0] * dx) / pose.focus + (2 * sample.jx) / width;
  e[9] += (-e[5] * dy) / pose.focus + (2 * sample.jy) / height;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

/**
 * Cubic Hermite through camera keyframes {t, position, target, focalLength, fNumber,
 * focusDistance}, for a storyboard that only exports keys. Lens values interpolate in log.
 */
export function keyframePath(keys, duration = 50) {
  const ks = [...keys].sort((a, b) => a.t - b.t);
  const get = {
    position: (k) => k.position, target: (k) => k.target,
    focalLength: (k) => [Math.log(k.focalLength || 35)], fNumber: (k) => [Math.log(k.fNumber || 4)],
    focusDistance: (k) => [Math.log(k.focusDistance || Math.hypot(...[0, 1, 2].map((i) => comp(k.target, i) - comp(k.position, i))))],
    exposure: (k) => [k.exposure ?? 1],
  };
  function comp(v, i) {
    return Array.isArray(v) ? v[i] : [v.x, v.y, v.z][i];
  }
  const arr = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);
  const closed = ks.length > 2 && Math.abs(ks[0].t) < 1e-6 && Math.abs(ks[ks.length - 1].t - duration) < 1e-6;
  const n = ks.length;
  function tangent(name, i) {
    let a = i - 1, b = i + 1, ta, tb;
    if (a < 0) { a = closed ? n - 2 : i; ta = closed ? ks[a].t - duration : ks[a].t; } else ta = ks[a].t;
    if (b > n - 1) { b = closed ? 1 : i; tb = closed ? ks[b].t + duration : ks[b].t; } else tb = ks[b].t;
    const va = arr(get[name](ks[a])), vb = arr(get[name](ks[b]));
    return va.map((v, c) => (tb > ta ? (vb[c] - v) / (tb - ta) : 0));
  }
  return (t) => {
    let i = 0;
    while (i < n - 2 && t >= ks[i + 1].t) i++;
    const a = ks[i], b = ks[i + 1] || ks[i];
    const h = b.t - a.t || 1;
    const u = Math.min(1, Math.max(0, (t - a.t) / h));
    const u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const out = {};
    for (const name of Object.keys(get)) {
      const p0 = arr(get[name](a)), p1 = arr(get[name](b)), m0 = tangent(name, i), m1 = tangent(name, Math.min(n - 1, i + 1));
      const v = p0.map((_, c) => h00 * p0[c] + h10 * h * m0[c] + h01 * p1[c] + h11 * h * m1[c]);
      if (name === 'position' || name === 'target') out[name] = v;
      else out[name] = name === 'exposure' ? v[0] : Math.exp(v[0]);
    }
    return out;
  };
}
