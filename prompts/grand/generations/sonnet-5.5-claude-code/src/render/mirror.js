// Planar mirror for the black lacquer lid (and any other flat polished face).
//
//   ctx.mirrors.attach(mesh, { normal:[0,-1,0], point:[0,0,0], reflectivity, tint, roughness, blur })
//
// `normal` and `point` are in the mesh's local space and describe the reflecting face. The mesh
// gets a lacquer-mirror material; the harness renders the reflection before every sub-sample,
// so it moves, blurs and antialiases exactly like the real scene.
//
// The lacquer is a weak, slightly soft mirror: `reflectivity` face-on rising to a modest value at
// grazing, and a reflection blurred by `blur` (as a fraction of the picture height) through the
// target's mip chain, so lanterns and windows stay as soft points over near-black roofs instead
// of a field of coloured speckle. The blur is relative to the picture, so every size looks alike.
import { NOISE_GLSL } from './glsl.js';

export function createMirrors(THREE, renderer, { quality = 'film', envTexture } = {}) {
  const live = quality === 'live';
  const list = [];
  const dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  dummy.needsUpdate = true;
  const keepAll = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e9);
  // exactly one global plane at all times, so shaders never recompile for the mirror pass
  const planes = [keepAll];
  renderer.clippingPlanes = planes;
  const clip = new THREE.Plane();
  const virtual = new THREE.PerspectiveCamera();
  virtual.matrixAutoUpdate = false;
  virtual.matrixWorldAutoUpdate = false;
  const resolution = new THREE.Vector2(1, 1);
  let width = 1, height = 1;

  const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vSurf;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vSurf = mat3(modelMatrix) * position;
	vNormalW = normalize(mat3(modelMatrix) * uFace);
	vec4 mvPosition = viewMatrix * world;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`;

  const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>
uniform sampler2D tReflect;
uniform vec2 uResolution;
uniform vec3 uTint;
uniform vec3 uBase;
uniform float uF0;
uniform float uRough;
uniform float uBlur;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vSurf;
${NOISE_GLSL}
void main() {
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	vec3 V = normalize(cameraPosition - vWorld);
	vec3 N = normalize(vNormalW);
	if (dot(N, V) < 0.0) {
		// the back of the lid: plain black lacquer
		gl_FragColor = vec4(uBase, 1.0);
		#include <fog_fragment>
		return;
	}
	vec2 uv = gl_FragCoord.xy / uResolution;
	uv.x = 1.0 - uv.x;
	// orange peel and faint waviness of hand-polished lacquer
	vec4 a = gNoiseD(vSurf * 0.045), b = gNoiseD(vSurf * 0.31 + 9.0);
	vec3 slope = a.yzw * 0.045 * 0.10 + b.yzw * 0.31 * 0.008;
	slope -= N * dot(slope, N);
	vec3 viewSlope = mat3(viewMatrix) * slope;
	uv += viewSlope.xy * 0.18 + uRough * viewSlope.xy;
	float blur = uBlur + uRough * 0.01;
	vec2 spread = blur * vec2(uResolution.y / uResolution.x, 1.0);
	// the mip whose texels are about as wide as the blur, then a ring of taps to hide its squares
	float lod = max(log2(max(blur * float(textureSize(tReflect, 0).y), 1.0)), 0.0);
	vec3 refl = textureLod(tReflect, uv, lod).rgb * 0.28;
	for (int i = 0; i < 6; i++) {
		float a = float(i) * 1.04719755 + 0.4;
		refl += textureLod(tReflect, uv + spread * vec2(cos(a), sin(a)) * 1.25, lod).rgb * 0.12;
	}
	// black lacquer keeps its blacks: dim things sink, bright ones carry
	// the dim city keeps only part of its colour; lanterns and windows stay as warm points
	float lum = dot(refl, vec3(0.2126, 0.7152, 0.0722));
	refl = mix(vec3(lum) * vec3(1.12, 0.97, 0.8), refl, 0.75 + 0.25 * smoothstep(0.15, 0.7, lum)) * mix(0.7, 1.0, smoothstep(0.02, 0.3, lum));
	float glint = max(dot(textureLod(tReflect, uv, max(lod - 1.0, 0.0)).rgb, vec3(0.2126, 0.7152, 0.0722)) - 0.55, 0.0);
	refl += vec3(1.0, 0.6, 0.24) * glint * 3.6;
	float fresnel = uF0 + (0.42 - uF0) * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
	// dust and micro-scratches catch a little light
	float dust = smoothstep(0.62, 0.8, gNoise(vSurf * 2.3)) * smoothstep(0.1, 0.6, gNoise(vSurf * 0.09));
	vec3 col = uBase + refl * uTint * fresnel + dust * vec3(0.004, 0.003, 0.002);
	gl_FragColor = vec4(col, 1.0);
	#include <fog_fragment>
}`;

  function attach(mesh, { normal = [0, 0, 1], point = [0, 0, 0], reflectivity = 0.1, tint = [1, 1, 1], roughness = 0.0, blur = 0.004, base = [0.0022, 0.002, 0.0025] } = {}) {
    const face = new THREE.Vector3(...normal).normalize();
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        tReflect: { value: null }, uResolution: { value: new THREE.Vector2() }, uTint: { value: new THREE.Vector3() },
        uBase: { value: new THREE.Vector3() }, uF0: { value: reflectivity }, uRough: { value: roughness }, uBlur: { value: blur }, uFace: { value: new THREE.Vector3() },
      }]),
      vertexShader: `uniform vec3 uFace;\n${vertexShader}`,
      fragmentShader,
      fog: true,
      clipping: true,
      side: THREE.DoubleSide,
    });
    material.uniforms.tReflect.value = dummy;
    material.uniforms.uResolution.value = resolution;
    material.uniforms.uTint.value.set(...tint);
    material.uniforms.uBase.value.set(...base);
    material.uniforms.uFace.value.copy(face);
    mesh.material = material;
    mesh.userData.receiveShadow = false;
    mesh.userData.castShadow ??= true; // the lid still shades the city from the sky
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, depthBuffer: true, samples: live ? 4 : 0,
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    });
    const entry = { mesh, face, point: new THREE.Vector3(...point), material, target, enabled: true };
    list.push(entry);
    setSize(width, height);
    return entry;
  }

  function setSize(w, h) {
    width = w;
    height = h;
    resolution.set(w, h);
    const s = live ? 0.4 : 0.75;
    for (const m of list) m.target.setSize(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  }

  const n = new THREE.Vector3(), p = new THREE.Vector3(), eye = new THREE.Vector3();
  const reflectM = new THREE.Matrix4(), flip = new THREE.Matrix4().makeScale(-1, 1, 1);
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4();

  const visibleInTree = (o) => {
    for (let c = o; c; c = c.parent) if (!c.visible) return false;
    return true;
  };

  function render(scene, camera) {
    if (!list.length) return;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv);
    eye.setFromMatrixPosition(camera.matrixWorld);
    for (const m of list) {
      m.material.uniforms.tReflect.value = dummy;
    }
    const active = [];
    for (const m of list) {
      if (!m.enabled || !visibleInTree(m.mesh)) continue;
      n.copy(m.face).transformDirection(m.mesh.matrixWorld);
      p.copy(m.point).applyMatrix4(m.mesh.matrixWorld);
      const side = n.dot(eye) - n.dot(p);
      if (side <= 0 || !frustum.intersectsObject(m.mesh)) continue;

      const d = -n.dot(p);
      reflectM.set(
        1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, -2 * d * n.x,
        -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, -2 * d * n.y,
        -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, -2 * d * n.z,
        0, 0, 0, 1,
      );
      // mirrored camera with screen x flipped, so triangle winding stays correct
      virtual.matrixWorld.multiplyMatrices(reflectM, camera.matrixWorld).multiply(flip);
      virtual.matrixWorldInverse.copy(virtual.matrixWorld).invert();
      virtual.projectionMatrix.copy(camera.projectionMatrix);
      virtual.projectionMatrix.elements[8] *= -1;
      virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
      virtual.near = camera.near;
      virtual.far = camera.far;

      clip.normal.copy(n);
      clip.constant = d - 0.6; // keep what is in front of the face
      planes[0] = clip;
      renderer.setRenderTarget(m.target);
      renderer.render(scene, virtual);
      planes[0] = keepAll;
      active.push(m);
    }
    for (const m of active) m.material.uniforms.tReflect.value = m.target.texture;
  }

  return { attach, setSize, render, list, envTexture };
}
