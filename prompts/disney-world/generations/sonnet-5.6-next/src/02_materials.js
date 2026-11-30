// ───────────────────────────── materials ─────────────────────────────
const U = {
  uTime: { value: 0 },
  uLampBoost: { value: 1.0 },
};

function makeVoxMaterial(opts = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.0 });
  if (opts.clippingPlanes) { mat.clippingPlanes = opts.clippingPlanes; mat.clipShadows = true; }
  mat.envMapIntensity = 1.0;
  const sway = opts.sway ?? 0.16;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.uniforms.uLampBoost = U.uLampBoost;
    sh.uniforms.uSway = { value: sway };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aCol;
        attribute vec4 aEx;
        #ifdef USE_INSTANCING
        attribute vec3 iTint;
        #endif
        uniform float uTime;
        uniform float uSway;
        varying vec3 vBase;
        varying float vAOv;
        varying float vMat;
        varying vec3 vGlow;
        varying vec3 vWPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float mt = floor(aEx.x + 0.5);
          vec3 bc = aCol.rgb;
          #ifdef USE_INSTANCING
          if (mt == 10.0) bc *= iTint;
          #endif
          vBase = pow(bc, vec3(2.2));
          vAOv = aCol.a;
          vMat = mt;
          vGlow = aEx.yzw / 128.0;
          vec4 w0 = modelMatrix * vec4(transformed, 1.0);
          vWPos = w0.xyz;
          if (mt == 1.0 && uSway > 0.0) {
            float ph = uTime * 6.2831853 / 12.0;
            float a = w0.x * 0.093 + w0.z * 0.121 + w0.y * 0.057;
            transformed.x += uSway * (sin(ph * 4.0 + a * 3.1) + 0.4 * sin(ph * 9.0 + a * 7.0));
            transformed.z += uSway * 0.7 * (sin(ph * 5.0 + a * 4.3) + 0.35 * sin(ph * 11.0 + a * 5.0));
            transformed.y += uSway * 0.28 * sin(ph * 6.0 + a * 5.7);
          }
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        uniform float uLampBoost;
        varying vec3 vBase;
        varying float vAOv;
        varying float vMat;
        varying vec3 vGlow;
        varying vec3 vWPos;
        float h31(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float mt = floor(vMat + 0.5);
        diffuseColor.rgb = vBase * vAOv;
        if (mt == 13.0) diffuseColor.rgb *= 0.55;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (mt == 4.0) roughnessFactor = 0.34;
        else if (mt == 5.0) roughnessFactor = 0.38;
        else if (mt == 6.0) roughnessFactor = 0.12;
        else if (mt == 11.0) roughnessFactor = 0.36;
        else if (mt == 1.0) roughnessFactor = 0.95;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        if (mt == 4.0) metalnessFactor = 0.82;
        else if (mt == 5.0) metalnessFactor = 0.72;
        else if (mt == 6.0) metalnessFactor = 0.55;
        else if (mt == 11.0) metalnessFactor = 0.08;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float ph = uTime * 6.2831853 / 12.0;
          float em = 0.0;
          if (mt == 2.0) em = 3.4 * (0.94 + 0.06 * sin(ph * 17.0 + h31(floor(vWPos * 0.5)) * 6.28));
          else if (mt == 3.0) em = 1.35;
          else if (mt == 7.0) em = 0.42;
          else if (mt == 8.0) em = 2.4 * (0.72 + 0.28 * sin(ph * 41.0 + h31(floor(vWPos)) * 6.28) * sin(ph * 29.0 + vWPos.y));
          else if (mt == 9.0) em = 6.0;
          else if (mt == 12.0) em = 2.1;
          else if (mt == 4.0) em = 0.045;
          else if (mt == 1.0) em = 0.018;
          totalEmissiveRadiance += vBase * em * uLampBoost;
          totalEmissiveRadiance += vBase * vGlow * 2.25 * uLampBoost * mix(0.55, 1.0, vAOv);
        }`);
  };
  mat.customProgramCacheKey = () => 'vox' + (opts.clippingPlanes ? 'c' : '') + sway;
  return mat;
}

let VOX_MAT = null, VOX_MAT_RIGID = null;
function initMaterials() {
  VOX_MAT = makeVoxMaterial({ sway: 0.17 });
  VOX_MAT_RIGID = makeVoxMaterial({ sway: 0.0 });
}

/** Mesh from a voxel object. Places voxel coordinate `origin` at world `pos`. */
function voxMesh(vox, opts = {}) {
  const pos = opts.pos || [0, 0, 0];
  const rotY = opts.rotY || 0;
  const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(pos[0], pos[1], pos[2]);
  const geo = voxGeometry(vox, { ...opts, matrix: m });
  const mesh = new THREE.Mesh(geo, opts.material || (opts.dynamic ? VOX_MAT_RIGID : VOX_MAT));
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.y = rotY;
  mesh.castShadow = opts.cast ?? true;
  mesh.receiveShadow = opts.receive ?? true;
  return mesh;
}
/** Small movable voxel model, built by fn(vox). */
function prop(scale, fn, opts = {}) {
  const v = new Vox(scale);
  fn(v);
  return voxMesh(v, { dynamic: true, aoStrength: 0.8, ...opts });
}
function voxInstanced(vox, count, tints, opts = {}) {
  const geo = voxGeometry(vox, { aoStrength: 0.7, ...opts });
  if (tints) geo.setAttribute('iTint', new THREE.InstancedBufferAttribute(tints, 3));
  else geo.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3));
  const mesh = new THREE.InstancedMesh(geo, VOX_MAT_RIGID, count);
  mesh.castShadow = opts.cast ?? true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}
const tintArray = (colors) => {
  const a = new Float32Array(colors.length * 3);
  colors.forEach((c, i) => { a[i * 3] = (c >> 16) / 255; a[i * 3 + 1] = ((c >> 8) & 255) / 255; a[i * 3 + 2] = (c & 255) / 255; });
  return a;
};
const _obj = new THREE.Object3D();
function setInstance(mesh, i, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
  _obj.position.set(x, y, z);
  _obj.rotation.set(rx, ry, rz, 'YXZ');
  _obj.scale.setScalar(s);
  _obj.updateMatrix();
  mesh.setMatrixAt(i, _obj.matrix);
}

// registry of per-frame animation callbacks: fn(t) with t in [0, 12)
const ANIM = [];
const onFrame = (fn) => ANIM.push(fn);

const BUILDERS = [];
