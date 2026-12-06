// What can be heard, and from where. Voices are continuous sounds (a loop plus a gain, pan
// and low-pass that follow the listener); their places come from the same layouts, water
// bodies, particle effects and moving figures that are on screen. Read-only on the world.
import { CORE_POS, TAN_HALF } from '../config.js';
import { sat, smooth, clamp, lerp } from '../lib/math.js';
import { FX } from '../render/fx.js';
import { CAVITIES } from '../world/cavities.js';
import * as J from '../layout/japan.js';
import * as E from '../layout/egypt.js';
import * as I from '../layout/iceland.js';
import * as B from '../layout/brazil.js';
import * as U from '../layout/usa.js';
import * as N from '../layout/india.js';
import * as A from '../layout/australia.js';
import * as K from '../layout/kenya.js';
import { toWorld } from './listener.js';

const tmp = [0, 0, 0];
const h = { g: 0, pan: 0, cut: 0, d: 0 };

export class SoundScene {
  constructor(world) {
    this.world = world;
    this.terrain = world.terrain;
    this.voices = [];
    this.build();
  }

  ground(w, x, z, dy = 1.5) {
    return [x, this.terrain.height(w, x, z) + dy, z];
  }

  voice(def) {
    const v = { level: 1, send: 0.08, rate: 1, offset: (this.voices.length * 2.713) % 5, ...def };
    this.voices.push(v);
    return v;
  }

  // a slice-wide bed: follows the country weights, thins with height, dulls down in the gaps
  bed(w, loop, level, extra = {}) {
    return this.voice({
      id: `bed:${w}:${loop}`, w, loop, level, bus: 'bed', send: 0.05, ...extra,
      mix: (L, t, o) => {
        o.g = L.weights[w] * L.alt * (1 - 0.55 * L.below) * (1 - 0.72 * L.core);
        o.pan = 0;
        o.cut = lerp(clamp(2500 + 17000 * L.alt * 1.6, 2500, 19000), 800, L.below);
      },
    });
  }

  // sound from fixed places in a wedge: list of [x, y, z]
  points(w, loop, list, ref, level, extra = {}) {
    const { far = ref * 20, id = `pt:${w}:${loop}:${this.voices.length}`, through = false } = extra;
    return this.voice({
      id, w, loop, level, bus: 'src', ...extra,
      mix: (L, t, o) => {
        let best = 0, sum = 0, pan = 0, cut = 700;
        for (const p of list) {
          if (w >= 0) toWorld(w, p[0], p[1], p[2], L.off, tmp);
          else { tmp[0] = p[0]; tmp[1] = p[1]; tmp[2] = p[2]; }
          L.hear(tmp[0], tmp[1], tmp[2], ref, h, far);
          if (h.g <= 0) continue;
          const k = h.g * h.g * h.g;
          sum += k;
          pan += k * h.pan;
          if (h.g > best) { best = h.g; cut = h.cut; }
        }
        o.g = best * (through ? 1 : (1 - 0.45 * L.below) * (1 - 0.6 * L.core));
        o.pan = sum > 0 ? pan / sum : 0;
        o.cut = cut;
      },
    });
  }

  // sound from things that move: at(t) gives a list of [x, y, z, strength] in wedge-local metres
  moving(w, loop, at, ref, level, extra = {}) {
    const { far = ref * 20 } = extra;
    return this.voice({
      id: `mv:${w}:${loop}:${this.voices.length}`, w, loop, level, bus: 'src', ...extra,
      mix: (L, t, o) => {
        let power = 0, pan = 0, cut = 0, sum = 0;
        for (const p of at(t, L)) {
          toWorld(w, p[0], p[1], p[2], L.off, tmp);
          L.hear(tmp[0], tmp[1], tmp[2], ref, h, far);
          if (h.g <= 0) continue;
          const g = h.g * (p[3] ?? 1);
          power += g * g;
          sum += g * g;
          pan += g * g * h.pan;
          cut += g * g * h.cut;
        }
        o.g = Math.min(1.25, Math.sqrt(power)) * (1 - 0.45 * L.below) * (1 - 0.6 * L.core);
        o.pan = sum > 0 ? pan / sum : 0;
        o.cut = sum > 0 ? cut / sum : 700;
      },
    });
  }

  // moving figures of the given kinds in one wedge, straight from the life system
  movers(w, test) {
    const list = this.world.life.movers.filter((m) => m.ctx.i === w && test(m.name));
    const o = {};
    return {
      count: list.length,
      at: (t, L) => {
        const out = [];
        for (const m of list) {
          if (m.type === 2) {
            o.phase = null; o.act = null; o.hidden = false;
            m.pose(t, o);
            if (o.hidden) continue;
          } else m.path.at(m.s0 + m.speed * t, o, m.lane);
          out.push([o.x, o.y + 1.2, o.z, 1]);
        }
        return out;
      },
    };
  }

  fromMovers(w, loop, test, ref, level, extra = {}) {
    const m = this.movers(w, test);
    if (m.count) this.moving(w, loop, m.at, ref, level, { ...extra, count: m.count });
  }

  // emitters of a particle effect, found in the scene: wedge-local centres
  effects(w, type) {
    const out = [];
    this.world.wedges[w].group.traverse((o) => {
      if (o.name !== 'fx-' + type) return;
      const a = o.geometry.getAttribute('aOrigin');
      const seen = new Set();
      for (let i = 0; i < a.count; i++) {
        const p = [a.getX(i), a.getY(i), a.getZ(i)];
        const key = p.map((v) => Math.round(v / 3)).join();
        if (!seen.has(key)) { seen.add(key); out.push(p); }
      }
    });
    return out;
  }

  line(w, line, every, dy = 0.5, x0 = -1e9, x1 = 1e9) {
    const out = [];
    for (let i = 0; i < line.pts.length; i++) {
      if (i && Math.floor(line.s[i] / every) === Math.floor(line.s[i - 1] / every)) continue;
      const p = line.pts[i];
      if (p[0] < x0 || p[0] > x1) continue;
      out.push([p[0], (p.length > 2 ? p[2] : this.terrain.height(w, p[0], p[1])) + dy, p[1]]);
    }
    return out;
  }

  boats(w, ref, level, extra = {}) {
    const list = this.world.water.boats.filter((b) => b.w === w);
    if (!list.length) return;
    this.moving(w, extra.loop || 'boat', (t) => list.map((b) => {
      const p = b.pose(t);
      return [p.x, p.y + 1, p.z, sat(0.25 + (p.speed || 0) / 6) * sat(b.halfLen / 5 + 0.3)];
    }), ref, level, extra);
  }

  build() {
    const road = (n) => /^v:(car|hatch|suv|taxi|bus|camper|rv|farmtractor|tractor|trailer|rickshaw|safari|truck|jeep|van|ute|pickup|lorry)/.test(n);
    const G = (w, x, z, dy) => this.ground(w, x, z, dy);

    // ---- falls over the rim and the sky above everything --------------------------------
    for (const { w, run } of this.world.water.rimRuns || []) {
      const pts = [];
      for (let i = 4; i < run.length; i += 22) pts.push([run[i].x + run[i].nx * 10, run[i].level - 60, run[i].z + run[i].nz * 10]);
      if (pts.length) this.points(w, 'fall', pts, 110, 0.55, { send: 0.18, far: 6500, rate: 0.82 });
    }
    this.voice({
      id: 'sky', loop: 'windSky', level: 0.75, bus: 'bed', send: 0.1,
      mix: (L, t, o) => { o.g = 0.14 + 0.86 * L.sky * (1 - 0.5 * L.core); o.pan = 0; o.cut = 1600 + 4000 * L.sky; },
    });
    // the rush of the camera's own speed, brighter the faster it goes
    this.voice({
      id: 'rush', loop: 'air', level: 1.15, bus: 'motion', send: 0.04,
      mix: (L, t, o) => {
        const near = sat(L.speed / (Math.max(0, L.height) + 55) / 4.5);
        const k = Math.max(smooth(110, 850, L.speed), 0.75 * near * smooth(40, 160, L.speed));
        o.g = Math.pow(k, 1.35);
        o.pan = 0;
        o.cut = 260 + Math.min(L.speed, 900) * 2.4;
      },
    });

    // ---- the core -----------------------------------------------------------------------
    const core = (loop, level, near, far, cut0, cut1, extra = {}) => this.voice({
      id: 'core:' + loop, loop, level, bus: 'src', send: 0.22, ...extra,
      mix: (L, t, o) => {
        const g = smooth(far, near, L.coreDist);
        this.corePan(L, o);
        o.g = g * g;
        o.cut = lerp(cut0, cut1, g);
      },
    });
    core('rumble', 1.3, 240, 3200, 300, 2400);
    core('lava', 1.0, 250, 1100, 800, 9000);
    core('fire', 0.55, 220, 800, 2000, 12000, { rate: 0.8 });

    // ---- Japan --------------------------------------------------------------------------
    this.bed(0, 'windSoft', 0.42);
    this.bed(0, 'leaves', 0.26);
    this.points(0, 'frogs', [[540, -200], [540, 130], [660, -110], [660, 170], [590, 30]].map(([x, z]) => G(0, x, z, 0.5)), 46, 0.5);
    this.points(0, 'stream', [[610, -40], [700, 90]].map(([x, z]) => G(0, x, z, 0.3)), 22, 0.22);
    this.points(0, 'murmur', [G(0, 880, -40), G(0, 920, 70), [J.STATION.x, J.VIADUCT.y, 0]], 52, 0.5);
    this.points(0, 'lap', [[J.LAKE.x - 60, J.LAKE.level, J.LAKE.z + 70], [J.LAKE.x - 95, J.LAKE.level, J.LAKE.z], [J.LAKE.x, J.LAKE.level, J.LAKE.z + 95]], 55, 0.48);
    this.points(0, 'river', this.line(0, J.river, 70), 28, 0.42);
    this.points(0, 'stream', this.line(0, J.stream, 45), 20, 0.62, { rate: 1.08 });
    this.points(0, 'leaves', [G(0, J.BAMBOO.x - 20, J.BAMBOO.z - 10, 8), G(0, J.BAMBOO.x + 15, J.BAMBOO.z - 30, 8)], 40, 0.65, { rate: 0.85 });
    this.points(0, 'steam', [G(0, J.ONSEN.x, J.ONSEN.z, 1)], 20, 0.18);
    this.points(0, 'stream', [G(0, J.ONSEN.x + 8, J.ONSEN.z - 6, 1)], 18, 0.3);
    this.points(0, 'windCold', [[J.FUJI.x - 180, 190, J.FUJI.z]], 190, 0.3, { far: 1900 });
    this.fromMovers(0, 'train', (n) => n.startsWith('v:bullet'), 48, 1.15, { send: 0.12 });
    this.fromMovers(0, 'engine', road, 14, 0.42);
    this.boats(0, 14, 0.35, { loop: 'lap', rate: 1.3 });

    // ---- Egypt --------------------------------------------------------------------------
    this.bed(1, 'windSand', 0.62);
    this.points(1, 'lap', this.line(1, E.nile, 90, 0.3), 42, 0.62);
    this.points(1, 'river', this.line(1, E.nile, 140, 0.3), 36, 0.16, { rate: 0.7 });
    this.points(1, 'murmur', [G(1, E.MARKET.x, E.MARKET.z), G(1, E.VILLAGE.x, E.VILLAGE.z + 20)], 44, 0.6, { rate: 0.94 });
    this.points(1, 'murmur', [G(1, E.TOURIST_PARK.x, E.TOURIST_PARK.z)], 30, 0.26, { rate: 1.05 });
    this.points(1, 'cricket', [G(1, 640, 60), G(1, 900, -230), G(1, 720, -140)], 40, 0.16);
    this.fromMovers(1, 'jingle', (n) => n === 'a:camel', 30, 0.55);
    this.fromMovers(1, 'engine', road, 14, 0.32);
    this.boats(1, 20, 0.5, { loop: 'lap', rate: 1.25 });

    // ---- Iceland ------------------------------------------------------------------------
    this.bed(2, 'windCold', 0.66);
    this.bed(2, 'grass', 0.12);
    const fallX = this.world.water.fallsList.find((f) => f.w === 2 && f.drop < 100);
    const lipX = fallX ? fallX.lip[0][0] : 1186;
    this.points(2, 'fall', [[lipX + 5, 52, I.FALL.z], [lipX + 8, 24, I.FALL.z], [lipX + 9, 11, I.FALL.z]], 52, 1.5, { send: 0.2, id: 'iceland-fall' });
    this.points(2, 'rapids', [[lipX + 14, 9, I.FALL.z + 4]], 36, 0.55);
    this.points(2, 'steam', [[I.GEYSER.x, I.GEYSER.y + 1, I.GEYSER.z]], 18, 0.16);
    const shore = [];
    for (let x = 1210; x <= 2120; x += 70) {
      const z = I.coast(x);
      if (Math.abs(z) < x * TAN_HALF - 5) shore.push([x, I.SEA, z + 6]);
    }
    this.points(2, 'shingle', shore, 62, 1.0);
    this.points(2, 'river', this.line(2, I.fallRiver, 60), 24, 0.5);
    this.points(2, 'river', this.line(2, I.lowRiver, 60), 24, 0.4, { rate: 0.9 });
    this.points(2, 'lap', [[I.LAGOON.x, I.LAGOON.level, I.LAGOON.z], [I.HARBOUR.x, I.SEA, I.HARBOUR.z + 20]], 34, 0.42);
    this.boats(2, 26, 0.55);

    // ---- Brazil -------------------------------------------------------------------------
    this.bed(3, 'cicada', 0.2);
    this.bed(3, 'leaves', 0.22);
    this.bed(3, 'windSoft', 0.24);
    const beach = this.line(3, B.beachLine, 75, 0.5);
    this.points(3, 'surf', beach.map(([x, , z]) => [x, B.SEA + 1, z + 4]), 64, 1.05);
    this.points(3, 'murmur', beach.map(([x, y, z]) => [x, y + 2, z - 22]), 36, 0.42, { rate: 1.06 });
    this.points(3, 'traffic', [980, 1140, 1300, 1460].map((x) => G(3, x, -30, 6)), 95, 0.62);
    this.points(3, 'murmur', [G(3, B.FAVELA.x, B.FAVELA.z + 60, 8), G(3, 1180, -60, 4)], 70, 0.3, { rate: 0.97 });
    this.points(3, 'samba', [G(3, B.FAVELA.x - 30, B.FAVELA.z + 90, 6), G(3, 1100, 40, 3)], 62, 0.42, { send: 0.2 });
    this.points(3, 'cricket', [G(3, 760, -240, 4), G(3, 1620, -250, 4), G(3, 700, 60, 4), G(3, 1760, -120, 4)], 60, 0.18);
    this.points(3, 'windCold', [[B.CORCOVADO.x - 30, B.CORCOVADO.h + 15, B.CORCOVADO.z]], 90, 0.9, { far: 900 });
    this.fromMovers(3, 'cable', (n) => n === 'v:cablecar', 20, 0.75);
    this.fromMovers(3, 'engine', road, 14, 0.36);
    this.boats(3, 20, 0.35, { loop: 'lap', rate: 1.1 });

    // ---- United States ------------------------------------------------------------------
    this.bed(4, 'windCanyon', 0.78);
    this.bed(4, 'windSand', 0.16);
    this.points(4, 'rapids', U.RAPIDS.map((r) => [r.x, r.y + 1, r.z]), 46, 1.0, { send: 0.3 });
    this.points(4, 'river', this.line(4, U.colorado, 85, 0.5), 34, 0.55, { send: 0.22 });
    const camp = this.effects(4, 'flame');
    if (camp.length) this.points(4, 'fire', camp, 11, 0.7);
    this.points(4, 'cricket', [[1560, -150, 80], [1450, -175, 30]], 30, 0.14);
    this.points(4, 'murmur', [G(4, U.LODGE.x, U.LODGE.z), G(4, U.OVERLOOK.x, U.OVERLOOK.z)], 26, 0.16);
    this.fromMovers(4, 'jingle', (n) => n === 'a:donkey', 20, 0.4, { rate: 0.85 });
    this.fromMovers(4, 'engine', road, 14, 0.25);
    this.boats(4, 18, 0.45, { loop: 'lap', rate: 1.15 });

    // ---- India --------------------------------------------------------------------------
    this.bed(5, 'windSoft', 0.24);
    this.bed(5, 'leaves', 0.18);
    this.bed(5, 'murmur', 0.13, { rate: 0.92 });
    this.points(5, 'murmur', this.line(5, N.bazaarStreet, 90, 2), 40, 0.82);
    this.points(5, 'murmur', this.line(5, N.mainRoad, 110, 2), 34, 0.4, { rate: 1.08 });
    this.points(5, 'traffic', [G(5, 1120, 0, 3), G(5, 1280, 40, 3)], 55, 0.4);
    this.points(5, 'stream', [1590, 1660, 1695, 1735, 1800].map((x) => [x, N.POOL.level + 0.2, 0]), 12, 0.24, { rate: 0.8 });
    this.points(5, 'murmur', [[1865, 14, 0], [N.GATE.x, 10, 0]], 24, 0.2, { rate: 1.12 });
    this.points(5, 'river', this.line(5, N.yamuna, 120, 0.4), 40, 0.3, { rate: 0.75 });
    this.points(5, 'cricket', [G(5, 640, 150, 2), G(5, 700, -200, 2)], 40, 0.2);
    this.fromMovers(5, 'engine', road, 12, 0.4, { rate: 1.35 });

    // ---- Australia ----------------------------------------------------------------------
    this.bed(6, 'windSand', 0.3);
    this.bed(6, 'windSoft', 0.22);
    this.points(6, 'cicada', [G(6, 800, -60, 4), G(6, 700, 200, 4), G(6, 920, 120, 4), G(6, 640, -190, 4)], 70, 0.34);
    const quay = [];
    for (let x = 1520; x <= 2040; x += 90) {
      for (const f of [A.shoreCity, A.shoreNorth]) {
        const z = f(x);
        if (Math.abs(z) < x * TAN_HALF) quay.push([x, A.SEA + 0.5, z]);
      }
    }
    this.points(6, 'lap', quay.concat([[A.OPERA.x - 90, 2, A.OPERA.z], [A.QUAY.x + 10, 2, -60]]), 44, 0.72);
    this.points(6, 'traffic', [1300, 1420].flatMap((x) => [G(6, x, -90, 8), G(6, x, 120, 8)]), 80, 0.7, { rate: 1.05 });
    this.points(6, 'murmur', [[A.QUAY.x - 8, 6, -60], [A.OPERA.x - 100, 12, A.OPERA.z]], 36, 0.44);
    this.points(6, 'traffic', [1650, 1800, 1950].map((x) => [x, A.BRIDGE.deck + 2, A.BRIDGE.z]), 40, 0.34, { rate: 1.2 });
    this.points(6, 'windCanyon', [[A.ULURU.x + 150, 40, A.ULURU.z]], 120, 0.5, { far: 900 });
    const fires6 = this.effects(6, 'flame');
    if (fires6.length) this.points(6, 'fire', fires6, 10, 0.6);
    this.fromMovers(6, 'metro', (n) => n === 'v:metro', 32, 0.85);
    this.fromMovers(6, 'engine', road, 14, 0.32);
    this.boats(6, 34, 0.72);

    // ---- Kenya --------------------------------------------------------------------------
    this.bed(7, 'windGrass', 0.5);
    this.bed(7, 'cricket', 0.2);
    this.bed(7, 'grass', 0.16);
    this.points(7, 'river', this.line(7, K.mara, 75, 0.4), 28, 0.46);
    this.points(7, 'rapids', [[K.CROSSING.x - 6, K.CROSSING.y + 0.5, K.CROSSING.z], [K.CROSSING.x + 10, K.CROSSING.y + 0.5, K.CROSSING.z]], 40, 0.75, { rate: 1.1 });
    this.points(7, 'lap', [[K.HIPPO_POOL.x, K.HIPPO_POOL.y + 0.4, K.HIPPO_POOL.z], [K.WATERHOLE.x, K.WATERHOLE.level + 0.4, K.WATERHOLE.z]], 26, 0.4);
    this.points(7, 'murmur', [G(7, K.VILLAGE.x, K.VILLAGE.z)], 28, 0.24, { rate: 1.1 });
    this.points(7, 'hooves', [[K.CROSSING.x - 40, 8, K.CROSSING.z - 14], [K.CROSSING.x + 40, 8, K.CROSSING.z + 26]], 36, 0.8);
    this.fromMovers(7, 'hooves', (n) => n === 'a:wildebeest' || n === 'a:zebra', 15, 0.5, { rate: 1.12 });
    this.fromMovers(7, 'engine', road, 15, 0.45, { rate: 0.8 });

    // the balloon's burner roars exactly when its flame stands up
    const burner = (t) => smooth(0.55, 0.75, Math.sin(t * 0.9 + 2.1) * 0.5 + 0.5 + Math.sin(t * 2.3 + 1) * 0.12);
    this.voice({
      id: 'burner', w: 7, loop: 'rapids', level: 1.0, bus: 'src', send: 0.1, rate: 1.6,
      mix: (L, t, o) => {
        toWorld(7, 1438 + Math.sin((t - 85) * 0.021) * 26, 28 + Math.sin(t * 0.13) * 1.2, 128 + Math.sin((t - 85) * 0.017) * 38, L.off, tmp);
        L.hear(tmp[0], tmp[1], tmp[2], 24, h, 520);
        o.g = h.g * burner(t);
        o.pan = h.pan;
        o.cut = Math.min(h.cut, 3800);
      },
    });

    // ---- what is buried in the cut faces ------------------------------------------------
    const chamber = (c) => {
      const z = (c.face === 'B' ? 1 : -1) * (c.x * TAN_HALF - 3);
      return [c.x, c.y, z];
    };
    const secret = (w, loop, p, ref, level, extra = {}) => this.points(w, loop, [p], ref, level, { through: true, far: ref * 9, send: 0.45, bus: 'src', ...extra });
    const cav = (w) => chamber(CAVITIES.find((c) => c.w === w));
    secret(0, 'steam', cav(0), 22, 0.28, { rate: 0.7 });
    secret(0, 'lap', cav(0), 22, 0.5, { rate: 1.3 });
    secret(1, 'drips', cav(1), 24, 0.7);
    secret(1, 'fire', cav(1), 14, 0.3, { rate: 0.9 });
    secret(2, 'drips', cav(2), 22, 0.45, { rate: 0.8 });
    secret(2, 'lava', cav(2), 24, 0.55, { rate: 1.15 });
    secret(4, 'drips', cav(4), 18, 0.22, { rate: 0.65 });
    secret(5, 'drips', cav(5), 24, 0.8, { rate: 0.9 });
    secret(7, 'drips', cav(7), 18, 0.3, { rate: 0.55 });
    secret(3, 'underwater', [B.REEF.x, -14, B.REEF.x * TAN_HALF - 8], 52, 1.1, { send: 0.25 });
    secret(6, 'underwater', [1822, -14, -(1822 * TAN_HALF) + 8], 52, 1.1, { send: 0.25, rate: 0.85 });
  }

  // the core sits at the middle of the disc: pan towards it
  corePan(L, o) {
    L.hear(CORE_POS[0], CORE_POS[1], CORE_POS[2], 400, h, 1e5);
    o.pan = h.pan * 0.6;
  }

  // times at which the eruption cycle of the geyser begins
  geyserTimes(duration) {
    const list = this.effects(2, 'geyserCore');
    if (!list.length) return { times: [], at: [I.GEYSER.x, I.GEYSER.y, I.GEYSER.z] };
    const at = list[0], F = FX.geyserCore;
    let first = (F.phase - at[0] * 0.13) % F.cycle;
    if (first < 0) first += F.cycle;
    const times = [];
    for (let t = first - F.cycle; t < duration; t += F.cycle) times.push(t);
    return { times, at };
  }
}
