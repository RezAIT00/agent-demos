// Fixed test views. OWNER: lead. pos is optional: `spot` asks world.findSpot(kind) for a composed viewpoint.
export const SEED = 'hollowmere-1';
export const SHOTS = {
  forest: { spot: 'forest_floor', time: 12.3, weather: 'fair', fov: 52, warm: 200 },
  canopy: { spot: 'backlit_canopy', time: 16.4, weather: 'clear', fov: 50, warm: 200 },
  valley: { spot: 'dawn_valley', time: 6.7, weather: 'mist', fov: 42, warm: 200 },
  canyon: { spot: 'canyon', time: 17.0, weather: 'clear', fov: 50, warm: 200 },
  lake: { spot: 'lake', time: 9.2, weather: 'fair', fov: 46, warm: 200 },
  cave: { spot: 'cave', pos: [-106.5, 32.65, -236.5], yaw: 4.71, pitch: -0.05, time: 12, weather: 'clear', fov: 60, warm: 260, torch: true },
  rain: { spot: 'forest_floor', time: 14, weather: 'rain', fov: 52, warm: 200 },
  night: { spot: 'coast', yaw: 4.28, time: 4.3, weather: 'clear', fov: 50, warm: 240 },
  night2: { spot: 'lake', time: 23.2, weather: 'clear', fov: 46, warm: 240 },
  block: { spot: 'canyon', time: 15.5, weather: 'clear', fov: 40, warm: 200, close: true, aperture: 5.6, focus: 1.3 },
  block2: { spot: 'lake', time: 9.2, weather: 'fair', fov: 40, warm: 200, close: true, ids: [4, 5, 6, 7], back: 2.5, side: 1.3, flat: -0.2, aperture: 5.6, focus: 2.3 },
  hart: { spot: 'spawn', time: 9.4, weather: 'fair', pitch: -0.055, fov: 20, warm: 240, aperture: 4, focus: 10.6, creatures: [{ kind: 'fellhart', at: [-0.9, -10.5], yaw: 1.9 }, { kind: 'fellhart', at: [1.7, -13.5], yaw: 2.6, st: 'graze' }] },
  alpine: { spot: 'alpine', time: 10, weather: 'fair', fov: 45, warm: 200 },
  coast: { spot: 'coast', time: 15.8, weather: 'fair', fov: 48, warm: 200 },
  coastrain: { spot: 'coast', time: 14, weather: 'storm', fov: 48, warm: 220 },
  birch: { spot: 'birch', time: 15.6, weather: 'fair', fov: 50, warm: 200 },
  waterfall: { spot: 'waterfall', time: 11, weather: 'fair', fov: 50, warm: 200 },
  spawn: { spot: 'spawn', time: 8.6, weather: 'fair', fov: 55, warm: 200 },
};
