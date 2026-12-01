import * as THREE from 'three';
import { W, H } from './util.js';

// "Screen-anchored" camera: at depth z = 0 one world unit is exactly one output pixel,
// so measured pixel positions can be used directly as scene coordinates.
export function pxCamera(D = 6000) {
  const cam = new THREE.PerspectiveCamera((2 * Math.atan(H / 2 / D) * 180) / Math.PI, W / H, D * 0.25, D * 3);
  cam.position.set(0, 0, D);
  cam.lookAt(0, 0, 0);
  cam.userData.D = D;
  cam.updateMatrixWorld(true);
  return cam;
}

// world point that projects to screen pixel (x, y) at depth z
export function sp(D, x, y, z = 0) {
  const k = (D - z) / D;
  return new THREE.Vector3((x - W / 2) * k, (H / 2 - y) * k, z);
}
// world length of `px` screen pixels at depth z
export const sl = (D, px, z = 0) => px * ((D - z) / D);

export function lookCam(pos, target, fov, near = 10, far = 40000, roll = 0) {
  const cam = new THREE.PerspectiveCamera(fov, W / H, near, far);
  cam.position.set(...pos);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(new THREE.Vector3(...target));
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

export function project(cam, v) {
  const p = v.clone().project(cam);
  return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H, p.z];
}

// ray through a screen pixel intersected with the plane y = h
export function onGround(cam, x, y, h = 0) {
  const ndc = new THREE.Vector3((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(cam);
  const o = cam.position.clone();
  const d = ndc.sub(o).normalize();
  const t = (h - o.y) / d.y;
  return o.addScaledVector(d, t);
}
