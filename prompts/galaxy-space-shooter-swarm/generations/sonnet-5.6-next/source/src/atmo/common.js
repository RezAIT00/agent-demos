// Shared helpers for WP-C full-screen "analytic" layers (sky, ocean, clouds, stub planet). Owner: WP-C.
// Every layer is ONE oversized triangle whose fragment shader ray-casts analytic spheres (camera-relative, VIEW space).
// The engine renders 3 depth passes (far -> near); each layer clips its ray segment to a NON-overlapping depth partition per pass
// (uPassRange = [lo, hi] in view-space z-depth) so translucent layers are never drawn twice, and writes gl_FragDepth so it tests correctly
// against opaque terrain/ships of the same pass.
import * as THREE from 'three';
import { PASSES } from '../core/engine.js';

export const FS_VERT = /* glsl */ `
varying vec3 vRay;
varying vec2 vProj;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
  vRay = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0);
  vProj = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
}
`;

/** fragment-shader prelude for the full-screen layers (varyings + depth helpers + dither) */
export const FS_COMMON_GLSL = /* glsl */ `
varying vec3 vRay;
varying vec2 vProj;
uniform vec2 uPassRange;   // z-depth partition [lo, hi] of the pass being rendered
float asc_depthOf(float zView) { return ((vProj.x * zView + vProj.y) / (-zView)) * 0.5 + 0.5; }
float asc_ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

let _posAttr = null;
/** a full-screen triangle; every layer gets its OWN BufferGeometry (shared position attribute) so its drawRange can be zeroed to skip a pass */
export function fullscreenGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', _posAttr || (_posAttr = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e30);
  return g;
}

/** non-overlapping z-depth partition for the pass whose camera is `camera` -> [lo, hi] */
export function passRange(camera, out) {
  let idx = PASSES.length - 1;
  for (let i = 0; i < PASSES.length; i++) if (Math.abs(PASSES[i].near - camera.near) < 1e-9 * Math.max(1, camera.near)) { idx = i; break; }
  out.x = idx === PASSES.length - 1 ? 0 : PASSES[idx + 1].far;
  out.y = idx === 0 ? 1e30 : PASSES[idx].far;
  return out;
}

/** Mesh with a full-screen triangle; sets uPassRange per pass automatically.
 *  `cull(lo, hi)` (optional, owner-defined): return true when the layer cannot contribute to the depth partition [lo, hi] of the pass about
 *  to be drawn -> the draw is skipped (drawRange 0). Saves most full-screen launches (e.g. only the far pass is needed from orbit). */
export function makeLayerMesh(material, { renderOrder = 0, farOnly = false, LAYER_FAR_ONLY = 1, cull = null } = {}) {
  const m = new THREE.Mesh(fullscreenGeometry(), material);
  m.frustumCulled = false;
  m.renderOrder = renderOrder;
  if (farOnly) m.layers.set(LAYER_FAR_ONLY);
  m.matrixAutoUpdate = false;
  const dr = m.geometry.drawRange;
  m.onBeforeRender = (renderer, scene, camera) => {
    const u = material.uniforms.uPassRange;
    if (u) { passRange(camera, u.value); material.uniformsNeedUpdate = true; }
    dr.count = cull && u && cull(u.value.x, u.value.y) ? 0 : Infinity;
  };
  return m;
}

/** Remove layer meshes from the scene NOW, free their GPU resources a little later. Disposing a material right after creation races
 *  three's compileAsync (renderer polls program.isReady() of a disposed material -> "isReady of undefined"); deferring settles it. */
export function safeDispose(scene, meshes, extra = []) {
  for (const m of meshes) { if (m && m.parent) m.parent.remove(m); else if (m) scene.remove(m); }
  const run = () => {
    for (const m of meshes) { try { if (m && m.material) m.material.dispose(); } catch (e) { /* already gone */ } }
    for (const d of extra) { try { if (d && d.dispose) d.dispose(); } catch (e) { /* already gone */ } }
  };
  if (typeof setTimeout === 'function') setTimeout(run, 2500); else run();
}

export function shaderMat({ frag, uniforms, transparent = false, depthTest = false, depthWrite = false, blending = THREE.NoBlending, extra = {} }) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: FS_VERT, fragmentShader: frag, uniforms, transparent, depthTest, depthWrite, blending,
    side: THREE.DoubleSide, toneMapped: false, ...extra,
  });
  mat.extensions = mat.extensions || {};
  return mat;
}

// ---- per-frame scratch (zero allocations) ------------------------------------------------------------------------------------
const _invQ = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();

/** body centre in VIEW space -> out (Vector3). */
export function centerInView(engine, body, out) {
  _invQ.copy(engine.camQuat).invert();
  return out.copy(body.centerUniv).sub(engine.camPos).applyQuaternion(_invQ);
}
/** Matrix3 mapping VIEW-space vectors to planet-local vectors (planet-local = body.quat^-1 * camQuat * view). */
export function viewToLocal(engine, body, outM3) {
  _q.copy(body.quat).invert().multiply(engine.camQuat);
  _m4.makeRotationFromQuaternion(_q);
  outM3.setFromMatrix4(_m4);
  return outM3;
}
/** camera position in planet-local metres (double precision) */
export function camInLocal(engine, body, out) {
  _q.copy(body.quat).invert();
  return out.copy(engine.camPos).sub(body.centerUniv).applyQuaternion(_q);
}
export { _v as scratchV };
