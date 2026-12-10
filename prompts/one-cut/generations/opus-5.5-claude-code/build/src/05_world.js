// ============================================================================
// The alley: ~6 m wide, 60 m deep, walled by 3-6 storey buildings.
// The ronin stands at the origin facing +z; the camera looks down -z.
// ============================================================================
class MB {           // tiny mesh builder: position, normal, uv, aCol, aInfo
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.f = []; this.i = []; this.count = 0; }
  vert(p, n, uv, col, info) {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]);
    this.c.push(col[0], col[1], col[2]); this.f.push(info[0], info[1], info[2], info[3]);
    return this.count++;
  }
  quad(a, b, c, d, uvs, col, info) {      // a,b,c,d counter-clockwise seen from the front
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    const i0 = this.vert(a, n, uvs[0], col, info), i1 = this.vert(b, n, uvs[1], col, info),
      i2 = this.vert(c, n, uvs[2], col, info), i3 = this.vert(d, n, uvs[3], col, info);
    this.i.push(i0, i1, i2, i0, i2, i3);
  }
  // axis aligned box with metric uvs (u = horizontal metres, v = y metres)
  box(x0, x1, y0, y1, z0, z1, col, info, faceInfo) {
    const F = (k) => faceInfo && faceInfo[k] ? faceInfo[k] : info;
    const M = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], M(x0, x1, y0, y1), col, F('pz'));
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], M(-x1, -x0, y0, y1), col, F('nz'));
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], M(-z1, -z0, y0, y1), col, F('px'));
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], M(z0, z1, y0, y1), col, F('nx'));
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], M(x0, x1, z1, z0), col, F('py'));
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], M(x0, x1, z0, z1), col, F('ny'));
  }
  geo(g, m, col, info) {                 // append a three.js geometry transformed by matrix m
    g = g.index ? g : g;
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const base = this.count, v = new THREE.Vector3(), nv = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(m);
      nv.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      this.vert([v.x, v.y, v.z], [nv.x, nv.y, nv.z], uv ? [uv.getX(k), uv.getY(k)] : [0, 0], col, info);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k));
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
  }
  cyl(a, b, r, seg, col, info, r2) {
    const A = V3(...a), Bv = V3(...b), d = Bv.clone().sub(A), len = d.length();
    const g = new THREE.CylinderGeometry(r2 == null ? r : r2, r, len, seg, 1, false);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
    const m = new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(.5), q, V3(1, 1, 1));
    this.geo(g, m, col, info);
  }
  tube(pts, r, seg, col, info) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)));
    const g = new THREE.TubeGeometry(curve, Math.max(8, pts.length * 3), r, seg, false);
    this.geo(g, new THREE.Matrix4(), col, info);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.f, 4));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const hexc = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

function buildWorld(scene, atlas) {
  const R = rnd(1234);
  const walls = new MB(), wins = new MB(), solid = new MB(), signs = new MB(), cables = new MB();
  const lights = [];        // {p:[x,y,z], col:[r,g,b], r, flick}
  const ZN = 44, ZF = -16;  // alley extent
  const wallCols = ['#6d6a66', '#7a6f60', '#5e6470', '#80766c', '#6a5a52', '#4f5a5a', '#8a7f72', '#6f6560'];
  const facades = [];
  const signAt = { v: 0, h: 0 };
  const flickIds = () => Math.floor(R() * 8);

  for (const s of [-1, 1]) {
    let z = ZF;
    let bi = 0;
    while (z < ZN) {
      const wz = 4.2 + R() * 4.5;
      const z0 = z, z1 = Math.min(ZN, z + wz);
      const floors = 3 + Math.floor(R() * 4);
      const fh = 3.1;
      const Hb = floors * fh + R() * 0.8;
      const setback = R() * 0.3;
      const xf = s * (3 + setback);
      const col = hexc(wallCols[Math.floor(R() * wallCols.length)]);
      const tile = Math.floor(R() * 4);
      const info = [R() * 10, tile, 0, 0];
      const xa = Math.min(xf, xf + s * 8), xb = Math.max(xf, xf + s * 8);
      walls.box(xa, xb, 0, Hb, z0, z1, col, info);
      // parapet / roof edge
      solid.box(Math.min(xf, xf + s * .25), Math.max(xf, xf + s * .25), Hb, Hb + .35, z0, z1, hexc('#3a3634'), [0, 0, 0, 0]);
      facades.push({ s, xf, z0, z1, Hb, floors });
      // ---- ground floor: shopfront
      const shopType = Math.floor(R() * 4);   // 0 shutter, 1 noren door, 2 lit shop window, 3 plain door
      const sw = Math.min(3.2, (z1 - z0) - 1.2), sz0 = z0 + .6 + R() * Math.max(0, (z1 - z0) - 1.2 - sw), sz1 = sz0 + sw;
      const xin = xf - s * 0.02;
      if (shopType === 0) {
        // rolled-down shutter: corrugated panel + shutter box + a tag
        const xs = xf - s * 0.06;
        walls.box(Math.min(xf, xs), Math.max(xf, xs), 0, 2.5, sz0, sz1, hexc('#8c8c88'), [R() * 10, 3, 0, 0]);
        solid.box(Math.min(xf, xf - s * .28), Math.max(xf, xf - s * .28), 2.5, 2.85, sz0 - .05, sz1 + .05, hexc('#55524e'), [0, 0, 0, 0]);
        const tg = atlas.tags[Math.floor(R() * atlas.tags.length)].r;
        const tw = Math.min(2.4, sw * .9), tz = sz0 + (sw - tw) / 2, ty = .5 + R() * .4, th = tw * .43;
        const xt = xs - s * 0.005;
        const q = s > 0 ? [[xt, ty, tz], [xt, ty, tz + tw], [xt, ty + th, tz + tw], [xt, ty + th, tz]] : [[xt, ty, tz + tw], [xt, ty, tz], [xt, ty + th, tz], [xt, ty + th, tz + tw]];
        signs.quad(...q, [[tg.u0, tg.v0], [tg.u1, tg.v0], [tg.u1, tg.v1], [tg.u0, tg.v1]], [1, 1, 1], [1, -1, 0, 0]);
      } else if (shopType === 1 || shopType === 2) {
        // lit doorway / shop window behind glass
        const lc = shopType === 1 ? hexc('#ffb060') : hexc(['#ffe0a0', '#a0f0ff', '#ffa0d8'][Math.floor(R() * 3)]);
        const q = s > 0 ? [[xin, 0.05, sz0], [xin, 0.05, sz1], [xin, 2.3, sz1], [xin, 2.3, sz0]] : [[xin, 0.05, sz1], [xin, 0.05, sz0], [xin, 2.3, sz0], [xin, 2.3, sz1]];
        wins.quad(...q, [[0, 0], [1, 0], [1, 1], [0, 1]], lc, [1, shopType === 2 ? 0 : 1, R() < .5 ? 1 : 0, R() * 10]);
        solid.box(Math.min(xf, xf - s * .12), Math.max(xf, xf - s * .12), 2.3, 2.45, sz0 - .1, sz1 + .1, hexc('#2a2624'), [0, 0, 0, 0]);
        lights.push({ p: [xf - s * 1.2, 1.4, (sz0 + sz1) / 2], col: lc.map(v => v * .9), r: 1.6, flick: 0, prio: .6 });
        if (shopType === 1) {
          // noren over the door
          const nr = atlas.norens[Math.floor(R() * atlas.norens.length)].r;
          const nz0 = sz0 + .2, nz1 = Math.min(sz1 - .2, nz0 + 1.8), xn = xf - s * .18;
          const q2 = s > 0 ? [[xn, 1.45, nz0], [xn, 1.45, nz1], [xn, 2.28, nz1], [xn, 2.28, nz0]] : [[xn, 1.45, nz1], [xn, 1.45, nz0], [xn, 2.28, nz0], [xn, 2.28, nz1]];
          signs.quad(...q2, [[nr.u0, nr.v0], [nr.u1, nr.v0], [nr.u1, nr.v1], [nr.u0, nr.v1]], [1, 1, 1], [1, -0.6, 0, 0]);
          solid.cyl([xn, 2.3, nz0 - .1], [xn, 2.3, nz1 + .1], .025, 6, hexc('#3a2a1c'), [0, 0, 0, 0]);
        }
        // red paper lantern at the door
        if (R() < .75) {
          const lt = atlas.lanterns[Math.floor(R() * atlas.lanterns.length)].r;
          const lz = R() < .5 ? sz0 - .25 : sz1 + .25, lx = xf - s * .45, ly = 2.15;
          const g = new THREE.LatheGeometry(Array.from({ length: 12 }, (_, k) => { const t = k / 11; return new THREE.Vector2(.2 * Math.sin(Math.PI * (.08 + .84 * t)) + .02, -.32 + .64 * t); }), 16);
          // remap lathe uvs to the atlas rect
          const uv = g.attributes.uv;
          for (let k = 0; k < uv.count; k++) uv.setXY(k, lerp(lt.u0, lt.u1, uv.getX(k)), lerp(lt.v0, lt.v1, uv.getY(k)));
          signs.geo(g, new THREE.Matrix4().makeTranslation(lx, ly, lz), [1, 1, 1], [1, 1.25, flickIds(), 0]);
          solid.cyl([lx, ly + .32, lz], [lx, ly + .4, lz], .07, 8, hexc('#111'), [0, 0, 0, 0]);
          solid.cyl([lx, ly - .4, lz], [lx, ly - .32, lz], .07, 8, hexc('#111'), [0, 0, 0, 0]);
          lights.push({ p: [lx - s * .3, ly, lz], col: [1.4, .28, .12], r: 1.5, flick: 0, prio: 1 });
        }
      } else {
        // plain dark door with a small lamp
        const xd = xf - s * .03;
        solid.box(Math.min(xf, xd), Math.max(xf, xd), 0, 2.1, sz0 + .5, sz0 + 1.4, hexc('#2c2a2e'), [0, 0, 0, 0]);
        solid.box(Math.min(xf, xf - s * .12), Math.max(xf, xf - s * .12), 2.2, 2.35, sz0 + .85, sz0 + 1.05, hexc('#ffd9a0'), [1.2, 0, 0, 0]);
        lights.push({ p: [xf - s * .6, 2.2, sz0 + .95], col: [1, .7, .4], r: 1.2, flick: 0, prio: .3 });
      }
      // vending machine (one per side)
      if (bi === 2) {
        const vx0 = xf - s * .02, vx1 = xf - s * .85, vz = (shopType === 0 ? sz1 + .2 : z0 + .25);
        const vm = atlas.vend.r;
        solid.box(Math.min(vx0, vx1), Math.max(vx0, vx1), 0, 1.85, vz, vz + 1.0, hexc('#d8dde4'), [0.15, 0, 0, 0]);
        const xv = vx1 - s * .005;
        const q = s > 0 ? [[xv, .15, vz + .05], [xv, .15, vz + .95], [xv, 1.75, vz + .95], [xv, 1.75, vz + .05]] : [[xv, .15, vz + .95], [xv, .15, vz + .05], [xv, 1.75, vz + .05], [xv, 1.75, vz + .95]];
        signs.quad(...q, [[vm.u0, vm.v0], [vm.u1, vm.v0], [vm.u1, vm.v1], [vm.u0, vm.v1]], [1, 1, 1], [1, 1.15, 0, 0]);
        lights.push({ p: [vx1 - s * .9, 1.1, vz + .5], col: [.8, 1.0, 1.15], r: 2.2, flick: 0, prio: 1.2 });
      }
      // ---- upper floors: windows, AC units, pipes
      for (let f = 1; f < floors; f++) {
        const nwin = Math.max(1, Math.floor((z1 - z0 - .6) / 2.3));
        for (let k = 0; k < nwin; k++) {
          const ww = 1.0 + R() * .45, wh = 1.25 + R() * .35;
          const wzc = z0 + (k + .5) * (z1 - z0) / nwin + (R() - .5) * .3;
          const wy0 = f * fh + .85;
          const lit = R() < .42 ? 1 : 0;
          const lc = hexc(['#ffc070', '#ffe2b0', '#a8f0ff', '#ff9ad0', '#ffd080', '#c0ffb0'][Math.floor(R() * 6)]);
          const xw = xf - s * .015;
          const za = wzc - ww / 2, zb = wzc + ww / 2;
          const q = s > 0 ? [[xw, wy0, za], [xw, wy0, zb], [xw, wy0 + wh, zb], [xw, wy0 + wh, za]] : [[xw, wy0, zb], [xw, wy0, za], [xw, wy0 + wh, za], [xw, wy0 + wh, zb]];
          const sil = lit && R() < .35 ? (R() < .6 ? 1 : 2) : 0;
          wins.quad(...q, [[0, 0], [1, 0], [1, 1], [0, 1]], lc, [lit, R() < .55 ? 1 : 0, sil, R() * 10]);
          // frame + sill (depth edges for the ink lines)
          const fc = hexc('#2b2a2c'), xo = xf - s * .09;
          const xa2 = Math.min(xf, xo), xb2 = Math.max(xf, xo);
          solid.box(xa2, xb2, wy0 - .08, wy0, za - .08, zb + .08, fc, [0, 0, 0, 0]);
          solid.box(xa2, xb2, wy0 + wh, wy0 + wh + .08, za - .08, zb + .08, fc, [0, 0, 0, 0]);
          solid.box(xa2, xb2, wy0, wy0 + wh, za - .08, za, fc, [0, 0, 0, 0]);
          solid.box(xa2, xb2, wy0, wy0 + wh, zb, zb + .08, fc, [0, 0, 0, 0]);
          if (lit && R() < .4) lights.push({ p: [xf - s * 1.0, wy0 + wh * .5, wzc], col: lc.map(v => v * .5), r: 1.4, flick: 0, prio: .15 });
          // AC unit under some windows
          if (R() < .38) {
            const ax0 = xf - s * .02, ax1 = xf - s * .34, ay = wy0 - .7, az = wzc + (R() - .5) * .4;
            solid.box(Math.min(ax0, ax1), Math.max(ax0, ax1), ay, ay + .55, az - .4, az + .4, hexc('#b8b4aa'), [0, 0, 0, 0]);
            const g = new THREE.CircleGeometry(.2, 16);
            const m = new THREE.Matrix4().makeRotationY(s < 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(ax1 - s * .005, ay + .27, az + .1);
            solid.geo(g, m, hexc('#1c1b1d'), [0, 0, 0, 0]);
            solid.box(Math.min(ax0, ax1 - s * .05), Math.max(ax0, ax1 - s * .05), ay - .05, ay, az - .45, az - .35, hexc('#444'), [0, 0, 0, 0]);
          }
        }
      }
      // pipes running up the facade
      const np = R() < .6 ? 1 + Math.floor(R() * 2) : 0;
      for (let k = 0; k < np; k++) {
        const pz = z0 + .2 + R() * (z1 - z0 - .4), pr = .04 + R() * .04, px = xf - s * (pr + .03);
        solid.cyl([px, 0, pz], [px, Hb + .2, pz], pr, 8, hexc(R() < .5 ? '#5a5650' : '#7a6e60'), [0, 0, 0, 0]);
        for (let y = 1.5; y < Hb; y += 2.2 + R()) solid.box(Math.min(xf, px - s * pr), Math.max(xf, px - s * pr), y, y + .06, pz - pr - .03, pz + pr + .03, hexc('#333'), [0, 0, 0, 0]);
      }
      // fire escape on a few buildings
      if (R() < .28 && floors > 3) {
        const fz0 = z0 + .3, fz1 = Math.min(z1 - .3, fz0 + 2.8), fd = 1.0, mc = hexc('#1e1c1e');
        for (let f = 1; f < floors; f++) {
          const y = f * fh;
          const xo = xf - s * fd;
          solid.box(Math.min(xf, xo), Math.max(xf, xo), y - .06, y, fz0, fz1, mc, [0, 0, 0, 0]);
          solid.box(Math.min(xo, xo + s * .04), Math.max(xo, xo + s * .04), y, y + 1.0, fz0, fz1, mc, [0, 0, 0, 0].map(v => v));
          for (let zz = fz0; zz <= fz1 + .01; zz += .35) solid.box(Math.min(xo, xo + s * .03), Math.max(xo, xo + s * .03), y, y + 1.0, zz - .015, zz + .015, mc, [0, 0, 0, 0]);
          solid.box(Math.min(xo, xo + s * .05), Math.max(xo, xo + s * .05), y + .95, y + 1.02, fz0, fz1, mc, [0, 0, 0, 0]);
          // stair
          const sg = new THREE.BoxGeometry(.6, .05, 3.4);
          const m = new THREE.Matrix4().makeRotationX(-Math.atan2(fh, 2.4) * (f % 2 ? 1 : -1)).setPosition(xf - s * .55, y - fh / 2, (fz0 + fz1) / 2);
          solid.geo(sg, m, mc, [0, 0, 0, 0]);
        }
      }
      // ---- signs
      // vertical lightboxes protruding into the alley
      const nv = (z1 - z0) > 5 ? 2 : 1;
      for (let k = 0; k < nv; k++) {
        if (R() < .15) continue;
        const sg = atlas.signs.filter(q => q.type === 'v')[signAt.v++ % 26];
        const sh = Math.min(Hb - 3.6, 2.0 + R() * 2.6);
        if (sh < 1.4) continue;
        const sw = sh / sg.aspect * 1.05;
        const sy0 = 3.2 + R() * Math.max(0, Hb - 3.6 - sh - .2);
        const szc = z0 + (k + .5) * (z1 - z0) / nv;
        const sx0 = xf - s * .25, sx1 = sx0 - s * sw;
        const thick = .22;
        const fid = sg.neon ? 1 + Math.floor(R() * 7) : flickIds();
        const r = sg.r, uvs = [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]];
        const xa = Math.min(sx0, sx1), xb = Math.max(sx0, sx1);
        // +z face (towards camera) and -z face, text readable from the street
        const za = szc - thick / 2, zb = szc + thick / 2;
        const outer = sx1, inner = sx0;
        signs.quad([s < 0 ? inner : outer, sy0, zb], [s < 0 ? outer : inner, sy0, zb], [s < 0 ? outer : inner, sy0 + sh, zb], [s < 0 ? inner : outer, sy0 + sh, zb], uvs, [1, 1, 1], [1, sg.emissive, fid, 0]);
        signs.quad([s < 0 ? outer : inner, sy0, za], [s < 0 ? inner : outer, sy0, za], [s < 0 ? inner : outer, sy0 + sh, za], [s < 0 ? outer : inner, sy0 + sh, za], uvs, [1, 1, 1], [1, sg.emissive, fid, 0]);
        // edges and brackets
        solid.box(xa, xb, sy0 - .06, sy0, za - .02, zb + .02, hexc('#202022'), [0, 0, 0, 0]);
        solid.box(xa, xb, sy0 + sh, sy0 + sh + .06, za - .02, zb + .02, hexc('#202022'), [0, 0, 0, 0]);
        solid.box(Math.min(outer, outer - s * .04), Math.max(outer, outer - s * .04), sy0, sy0 + sh, za, zb, hexc('#2a2a2c'), [0, 0, 0, 0]);
        solid.box(Math.min(xf, inner), Math.max(xf, inner), sy0 + .2, sy0 + .28, szc - .03, szc + .03, hexc('#18181a'), [0, 0, 0, 0]);
        solid.box(Math.min(xf, inner), Math.max(xf, inner), sy0 + sh - .28, sy0 + sh - .2, szc - .03, szc + .03, hexc('#18181a'), [0, 0, 0, 0]);
        const lc = sg.neon ? hexc(sg.color).map(v => v * 1.6) : hexc(sg.color).map(v => v * .75);
        lights.push({ p: [sx1 - s * .6, sy0 + sh / 2, szc + .4], col: lc, r: 2.3, flick: fid, prio: 1.4 });
      }
      // horizontal sign board above the shopfront
      if (R() < .7) {
        const sg = atlas.signs.filter(q => q.type === 'h')[signAt.h++ % 16];
        const bw = Math.min((z1 - z0) - .4, 3.6), bh = bw / sg.aspect;
        const bz0 = z0 + ((z1 - z0) - bw) / 2, by = 2.55 + R() * .2;
        const xb = xf - s * .1;
        const r = sg.r, uvs = [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]];
        const fid = sg.neon ? 1 + Math.floor(R() * 7) : 0;
        const q = s > 0 ? [[xb, by, bz0], [xb, by, bz0 + bw], [xb, by + bh, bz0 + bw], [xb, by + bh, bz0]] : [[xb, by, bz0 + bw], [xb, by, bz0], [xb, by + bh, bz0], [xb, by + bh, bz0 + bw]];
        signs.quad(...q, uvs, [1, 1, 1], [1, sg.emissive * .9, fid, 0]);
        solid.box(Math.min(xf, xb), Math.max(xf, xb), by - .05, by + bh + .05, bz0 - .05, bz0 + bw + .05, hexc('#1a1a1c'), [0, 0, 0, 0]);
        lights.push({ p: [xf - s * 1.0, by + bh / 2, bz0 + bw / 2], col: hexc(sg.neon ? sg.color : sg.color).map(v => v * .55), r: 1.8, flick: fid, prio: .5 });
      }
      // posters
      if (R() < .5) {
        const pr = atlas.posters[Math.floor(R() * atlas.posters.length)].r;
        const pz = z0 + .3 + R() * Math.max(.1, (z1 - z0) - 1.2), py = 1.0 + R() * .4, xp = xf - s * .006;
        const q = s > 0 ? [[xp, py, pz], [xp, py, pz + .5], [xp, py + .68, pz + .5], [xp, py + .68, pz]] : [[xp, py, pz + .5], [xp, py, pz], [xp, py + .68, pz], [xp, py + .68, pz + .5]];
        signs.quad(...q, [[pr.u0, pr.v0], [pr.u1, pr.v0], [pr.u1, pr.v1], [pr.u0, pr.v1]], [1, 1, 1], [1, -1, 0, 0]);
      }
      z = z1; bi++;
    }
  }
  // ---- the far end: low embankment wall and railing, open sky beyond
  walls.box(-14, 14, 0, .9, -27.2, -26.6, hexc('#5a5a5e'), [3, 2, 0, 0]);
  for (let x = -13; x <= 13; x += 1.1) solid.box(x - .03, x + .03, .9, 1.9, -26.95, -26.85, hexc('#1c1c1e'), [0, 0, 0, 0]);
  solid.box(-14, 14, 1.85, 1.92, -27, -26.8, hexc('#1c1c1e'), [0, 0, 0, 0]);
  // buildings flanking the cross street (low, set back so the moon stays open)
  walls.box(-30, -9, 0, 7.5, -24, -17, hexc('#4a4650'), [5, 1, 0, 0]);
  walls.box(9, 30, 0, 5.5, -24, -17, hexc('#4a4a50'), [6, 2, 0, 0]);

  // ---- utility poles with transformers, a sodium street lamp
  const poles = [[-2.55, 9.5], [2.6, -3.5], [-2.6, -13.2], [2.55, 22]];
  const poleTops = [];
  poles.forEach(([px, pz], i) => {
    const ph = 10.5 + (i % 2) * 1.2;
    solid.cyl([px, 0, pz], [px, ph, pz], .17, 10, hexc('#6a6862'), [0, 0, 0, 0], .13);
    for (const [yy, w] of [[ph - .5, 1.5], [ph - 1.4, 1.1]]) solid.box(px - w / 2, px + w / 2, yy, yy + .1, pz - .06, pz + .06, hexc('#2a2826'), [0, 0, 0, 0]);
    if (i % 2 === 0) solid.cyl([px + .35 * Math.sign(-px), ph - 3.2, pz + .2], [px + .35 * Math.sign(-px), ph - 2.2, pz + .2], .22, 10, hexc('#5c5a58'), [0, 0, 0, 0]);
    // step bolts
    for (let y = 2; y < ph - 1; y += .45) solid.box(px - .2, px + .2, y, y + .03, pz - .015, pz + .015, hexc('#333'), [0, 0, 0, 0]);
    poleTops.push([px, ph - .45, pz], [px - .7, ph - .45, pz], [px + .7, ph - .45, pz], [px, ph - 1.35, pz], [px - .5, ph - 1.35, pz], [px + .5, ph - 1.35, pz]);
    if (i === 2) { // sodium lamp arm
      const ax = px + 1.4;
      solid.cyl([px, 6.2, pz], [ax, 6.6, pz], .045, 6, hexc('#2a2a2a'), [0, 0, 0, 0]);
      solid.box(ax - .25, ax + .25, 6.45, 6.62, pz - .12, pz + .12, hexc('#2a2a2a'), [0, 0, 0, 0]);
      solid.box(ax - .2, ax + .2, 6.4, 6.46, pz - .09, pz + .09, hexc('#ffb050'), [1.6, 0, 0, 0]);
      lights.push({ p: [ax, 6.0, pz + .3], col: [1.9, 1.0, .32], r: 5.5, flick: 0, prio: 3 });
    }
  });

  // ---- power cables: dozens of sagging catenaries, ink silhouettes against the sky
  const cableCol = hexc('#0c0b0e');
  const facadeAt = (s, z) => facades.find(f => f.s === s && z >= f.z0 && z <= f.z1) || facades.find(f => f.s === s);
  const addCable = (a, b, sag, r) => {
    const pts = [];
    const n = 14;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]);
    }
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)));
    const g = new THREE.TubeGeometry(curve, 30, r, 5, false);
    // sway weight in aInfo.y (0 at the ends, 1 in the middle)
    const pos = g.attributes.position; const cnt = pos.count;
    const base = cables.count;
    cables.geo(g, new THREE.Matrix4(), cableCol, [0, 0, R(), 1]);
    for (let k = 0; k < cnt; k++) {
      const ring = Math.floor(k / 6), t = ring / 30;
      cables.f[(base + k) * 4 + 1] = 4 * t * (1 - t) * (.5 + sag * .5);
    }
  };
  // across the alley, wall to wall
  for (let k = 0; k < 46; k++) {
    const z = lerp(ZF + .3, 30, Math.pow(R(), .8));
    const fa = facadeAt(-1, z), fb = facadeAt(1, z + (R() - .5) * 6);
    const ya = 3.6 + R() * Math.max(1, Math.min(fa.Hb, 15) - 4), yb = 3.6 + R() * Math.max(1, Math.min(fb.Hb, 15) - 4);
    const zb = z + (R() - .5) * 6;
    addCable([fa.xf, ya, z], [fb.xf, yb, zb], .25 + R() * .9, .012 + R() * .012);
  }
  // low cables at the far end that cross the moon
  for (let k = 0; k < 9; k++) {
    const z = ZF + .2 + R() * 8;
    const ya = 4.0 + R() * 3.5, yb = 4.0 + R() * 3.5;
    addCable([-3.05, ya, z], [3.05, yb, z + (R() - .5) * 3], .3 + R() * .6, .014 + R() * .01);
  }
  // pole to pole along the alley, and pole to walls
  for (let i = 0; i < poles.length - 1; i++) {
    for (let k = 0; k < 5; k++) {
      const a = poleTops[i * 6 + k], b = poleTops[(i + 1) * 6 + ((k + 1) % 6)];
      addCable(a, b, .6 + R() * 1.4, .014);
    }
  }
  for (let i = 0; i < poleTops.length; i += 2) {
    const a = poleTops[i], s = a[0] < 0 ? 1 : -1, z = a[2] + (R() - .5) * 8;
    const f = facadeAt(s, z);
    addCable(a, [f.xf, 4 + R() * Math.min(9, f.Hb - 4), z], .3 + R() * .5, .012);
  }
  // cables along the walls
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const y = 3 + R() * 6, x = s * (2.92 - k * .02);
    addCable([x, y, ZF], [x, y + (R() - .5), 30], 0.15, .02);
  }

  // ---- materials & meshes
  const matWall = worldMat(FRAG_WALL), matWin = worldMat(FRAG_WINDOW), matSolid = worldMat(FRAG_SOLID);
  const matSign = worldMat(FRAG_SIGN, { uniforms: { uAtlas: { value: atlas.tex } }, side: THREE.DoubleSide });
  const matCable = worldMat(FRAG_SOLID, { sway: true });
  const meshes = [
    new THREE.Mesh(walls.build(), matWall), new THREE.Mesh(wins.build(), matWin),
    new THREE.Mesh(solid.build(), matSolid), new THREE.Mesh(signs.build(), matSign),
    new THREE.Mesh(cables.build(), matCable),
  ];
  meshes.forEach(m => { m.frustumCulled = false; scene.add(m); });

  // ground
  const gg = new THREE.PlaneGeometry(40, 90, 1, 1); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, 10);
  const gb = new MB(); gb.geo(gg, new THREE.Matrix4(), [1, 1, 1], [0, 0, 0, 0]);
  const matGround = worldMat(FRAG_GROUND, { uniforms: { uReflTex: { value: null }, uReflMat: { value: new THREE.Matrix4() } } });
  const ground = new THREE.Mesh(gb.build(), matGround); ground.frustumCulled = false; scene.add(ground);

  // sky dome (follows the camera), skyline layers, moon
  const sb = new MB(); sb.geo(new THREE.SphereGeometry(1500, 48, 24), new THREE.Matrix4(), [1, 1, 1], [0, 0, 0, 0]);
  const matSky = worldMat(FRAG_SKY, { side: THREE.BackSide });
  matSky.depthWrite = true;
  const sky = new THREE.Mesh(sb.build(), matSky); sky.frustumCulled = false; scene.add(sky);
  const sl = new MB();
  [[-180, 0, 11, 20], [-320, 1, 22, 40], [-560, 2, 38, 70]].forEach(([z, layer, hmax, hplane]) => {
    const w = 1400;
    sl.quad([-w, -4, z], [w, -4, z], [w, hplane, z], [-w, hplane, z], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1], [layer, hmax, hplane + 4, 0]);
  });
  const skyline = new THREE.Mesh(sl.build(), worldMat(FRAG_SKYLINE)); skyline.frustumCulled = false; scene.add(skyline);
  const mb = new MB(); mb.geo(new THREE.PlaneGeometry(2, 2), new THREE.Matrix4(), [1, 1, 1], [0, 0, 0, 0]);
  const moon = new THREE.Mesh(mb.build(), worldMat(FRAG_MOON)); moon.frustumCulled = false; scene.add(moon);

  return { meshes, ground, sky, skyline, moon, lights, matGround, facades };
}
