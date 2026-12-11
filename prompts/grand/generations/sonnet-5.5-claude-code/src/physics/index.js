// One call that wires the piano together: layout, score, time, string physics, action
// kinematics and the GPU string state.
import { layout } from '../piano-data/layout.js';
import { score } from '../score/score.js';
import { time } from '../score/time.js';
import { Performance } from './performance.js';
import { PianoModel } from './strings.js';
import { Kinematics } from './kinematics.js';
import { createStringState } from './gpu.js';

export function createPiano({ live = false } = {}) {
  const performance = new Performance(live ? null : score);
  const physics = new PianoModel(layout, performance, { live });
  const kinematics = new Kinematics(layout, performance);
  if (!live) physics.modalState(time.tau(50)); // precompute strikes and sympathetic resonance
  return {
    layout,
    score,
    time,
    performance,
    physics,
    kinematics,
    createStringState: (THREE, opts) => createStringState(THREE, physics, layout, opts),
  };
}

export { layout, score, time, Performance, PianoModel, Kinematics, createStringState };
