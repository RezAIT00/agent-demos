/* ============================ THE PART KIT ============================ */
const SHAPES = [];
const SH = {};

const KIT_COL = {
  metal: 0x6a7183, dark: 0x2a2c36, light: 0xa9b0c0, rust: 0xc9601f, obs: 0x17151d, mag: 0xff3fbe, hot: 0xff8c22,
};

function kitGeo(subs) {
  const list = [];
  const c = new Color();
  for (const s of subs) {
    let g = s.g.index ? s.g.toNonIndexed() : s.g;
    g.deleteAttribute('uv');
    if (s.r) { g.rotateX(s.r[0]); g.rotateY(s.r[1]); g.rotateZ(s.r[2]); }
    if (s.p) g.translate(s.p[0], s.p[1], s.p[2]);
    const n = g.attributes.position.count;
    c.setHex(KIT_COL[s.c]);
    const col = new Float32Array(n * 3), em = new Float32Array(n);
    const e = s.c === 'mag' ? 1 : s.c === 'hot' ? 2 : 0;
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; em[i] = e; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aEmit', new THREE.BufferAttribute(em, 1));
    list.push(g);
  }
  return mergeGeometries(list, false);
}

/* box / cylinder / gem shorthands for the kit */
const kB = (w, h, d, c, x = 0, y = 0, z = 0, r = null, bv) => ({ g: chamferBox(w, h, d, bv === undefined ? Math.min(w, h, d) * 0.24 : bv), c, p: [x, y, z], r });
const kC = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, r = null) => ({ g: new THREE.CylinderGeometry(rt, rb, h, seg), c, p: [x, y, z], r });
const kI = (rad, det, c, x = 0, y = 0, z = 0, r = null) => ({ g: new THREE.IcosahedronGeometry(rad, det), c, p: [x, y, z], r });
const kT = (rad, tube, c, x = 0, y = 0, z = 0, r = null) => ({ g: new THREE.TorusGeometry(rad, tube, 5, 14), c, p: [x, y, z], r });

function defShape(name, w, h, d, hp, mass, cat, subs) {
  SH[name] = SHAPES.length;
  SHAPES.push({ name, id: SHAPES.length, hx: w / 2, hy: h / 2, hz: d / 2, hp, mass, cat, geo: kitGeo(subs) });
}

function buildKit() {
  // front of every part faces +Z
  defShape('plate', 0.7, 0.7, 0.14, 30, 55, 'plate', [
    kB(0.7, 0.7, 0.07, 'metal'), kB(0.46, 0.46, 0.07, 'dark', 0, 0, 0.035), kB(0.5, 0.06, 0.05, 'light', 0, 0.22, 0.05), kB(0.18, 0.09, 0.05, 'rust', -0.14, -0.2, 0.065),
    kC(0.035, 0.035, 0.04, 6, 'light', 0.27, 0.27, 0.05, [PI / 2, 0, 0]), kC(0.035, 0.035, 0.04, 6, 'light', -0.27, 0.27, 0.05, [PI / 2, 0, 0]),
    kC(0.035, 0.035, 0.04, 6, 'light', 0.27, -0.27, 0.05, [PI / 2, 0, 0]), kC(0.035, 0.035, 0.04, 6, 'light', -0.27, -0.27, 0.05, [PI / 2, 0, 0]),
  ]);
  defShape('plateCurved', 0.62, 0.5, 0.3, 28, 45, 'plate', [
    kB(0.34, 0.5, 0.08, 'metal', 0, 0, 0.1), kB(0.2, 0.46, 0.07, 'metal', -0.22, 0, 0.03, [0, -0.6, 0]), kB(0.2, 0.46, 0.07, 'metal', 0.22, 0, 0.03, [0, 0.6, 0]),
    kB(0.08, 0.44, 0.04, 'rust', 0, 0, 0.15), kB(0.4, 0.07, 0.06, 'light', 0, 0.2, 0.11), kB(0.3, 0.06, 0.2, 'dark', 0, -0.22, 0.02),
  ]);
  defShape('plateHeavy', 1.1, 1.0, 0.32, 90, 190, 'plate', [
    kB(1.1, 1.0, 0.16, 'dark'), kB(0.9, 0.34, 0.14, 'metal', 0, 0.24, 0.09), kB(0.9, 0.34, 0.14, 'metal', 0, -0.2, 0.09),
    kB(0.14, 0.96, 0.1, 'light', -0.44, 0, 0.11), kB(0.14, 0.96, 0.1, 'light', 0.44, 0, 0.11), kB(0.4, 0.09, 0.06, 'rust', 0, 0.02, 0.1),
    kC(0.07, 0.07, 0.1, 8, 'light', 0.28, 0.3, 0.16, [PI / 2, 0, 0]), kC(0.07, 0.07, 0.1, 8, 'light', -0.28, -0.26, 0.16, [PI / 2, 0, 0]),
  ]);
  defShape('shield', 1.7, 2.5, 0.28, 520, 420, 'plate', [
    kB(1.5, 2.2, 0.14, 'dark'), kB(0.34, 2.4, 0.2, 'metal', -0.68, 0, 0.0, [0, -0.25, 0]), kB(0.34, 2.4, 0.2, 'metal', 0.68, 0, 0.0, [0, 0.25, 0]),
    kB(1.3, 0.2, 0.2, 'light', 0, 1.12, 0.03), kB(1.3, 0.2, 0.2, 'light', 0, -1.12, 0.03), kB(0.62, 0.16, 0.1, 'mag', 0, 0.62, 0.08),
    kB(1.0, 0.22, 0.08, 'rust', 0, 0.2, 0.09), kB(0.16, 1.1, 0.12, 'metal', 0, -0.45, 0.1), kB(0.9, 0.12, 0.1, 'metal', 0, -0.5, 0.09),
  ]);
  defShape('limbUpper', 0.28, 0.72, 0.28, 40, 70, 'other', [
    kB(0.2, 0.62, 0.2, 'dark'), kB(0.28, 0.34, 0.26, 'metal', 0, 0.06, 0.01), kB(0.06, 0.5, 0.06, 'light', 0.12, -0.02, -0.08),
    kC(0.13, 0.13, 0.28, 10, 'light', 0, 0.3, 0, [0, 0, PI / 2]), kC(0.11, 0.11, 0.26, 10, 'light', 0, -0.31, 0, [0, 0, PI / 2]), kB(0.18, 0.05, 0.03, 'rust', 0, 0.1, 0.14),
  ]);
  defShape('limbLower', 0.24, 0.72, 0.26, 34, 55, 'other', [
    kB(0.16, 0.68, 0.14, 'dark'), kB(0.23, 0.4, 0.1, 'metal', 0, -0.06, 0.08), kC(0.035, 0.035, 0.56, 8, 'light', 0.08, 0.02, -0.08),
    kC(0.035, 0.035, 0.56, 8, 'light', -0.08, 0.02, -0.08), kC(0.09, 0.09, 0.22, 10, 'light', 0, 0.31, 0, [0, 0, PI / 2]), kB(0.18, 0.1, 0.18, 'metal', 0, -0.3, 0), kB(0.04, 0.22, 0.02, 'hot', 0, -0.06, 0.14),
  ]);
  defShape('piston', 0.28, 0.62, 0.28, 30, 40, 'other', [
    kC(0.12, 0.12, 0.34, 10, 'metal', 0, 0.1, 0), kC(0.06, 0.06, 0.4, 8, 'light', 0, -0.1, 0), kC(0.14, 0.14, 0.06, 10, 'dark', 0, 0.28, 0),
    kC(0.14, 0.14, 0.05, 10, 'dark', 0, -0.06, 0), kB(0.16, 0.09, 0.16, 'rust', 0, -0.27, 0), kC(0.025, 0.025, 0.4, 6, 'dark', 0.13, 0.06, 0),
  ]);
  defShape('foot', 0.42, 0.2, 0.62, 36, 50, 'leg', [
    kB(0.36, 0.1, 0.56, 'dark', 0, -0.05, 0), kB(0.28, 0.12, 0.3, 'metal', 0, 0.03, -0.06), kB(0.12, 0.09, 0.24, 'light', -0.12, -0.04, 0.2), kB(0.12, 0.09, 0.24, 'light', 0.12, -0.04, 0.2),
    kC(0.09, 0.09, 0.18, 8, 'light', 0, 0.08, -0.08, [0, 0, PI / 2]), kB(0.3, 0.03, 0.06, 'rust', 0, 0.02, 0.1),
  ]);
  defShape('hand', 0.22, 0.24, 0.2, 18, 18, 'other', [
    kB(0.18, 0.12, 0.14, 'metal', 0, 0.05, 0), kB(0.05, 0.13, 0.06, 'light', -0.07, -0.06, 0.04), kB(0.05, 0.13, 0.06, 'light', 0.0, -0.07, 0.05), kB(0.05, 0.13, 0.06, 'light', 0.07, -0.06, 0.04), kB(0.05, 0.1, 0.06, 'dark', 0, -0.04, -0.07),
  ]);
  defShape('claw', 0.14, 0.52, 0.18, 16, 14, 'other', [
    kC(0.05, 0.075, 0.24, 7, 'metal', 0, 0.12, 0), kC(0.012, 0.055, 0.3, 6, 'light', 0, -0.12, 0.05, [-0.45, 0, 0]), kI(0.07, 0, 'dark', 0, 0.24, 0),
  ]);
  defShape('headSensor', 0.44, 0.36, 0.46, 34, 35, 'head', [
    kB(0.4, 0.3, 0.34, 'metal', 0, 0, -0.03), kB(0.44, 0.09, 0.4, 'dark', 0, 0.14, -0.01), kC(0.1, 0.12, 0.1, 10, 'dark', 0, -0.01, 0.17, [PI / 2, 0, 0]),
    kC(0.07, 0.07, 0.04, 12, 'mag', 0, -0.01, 0.23, [PI / 2, 0, 0]), kB(0.06, 0.04, 0.03, 'mag', 0.15, 0.04, 0.15), kB(0.06, 0.2, 0.2, 'dark', -0.21, 0, -0.04), kB(0.06, 0.2, 0.2, 'dark', 0.21, 0, -0.04), kB(0.2, 0.06, 0.05, 'rust', 0, -0.13, 0.14),
  ]);
  defShape('headDome', 0.66, 0.45, 0.66, 60, 70, 'head', [
    { g: new THREE.SphereGeometry(0.32, 12, 6, 0, TAU, 0, PI / 2), c: 'metal', p: [0, -0.08, 0] }, kC(0.34, 0.3, 0.1, 12, 'dark', 0, -0.11, 0),
    kB(0.4, 0.07, 0.1, 'mag', 0, 0.02, 0.27), kB(0.05, 0.2, 0.05, 'light', 0.18, 0.2, -0.1), kT(0.31, 0.025, 'light', 0, -0.06, 0, [PI / 2, 0, 0]),
  ]);
  defShape('rotor', 1.1, 0.14, 1.1, 22, 20, 'rotor', [
    kC(0.1, 0.1, 0.14, 10, 'light'), kB(1.06, 0.02, 0.1, 'dark', 0, 0.02, 0, [0.16, 0, 0], 0.008), kB(0.1, 0.02, 1.06, 'dark', 0, 0.02, 0, [0, 0, 0.16], 0.008),
    kT(0.53, 0.022, 'metal', 0, 0, 0, [PI / 2, 0, 0]), kC(0.04, 0.04, 0.05, 6, 'mag', 0, 0.09, 0),
  ]);
  defShape('gunBody', 0.32, 0.34, 0.74, 40, 60, 'gun', [
    kB(0.26, 0.26, 0.62, 'dark'), kB(0.3, 0.14, 0.36, 'metal', 0, 0.06, 0.04), kB(0.1, 0.18, 0.12, 'metal', 0, -0.2, -0.1), kB(0.14, 0.08, 0.5, 'light', 0, 0.15, -0.02),
    kB(0.32, 0.05, 0.08, 'hot', 0, 0, 0.2), kC(0.09, 0.09, 0.16, 10, 'metal', 0, 0, 0.36, [PI / 2, 0, 0]), kB(0.18, 0.2, 0.14, 'rust', 0, -0.02, -0.34),
  ]);
  defShape('gunBarrel', 0.16, 0.16, 0.84, 26, 30, 'gun', [
    kC(0.045, 0.045, 0.82, 8, 'light', 0, 0, 0, [PI / 2, 0, 0]), kC(0.075, 0.075, 0.3, 8, 'dark', 0, 0, -0.2, [PI / 2, 0, 0]),
    kC(0.07, 0.07, 0.07, 8, 'metal', 0, 0, 0.37, [PI / 2, 0, 0]), kC(0.065, 0.065, 0.04, 8, 'metal', 0, 0, 0.1, [PI / 2, 0, 0]), kB(0.04, 0.03, 0.34, 'metal', 0, -0.065, -0.1),
  ]);
  defShape('core', 0.42, 0.42, 0.42, 45, 40, 'core', [
    kI(0.15, 0, 'mag'), kT(0.19, 0.025, 'dark'), kT(0.19, 0.025, 'dark', 0, 0, 0, [PI / 2, 0, 0]), kT(0.19, 0.025, 'metal', 0, 0, 0, [0, PI / 2, 0]),
    kC(0.07, 0.07, 0.05, 8, 'light', 0, 0.19, 0), kC(0.07, 0.07, 0.05, 8, 'light', 0, -0.19, 0),
  ]);
  defShape('torso', 0.92, 0.82, 0.6, 130, 220, 'other', [
    kB(0.62, 0.74, 0.46, 'dark'), kB(0.9, 0.34, 0.54, 'metal', 0, 0.19, -0.01), kB(0.54, 0.22, 0.5, 'metal', 0, -0.26, 0),
    kB(0.2, 0.2, 0.62, 'light', -0.34, 0.34, -0.02), kB(0.2, 0.2, 0.62, 'light', 0.34, 0.34, -0.02), kB(0.5, 0.06, 0.05, 'rust', 0, 0.3, 0.27),
    kC(0.05, 0.05, 0.5, 6, 'light', -0.26, -0.08, -0.25), kC(0.05, 0.05, 0.5, 6, 'light', 0.26, -0.08, -0.25), kB(0.34, 0.05, 0.03, 'hot', 0, -0.2, 0.27),
  ]);
  defShape('pelvis', 0.72, 0.36, 0.46, 80, 110, 'other', [
    kB(0.5, 0.24, 0.4, 'dark'), kB(0.7, 0.14, 0.3, 'metal', 0, 0.06, 0), kC(0.14, 0.14, 0.72, 10, 'light', 0, -0.06, 0, [0, 0, PI / 2]), kB(0.2, 0.34, 0.12, 'metal', 0, -0.02, 0.2), kB(0.12, 0.05, 0.03, 'rust', 0, 0.04, 0.27),
  ]);
  defShape('spiderLeg', 0.16, 0.7, 1.0, 18, 16, 'leg', [
    // hip at -Z, knee raised, foot touching down at +Z
    kB(0.11, 0.1, 0.56, 'dark', 0, 0.14, -0.24, [-0.55, 0, 0]), kI(0.09, 0, 'metal', 0, 0.29, 0.01), kB(0.08, 0.08, 0.7, 'metal', 0, -0.04, 0.23, [1.1, 0, 0]),
    kB(0.14, 0.07, 0.24, 'light', 0, 0.19, -0.2, [-0.55, 0, 0]), kC(0.0, 0.05, 0.16, 6, 'light', 0, -0.33, 0.42, [PI, 0, 0]), kB(0.04, 0.04, 0.14, 'mag', 0, 0.26, -0.1, [-0.55, 0, 0]),
  ]);
  defShape('thruster', 0.4, 0.5, 0.4, 32, 35, 'rotor', [
    kC(0.13, 0.17, 0.32, 10, 'metal', 0, 0.06, 0), kC(0.19, 0.14, 0.14, 10, 'dark', 0, -0.16, 0), kC(0.1, 0.1, 0.04, 10, 'hot', 0, -0.23, 0),
    kT(0.17, 0.025, 'light', 0, 0.08, 0, [PI / 2, 0, 0]), kB(0.08, 0.2, 0.36, 'dark', 0, 0.14, 0),
  ]);
  defShape('antenna', 0.12, 0.9, 0.12, 10, 6, 'other', [
    kC(0.012, 0.028, 0.84, 6, 'light'), kB(0.1, 0.1, 0.1, 'dark', 0, -0.4, 0), kI(0.045, 0, 'mag', 0, 0.42, 0), kB(0.12, 0.025, 0.025, 'metal', 0, 0.18, 0),
  ]);
  defShape('canister', 0.5, 0.72, 0.5, 30, 45, 'other', [
    kC(0.22, 0.22, 0.56, 12, 'rust'), kC(0.25, 0.25, 0.07, 12, 'dark', 0, 0.2, 0), kC(0.25, 0.25, 0.07, 12, 'dark', 0, -0.2, 0),
    { g: new THREE.SphereGeometry(0.2, 10, 5, 0, TAU, 0, PI / 2), c: 'metal', p: [0, 0.27, 0] }, kC(0.05, 0.05, 0.1, 8, 'light', 0, 0.4, 0), kB(0.05, 0.24, 0.02, 'hot', 0, 0, 0.225),
  ]);
  defShape('rocketPod', 0.56, 0.48, 0.62, 55, 90, 'gun', [
    kB(0.54, 0.46, 0.54, 'dark'), kB(0.58, 0.1, 0.4, 'metal', 0, 0.2, -0.02), kB(0.4, 0.08, 0.1, 'rust', 0, -0.2, 0.26),
    ...[[-0.13, 0.08], [0.13, 0.08], [-0.13, -0.1], [0.13, -0.1]].flatMap(([x, y]) => [kC(0.085, 0.085, 0.1, 10, 'light', x, y, 0.27, [PI / 2, 0, 0]), kC(0.055, 0.055, 0.02, 10, 'hot', x, y, 0.325, [PI / 2, 0, 0])]),
  ]);
}

/* ---------- shared material with per-instance damage, heat and life ---------- */
let partMaterial = null;
function makePartMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.74, roughness: 0.4, envMapIntensity: 1.25 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aEmit; attribute vec4 aState; varying float vEmit; varying vec4 vSt; varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmit = aEmit; vSt = aState; vObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vEmit; varying vec4 vSt; varying vec3 vObj;
        float kh(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float kn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x), mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x), f.y),
                     mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x), mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grime = kn(vObj*11.0);
        diffuseColor.rgb *= 0.8 + 0.4*kn(vObj*vec3(3.0,26.0,3.0));
        diffuseColor.rgb *= mix(1.0, 0.1 + 0.55*grime, clamp(vSt.x*1.7, 0.0, 0.9));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(roughnessFactor*(0.65+0.7*grime), 0.9, vSt.x), 0.12, 1.0);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(vSt.x > 0.5){
          float cr = smoothstep(0.045, 0.0, abs(kn(vObj*7.0+3.0)-0.5));
          totalEmissiveRadiance += vec3(4.0,1.1,0.1)*cr*(vSt.x-0.4)*1.5;
        }
        if(vEmit > 0.5 && vEmit < 1.5) totalEmissiveRadiance += vec3(3.4,0.12,2.3)*(0.06 + 0.94*vSt.z);
        if(vEmit > 1.5) totalEmissiveRadiance += vec3(2.4,0.75,0.08)*(0.15 + 0.75*vSt.z);
        totalEmissiveRadiance += vec3(3.0,0.7,0.05)*vSt.y*(0.35+0.9*grime) + vec3(1.8,1.7,1.9)*vSt.w;
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.4);
        /* live machines pick up a stronger outline the further away they are, so they never melt into the foundry */
        float farK = smoothstep(14.0, 46.0, length(vViewPosition));
        totalEmissiveRadiance += vec3(1.25,0.14,0.8)*vSt.z*(rim*(0.55 + 1.9*farK) + 0.13*farK);`);
  };
  return m;
}

/* One InstancedMesh per shape holds attached robot parts and debris alike, so
   severing a part never moves it: the same slot simply changes owner.        */
const PART_CAP = 1300;
const PARTS = {
  meshes: [], state: [], free: [], high: [], dm: [], ds: [], zero: new Matrix4().makeScale(0, 0, 0),
  init() {
    buildKit();
    partMaterial = makePartMaterial();
    for (const s of SHAPES) {
      const g = s.geo;
      const st = new THREE.InstancedBufferAttribute(new Float32Array(PART_CAP * 4), 4);
      st.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aState', st);
      const m = new THREE.InstancedMesh(g, partMaterial, PART_CAP);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
      m.count = 0;
      scene.add(m);
      this.meshes.push(m); this.state.push(st); this.free.push([]); this.high.push(0); this.dm.push(false); this.ds.push(false);
    }
  },
  alloc(shape) {
    const f = this.free[shape];
    let slot;
    if (f.length) slot = f.pop();
    else {
      if (this.high[shape] >= PART_CAP) return -1;
      slot = this.high[shape]++;
      this.meshes[shape].count = this.high[shape];
    }
    this.setState(shape, slot, 0, 0, 0, 0);
    this.setMatrix(shape, slot, this.zero);
    return slot;
  },
  release(shape, slot) {
    if (slot < 0) return;
    this.setMatrix(shape, slot, this.zero);
    this.free[shape].push(slot);
  },
  setMatrix(shape, slot, m) {
    if (slot < 0) return;
    this.meshes[shape].instanceMatrix.array.set(m.elements, slot * 16);
    this.dm[shape] = true;
  },
  setState(shape, slot, dmg, heat, live, flash) {
    if (slot < 0) return;
    const a = this.state[shape].array, o = slot * 4;
    if (a[o] === dmg && a[o + 1] === heat && a[o + 2] === live && a[o + 3] === flash) return;
    a[o] = dmg; a[o + 1] = heat; a[o + 2] = live; a[o + 3] = flash;
    this.ds[shape] = true;
  },
  flush() {
    for (let i = 0; i < this.meshes.length; i++) {
      if (this.dm[i]) { this.meshes[i].instanceMatrix.needsUpdate = true; this.dm[i] = false; }
      if (this.ds[i]) { this.state[i].needsUpdate = true; this.ds[i] = false; }
    }
  },
  clear() {
    for (let i = 0; i < this.meshes.length; i++) { this.free[i].length = 0; this.high[i] = 0; this.meshes[i].count = 0; }
  },
};

/* ============================ NOTHING DISAPPEARS ============================ */
const DEB_CAP = 2800;      // loose pieces before the oldest fuse into heaps
const DEB_POOL = 3900;
const HEAP_CAP = 160;
const HCELL = 1.2;
const CATS = ['plate', 'gun', 'leg', 'rotor', 'head', 'core', 'other'];

const DEB = {
  pool: [], freeIds: [], awake: [], count: 0, mass: 0, born: 1,
  hash: new Map(), fifo: [], fifoHead: 0, heaps: [], heapMesh: null, heapState: null,
  fusing: 0, soundT: 0,
  _m: new Matrix4(), _q: new Quaternion(), _q2: new Quaternion(), _v: new Vector3(), _a: new Vector3(), _s: new Vector3(),

  init() {
    for (let i = 0; i < DEB_POOL; i++) {
      this.pool.push({
        id: i, alive: false, shape: 0, slot: -1, pos: new Vector3(), vel: new Vector3(), ang: new Vector3(), q: new Quaternion(), s: new Vector3(1, 1, 1),
        r: 0.1, rh: 0.3, mass: 0, cat: 'other', mode: 'phys', sleeping: false, sleepT: 0, born: 0, key: -1, awakeIdx: -1,
        dmg: 0, heat: 0, live: 0, flash: 0, thin: 2, projT: 0, wet: false, life: 0, tag: null,
      });
      this.freeIds.push(DEB_POOL - 1 - i);
    }
    // lumpy heap: what the oldest scrap fuses into
    const rng = mulberry32(2024);
    const subs = [];
    for (let i = 0; i < 26; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng()) * 0.9;
      const h = (1 - d) * 0.62 * rng();
      const col = rng() < 0.45 ? 'metal' : rng() < 0.5 ? 'dark' : rng() < 0.5 ? 'rust' : 'light';
      const rot = [rng() * 3, rng() * 3, rng() * 3];
      if (rng() < 0.65) subs.push(kB(0.2 + rng() * 0.55, 0.07 + rng() * 0.2, 0.15 + rng() * 0.4, col, Math.cos(a) * d, h - 0.12, Math.sin(a) * d, rot));
      else subs.push(kC(0.06 + rng() * 0.1, 0.06 + rng() * 0.1, 0.3 + rng() * 0.5, 7, col, Math.cos(a) * d, h - 0.1, Math.sin(a) * d, rot));
    }
    const g = kitGeo(subs);
    this.heapState = new THREE.InstancedBufferAttribute(new Float32Array(HEAP_CAP * 4), 4);
    g.setAttribute('aState', this.heapState);
    this.heapMesh = new THREE.InstancedMesh(g, partMaterial, HEAP_CAP);
    this.heapMesh.frustumCulled = false; this.heapMesh.castShadow = true; this.heapMesh.receiveShadow = true;
    this.heapMesh.count = 0;
    scene.add(this.heapMesh);
  },

  key(x, y, z) {
    return ((Math.floor(x / HCELL) + 512) << 20) | ((Math.floor(y / HCELL) + 512) << 10) | (Math.floor(z / HCELL) + 512);
  },
  hashAdd(p) {
    p.key = this.key(p.pos.x, p.pos.y, p.pos.z);
    let l = this.hash.get(p.key);
    if (!l) { l = []; this.hash.set(p.key, l); }
    l.push(p.id);
  },
  hashRemove(p) {
    if (p.key < 0) return;
    const l = this.hash.get(p.key);
    if (l) { const i = l.indexOf(p.id); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } }
    p.key = -1;
  },
  awakeAdd(p) { if (p.awakeIdx >= 0) return; p.awakeIdx = this.awake.length; this.awake.push(p); },
  awakeRemove(p) {
    const i = p.awakeIdx;
    if (i < 0) return;
    const last = this.awake.pop();
    if (last !== p) { this.awake[i] = last; last.awakeIdx = i; }
    p.awakeIdx = -1;
  },

  alloc() {
    if (!this.freeIds.length) this.fuse(48);
    if (!this.freeIds.length) return null;
    return this.pool[this.freeIds.pop()];
  },

  /* a part leaves its owner: same instance slot, now simulated */
  fromMatrix(shape, slot, m, vel, ang, cat, massScale = 1) {
    if (this.count >= DEB_CAP) this.fuse(40);
    const p = this.alloc();
    if (!p) { PARTS.release(shape, slot); return null; }
    p.alive = true; p.shape = shape; p.slot = slot < 0 ? PARTS.alloc(shape) : slot;
    m.decompose(p.pos, p.q, p.s);
    p.vel.copy(vel); p.ang.copy(ang);
    const S = SHAPES[shape];
    const hx = S.hx * p.s.x, hy = S.hy * p.s.y, hz = S.hz * p.s.z;
    p.thin = hx <= hy && hx <= hz ? 0 : hy <= hz ? 1 : 2;
    p.r = Math.max(0.06, Math.min(hx, hy, hz));
    p.rh = Math.max(0.12, (hx + hy + hz - p.r) / 2);
    p.mass = S.mass * Math.min(8, p.s.x * p.s.y * p.s.z) * massScale;
    p.cat = cat || S.cat;
    p.mode = 'phys'; p.sleeping = false; p.sleepT = 0; p.born = this.born++;
    p.dmg = 0; p.heat = 0; p.live = 0; p.flash = 0; p.projT = 0; p.wet = false; p.life = 0; p.tag = null;
    this.awakeAdd(p);
    this.fifo.push(p.id);
    this.count++; this.mass += p.mass;
    this.write(p); this.writeState(p);
    return p;
  },
  spawnLoose(name, pos, vel, scale = 1, cat = null) {
    const shape = SH[name];
    this._q.setFromEuler(EUL.set(rand(0, TAU), rand(0, TAU), rand(0, TAU)));
    this._m.compose(pos, this._q, this._s.set(scale, scale, scale));
    return this.fromMatrix(shape, -1, this._m, vel, this._a.set(rand(-6, 6), rand(-6, 6), rand(-6, 6)), cat);
  },
  remove(p) {
    if (!p.alive) return;
    p.alive = false;
    this.hashRemove(p); this.awakeRemove(p);
    PARTS.release(p.shape, p.slot);
    this.count--; this.mass -= p.mass;
    this.freeIds.push(p.id);
  },
  /* ownership of the instance slot moves to the caller */
  take(p) {
    this.hashRemove(p); this.awakeRemove(p);
    p.alive = false;
    this.count--; this.mass -= p.mass;
    this.freeIds.push(p.id);
    return p.slot;
  },
  /* break every fused heap back into its parts, where it lay */
  unfuseAll(out) {
    for (const h of this.heaps) {
      for (const it of h.items) {
        const a = rand(0, TAU), d = Math.sqrt(Math.random()) * h.r * 0.8;
        out.push({ shape: it.shape, scale: it.scale, cat: it.cat, mass: it.mass, x: h.pos.x + Math.cos(a) * d, y: h.pos.y + rand(0, h.r * 0.45), z: h.pos.z + Math.sin(a) * d });
        this.mass -= it.mass;
      }
    }
    this.heaps.length = 0;
    this.heapMesh.count = 0;
  },

  /* hand a piece to a scripted owner (gauntlet, mender, boss) */
  control(p, mode = 'ctrl') {
    this.hashRemove(p); this.awakeRemove(p);
    p.mode = mode; p.sleeping = false;
  },
  release(p, vel, mode = 'phys') {
    if (!p.alive) return;
    this.hashRemove(p);
    p.mode = mode; p.sleeping = false; p.sleepT = 0;
    if (vel) p.vel.copy(vel);
    this.awakeAdd(p);
  },
  wake(p) {
    if (!p.alive || !p.sleeping) return;
    this.hashRemove(p);
    p.sleeping = false; p.sleepT = 0; p.vel.set(0, 0, 0); p.ang.set(0, 0, 0);
    this.awakeAdd(p);
  },
  sleep(p) {
    this.awakeRemove(p);
    p.sleeping = true; p.mode = 'phys'; p.vel.set(0, 0, 0); p.ang.set(0, 0, 0); p.live = 0; p.flash = 0;
    if (!p.wet) p.heat = 0;
    this.hashAdd(p);
    this.write(p); this.writeState(p);
  },
  wakeBox(b) {
    for (let i = 0; i < DEB_POOL; i++) {
      const p = this.pool[i];
      if (p.alive && p.sleeping && p.pos.x > b.minx - 0.5 && p.pos.x < b.maxx + 0.5 && p.pos.z > b.minz - 0.5 && p.pos.z < b.maxz + 0.5 && p.pos.y > b.miny && p.pos.y < b.maxy + 3) this.wake(p);
    }
  },

  write(p) { this._m.compose(p.pos, p.q, p.s); PARTS.setMatrix(p.shape, p.slot, this._m); },
  writeState(p) { PARTS.setState(p.shape, p.slot, p.dmg, p.heat, p.live, p.flash); },

  /* radial push from blasts, slams and kicks */
  impulse(c, radius, strength, up = 0.6) {
    const r2 = radius * radius;
    for (let i = 0; i < DEB_POOL; i++) {
      const p = this.pool[i];
      if (!p.alive || (p.mode !== 'phys' && p.mode !== 'proj')) continue;
      const dx = p.pos.x - c.x, dy = p.pos.y - c.y, dz = p.pos.z - c.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) || 0.01;
      const f = strength * (1 - d / radius) * clamp(70 / Math.max(25, p.mass), 0.35, 1.6);
      this.wake(p);
      p.vel.x += (dx / d) * f + rand(-1, 1); p.vel.y += (dy / d) * f * 0.5 + f * up; p.vel.z += (dz / d) * f + rand(-1, 1);
      p.ang.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    }
  },

  /* the player ploughs through small scrap and never snags on it */
  plough(pos, vel) {
    const sp = Math.hypot(vel.x, vel.y, vel.z);
    if (sp < 2.5) return;
    const cx = pos.x, cy = pos.y + 0.5, cz = pos.z;
    for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 0; iy++) for (let iz = -1; iz <= 1; iz++) {
      const l = this.hash.get(this.key(cx + ix * HCELL, cy + iy * HCELL, cz + iz * HCELL));
      if (!l) continue;
      for (let k = l.length - 1; k >= 0; k--) {
        const p = this.pool[l[k]];
        const dx = p.pos.x - cx, dz = p.pos.z - cz, dy = p.pos.y - pos.y;
        const reach = 0.55 + p.rh;
        if (dx * dx + dz * dz > reach * reach || dy < -0.6 || dy > 1.7) continue;
        this.wake(p);
        const light = clamp(80 / p.mass, 0.3, 1);
        p.vel.set(vel.x * 0.75 * light + dx * 4, 2 + sp * 0.12 * light, vel.z * 0.75 * light + dz * 4);
        p.ang.set(rand(-12, 12), rand(-12, 12), rand(-12, 12));
        if (this.soundT <= 0 && sp > 6) { SND.play('debris', p.pos, clamp(sp / 20, 0.3, 1)); this.soundT = 0.08; }
      }
    }
  },

  /* ray against resting scrap; returns distance or -1, piece left in .hit */
  hit: null,
  raycast(o, d, maxT, minSize = 0) {
    this.hit = null;
    let best = maxT;
    for (let t = 0.4; t < best; t += 0.75) {
      const l = this.hash.get(this.key(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t));
      if (!l) continue;
      for (let k = 0; k < l.length; k++) {
        const p = this.pool[l[k]];
        if (p.rh < minSize) continue;
        const rx = p.pos.x - o.x, ry = p.pos.y - o.y, rz = p.pos.z - o.z;
        const tc = rx * d.x + ry * d.y + rz * d.z;
        if (tc <= 0.3 || tc >= best) continue;
        const rr = p.rh * 0.75;
        if (rx * rx + ry * ry + rz * rz - tc * tc < rr * rr) { best = tc; this.hit = p; }
      }
    }
    for (let i = 0; i < this.heaps.length; i++) {
      const h = this.heaps[i];
      const rx = h.pos.x - o.x, ry = h.pos.y + h.r * 0.1 - o.y, rz = h.pos.z - o.z;
      const tc = rx * d.x + ry * d.y + rz * d.z;
      if (tc <= 0 || tc >= best) continue;
      const rr = h.r * 0.7;
      if (rx * rx + ry * ry + rz * rz - tc * tc < rr * rr) { best = tc; this.hit = h; }
    }
    return this.hit ? best : -1;
  },

  /* nearest loose piece matching a filter, within a radius */
  nearest(pos, radius, filter) {
    let best = null, bd = radius * radius;
    for (let i = 0; i < DEB_POOL; i++) {
      const p = this.pool[i];
      if (!p.alive || p.mode !== 'phys') continue;
      const d = p.pos.distanceToSquared(pos);
      if (d < bd && (!filter || filter(p))) { bd = d; best = p; }
    }
    return best;
  },

  pile(p) {
    const cx = p.pos.x, cy = p.pos.y, cz = p.pos.z;
    let touched = false;
    for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 0; iy++) for (let iz = -1; iz <= 1; iz++) {
      const l = this.hash.get(this.key(cx + ix * HCELL * 0.7, cy + iy * HCELL * 0.7, cz + iz * HCELL * 0.7));
      if (!l) continue;
      for (let k = 0; k < l.length && k < 10; k++) {
        const n = this.pool[l[k]];
        const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z;
        const reach = (p.rh + n.rh) * 0.52;
        const d2 = dx * dx + dz * dz;
        if (d2 > reach * reach) continue;
        const top = n.pos.y + n.r * 0.95;
        if (p.pos.y - p.r < top && p.pos.y > n.pos.y - 0.04) {
          p.pos.y += Math.min(top + p.r - p.pos.y, 0.14);
          if (p.vel.y < 0) p.vel.y *= -0.15;
          const d = Math.sqrt(d2) || 0.01;
          p.vel.x = p.vel.x * 0.8 + (dx / d) * 0.12; p.vel.z = p.vel.z * 0.8 + (dz / d) * 0.12;
          touched = true;
        }
      }
    }
    return touched;
  },

  update(dt) {
    this.soundT -= dt;
    const a = this.awake;
    for (let i = a.length - 1; i >= 0; i--) {
      const p = a[i];
      if (!p) continue;
      if (p.mode !== 'phys' && p.mode !== 'proj') continue;
      let contact = false, canSleep = true;
      const sp = p.vel.length();
      const steps = clamp(Math.ceil((sp * dt) / Math.max(0.12, p.r * 1.6)), 1, 6);
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        p.vel.y -= MOVE.gravity * h * (p.mode === 'proj' ? 0.25 : 1);
        p.pos.addScaledVector(p.vel, h);
        const res = W.sphere(p.pos, p.r);
        if (!res.hit) continue;
        contact = true;
        const vn = p.vel.x * res.nx + p.vel.y * res.ny + p.vel.z * res.nz;
        if (vn < 0) {
          const rest = vn < -4 ? 0.32 : 0.02;
          p.vel.x -= res.nx * vn * (1 + rest); p.vel.y -= res.ny * vn * (1 + rest); p.vel.z -= res.nz * vn * (1 + rest);
          if (vn < -6) {
            p.ang.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
            if (this.soundT <= 0) { SND.play('debris', p.pos, clamp(-vn / 18, 0.2, 1)); this.soundT = 0.05; }
            if (vn < -11) FX.sparks(p.pos, res.nx, res.ny, res.nz, 3, 5);
          }
        }
        const fr = Math.exp(-(res.ny > 0.6 ? 5.5 : 0.5) * h);
        p.vel.x *= fr; p.vel.z *= fr;
        const b = res.box;
        if (b && res.ny > 0.6) {
          if (b.conveyor) { p.vel.x = damp(p.vel.x, b.conveyor.x, 9, h); p.vel.z = damp(p.vel.z, b.conveyor.z, 9, h); canSleep = false; }
          if (b.vx || b.vy || b.vz) { p.pos.x += b.vx * h; p.pos.y += b.vy * h; p.pos.z += b.vz * h; canSleep = false; }
          if (b.kind === 'catch') canSleep = true;
        }
      }
      if (p.vel.y < 3 && this.pile(p)) contact = true;

      // spin, settling flat against whatever it rests on
      const w = p.ang.length();
      if (w > 0.05) {
        this._q.setFromAxisAngle(this._v.copy(p.ang).multiplyScalar(1 / w), w * dt);
        p.q.premultiply(this._q);
        if (contact) p.ang.multiplyScalar(Math.exp(-7 * dt));
      }
      if (contact && p.vel.lengthSq() < 30) {
        const ax = this._a.set(p.thin === 0 ? 1 : 0, p.thin === 1 ? 1 : 0, p.thin === 2 ? 1 : 0).applyQuaternion(p.q);
        if (ax.y < 0) ax.negate();
        this._q.setFromUnitVectors(ax, UP);
        this._q2.identity().slerp(this._q, Math.min(1, dt * 11));
        p.q.premultiply(this._q2);
      }

      // molten metal: sink, glow, stay half-submerged
      const ly = ARENA.lavaAt(p.pos.x, p.pos.z);
      if (p.pos.y - p.r < ly) {
        if (!p.wet) { p.wet = true; if (this.soundT <= 0) { SND.play('splash', p.pos); this.soundT = 0.1; } FX.burst(p.pos, 8, 4, 4.5, 1.4, 0.15, 0.1, 0.5, 12, 1, 0.03); }
        const k = Math.exp(-5 * dt);
        p.vel.x *= k; p.vel.z *= k; p.vel.y = Math.max(p.vel.y * k, -0.28);
        p.heat = Math.min(0.85, p.heat + dt * 0.55);
        p.ang.multiplyScalar(k);
        p.pos.x += Math.sin(p.id * 3.1 + TIME.world * 0.7) * dt * 0.12;
        canSleep = p.pos.y < ly - p.r * 0.35;
        contact = canSleep;
        if (canSleep) { p.vel.set(0, 0, 0); p.sleepT += dt; }
      } else p.wet = false;

      if (p.pos.y < -45) { p.pos.y = -45; p.vel.set(0, 0, 0); contact = true; canSleep = true; }
      if (!p.wet && p.heat > 0) p.heat = Math.max(0, p.heat - dt * 0.7);
      if (p.live > 0) p.live = Math.max(0, p.live - dt * 0.8);
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 7);

      if (p.mode === 'proj') {
        p.projT -= dt;
        WEAP.debrisProjectile(p, dt);
        if (!p.alive) continue;
        if (p.projT <= 0 || (contact && p.vel.lengthSq() < 90)) { p.mode = 'phys'; p.heat = 0; }
        canSleep = false;
      }

      p.life += dt;
      if (contact && canSleep && (p.vel.lengthSq() < 0.5 || p.life > 12)) {
        p.sleepT += dt;
        if (p.sleepT > 0.3) { this.sleep(p); continue; }
      } else p.sleepT = Math.max(0, p.sleepT - dt);
      this.write(p); this.writeState(p);
    }
  },

  /* ---------- fusing the oldest scrap ---------- */
  fuse(n) {
    let made = 0;
    const picked = [];
    let guard = this.fifo.length - this.fifoHead;
    let anchor = null;
    while (picked.length < n && guard-- > 0) {
      const id = this.fifo[this.fifoHead++];
      const p = this.pool[id];
      if (!p.alive) continue;
      if (p.mode !== 'phys') { this.fifo.push(id); continue; }
      if (!anchor) anchor = p;
      picked.push(p);
    }
    if (this.fifoHead > 4000) { this.fifo = this.fifo.slice(this.fifoHead); this.fifoHead = 0; }
    // group what was picked by neighbourhood so heaps sit where the scrap lay
    while (picked.length) {
      const seed = picked.pop();
      const group = [seed];
      for (let i = picked.length - 1; i >= 0; i--) if (picked[i].pos.distanceToSquared(seed.pos) < 36) group.push(picked.splice(i, 1)[0]);
      this.addToHeap(group);
      made += group.length;
    }
    return made;
  },
  addToHeap(group) {
    let cx = 0, cz = 0, cy = Infinity, mass = 0;
    for (const p of group) { cx += p.pos.x; cz += p.pos.z; cy = Math.min(cy, p.pos.y); mass += p.mass; }
    cx /= group.length; cz /= group.length;
    const at = this._v.set(cx, cy, cz);
    let heap = null, bd = 16;
    for (const h of this.heaps) { const d = h.pos.distanceToSquared(at); if (d < bd) { bd = d; heap = h; } }
    if (!heap && this.heaps.length >= HEAP_CAP) { bd = Infinity; for (const h of this.heaps) { const d = h.pos.distanceToSquared(at); if (d < bd) { bd = d; heap = h; } } }
    if (!heap) {
      const g = W.groundBelow(cx, cy + 1.2, cz, 12);
      heap = { pos: new Vector3(cx, g > -Infinity ? g + 0.12 : cy, cz), r: 0.5, mass: 0, items: [], slot: this.heaps.length, rot: rand(0, TAU) };
      this.heaps.push(heap);
      this.heapMesh.count = this.heaps.length;
    }
    for (const p of group) {
      heap.items.push({ shape: p.shape, scale: p.s.x, cat: p.cat, mass: p.mass });
      heap.mass += p.mass;
      this.mass += p.mass;       // stays on the floor, just fused
      this.remove(p);
    }
    heap.r = Math.min(3.6, 0.42 * Math.cbrt(heap.items.length) + 0.2);
    this.writeHeap(heap);
  },
  writeHeap(h) {
    this._q.setFromAxisAngle(UP, h.rot);
    this._m.compose(h.pos, this._q, this._s.set(h.r, h.r * 0.9, h.r));
    this.heapMesh.setMatrixAt(h.slot, this._m);
    this.heapMesh.instanceMatrix.needsUpdate = true;
  },

  totalPieces() {
    let n = this.count;
    for (const h of this.heaps) n += h.items.length;
    return n;
  },

  clear() {
    for (const p of this.pool) if (p.alive) this.remove(p);
    this.heaps.length = 0; this.heapMesh.count = 0;
    this.hash.clear(); this.awake.length = 0; this.fifo.length = 0; this.fifoHead = 0;
    this.mass = 0; this.count = 0;
  },
};
const EUL = new Euler();
