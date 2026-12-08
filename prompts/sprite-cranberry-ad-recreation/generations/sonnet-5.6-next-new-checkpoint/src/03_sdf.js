// ===================== signed distance sculpting + surface nets =====================
const sdS = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
function sdE(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = Math.hypot(px / rx, py / ry, pz / rz);
  const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
}
// capsule with different radius at both ends
function sdC(x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = clamp(((x - ax) * bax + (y - ay) * bay + (z - az) * baz) / (bax * bax + bay * bay + baz * baz || 1));
  return Math.hypot(x - ax - bax * h, y - ay - bay * h, z - az - baz * h) - (ra + (rb - ra) * h);
}
function sdRB(x, y, z, cx, cy, cz, hx, hy, hz, r) {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
function smin(a, b, k) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
}
const smax = (a, b, k) => -smin(-a, -b, k);

// Polygonise f over a box. color(x,y,z) may return [r,g,b] in linear space.
function surfaceNets(f, bmin, bmax, h, color) {
  const nx = Math.ceil((bmax[0] - bmin[0]) / h) + 1;
  const ny = Math.ceil((bmax[1] - bmin[1]) / h) + 1;
  const nz = Math.ceil((bmax[2] - bmin[2]) / h) + 1;
  const field = new Float32Array(nx * ny * nz);
  const B = 4;
  const skip = (B * 0.5 + 0.7) * h * 1.75;
  for (let bk = 0; bk < nz; bk += B) {
    for (let bj = 0; bj < ny; bj += B) {
      for (let bi = 0; bi < nx; bi += B) {
        const mid = f(bmin[0] + (bi + 1.5) * h, bmin[1] + (bj + 1.5) * h, bmin[2] + (bk + 1.5) * h);
        const far = Math.abs(mid) > skip;
        for (let k = bk; k < Math.min(bk + B, nz); k++)
          for (let j = bj; j < Math.min(bj + B, ny); j++)
            for (let i = bi; i < Math.min(bi + B, nx); i++)
              field[i + nx * (j + ny * k)] = far ? mid : f(bmin[0] + i * h, bmin[1] + j * h, bmin[2] + k * h);
      }
    }
  }
  const verts = [];
  const cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cidx = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const off = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Array(8);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = field[i + off[c][0] + nx * (j + off[c][1] + ny * (k + off[c][2]))];
          if (v[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          sx += off[a][0] + (off[b][0] - off[a][0]) * t;
          sy += off[a][1] + (off[b][1] - off[a][1]) * t;
          sz += off[a][2] + (off[b][2] - off[a][2]) * t;
          n++;
        }
        cell[cidx(i, j, k)] = verts.length / 3;
        verts.push(bmin[0] + (i + sx / n) * h, bmin[1] + (j + sy / n) * h, bmin[2] + (k + sz / n) * h);
      }
    }
  }
  const indices = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = field[i + nx * (j + ny * k)] < 0;
        if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 && k < nz - 1 && a !== field[i + 1 + nx * (j + ny * k)] < 0)
          quad(cell[cidx(i, j - 1, k - 1)], cell[cidx(i, j, k - 1)], cell[cidx(i, j, k)], cell[cidx(i, j - 1, k)], !a);
        if (j < ny - 1 && i > 0 && k > 0 && i < nx - 1 && k < nz - 1 && a !== field[i + nx * (j + 1 + ny * k)] < 0)
          quad(cell[cidx(i - 1, j, k)], cell[cidx(i, j, k)], cell[cidx(i, j, k - 1)], cell[cidx(i - 1, j, k - 1)], !a);
        if (k < nz - 1 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1 && a !== field[i + nx * (j + ny * (k + 1))] < 0)
          quad(cell[cidx(i - 1, j - 1, k)], cell[cidx(i, j - 1, k)], cell[cidx(i, j, k)], cell[cidx(i - 1, j, k)], !a);
      }
    }
  }
  const count = verts.length / 3;
  const normals = new Float32Array(count * 3);
  const colors = color ? new Float32Array(count * 3) : null;
  const e = h * 0.5;
  for (let i = 0; i < count; i++) {
    let x = verts[i * 3], y = verts[i * 3 + 1], z = verts[i * 3 + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z);
    let gy = f(x, y + e, z) - f(x, y - e, z);
    let gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    gx /= l; gy /= l; gz /= l;
    const d = clamp(f(x, y, z), -h * 0.6, h * 0.6);
    x -= gx * d; y -= gy * d; z -= gz * d;
    verts[i * 3] = x; verts[i * 3 + 1] = y; verts[i * 3 + 2] = z;
    normals[i * 3] = gx; normals[i * 3 + 1] = gy; normals[i * 3 + 2] = gz;
    if (color) {
      const c = color(x, y, z, gx, gy, gz);
      colors[i * 3] = c[0]; colors[i * 3 + 1] = c[1]; colors[i * 3 + 2] = c[2];
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(indices, 1) : new THREE.Uint16BufferAttribute(indices, 1));
  return geo;
}
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function mirrorX(geo) {
  const g = geo.clone();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return g;
}
