// Where the city may stand: the soundboard behind the belly rail, inside the plate's side rail,
// clear of bridges, hitch rails, struts and damper wires, and always under (never touching) the
// strings. Streets run with the spruce grain.

export const GRAIN = [0.595, 0.804]; // street direction (x, z)
export const ACROSS = [0.804, -0.595];
export const STREET_GAP = 19; // between street centre lines
export const STREET_W = 4.4;

export const toUV = (x, z) => [x * GRAIN[0] + z * GRAIN[1], x * ACROSS[0] + z * ACROSS[1]];
export const fromUV = (u, v) => [u * GRAIN[0] + v * ACROSS[0], u * GRAIN[1] + v * ACROSS[1]];

/** Plazas: where the camera stops or looks, and where the melody will be heard. */
export const PLAZAS = [
  { name: 'hero', x: 112, z: -736, r: 25 },
  { name: 'melody', x: 38, z: -790, r: 17 },
  { name: 'rise', x: -70, z: -872, r: 24 },
  { name: 'treble', x: 262, z: -905, r: 34, square: true },
  { name: 'lower', x: 200, z: -718, r: 13 },
  { name: 'arch', x: -262, z: -905, r: 22 },
  { name: 'cross', x: -318, z: -1235, r: 30 },
  { name: 'tail', x: -418, z: -2235, r: 40, square: true },
  { name: 'bass', x: -486, z: -1520, r: 30 },
  { name: 'east', x: 150, z: -1170, r: 33 },
  { name: 'top', x: 520, z: -686, r: 15 },
  { name: 'mid', x: -150, z: -1680, r: 28 },
];

export function pointInPolygon(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * pointInPolygon with the edges sorted into rows of z, so a query looks at a handful of edges
 * and not all of them. Same answer; the town asks millions of times.
 */
export function polygonIndex(poly, row = 4) {
  const rows = new Map();
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi === zj) continue;
    for (let k = Math.floor(Math.min(zi, zj) / row); k <= Math.floor(Math.max(zi, zj) / row); k++) {
      if (!rows.has(k)) rows.set(k, []);
      rows.get(k).push(xi, zi, xj, zj);
    }
  }
  return (x, z) => {
    const l = rows.get(Math.floor(z / row));
    if (l === undefined) return false;
    let inside = false;
    for (let k = 0; k < l.length; k += 4) {
      const zi = l[k + 1];
      const zj = l[k + 3];
      if (zi > z !== zj > z && x < ((l[k + 2] - l[k]) * (z - zi)) / (zj - zi) + l[k]) inside = !inside;
    }
    return inside;
  };
}

/** Squared distance in plan from (x, z) to the segment a-b. */
function segDist2(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x - ax - dx * t;
  const ez = z - az - dz * t;
  return ex * ex + ez * ez;
}

/** Distance in plan from (x, z) to segment a-b, and the parameter of the nearest point. */
export function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return [Math.hypot(x - ax - dx * t, z - az - dz * t), t];
}

export function pathDist(path, x, z) {
  let best = Infinity;
  let y = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i];
    const b = path[i + 1];
    const [d, t] = segDist(x, z, a[0], a[2], b[0], b[2]);
    if (d < best) {
      best = d;
      y = a[1] + (b[1] - a[1]) * t;
    }
  }
  return [best, y];
}

export function createPlan(layout, instrument) {
  const board = layout.soundboard;
  const boardY = board.y;
  // the golden web toward the rim is a second ground, with round wells down to the board
  const web = instrument?.plate?.webPolygon ?? null;
  const wells = instrument?.plate?.webHoles ?? [];
  const DECK_Y = 15.5;
  const inner = layout.plate.sideRail.inner;
  const bridges = [layout.bridges.long, layout.bridges.bass];
  const rails = instrument?.plate?.hitchRails ?? layout.plate.hitchRails;

  // string runs in plan: speaking length plus the segment back to the hitch pin
  const runs = [];
  for (const s of layout.strings) {
    const amp = s.wound ? 5.0 : 2.2; // vibration and clearance
    runs.push({ a: s.agraffe, b: s.bridge, r: s.radius + amp, id: s.id });
    runs.push({ a: s.bridge, b: s.hitch, r: s.radius + 1.0, id: s.id });
  }
  // and the climb from each agraffe to its tuning pin
  for (const p of layout.tuningPins) {
    const s = layout.strings[p.stringId];
    runs.push({ a: s.agraffe, b: [p.top[0], p.coilY, p.top[2]], r: s.radius + 1.0, id: s.id });
  }
  // coarse grid over the runs so queries stay cheap
  const CELL = 40;
  const grid = new Map();
  const cellKey = (i, j) => i * 4096 + j;
  for (const run of runs) {
    const len = Math.hypot(run.b[0] - run.a[0], run.b[2] - run.a[2]);
    const steps = Math.max(1, Math.ceil(len / (CELL * 0.5)));
    const seen = new Set();
    for (let k = 0; k <= steps; k++) {
      const x = run.a[0] + ((run.b[0] - run.a[0]) * k) / steps;
      const z = run.a[2] + ((run.b[2] - run.a[2]) * k) / steps;
      const i = Math.floor(x / CELL);
      const j = Math.floor(z / CELL);
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          const key = cellKey(i + di + 2048, j + dj + 2048);
          if (seen.has(key)) continue;
          seen.add(key);
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(run);
        }
      }
    }
  }
  const nearRuns = (x, z) => grid.get(cellKey(Math.floor(x / CELL) + 2048, Math.floor(z / CELL) + 2048)) ?? [];

  // everything that stands on the board, as segments with the distance each keeps clear, sorted
  // into square tiles: a query looks only at what could reach it
  const works = [];
  for (const b of bridges) for (let i = 0; i + 1 < b.path.length; i++) works.push([b.path[i][0], b.path[i][2], b.path[i + 1][0], b.path[i + 1][2], b.width / 2 + 1.2]);
  for (const h of rails) for (let i = 0; i + 1 < h.path.length; i++) works.push([h.path[i][0], h.path[i][2], h.path[i + 1][0], h.path[i + 1][2], h.width / 2 + 0.5]);
  for (const st of layout.plate.struts) for (const end of st.points) works.push([end[0], end[2], end[0], end[2], 33]);
  for (const n of layout.notes) {
    if (!n.damper) continue;
    const d = n.damper.wireBottom;
    works.push([d[0], d[2], d[0], d[2], 2]);
  }
  const TILE = 16;
  const REACH = 12; // the largest margin the tiles serve
  const tiles = new Map();
  for (const w of works) {
    const pad = w[4] + REACH;
    for (let i = Math.floor((Math.min(w[0], w[2]) - pad) / TILE); i <= Math.floor((Math.max(w[0], w[2]) + pad) / TILE); i++) {
      for (let j = Math.floor((Math.min(w[1], w[3]) - pad) / TILE); j <= Math.floor((Math.max(w[1], w[3]) + pad) / TILE); j++) {
        const key = cellKey(i + 2048, j + 2048);
        if (!tiles.has(key)) tiles.set(key, []);
        tiles.get(key).push(w);
      }
    }
  }

  const inOutline = polygonIndex(board.outline);
  const inInner = polygonIndex(inner);
  const inWeb = web ? polygonIndex(web) : null;
  const inside = (x, z) => inOutline(x, z) && inInner(x, z) && !(z > board.bellyZ(x) - 2);

  /** Inside the city region with a margin of r. */
  function inRegion(x, z, r = 0) {
    if (r > 0) return inside(x - r, z) && inside(x + r, z) && inside(x, z - r) && inside(x, z + r);
    return inside(x, z);
  }

  /** Free of everything that stands on the board: bridges, rails, struts, damper wires. */
  function clearOfWorks(x, z, r) {
    const list = r > REACH ? works : tiles.get(cellKey(Math.floor(x / TILE) + 2048, Math.floor(z / TILE) + 2048));
    if (list === undefined) return true;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const keep = w[4] + r;
      if (segDist2(x, z, w[0], w[1], w[2], w[3]) < keep * keep) return false;
    }
    return true;
  }

  const within = (x, z, h, r) => {
    const dx = x - h.x;
    const dz = z - h.z;
    return r > 0 && dx * dx + dz * dz < r * r;
  };
  const wellAt = (x, z) => {
    for (let i = 0; i < wells.length; i++) if (within(x, z, wells[i], wells[i].rx)) return wells[i];
    return null;
  };
  /** 'board' (the soundboard plain), 'deck' (on the web) or 'well' (a courtyard through it). */
  function levelAt(x, z) {
    if (inWeb === null || !inWeb(x, z)) return 'board';
    return wellAt(x, z) === null ? 'deck' : 'well';
  }
  const groundY = (x, z) => (levelAt(x, z) === 'deck' ? DECK_Y : boardY(x, z));

  const AROUND = [1, 0, -1, 0, 0, 1, 0, -1, 0.7, 0.7, -0.7, -0.7, 0.7, -0.7, -0.7, 0.7];
  /** Whether a circle of radius r stands on one level only, clear of the web's edges. */
  function onOneLevel(x, z, r) {
    const level = levelAt(x, z);
    if (level === 'well') {
      const h = wellAt(x, z);
      return Math.hypot(x - h.x, z - h.z) + r < h.rx - 2;
    }
    for (let i = 0; i < AROUND.length; i += 2) if (levelAt(x + AROUND[i] * r, z + AROUND[i + 1] * r) !== level) return false;
    // the wells have a raised bead round them
    if (level === 'deck') for (let i = 0; i < wells.length; i++) if (within(x, z, wells[i], wells[i].rx + r + 5.5)) return false;
    return true;
  }

  /** The tallest thing that may stand here (height above the ground there). */
  function headroom(x, z, r = 0) {
    let top = 1e4;
    const list = nearRuns(x, z);
    for (let i = 0; i < list.length; i++) {
      const run = list[i];
      const a = run.a;
      const b = run.b;
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[2]) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - a[0] - dx * t;
      const ez = z - a[2] - dz * t;
      const keep = r + run.r + 0.5;
      if (ex * ex + ez * ez < keep * keep) {
        const y = a[1] + (b[1] - a[1]) * t - run.r;
        if (y < top) top = y;
      }
    }
    for (const s of layout.plate.struts) {
      const [a, b] = s.points;
      if (segDist(x, z, a[0], a[2], b[0], b[2])[0] < s.width / 2 + r + 1) top = Math.min(top, s.bottomY - 0.5);
    }
    return Math.min(46, top - groundY(x, z));
  }

  const plazaAt = (x, z, r = 0) => {
    for (let i = 0; i < PLAZAS.length; i++) {
      const p = PLAZAS[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const keep = p.r + r;
      if (keep > 0 && dx * dx + dz * dz < keep * keep) return p;
    }
    return null;
  };

  /** Distance in plan to the nearest string (any run). */
  function stringClear(x, z) {
    let best = 1e4;
    for (const run of nearRuns(x, z)) {
      const d = segDist(x, z, run.a[0], run.a[2], run.b[0], run.b[2])[0];
      if (d < best) best = d;
    }
    return best;
  }

  return { boardY, groundY, levelAt, onOneLevel, wells, web, inRegion, clearOfWorks, headroom, plazaAt, stringClear, bridges, inner };
}
