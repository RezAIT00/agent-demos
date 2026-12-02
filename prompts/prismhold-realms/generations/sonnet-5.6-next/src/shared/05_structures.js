// ---------------------------------------------------------------------------------------------
// STRUCTURES. Each is planned once from the seed as a list of block operations, then stamped into
// whichever chunk columns it crosses, so any chunk can be generated in any order.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';
  const { ID, V, BI } = PH;
  const SEA = PH.C.SEA;
  const FACE_OF = (dx, dz) => dx > 0 ? 0 : dx < 0 ? 1 : dz > 0 ? 4 : 5;

  class Plan {
    constructor(type, x, y, z) { this.type = type; this.x = x; this.y = y; this.z = z; this.ops = []; this.tiles = []; this.ents = []; this.keep = []; this.min = [x, z]; this.max = [x, z]; this.buckets = null; this.info = {}; }
    grow(x0, z0, x1, z1) { this.min[0] = Math.min(this.min[0], x0); this.min[1] = Math.min(this.min[1], z0); this.max[0] = Math.max(this.max[0], x1); this.max[1] = Math.max(this.max[1], z1); }
    // mode 0 overwrite · 1 only into air and plants · 2 only replace solid ground
    fill(x0, y0, z0, x1, y1, z1, v, mode = 0) {
      const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1);
      this.ops.push([a, Math.min(y0, y1), c, b, Math.max(y0, y1), d, v, mode]); this.grow(a, c, b, d);
    }
    set(x, y, z, v, mode = 0) { this.ops.push([x, y, z, x, y, z, v, mode]); this.grow(x, z, x, z); }
    tile(x, y, z, type, data) { this.tiles.push({ x, y, z, type, data }); }
    ent(x, y, z, type, data) { this.ents.push({ x, y, z, type, data }); }
    chest(x, y, z, loot, facing) { this.set(x, y, z, V('chest', facing === undefined ? 4 : facing)); this.tile(x, y, z, 'chest', { loot }); }
    spawner(x, y, z, mob) { this.set(x, y, z, ID.monster_nest); this.tile(x, y, z, 'spawner', { mob }); }
    tablet(x, y, z, text, title) { this.set(x, y, z, ID.lore_tablet); this.tile(x, y, z, 'tablet', { text, title }); }
    // keep trees and boulders out of this rectangle
    reserve(x0, z0, x1, z1) { this.keep.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); }
    disc(cx, y, cz, r, v, mode) { for (let dz = -r; dz <= r; dz++) { const w = Math.floor(Math.sqrt(r * r - dz * dz + r * 0.6)); this.fill(cx - w, y, cz + dz, cx + w, y, cz + dz, v, mode); } }
    ring(cx, y, cz, r, v, mode) { const n = Math.ceil(r * 7); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; this.set(Math.round(cx + Math.cos(a) * r), y, Math.round(cz + Math.sin(a) * r), v, mode); } }
    finish() {
      const B = this.buckets = new Map();
      const add = (cx, cz, list, item) => { const k = cx + ',' + cz; let e = B.get(k); if (!e) B.set(k, e = { ops: [], tiles: [], ents: [] }); e[list].push(item); };
      for (const op of this.ops) for (let cz = op[2] >> 4; cz <= op[5] >> 4; cz++) for (let cx = op[0] >> 4; cx <= op[3] >> 4; cx++) add(cx, cz, 'ops', op);
      for (const t of this.tiles) add(Math.floor(t.x) >> 4, Math.floor(t.z) >> 4, 'tiles', t);
      for (const e of this.ents) add(Math.floor(e.x) >> 4, Math.floor(e.z) >> 4, 'ents', e);
      return this;
    }
    apply(P) {
      const e = this.buckets.get(P.cx + ',' + P.cz); if (!e) return;
      const x0 = P.x0, z0 = P.z0, blocks = P.b;
      for (const op of e.ops) {
        const [ax, ay, az, bx, by, bz, v, mode] = op;
        const lx = Math.max(ax - x0, 0), hx = Math.min(bx - x0, 15), lz = Math.max(az - z0, 0), hz = Math.min(bz - z0, 15);
        for (let y = Math.max(ay, -63); y <= Math.min(by, 254); y++) for (let z = lz; z <= hz; z++) for (let x = lx; x <= hx; x++) {
          const i = x | (z << 4) | ((y + 64) << 8);
          if (mode) { const o = blocks[i] & 1023, B = PH.BLOCKS[o]; if (mode === 1) { if (o && !(B.repl && o !== ID.water && o !== ID.lava) && PH.T_R[o] !== PH.R.CROSS && PH.T_R[o] !== PH.R.CUTOUT) continue; } else if (!o || !PH.T_SOLID[o]) continue; }
          blocks[i] = v;
        }
      }
      for (const t of e.tiles) { const k = P.tiles.findIndex(q => q.x === t.x && q.y === t.y && q.z === t.z); if (k >= 0) P.tiles.splice(k, 1); P.tiles.push({ x: t.x, y: t.y, z: t.z, type: t.type, data: Object.assign({}, t.data) }); }
      for (const t of e.ents) P.ents.push({ x: t.x, y: t.y, z: t.z, type: t.type, data: JSON.parse(JSON.stringify(t.data || {})) });
    }
  }

  // a rotated local frame for buildings: u across the front, v from the front wall inward
  function Frame(plan, ox, oy, oz, front) {
    const F = PH.DIRS[front], vx = -F[0], vz = -F[2], ux = -vz, uz = vx;
    const at = (u, v) => [ox + ux * u + vx * v, oz + uz * u + vz * v];
    const frame = {
      plan, front, back: front ^ 1, right: FACE_OF(ux, uz), left: FACE_OF(-ux, -uz), oy, at,
      set(u, y, v, val, mode) { const [x, z] = at(u, v); plan.set(x, oy + y, z, val, mode); },
      fill(u0, y0, v0, u1, y1, v1, val, mode) { const [ax, az] = at(u0, v0), [bx, bz] = at(u1, v1); plan.fill(ax, oy + y0, az, bx, oy + y1, bz, val, mode); },
      chest(u, y, v, loot, face) { const [x, z] = at(u, v); plan.chest(x, oy + y, z, loot, face === undefined ? front : face); },
      pos(u, y, v) { const [x, z] = at(u, v); return [x, oy + y, z]; },
      // stairs whose high side points toward the given local direction
      stairs(u, y, v, name, highDir, upside) { frame.set(u, y, v, V(name + '_stairs', (highDir ^ 1) | (upside ? 8 : 0))); },
      door(u, y, v, wood) { const st = front ^ 1; const val = ID[wood + '_door'] | ((st ^ 1) << 10); frame.set(u, y, v, val); frame.set(u, y + 1, v, ID[wood + '_door'] | (((st ^ 1) | 16) << 10)); },
      bed(u, y, v, headDir) { const D = PH.DIRS[headDir]; const [x, z] = at(u, v); plan.set(x, oy + y, z, V('bed', headDir)); plan.set(x + D[0], oy + y, z + D[2], V('bed', headDir | 8)); return [x, oy + y, z]; },
      torch(u, y, v, wall) { frame.set(u, y, v, V('torch', wall === undefined ? 2 : wall)); },
    };
    return frame;
  }

  const STYLES = {
    plains: { found: 'cobblestone', floor: 'oak_planks', wall: 'whitewash', frame: 'oak_log', roof: 'roof_tile', roofBlock: 'roof_tiles', wood: 'oak', fence: 'oak_fence', road: 'path', trim: 'oak_planks' },
    desert: { found: 'sandstone', floor: 'cut_sandstone', wall: 'adobe', frame: 'sandstone', roof: 'sandstone', roofBlock: 'adobe', wood: 'acacia', fence: 'acacia_fence', road: 'sandstone', trim: 'cut_sandstone', flat: true },
    taiga: { found: 'cobblestone', floor: 'spruce_planks', wall: 'spruce_log', frame: 'redwood_log', roof: 'spruce', roofBlock: 'spruce_planks', wood: 'spruce', fence: 'spruce_fence', road: 'path', trim: 'spruce_planks', logWalls: true },
    snowy: { found: 'cobblestone', floor: 'spruce_planks', wall: 'stone_bricks', frame: 'cobblestone', roof: 'slate_tile', roofBlock: 'slate_tiles', wood: 'spruce', fence: 'spruce_fence', road: 'gravel', trim: 'chiseled_stone' },
    savanna: { found: 'terracotta', floor: 'acacia_planks', wall: 'orange_terracotta', frame: 'acacia_log', roof: 'thatch', roofBlock: 'thatch', wood: 'acacia', fence: 'acacia_fence', road: 'path', trim: 'acacia_planks', round: true },
    mangrove: { found: 'mangrove_log', floor: 'mangrove_planks', wall: 'mangrove_planks', frame: 'mangrove_log', roof: 'thatch', roofBlock: 'thatch', wood: 'mangrove', fence: 'mangrove_fence', road: 'mangrove_planks', trim: 'mangrove_planks', stilts: true },
  };
  PH.VILLAGE_STYLES = Object.keys(STYLES);
  const styleFor = (b) => ({ [BI.plains]: 'plains', [BI.flower_meadow]: 'plains', [BI.oak_forest]: 'plains', [BI.birch_forest]: 'plains', [BI.cherry_hills]: 'plains', [BI.desert]: 'desert', [BI.badlands]: 'desert', [BI.redwood_taiga]: 'taiga', [BI.snowy_tundra]: 'snowy', [BI.savanna]: 'savanna', [BI.mangrove_swamp]: 'mangrove' }[b]) || null;
  const PROFESSIONS = PH.PROFESSIONS = ['farmer', 'smith', 'mason', 'fisher', 'weaver', 'carpenter', 'shepherd', 'cartographer', 'scribe', 'herbalist'];
  const STATION = { farmer: 'composter', smith: 'smith_anvil', mason: 'mason_bench', fisher: 'barrel', weaver: 'loom', carpenter: 'sawhorse', shepherd: 'shearing_post', cartographer: 'map_table', scribe: 'lectern', herbalist: 'herb_rack' };
  const NAME_A = ['Amber', 'Bracken', 'Cinder', 'Dawn', 'Elder', 'Fallow', 'Gorse', 'Hollin', 'Ivy', 'Juniper', 'Kestrel', 'Lark', 'Moss', 'Nettle', 'Oriel', 'Quill', 'Russet', 'Sorrel', 'Thistle', 'Willow', 'Yarrow', 'Wren'];
  const NAME_B = ['ford', 'hearth', 'stead', 'wick', 'combe', 'mere', 'cross', 'holt', 'field', 'rest', 'reach', 'gate', 'vale', 'brook', 'croft'];

  // ---- the village planner -----------------------------------------------------------------------
  function planVillage(gen, ox, oz, styleName, r) {
    const S = STYLES[styleName];
    const H = (x, z) => gen.column2D(x, z).ih;
    const stilts = !!S.stilts;
    const base = stilts ? SEA + 3 : Math.max(SEA + 1, H(ox, oz));
    const plan = new Plan('village', ox, base, oz);
    const name = NAME_A[r.int(NAME_A.length)] + NAME_B[r.int(NAME_B.length)];
    const vid = 'v' + ox + '_' + oz;
    const info = plan.info = { id: vid, name, style: styleName, x: ox, y: base, z: oz, beds: [], stations: {}, farms: [], pens: [], roads: [], nodes: [], gather: [ox, base + 1, oz], tower: null, well: null, notice: null, radius: 52 };
    const used = [];
    const free = (x0, z0, x1, z1, pad = 2) => !used.some(u => x0 - pad <= u[2] && x1 + pad >= u[0] && z0 - pad <= u[3] && z1 + pad >= u[1]);
    const claim = (x0, z0, x1, z1) => { used.push([x0, z0, x1, z1]); plan.reserve(x0 - 2, z0 - 2, x1 + 2, z1 + 2); };
    const levelPad = (x0, z0, x1, z1, y, top) => {
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const g = H(x, z);
        plan.fill(x, y + 1, z, x, y + 11, z, 0);
        if (stilts) continue;
        if (g < y) plan.fill(x, Math.min(g, y - 1) - 1, z, x, y - 1, z, V(S.found));
        plan.set(x, y, z, V(top));
      }
    };
    // plaza with the hearth fire, the notice board and a bell
    levelPad(ox - 5, oz - 5, ox + 5, oz + 5, base, stilts ? S.floor : S.road === 'path' ? 'path' : S.road);
    claim(ox - 5, oz - 5, ox + 5, oz + 5);
    if (stilts) { plan.fill(ox - 5, base, oz - 5, ox + 5, base, oz + 5, V(S.floor)); for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, -5], [0, 5], [-5, 0], [5, 0]]) plan.fill(ox + dx, H(ox + dx, oz + dz) - 1, oz + dz, ox + dx, base - 1, oz + dz, V(S.frame)); }
    plan.fill(ox - 1, base, oz - 1, ox + 1, base, oz + 1, V('cobblestone'));
    plan.set(ox, base + 1, oz, V('hearth'));
    for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) plan.set(ox + dx, base, oz + dz, V('chiseled_stone'));
    plan.set(ox + 4, base + 1, oz - 4, V('notice_board', 4)); info.notice = [ox + 4, base + 1, oz - 4];
    plan.fill(ox - 4, base + 1, oz - 4, ox - 4, base + 3, oz - 4, V(S.fence)); plan.set(ox - 4, base + 4, oz - 4, V(S.floor)); plan.set(ox - 3, base + 4, oz - 4, V(S.floor)); plan.set(ox - 3, base + 3, oz - 4, V('bell'));
    // benches around the fire
    for (const [dx, dz, f] of [[-3, -2, 0], [-3, 2, 0], [3, -2, 1], [3, 2, 1]]) plan.set(ox + dx, base + 1, oz + dz, V((S.wood === 'oak' ? 'oak' : S.wood === 'spruce' ? 'spruce' : S.wood === 'acacia' ? 'acacia' : 'mangrove') + '_stairs', f));
    for (const [dx, dz] of [[-5, 5], [5, 5], [-5, -5], [5, -5]]) { plan.fill(ox + dx, base + 1, oz + dz, ox + dx, base + 2, oz + dz, V(S.fence)); plan.set(ox + dx, base + 3, oz + dz, V('lantern')); }

    // ---- roads: a graph of segments that follow the terrain --------------------------------------
    const roadCells = new Map();
    const paveAt = (x, z, y) => { const k = x + ',' + z; if (roadCells.has(k)) return; roadCells.set(k, y); };
    const segments = [];
    const grow = (sx, sz, sy, dir, len, depth) => {
      let x = sx, z = sz, y = sy;
      const D = PH.DIRS[dir], side = [[D[2], D[0]], [-D[2], -D[0]]];
      const pts = [[x, y, z]];
      let drift = 0;
      for (let i = 1; i <= len; i++) {
        if (i % 9 === 0) drift = r.int(3) - 1;
        x += D[0]; z += D[2];
        if (i % 4 === 0 && drift) { x += side[0][0] * drift; z += side[0][1] * drift; }
        const g = stilts ? base : H(x, z);
        if (!stilts && (g < SEA - 3 || Math.abs(g - y) > 4)) break;
        if (!stilts) y += Math.max(-1, Math.min(1, Math.max(g, SEA) - y)); else y = base;
        pts.push([x, y, z]);
        for (let w = -1; w <= 1; w++) paveAt(x + side[0][0] * w, z + side[0][1] * w, y);
        if (depth < 1 && i > 12 && i % 13 === 0 && r() < 0.65) grow(x, z, y, side[r.int(2)][0] ? FACE_OF(side[0][0] * (r() < 0.5 ? 1 : -1), 0) : FACE_OF(0, side[0][1] * (r() < 0.5 ? 1 : -1)), 16 + r.int(12), depth + 1);
      }
      if (pts.length > 4) segments.push({ pts, dir });
    };
    for (const [dir, sx, sz] of [[0, ox + 5, oz], [1, ox - 5, oz], [4, ox, oz + 5], [5, ox, oz - 5]]) grow(sx, sz, base, dir, 30 + r.int(16), 0);
    info.roads = segments.map(s => [s.pts[0], s.pts[s.pts.length >> 1], s.pts[s.pts.length - 1]]);
    for (const s of segments) for (let i = 0; i < s.pts.length; i += 5) info.nodes.push(s.pts[i]);

    // ---- lots beside the roads ---------------------------------------------------------------------
    const lots = [];
    for (const s of segments) for (let i = 4; i < s.pts.length - 2; i += 3) {
      const [x, y, z] = s.pts[i], D = PH.DIRS[s.dir];
      for (const sgn of [1, -1]) lots.push({ x, y, z, nx: D[2] * sgn, nz: D[0] * sgn, d: Math.hypot(x - ox, z - oz) + r() * 6 });
    }
    lots.sort((a, b) => a.d - b.d);
    const takeLot = (w, d) => {
      for (const lot of lots) {
        if (lot.taken) continue;
        const front = FACE_OF(-lot.nx, -lot.nz);
        // the door sits three blocks off the road centre; the building extends away from it
        const vx = lot.nx, vz = lot.nz, ux = -vz, uz = vx;
        const fx = lot.x + vx * 3, fz = lot.z + vz * 3;
        const o = [fx - ux * Math.floor(w / 2), fz - uz * Math.floor(w / 2)];
        const c = [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1]].map(([u, v]) => [o[0] + ux * u + vx * v, o[1] + uz * u + vz * v]);
        const x0 = Math.min(...c.map(q => q[0])), x1 = Math.max(...c.map(q => q[0])), z0 = Math.min(...c.map(q => q[1])), z1 = Math.max(...c.map(q => q[1]));
        if (!free(x0, z0, x1, z1, 3)) continue;
        let onRoad = false, lo = 999, hi = -999, wet = 0;
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { if (roadCells.has(x + ',' + z)) onRoad = true; const g = H(x, z); lo = Math.min(lo, g); hi = Math.max(hi, g); if (g < SEA) wet++; }
        if (onRoad) continue;
        if (!stilts && (hi - lo > 6 || wet > (x1 - x0) * 2)) continue;
        lot.taken = true;
        const y = stilts ? base : Math.max(SEA + 1, lot.y);
        claim(x0, z0, x1, z1);
        levelPad(x0, z0, x1, z1, y, stilts ? S.floor : styleName === 'desert' ? 'sand' : styleName === 'snowy' ? 'snow_block' : 'grass_block');
        if (stilts) for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) plan.fill(px, H(px, pz) - 1, pz, px, y - 1, pz, V(S.frame));
        // a short walkway from the door to the road
        for (let k = 1; k <= 3; k++) paveAt(fx - vx * k + 0, fz - vz * k + 0, y);
        return { f: Frame(plan, o[0], y, o[1], front), y, x0, x1, z0, z1, front };
      }
      return null;
    };

    const roofOver = (f, w, d, wy) => {
      if (S.flat) {
        f.fill(0, wy + 1, 0, w - 1, wy + 1, d - 1, V(S.roofBlock));
        for (let u = 0; u < w; u++) { if (u % 2 === 0) { f.set(u, wy + 2, 0, V(S.trim)); f.set(u, wy + 2, d - 1, V(S.trim)); } }
        for (let v = 0; v < d; v++) { if (v % 2 === 0) { f.set(0, wy + 2, v, V(S.trim)); f.set(w - 1, wy + 2, v, V(S.trim)); } }
        return;
      }
      const half = Math.ceil((w + 2) / 2);
      for (let i = 0; i < half; i++) {
        const ul = -1 + i, ur = w - i, y = wy + 1 + i;
        if (ul > ur) break;
        for (let v = -1; v <= d; v++) {
          if (ul === ur) f.set(ul, y, v, V(S.roof + '_slab'));
          else { f.stairs(ul, y, v, S.roof, f.right); f.stairs(ur, y, v, S.roof, f.left); }
        }
        // gable walls
        if (ur - ul > 1) { f.fill(ul + 1, y, 0, ur - 1, y, 0, V(S.logWalls ? S.trim : S.wall)); f.fill(ul + 1, y, d - 1, ur - 1, y, d - 1, V(S.logWalls ? S.trim : S.wall)); }
        if (ur - ul > 3 && i === 1) { f.set(Math.floor(w / 2), y, 0, V('glass_pane')); f.set(Math.floor(w / 2), y, d - 1, V('glass_pane')); }
      }
    };
    // walls, corner posts, floor, windows, door
    const shell = (f, w, d, hgt, opts = {}) => {
      f.fill(0, 0, 0, w - 1, 0, d - 1, V(S.floor));
      if (S.round && !opts.square) {
        const cu = (w - 1) / 2, cv = (d - 1) / 2, rad = Math.min(cu, cv) + 0.4;
        for (let u = 0; u < w; u++) for (let v = 0; v < d; v++) { const q = Math.hypot(u - cu, v - cv); if (q <= rad + 0.15 && q > rad - 1.05) for (let y = 1; y <= hgt; y++) f.set(u, y, v, V(y === hgt ? S.frame : S.wall)); }
        for (let i = 0; i < 5; i++) { const rr = rad + 1.1 - i * 0.95; if (rr < 0.4) break; for (let u = -2; u < w + 2; u++) for (let v = -2; v < d + 2; v++) { const q = Math.hypot(u - cu, v - cv); if (q <= rr && (q > rr - 1.5 || rr < 1.6)) f.set(u, hgt + 1 + i, v, V(S.roofBlock)); } }
        f.set(Math.floor(w / 2), 1, 0, 0); f.set(Math.floor(w / 2), 2, 0, 0); f.set(Math.floor(w / 2), 3, 0, V(S.frame));
        f.door(Math.floor(w / 2), 1, 0, S.wood);
        f.set(0, 2, Math.floor(d / 2), V('glass_pane')); f.set(w - 1, 2, Math.floor(d / 2), V('glass_pane')); f.set(Math.floor(w / 2), 2, d - 1, V('glass_pane'));
        return;
      }
      for (let y = 1; y <= hgt; y++) { f.fill(0, y, 0, w - 1, y, 0, V(S.wall)); f.fill(0, y, d - 1, w - 1, y, d - 1, V(S.wall)); f.fill(0, y, 0, 0, y, d - 1, V(S.wall)); f.fill(w - 1, y, 0, w - 1, y, d - 1, V(S.wall)); }
      f.fill(1, 1, 1, w - 2, hgt, d - 2, 0);
      for (const [u, v] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1]]) f.fill(u, 1, v, u, hgt, v, V(S.frame));
      if (!S.flat && !S.logWalls) { f.fill(1, hgt, 0, w - 2, hgt, 0, V(S.trim)); f.fill(1, hgt, d - 1, w - 2, hgt, d - 1, V(S.trim)); }
      const du = Math.floor(w / 2);
      f.door(du, 1, 0, S.wood);
      for (let v = 2; v < d - 2; v += 2) { f.set(0, 2, v, V('glass_pane')); f.set(w - 1, 2, v, V('glass_pane')); }
      if (w >= 6) { f.set(1, 2, 0, V('glass_pane')); f.set(w - 2, 2, 0, V('glass_pane')); }
      f.set(du, 2, d - 1, V('glass_pane'));
      if (!opts.noRoof) roofOver(f, w, d, hgt);
    };

    // ---- buildings -----------------------------------------------------------------------------------
    const homes = 9;
    const professions = r.shuffle(PROFESSIONS.slice(2));
    const wanted = ['farmer', 'smith', ...professions];
    const residents = [];
    let beds = 0;
    const house = () => {
      const w = S.round ? 7 : 5 + r.int(2) * 1, d = S.round ? 7 : 6 + r.int(2);
      const lot = takeLot(w, d); if (!lot) return false;
      const f = lot.f;
      shell(f, w, d, 3);
      const b1 = f.bed(1, 1, d - 3, f.back); info.beds.push(b1); beds++;
      if (w > 5 && r() < 0.8) { const b2 = f.bed(w - 2, 1, d - 3, f.back); info.beds.push(b2); beds++; }
      f.chest(w - 2, 1, 1, 'village', f.left);
      f.set(1, 1, 1, V('crafting_table'));
      f.set(Math.floor(w / 2), 3, d - 2, V('torch', f.back));
      if (r() < 0.6) f.set(1, 1, 2, V('bookshelf'));
      if (!S.flat && !S.round) f.set(w - 2, 1, -1, V(r() < 0.5 ? 'sunpetal' : 'redwick'), 1);
      return true;
    };
    const workshop = (prof) => {
      const w = 7, d = 6;
      const lot = takeLot(w, d); if (!lot) return false;
      const f = lot.f;
      let station;
      if (prof === 'farmer') {
        f.fill(0, 0, 0, w - 1, 0, d - 1, V('grass_block'));
        for (let u = 0; u < w; u++) for (let v = 1; v < d; v++) { if (u === 3) f.set(u, 0, v, V('water')); else { f.set(u, 0, v, V('farmland', 1)); const crop = ['grain_crop', 'carrot_crop', 'potato_crop', 'beet_crop'][(u < 3 ? 0 : 1) + (v > 3 ? 2 : 0)]; f.set(u, 1, v, V(crop, 2 + ((u * 3 + v) % 6))); } }
        f.set(0, 1, 0, V('composter')); station = f.pos(0, 1, 0);
        f.set(w - 1, 1, 0, V('hay_bale')); f.set(w - 2, 1, 0, V('hay_bale')); f.set(w - 1, 2, 0, V('hay_bale'));
        const c = f.pos(1, 1, 2); info.farms.push([lot.x0, lot.y, lot.z0, lot.x1, lot.z1]);
        void c;
      } else if (prof === 'shepherd') {
        for (let u = 0; u < w; u++) for (let v = 0; v < d; v++) if (u === 0 || u === w - 1 || v === 0 || v === d - 1) f.set(u, 1, v, V(S.fence));
        f.set(3, 1, 0, 0); f.set(3, 1, -1, V('shearing_post')); station = f.pos(3, 1, -1);
        f.set(1, 1, d - 2, V('hay_bale'));
        for (let k = 0; k < 3; k++) { const [x, y, z] = f.pos(1 + k * 2, 1, 2); plan.ent(x + 0.5, y + 0.1, z + 0.5, 'sheep', { persistent: true }); }
        info.pens.push([lot.x0, lot.y, lot.z0, lot.x1, lot.z1]);
      } else if (prof === 'smith') {
        f.fill(0, 0, 0, w - 1, 0, d - 1, V('cobblestone'));
        for (const [u, v] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1]]) f.fill(u, 1, v, u, 3, v, V(S.frame));
        f.fill(0, 1, d - 1, w - 1, 3, d - 1, V('stone_bricks'));
        f.fill(0, 4, 0, w - 1, 4, d - 1, V(S.roofBlock));
        f.set(1, 1, d - 2, V('furnace', f.front)); f.set(2, 1, d - 2, V('furnace', f.front)); f.fill(1, 2, d - 2, 2, 3, d - 2, V('stone_bricks')); f.fill(1, 5, d - 2, 1, 7, d - 2, V('cobblestone'));
        f.set(3, 1, 2, V('smith_anvil')); station = f.pos(3, 1, 2);
        f.set(5, 1, d - 2, V('anvil', f.front)); f.chest(5, 1, 1, 'smithy', f.left);
        f.set(1, 1, 1, V('water')); f.set(0, 2, 1, V(S.fence));
        f.set(3, 3, d - 2, V('lantern', 8));
      } else if (prof === 'fisher') {
        shell(f, w, d, 3, { square: true });
        f.set(2, 1, d - 2, V('barrel')); station = f.pos(2, 1, d - 2); f.set(3, 1, d - 2, V('barrel')); f.chest(w - 2, 1, d - 2, 'village', f.front);
        f.set(1, 3, d - 2, V('torch', f.back));
        // a fish pond beside the shop
        f.fill(-4, -1, 1, -2, 0, 4, V('water')); f.fill(-5, 0, 0, -1, 0, 0, V(S.floor)); f.fill(-5, -2, 0, -1, -2, 5, V('clay_block'));
      } else {
        shell(f, w, d, 3, { square: true });
        const st = STATION[prof];
        f.set(3, 1, d - 2, V(st, f.front)); station = f.pos(3, 1, d - 2);
        f.set(1, 3, d - 2, V('torch', f.back)); f.set(w - 2, 3, d - 2, V('torch', f.back));
        f.chest(w - 2, 1, 1, prof === 'mason' || prof === 'carpenter' ? 'village' : prof === 'scribe' ? 'archive' : prof === 'herbalist' ? 'hut' : 'village', f.left);
        if (prof === 'scribe' || prof === 'cartographer') { f.fill(1, 1, d - 2, 1, 2, d - 2, V('bookshelf')); f.set(1, 1, d - 3, V('bookshelf')); }
        if (prof === 'weaver') { f.set(1, 1, d - 2, V('red_wool')); f.set(1, 2, d - 2, V('yellow_wool')); f.set(1, 1, d - 3, V('blue_wool')); }
        if (prof === 'mason') { f.set(1, 1, d - 2, V('stone')); f.set(1, 1, d - 3, V('chiseled_stone')); f.set(2, 1, d - 2, V('cut_sandstone')); }
        if (prof === 'carpenter') { f.set(1, 1, d - 2, V(S.wood + '_log', 1)); f.set(1, 1, d - 3, V(S.wood + '_log', 1)); f.set(1, 2, d - 2, V(S.wood + '_log', 1)); }
        if (prof === 'herbalist') { f.set(1, 1, d - 2, V('alchemy_stand')); f.set(1, 1, d - 3, V('barrel')); f.set(-1, 1, 2, V('foxspire'), 1); f.set(-1, 1, 3, V('mintsprig'), 1); f.set(-1, 1, 4, V('cornstar'), 1); }
        // a trade sign by the door
        f.set(1, 2, -1, V('sign', f.front | 8)); plan.tile(...f.pos(1, 2, -1), 'sign', { text: prof[0].toUpperCase() + prof.slice(1) });
      }
      info.stations[prof] = station;
      return true;
    };
    const watchtower = () => {
      const lot = takeLot(5, 5); if (!lot) return false;
      const f = lot.f;
      for (const [u, v] of [[0, 0], [4, 0], [0, 4], [4, 4]]) f.fill(u, 0, v, u, 9, v, V(S.frame));
      f.fill(0, 7, 0, 4, 7, 4, V(S.floor)); f.set(2, 7, 3, 0);
      for (let y = 1; y <= 7; y++) f.set(2, y, 3, V('ladder', f.back));
      f.fill(2, 1, 4, 2, 7, 4, V(S.frame));
      for (let u = 0; u < 5; u++) { f.set(u, 8, 0, V(S.fence)); f.set(u, 8, 4, V(S.fence)); f.set(0, 8, u, V(S.fence)); f.set(4, 8, u, V(S.fence)); }
      f.fill(-1, 10, -1, 5, 10, 5, V(S.roofBlock)); f.fill(1, 11, 1, 3, 11, 3, V(S.roofBlock));
      f.set(2, 9, 2, V('lantern', 8)); f.set(1, 8, 1, V('bell'));
      info.tower = f.pos(2, 8, 2);
      return true;
    };
    const well = () => {
      const lot = takeLot(5, 5); if (!lot) return false;
      const f = lot.f;
      f.fill(1, -5, 1, 3, 0, 3, V('cobblestone')); f.fill(2, -4, 2, 2, 0, 2, V('water'));
      for (let u = 1; u <= 3; u++) for (let v = 1; v <= 3; v++) if (u !== 2 || v !== 2) f.set(u, 1, v, V('cobblestone_slab'));
      for (const [u, v] of [[1, 1], [3, 1], [1, 3], [3, 3]]) f.fill(u, 1, v, u, 3, v, V(S.fence));
      f.fill(1, 4, 1, 3, 4, 3, V(S.roofBlock)); f.set(2, 3, 2, V('rope_block'));
      info.well = f.pos(2, 1, 0);
      return true;
    };
    const stall = (k) => {
      const lot = takeLot(5, 4); if (!lot) return false;
      const f = lot.f, col = ['red', 'blue', 'yellow', 'lime', 'orange'][k % 5];
      for (const [u, v] of [[0, 0], [4, 0], [0, 3], [4, 3]]) f.fill(u, 1, v, u, 3, v, V(S.fence));
      for (let u = 0; u < 5; u++) f.fill(u, 4, 0, u, 4, 3, V((u % 2 ? 'white' : col) + '_wool'));
      f.fill(1, 1, 1, 3, 1, 1, V(S.trim.endsWith('planks') ? S.wood + '_slab' : 'cobblestone_slab', 1));
      f.set(1, 1, 3, V('barrel')); f.set(2, 1, 3, V(['pumpkin', 'melon', 'hay_bale', 'barrel'][r.int(4)])); f.chest(3, 1, 3, 'village', f.front);
      return true;
    };
    const farm = () => {
      const lot = takeLot(9, 7); if (!lot) return false;
      const f = lot.f;
      f.fill(0, 0, 0, 8, 0, 6, V('grass_block'));
      const crop = ['grain_crop', 'carrot_crop', 'potato_crop', 'beet_crop'][r.int(4)];
      for (let u = 1; u < 8; u++) for (let v = 1; v < 6; v++) { if (u === 4) f.set(u, 0, v, V('water')); else { f.set(u, 0, v, V('farmland', 1)); f.set(u, 1, v, V(r() < 0.75 ? 'grain_crop' : crop, 3 + r.int(5))); } }
      for (let u = 0; u < 9; u++) { f.set(u, 1, 6, V(S.fence)); } for (let v = 0; v < 7; v++) { f.set(0, 1, v, V(S.fence)); f.set(8, 1, v, V(S.fence)); }
      f.set(0, 2, 0, V('torch')); f.set(8, 2, 6, V('torch'));
      info.farms.push([lot.x0, lot.y, lot.z0, lot.x1, lot.z1]);
      return true;
    };
    const pen = () => {
      const lot = takeLot(8, 7); if (!lot) return false;
      const f = lot.f;
      f.fill(0, 0, 0, 7, 0, 6, V(styleName === 'desert' ? 'sand' : 'grass_block'));
      for (let u = 0; u < 8; u++) { f.set(u, 1, 0, V(S.fence)); f.set(u, 1, 6, V(S.fence)); } for (let v = 0; v < 7; v++) { f.set(0, 1, v, V(S.fence)); f.set(7, 1, v, V(S.fence)); }
      f.set(1, 1, 5, V('hay_bale')); f.set(6, 0, 5, V('water'));
      const kind = r.pick(['cow', 'pig', 'chicken', 'cow', 'sheep']);
      for (let k = 0; k < 4; k++) { const [x, y, z] = f.pos(2 + k, 1, 2 + (k % 3)); plan.ent(x + 0.5, y + 0.1, z + 0.5, kind, { persistent: true }); }
      info.pens.push([lot.x0, lot.y, lot.z0, lot.x1, lot.z1]);
      return true;
    };
    // interleave so that the important buildings always find room
    house(); house(); workshop(wanted[0]); well(); house(); workshop(wanted[1]); house(); stall(0); farm();
    watchtower(); workshop(wanted[2]); house(); workshop(wanted[3]); workshop(wanted[4]); house(); stall(1); workshop(wanted[5]); pen(); house(); workshop(wanted[6]); farm(); house(); workshop(wanted[7]); stall(2); workshop(wanted[8]); house(); workshop(wanted[9]); pen(); house();
    for (let k = 0; k < 6 && info.beds.length < 14; k++) house();

    // lay the roads last so they stay clear of buildings
    for (const [k, y] of roadCells) {
      const [x, z] = k.split(',').map(Number);
      if (used.some((u, i) => i > 0 && x >= u[0] && x <= u[2] && z >= u[1] && z <= u[3])) continue;
      const g = H(x, z);
      plan.fill(x, y + 1, z, x, y + 4, z, 0);
      if (stilts) { plan.set(x, y, z, V(S.road)); if (((x + z) & 7) === 0) { plan.fill(x, g - 1, z, x, y - 1, z, V(S.frame)); } continue; }
      if (g < SEA) { plan.set(x, Math.max(y, SEA + 1), z, V(S.wood + '_planks')); if (((x + z) & 5) === 0) plan.fill(x, g, z, x, Math.max(y, SEA + 1) - 1, z, V(S.fence)); continue; }
      const surface = S.road === 'path' ? (PH.hashF(7, x, 0, z) < 0.12 ? 'gravel' : 'path') : S.road;
      if (g < y) plan.fill(x, g - 1, z, x, y - 1, z, V('dirt'));
      plan.set(x, y, z, V(surface));
      plan.reserve(x - 1, z - 1, x + 1, z + 1);
    }
    // lamp posts along the roads
    for (let i = 3; i < info.nodes.length; i += 4) { const [x, y, z] = info.nodes[i]; const lx = x + 2, lz = z + 2; if (free(lx, lz, lx, lz, 0) && !roadCells.has(lx + ',' + lz)) { const gy = stilts ? base : Math.max(SEA, H(lx, lz)); if (Math.abs(gy - y) < 3) { plan.fill(lx, gy + 1, lz, lx, gy + 2, lz, V(S.fence)); plan.set(lx, gy + 3, lz, V('lantern')); } } }
    // residents: one per bed, adults take the professions, the rest are children
    const count = Math.min(info.beds.length, 13);
    const profs = Object.keys(info.stations);
    for (let i = 0; i < count; i++) {
      const child = i >= profs.length;
      const [bx, by, bz] = info.beds[i];
      residents.push({ profession: child ? 'child' : profs[i], bed: info.beds[i], station: child ? null : info.stations[profs[i]], child });
      plan.ent(bx + 0.5, by + 0.6, bz + 0.5, 'villager', { village: vid, index: i, profession: child ? 'child' : profs[i], bed: info.beds[i], station: child ? null : info.stations[profs[i]], gather: info.gather, style: styleName });
    }
    plan.ent(ox + 3.5, base + 1.1, oz + 4.5, 'hearthguard', { village: vid, persistent: true });
    plan.ent(ox - 3.5, base + 1.1, oz - 4.5, 'hearthguard', { village: vid, persistent: true });
    plan.ent(ox + 2.5, base + 1.1, oz - 3.5, 'cat', { persistent: true });
    info.residents = residents.length;
    plan.ent(ox + 0.5, base + 2, oz + 0.5, 'village', JSON.parse(JSON.stringify(info)));
    return plan;
  }

  // ---- other structures ------------------------------------------------------------------------------
  const LORE = {
    mine: 'Third shift. The amber seam runs deeper than the foreman reckoned. Below it the walls turn to bright lines, the Neon Deep. We heard singing from below, like glass.',
    temple: 'Those who tread without looking wake the old mechanism. The plates remember every foot, in whatever style the ground is drawn.',
    jungle: 'Three levers keep the vault. First and third reach for the sun; the middle one sleeps. Where the leaves are folded paper, count them twice.',
    shrine1: 'Wayfarer, heed the six lanterns. Each burns in a different Realm’s way of seeing. When all burn, even the Sovereign must be seen.',
    shrine2: 'A golem keeps a singing core under the roots of the world, below the Neon Deep where the Realms end and only lines remain. Its crystals grow back, unless taken while it reels.',
    shrine3: 'Where the old wood grows dark and the mushrooms stand taller than houses, the Matriarch waits. She does not respect borders: she crosses them in one charge.',
    shrine4: 'The tide keeps its pearl in a hall of green brick. Bring breath, and watch the pillars. The sea changes its style where the coast does.',
    archive: 'We shelved every way of seeing the world, so none would be lost. Then the world began to wear them as lands: twelve Realms, one for each shelf. The gate below answers three relics.',
  };
  function planMine(gen, x, y, z, r) {
    const plan = new Plan('mine', x, y, z);
    const dig = (sx, sz, dir, len, depth) => {
      const D = PH.DIRS[dir], px = D[2] ? 1 : 0, pz = D[0] ? 1 : 0;
      for (let i = 0; i <= len; i++) {
        const cx = sx + D[0] * i, cz = sz + D[2] * i;
        plan.fill(cx - px, y, cz - pz, cx + px, y + 2, cz + pz, 0);
        plan.fill(cx - px, y - 1, cz - pz, cx + px, y - 1, cz + pz, V('oak_planks'), 1);
        if (r() < 0.86) plan.set(cx, y, cz, V('rail', D[0] ? 1 : 0));
        if (i % 4 === 0) {
          for (const s of [-1, 1]) plan.fill(cx + px * s, y, cz + pz * s, cx + px * s, y + 1, cz + pz * s, V('oak_fence'));
          plan.fill(cx - px, y + 2, cz - pz, cx + px, y + 2, cz + pz, V('oak_planks'));
          if (r() < 0.25) plan.set(cx + px, y + 2, cz + pz, V('torch', 2), 1);
          if (r() < 0.3) plan.set(cx - px, y + 1, cz - pz, V('cobweb'));
        }
        if (r() < 0.012) plan.ent(cx + 0.5, y + 0.1, cz + 0.5, 'minecart', { chest: true, loot: 'mine', persistent: true });
        if (depth < 2 && i > 8 && i % 11 === 0 && r() < 0.5) dig(cx, cz, D[0] ? (r() < 0.5 ? 4 : 5) : (r() < 0.5 ? 0 : 1), 14 + r.int(22), depth + 1);
      }
      const ex = sx + D[0] * (len + 1), ez = sz + D[2] * (len + 1);
      if (r() < 0.5) plan.chest(ex - D[0], y, ez - D[2] + (D[0] ? 1 : 0), 'mine');
      if (r() < 0.22) plan.spawner(ex - D[0] * 3, y + 1, ez - D[2] * 3 + (D[0] ? 1 : 0), r() < 0.5 ? 'delve_centipede' : 'ceiling_lurker');
    };
    plan.fill(x - 4, y, z - 4, x + 4, y + 4, z + 4, 0);
    plan.fill(x - 4, y - 1, z - 4, x + 4, y - 1, z + 4, V('oak_planks'));
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) plan.fill(x + dx, y, z + dz, x + dx, y + 4, z + dz, V('oak_log'));
    plan.set(x - 3, y, z - 3, V('torch')); plan.chest(x + 3, y, z + 3, 'mine'); plan.set(x - 3, y, z + 3, V('crafting_table'));
    plan.tablet(x + 3, y, z - 3, LORE.mine, 'Foreman’s Tally');
    for (const d of [0, 1, 4, 5]) if (r() < 0.8) { const D = PH.DIRS[d]; dig(x + D[0] * 5, z + D[2] * 5, d, 22 + r.int(30), 0); }
    return plan;
  }
  function planSandTemple(gen, x, y, z, r) {
    const plan = new Plan('sand_temple', x, y, z);
    plan.reserve(x - 14, z - 14, x + 14, z + 14);
    plan.fill(x - 11, y - 8, z - 11, x + 11, y, z + 11, V('sandstone'));
    for (let k = 0; k < 9; k++) { const h = 11 - k; plan.fill(x - h, y + 1 + k, z - h, x + h, y + 1 + k, z + h, V(k % 3 === 2 ? 'cut_sandstone' : 'sandstone')); }
    plan.fill(x - 7, y + 1, z - 7, x + 7, y + 4, z + 7, 0); plan.fill(x - 4, y + 5, z - 4, x + 4, y + 6, z + 4, 0);
    plan.fill(x - 1, y + 1, z + 7, x + 1, y + 3, z + 12, 0);
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { plan.fill(x + dx, y + 1, z + dz, x + dx, y + 6, z + dz, V('red_sandstone')); plan.set(x + dx, y + 4, z + dz + (dz > 0 ? -1 : 1), V('torch', dz > 0 ? 4 : 5)); }
    for (let i = -3; i <= 3; i++) { plan.set(x + i, y, z, V(Math.abs(i) % 2 ? 'orange_terracotta' : 'blue_terracotta')); plan.set(x, y, z + i, V(Math.abs(i) % 2 ? 'orange_terracotta' : 'blue_terracotta')); }
    // the hidden vault below the centre, guarded by a plate above a nest of powder kegs
    plan.fill(x - 3, y - 7, z - 3, x + 3, y - 3, z + 3, 0);
    plan.fill(x - 1, y - 8, z - 1, x + 1, y - 8, z + 1, V('powder_keg'));
    plan.fill(x - 3, y - 8, z - 3, x + 3, y - 8, z - 2, V('sandstone')); plan.set(x, y - 7, z, V('pressure_plate'));
    for (const [dx, dz, f] of [[-3, 0, 0], [3, 0, 1], [0, -3, 4], [0, 3, 5]]) plan.chest(x + dx, y - 7, z + dz, 'temple', f);
    plan.fill(x + 5, y - 7, z, x + 5, y, z, 0); plan.fill(x + 4, y - 7, z, x + 4, y - 6, z, 0);
    for (let yy = y - 7; yy <= y; yy++) plan.set(x + 5, yy, z, V('ladder', 0));
    plan.set(x + 5, y + 1, z, V('sandstone_slab'));
    // arrow trap across the entrance corridor
    plan.set(x, y + 1, z + 9, V('pressure_plate'));
    for (const s of [-1, 1]) { plan.set(x + s * 2, y + 1, z + 9, V('dispenser', s > 0 ? 1 : 0)); plan.tile(x + s * 2, y + 1, z + 9, 'dispenser', { items: [['arrow', 8]] }); plan.set(x + s * 2, y + 2, z + 9, V('cut_sandstone')); }
    plan.tablet(x, y + 1, z - 6, LORE.temple, 'Carved Warning');
    plan.spawner(x - 6, y + 1, z - 6, 'rattlebones');
    return plan;
  }
  function planJungleTemple(gen, x, y, z, r) {
    const plan = new Plan('jungle_temple', x, y, z);
    plan.reserve(x - 11, z - 11, x + 11, z + 11);
    const stone = () => V(r() < 0.45 ? 'mossy_cobblestone' : r() < 0.5 ? 'mossy_stone_bricks' : 'cobblestone');
    plan.fill(x - 7, y - 4, z - 6, x + 7, y, z + 6, V('mossy_cobblestone'));
    for (let k = 0; k < 3; k++) {
      const hx = 7 - k * 2, hz = 6 - k * 2, y0 = y + 1 + k * 4;
      for (let xx = -hx; xx <= hx; xx++) for (let yy = 0; yy < 4; yy++) { plan.set(x + xx, y0 + yy, z - hz, stone()); plan.set(x + xx, y0 + yy, z + hz, stone()); }
      for (let zz = -hz; zz <= hz; zz++) for (let yy = 0; yy < 4; yy++) { plan.set(x - hx, y0 + yy, z + zz, stone()); plan.set(x + hx, y0 + yy, z + zz, stone()); }
      plan.fill(x - hx + 1, y0, z - hz + 1, x + hx - 1, y0 + 2, z + hz - 1, 0);
      plan.fill(x - hx, y0 + 3, z - hz, x + hx, y0 + 3, z + hz, V('mossy_stone_bricks'));
      for (const s of [-1, 1]) plan.set(x + s * (hx - 1), y0 + 1, z, V('torch', s > 0 ? 0 : 1));
    }
    plan.fill(x - 1, y + 1, z + 6, x + 1, y + 3, z + 6, 0);
    plan.fill(x - 4, y + 4, z + 2, x - 4, y + 4, z + 3, 0); plan.fill(x - 4, y + 1, z + 3, x - 4, y + 5, z + 3, V('ladder', 4));
    // the lever puzzle and the sealed vault at the back of the ground floor
    plan.fill(x - 6, y + 1, z - 3, x + 6, y + 3, z - 3, V('stone_bricks'));
    plan.fill(x - 1, y + 1, z - 3, x + 1, y + 2, z - 3, V('chiseled_stone'));
    const levers = [];
    for (let i = 0; i < 3; i++) { const lx = x - 3 + i * 3; plan.set(lx, y + 2, z - 2, V('lever', 5)); levers.push([lx, y + 2, z - 2]); plan.set(lx, y + 3, z - 2, V(i === 1 ? 'moss_block' : 'amber_block')); }
    plan.tile(x, y, z - 3, 'puzzle', { levers, pattern: [1, 0, 1], door: [x - 1, y + 1, z - 3, x + 1, y + 2, z - 3], solved: false });
    plan.chest(x - 2, y + 1, z - 5, 'jungle', 4); plan.chest(x + 2, y + 1, z - 5, 'jungle', 4); plan.set(x, y + 1, z - 5, V('gold_block'));
    plan.tablet(x - 5, y + 1, z + 4, LORE.jungle, 'Vine-wrapped Tablet');
    plan.spawner(x + 3, y + 5, z, 'delve_centipede');
    for (let i = 0; i < 70; i++) { const side = r.int(4), a = r.int(13) - 6, yy = y + 1 + r.int(9); const px = side === 0 ? x - 8 : side === 1 ? x + 8 : x + a, pz = side === 2 ? z - 7 : side === 3 ? z + 7 : z + a; const face = side === 0 ? 0 : side === 1 ? 1 : side === 2 ? 4 : 5; const len = 1 + r.int(4); for (let k = 0; k < len; k++) plan.set(px, yy - k, pz, V('vine', face), 1); }
    return plan;
  }
  function planShipwreck(gen, x, y, z, r) {
    const plan = new Plan('shipwreck', x, y, z);
    const dir = r() < 0.5, wood = r() < 0.5 ? 'spruce' : 'oak';
    const put = (a, h, b, v, m) => dir ? plan.set(x + a, y + h, z + b, v, m) : plan.set(x + b, y + h, z + a, v, m);
    const tilt = (r() - 0.5) * 0.22;
    for (let a = -10; a <= 10; a++) {
      const wdt = Math.round(3.6 * Math.sqrt(Math.max(0, 1 - Math.pow(a / 11, 2)))) || 1, lift = Math.round(a * tilt);
      for (let b = -wdt; b <= wdt; b++) {
        put(a, lift, b, V(wood + '_planks'));
        if (Math.abs(b) === wdt) for (let h = 1; h <= 3; h++) if (PH.hashF(3, x + a, h, z + b) > (a > 3 ? 0.3 : 0.07)) put(a, lift + h, b, V(h === 3 ? wood + '_log' : wood + '_planks', h === 3 ? (dir ? 1 : 2) : 0));
        if (a < -4 && Math.abs(b) < wdt) put(a, lift + 3, b, V(wood + '_slab', 1));
      }
    }
    for (let h = 1; h <= 11; h++) put(1, h, 0, V(wood + '_log'));
    for (let b = -3; b <= 3; b++) { put(1, 9, b, V(wood + '_fence')); if (Math.abs(b) < 3) put(1, 8, b, V('white_wool'), 1); }
    for (let a = 3; a < 7; a++) put(a, 1 + Math.round(a * tilt), 0, 0);
    const cl = Math.round(-7 * tilt);
    plan.chest(dir ? x - 7 : x, y + cl + 1, dir ? z : z - 7, 'ship');
    if (r() < 0.6) plan.chest(dir ? x + 6 : x + 1, y + Math.round(6 * tilt) + 1, dir ? z + 1 : z + 6, 'ship');
    if (r() < 0.5) put(-2, 1, 1, V('barrel'));
    return plan;
  }
  function planOceanRuin(gen, x, y, z, r) {
    const plan = new Plan('ocean_ruin', x, y, z);
    for (let k = 0; k < 3 + r.int(4); k++) {
      const cx = x + r.int(19) - 9, cz = z + r.int(19) - 9, w = 2 + r.int(3), gy = gen.column2D(cx, cz).ih;
      for (let a = -w; a <= w; a++) for (let b = -w; b <= w; b++) {
        const edge = Math.abs(a) === w || Math.abs(b) === w;
        plan.set(cx + a, gy, cz + b, V(r() < 0.3 ? 'mossy_stone_bricks' : r() < 0.4 ? 'tide_bricks' : 'stone_bricks'), 2);
        if (edge) { const hh = Math.max(0, Math.floor(r() * 5) - 1); for (let q = 1; q <= hh; q++) plan.set(cx + a, gy + q, cz + b, V(r() < 0.35 ? 'cracked_stone_bricks' : 'tide_bricks')); }
      }
      if (r() < 0.5) plan.set(cx, gy + 1, cz, V('tide_lamp'));
      if (r() < 0.45) plan.chest(cx + 1, gy + 1, cz - 1, 'ocean');
    }
    return plan;
  }
  function planNest(gen, x, y, z, r) {
    const plan = new Plan('nest', x, y, z);
    const mobs = ['rattlebones', 'rattlebones', 'delve_centipede', 'gloamling', 'ceiling_lurker'];
    const mob = mobs[r.int(mobs.length)];
    const w = 3 + r.int(2), d = 3 + r.int(2);
    for (let a = -w - 1; a <= w + 1; a++) for (let b = -d - 1; b <= d + 1; b++) {
      plan.set(x + a, y - 1, z + b, V(r() < 0.5 ? 'mossy_cobblestone' : 'cobblestone'));
      if (Math.abs(a) === w + 1 || Math.abs(b) === d + 1) for (let h = 0; h <= 3; h++) plan.set(x + a, y + h, z + b, V(r() < 0.3 ? 'mossy_cobblestone' : r() < 0.1 ? 'nest_mound' : 'cobblestone'), 2);
      else plan.fill(x + a, y, z + b, x + a, y + 3, z + b, 0);
      plan.set(x + a, y + 4, z + b, V('cobblestone'), 2);
    }
    plan.spawner(x, y, z, mob);
    plan.chest(x - w, y, z + r.int(3) - 1, 'nest', 0);
    if (r() < 0.5) plan.chest(x + w, y, z + r.int(3) - 1, 'nest', 1);
    for (let k = 0; k < 7; k++) plan.set(x + r.int(w * 2 + 1) - w, y + r.int(2) * 3, z + r.int(d * 2 + 1) - d, V('cobweb'), 1);
    return plan;
  }
  function planRaiderCamp(gen, x, y, z, r) {
    const plan = new Plan('raider_camp', x, y, z);
    plan.reserve(x - 15, z - 15, x + 15, z + 15);
    const H = (a, b) => gen.column2D(a, b).ih;
    for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++) { const d = Math.hypot(a, b); if (d < 12) { const g = H(x + a, z + b); plan.fill(x + a, y + 1, z + b, x + a, y + 7, z + b, 0); if (g < y) plan.fill(x + a, g, z + b, x + a, y - 1, z + b, V('dirt')); plan.set(x + a, y, z + b, V(PH.hashF(5, x + a, 0, z + b) < 0.5 ? 'coarse_dirt' : 'grass_block')); } }
    plan.set(x, y + 1, z, V('hearth'));
    for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283; if (i % 18 < 3) continue; const px = Math.round(x + Math.cos(a) * 12), pz = Math.round(z + Math.sin(a) * 12), gy = H(px, pz); const top = y + 2 + (i % 2); plan.fill(px, gy, pz, px, top, pz, V('spruce_log')); }
    for (let t = 0; t < 4; t++) {
      const a = t * 1.571 + 0.7, tx = Math.round(x + Math.cos(a) * 7), tz = Math.round(z + Math.sin(a) * 7), col = t % 2 ? 'black_wool' : 'red_wool';
      for (let k = -2; k <= 2; k++) for (let h = 0; h <= 2; h++) { plan.set(tx - (2 - h), y + 1 + h, tz + k, V(col)); plan.set(tx + (2 - h), y + 1 + h, tz + k, V(col)); }
      plan.fill(tx, y + 3, tz - 2, tx, y + 3, tz + 2, V('spruce_planks'));
      if (t < 2) plan.chest(tx, y + 1, tz - 1, 'raider');
    }
    plan.fill(x + 3, y + 1, z - 9, x + 3, y + 6, z - 9, V('spruce_fence')); plan.fill(x + 4, y + 4, z - 9, x + 5, y + 6, z - 9, V('purple_wool'));
    for (let k = 0; k < 3; k++) plan.ent(x + 2 + k, y + 1.1, z + 3, 'gloam_raider', { persistent: true });
    for (let k = 0; k < 2; k++) plan.ent(x - 3 - k, y + 1.1, z - 3, 'gloam_archer', { persistent: true });
    plan.set(x - 4, y + 1, z + 4, V('barrel')); plan.set(x - 5, y + 1, z + 4, V('hay_bale'));
    return plan;
  }
  function planHagHut(gen, x, y, z, r) {
    const base = SEA + 3, plan = new Plan('hag_hut', x, base, z);
    plan.reserve(x - 6, z - 6, x + 6, z + 6);
    for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) plan.fill(x + a, gen.column2D(x + a, z + b).ih - 1, z + b, x + a, base + 3, z + b, V('mangrove_log'));
    plan.fill(x - 4, base, z - 4, x + 4, base, z + 4, V('mangrove_planks'));
    plan.fill(x - 3, base + 1, z - 3, x + 3, base + 3, z + 3, V('gloam_planks')); plan.fill(x - 2, base + 1, z - 2, x + 2, base + 3, z + 2, 0);
    plan.fill(x, base + 1, z + 3, x, base + 2, z + 3, 0); plan.set(x - 3, base + 2, z, V('glass_pane')); plan.set(x + 3, base + 2, z, V('glass_pane'));
    for (let k = 0; k < 5; k++) plan.fill(x - 4 + k, base + 4 + k, z - 4 + k, x + 4 - k, base + 4 + k, z + 4 - k, V('thatch'));
    plan.set(x - 2, base + 1, z - 2, V('alchemy_stand')); plan.set(x - 1, base + 1, z - 2, V('composter')); plan.chest(x + 2, base + 1, z - 2, 'hut');
    plan.set(x + 2, base + 1, z + 1, V('barrel')); plan.set(x + 2, base + 2, z + 1, V('glowcap')); plan.set(x - 2, base + 1, z + 2, V('red_mushroom'));
    plan.set(x, base + 3, z - 2, V('lantern', 8));
    for (let h = gen.column2D(x, z + 5).ih; h <= base; h++) plan.set(x + 1, h, z + 5, V('ladder', 5), 1);
    plan.ent(x + 0.5, base + 1.1, z + 0.5, 'mire_hag', { persistent: true });
    return plan;
  }
  function planShrine(gen, x, y, z, r) {
    const plan = new Plan('shrine', x, y, z);
    plan.reserve(x - 6, z - 6, x + 6, z + 6);
    plan.disc(x, y, z, 4, V('stone_bricks'));
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (Math.hypot(a, b) <= 4.4) { const g = gen.column2D(x + a, z + b).ih; if (g < y) plan.fill(x + a, g, z + b, x + a, y - 1, z + b, V('cobblestone')); plan.fill(x + a, y + 1, z + b, x + a, y + 5, z + b, 0); }
    plan.disc(x, y + 1, z, 1, V('mossy_stone_bricks'));
    const pool = ['shrine1', 'shrine2', 'shrine3', 'shrine4'];
    plan.tablet(x, y + 2, z, LORE[pool[r.int(4)]], 'Wayfarer Tablet');
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, px = Math.round(x + Math.cos(a) * 4), pz = Math.round(z + Math.sin(a) * 4), hh = 2 + r.int(3); plan.fill(px, y + 1, pz, px, y + hh, pz, V(r() < 0.3 ? 'mossy_stone_bricks' : 'stone_bricks')); if (hh >= 3 && i % 2 === 0) plan.set(px, y + hh + 1, pz, V('lantern')); }
    if (r() < 0.55) plan.chest(x + 2, y + 1, z + 2, 'shrine');
    return plan;
  }

  // ---- boss lairs ------------------------------------------------------------------------------------
  function planMatriarchLair(gen, x, y, z, r) {
    const plan = new Plan('matriarch_lair', x, y, z);
    const R = 21;
    plan.reserve(x - R - 4, z - R - 4, x + R + 4, z + R + 4);
    for (let a = -R - 2; a <= R + 2; a++) for (let b = -R - 2; b <= R + 2; b++) {
      const d = Math.hypot(a, b); if (d > R + 2) continue;
      const g = gen.column2D(x + a, z + b).ih;
      plan.fill(x + a, y + 1, z + b, x + a, y + 24, z + b, 0);
      if (g < y) plan.fill(x + a, g - 1, z + b, x + a, y - 1, z + b, V('dirt'));
      const h = PH.hashF(11, x + a, 0, z + b);
      plan.set(x + a, y, z + b, V(h < 0.38 ? 'moss_block' : h < 0.66 ? 'podzol' : h < 0.82 ? 'grass_block' : h < 0.92 ? 'coarse_dirt' : 'mossy_cobblestone'));
      plan.fill(x + a, y - 3, z + b, x + a, y - 1, z + b, V('dirt'));
      if (h > 0.965 && d > 6) plan.set(x + a, y + 1, z + b, V(h > 0.985 ? 'glowcap' : 'fern'));
    }
    // a ring of broken arches and walls smothered in bramble
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.283, px = Math.round(x + Math.cos(a) * 19), pz = Math.round(z + Math.sin(a) * 19), hh = 3 + r.int(9);
      plan.fill(px - 1, y + 1, pz - 1, px + 1, y + 1, pz + 1, V('mossy_cobblestone'));
      for (let q = 2; q <= hh; q++) plan.set(px, y + q, pz, V(r() < 0.35 ? 'cracked_stone_bricks' : 'mossy_stone_bricks'));
      if (hh > 8 && i % 2 === 0) { const b2 = (i + 1) / 16 * 6.283, qx = Math.round(x + Math.cos(b2) * 19), qz = Math.round(z + Math.sin(b2) * 19); for (let s = 0; s <= 8; s++) plan.set(Math.round(px + (qx - px) * s / 8), y + hh + (s > 1 && s < 7 ? 1 : 0), Math.round(pz + (qz - pz) * s / 8), V('mossy_stone_bricks')); }
      if (i % 4 === 1) plan.set(px, y + hh + 1, pz, V('lantern'));
      for (let k = 0; k < 7; k++) plan.set(px + r.int(5) - 2, y + 1 + r.int(3), pz + r.int(5) - 2, V('bramble'), 1);
    }
    for (let i = 0; i < 140; i++) { const a = r() * 6.283, d = 13 + r() * 9; const px = Math.round(x + Math.cos(a) * d), pz = Math.round(z + Math.sin(a) * d); plan.set(px, y + 1, pz, V(r() < 0.45 ? 'thorns' : 'bramble'), 1); }
    plan.tablet(x - 15, y + 1, z + 8, 'She roots where the old hall stood. When she rears, her heart is bare.', 'Overgrown Marker');
    plan.chest(x + 16, y + 1, z - 6, 'shrine');
    plan.ent(x + 0.5, y + 1.2, z - 6.5, 'boss_marker', { boss: 'bramble_matriarch', arena: [x, y, z], radius: R });
    return plan;
  }
  function planColossusLair(gen, x, y, z, r) {
    const plan = new Plan('colossus_lair', x, y, z);
    const R = 22;
    for (let a = -R - 3; a <= R + 3; a++) for (let b = -R - 3; b <= R + 3; b++) {
      const d2 = Math.hypot(a, b); if (d2 > R + 3) continue;
      const top = d2 < R ? Math.floor(16 * Math.sqrt(1 - (d2 / R) ** 2) + 3) : 0;
      // floor slab, hollow dome and a rind of geode stone
      plan.fill(x + a, y - 4, z + b, x + a, y, z + b, V('geode_shell'));
      if (d2 < R - 2) plan.set(x + a, y, z + b, V(PH.hashF(17, x + a, 1, z + b) < 0.2 ? 'slate' : PH.hashF(18, x + a, 1, z + b) < 0.07 ? 'quartz_block' : 'basalt'));
      if (d2 < R) { plan.fill(x + a, y + 1, z + b, x + a, y + top, z + b, 0); plan.fill(x + a, y + top + 1, z + b, x + a, y + top + 3, z + b, V('geode_shell')); }
      else plan.fill(x + a, y + 1, z + b, x + a, y + 4, z + b, V('geode_shell'));
      const h = PH.hashF(19, x + a, 2, z + b);
      if (d2 < R && d2 > R - 6 && h < 0.16) { const hh = 1 + Math.floor(h * 30); plan.fill(x + a, y + 1, z + b, x + a, y + Math.min(top - 1, hh), z + b, V('geode_crystal')); }
      if (d2 < R - 1 && h > 0.955) plan.set(x + a, y + top, z + b, V('geode_cluster'));
      if (d2 > R - 8 && d2 < R - 6 && h > 0.9) plan.set(x + a, y + 1, z + b, V('quartz_cluster'));
    }
    // torches it will drink the light from
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, px = Math.round(x + Math.cos(a) * 13), pz = Math.round(z + Math.sin(a) * 13); plan.fill(px, y + 1, pz, px, y + 2, pz, V('basalt')); plan.set(px, y + 3, pz, V('torch')); }
    // a ladder shaft up to the surface, marked by a small cairn
    const sx = x + R - 3, sz = z, topY = gen.column2D(sx + 1, sz).ih;
    plan.fill(sx - 3, y + 1, sz - 1, sx, y + 3, sz + 1, 0);
    for (let yy = y + 1; yy <= topY + 1; yy++) { plan.set(sx, yy, sz, V('ladder', 0)); plan.set(sx + 1, yy, sz, V('slate_bricks')); plan.set(sx - 1, yy, sz, yy > y + 3 ? V('slate') : 0, yy > y + 3 ? 2 : 0); plan.set(sx, yy, sz + 1, V('slate'), 2); plan.set(sx, yy, sz - 1, V('slate'), 2); }
    plan.fill(sx - 1, topY + 2, sz - 1, sx + 1, topY + 4, sz + 1, 0);
    for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { plan.fill(sx + a, topY, sz + b, sx + a, topY + 3, sz + b, V('slate_bricks')); plan.set(sx + a, topY + 4, sz + b, V('geode_cluster')); }
    plan.tablet(sx + 2, topY + 2, sz, 'Below sleeps the keeper of the singing core. It drinks what light you bring. Mine its back while it reels.', 'Slate Cairn');
    plan.reserve(sx - 4, sz - 4, sx + 4, sz + 4);
    plan.ent(x + 0.5, y + 1.2, z + 0.5, 'boss_marker', { boss: 'geode_colossus', arena: [x, y, z], radius: R - 2 });
    plan.info.entrance = [sx, topY + 2, sz];
    return plan;
  }
  function planTyrantLair(gen, x, y, z, r) {
    const plan = new Plan('tyrant_lair', x, y, z);
    const W = 19;
    plan.reserve(x - W - 3, z - W - 3, x + W + 3, z + W + 3);
    const top = SEA - 3, floor = y;
    for (let a = -W; a <= W; a++) for (let b = -W; b <= W; b++) {
      const edge = Math.abs(a) === W || Math.abs(b) === W;
      const g = gen.column2D(x + a, z + b).ih;
      if (g < floor) plan.fill(x + a, g - 1, z + b, x + a, floor - 1, z + b, V('tide_bricks'));
      plan.set(x + a, floor, z + b, V((Math.abs(a) % 6 === 0 || Math.abs(b) % 6 === 0) ? 'tide_pillar' : 'tide_bricks'));
      plan.fill(x + a, floor + 1, z + b, x + a, SEA, z + b, V('water'));
      plan.fill(x + a, SEA + 1, z + b, x + a, SEA + 5, z + b, 0);
      if (edge) { const hh = top - floor; for (let q = 1; q <= hh; q++) plan.set(x + a, floor + q, z + b, V(q % 5 === 0 ? 'tide_pillar' : PH.hashF(23, x + a, q, z + b) < 0.12 ? 'mossy_stone_bricks' : 'tide_bricks')); if ((a + b) % 6 === 0) plan.set(x + a, floor + hh + 1, z + b, V('tide_lamp')); }
    }
    // doorways through the walls
    for (const s of [-1, 1]) { plan.fill(x + s * W, floor + 1, z - 2, x + s * W, floor + 5, z + 2, V('water')); plan.fill(x - 2, floor + 1, z + s * W, x + 2, floor + 5, z + s * W, V('water')); }
    // eight pillars carrying slabs of roof: the Tyrant brings them down
    const pillars = [];
    for (const [a, b] of [[-11, -11], [0, -12], [11, -11], [-12, 0], [12, 0], [-11, 11], [0, 12], [11, 11]]) {
      plan.fill(x + a - 1, floor + 1, z + b - 1, x + a + 1, top - 1, z + b + 1, V('tide_pillar'));
      plan.fill(x + a - 3, top, z + b - 3, x + a + 3, top, z + b + 3, V('tide_bricks'));
      plan.set(x + a, floor + 4, z + b + 2, V('tide_lamp'));
      pillars.push([x + a, floor + 1, z + b, top - floor]);
    }
    // air pockets: stone bells open underneath
    const pockets = [];
    for (const [a, b] of [[-15, -5], [15, 5], [5, -15], [-5, 15]]) {
      const h = floor + 6;
      plan.fill(x + a - 2, h, z + b - 2, x + a + 2, h + 4, z + b + 2, V('tide_bricks'));
      plan.fill(x + a - 1, h, z + b - 1, x + a + 1, h + 2, z + b + 1, 0);
      plan.set(x + a, h + 3, z + b, V('tide_lamp'));
      pockets.push([x + a + 0.5, h + 1, z + b + 0.5]);
    }
    plan.chest(x - W + 2, floor + 1, z - W + 2, 'ocean'); plan.chest(x + W - 2, floor + 1, z + W - 2, 'ocean');
    plan.tablet(x, floor + 1, z + W - 2, 'It punches so fast the water boils. When the pillars fall the sea rushes where they stood. Breathe under the bells.', 'Barnacled Tablet');
    for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) plan.fill(x + a, floor + 1, z + b, x + a, floor + 2, z + b, V('rose_coral'));
    plan.ent(x + 0.5, floor + 1.5, z - 8.5, 'boss_marker', { boss: 'coral_tyrant', arena: [x, floor, z], radius: W - 1, pillars, pockets });
    return plan;
  }
  function planCitadel(gen, x, y, z, r) {
    const plan = new Plan('cinder_citadel', x, y, z);
    const W = 26, floor = y;
    // clear a vast hollow and stand the fortress on piers in the lava
    plan.fill(x - W - 8, 32, z - W - 8, x + W + 8, floor + 26, z + W + 8, 0);
    plan.fill(x - W - 8, 20, z - W - 8, x + W + 8, 31, z + W + 8, V('lava'));
    for (let a = -W; a <= W; a += 13) for (let b = -W; b <= W; b += 13) plan.fill(x + a - 1, 6, z + b - 1, x + a + 1, floor - 1, z + b + 1, V('basalt_bricks'));
    plan.fill(x - W, floor - 1, z - W, x + W, floor, z + W, V('basalt_bricks'));
    // outer walls with crenels and four towers
    for (let a = -W; a <= W; a++) for (const [px, pz] of [[a, -W], [a, W], [-W, a], [W, a]]) { plan.fill(x + px, floor + 1, z + pz, x + px, floor + 6, z + pz, V('basalt_bricks')); if (a % 2 === 0) plan.set(x + px, floor + 7, z + pz, V('basalt_bricks')); if (a % 8 === 0) plan.set(x + px, floor + 4, z + pz, V('shroomlight')); }
    for (const [a, b] of [[-W, -W], [W, -W], [-W, W], [W, W]]) { plan.fill(x + a - 3, floor + 1, z + b - 3, x + a + 3, floor + 14, z + b + 3, V('basalt_bricks')); plan.fill(x + a - 2, floor + 1, z + b - 2, x + a + 2, floor + 13, z + b + 2, 0); plan.fill(x + a - 4, floor + 15, z + b - 4, x + a + 4, floor + 15, z + b + 4, V('citadel_tile')); plan.set(x + a, floor + 16, z + b, V('hearth')); plan.fill(x + a - (a > 0 ? 3 : -3), floor + 1, z + b, x + a - (a > 0 ? 3 : -3), floor + 3, z + b, 0); plan.chest(x + a, floor + 1, z + b, 'citadel'); }
    plan.fill(x - 3, floor + 1, z + W, x + 3, floor + 5, z + W, 0);
    plan.fill(x - 3, floor, z + W + 1, x + 3, floor, z + W + 14, V('basalt_bricks'));
    // the throne hall: a tiled floor ringed by a moat of lava
    const hw = 17;
    plan.fill(x - hw, floor, z - hw, x + hw, floor, z + hw, V('citadel_tile'));
    for (let a = -hw; a <= hw; a++) for (let b = -hw; b <= hw; b++) {
      const m = Math.max(Math.abs(a), Math.abs(b));
      if (m >= 13 && m <= 14 && Math.abs(a) > 2) { plan.set(x + a, floor, z + b, V('lava')); plan.set(x + a, floor - 1, z + b, V('basalt_bricks')); }
      if (m === hw) { plan.fill(x + a, floor + 1, z + b, x + a, floor + 11, z + b, V((a + b) % 4 === 0 ? 'citadel_tile' : 'basalt_bricks')); if ((a + b) % 5 === 0) plan.fill(x + a, floor + 4, z + b, x + a, floor + 8, z + b, V('orange_glass')); }
    }
    plan.fill(x - 3, floor + 1, z + hw, x + 3, floor + 6, z + hw, 0);
    for (const a of [-9, 9]) for (const b of [-9, 0, 9]) { plan.fill(x + a, floor + 1, z + b, x + a, floor + 12, z + b, V('basalt', 0)); plan.set(x + a, floor + 3, z + b + (b > 0 ? -1 : 1), V('torch', b > 0 ? 4 : 5)); plan.set(x + a, floor + 13, z + b, V('shroomlight')); }
    plan.fill(x - 4, floor + 1, z - 16, x + 4, floor + 1, z - 12, V('basalt_bricks'));
    plan.fill(x - 3, floor + 2, z - 16, x + 3, floor + 2, z - 13, V('citadel_tile'));
    plan.fill(x - 1, floor + 3, z - 15, x + 1, floor + 3, z - 14, V('gold_block')); plan.fill(x - 1, floor + 4, z - 16, x + 1, floor + 8, z - 16, V('gold_block')); plan.set(x, floor + 9, z - 16, V('ruby_block'));
    plan.chest(x - 6, floor + 1, z - 15, 'citadel'); plan.chest(x + 6, floor + 1, z - 15, 'citadel');
    plan.tablet(x + 2, floor + 1, z + 20, 'The King wears his furnace. Where his blade passes, the floor runs. When the armour splits he takes to the air.', 'Scorched Edict');
    for (let k = 0; k < 4; k++) plan.ent(x - 20 + k * 12, floor + 1.2, z + 21, 'ash_hound', { persistent: true });
    plan.ent(x + 0.5, floor + 1.2, z - 7.5, 'boss_marker', { boss: 'cinder_king', arena: [x, floor, z], radius: 12 });
    return plan;
  }
  function planArchive(gen, x, y, z, r) {
    const plan = new Plan('sunken_archive', x, y, z);
    const cells = 5, cell = 13, half = Math.floor(cells * cell / 2);
    const brick = () => V(r() < 0.12 ? 'cracked_stone_bricks' : r() < 0.16 ? 'mossy_stone_bricks' : 'stone_bricks');
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const ox = x - half + i * cell, oz = z - half + j * cell;
      const centre = i === 2 && j === 2;
      const hgt = centre ? 11 : 6;
      plan.fill(ox, y - 1, oz, ox + cell - 1, y + hgt + 1, oz + cell - 1, brick());
      plan.fill(ox + 1, y, oz + 1, ox + cell - 2, y + hgt, oz + cell - 2, 0);
      plan.fill(ox + 1, y - 1, oz + 1, ox + cell - 2, y - 1, oz + cell - 2, V((i + j) % 2 ? 'slate_bricks' : 'stone_bricks'));
      for (let k = 0; k < 26; k++) plan.set(ox + r.int(cell), y + r.int(hgt), oz + r.int(cell), V('mossy_stone_bricks'), 2);
      // doorways to neighbours
      const mid = 6;
      if (i < cells - 1) plan.fill(ox + cell - 1, y, oz + mid - 1, ox + cell, y + 3, oz + mid + 1, 0);
      if (j < cells - 1) plan.fill(ox + mid - 1, y, oz + cell - 1, ox + mid + 1, y + 3, oz + cell, 0);
      if (centre) continue;
      const kind = r.int(4);
      if (kind <= 1) { // library stacks
        for (const row of [3, 6, 9]) { plan.fill(ox + 2, y, oz + row, ox + 4, y + 3 + r.int(2), oz + row, V('bookshelf')); plan.fill(ox + 8, y, oz + row, ox + 10, y + 3 + r.int(2), oz + row, V('bookshelf')); }
        plan.fill(ox + 1, y, oz + 1, ox + 1, y + 4, oz + 4, V('bookshelf'));
        if (r() < 0.65) plan.chest(ox + 10, y, oz + 10, 'archive');
        plan.set(ox + 6, y + 5, oz + 6, V('lantern', 8));
      } else if (kind === 2) { // reading room
        plan.set(ox + 6, y, oz + 6, V('lectern')); plan.fill(ox + 3, y, oz + 3, ox + 4, y, oz + 3, V('oak_slab', 1)); plan.set(ox + 3, y + 1, oz + 3, V('torch'));
        plan.tablet(ox + 2, y, oz + 10, LORE.archive, 'Archivist’s Note'); plan.chest(ox + 10, y, oz + 2, 'archive');
      } else { // a wing something has nested in
        plan.spawner(ox + 6, y + 1, oz + 6, r() < 0.5 ? 'rattlebones' : 'gloamling'); plan.chest(ox + 2, y, oz + 2, 'archive');
        for (let k = 0; k < 14; k++) plan.set(ox + 1 + r.int(11), y + r.int(5), oz + 1 + r.int(11), V('cobweb'), 1);
      }
      plan.set(ox + 1, y + 3, oz + 6, V('torch', 1)); plan.set(ox + cell - 2, y + 3, oz + 6, V('torch', 0));
    }
    // the gate hall: the Pale Gate stands on a dais before three relic sockets
    plan.fill(x - 5, y - 1, z - 5, x + 5, y - 1, z + 5, V('pale_bricks'));
    plan.fill(x - 4, y, z - 4, x + 4, y, z - 2, V('pale_bricks'));
    plan.fill(x - 3, y + 1, z - 4, x + 3, y + 7, z - 4, V('pale_pillar'));
    plan.fill(x - 2, y + 2, z - 4, x + 2, y + 6, z - 4, 0);
    plan.set(x, y + 8, z - 4, V('void_crystal')); plan.set(x - 3, y + 8, z - 4, V('lantern')); plan.set(x + 3, y + 8, z - 4, V('lantern'));
    const sockets = [];
    for (let k = 0; k < 3; k++) { const sx = x - 3 + k * 3; plan.set(sx, y, z + 2, V('pale_pillar')); plan.set(sx, y + 1, z + 2, V('relic_socket')); sockets.push([sx, y + 1, z + 2]); }
    plan.tile(x, y + 1, z - 4, 'pale_gate', { sockets, frame: [x - 2, y + 2, z - 4, x + 2, y + 6, z - 4], open: false });
    plan.tablet(x + 4, y, z + 4, 'Set the Heartwood, the Tidepearl and the Crown Ember in their places, and the Reach will open.', 'The Last Shelf');
    for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { plan.fill(x + a, y, z + b, x + a, y + 9, z + b, V('pale_pillar')); plan.set(x + a, y + 4, z + b + (b > 0 ? -1 : 1), V('torch', b > 0 ? 4 : 5)); }
    // a long stair from the surface into the north-west corner room
    const ex = x - half + 6, ez = z - half + 2, topY = Math.max(SEA + 1, gen.column2D(ex, ez - (gen.column2D(ex, ez).ih - y)).ih);
    const run = topY - y;
    for (let k = 0; k <= run; k++) {
      const sy = y + k, sz = ez - k;
      plan.fill(ex - 2, sy - 1, sz, ex + 2, sy - 1, sz, V('stone_bricks'));
      plan.fill(ex - 2, sy, sz, ex - 2, sy + 4, sz, brick(), 2); plan.fill(ex + 2, sy, sz, ex + 2, sy + 4, sz, brick(), 2);
      plan.fill(ex - 1, sy, sz, ex + 1, sy + 3, sz, 0);
      plan.fill(ex - 1, sy + 4, sz, ex + 1, sy + 4, sz, V('stone_bricks'), 2);
      if (k > 0) for (let q = -1; q <= 1; q++) plan.set(ex + q, sy - 1, sz, V('stone_brick_stairs', 4));
      if (k % 7 === 3) plan.set(ex - 1, sy + 2, sz, V('torch', 1));
    }
    const gz = ez - run;
    for (const s of [-3, 3]) { plan.fill(ex + s, topY, gz, ex + s, topY + 5, gz, V('chiseled_stone')); plan.set(ex + s, topY + 6, gz, V('lantern')); }
    plan.fill(ex - 3, topY + 5, gz, ex + 3, topY + 5, gz, V('stone_bricks'));
    plan.reserve(ex - 5, gz - 5, ex + 5, gz + 8);
    plan.info.entrance = [ex, topY + 1, gz - 1];
    plan.ent(x + 0.5, y + 0.2, z + 6.5, 'archive_marker', { arena: [x, y, z] });
    return plan;
  }
  // ---- the Pale Reach ----------------------------------------------------------------------------------
  function planSovereignIsle(gen, x, y, z, r) {
    const plan = new Plan('sovereign_isle', 0, y, 0);
    const spires = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * 6.283 + 0.26, px = Math.round(Math.cos(a) * 50), pz = Math.round(Math.sin(a) * 50), s = gen.paleShape(px, pz), gy = s ? s[0] : 64, H = 22;
      plan.disc(px, gy, pz, 5, V('pale_bricks'));
      for (let q = -6; q < 0; q++) plan.disc(px, gy + q, pz, Math.max(1, 5 + Math.floor(q / 2)), V('pale_stone'), 1);
      for (let h = 1; h <= H; h++) {
        plan.fill(px - 1, gy + h, pz - 1, px + 1, gy + h, pz + 1, V('pale_pillar'));
        // a spiral stair of ledges climbs each lantern spire
        const sa = h * 0.62, lx = Math.round(Math.cos(sa) * 2.4), lz = Math.round(Math.sin(sa) * 2.4);
        plan.set(px + lx, gy + h, pz + lz, V('pale_brick_slab', 1));
        const lx2 = Math.round(Math.cos(sa - 0.31) * 2.4), lz2 = Math.round(Math.sin(sa - 0.31) * 2.4);
        plan.set(px + lx2, gy + h - 1, pz + lz2, V('pale_brick_slab', 1), 1);
        if (h % 7 === 0) plan.disc(px, gy + h - 1, pz, 2, V('pale_brick_slab', 1), 1);
      }
      plan.disc(px, gy + H + 1, pz, 3, V('pale_bricks'));
      plan.set(px, gy + H + 2, pz, V('spire_core'));
      for (const [ax, az] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { plan.fill(px + ax, gy + H + 2, pz + az, px + ax, gy + H + 4, pz + az, V('pale_pillar')); plan.set(px + ax, gy + H + 5, pz + az, V('void_crystal')); }
      spires.push([px, gy + H + 2, pz]);
    }
    // the arrival platform and broken arches
    const top = (gen.paleShape(0, 28) || [64])[0];
    plan.disc(0, top, 28, 6, V('pale_bricks'));
    plan.fill(-6, top + 1, 22, 6, top + 8, 34, 0);
    plan.disc(0, (gen.paleShape(0, 0) || [64])[0], 0, 9, V('pale_bricks'));
    for (let i = 0; i < 10; i++) { const a = r() * 6.283, d = 18 + r() * 22, px = Math.round(Math.cos(a) * d), pz = Math.round(Math.sin(a) * d), s = gen.paleShape(px, pz); if (!s) continue; const hh = 2 + r.int(9); plan.fill(px, s[0] + 1, pz, px, s[0] + hh, pz, V('pale_pillar')); if (r() < 0.4) plan.fill(px, s[0] + hh, pz, px + 3, s[0] + hh, pz, V('pale_bricks')); }
    plan.ent(0.5, 108, 0.5, 'boss_marker', { boss: 'pale_sovereign', arena: [0, (gen.paleShape(0, 0) || [64])[0], 0], radius: 70, spires });
    plan.info.spires = spires;
    return plan;
  }
  function planPaleRuin(gen, x, y, z, r) {
    const s = gen.paleShape(x, z); if (!s) return null;
    const gy = s[0], plan = new Plan('pale_ruin', x, gy, z);
    plan.disc(x, gy, z, 4, V('pale_bricks'), 2);
    for (let i = 0; i < 5; i++) { const px = x + r.int(11) - 5, pz = z + r.int(11) - 5, hh = 3 + r.int(10); plan.fill(px, gy + 1, pz, px, gy + hh, pz, V('pale_pillar')); if (r() < 0.5) plan.set(px, gy + hh + 1, pz, V('void_crystal')); }
    plan.chest(x, gy + 1, z, 'pale');
    return plan;
  }

  // ---- registry ------------------------------------------------------------------------------------------
  const landOK = (gen, x, z, set) => { const c = gen.column2D(x, z); return set.includes(c.biome) && c.ih > SEA ? c : null; };
  const dryEnough = (gen, x, z, r, frac) => { let n = 0, d = 0; for (let a = -r; a <= r; a += Math.max(3, r >> 2)) for (let b = -r; b <= r; b += Math.max(3, r >> 2)) { n++; if (gen.column2D(x + a, z + b).ih > SEA) d++; } return d / n >= frac; };
  const flatEnough = (gen, x, z, r, tol) => { let lo = 999, hi = -999; for (let a = -r; a <= r; a += r) for (let b = -r; b <= r; b += r) { const h = gen.column2D(x + a, z + b).ih; lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo <= tol; };
  const LAND = () => [BI.plains, BI.flower_meadow, BI.oak_forest, BI.birch_forest, BI.cherry_hills, BI.redwood_taiga, BI.snowy_tundra, BI.savanna, BI.desert, BI.jungle, BI.gloamwood, BI.badlands];
  const GRID = [
    { name: 'village', dim: 0, cell: 26, chance: 0.8, radius: 80, plan(gen, x, z, r) { for (let k = 0; k < 6; k++) { const px = x + r.int(97) - 48, pz = z + r.int(97) - 48, c = gen.column2D(px, pz), st = styleFor(c.biome); if (!st || c.ih < (st === 'mangrove' ? SEA - 2 : SEA + 1) || c.ih > 100) continue; if (st !== 'mangrove' && (!flatEnough(gen, px, pz, 24, 11) || !dryEnough(gen, px, pz, 34, 0.9))) continue; const u = uniques(gen); if (u.village && Math.hypot(u.village.x - px, u.village.z - pz) < 220) return null; return planVillage(gen, px, pz, st, r); } return null; } },
    { name: 'mine', dim: 0, cell: 17, chance: 0.5, radius: 76, plan(gen, x, z, r) { const c = gen.column2D(x, z); const y = Math.min(c.ih - 18, 14 + r.int(26)); return y > -20 ? planMine(gen, x, y, z, r) : null; } },
    { name: 'nest', dim: 0, cell: 7, chance: 0.5, radius: 8, plan(gen, x, z, r) { const c = gen.column2D(x, z); const y = -48 + r.int(Math.max(10, c.ih + 30)); return y < c.ih - 12 ? planNest(gen, x, y, z, r) : null; } },
    { name: 'sand_temple', dim: 0, cell: 20, chance: 0.75, radius: 16, plan(gen, x, z, r) { const c = landOK(gen, x, z, [BI.desert]); return c && flatEnough(gen, x, z, 10, 9) ? planSandTemple(gen, x, c.ih, z, r) : null; } },
    { name: 'jungle_temple', dim: 0, cell: 20, chance: 0.75, radius: 14, plan(gen, x, z, r) { const c = landOK(gen, x, z, [BI.jungle]); return c && flatEnough(gen, x, z, 7, 9) ? planJungleTemple(gen, x, c.ih, z, r) : null; } },
    { name: 'shipwreck', dim: 0, cell: 14, chance: 0.5, radius: 14, plan(gen, x, z, r) { const c = gen.column2D(x, z); if (![BI.warm_ocean, BI.cold_ocean, BI.deep_ocean, BI.beach].includes(c.biome)) return null; return planShipwreck(gen, x, c.ih, z, r); } },
    { name: 'ocean_ruin', dim: 0, cell: 12, chance: 0.45, radius: 16, plan(gen, x, z, r) { const c = gen.column2D(x, z); if (![BI.warm_ocean, BI.cold_ocean, BI.deep_ocean].includes(c.biome) || c.ih > SEA - 6) return null; return planOceanRuin(gen, x, c.ih, z, r); } },
    { name: 'raider_camp', dim: 0, cell: 27, chance: 0.55, radius: 18, plan(gen, x, z, r) { const c = landOK(gen, x, z, [BI.plains, BI.savanna, BI.redwood_taiga, BI.oak_forest, BI.birch_forest, BI.snowy_tundra]); return c && flatEnough(gen, x, z, 12, 8) && Math.hypot(x, z) > 220 ? planRaiderCamp(gen, x, c.ih, z, r) : null; } },
    { name: 'hag_hut', dim: 0, cell: 11, chance: 0.7, radius: 8, plan(gen, x, z, r) { const c = gen.column2D(x, z); return c.biome === BI.mangrove_swamp ? planHagHut(gen, x, c.ih, z, r) : null; } },
    { name: 'shrine', dim: 0, cell: 15, chance: 0.55, radius: 8, plan(gen, x, z, r) { const c = landOK(gen, x, z, LAND()); return c && c.ih < 150 && flatEnough(gen, x, z, 4, 4) ? planShrine(gen, x, c.ih, z, r) : null; } },
    { name: 'pale_ruin', dim: 2, cell: 9, chance: 0.5, radius: 10, plan(gen, x, z, r) { return Math.hypot(x, z) > 540 ? planPaleRuin(gen, x, 0, z, r) : null; } },
  ];
  // one-of-a-kind places, positioned from the seed so they are always reachable
  const uniqueCache = new Map();
  function uniques(gen) {
    const key = gen.seed + ':' + gen.dim;
    let u = uniqueCache.get(key);
    if (u) return u;
    u = {}; uniqueCache.set(key, u);
    const r = PH.rng(gen.seed ^ 0x1a11);
    if (gen.dim === 0) {
      const spawn = gen.findSpawn();
      // a first village a short walk from where the player wakes
      for (let rad = 70; rad < 1400 && !u.village; rad += 22) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + rad, x = Math.round(spawn.x + Math.cos(a) * rad), z = Math.round(spawn.z + Math.sin(a) * rad), c = gen.column2D(x, z), st = styleFor(c.biome); if (st && st !== 'mangrove' && c.ih > SEA + 1 && c.ih < 86 && flatEnough(gen, x, z, 26, 8) && flatEnough(gen, x, z, 12, 5) && dryEnough(gen, x, z, 34, 0.93)) { u.village = { x, z, style: st }; break; } }
      const biomeSpot = (b, minD) => { const a = r() * 6.283; const f = gen.findBiome(b, Math.round(Math.cos(a) * minD), Math.round(Math.sin(a) * minD), 7000, 40); return f; };
      const gw = biomeSpot(BI.gloamwood, 420);
      if (gw) u.matriarch_lair = { x: gw.x, z: gw.z, y: Math.max(SEA + 1, gen.column2D(gw.x, gw.z).ih) };
      const wo = biomeSpot(BI.warm_ocean, 380);
      if (wo) { let best = wo; for (let k = 0; k < 40; k++) { const x = wo.x + r.int(240) - 120, z = wo.z + r.int(240) - 120, c = gen.column2D(x, z); if (c.biome === BI.warm_ocean && c.ih < gen.column2D(best.x, best.z).ih) best = { x, z }; } u.tyrant_lair = { x: best.x, z: best.z, y: Math.min(SEA - 17, Math.max(20, gen.column2D(best.x, best.z).ih)) }; }
      const ca = r() * 6.283; u.colossus_lair = { x: Math.round(Math.cos(ca) * 360), z: Math.round(Math.sin(ca) * 360), y: -42 };
      const aa = ca + 2.4; u.sunken_archive = { x: Math.round(Math.cos(aa) * 720), z: Math.round(Math.sin(aa) * 720), y: 4 };
    } else if (gen.dim === 1) u.cinder_citadel = { x: Math.round((r() - 0.5) * 80) + 112, z: Math.round((r() - 0.5) * 80) - 104, y: 46 };
    else u.sovereign_isle = { x: 0, z: 0, y: 64 };
    return u;
  }
  const UNIQUE = {
    first_village: { dim: 0, key: 'village', radius: 80, make: (gen, p, r) => planVillage(gen, p.x, p.z, p.style, r) },
    matriarch_lair: { dim: 0, key: 'matriarch_lair', radius: 28, make: (gen, p, r) => planMatriarchLair(gen, p.x, p.y, p.z, r) },
    tyrant_lair: { dim: 0, key: 'tyrant_lair', radius: 26, make: (gen, p, r) => planTyrantLair(gen, p.x, p.y, p.z, r) },
    colossus_lair: { dim: 0, key: 'colossus_lair', radius: 30, make: (gen, p, r) => planColossusLair(gen, p.x, p.y, p.z, r) },
    sunken_archive: { dim: 0, key: 'sunken_archive', radius: 110, make: (gen, p, r) => planArchive(gen, p.x, p.y, p.z, r) },
    cinder_citadel: { dim: 1, key: 'cinder_citadel', radius: 42, make: (gen, p, r) => planCitadel(gen, p.x, p.y, p.z, r) },
    sovereign_isle: { dim: 2, key: 'sovereign_isle', radius: 76, make: (gen, p, r) => planSovereignIsle(gen, p.x, p.y, p.z, r) },
  };
  const planCache = new Map();
  function uniquePlan(gen, name) {
    const def = UNIQUE[name]; if (def.dim !== gen.dim) return null;
    const key = gen.seed + ':U:' + name;
    if (planCache.has(key)) return planCache.get(key);
    planCache.set(key, null);
    const pos = uniques(gen)[def.key];
    const plan = pos ? def.make(gen, pos, PH.rng(PH.hashStr(name) ^ gen.seed)) : null;
    if (plan) plan.finish();
    planCache.set(key, plan);
    return plan;
  }
  function gridPlan(gen, type, gx, gz) {
    const key = gen.seed + ':' + type.name + ':' + gx + ':' + gz;
    if (planCache.has(key)) return planCache.get(key);
    const r = PH.rng(PH.hashI(gen.seed ^ PH.hashStr(type.name), gx, 0, gz));
    let plan = null;
    if (r() < type.chance) {
      const span = type.cell * 16, margin = Math.min(Math.floor(span / 3), 48);
      const x = gx * span + margin + r.int(Math.max(1, span - margin * 2)), z = gz * span + margin + r.int(Math.max(1, span - margin * 2));
      plan = type.plan(gen, x, z, r);
      if (plan) plan.finish();
    }
    if (planCache.size > 900) planCache.delete(planCache.keys().next().value);
    planCache.set(key, plan);
    return plan;
  }
  function forEachPlan(gen, x0, z0, x1, z1, fn) {
    for (const t of GRID) {
      if (t.dim !== gen.dim) continue;
      const span = t.cell * 16;
      for (let gz = Math.floor((z0 - t.radius) / span); gz <= Math.floor((z1 + t.radius) / span); gz++) for (let gx = Math.floor((x0 - t.radius) / span); gx <= Math.floor((x1 + t.radius) / span); gx++) {
        const p = gridPlan(gen, t, gx, gz);
        if (p && p.max[0] >= x0 && p.min[0] <= x1 && p.max[1] >= z0 && p.min[1] <= z1) fn(p);
      }
    }
    const u = uniques(gen);
    for (const name in UNIQUE) {
      const d = UNIQUE[name]; if (d.dim !== gen.dim) continue;
      const pos = u[d.key]; if (!pos) continue;
      // cheap distance test before building the plan
      const reach = d.radius + (name === 'sunken_archive' ? 90 : 0);
      if (pos.x + reach < x0 || pos.x - reach > x1 || pos.z + reach < z0 || pos.z - reach > z1) continue;
      const p = uniquePlan(gen, name);
      if (p && p.max[0] >= x0 && p.min[0] <= x1 && p.max[1] >= z0 && p.min[1] <= z1) fn(p);
    }
  }
  PH.applyStructures = function (gen, P) { forEachPlan(gen, P.x0, P.z0, P.x0 + 15, P.z0 + 15, (p) => p.apply(P)); };
  PH.structureBlocks = function (gen, x, z) {
    let hit = false;
    forEachPlan(gen, x - 2, z - 2, x + 2, z + 2, (p) => { if (!hit) for (const k of p.keep) if (x >= k[0] && x <= k[2] && z >= k[1] && z <= k[3]) { hit = true; break; } });
    return hit;
  };
  const NAMES = ['village', 'mine', 'sand_temple', 'jungle_temple', 'shipwreck', 'ocean_ruin', 'nest', 'raider_camp', 'hag_hut', 'shrine', 'matriarch_lair', 'colossus_lair', 'tyrant_lair', 'cinder_citadel', 'sunken_archive', 'sovereign_isle', 'pale_ruin'];
  const baseMake = PH.makeGen;
  PH.makeGen = function (seed, dim) {
    const gen = baseMake(seed, dim);
    gen.structureNames = () => NAMES.slice();
    gen.uniques = () => uniques(gen);
    gen.structurePlan = (name, x, z) => {
      if (UNIQUE[name]) return uniquePlan(gen, name);
      const hit = gen.locate('structure', name, x, z);
      return hit ? hit.plan : null;
    };
    // nearest instance of a structure type
    gen.locate = function (kind, name, ox, oz) {
      if (UNIQUE[name]) { const d = UNIQUE[name]; if (d.dim !== gen.dim) return null; const pos = uniques(gen)[d.key]; if (!pos) return null; const p = uniquePlan(gen, name); if (!p) return null; const e = p.info.entrance; return e ? { x: e[0], y: e[1], z: e[2], centre: [p.x, p.y, p.z], plan: p } : { x: p.x, y: p.y + 2, z: p.z, plan: p }; }
      const t = GRID.find(g => g.name === name && g.dim === gen.dim); if (!t) return null;
      const span = t.cell * 16, cx = Math.floor(ox / span), cz = Math.floor(oz / span);
      let best = null;
      if (name === 'village') { const first = uniquePlan(gen, 'first_village'); if (first) best = { x: first.x, y: first.y + 2, z: first.z, plan: first, d: Math.hypot(first.x - ox, first.z - oz) }; }
      for (let rad = 0; rad <= 14; rad++) {
        for (let gz = cz - rad; gz <= cz + rad; gz++) for (let gx = cx - rad; gx <= cx + rad; gx++) {
          if (Math.max(Math.abs(gx - cx), Math.abs(gz - cz)) !== rad) continue;
          const p = gridPlan(gen, t, gx, gz); if (!p) continue;
          const d = Math.hypot(p.x - ox, p.z - oz); if (!best || d < best.d) best = { x: p.x, y: p.y + 2, z: p.z, plan: p, d };
        }
        if (best && best.d < rad * span) break;
      }
      return best;
    };
    return gen;
  };
})();
