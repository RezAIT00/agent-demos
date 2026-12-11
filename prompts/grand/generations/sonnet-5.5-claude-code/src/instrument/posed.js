// Meshes that move with the action. Geometry is written in hammer space (origin at the hammer
// flange pivot, -z along the shank to the head, +y toward the string); the vertex shader turns
// each note's parts and puts them in the world. Every vertex carries aNote.
import * as THREE from 'three';
import { POSE_GLSL } from './pose.js';

export const WIPPEN_PIVOT = [0, -100, 90];
export const JACK_PIVOT = [0, -100, -18];
export const REP_PIVOT = [0, -48, 22];

const v3 = (a) => `vec3(${a.map((v) => v.toFixed(3)).join(', ')})`;

const ROTATE = {
  hammer: (v) => `${v} = grandRotX(${v}, gp0.y);`,
  felt: (v) => `${v} = grandRotX(${v}, gp0.y);`,
  wippen: (v, dir) => (dir
    ? `${v} = grandRotX(${v}, gp1.x);`
    : `${v} = grandRotX(${v} - ${v3(WIPPEN_PIVOT)}, gp1.x) + ${v3(WIPPEN_PIVOT)};`),
  jack: (v, dir) => (dir
    ? `${v} = grandRotX(grandRotX(${v}, gp1.y * 0.085), gp1.x);`
    : `${v} = grandRotX(${v} - ${v3(JACK_PIVOT)}, gp1.y * 0.085) + ${v3(JACK_PIVOT)};
       ${v} = grandRotX(${v} - ${v3(WIPPEN_PIVOT)}, gp1.x) + ${v3(WIPPEN_PIVOT)};`),
  rep: (v, dir) => (dir
    ? `${v} = grandRotX(grandRotX(${v}, -gp1.y * 0.03), gp1.x);`
    : `${v} = grandRotX(${v} - ${v3(REP_PIVOT)}, -gp1.y * 0.03) + ${v3(REP_PIVOT)};
       ${v} = grandRotX(${v} - ${v3(WIPPEN_PIVOT)}, gp1.x) + ${v3(WIPPEN_PIVOT)};`),
};

// The felt gives way to the strings it is pushed into: a groove under each wire, and the wool
// it displaces rises in a lip on both sides, so the head closes round the wire.
const COMPRESS_PARS = /* glsl */ `
attribute float aSoft;
attribute float aRise;
varying vec3 vFeltRest;
varying float vWireDist; // from the felt surface to the nearest wire's surface
// lowest height the felt may reach at x (hammer space), and its slope
vec2 grandFeltLimit(float x, vec4 p1, vec4 p2, float shift, float rise) {
  float count = p1.w, r = p2.w;
  float spacing = count > 2.5 ? 3.6 : (count > 1.5 ? 5.0 : 0.0);
  float lim = 1e5, slope = 0.0;
  for (int k = 0; k < 3; k++) {
    if (float(k) > count - 0.5) break;
    float dx = x - ((float(k) - (count - 1.0) * 0.5) * spacing - shift);
    float u = k == 0 ? p2.x : (k == 1 ? p2.y : p2.z);
    float h = rise + u + max(abs(dx) - r * 0.55, 0.0) * 0.62;
    if (h < lim) { lim = h; slope = abs(dx) > r * 0.55 ? sign(dx) * 0.62 : dx / max(r, 0.2) * 0.3; }
  }
  return vec2(lim, slope);
}
// height of the lip of displaced wool at x
float grandFeltLip(float x, vec4 p1, vec4 p2, float shift) {
  float count = p1.w, r = p2.w;
  float spacing = count > 2.5 ? 3.6 : (count > 1.5 ? 5.0 : 0.0);
  float lip = 0.0;
  for (int k = 0; k < 3; k++) {
    if (float(k) > count - 0.5) break;
    float dx = abs(x - ((float(k) - (count - 1.0) * 0.5) * spacing - shift));
    float sq = max(p1.z - (k == 0 ? p2.x : (k == 1 ? p2.y : p2.z)), 0.0); // how deep the wire is in
    float h = min(sq * 2.2, r * 1.35);
    lip = max(lip, h * smoothstep(r * 0.7, r * 1.6, dx) * (1.0 - smoothstep(r * 1.7, r * 3.7, dx)));
  }
  return lip;
}
float grandCrownWeight(float restY, float rise, float restZ, float shankZ) {
  float zc = (restZ - shankZ) / 5.5;
  return smoothstep(rise - 4.5, rise - 0.3, restY) * exp(-zc * zc);
}
`;

const COMPRESS_POSITION = /* glsl */ `
  vFeltRest = vec3(position.x, position.y - aRise, gp1.w);
  vWireDist = 100.0;
  if (aSoft > 0.0 && gp1.z > -3.5) {
    vec4 gp2 = grandPose(aNote, 2);
    vec2 lim = grandFeltLimit(p.x, gp1, gp2, gp0.w, aRise);
    float over = p.y - lim.x;
    float push = over > 0.12 ? over : (over > -0.12 ? (over + 0.12) * (over + 0.12) / 0.48 : 0.0);
    push *= aSoft;
    float count = gp1.w, rr = gp2.w;
    float spacing = count > 2.5 ? 3.6 : (count > 1.5 ? 5.0 : 0.0);
    p.y += grandFeltLip(p.x, gp1, gp2, gp0.w) * grandCrownWeight(position.y, aRise, position.z, aShankZ) * aSoft;
    p.y -= push;
    // squeezed wool spreads along the string and a little sideways
    p.z += clamp(position.z - aShankZ, -4.0, 4.0) * push * 0.11;
    p.x += sign(p.x) * push * 0.12;
    for (int k = 0; k < 3; k++) {
      if (float(k) > count - 0.5) break;
      float dx = p.x - ((float(k) - (count - 1.0) * 0.5) * spacing - gp0.w);
      float dy = aRise + (k == 0 ? gp2.x : (k == 1 ? gp2.y : gp2.z)) + rr - p.y;
      vWireDist = min(vWireDist, max(length(vec2(dx, dy)) - rr, 0.0));
    }
  }
`;

const COMPRESS_NORMAL = /* glsl */ `
  if (aSoft > 0.0 && gp1.z > -3.5) {
    vec4 gp2 = grandPose(aNote, 2);
    vec3 pp = grandRotX(position, gp0.y);
    vec2 lim = grandFeltLimit(pp.x, gp1, gp2, gp0.w, aRise);
    float k = smoothstep(-0.12, 0.2, pp.y - lim.x) * aSoft;
    if (objectNormal.y > 0.0) {
      objectNormal = normalize(mix(objectNormal, normalize(vec3(-lim.y, 1.0, objectNormal.z * 0.4)), k));
      float ds = (grandFeltLip(pp.x + 0.12, gp1, gp2, gp0.w) - grandFeltLip(pp.x - 0.12, gp1, gp2, gp0.w)) / 0.24;
      ds *= grandCrownWeight(position.y, aRise, position.z, aShankZ);
      objectNormal = normalize(objectNormal + vec3(-ds * objectNormal.y, 0.0, 0.0));
    }
  }
`;

export function posedSpec(pose, mode, { name = '', fragment = '', fragmentPars = '', extraPars = '', extraPosition = '', crease = false } = {}) {
  const soft = mode === 'felt';
  return {
    key: `grand-action-${mode}-${name}-${fragment.length}-${crease ? 1 : 0}`,
    uniforms: pose.uniforms,
    pars: `${POSE_GLSL}
attribute float aNote;
attribute float aShankZ;
${soft ? COMPRESS_PARS : ''}${extraPars}`,
    normal: `
  vec4 gp0 = grandPose(aNote, 0), gp1 = grandPose(aNote, 1), gp3 = grandPose(aNote, 3);
  ${ROTATE[mode]('objectNormal', true)}
  ${soft ? COMPRESS_NORMAL : ''}
  float cy = cos(gp3.w), sy = sin(gp3.w);
  objectNormal = vec3(objectNormal.x * cy + objectNormal.z * sy, objectNormal.y, -objectNormal.x * sy + objectNormal.z * cy);`,
    position: `
  vec4 gp0 = grandPose(aNote, 0), gp1 = grandPose(aNote, 1), gp3 = grandPose(aNote, 3);
  vec3 p = transformed;
  ${ROTATE[mode]('p', false)}
  ${soft ? COMPRESS_POSITION : ''}
  float cy = cos(gp3.w), sy = sin(gp3.w);
  transformed = gp3.xyz + vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  grandAnchor = position + vec3(aNote * 37.31, aNote * 5.17, 0.0);
  ${extraPosition}`,
    fragmentPars: soft ? `varying vec3 vFeltRest;\nvarying float vWireDist;\n${fragmentPars}` : fragmentPars,
    // the crease where wool meets wire holds a shadow too fine for the shadow maps
    // (only on the finely divided close-up head: coarse triangles would smear it into blots)
    fragment: soft && crease ? `diffuseColor.rgb *= mix(vec3(0.36, 0.29, 0.23), vec3(1.0), smoothstep(0.0, 0.95, vWireDist));\n${fragment}` : fragment,
  };
}

/** A mesh of posed geometry; `notes` (1..88) gives it a correct bounding sphere. */
export function posedMesh(ctx, pose, material, geometry, mode, notes, options) {
  const mesh = new THREE.Mesh(geometry, material);
  ctx.materials.animate(mesh, posedSpec(pose, mode, options));
  const box = new THREE.Box3();
  const p = new THREE.Vector3();
  for (const n of notes) {
    const h = ctx.layout.notes[n - 1].hammer;
    box.expandByPoint(p.set(...h.pivot));
    box.expandByPoint(p.set(h.pivot[0], h.pivot[1], h.pivot[2] - h.shank - 20));
  }
  geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  geometry.boundingSphere.radius += 140;
  geometry.boundingBox = box.expandByScalar(140);
  return mesh;
}
