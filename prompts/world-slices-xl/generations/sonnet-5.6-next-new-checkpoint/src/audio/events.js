// One-shot sounds on the timeline: the cues written for the flight, the wildlife that calls
// now and then in each slice, the geyser's cycle, and the cut faces going by underneath.
import { rng, sat, clamp, smooth } from '../lib/math.js';
import * as J from '../layout/japan.js';
import * as E from '../layout/egypt.js';
import * as I from '../layout/iceland.js';
import * as B from '../layout/brazil.js';
import * as U from '../layout/usa.js';
import * as N from '../layout/india.js';
import * as A from '../layout/australia.js';
import * as K from '../layout/kenya.js';
import { toWorld } from './listener.js';

const rel = (right, up, fwd) => ({ rel: [right, up, fwd] });
const at = (w, x, y, z) => ({ w, p: [x, y, z] });

// [time, call, place, gain, options]  (ref: full level within this distance;
// floor: the least it can be, for sounds the shot is about)
export function flightCues(scene) {
  const ground = (w, x, z, dy = 2) => { const p = scene.ground(w, x, z, dy); return at(w, p[0], p[1], p[2]); };
  const heroes = scene.world.heroes;
  const felucca = (t) => { const [x, y, z] = heroes.felucca(t); return at(1, x, y + 6, z); };
  const elephants = (t) => { const [x, y, z] = heroes.elephants(t); return at(7, x, y + 3, z); };
  return [
    [0.02, 'bloom', null, 0.95, { send: 0.35 }],
    // Japan: paddies, the line, the pagoda
    [7.35, 'uguisu', rel(14, 3, 22), 0.42, { ref: 30 }],
    [8.9, 'egret', rel(-13, -3, 26), 0.35, { ref: 24 }],
    [9.55, 'wings', rel(9, -4, 18), 0.22, { ref: 24 }],
    [11.15, 'stationChime', at(0, J.STATION.x, 24, 8), 0.5, { ref: 55, floor: 0.35, send: 0.2 }],
    [12.5, 'crow', rel(-22, 9, 40), 0.3, { ref: 35 }],
    [13.5, 'chime', at(0, J.PAGODA.x, 62, J.PAGODA.z), 0.42, { ref: 70, floor: 0.4, send: 0.3 }],
    [14.15, 'bonsho', ground(0, J.SHRINE.x, J.SHRINE.z, 6), 0.8, { ref: 130, floor: 0.55, send: 0.3 }],
    [15.25, 'woodknock', ground(0, J.BAMBOO.x, J.BAMBOO.z, 5), 0.5, { ref: 90, floor: 0.2 }],
    [15.7, 'uguisu', rel(-18, 2, 34), 0.34, { ref: 35, v: 1 }],
    // Egypt: the river, the village, the caravan
    [17.55, 'egret', rel(10, -2, 22), 0.4, { ref: 26, v: 2 }],
    [18.15, 'flap', felucca, 0.75, { ref: 30, floor: 0.3 }],
    [18.75, 'hoopoe', rel(-12, 1, 20), 0.34, { ref: 24 }],
    [19.35, 'creak', felucca, 0.42, { ref: 22, floor: 0.35 }],
    [20.15, 'flap', felucca, 0.5, { ref: 28, floor: 0.2, v: 2 }],
    [20.55, 'donkey', ground(1, E.VILLAGE.x + 20, E.VILLAGE.z - 20), 0.55, { ref: 80, floor: 0.25, send: 0.15 }],
    [21.7, 'camel', ground(1, 1126, -170, 3), 0.6, { ref: 55, floor: 0.35 }],
    [22.55, 'kite', rel(24, 30, 60), 0.3, { ref: 70, send: 0.25 }],
    [23.5, 'camel', ground(1, E.TOURIST_PARK.x - 6, 72, 3), 0.45, { ref: 55, floor: 0.2, v: 1 }],
    // Iceland: shore, fall, geyser, farms
    [30.35, 'tern', rel(14, 6, 24), 0.38, { ref: 28 }],
    [31.55, 'gull', rel(-26, 8, 38), 0.38, { ref: 38, v: 1 }],
    [32.3, 'puffin', rel(20, -4, 30), 0.3, { ref: 32 }],
    [33.15, 'bleat', rel(-28, -9, 52), 0.32, { ref: 40 }],
    [33.8, 'tern', rel(-10, 7, 22), 0.28, { ref: 26, v: 2 }],
    [35.7, 'gull', rel(30, 12, 48), 0.26, { ref: 42, v: 3 }],
    [36.75, 'crack', at(2, 1640, 90, -430), 0.75, { ref: 260, floor: 0.4, send: 0.35 }],
    // Brazil: the beach, the forest, the summit
    [38.35, 'gull', rel(-20, 7, 32), 0.3, { ref: 34, v: 2 }],
    [39.25, 'carHorn', ground(3, 1020, -10), 0.34, { ref: 70, floor: 0.18, send: 0.2 }],
    [40.75, 'parrot', rel(16, 7, 28), 0.36, { ref: 32 }],
    [41.35, 'carHorn', ground(3, 1330, -30), 0.26, { ref: 65, v: 2 }],
    [42.05, 'monkey', rel(-17, -5, 32), 0.34, { ref: 34 }],
    [42.85, 'toucan', rel(22, -3, 36), 0.38, { ref: 38 }],
    [43.85, 'bellbird', rel(-30, -12, 55), 0.28, { ref: 50, send: 0.3 }],
    [45.4, 'toucan', rel(-26, -20, 60), 0.2, { ref: 50, v: 2, send: 0.35 }],
    // the canyon
    [52.85, 'hawk', rel(18, 26, 60), 0.36, { ref: 70, send: 0.4, echo: 0.42 }],
    [54.15, 'splash', rel(10, -14, 26), 0.35, { ref: 32, send: 0.3 }],
    [54.9, 'raven', rel(-18, 6, 34), 0.36, { ref: 36, send: 0.35, echo: 0.45 }],
    [55.85, 'wings', rel(7, 2, 14), 0.45, { ref: 20 }],
    [56.9, 'hawk', rel(-40, 30, 120), 0.3, { ref: 90, v: 2, send: 0.55, echo: 0.5 }],
    // India: town, gate, garden
    [59.15, 'koel', rel(-20, 4, 34), 0.3, { ref: 36 }],
    [59.65, 'tuktuk', ground(5, 1330, 20), 0.32, { ref: 70, floor: 0.2 }],
    [60.35, 'templeBells', ground(5, N.TEMPLE.x, N.TEMPLE.z, 9), 0.6, { ref: 120, floor: 0.4, send: 0.25 }],
    [60.95, 'bikebell', ground(5, 1465, -18), 0.3, { ref: 45, floor: 0.2 }],
    [61.55, 'parrot', rel(15, 9, 28), 0.3, { ref: 30, v: 1 }],
    [62.45, 'peacock', ground(5, 1760, 64), 0.52, { ref: 60, floor: 0.4, send: 0.2 }],
    [63.25, 'brassbell', at(5, N.TAJ.x - 55, 20, -60), 0.34, { ref: 80, floor: 0.3, send: 0.45 }],
    [64.1, 'dove', rel(-9, 2, 18), 0.34, { ref: 22 }],
    [65.2, 'koel', rel(24, 0, 40), 0.24, { ref: 42, v: 1 }],
    // Australia: the harbour, then the outback
    [70.75, 'gull', rel(-16, 6, 26), 0.36, { ref: 30 }],
    [71.55, 'ferryHorn', rel(-30, -8, 60), 0.6, { ref: 70, send: 0.35 }],
    [72.9, 'gull', rel(13, 4, 20), 0.34, { ref: 24, v: 3 }],
    [73.7, 'crossing', ground(6, 1492, -50, 3), 0.42, { ref: 90, floor: 0.2 }],
    [74.9, 'gull', rel(-22, 10, 34), 0.28, { ref: 36, v: 1 }],
    [76.35, 'cockatoo', rel(22, 5, 40), 0.3, { ref: 42 }],
    [78.05, 'kookaburra', rel(-16, 4, 36), 0.5, { ref: 40, send: 0.15 }],
    [79.05, 'windmill', ground(6, A.WINDMILL.x, A.WINDMILL.z, 12), 0.34, { ref: 90, floor: 0.2 }],
    [79.55, 'magpie', rel(18, 6, 30), 0.32, { ref: 32 }],
    // Kenya: the crossing, the herds, the elephants
    [81.05, 'fisheagle', rel(20, 14, 45), 0.46, { ref: 50, send: 0.2 }],
    [82.1, 'gnu', ground(7, K.CROSSING.x - 12, K.CROSSING.z - 6), 0.5, { ref: 55, floor: 0.2 }],
    [82.55, 'gnu', ground(7, K.CROSSING.x + 4, K.CROSSING.z + 4), 0.55, { ref: 55, floor: 0.25, v: 2 }],
    [82.9, 'splash', ground(7, K.CROSSING.x, K.CROSSING.z, 1), 0.55, { ref: 45, floor: 0.2 }],
    [83.15, 'gnu', ground(7, K.CROSSING.x + 20, K.CROSSING.z + 12), 0.45, { ref: 50, floor: 0.2, v: 1 }],
    [83.5, 'splash', ground(7, K.CROSSING.x + 8, K.CROSSING.z + 3, 1), 0.45, { ref: 45, v: 3 }],
    [83.95, 'hippo', ground(7, K.HIPPO_POOL.x, K.HIPPO_POOL.z, 1), 0.65, { ref: 80, floor: 0.4, send: 0.15 }],
    [84.65, 'dove', rel(12, 3, 22), 0.28, { ref: 24, v: 1 }],
    [85.25, 'hornbill', rel(-18, 4, 30), 0.26, { ref: 32 }],
    [86.25, 'trumpet', elephants, 0.72, { ref: 50, floor: 0.55, send: 0.2 }],
    [87.05, 'elephantRumble', elephants, 0.85, { ref: 45, floor: 0.6 }],
    [87.75, 'lion', ground(7, K.LIONS.x, K.LIONS.z), 0.55, { ref: 160, floor: 0.2, send: 0.35 }],
  ].map(([t, call, place, gain, o = {}]) => ({ t, call, place, gain, ...o }));
}

const WILD = [
  ['uguisu', 'warbler', 'crow', 'warbler'],
  ['sparrow', 'sparrow', 'dove', 'egret', 'hoopoe'],
  ['tern', 'gull', 'bleat', 'tern'],
  ['warbler', 'parrot', 'warbler', 'toucan', 'monkey'],
  ['raven', 'warbler', 'raven'],
  ['sparrow', 'parrot', 'dove', 'crow', 'koel'],
  ['magpie', 'gull', 'magpie', 'cockatoo'],
  ['dove', 'warbler', 'hornbill', 'cowbell', 'sparrow'],
];

export const wildCall = (w, R) => ({ call: R.pick(WILD[w]), wedge: w, place: rel(R.range(-45, 45), R.range(-5, 14), R.range(8, 75)), gain: R.range(0.1, 0.24), ref: 32, v: R.int(0, 5), rate: R.range(0.94, 1.06), send: 0.16 });

// the wildlife of each slice, calling now and then for as long as anyone might be listening
export function wildlife(duration, seed = 4711, pace = 1) {
  const out = [];
  for (let w = 0; w < 8; w++) {
    const R = rng(seed + w * 101);
    for (let t = R.range(0.2, 2.5); t < duration; t += R.range(1.3, 4.2) * pace) out.push({ t, ...wildCall(w, R) });
  }
  return out;
}

// things that sound now and then when someone wanders close (live page)
export function landmarks(scene) {
  const g = (w, x, z, dy = 3) => { const p = scene.ground(w, x, z, dy); return at(w, p[0], p[1], p[2]); };
  const elephants = (t) => { const [x, y, z] = scene.world.heroes.elephants(t); return at(7, x, y + 3, z); };
  return [
    ['bonsho', g(0, J.SHRINE.x, J.SHRINE.z, 6), 17, 0.7, 110], ['chime', at(0, J.PAGODA.x, 62, J.PAGODA.z), 11, 0.4, 60], ['stationChime', at(0, J.STATION.x, 24, 8), 23, 0.4, 55],
    ['donkey', g(1, E.VILLAGE.x + 20, E.VILLAGE.z - 20), 19, 0.5, 60], ['camel', g(1, 1126, -170), 9, 0.5, 45],
    ['churchBell', g(2, I.CHURCH.x, I.CHURCH.z, 14), 29, 0.5, 90], ['crack', at(2, 1640, 90, -430), 21, 0.5, 220],
    ['carHorn', g(3, 1180, -30), 8, 0.3, 55], ['templeBells', g(5, N.TEMPLE.x, N.TEMPLE.z, 9), 13, 0.55, 90], ['tuktuk', g(5, 1262, 40), 7, 0.3, 45],
    ['peacock', g(5, 1760, 64), 18, 0.45, 55], ['ferryHorn', at(6, A.QUAY.x + 40, 8, -60), 26, 0.55, 90], ['crossing', g(6, 1492, -50), 12, 0.35, 60],
    ['hippo', g(7, K.HIPPO_POOL.x, K.HIPPO_POOL.z, 1), 15, 0.55, 60], ['trumpet', elephants, 24, 0.6, 50], ['lion', g(7, K.LIONS.x, K.LIONS.z), 31, 0.45, 110],
  ].map(([call, place, every, gain, ref], i) => ({ call, place, every, gain, ref, send: 0.25, v: i % 3 }));
}

export function geyserCues(scene, duration) {
  const { times, at: g } = scene.geyserTimes(duration);
  return times.filter((t) => t >= 0).map((t, i) => ({ t, call: 'geyser', place: at(2, g[0], g[1] + 14, g[2]), gain: 1.25, ref: 75, far: 800, send: 0.2, v: i % 2 }));
}

// where an event sits and how loud it is for this listener; null if it cannot be heard
export function placeEvent(ev, L, h) {
  if (!ev.place) return { g: ev.gain, pan: 0, cut: 19000 };
  let px, py, pz;
  const place = typeof ev.place === 'function' ? ev.place(ev.t) : ev.place;
  if (place.rel) {
    const [r, u, f] = place.rel;
    px = L.pos[0] + L.right[0] * r + L.up[0] * u + L.fwd[0] * f;
    py = L.pos[1] + L.right[1] * r + L.up[1] * u + L.fwd[1] * f;
    pz = L.pos[2] + L.right[2] * r + L.up[2] * u + L.fwd[2] * f;
  } else {
    const tmp = [0, 0, 0];
    toWorld(place.w, place.p[0], place.p[1], place.p[2], L.off, tmp);
    [px, py, pz] = tmp;
  }
  const ref = ev.ref ?? 30;
  L.hear(px, py, pz, ref, h, ev.far ?? ref * 20);
  let g = Math.max(h.g, ev.floor ?? 0);
  // wildlife belongs to its slice and is lost from high up or down between the slices
  if (ev.wedge !== undefined) g *= smooth(0.12, 0.6, L.weights[ev.wedge]) * smooth(0.2, 0.75, L.alt) * (1 - L.below) * (1 - L.core);
  g *= ev.gain;
  if (g < 0.006) return null;
  return { g, pan: h.pan, cut: h.cut < 1200 && ev.floor ? 3500 : h.cut };
}

// ---- the cut faces ------------------------------------------------------------------
// states: one entry per frame, the slice under the camera or -1 over a gap or open air.
// Every change is a face passing; the sound starts on that exact frame.
export function crossings(states, heights, fps = 30) {
  const out = [];
  let last = -10;
  for (let f = 1; f < states.length; f++) {
    if (states[f] === states[f - 1]) continue;
    const t = f / fps;
    const high = clamp(1 - (heights[f] - 140) / 900, 0.22, 1);
    const near = t - last;
    // two faces in quick succession (either side of a gap): the second answers the first
    if (near < 0.13) continue;
    const gain = high * (near < 0.45 ? 0.55 : 1);
    out.push({ t, frame: f, gain, from: states[f - 1], to: states[f] });
    last = t;
  }
  return out;
}
