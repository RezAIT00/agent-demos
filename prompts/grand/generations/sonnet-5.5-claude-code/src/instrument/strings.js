// All the strings. The speaking length is displaced in the vertex shader from the physics'
// modal state; the non-speaking lengths, duplex bars, cloth mutes, hitch pins and loops are
// static. Near the camera the copper winding is a real geometric helix.
import * as THREE from 'three';
import { createBins, mix3, T, tube, rod, cyl, lathe, rbox, sweep, roundRect, clamp } from './geom.js';
import { LAST_DAMPER_NOTE } from '../piano-data/scale.js';

const PLAIN = 0, WOUND = 1;
// The library's winding shades nearly half of every turn, which at citizen size reads as a
// spring with gaps. Wound turns touch: give that back and leave a hairline between them.
const TOUCHING = /* glsl */ `
  float turnS = vGUv.x / 1.2 + vGUv.y;
  float across = abs(fract(turnS) * 2.0 - 1.0);
  float near = clamp(1.8 - fwidth(turnS) * 3.2, 0.0, 1.0);
  diffuseColor.rgb /= mix(1.0, 1.0 - 0.55 * smoothstep(0.55, 0.98, across), near);
  diffuseColor.rgb *= 1.0 - 0.36 * smoothstep(0.84, 0.99, across) * near;`;
// drawn wire: a little warm, so it mirrors the amber stage as much as the blue night
export const STEEL = { color: [0.74, 0.66, 0.54], metalness: 0.82, roughness: 0.27 };

function template(segments, radial) {
  const pos = new Float32Array((segments + 1) * (radial + 1) * 3);
  const idx = [];
  let o = 0;
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= radial; j++) {
      pos[o++] = i / segments;
      pos[o++] = j / radial;
      pos[o++] = 0;
    }
  }
  const w = radial + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * w + j, b = a + 1, c = a + w + 1, d = a + w;
      idx.push(a, b, d, b, c, d);
    }
  }
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  return {
    position: new THREE.BufferAttribute(pos, 3),
    normal: new THREE.BufferAttribute(nor, 3),
    uv: new THREE.BufferAttribute(new Float32Array((segments + 1) * (radial + 1) * 2), 2),
    index: pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1),
  };
}

const SHADER_PARS = (glsl) => /* glsl */ `
${glsl}
attribute float aString;
attribute float aModes;
attribute vec2 aWindow;
vec2 grandWaveN(float id, float s, int n) {
  int row = int(id + 0.5);
  float th = 3.14159265358979 * s;
  float c1 = cos(th), s1 = sin(th);
  float sPrev = 0.0, sCur = s1, cPrev = 1.0, cCur = c1;
  float u = 0.0, du = 0.0;
  for (int i = 0; i < STRING_MODES; i++) {
    if (i >= n) break;
    float q = texelFetch(uStringModes, ivec2(i, row), 0).r;
    u += q * sCur;
    du += q * float(i + 1) * 3.14159265358979 * cCur;
    float sNext = 2.0 * c1 * sCur - sPrev;
    float cNext = 2.0 * c1 * cCur - cPrev;
    sPrev = sCur; sCur = sNext; cPrev = cCur; cCur = cNext;
  }
  return vec2(u, du);
}
// winding pitch = diameter of the copper wrap wire
float grandWrap(float id) {
  float core = stringCoreRadius(id);
  return core > 0.0 ? max(stringRadius(id) - core, 0.28) : 0.0;
}
// 1 well inside the detailed window, 0 outside it (s in 0..1, len in units)
float grandInWindow(float s, float len, float inset) {
  if (aWindow.y <= aWindow.x) return 0.0;
  return smoothstep(inset, inset + 4.0, (s - aWindow.x) * len) * smoothstep(inset, inset + 4.0, (aWindow.y - s) * len);
}
`;

const FRAME = /* glsl */ `
  vec3 gA = stringRest(aString, 0.0), gB = stringRest(aString, 1.0);
  float gLen = distance(gA, gB);
  float gAng = position.y * 6.28318530718;
  float gWrapW = grandWrap(aString);
`;

const PLACE = /* glsl */ `
  vec2 gw = grandWaveN(aString, gS, int(aModes + 0.5));
  vec3 gC = mix(gA, gB, gS);
  gC.y += gw.x;
  vec3 gT = gB - gA;
  gT.y += gw.y;
  gT = normalize(gT);
  vec3 gSide = normalize(cross(gT, vec3(0.0, 1.0, 0.0)));
  vec3 gUp = cross(gSide, gT);
  vec3 gRad = gSide * cos(gAng) + gUp * sin(gAng);
`;

export function createStrings(ctx) {
  const { materials: M, layout, stringState, quality } = ctx;
  const live = quality === 'live';
  const group = new THREE.Group();
  group.name = 'strings';
  const strings = layout.strings;

  // ------------------------------------------------------------ the speaking lengths
  const lods = live
    ? [[220, 8], [90, 5], [6, 8], [4, 5]]
    : [[620, 12], [240, 6], [10, 12], [6, 6]];
  const sets = [];
  const classes = [];
  if (stringState) {
    for (const kind of [PLAIN, WOUND]) {
      const list = strings.filter((s) => (s.wound ? WOUND : PLAIN) === kind);
      for (let lod = 0; lod < 4; lod++) {
        const t = template(lods[lod][0], lods[lod][1]);
        const g = new THREE.InstancedBufferGeometry();
        g.index = t.index;
        for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, t[name]);
        const aString = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1);
        const aModes = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1);
        const aWindow = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2);
        g.setAttribute('aString', aString);
        g.setAttribute('aModes', aModes);
        g.setAttribute('aWindow', aWindow);
        g.instanceCount = list.length;
        const mesh = new THREE.Mesh(g, kind === WOUND ? M.get('copperWinding', 'bright', { uDepth: 0.14 }) : M.get('steel', 'wire', STEEL));
        mesh.name = `strings-${kind}-${lod}`;
        mesh.frustumCulled = false;
        mesh.userData.castShadow = lod === 0 || lod === 2;
        M.animate(mesh, {
          fragment: kind === WOUND ? TOUCHING : '',
          key: `grand-strings-${kind}`,
          uniforms: stringState.uniforms,
          pars: SHADER_PARS(stringState.glsl),
          normal: `
            ${FRAME}
            float gS = position.x;
            ${PLACE}
            objectNormal = gRad;`,
          position: `
            ${FRAME}
            float gS = position.x;
            ${PLACE}
            float gR = stringRadius(aString) - grandInWindow(gS, gLen, 7.0) * gWrapW * 1.05;
            transformed = gC + gRad * gR;
            grandUv = vec2(gS * gLen * (gWrapW > 0.0 ? 1.2 / gWrapW : 1.0), position.y);
            grandAnchor = vec3(gS * gLen, sin(gAng) * 0.5, aString * 7.13);`,
        });
        group.add(mesh);
        sets.push({ kind, lod, mesh, geometry: g, aString, aModes, aWindow });
      }
      classes.push(list);
    }
  }

  // ------------------------------------------------------------ the geometric helix
  const DETAIL = 4;
  const SEG = 2400, RAD = 24, PER_TURN = 12;
  const RIPPLE = 0.2; // depth of the valley between two turns, in wraps
  let detail = null;
  if (stringState && !live) {
    const t = template(SEG, RAD);
    const g = new THREE.InstancedBufferGeometry();
    g.index = t.index;
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, t[name]);
    const aString = new THREE.InstancedBufferAttribute(new Float32Array(DETAIL), 1);
    const aModes = new THREE.InstancedBufferAttribute(new Float32Array(DETAIL), 1);
    const aWindow = new THREE.InstancedBufferAttribute(new Float32Array(DETAIL * 2), 2);
    g.setAttribute('aString', aString);
    g.setAttribute('aModes', aModes);
    g.setAttribute('aWindow', aWindow);
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, M.get('copperWinding', 'bright', { uDepth: 0.14 }));
    mesh.name = 'strings-winding-detail';
    mesh.frustumCulled = false;
    // an even grid with a shallow ripple: each turn lies against the next, with no way through
    const shape = `
      float gLenS = grandWrap(aString) > 0.0 ? gLen : 1.0;
      float gS = mix(aWindow.x, aWindow.y, position.x);
      float gPh = fract((gS * gLenS) / max(gWrapW, 0.01) + position.y) * 2.0 - 1.0;
      float gProf = sqrt(max(1.0 - gPh * gPh, 0.0));
      float gFade = grandInWindow(gS, gLenS, 0.0);
    `;
    const helix = {
      key: 'grand-strings-helix',
      uniforms: stringState.uniforms,
      pars: SHADER_PARS(stringState.glsl),
      fragment: TOUCHING,
      // the turns' roundness is shaded per pixel by the material; vertex normals would smear the valleys
      normal: `
        ${FRAME}
        ${shape}
        ${PLACE}
        objectNormal = gRad;`,
      position: `
        ${FRAME}
        ${shape}
        ${PLACE}
        float gR = stringRadius(aString) - gFade * ${RIPPLE} * gWrapW * (1.0 - gProf);
        transformed = gC + gRad * gR;
        grandUv = vec2(gS * gLen * 1.2 / gWrapW, position.y);
        grandAnchor = vec3(gS * gLen, sin(gAng) * 0.5, aString * 7.13);`,
    };
    // the shadow is cast from just inside, or the ripple shades itself into speckled lines
    const caster = M.animate(mesh.material, {
      ...helix,
      key: 'grand-strings-helix-shadow',
      position: helix.position.replace('transformed = gC + gRad * gR;', 'transformed = gC + gRad * (gR - 0.32 * gWrapW);'),
    });
    M.animate(mesh, helix);
    mesh.customDepthMaterial = caster.depthMaterial;
    group.add(mesh);
    detail = { mesh, geometry: g, aString, aModes, aWindow };
  }

  // ------------------------------------------------------------ non-speaking lengths
  const bins = createBins({ chunk: 400 });
  const pinContact = (s) => {
    // the wire leaves the coil on the side of the pin
    const dx = s.agraffe[0] - s.pin[0], dz = s.agraffe[2] - s.pin[2];
    const l = Math.hypot(dx, dz) || 1;
    const side = s.note % 2 ? 1 : -1;
    const r = 3.5 + s.radius;
    return [s.pin[0] - (dz / l) * r * side, s.pin[1], s.pin[2] + (dx / l) * r * side];
  };
  for (const s of strings) {
    const end = pinContact(s);
    const dir = s.dir;
    if (s.wound) {
      const a2 = [s.agraffe[0] - dir[0] * 9, s.agraffe[1] - dir[1] * 9 + 0.3, s.agraffe[2] - dir[2] * 9];
      const b2 = [s.bridge[0] + dir[0] * 11, s.bridge[1] - 1.2, s.bridge[2] + dir[2] * 11];
      bins.add('copper', tube([s.agraffe, a2], s.radius * 0.995, 10));
      bins.add('copper', tube([s.bridge, b2], s.radius * 0.995, 10));
      bins.add('steel', tube([a2, end], s.coreRadius, 8));
      bins.add('steel', tube([b2, s.duplex], s.coreRadius, 8));
      bins.add('steel', tube([s.duplex, s.hitch], s.coreRadius, 8));
    } else {
      bins.add('steel', tube([s.agraffe, end], s.radius, 8));
      bins.add('steel', tube([s.bridge, s.duplex], s.radius, 8));
      bins.add('steel', tube([s.duplex, s.hitch], s.radius, 8));
    }
    // hitch pin and the eye of wire around it
    const hy = s.wound ? 31 : 19;
    const lean = [s.dir[0] * 1.2, 0, s.dir[2] * 1.2];
    bins.add('pin', rod([s.hitch[0], hy - 1, s.hitch[2]], [s.hitch[0] + lean[0], s.hitch[1] + 3.4, s.hitch[2] + lean[2]], 1.5, 10, 1.35));
    const rr = s.wound ? s.coreRadius : s.radius;
    bins.add('steel', new THREE.TorusGeometry(1.55 + rr, rr, 6, 14), T(s.hitch[0] + lean[0] * 0.6, s.hitch[1], s.hitch[2] + lean[2] * 0.6, 0, Math.PI / 2));
  }

  // duplex (aliquot) bars under the rear lengths, one per unison
  for (const nt of layout.notes) {
    const ss = nt.stringIds.map((id) => strings[id]);
    const mid = mix3(ss[0].duplex, ss[ss.length - 1].duplex, 0.5);
    const base = ss[0].wound ? 31 : 19;
    const top = mid[1] - ss[0].radius;
    const width = Math.abs(ss.length - 1) * 3.6 + 5.5;
    const yaw = Math.atan2(nt.dirPlan[0], nt.dirPlan[2]);
    bins.add('brassBar', rbox(width, top - base + 0.6, 3.4, 1.1, 3), T(mid[0], (top + base) / 2 - 0.3, mid[2], yaw));
  }
  // front duplex: a counter-bearing rail under the capo section's front lengths
  {
    const path = [];
    for (let n = 53; n <= 88; n++) {
      const s = strings[layout.notes[n - 1].stringIds[1]];
      const p = mix3(s.agraffe, pinContact(s), 0.34);
      path.push([p[0], p[1] - s.radius - 1.1, p[2]]);
    }
    bins.add('brassBar', sweep(path, roundRect(2.4, 2.2, 0.9)));
  }

  // cloth mutes woven through the non-speaking lengths
  const braid = (key, from, to, point, thick, wide) => {
    let run = [];
    let up = 1;
    const flush = () => {
      if (run.length > 2) {
        // the pins are staggered: carry the cloth along their average, or it zigzags into triangles
        const pts = run.map((r, i) => {
          const near = run.slice(Math.max(0, i - 4), i + 5);
          const z = near.reduce((sum, q) => sum + q.p[2], 0) / near.length;
          return new THREE.Vector3(r.p[0], r.p[1] + r.lift, z);
        });
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const path = curve.getPoints((pts.length - 1) * 4).map((v) => [v.x, v.y, v.z]);
        bins.add(key, sweep(path, roundRect(wide, thick, thick * 0.45, 0, 0, 3), { flatUp: true }));
      }
      run = [];
    };
    for (let n = from; n <= to; n++) {
      for (const id of layout.notes[n - 1].stringIds) {
        const s = strings[id];
        const p = point(s);
        const prev = run[run.length - 1]?.p;
        if (prev && Math.hypot(p[0] - prev[0], p[2] - prev[2]) > 30) flush();
        // over one wire, under the next
        run.push({ p, lift: up * (s.radius + thick * 0.3) });
        up = -up;
      }
    }
    flush();
  };
  braid('muteRed', 21, 88, (s) => mix3(s.bridge, s.duplex, 0.42), 1.25, 4.2);
  braid('muteGreen', 1, 20, (s) => mix3(s.bridge, s.duplex, 0.5), 1.6, 5.5);
  braid('muteRed', 21, 52, (s) => mix3(s.agraffe, pinContact(s), 0.52), 1.2, 3.0);
  braid('muteTeal', 53, LAST_DAMPER_NOTE + 17, (s) => mix3(s.agraffe, pinContact(s), 0.6), 1.2, 2.8);

  const staticMaterials = {
    steel: M.get('steel', 'wire', STEEL),
    copper: M.get('copperWinding', 'bright', { uDepth: 0.14 }),
    pin: M.get('steel', 'nickel'),
    brassBar: M.get('brass', 'polished'),
    muteRed: M.get('felt', 'red'),
    muteGreen: M.get('felt', 'green'),
    muteTeal: M.get('felt', 'teal', { color: '#1d4a45' }),
  };
  bins.flush(group, (k) => staticMaterials[k], { name: 'stringing' });

  // ------------------------------------------------------------ per sub-sample
  const modes = stringState?.modes ?? 64;
  const nModes = new Int32Array(strings.length);
  const dist = new Float32Array(strings.length);
  const along = new Float32Array(strings.length);
  const near = strings.map((s) => ({ a: s.agraffe, e: [s.bridge[0] - s.agraffe[0], s.bridge[1] - s.agraffe[1], s.bridge[2] - s.agraffe[2]] }));
  const windows = new Map();
  const wound = classes[WOUND] ?? [];
  const candidates = new Array(wound.length);

  function update(state) {
    if (!stringState) return;
    const q = stringState.data;
    const c = state.camera.position;
    for (let i = 0; i < strings.length; i++) {
      let last = 0;
      const row = i * modes;
      for (let m = modes - 1; m >= 0; m--) {
        if (Math.abs(q[row + m]) > 0.0025) { last = m + 1; break; }
      }
      nModes[i] = last;
      const { a, e } = near[i];
      const t = clamp(((c.x - a[0]) * e[0] + (c.y - a[1]) * e[1] + (c.z - a[2]) * e[2]) / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), 0, 1);
      along[i] = t;
      dist[i] = Math.hypot(c.x - a[0] - e[0] * t, c.y - a[1] - e[1] * t, c.z - a[2] - e[2] * t);
    }
    windows.clear();
    if (detail) {
      let n = 0;
      for (let i = 0; i < wound.length; i++) candidates[i] = wound[i];
      candidates.sort((a, b) => dist[a.id] - dist[b.id]);
      for (let k = 0; k < DETAIL && k < candidates.length; k++) {
        const s = candidates[k];
        if (dist[s.id] > 190) break;
        const w = Math.max(s.radius - s.coreRadius, 0.28);
        const len = Math.min(s.L, (SEG * w) / PER_TURN);
        const s0 = clamp(along[s.id] - len / s.L / 2, 0, 1 - len / s.L);
        const s1 = s0 + len / s.L;
        windows.set(s.id, [s0, s1]);
        detail.aString.array[n] = s.id;
        detail.aModes.array[n] = nModes[s.id];
        detail.aWindow.array[n * 2] = s0;
        detail.aWindow.array[n * 2 + 1] = s1;
        n++;
      }
      detail.geometry.instanceCount = n;
      detail.mesh.visible = n > 0;
      detail.aString.needsUpdate = detail.aModes.needsUpdate = detail.aWindow.needsUpdate = true;
    }
    for (const set of sets) {
      const list = classes[set.kind];
      let n = 0;
      for (const s of list) {
        const i = s.id;
        const active = nModes[i] > 0;
        const close = dist[i] < (active ? 130 : 420);
        const w = windows.get(i);
        // a string with a helix window needs the fine mesh so it can duck inside the helix
        const lod = w ? 0 : active ? (close ? 0 : 1) : close ? 2 : 3;
        if (lod !== set.lod) continue;
        set.aString.array[n] = i;
        set.aModes.array[n] = nModes[i];
        set.aWindow.array[n * 2] = w ? w[0] : 0;
        set.aWindow.array[n * 2 + 1] = w ? w[1] : 0;
        n++;
      }
      set.geometry.instanceCount = n;
      set.mesh.visible = n > 0;
      set.aString.needsUpdate = set.aModes.needsUpdate = set.aWindow.needsUpdate = true;
    }
  }

  return { group, update, pinContact };
}
