// Where things stand, shared by the simulation (node and browser) and the town builder.

export const TOWER = { x: 2.5, z: -22, half: 3.9, eaves: 31, spireTop: 43.2, rodTop: 46.4 };
export const TURRET = { x: 7.0, z: -17.6, r: 1.25, eaves: 29.4, spireTop: 33.6, vaneTop: 35.0, vaneYaw: 1.94 };
export const OAK = { x: 13.2, z: 4.5, height: 17.6 };
export const ANTENNA = { x: 22.6, z: -7.5, y: 17.9 };
export const CHIMNEY = { x: -14.2, z: -20.5, y: 16.3 };

// Grounded, pointed objects the discharge can answer from.
// inceptionFactor: multiple of the striking distance at which a corona-fed upward
// leader starts (sharper points start sooner). Only the rolling sphere itself
// (factor 1) decides the winner.
export const GROUNDED = [
  { id: 'rod', tip: [TOWER.x, TOWER.rodTop, TOWER.z], sharp: 1.0, inceptionFactor: 1.0, maxStreamer: 55 },
  // its highest point is the tip of the rooster's tail
  { id: 'weathervane', tip: [TURRET.x - 0.3 * Math.cos(TURRET.vaneYaw), TURRET.vaneTop - 0.01, TURRET.z + 0.3 * Math.sin(TURRET.vaneYaw)], sharp: 0.75, inceptionFactor: 2.25, maxStreamer: 34 },
  { id: 'antenna', tip: [ANTENNA.x, ANTENNA.y, ANTENNA.z], sharp: 0.7, inceptionFactor: 2.3, maxStreamer: 30 },
  { id: 'oak', tip: [OAK.x - 0.7, OAK.height, OAK.z + 0.3], sharp: 0.45, inceptionFactor: 2.05, maxStreamer: 24 },
  { id: 'chimney', tip: [CHIMNEY.x, CHIMNEY.y, CHIMNEY.z], sharp: 0.45, inceptionFactor: 2.15, maxStreamer: 26 },
];

export const STORM = {
  seed: 431,                       // the film's seed (chosen for a rod win and a legible shape)
  start: [-420, 1900, -2250],
  charge: [-700, 4200, -3200],
  groundTarget: [TOWER.x, 0, TOWER.z],
};
