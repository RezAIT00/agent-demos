import * as THREE from 'three';
import { G } from './uniforms.js';

// Four sun-shadow cascades. Casters live on layers 1..4 (one per cascade) and carry
// their own depth material in userData.depth.
export class Shadows {
  constructor(renderer, { size = 2048, farSize = 4096, reversed = true } = {}) {
    this.renderer = renderer;
    this.reversed = reversed;
    this.casters = [];
    this.sizes = [size, size, size, farSize];
    this.targets = [];
    this.cameras = [];
    for (let i = 0; i < 4; i++) {
      const s = this.sizes[i];
      const depth = new THREE.DepthTexture(s, s, THREE.FloatType);
      depth.compareFunction = reversed ? THREE.GreaterEqualCompare : THREE.LessEqualCompare;
      depth.minFilter = depth.magFilter = THREE.LinearFilter;
      const rt = new THREE.WebGLRenderTarget(s, s, { depthTexture: depth, depthBuffer: true, type: THREE.UnsignedByteType, format: THREE.RedFormat });
      rt.texture.minFilter = rt.texture.magFilter = THREE.NearestFilter;
      this.targets.push(rt);
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100);
      cam.layers.set(1 + i);
      if (reversed) cam._reversedDepth = true;
      this.cameras.push(cam);
      G['uShadow' + i].value = depth;
      G.uShadowRes.value.setComponent(i, 1 / s);
    }
    this.lastFar = null;
  }

  register(mesh, depthMaterial, mask = 0b1111) {
    mesh.userData.depth = depthMaterial;
    for (let i = 0; i < 4; i++) if (mask & (1 << i)) mesh.layers.enable(1 + i);
    this.casters.push(mesh);
  }

  fit(i, center, radius, snap = true) {
    const cam = this.cameras[i], size = this.sizes[i];
    const sun = G.uSunDir.value;
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), sun).normalize();
    const up = new THREE.Vector3().crossVectors(sun, right).normalize();
    const texel = (2 * radius) / size;
    const c = center.clone();
    if (snap) {
      const x = c.dot(right), y = c.dot(up), z = c.dot(sun);
      c.set(0, 0, 0)
        .addScaledVector(right, Math.floor(x / texel) * texel)
        .addScaledVector(up, Math.floor(y / texel) * texel)
        .addScaledVector(sun, z);
    }
    const back = 4200;
    cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
    cam.near = 10;
    cam.far = back + Math.max(radius * 1.6, 900);
    cam.position.copy(c).addScaledVector(sun, back);
    cam.up.copy(up);
    cam.lookAt(c);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    const m = G.uShadowMat.value[i];
    m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (!this.reversed) {
      const bias = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      m.premultiply(bias);
    }
    G.uShadowTexel.value.setComponent(i, texel);
    const range = cam.far - cam.near;
    G.uShadowBias.value.setComponent(i, (this.reversed ? 1 : -1) * (texel * 0.55 + 0.02) / range);
  }

  // slices of the view frustum, pushed outward as the camera climbs
  updateCascades(camera, groundDist) {
    const start = Math.max(0, groundDist * 0.72 - 20);
    const splits = [
      start,
      start + 34 + groundDist * 0.22,
      start + 150 + groundDist * 0.8,
      start + 640 + groundDist * 2.2,
    ];
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const tanH = tanV * camera.aspect;
    const k = tanH * tanH + tanV * tanV;
    for (let i = 0; i < 3; i++) {
      const n = i === 0 ? Math.max(0.2, start) : splits[i] * 0.9;
      const f = splits[i + 1];
      // minimal enclosing sphere of the frustum slice
      let cz = 0.5 * (f + n) * (1 + k);
      let r;
      if (cz >= f) { cz = f; r = f * Math.sqrt(k); } else r = Math.sqrt((f - cz) * (f - cz) + f * f * k);
      const center = camera.position.clone().addScaledVector(dir, cz);
      // quantise the radius so texel size stays stable while the camera moves
      r = Math.pow(2, Math.ceil(Math.log2(r) * 6) / 6);
      this.fit(i, center, Math.min(r, 3400));
    }
    this.fit(3, new THREE.Vector3(0, -80, 0), 2420, false);
  }

  render(scene, camera, groundDist, { updateFar = true } = {}) {
    const r = this.renderer;
    const farMat = G.uShadowMat.value[3].clone();
    const farTexel = G.uShadowTexel.value.w, farBias = G.uShadowBias.value.w;
    this.updateCascades(camera, groundDist);
    if (!updateFar && this.lastFar) {
      G.uShadowMat.value[3].copy(farMat);
      G.uShadowTexel.value.w = farTexel;
      G.uShadowBias.value.w = farBias;
    }
    const prevTarget = r.getRenderTarget();
    for (const m of this.casters) { m.userData.color = m.material; m.material = m.userData.depth; }
    // the depth maps being written must not stay bound as textures
    const held = [G.uShadow0.value, G.uShadow1.value, G.uShadow2.value, G.uShadow3.value];
    G.uShadow0.value = G.uShadow1.value = G.uShadow2.value = G.uShadow3.value = null;
    const autoSort = r.sortObjects;
    for (let i = 0; i < 4; i++) {
      if (i === 3 && !updateFar && this.lastFar) continue;
      r.setRenderTarget(this.targets[i]);
      r.clear(true, true, false);
      r.render(scene, this.cameras[i]);
      if (i === 3) this.lastFar = true;
    }
    r.sortObjects = autoSort;
    for (const m of this.casters) m.material = m.userData.color;
    [G.uShadow0.value, G.uShadow1.value, G.uShadow2.value, G.uShadow3.value] = held;
    r.setRenderTarget(prevTarget);
  }
}
