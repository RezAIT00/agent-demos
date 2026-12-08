// The container for all 24 slices: chunked static geometry, instanced detail, people, creatures,
// moving vehicles and boats, and every local light.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { thetaOf, breathe } from './hours.js';
import { keepSamples } from './flight.js';
import { X, Z, polar } from './layout.js';

export const BANDS = [0, 250, 400, 560, 690, 800, 920, 1055, 1250, 1445, 1580, 1700, 1830, 1960, 2100, 2300, 2600];
export const bandOf = (r) => { for (let i = 0; i < BANDS.length - 1; i++) if (r < BANDS[i + 1]) return i; return BANDS.length - 2; };

const DETAIL_FADE = [300, 430];

export class World {
  constructor(materials, hours) {
    this.mats = materials;
    this.hours = hours;
    this.protos = new Map();
    this.wedges = [];
    for (let k = 0; k < 24; k++) {
      const group = new THREE.Group();
      group.rotation.y = -thetaOf(k);
      group.matrixAutoUpdate = true;
      this.wedges.push({ k, group, chunks: new Map(), movers: [], dynLights: [], meshes: [], moverMeshes: new Map(), lamps: [], extras: [] });
    }
    this.keep = keepSamples();
    this.keepGrid = this.keep.map((list) => {
      const grid = new Map();
      for (const s of list) {
        const key = `${Math.floor(s[0] / 40)},${Math.floor(s[2] / 40)}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(s);
      }
      return grid;
    });
    this.exclusions = Array.from({ length: 24 }, () => []); // circles reserved by set pieces
    this.heightBoxes = Array.from({ length: 24 }, () => []); // for the explore camera
    this.stats = { tris: 0, people: 0, lights: 0, instances: 0 };
    this.drips = Array.from({ length: 24 }, () => []);
    this.emitters = Array.from({ length: 24 }, () => []); // steam, smoke, beams: drawn by the effects pass
  }
  emitter(k, e) { this.emitters[k].push(e); }

  // highest a structure with footprint radius `rad` may rise at (x, z) without touching the film camera
  ceiling(k, x, z, rad = 0) {
    let best = Infinity;
    const grid = this.keepGrid[k];
    const R = rad + 12;
    for (let gx = Math.floor((x - R) / 40); gx <= Math.floor((x + R) / 40); gx++) {
      for (let gz = Math.floor((z - R) / 40); gz <= Math.floor((z + R) / 40); gz++) {
        const list = grid.get(`${gx},${gz}`);
        if (!list) continue;
        for (const s of list) {
          const d = Math.hypot(s[0] - x, s[2] - z);
          if (d < rad + s[3]) best = Math.min(best, s[1] - Math.min(s[3], 4.5));
        }
      }
    }
    return best;
  }

  // tight clearance for low things (shopfronts, stalls, people): only what the camera would really hit
  headroom(k, x, z) {
    let best = Infinity;
    const grid = this.keepGrid[k];
    for (let gx = Math.floor((x - 6) / 40); gx <= Math.floor((x + 6) / 40); gx++) {
      for (let gz = Math.floor((z - 6) / 40); gz <= Math.floor((z + 6) / 40); gz++) {
        const list = grid.get(`${gx},${gz}`);
        if (!list) continue;
        for (const s of list) {
          const cam = s[3] > 5;
          if (Math.hypot(s[0] - x, s[2] - z) < (cam ? 4.2 : 1.9)) best = Math.min(best, s[1] - (cam ? 1.3 : 0.5));
        }
      }
    }
    return best;
  }

  reserve(k, x, z, rad) { this.exclusions[k].push([x, z, rad]); }
  reserveRect(k, r0, r1, phi0, phi1) { this.exclusions[k].push({ r0, r1, phi0, phi1 }); }
  isReserved(k, x, z, rad = 0) {
    for (const e of this.exclusions[k]) {
      if (Array.isArray(e)) {
        if (Math.hypot(e[0] - x, e[1] - z) < e[2] + rad) return true;
      } else {
        const [r, phi] = polar(x, z);
        const dphi = rad / Math.max(r, 1);
        if (r > e.r0 - rad && r < e.r1 + rad && phi > e.phi0 - dphi && phi < e.phi1 + dphi) return true;
      }
    }
    return false;
  }

  chunk(k, r) {
    const w = this.wedges[k];
    const bi = bandOf(r);
    let c = w.chunks.get(bi);
    if (!c) {
      c = { k, bi, builders: new Map(), instances: new Map(), people: [], creatures: new Map(), lights: [] };
      w.chunks.set(bi, c);
    }
    return c;
  }
  _builder(k, r, name, kind) {
    const c = this.chunk(k, r);
    let b = c.builders.get(name);
    if (!b) { b = new Builder(kind); c.builders.set(name, b); }
    return b;
  }
  solid(k, r) { return this._builder(k, r, 'solid', 'solid'); }
  detail(k, r) { return this._builder(k, r, 'detail', 'solid'); }
  micro(k, r) { return this._builder(k, r, 'micro', 'solid'); }       // very small things, short range
  sway(k, r) { return this._builder(k, r, 'sway', 'solid'); }
  facade(k, r) { return this._builder(k, r, 'facade', 'facade'); }
  terrain(k, r) { return this._builder(k, r, 'terrain', 'terrain'); }
  foliage(k, r) { return this._builder(k, r, 'foliage', 'foliage'); }

  proto(name, def) { if (!this.protos.has(name)) this.protos.set(name, def); return name; }

  // place a prototype; s may be a number or [sx,sy,sz]
  inst(k, name, x, y, z, ry = 0, s = 1, color = null) {
    const [r] = polar(x, z);
    const c = this.chunk(k, r);
    let list = c.instances.get(name);
    if (!list) { list = []; c.instances.set(name, list); }
    list.push({ x, y, z, ry, s, color });
    this.stats.instances++;
  }

  // person: {x,y,z,heading, pose, scale, acc, shirt:[r,g,b], pants, path: [kind,len,cycles,phase]}
  person(k, p) {
    const [r] = polar(p.x, p.z);
    this.chunk(k, r).people.push(p);
    this.stats.people++;
  }

  creature(k, type, c) { // c: {x,y,z,heading, rx, rz, cycles, phase, scale, flap, kind, seed}
    const [r] = polar(c.x, c.z);
    const ch = this.chunk(k, r);
    let list = ch.creatures.get(type);
    if (!list) { list = []; ch.creatures.set(type, list); }
    list.push(c);
  }

  // group: LG.*, cone: cos of half angle (<= -1 means omni)
  light(k, x, y, z, radius, color, intensity, group = 1, dir = null, cone = -2, glow = true) {
    const [r] = polar(x, z);
    this.chunk(k, r).lights.push([x, y, z, radius, color[0] * intensity, color[1] * intensity, color[2] * intensity, group,
      dir ? dir[0] : 0, dir ? dir[1] : -1, dir ? dir[2] : 0, cone, glow ? 1 : 0]);
    this.stats.lights++;
  }

  solidBox(k, x, z, hw, hd, ry, top) { this.heightBoxes[k].push([x, z, hw, hd, Math.cos(ry), Math.sin(ry), top]); }

  mover(k, m) { this.wedges[k].movers.push(m); }
  extra(k, geometry, material) { this.wedges[k].extras.push([geometry, material]); }

  _mesh(w, geo, mat, { cast = true, maxDist = 0 } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    return this._register(w, mesh, { cast, maxDist });
  }
  _register(w, mesh, { cast = true, maxDist = 0, wedgeIndex = w.k } = {}) {
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.userData.main = mesh.material;
    mesh.userData.depth = mesh.material.userData.depth || null;
    mesh.userData.cast = cast;
    mesh.userData.maxDist = maxDist;
    mesh.userData.wedge = wedgeIndex;
    const g = mesh.geometry;
    if (mesh.isInstancedMesh) { mesh.computeBoundingSphere(); mesh.userData.center = mesh.boundingSphere.center.clone(); mesh.userData.radius = mesh.boundingSphere.radius; }
    else { if (!g.boundingSphere) g.computeBoundingSphere(); mesh.userData.center = g.boundingSphere.center.clone(); mesh.userData.radius = g.boundingSphere.radius; }
    w.group.add(mesh);
    w.meshes.push(mesh);
    return mesh;
  }

  finalize(peopleProtos, creatureProtos) {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (const w of this.wedges) {
      const k = w.k;
      for (const c of w.chunks.values()) {
        // merged static geometry
        for (const [name, b] of c.builders) {
          if (b.empty) continue;
          const geo = b.build();
          this.stats.tris += b.triangles;
          if (name === 'solid') this._mesh(w, geo, this.mats.get('solid', k));
          else if (name === 'detail') this._mesh(w, geo, this.mats.get('solid', k, { fade: DETAIL_FADE }), { maxDist: DETAIL_FADE[1] });
          else if (name === 'micro') this._mesh(w, geo, this.mats.get('solid', k, { fade: [120, 175] }), { maxDist: 175, cast: false });
          else if (name === 'sway') this._mesh(w, geo, this.mats.get('solid', k, { sway: true, fade: DETAIL_FADE, doubleSide: true }), { maxDist: DETAIL_FADE[1] });
          else if (name === 'facade') this._mesh(w, geo, this.mats.get('facade', k));
          else if (name === 'terrain') this._mesh(w, geo, this.mats.get('terrain', k));
          else if (name === 'foliage') this._mesh(w, geo, this.mats.get('foliage', k));
          else if (name === 'water') this._mesh(w, geo, this.mats.get('water', k), { cast: false });
          else if (name === 'cavity') this._mesh(w, geo, this.mats.get('solid', k, { doubleSide: true }), { cast: false });
        }
        c.builders.clear();
        // instanced prototypes
        for (const [name, list] of c.instances) {
          const def = this.protos.get(name);
          if (!def) throw new Error('unknown prototype ' + name);
          const useColor = !!def.instanceColor;
          const opts = { instancing: true, instanceColor: useColor, fade: def.fade, near: def.near, sway: def.sway, doubleSide: def.doubleSide };
          const mat = this.mats.get(def.kind || 'solid', k, opts);
          const mesh = new THREE.InstancedMesh(def.geometry, mat, list.length);
          list.forEach((it, i) => {
            dummy.position.set(it.x, it.y, it.z);
            dummy.rotation.set(0, it.ry, 0);
            if (Array.isArray(it.s)) dummy.scale.set(it.s[0], it.s[1], it.s[2]); else dummy.scale.setScalar(it.s);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            if (useColor) mesh.setColorAt(i, color.setRGB(...(it.color || [1, 1, 1]), THREE.LinearSRGBColorSpace));
          });
          mesh.instanceMatrix.needsUpdate = true;
          this.stats.tris += (def.geometry.index.count / 3) * list.length;
          this._register(w, mesh, { cast: def.cast !== false, maxDist: def.fade ? def.fade[1] : 0 });
        }
        c.instances.clear();
        if (c.people.length) this._people(w, c.people, peopleProtos);
        for (const [type, list] of c.creatures) this._creatures(w, list, creatureProtos[type]);
        if (c.lights.length) w.lamps.push(this._lamps(c.lights));
        c.lights = [];
      }
      this._movers(w);
      for (const [geo, mat] of w.extras) this._mesh(w, geo, mat, { cast: false });
    }
  }

  _people(w, list, protos) {
    const n = list.length;
    const iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iC = new Float32Array(n * 4), sh = new Float32Array(n * 3), pa = new Float32Array(n * 3);
    const center = new THREE.Vector3();
    list.forEach((p, i) => {
      iA.set([p.x, p.y, p.z, p.heading || 0], i * 4);
      iB.set(p.path || [0, 0, 0, 0], i * 4);
      iC.set([p.pose || 0, p.scale || 1, p.acc || 0, p.seed ?? (i * 0.618 + w.k * 0.137) % 1 * 100], i * 4);
      sh.set(p.shirt || [0.5, 0.5, 0.5], i * 3);
      pa.set(p.pants || [0.15, 0.17, 0.22], i * 3);
      center.add(dummyV.set(p.x, p.y, p.z));
    });
    center.multiplyScalar(1 / n);
    let radius = 0;
    for (const p of list) radius = Math.max(radius, center.distanceTo(dummyV.set(p.x, p.y, p.z)) + (p.path ? Math.abs(p.path[1]) : 0) + 3);
    const attrs = {
      iA: new THREE.InstancedBufferAttribute(iA, 4), iB: new THREE.InstancedBufferAttribute(iB, 4),
      iC: new THREE.InstancedBufferAttribute(iC, 4), instanceColor: new THREE.InstancedBufferAttribute(sh, 3),
      iPants: new THREE.InstancedBufferAttribute(pa, 3),
    };
    const make = (proto, near, fade, cast, maxDist) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = proto.index;
      for (const name of Object.keys(proto.attributes)) g.setAttribute(name, proto.attributes[name]);
      for (const [name, a] of Object.entries(attrs)) g.setAttribute(name, a);
      g.instanceCount = n;
      g.boundingSphere = new THREE.Sphere(center.clone(), radius);
      const mat = this.mats.get('people', w.k, { near, fade });
      const mesh = new THREE.Mesh(g, mat);
      this._register(w, mesh, { cast, maxDist });
    };
    make(protos.high, [-62, -62], [0, 0], true, 62 + 0);
    make(protos.low, [62, 62], [520, 700], false, 700);
  }

  _creatures(w, list, proto) {
    const n = list.length;
    const iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iC = new Float32Array(n * 4);
    const center = new THREE.Vector3();
    list.forEach((c, i) => {
      iA.set([c.x, c.y, c.z, c.heading || 0], i * 4);
      iB.set([c.rx || 0, c.rz || 0, c.cycles || 0, c.phase || 0], i * 4);
      iC.set([c.scale || 1, c.flap || 0, c.kind ?? 0, c.seed ?? i * 1.7], i * 4);
      center.add(dummyV.set(c.x, c.y, c.z));
    });
    center.multiplyScalar(1 / n);
    let radius = 0;
    for (const c of list) radius = Math.max(radius, center.distanceTo(dummyV.set(c.x, c.y, c.z)) + Math.max(c.rx || 0, c.rz || 0) + 8);
    const g = new THREE.InstancedBufferGeometry();
    g.index = proto.geometry.index;
    for (const name of Object.keys(proto.geometry.attributes)) g.setAttribute(name, proto.geometry.attributes[name]);
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4));
    g.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4));
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(iC, 4));
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(center, radius);
    const mat = this.mats.get('creature', w.k, { fade: proto.fade });
    const mesh = new THREE.Mesh(g, mat);
    this._register(w, mesh, { cast: proto.cast !== false, maxDist: proto.fade ? proto.fade[1] : 0 });
  }

  _lamps(lights) {
    const n = lights.length;
    const iPos = new Float32Array(n * 4), iCol = new Float32Array(n * 4), iDir = new Float32Array(n * 4);
    const glowIdx = [];
    const box = new THREE.Box3();
    lights.forEach((l, i) => {
      iPos.set([l[0], l[1], l[2], l[3]], i * 4);
      iCol.set([l[4], l[5], l[6], l[7]], i * 4);
      iDir.set([l[8], l[9], l[10], l[11]], i * 4);
      if (l[12]) glowIdx.push(i);
      box.expandByPoint(dummyV.set(l[0], l[1], l[2]));
    });
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    sphere.radius += 45;
    const m = glowIdx.length;
    const gPos = new Float32Array(m * 4), gCol = new Float32Array(m * 4), gDir = new Float32Array(m * 4);
    glowIdx.forEach((i, j) => {
      gPos.set(iPos.subarray(i * 4, i * 4 + 4), j * 4);
      gCol.set(iCol.subarray(i * 4, i * 4 + 4), j * 4);
      gDir.set(iDir.subarray(i * 4, i * 4 + 4), j * 4);
    });
    return { iPos, iCol, iDir, gPos, gCol, gDir, count: n, glowCount: m, sphere };
  }

  _movers(w) {
    const groups = new Map();
    for (const m of w.movers) {
      if (!groups.has(m.proto)) groups.set(m.proto, []);
      groups.get(m.proto).push(m);
    }
    for (const [name, list] of groups) {
      const def = this.protos.get(name);
      if (!def) throw new Error('unknown prototype ' + name);
      const useColor = !!def.instanceColor;
      const mat = this.mats.get(def.kind || 'solid', w.k, { instancing: true, instanceColor: useColor, fade: def.fade });
      const mesh = new THREE.InstancedMesh(def.geometry, mat, list.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const color = new THREE.Color();
      list.forEach((mv, i) => { if (useColor) mesh.setColorAt(i, color.setRGB(...(mv.color || [1, 1, 1]), THREE.LinearSRGBColorSpace)); });
      mesh.frustumCulled = false;
      mesh.userData.main = mat;
      mesh.userData.depth = mat.userData.depth;
      mesh.userData.cast = def.cast !== false;
      mesh.userData.maxDist = 0; // the shader fades them; their bounds move
      mesh.userData.wedge = w.k;
      mesh.userData.dynamic = true;
      mesh.matrixAutoUpdate = false;
      w.group.add(mesh);
      w.meshes.push(mesh);
      w.moverMeshes.set(name, { mesh, list });
    }
  }

  // hand the boats nearest in size to the water shader so they leave wakes
  _wakes(w) {
    const water = this.mats.get('water', w.k);
    const A = water.uniforms.uBoatA.value, B = water.uniforms.uBoatB.value;
    let n = 0;
    if (!w.wakeList) w.wakeList = w.movers.filter((m) => m.wake).sort((a, b) => b.wake[0] - a.wake[0]).slice(0, A.length);
    for (const m of w.wakeList) {
      const s = m.state;
      if (s.hidden) continue;
      A[n].set(s.x, s.z, Math.sin(s.heading), Math.cos(s.heading));
      B[n].set(m.wake[0], m.wake[1], s.speed ?? 0, m.wake[2]);
      n++;
    }
    for (; n < B.length; n++) B[n].set(0, 0, 0, 0);
  }

  // pose everything that moves, and the wedges themselves, at time t
  update(t, visible) {
    const d = breathe(t);
    const dummy = this._dummy || (this._dummy = new THREE.Object3D());
    for (const w of this.wedges) {
      const th = thetaOf(w.k);
      w.group.position.set(d * Math.sin(th), 0, -d * Math.cos(th));
      w.group.updateMatrix();
      w.group.updateMatrixWorld(true);
      w.dynLights.length = 0;
      for (const m of w.movers) { m.state = m.state || {}; m.update(t, m.state); }
      this._wakes(w);
      for (const { mesh, list } of w.moverMeshes.values()) {
        list.forEach((m, i) => {
          const s = m.state;
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(s.pitch || 0, s.heading, s.roll || 0, 'YXZ');
          dummy.scale.setScalar(s.hidden ? 0.0001 : m.scale || 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const m of w.movers) {
        if (!m.lights || m.state.hidden) continue;
        const s = m.state, c = Math.cos(s.heading), sn = Math.sin(s.heading);
        for (const l of m.lights) {
          // light offsets are in the vehicle's frame, +z forward
          const x = s.x + l[0] * c + l[2] * sn, z = s.z - l[0] * sn + l[2] * c;
          const dx = l[8] * c + l[10] * sn, dz = -l[8] * sn + l[10] * c;
          w.dynLights.push([x, s.y + l[1], z, l[3], l[4], l[5], l[6], l[7], dx, l[9], dz, l[11], l[12]]);
        }
      }
    }
  }
}

const dummyV = new THREE.Vector3();
export { X, Z };
