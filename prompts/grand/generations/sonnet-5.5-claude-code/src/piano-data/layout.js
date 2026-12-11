// The single source of truth for where everything is, in world units (1 unit = 1 mm).
// X: bass(-) to treble(+). Z: key fronts at 0, tail toward -Z. Y up, soundboard at y ~ 0.
// Overstrung: the 20 bass notes cross above the tenor on their own bridge.
import { NOTES, stringsPerNote, isWound, USES_CAPO, LAST_DAMPER_NOTE, noteName } from './scale.js';
import { pchip, clamp } from '../core/interp.js';
import { rng } from '../core/rng.js';

const DEG = Math.PI / 180;

export const STRIKE_Z = -560; // the line the hammers strike
export const BLOW = 45; // hammer blow distance, mm (Askenfelt & Jansson: 45-47)
export const LETOFF = 1.8; // mm (typical 1-3)
export const CHECK_GAP = 14; // hammer held by the backcheck, mm below the string
export const KEY_DIP = 10; // mm at the key front
export const DAMPER_LIFT = 5; // mm
export const UNA_CORDA_SHIFT = 3.8; // mm toward the treble (reported 1/8 to 3/16 inch)
export const UNISON_SPACING = { 1: 0, 2: 5.0, 3: 3.6 };
export const STRING_Y = { plainAgraffe: 31, plainBridge: 29.5, bassAgraffe: 46, bassBridge: 50 };
export const FLOOR_Y = -870;
export const AUDIENCE_Y = -1900;
export const KEY_TOP_Y = -160;

// ---- hammer strike x: 88 notes with gaps where plate struts pass ----------------------
export const SECTION_GAPS = [[20, 26], [40, 20], [52, 18], [70, 16]];
const GAP_SUM = SECTION_GAPS.reduce((s, g) => s + g[1], 0);
export const NOTE_PITCH = (1200 - GAP_SUM) / 87;
export function strikeX(n) {
  let x = -600 + (n - 1) * NOTE_PITCH;
  for (const [after, g] of SECTION_GAPS) if (n > after) x += g;
  return x;
}

// ---- string directions in plan (degrees, + = toward treble going back) -----------------
const bassAngle = pchip([[1, 11], [20, 13]]);
const plainAngle = pchip([[21, -8], [40, -5.6], [52, -3.6], [70, -1.6], [88, 0]]);
export const stringAngle = (n) => (n <= 20 ? bassAngle(n) : plainAngle(n)) * DEG;

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

// ---- strings ---------------------------------------------------------------------------
function buildStrings() {
  const strings = [];
  const notes = [];
  for (let n = 1; n <= 88; n++) {
    const sc = NOTES[n - 1];
    const count = stringsPerNote(n);
    const th = stringAngle(n);
    const dirPlan = [Math.sin(th), 0, -Math.cos(th)];
    const perp = [Math.cos(th), 0, Math.sin(th)]; // toward treble
    const wound = isWound(n);
    const L = sc.L * 1000;
    const ratio = sc.strikeRatio;
    const ya = wound ? STRING_Y.bassAgraffe : STRING_Y.plainAgraffe;
    const yb = wound ? STRING_Y.bassBridge : STRING_Y.plainBridge;
    const dy = yb - ya;
    const planL = Math.sqrt(L * L - dy * dy);
    const dir = norm([dirPlan[0] * planL, dy, dirPlan[2] * planL]);
    // centre line: the strike point sits at (strikeX, y, STRIKE_Z)
    const yStrike = ya + dy * ratio;
    const strikeC = [strikeX(n), yStrike, STRIKE_Z];
    const agraffeC = add(strikeC, dir, -ratio * L);
    const bridgeC = add(agraffeC, dir, L);
    const radius = (sc.dOuter * 1000) / 2;
    const coreRadius = (sc.d * 1000) / 2;
    const back = n <= 20 ? 120 : n <= 40 ? 100 : n <= 70 ? 60 : 36;
    const hitchY = wound ? 34 : 22;
    const parity = n % 2;
    const ids = [];
    for (let k = 0; k < count; k++) {
      const off = (k - (count - 1) / 2) * UNISON_SPACING[count];
      const agraffe = add(agraffeC, perp, off);
      const bridge = add(bridgeC, perp, off);
      const hitch = add(bridgeC, dirPlan, back);
      hitch[0] += perp[0] * off * 1.4;
      hitch[2] += perp[2] * off * 1.4;
      hitch[1] = hitchY;
      const front = 40 + 24 * k + parity * 12; // staggered tuning-pin rows
      const pin = add(agraffeC, dirPlan, -front);
      pin[0] += perp[0] * off * 1.6;
      pin[2] += perp[2] * off * 1.6;
      pin[1] = wound ? 44 : 33;
      const id = strings.length;
      ids.push(id);
      strings.push({
        id,
        note: n,
        k,
        count,
        wound,
        radius,
        coreRadius,
        L,
        agraffe,
        bridge,
        hitch,
        duplex: mix(bridge, hitch, 0.72),
        pin,
        dir,
        strikeS: ratio,
        strike: add(agraffe, dir, ratio * L),
        offset: off,
        section: sc.section,
      });
    }
    notes.push({
      note: n,
      name: sc.name,
      stringIds: ids,
      strikeX: strikeX(n),
      strike: strikeC,
      agraffe: agraffeC,
      bridge: bridgeC,
      dir,
      dirPlan,
      perp,
      angle: th,
      L,
      radius,
    });
  }
  return { strings, notes };
}

// ---- hammers ----------------------------------------------------------------------------
const FELT_COLOURS = ['#9b1c24', '#8f1d2c', '#a3242a', '#7e1521'];
function buildHammer(nt) {
  const n = nt.note;
  const u = (n - 1) / 87;
  const rise = 50 - 12 * u; // shank axis to crown
  const width = 11 - 1.4 * u;
  const length = 28 - 14 * u; // along the string
  const shank = 130;
  const yaw = -nt.angle;
  const pivot = [
    nt.strike[0] - nt.dirPlan[0] * shank,
    nt.strike[1] - nt.radius - rise,
    nt.strike[2] - nt.dirPlan[2] * shank,
  ];
  const R = Math.hypot(rise, shank);
  const base = Math.atan2(rise, shank);
  const restAngle = Math.asin((rise - BLOW) / R) - base;
  const colour = FELT_COLOURS[Math.floor(rng('feltcolour' + n)() * FELT_COLOURS.length)];
  return { note: n, pivot, yaw, shank, rise, width, length, restAngle, strikeAngle: 0, colour };
}

/** Pitch angle (rad) that puts the crown `gap` mm below (negative) or above its strike height. */
export function hammerAngleForGap(h, gap) {
  const R = Math.hypot(h.rise, h.shank);
  return Math.asin(clamp((h.rise + gap) / R, -1, 1)) - Math.atan2(h.rise, h.shank);
}

/**
 * World position of a point given in hammer space: origin at the flange pivot, -z along the
 * shank to the head, +y toward the string. Matches three.js rotation order 'YXZ'
 * (rotation.y = hammer.yaw, rotation.x = angle).
 */
export function hammerPoint(h, angle, shiftX = 0, local = null) {
  const lx = local ? local[0] : 0;
  const ly = local ? local[1] : h.rise;
  const lz = local ? local[2] : -h.shank;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const y = ly * c - lz * s;
  const z = ly * s + lz * c;
  const cy = Math.cos(h.yaw);
  const sy = Math.sin(h.yaw);
  return [h.pivot[0] + shiftX + lx * cy + z * sy, h.pivot[1] + y, h.pivot[2] - lx * sy + z * cy];
}

// ---- dampers ----------------------------------------------------------------------------
function buildDamper(nt) {
  const n = nt.note;
  if (n > LAST_DAMPER_NOTE) return null;
  const sc = NOTES[n - 1];
  const behind = n <= 20 ? 90 : n <= 52 ? 62 : 48; // behind the strike point, toward the tail
  const s = sc.strikeRatio + behind / nt.L;
  const length = n <= 20 ? 62 : n <= 52 ? 40 : 24;
  const width = (stringsPerNote(n) - 1) * UNISON_SPACING[stringsPerNote(n)] + 6.4;
  const height = 17;
  const felt = 8;
  const onString = add(nt.agraffe, nt.dir, s * nt.L);
  const restBottom = onString[1] + nt.radius; // underside of the felt
  const center = [onString[0], restBottom + felt + height / 2, onString[2]];
  const wx = stringsPerNote(n) === 3 ? 1.8 : 0;
  return {
    note: n,
    s,
    length,
    width,
    height,
    felt,
    restBottom,
    center,
    dir: nt.dir,
    yaw: -nt.angle,
    lift: DAMPER_LIFT,
    wireTop: [center[0] + nt.perp[0] * wx, center[1], center[2] + nt.perp[2] * wx],
    wireBottom: [center[0] + nt.perp[0] * wx, -70, center[2] + nt.perp[2] * wx],
  };
}

// ---- keyboard ---------------------------------------------------------------------------
function buildKeys() {
  const keys = [];
  const WHITE = 23.5;
  const x0 = -(52 * WHITE) / 2;
  const blackShift = { 1: -2.0, 3: 2.0, 6: -2.8, 8: 0, 10: 2.8 };
  let whites = 0;
  for (let n = 1; n <= 88; n++) {
    const midi = n + 20;
    const pc = midi % 12;
    const white = !(pc in blackShift);
    let x;
    if (white) {
      x = x0 + (whites + 0.5) * WHITE;
      whites++;
    } else {
      x = x0 + whites * WHITE + blackShift[pc];
    }
    keys.push({
      note: n,
      midi,
      name: noteName(n),
      white,
      x,
      width: white ? 22.4 : 12.6,
      zFront: white ? 0 : -54,
      zBack: -152,
      yTop: white ? KEY_TOP_Y : KEY_TOP_Y + 12,
      height: white ? 22 : 24,
      pivotZ: -245, // balance rail
      dip: KEY_DIP,
    });
  }
  return keys;
}

// ---- case, lid, soundboard ---------------------------------------------------------------
export const CASE_THICKNESS = 62;
export const CASE_TOP_Y = 82;
export const CASE_BOTTOM_Y = -232;
const caseOuter = [
  [-780, 0], [780, 0], [780, -420], [780, -760], [768, -960], [712, -1160], [610, -1350],
  [470, -1530], [330, -1690], [190, -1860], [80, -2030], [10, -2220], [-60, -2420],
  [-170, -2590], [-320, -2705], [-470, -2742], [-620, -2712], [-725, -2620], [-775, -2480],
  [-780, -2300],
];

/** Offset a closed [x,z] polygon toward its inside by d. */
function insetPolygon(poly, d) {
  const n = poly.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % n];
    area += ax * bz - bx * az;
  }
  const sign = area > 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < n; i++) {
    const [px, pz] = poly[(i + n - 1) % n];
    const [cx, cz] = poly[i];
    const [nx, nz] = poly[(i + 1) % n];
    let e1x = cx - px, e1z = cz - pz;
    let e2x = nx - cx, e2z = nz - cz;
    const l1 = Math.hypot(e1x, e1z), l2 = Math.hypot(e2x, e2z);
    e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
    // inward normals
    const n1x = -e1z * sign, n1z = e1x * sign;
    const n2x = -e2z * sign, n2z = e2x * sign;
    let bx = n1x + n2x, bz = n1z + n2z;
    const bl = Math.hypot(bx, bz);
    bx /= bl; bz /= bl;
    const cosHalf = bx * n1x + bz * n1z;
    const k = d / Math.max(cosHalf, 0.4);
    out.push([cx + bx * k, cz + bz * k]);
  }
  return out;
}

const bellyCurve = pchip([
  [-720, -690], [150, -690], [300, -668], [380, -646], [450, -606], [560, -580], [720, -578],
]);
export const bellyZ = (x) => bellyCurve(clamp(x, -720, 720));

const CROWN = 5;
export function soundboardY(x, z) {
  const a = (x + 80) / 760;
  const b = (z + 1500) / 1100;
  return CROWN * Math.max(0, 1 - a * a - b * b);
}

/** Interval(s) of a [x,z] line (point p, unit dir d) inside a polygon: returns [tMin, tMax]. */
function clipLine(poly, p, d) {
  const hits = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const den = d[0] * ez - d[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den;
    const u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
    if (u >= 0 && u < 1) hits.push(t);
  }
  hits.sort((a, b) => a - b);
  return hits.length >= 2 ? [hits[0], hits[hits.length - 1]] : null;
}

function buildSoundboard(inner) {
  // front edge follows the belly rail, the rest follows the inner rim
  const outline = [];
  for (let x = -718; x <= 718; x += 44) outline.push([x, bellyZ(x)]);
  outline.push([718, bellyZ(718)]);
  for (const [x, z] of inner) if (z < -720) outline.push([x, z]);
  // sort rim part: inner polygon already runs treble side -> tail -> bass side
  const ribs = [];
  const grain = [0.595, 0.804]; // diagonal, along the long bridge
  const ribDir = [0.804, -0.595];
  const c = [-120, -1500];
  for (let i = -8; i <= 8; i++) {
    const p = [c[0] + grain[0] * i * 128, c[1] + grain[1] * i * 128];
    const iv = clipLine(outline, p, ribDir);
    if (!iv) continue;
    const a = [p[0] + ribDir[0] * (iv[0] + 6), 0, p[1] + ribDir[1] * (iv[0] + 6)];
    const b = [p[0] + ribDir[0] * (iv[1] - 6), 0, p[1] + ribDir[1] * (iv[1] - 6)];
    a[1] = soundboardY(a[0], a[2]) - 9;
    b[1] = soundboardY(b[0], b[2]) - 9;
    ribs.push({ a, b, width: 26, depth: 20, crown: soundboardY(p[0], p[1]) });
  }
  return { outline, grain, thickness: 8, y: soundboardY, bellyZ, ribs };
}

// ---- bridges ------------------------------------------------------------------------------
function buildBridge(strings, notes, from, to, width, stringY, pinsRng) {
  const path = [];
  const rows = notes.slice(from - 1, to);
  const first = rows[0], second = rows[1];
  const last = rows[rows.length - 1], penult = rows[rows.length - 2];
  const topOf = (nt) => nt.bridge[1] - nt.radius;
  const ext = (a, b, k) => {
    const d = norm(sub(a.bridge, b.bridge));
    return [a.bridge[0] + d[0] * k, topOf(a), a.bridge[2] + d[2] * k];
  };
  path.push(ext(first, second, 28));
  for (const nt of rows) path.push([nt.bridge[0], topOf(nt), nt.bridge[2]]);
  path.push(ext(last, penult, 22));
  const pins = [];
  for (const nt of rows) {
    for (const id of nt.stringIds) {
      const s = strings[id];
      for (const [along, side] of [[-6, -1], [6, 1]]) {
        pins.push({
          pos: [
            s.bridge[0] + s.dir[0] * along + nt.perp[0] * side * (s.radius + 1.2),
            s.bridge[1] - s.radius - 1,
            s.bridge[2] + s.dir[2] * along + nt.perp[2] * side * (s.radius + 1.2),
          ],
          lean: side * (0.2 + 0.06 * pinsRng()), // angled bridge pins
          radius: 1.25,
          height: s.radius * 2 + 5,
          stringId: id,
        });
      }
    }
  }
  return { path, width, pins, stringY, notes: [from, to] };
}

// ---- plate --------------------------------------------------------------------------------
const PIN_FRONT_Z = -168;
function buildPlate(strings, notes, outline) {
  // pin field: from behind the fallboard to just short of the agraffe line
  const edgeZ = (nt) => Math.max(nt.agraffe[2] - 9, STRIKE_Z + 14);
  const pinField = [[-720, PIN_FRONT_Z], [712, PIN_FRONT_Z], [712, STRIKE_Z + 14]];
  for (let n = 88; n >= 1; n--) pinField.push([notes[n - 1].agraffe[0], edgeZ(notes[n - 1])]);
  pinField.push([-720, edgeZ(notes[0])]);

  const rimInner = insetPolygon(outline, CASE_THICKNESS + 2);
  const plateInner = insetPolygon(outline, CASE_THICKNESS + 72);

  // hitch rails under the hitch pins
  const rail = (from, to, y, width) => {
    const path = [];
    for (let n = from; n <= to; n++) {
      const nt = notes[n - 1];
      const mid = strings[nt.stringIds[Math.floor(nt.stringIds.length / 2)]];
      path.push([mid.hitch[0], y, mid.hitch[2]]);
    }
    return { path, width, topY: y, bottomY: y - 12 };
  };
  const hitchRails = [rail(1, 20, 31, 46), rail(21, 88, 19, 52)];

  // struts run beside the strings, in the gaps between sections
  const struts = [];
  for (const [after, gap] of SECTION_GAPS) {
    const a = notes[after - 1], b = notes[after];
    const x0 = (a.strikeX + b.strikeX) / 2;
    const th = (stringAngle(after === 20 ? 21 : after) + stringAngle(after + 1)) / 2;
    const d = [Math.sin(th), -Math.cos(th)];
    const longest = after === 20 ? b : a;
    const mid = strings[longest.stringIds[1] ?? longest.stringIds[0]];
    const endZ = mid.hitch[2] - 30;
    const startZ = Math.max(edgeZ(a), edgeZ(b)) + 30;
    const t0 = (startZ - STRIKE_Z) / d[1];
    const t1 = (endZ - STRIKE_Z) / d[1];
    // the bass/tenor strut passes under the bass strings, the others over the long bridge
    const topY = after === 20 ? 39 : 45;
    const bottomY = after === 20 ? 22 : 33;
    struts.push({
      points: [
        [x0 + d[0] * t0, topY, STRIKE_Z + d[1] * t0],
        [x0 + d[0] * t1, topY, STRIKE_Z + d[1] * t1],
      ],
      width: gap > 20 ? 17 : 14,
      topY,
      bottomY,
    });
  }

  const r = rng('plate');
  const holes = [];
  for (let i = 0; i < 17; i++) {
    // round openings in the front plate, between pin rows and the fallboard
    holes.push({ x: -620 + i * 76 + r.range(-8, 8), z: -186 + r.range(-6, 6), r: r.range(7, 12) });
  }
  const bolts = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    bolts.push({ pos: [-694, 20, -200 - t * 2200], radius: 7 + r.range(-1, 2) });
  }
  for (const s of struts) {
    for (let k = 1; k < 7; k++) {
      const p = mix(s.points[0], s.points[1], k / 7);
      bolts.push({ pos: [p[0], s.topY, p[2]], radius: 4.2 + r.range(-0.6, 1) });
    }
  }
  for (let i = 0; i < 22; i++) bolts.push({ pos: [-650 + i * 62, 15, -180 - (i % 3) * 5], radius: 6 });

  return {
    topY: 14,
    bottomY: 6,
    pinblock: { topY: 6, bottomY: -8 },
    pinField,
    sideRail: { outer: rimInner, inner: plateInner, topY: 20, bottomY: 4 },
    hitchRails,
    struts,
    holes,
    bolts,
  };
}

// ---- crossings (bass deck above tenor deck): for the interchange --------------------------
function buildCrossings(strings) {
  const out = [];
  const bass = strings.filter((s) => s.wound);
  const plain = strings.filter((s) => !s.wound && s.k === 1);
  for (const b of bass) {
    for (const p of plain) {
      const rx = b.bridge[0] - b.agraffe[0], rz = b.bridge[2] - b.agraffe[2];
      const sx = p.bridge[0] - p.agraffe[0], sz = p.bridge[2] - p.agraffe[2];
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const qx = p.agraffe[0] - b.agraffe[0], qz = p.agraffe[2] - b.agraffe[2];
      const u = (qx * sz - qz * sx) / den;
      const v = (qx * rz - qz * rx) / den;
      if (u > 0.01 && u < 0.99 && v > 0.01 && v < 0.99) {
        const upper = mix(b.agraffe, b.bridge, u);
        const lower = mix(p.agraffe, p.bridge, v);
        out.push({
          upper: b.id, lower: p.id, sUpper: u, sLower: v,
          x: upper[0], z: upper[2], yUpper: upper[1], yLower: lower[1],
        });
      }
    }
  }
  return out;
}

export function buildLayout() {
  const { strings, notes } = buildStrings();
  for (const nt of notes) {
    nt.hammer = buildHammer(nt);
    nt.damper = buildDamper(nt);
    nt.keyIndex = nt.note - 1;
  }
  const pinsRng = rng('bridgepins');
  const bridges = {
    long: buildBridge(strings, notes, 21, 88, 19, STRING_Y.plainBridge, pinsRng),
    bass: buildBridge(strings, notes, 1, 20, 27, STRING_Y.bassBridge, pinsRng),
  };
  const outline = caseOuter;
  const inner = insetPolygon(outline, CASE_THICKNESS);
  const soundboard = buildSoundboard(inner);
  const plate = buildPlate(strings, notes, outline);

  const capoPath = [];
  for (let n = 53; n <= 88; n++) {
    const a = notes[n - 1].agraffe;
    capoPath.push([a[0], a[1] + notes[n - 1].radius + 5.5, a[2]]);
  }
  capoPath.unshift([capoPath[0][0] - 12, capoPath[0][1], capoPath[0][2]]);
  capoPath.push([capoPath[capoPath.length - 1][0] + 18, capoPath[0][1], capoPath[capoPath.length - 1][2]]);

  const agraffes = [];
  for (let n = 1; n <= 52; n++) {
    const nt = notes[n - 1];
    agraffes.push({
      note: n,
      base: [nt.agraffe[0], plate.topY, nt.agraffe[2]],
      center: [...nt.agraffe],
      radius: nt.stringIds.length === 3 ? 6.2 : nt.stringIds.length === 2 ? 6 : 5.2,
      yaw: -nt.angle,
      eyes: nt.stringIds.map((id) => strings[id].agraffe),
    });
  }

  const tuningPins = strings.map((s) => ({
    stringId: s.id,
    base: [s.pin[0], plate.topY, s.pin[2]],
    top: [s.pin[0], s.wound ? 56 : 45, s.pin[2]],
    radius: 3.5,
    coilY: s.pin[1],
  }));

  const hingeX = -780;
  const hingeY = CASE_TOP_Y + 2;
  const lidAngle = 38 * DEG;
  const lidOutline = [[-780, -362], [780, -362]].concat(caseOuter.filter((p) => p[1] < -362));
  const propX = 700, propZ = -1000;
  const lid = {
    hingeX,
    hingeY,
    angle: lidAngle,
    outline: lidOutline, // flat (closed) plan view; rotate about the hinge axis (parallel to Z)
    thickness: 20,
    flap: { z0: -362, z1: -560, folded: true, note: 'front flap folded back on top of the lid' },
    prop: {
      base: [propX, CASE_TOP_Y, propZ],
      top: [propX, hingeY + (propX - hingeX) * Math.tan(lidAngle) - 6, propZ],
      radius: 11,
    },
    /** World point on the open lid's underside for a closed-lid plan point (x, z). */
    point(x, z, depth = 0) {
      const r = x - hingeX;
      const c = Math.cos(lidAngle), s = Math.sin(lidAngle);
      return [hingeX + r * c - depth * s, hingeY + r * s + depth * c, z];
    },
  };
  lid.prop.top = lid.point(propX, propZ);

  const pedals = ['soft', 'sostenuto', 'sustain'].map((name, i) => ({
    name,
    x: (i - 1) * 92,
    pivot: [(i - 1) * 62, FLOOR_Y + 62, -215],
    pad: [(i - 1) * 92, FLOOR_Y + 55, -55],
    width: 30,
    length: 165,
    travel: 12, // mm down at the pad
  }));

  return {
    strikeZ: STRIKE_Z,
    strings,
    notes,
    keys: buildKeys(),
    bridges,
    capo: { path: capoPath, radius: 5.5 },
    agraffes,
    tuningPins,
    plate,
    case: {
      outline,
      inner,
      thickness: CASE_THICKNESS,
      topY: CASE_TOP_Y,
      bottomY: CASE_BOTTOM_Y,
      fallboard: { z: -160, x0: -716, x1: 716, y0: -152, y1: 52 },
      cheeks: [{ x0: -780, x1: -614 }, { x0: 614, x1: 780 }],
      keybed: { topY: -192, bottomY: CASE_BOTTOM_Y, z0: 4, z1: -480 },
      musicDesk: { z: -250, y0: 62, y1: 300, x0: -330, x1: 330, tilt: -0.28 },
    },
    soundboard,
    lid,
    pedals,
    lyre: {
      posts: [
        { top: [-62, CASE_BOTTOM_Y, -255], bottom: [-78, FLOOR_Y + 95, -232] },
        { top: [62, CASE_BOTTOM_Y, -255], bottom: [78, FLOOR_Y + 95, -232] },
      ],
      box: { center: [0, FLOOR_Y + 66, -228], size: [220, 74, 56] },
    },
    bench: { center: [0, FLOOR_Y + 470, 285], size: [760, 70, 350], topY: FLOOR_Y + 505 },
    floor: { stageY: FLOOR_Y, audienceY: AUDIENCE_Y, stageEdgeX: 2300 },
    legs: [
      { top: [-705, CASE_BOTTOM_Y, -105], bottom: [-705, FLOOR_Y, -105], radius: 46 },
      { top: [705, CASE_BOTTOM_Y, -105], bottom: [705, FLOOR_Y, -105], radius: 46 },
      { top: [-470, CASE_BOTTOM_Y, -2550], bottom: [-470, FLOOR_Y, -2550], radius: 46 },
    ],
    crossings: buildCrossings(strings),
  };
}

export const layout = buildLayout();

/** Rest position on a string at parameter s (0 agraffe/capo, 1 bridge). */
export function restPoint(stringId, s) {
  const st = layout.strings[stringId];
  return mix(st.agraffe, st.bridge, s);
}
