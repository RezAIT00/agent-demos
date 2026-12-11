// Every visible part of the piano. See README.md for what is published as ctx.instrument.
import * as THREE from 'three';
import { createPose } from './pose.js';
import { createStrings } from './strings.js';
import { createHammers } from './hammers.js';
import { createAction } from './action.js';
import { createKeyboard } from './keyboard.js';
import { createDampers, FELT_H, HEAD_H } from './dampers.js';
import { createPlate } from './plate.js';
import { createPins } from './pins.js';
import { createWood } from './wood.js';
import { createCase } from './case.js';
import { pointInPolygon, planDistance } from './geom.js';

export async function create(ctx) {
  const { layout } = ctx;
  const group = new THREE.Group();
  group.name = 'instrument';
  if (!layout) return { group, update() {} };

  const pose = createPose(ctx);
  const strings = createStrings(ctx);
  const hammers = createHammers(ctx, pose);
  const action = createAction(ctx, pose);
  const keyboard = createKeyboard(ctx, pose);
  const dampers = createDampers(ctx, pose);
  const plate = createPlate(ctx);
  const pins = createPins(ctx, strings);
  const wood = createWood(ctx);
  const piano = createCase(ctx);

  // everything on the keyframe slides together under the soft pedal
  const keyframe = new THREE.Group();
  keyframe.name = 'keyframe';
  keyframe.add(hammers.group, action.group, keyboard.group);
  group.add(keyframe, strings.group, dampers.group, plate.group, pins.group, wood.group, piano.group);

  publish(ctx, plate, pose);

  const parts = [strings, hammers, action, dampers, pins];
  return {
    group,
    update(state) {
      pose.update();
      keyframe.position.x = pose.values.shiftX;
      for (const p of parts) p.update(state);
      piano.update(state);
    },
  };
}

function publish(ctx, plate, pose) {
  const { layout } = ctx;
  const S = layout.soundboard;
  const bridges = Object.entries(layout.bridges).map(([name, b]) => ({ name, path: b.path, width: b.width }));
  const soundboardY = (x, z) => (pointInPolygon(x, z, S.outline) ? S.y(x, z) : null);
  const bridgeTopY = (x, z) => {
    for (const b of bridges) {
      const p = planDistance(x, z, b.path);
      if (p.d <= b.width * 0.4) return p.y;
    }
    return null;
  };
  ctx.instrument = {
    soundboardY,
    plateTopY: plate.plateTopY,
    bridgeTopY,
    /** Highest solid surface at (x, z): bridge, plate or soundboard; null over a gap. */
    groundY(x, z) {
      let y = null;
      for (const v of [soundboardY(x, z), plate.plateTopY(x, z), bridgeTopY(x, z)]) if (v !== null && (y === null || v > y)) y = v;
      return y;
    },
    insideCase: (x, z) => pointInPolygon(x, z, layout.case.inner),
    bridges,
    plate: plate.info,
    capo: { path: layout.capo.path, crestY: (i) => layout.capo.path[i][1] + 5.3 },
    agraffes: layout.agraffes.map((a) => {
      const nt = layout.notes[a.note - 1];
      return { note: a.note, x: a.center[0], z: a.center[2], topY: a.center[1] + Math.max(4.4, nt.radius + 2) + 2.2, width: a.radius * 2, depth: 6.6, yaw: a.yaw };
    }),
    tuningPins: layout.tuningPins.map((p) => ({ stringId: p.stringId, x: p.base[0], z: p.base[2], topY: p.top[1], coilY: p.coilY, radius: p.radius })),
    gatehouses: layout.notes.filter((n) => n.damper).map((n) => {
      const d = n.damper;
      return {
        note: n.note,
        x: d.center[0],
        z: d.center[2],
        yaw: d.yaw,
        width: d.width,
        length: d.length,
        feltBottomY: d.restBottom,
        terraceY: d.restBottom + FELT_H + 0.3 + HEAD_H,
        doorY: d.restBottom + 1.25,
      };
    }),
    damperLift: (note) => (ctx.kinematics ? ctx.kinematics.damperLift[note - 1] : 0),
    shiftX: () => pose.values.shiftX,
  };
}
