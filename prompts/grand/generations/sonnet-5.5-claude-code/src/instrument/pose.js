// The action's pose for all 88 notes, in one float texture that the vertex shaders read.
//   row 0: key angle, hammer angle, damper lift, una corda shift
//   row 1: wippen angle, jack escapement, hammer gap, unison count
//   row 2: string displacement at the strike point (3 strings), string radius
//   row 3: hammer flange pivot (x, y, z) and yaw (fixed)
// Everything comes from kinematics and the physics' string state, so it is a pure function of tau.
import * as THREE from 'three';
import { clamp, smooth } from './geom.js';
import { UNISON_SPACING, KEY_DIP } from '../piano-data/layout.js';

export const BALANCE = { y: -173, z: -245 };
export const KEY_RADIUS = 245; // key front to balance rail
export const WIPPEN_PER_MM = 0.0062; // wippen radians per mm of key dip

export const POSE_GLSL = /* glsl */ `
#ifndef GRAND_POSE
#define GRAND_POSE
uniform highp sampler2D uPose;
vec4 grandPose(float note, int row) { return texelFetch(uPose, ivec2(int(note + 0.5), row), 0); }
vec3 grandRotX(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}
#endif
`;

export function createPose(ctx) {
  const { layout, kinematics, stringState } = ctx;
  const data = new Float32Array(88 * 4 * 4);
  const texture = new THREE.DataTexture(data, 88, 4, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;

  const notes = layout.notes;
  const strikeSin = notes.map((nt) => nt.stringIds.map((id) => {
    const s = layout.strings[id].strikeS;
    const modes = stringState?.modes ?? 64;
    const out = new Float32Array(modes);
    for (let k = 0; k < modes; k++) out[k] = Math.sin((k + 1) * Math.PI * s);
    return out;
  }));
  for (let i = 0; i < 88; i++) {
    const nt = notes[i];
    data[(88 + i) * 4 + 3] = nt.stringIds.length;
    data[(176 + i) * 4 + 3] = nt.radius;
    const h = nt.hammer;
    data.set([h.pivot[0], h.pivot[1], h.pivot[2], h.yaw], (264 + i) * 4);
  }

  const rest = { keyDip: 0, hammerAngle: 0, damperLift: 0, gap: -45 };
  const values = { shiftX: 0, lift: new Float32Array(88), pedal: { sustain: 0, soft: 0, sostenuto: 0 } };

  function update() {
    const k = kinematics;
    const shift = k ? k.shiftX : 0;
    values.shiftX = shift;
    if (k) Object.assign(values.pedal, k.pedal);
    const q = stringState?.data;
    const modes = stringState?.modes ?? 64;
    for (let i = 0; i < 88; i++) {
      const dip = k ? k.keyDip[i] : rest.keyDip;
      const angle = k ? k.hammerAngle[i] : notes[i].hammer.restAngle;
      const lift = k ? k.damperLift[i] : rest.damperLift;
      const gap = k ? k.hammerGap[i] : rest.gap;
      values.lift[i] = lift;
      let o = i * 4;
      data[o] = dip / KEY_RADIUS;
      data[o + 1] = angle;
      data[o + 2] = lift;
      data[o + 3] = shift;
      o = (88 + i) * 4;
      // the capstan raises the wippen; its tip follows the knuckle up to let-off
      data[o] = clamp(dip, 0, KEY_DIP + 0.5) * WIPPEN_PER_MM;
      data[o + 1] = smooth(6.8, 9.2, dip);
      data[o + 2] = gap;
      o = (176 + i) * 4;
      const ids = notes[i].stringIds;
      for (let s = 0; s < 3; s++) {
        let u = 0;
        if (q && gap > -4 && s < ids.length) {
          const row = ids[s] * modes;
          const sn = strikeSin[i][s];
          for (let m = 0; m < modes; m++) u += q[row + m] * sn[m];
        }
        data[o + s] = u;
      }
    }
    texture.needsUpdate = true;
  }
  update();
  return { texture, uniforms: { uPose: { value: texture } }, update, values };
}

export const unisonSpacing = (count) => UNISON_SPACING[count];
