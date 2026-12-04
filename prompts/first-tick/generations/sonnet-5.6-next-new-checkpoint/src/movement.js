// ---- movement.js : builds the complete parts registry once ----
import { Registry } from './parts_common.js';
import { buildPlate, buildBarrel, buildBarrelBridge, buildWinding } from './parts_plate.js';
import { buildTrain } from './parts_train.js';
import { buildTourbillon } from './parts_tourbillon.js';
import { buildDialCase } from './parts_dial.js';
import { applyPhases } from './kinematics.js';

let reg = null;
export function buildMovement() {
  if (reg) return reg;
  reg = new Registry();
  buildPlate(reg);
  buildBarrel(reg);
  buildBarrelBridge(reg);
  buildWinding(reg);
  buildTrain(reg);
  buildTourbillon(reg);
  buildDialCase(reg);
  applyPhases(reg);
  return reg;
}
