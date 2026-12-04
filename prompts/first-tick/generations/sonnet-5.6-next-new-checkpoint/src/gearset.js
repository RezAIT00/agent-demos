// ---- gearset.js : every tooth outline of the calibre (shared with checks) ----
import { cycloidGear, involuteGear } from './gears.js';
import * as L from './layout.js';

let cache = null;
export function gearSet() {
  if (cache) return cache;
  const cyc = (m, z, mate, kind) => cycloidGear({ m, z, mate, kind });
  cache = {
    barrel: cyc(L.M1, L.Z_BARREL, L.Z_CPIN, 'wheel'),
    centrePinion: cyc(L.M1, L.Z_CPIN, L.Z_BARREL, 'pinion'),
    centreWheel: cyc(L.M2, L.Z_CWHEEL, L.Z_TPIN, 'wheel'),
    thirdPinion: cyc(L.M2, L.Z_TPIN, L.Z_CWHEEL, 'pinion'),
    thirdWheel: cyc(L.M3, L.Z_TWHEEL, L.Z_CAGEPIN, 'wheel'),
    cagePinion: cyc(L.M3, L.Z_CAGEPIN, L.Z_TWHEEL, 'pinion'),
    fixedWheel: cyc(L.M4, L.Z_FIXED, L.Z_ESCPIN, 'wheel'),
    escapePinion: cyc(L.M4, L.Z_ESCPIN, L.Z_FIXED, 'pinion'),
    cannon: cyc(L.MW_A, L.Z_CANNON, L.Z_MINW, 'pinion'),
    minuteWheel: cyc(L.MW_A, L.Z_MINW, L.Z_CANNON, 'wheel'),
    minutePinion: cyc(L.MW_B, L.Z_MINPIN, L.Z_HOURW, 'pinion'),
    hourWheel: cyc(L.MW_B, L.Z_HOURW, L.Z_MINPIN, 'wheel'),
    setw1: involuteGear({ m: L.MW_A, z: L.Z_SETW, backlash: 0.38, add: 0.78, ded: 1.50 }),
    setw2: involuteGear({ m: L.MW_A, z: L.Z_SETW, backlash: 0.38, add: 0.78, ded: 1.50 }),
    ratchet: involuteGear({ m: L.M_RAT, z: L.Z_RATCHET, backlash: 0.12 }),
    crown: involuteGear({ m: L.M_RAT, z: L.Z_CROWNW, backlash: 0.12 }),
    intw: involuteGear({ m: L.M_RAT, z: L.Z_INTW, backlash: 0.12 }),
  };
  return cache;
}
