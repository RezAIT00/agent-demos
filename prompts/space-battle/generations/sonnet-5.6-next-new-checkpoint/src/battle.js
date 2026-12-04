// ---------------------------------------------------------------------------
// battle.js — builds the fleets and effect pools, scripts every weapon and
// explosion once from a seeded generator, then poses any instant on demand.
// ---------------------------------------------------------------------------
const SHIELD_R = { ark: V3(760, 390, 660), lancer: V3(185, 66, 82), dread: V3(1480, 300, 430), escort: V3(205, 66, 82) };
const C_KHARR_HOT = [1.0, 0.55, 0.2], C_VEYL = [0.25, 0.75, 1.0], C_WHITE = [1.0, 0.95, 0.9];

// ray p0 + v*t against an ellipsoid at xf with radii R: returns {t, dir} or null
function hitEllipsoid(p0, v, xf, R) {
  const iq = xf.q.clone().invert();
  const o = p0.clone().sub(xf.p).applyQuaternion(iq).divide(R);
  const d = v.clone().applyQuaternion(iq).divide(R);
  const a = d.dot(d), b = o.dot(d), c = o.dot(o) - 1;
  const h = b * b - a * c;
  if (h < 0) return null;
  const t = (-b - Math.sqrt(h)) / a;
  if (t < 0) return null;
  return { t, dir: o.addScaledVector(d, t).normalize() };
}
const targetXf = (kind, i, t) => (kind === 'ark' ? arkXf(t) : kind === 'lancer' ? lancerXf(i, t) : kind === 'dread' ? dreadXf(t) : escortXf(i, t));
const shieldKey = (kind, i) => (kind === 'ark' || kind === 'dread' ? kind : kind + i);

class Battle {
  constructor(engine, opts = {}) {
    this.engine = engine;
    const tick = (m) => { if (opts.progress) opts.progress(m); };
    tick('forging the Kharr fleet');
    this.dread = buildDreadnought(11);
    this.escorts = [1, 2, 3, 4, 5].map((s) => buildEscort(s * 7 + 1));
    this.talons = [];
    for (let i = 0; i < TALON_COUNT; i++) this.talons.push(buildTalon(i));
    tick('growing the Veyl fleet');
    this.ark = buildArk();
    this.lancers = [0, 1, 2, 3, 4, 5].map((i) => buildLancer(i + 1));
    this.glaives = [];
    for (let i = 0; i < 36; i++) this.glaives.push(buildGlaive(i, i === 0));
    this.ships = [this.dread, ...this.escorts, ...this.talons, this.ark, ...this.lancers, ...this.glaives];
    for (const s of this.ships) engine.register(s.group);

    tick('weapons and effects');
    this.shields = {
      ark: makeVeylShield(engine, SHIELD_R.ark),
      dread: makeKharrShield(engine, SHIELD_R.dread),
    };
    for (let i = 0; i < 6; i++) this.shields['lancer' + i] = makeVeylShield(engine, SHIELD_R.lancer);
    for (let i = 0; i < 5; i++) this.shields['escort' + i] = makeKharrShield(engine, SHIELD_R.escort);
    this.glow = new GlowBatch(14000);
    engine.register(this.glow.mesh);
    this.volumes = new VolumePool(engine, 30);
    this.beams = new BeamPool(engine, 36);
    this.plumes = new PlumeField(320);
    engine.register(this.plumes.mesh);
    engine.register(this.plumes.haze);
    this.drive = new DriveRings(engine, 220);
    this.swarm = new Swarm(engine, opts.swarmCount || 52000);
    this.lensDisc = makeLensDisc(engine);
    this.debrisPlate = new DebrisField(engine, 'kharr', 'plate', 700, 0.04);
    this.debrisNacre = new DebrisField(engine, 'veyl', 'nacre', 500, 0.05);
    this.debrisIce = new DebrisField(engine, 'rock', 'ice', 700, 0.05);
    this.clouds = [];

    tick('choreographing');
    this.slugs = []; this.missiles = []; this.lances = []; this.explosions = []; this.muzzles = [];
    this.hits = {};
    this.scars = new Map();
    this.fireTimes = new Map();
    this._events();
    tick('ring ice');
    const fleetClouds = this.clouds.length;
    this._chase();
    this.clouds.forEach((c, i) => { c.sector = i < fleetClouds ? 'fleet' : 'chase'; });
    for (const c of this.clouds) engine.register(c.build());
    this._lightsTmp = V3();
  }

  cloud() {
    const c = new ParticleCloud();
    this.clouds.push(c);
    return c;
  }
  addHit(kind, i, dir, t) {
    const k = shieldKey(kind, i);
    (this.hits[k] || (this.hits[k] = [])).push({ dir, t });
  }
  addScar(ship, local, r, t) {
    let list = this.scars.get(ship);
    if (!list) this.scars.set(ship, (list = []));
    list.push({ local, r, t });
  }
  explode(o) {
    const e = Object.assign({ v: V3(), r: 20, temp: 5200, dur: 1.4, seed: hashI(this.explosions.length, 17) * 7, light: 1, shock: false, soot: 0.35 }, o);
    this.explosions.push(e);
    return e;
  }

  // ===================================================================== events
  _events() {
    const rng = makeRng(0xbadc0de);
    const sparks = this.cloud();
    const tracers = this.cloud();
    this.sparks = sparks;

    // ---------- railgun broadsides ----------
    const dreadTurrets = this.dread.turrets;
    const fireSlug = (t0, shooterKind, si, turret, tk, ti, hitProb = 0.84, size = 1, rg = rng) => {
      const sx = shooterKind === 'dread' ? dreadXf(t0) : escortXf(si, t0);
      const base = toWorld(sx, turret.pos);
      const n = dirWorld(sx, turret.n);
      const tx0 = targetXf(tk, ti, t0 + 1.4);
      const R = SHIELD_R[tk];
      const aim = toWorld(tx0, V3(rg.range(-0.6, 0.6) * R.x, rg.range(-0.6, 0.6) * R.y, rg.range(-0.6, 0.6) * R.z));
      if (rg.f() > hitProb) aim.add(rg.sphere().multiplyScalar(rg.range(1.2, 2.6) * R.y + 100));
      let dir = aim.clone().sub(base).normalize();
      if (dir.dot(n) < 0.015) return false;
      const muzzle = base.clone().addScaledVector(n, 6.2 * turret.scale).addScaledVector(dir, 27 * turret.scale);
      const speed = rg.range(3300, 3900);
      const v = dir.clone().multiplyScalar(speed);
      const approx = muzzle.distanceTo(tx0.p) / speed;
      const h = hitEllipsoid(muzzle, v, targetXf(tk, ti, t0 + approx), R);
      const life = h ? h.t : rg.range(2.4, 3.2);
      this.slugs.push({ t0, p0: muzzle, v, life, size });
      if (h) {
        this.addHit(tk, ti, h.dir, t0 + life);
        const ip = muzzle.clone().addScaledVector(v, life);
        sparks.burst(rg, { p: ip, t0: t0 + life, count: 26, speed: 260, life: 0.8, size: 0.9, heat: 4200, dir: dir.clone().negate(), spread: 0.9 });
      }
      this.muzzles.push({ t: t0, p: muzzle, dir, size: 5.5 * turret.scale * size, color: [1.0, 0.62, 0.25] });
      const key = shooterKind + (si ?? '') + ':' + turret.id;
      let ft = this.fireTimes.get(key);
      if (!ft) this.fireTimes.set(key, (ft = []));
      ft.push(t0);
      return true;
    };
    const volley = (t0, t1, perSecond, shooters, targets) => {
      let t = t0;
      while (t < t1) {
        for (let tries = 0; tries < 12; tries++) {
          const sk = rng.pick(shooters);
          const [kind, si] = sk;
          const list = kind === 'dread' ? dreadTurrets : this.escorts[si].turrets;
          const turret = rng.pick(list);
          const tg = rng.pick(targets);
          if (kind === 'dread' && tg[0] !== 'dread' && fireSlug(t, kind, si, turret, tg[0], tg[1], 0.84, turret.scale > 1.2 ? 1.5 : 1)) break;
          if (kind === 'escort' && fireSlug(t, kind, si, turret, tg[0], tg[1], 0.8, 0.7)) break;
        }
        t += rng.range(0.5, 1.5) / perSecond;
      }
    };
    const veylAll = [['lancer', 0], ['lancer', 1], ['lancer', 2], ['lancer', 4], ['ark'], ['ark'], ['lancer', 5], ['lancer', 3]];
    const kharrAll = [['dread'], ['dread'], ['dread'], ['dread'], ['escort', 0], ['escort', 2], ['escort', 4]];
    volley(13.55, 14.3, 38, kharrAll, veylAll);
    volley(14.3, 18, 17, kharrAll, veylAll);
    volley(18, 21, 7, kharrAll, veylAll);
    volley(34, 38, 6, kharrAll, veylAll);
    volley(38, 43, 7, kharrAll, veylAll);
    volley(43, 46.6, 5, [['escort', 0], ['escort', 1], ['escort', 2], ['escort', 4]], veylAll);

    // ---------- missiles ----------
    const launchSites = [];
    for (let i = 0; i < 60; i++) launchSites.push(V3(-420 + (i % 15) * 34, i % 2 ? 96 : 92, (i % 4 < 2 ? 1 : -1) * (46 + (i % 3) * 9)));
    let site = 0;
    const missile = (arrive, tk, ti, from = 'dread', si = 0, opt = {}) => {
      const rg = opt.rng || rng;
      const seed = 900 + this.missiles.length * 13;
      const R = SHIELD_R[tk];
      const local = opt.local || V3(rg.range(-0.55, 0.55) * R.x, rg.range(-0.4, 0.7) * R.y, rg.range(0.2, 0.9) * R.z * (rg.f() < 0.75 ? 1 : -1));
      const ls = launchSites[site++ % launchSites.length];
      const run = (t0) => {
        const sx = from === 'dread' ? dreadXf(t0) : escortXf(si, t0);
        const p0 = toWorld(sx, from === 'dread' ? ls : V3(rg.range(-60, 60), 34, rg.range(-20, 20)));
        const v0 = dirWorld(sx, V3(0.25, 1, ls.z > 0 ? 0.35 : -0.35)).normalize().multiplyScalar(90);
        return { r: flyMissile(p0, v0, (tf) => toWorld(targetXf(tk, ti, Math.max(t0 + tf, 11.5)), local), seed), t0 };
      };
      const first = run(arrive - 6);
      const { r, t0 } = run(arrive - first.r.T);
      const m = { t0, path: r.path, life: r.T, seed };
      const swatted = opt.swat && rg.f() < opt.swat;
      if (swatted) m.life = r.T * rg.range(0.62, 0.9);
      this.missiles.push(m);
      const end = pathAt(m.path, m.life);
      const tEnd = t0 + m.life;
      const vEnd = pathAt(m.path, m.life).sub(pathAt(m.path, m.life - 0.05)).multiplyScalar(20);
      if (swatted) {
        this.explode({ t: tEnd, p: end, v: vEnd.multiplyScalar(0.35), r: 11, temp: 4300, dur: 0.9, light: 0.35 });
        sparks.burst(rg, { p: end, t0: tEnd, count: 60, speed: 220, life: 0.9, size: 0.5, carry: vEnd });
      } else if (!opt.leak) {
        const txf = targetXf(tk, ti, tEnd);
        const h = hitEllipsoid(pathAt(m.path, m.life - 0.4), pathAt(m.path, m.life).sub(pathAt(m.path, m.life - 0.4)), txf, R);
        let ip = end, dir = null;
        if (h) { dir = h.dir; ip = toWorld(txf, dir.clone().multiply(R)); m.life = Math.min(m.life, m.life - 0.4 + 0.4 * h.t); } else dir = end.clone().sub(txf.p).applyQuaternion(txf.q.clone().invert()).divide(R).normalize();
        this.addHit(tk, ti, dir, t0 + m.life);
        const out = ip.clone().sub(txf.p).normalize();
        this.explode({ t: t0 + m.life, p: ip.clone().addScaledVector(out, 6), v: out.clone().multiplyScalar(14), r: opt.big ? 24 : 15, temp: 4800, dur: 1.0, light: 0.6 });
        sparks.burst(rg, { p: ip, t0: t0 + m.life, count: 90, speed: 300, life: 1.0, size: 0.55, dir: out, spread: 0.9 });
      } else {
        const txf = targetXf(tk, ti, tEnd);
        this.explode({ t: tEnd, p: end, v: V3(), r: 26, temp: 5800, dur: 1.5, light: 1.3, shock: true });
        sparks.burst(rg, { p: end, t0: tEnd, count: 600, speed: 190, life: 1.7, size: 0.42, heat: 3900 });
        this.debrisNacre.burst(rg, { p: end, t0: tEnd, count: 140, speed: 75, minSpeed: 8, size: 2.2, radius: 5, dir: end.clone().sub(txf.p).normalize(), spread: 0.8 });
        sparks.burst(rg, { p: end, t0: tEnd, count: 700, speed: 60, life: 3.5, size: 0.2, mode: PM.ICE, color: [0.8, 0.9, 1.0], intensity: 1.6, radius: 8 });
        const ship = tk === 'ark' ? this.ark : this.lancers[ti];
        this.addScar(ship, end.clone().sub(txf.p).applyQuaternion(txf.q.clone().invert()), 11, tEnd);
      }
      return m;
    };
    // opening ripple
    for (let i = 0; i < 34; i++) missile(18.9 + rng.range(-2.4, 0.2) + i * 0.01, rng.pick(['lancer', 'lancer', 'ark']), rng.pick([1, 2, 4, 5]), i % 4 === 3 ? 'escort' : 'dread', i % 5, { swat: 0.3 });
    // the salvo that Lancer 0 takes in shot 5, and the one that gets through
    for (let i = 0; i < 15; i++) {
      missile(18.28 + i * 0.1 + rng.range(-0.03, 0.03), 'lancer', 0, 'dread', 0, { local: V3(rng.range(-0.8, 0.6) * 185, rng.range(-0.5, 0.8) * 66, rng.range(0.5, 1) * 82) });
    }
    this.leaker = missile(19.82, 'lancer', 0, 'dread', 0, { leak: true, local: V3(25, 12, 24) });
    for (let i = 0; i < 20; i++) missile(36 + rng.range(0, 9), rng.pick(['lancer', 'ark']), rng.pick([2, 3, 4, 5]), 'escort', i % 5, { swat: 0.35 });

    // ---------- lance beams ----------
    const emitterOf = (kind, i, t) => {
      const ship = kind === 'ark' ? this.ark : this.lancers[i];
      return toWorld(targetXf(kind, i, t), ship.emitter);
    };
    this.emitterOf = emitterOf;
    const lance = (t0, dur, sk, si, tk, ti, local, opt = {}) => {
      const L = { t0, t1: t0 + dur, sk, si, tk, ti, local, shielded: opt.shielded ?? true, radius: sk === 'ark' ? 7 : 3.6, seed: this.lances.length * 0.37, gain: opt.gain ?? 1 };
      const rg = opt.rng || rng;
      this.lances.push(L);
      const mid = t0 + 0.05;
      const a = emitterOf(sk, si, mid), txf = targetXf(tk, ti, mid);
      const b = toWorld(txf, local);
      if (L.shielded) {
        const h = hitEllipsoid(a, b.clone().sub(a), txf, SHIELD_R[tk]);
        if (h) for (let tt = t0 + 0.03; tt < t0 + dur; tt += 0.11) {
          this.addHit(tk, ti, h.dir.clone().add(rg.sphere().multiplyScalar(0.025)).normalize(), tt);
        }
        if (h) sparks.burst(rg, { p: a.clone().lerp(b, h.t), t0: t0 + 0.03, spreadTime: dur, count: 110, speed: 280, life: 0.7, size: 0.6, mode: PM.PLASMA, color: [1.0, 0.55, 0.15], intensity: 9, dir: a.clone().sub(b).normalize(), spread: 0.9 });
      } else {
        const out = a.clone().sub(b).normalize();
        sparks.burst(rg, { p: b, t0, spreadTime: dur, count: 340, speed: 190, life: 1.4, size: 0.65, dir: out, spread: 0.8, heat: 3600 });
        const ship = tk === 'dread' ? this.dread : this.escorts[ti];
        this.addScar(ship, local.clone(), tk === 'dread' ? 24 : 9, t0 + 0.05);
        this.explode({ t: t0 + dur * 0.5, p: b.clone().addScaledVector(out, 8), v: out.multiplyScalar(20), r: tk === 'dread' ? 34 : 16, temp: 4600, dur: 1.5, light: 0.8 });
      }
    };
    const dreadPoint = () => V3(rng.range(-700, 950), rng.range(10, 70), rng.range(60, 150));
    const escPoint = () => V3(rng.range(-100, 100), rng.range(-10, 20), rng.range(10, 30));
    const bt = [
      [13.85, 0.75, 'lancer', 2, 'dread'], [14.25, 0.6, 'lancer', 0, 'escort', 3], [14.7, 1.1, 'ark', 0, 'dread'], [15.3, 0.6, 'lancer', 4, 'dread'],
      [15.7, 0.7, 'lancer', 3, 'escort', 4], [16.1, 0.8, 'lancer', 1, 'escort', 0], [16.55, 0.7, 'lancer', 5, 'dread'], [16.9, 0.9, 'ark', 0, 'escort', 2],
      [17.35, 0.7, 'lancer', 2, 'dread'], [18.7, 0.7, 'lancer', 3, 'dread'], [19.9, 0.6, 'lancer', 1, 'escort', 4], [35.2, 0.6, 'lancer', 2, 'dread'],
      [38.4, 0.7, 'lancer', 4, 'dread'], [39.6, 0.8, 'lancer', 2, 'escort', 0], [41.2, 0.7, 'lancer', 1, 'dread'], [43.5, 0.8, 'lancer', 3, 'dread'],
      [44.6, 0.9, 'lancer', 0, 'dread'], [45.7, 0.8, 'lancer', 5, 'dread'], [46.5, 0.6, 'lancer', 2, 'dread'],
    ];
    for (const [t0, d, sk, si, tk, ti] of bt) {
      lance(t0, d, sk, si, tk, ti || 0, tk === 'dread' ? dreadPoint() : escPoint());
    }
    lance(17.1, 0.7, 'lancer', 4, 'dread', 0, V3(430, 40, 118), { shielded: false });
    lance(44.9, 0.8, 'lancer', 1, 'escort', 1, V3(40, 14, 38), { shielded: false });

    // ---------- point defence and glaive fire ----------
    const stream = (t0, t1, rate, from, toFn, speed, color, intensity, size, flakEvery = 0) => {
      let k = 0;
      for (let t = t0; t < t1; t += 1 / rate) {
        const p0 = from(t);
        const tgt = toFn(t + 0.7);
        const d = tgt.clone().sub(p0);
        const dist = d.length();
        const v = d.multiplyScalar(speed / dist).add(rng.sphere().multiplyScalar(speed * 0.018));
        const life = Math.min(2.2, (dist / speed) * rng.range(0.85, 1.12));
        tracers.add({ p: p0, v, t0: t, life, size, color, intensity, mode: PM.TRACER, streak: 0.016 });
        if (flakEvery && ++k % flakEvery === 0) {
          const fp = p0.clone().addScaledVector(v, life);
          this.explode({ t: t + life, p: fp, r: rng.range(4, 8), temp: 3900, dur: 0.45, light: 0.1, flak: true });
          sparks.burst(rng, { p: fp, t0: t + life, count: 16, speed: 120, life: 0.45, size: 0.35 });
        }
      }
    };
    for (let burst = 0; burst < 74; burst++) {
      const window_ = rng.pick([[13.7, 18], [13.7, 18], [18, 21], [38, 43], [34, 38], [43, 46.5]]);
      const t0 = rng.range(window_[0], window_[1] - 0.5);
      const e = rng.int(0, 5);
      const gl = rng.int(1, 35);
      const from = e === 5
        ? (() => { const l = V3(rng.range(-800, 900), rng.range(60, 100), rng.pick([-1, 1]) * rng.range(70, 160)); return (t) => toWorld(dreadXf(t), l); })()
        : (() => { const l = V3(rng.range(-90, 90), rng.pick([22, -20]), rng.range(-30, 30)); return (t) => toWorld(escortXf(e, t), l); })();
      stream(t0, t0 + rng.range(0.3, 0.8), 34, from, (t) => glaivePos(gl, t), 1500, [1.0, 0.45, 0.1], 11, 0.8, 6);
    }
    for (let burst = 0; burst < 60; burst++) {
      const window_ = rng.pick([[13.8, 18], [13.8, 18], [18, 21], [38, 43], [34, 38]]);
      const t0 = rng.range(window_[0], window_[1] - 0.4);
      const gl = rng.int(1, 35);
      const e = rng.int(0, 4);
      stream(t0, t0 + 0.3, 20, (t) => glaivePos(gl, t), (t) => toWorld(escortXf(e, t), V3(rng.range(-80, 80), 0, 0)), 1900, [0.2, 0.75, 1.0], 9, 0.55);
    }
    for (let burst = 0; burst < 30; burst++) {
      const window_ = rng.pick([[13.8, 18], [18, 21], [38, 43]]);
      const t0 = rng.range(window_[0], window_[1] - 0.4);
      const ta = rng.int(4, TALON_COUNT - 1);
      stream(t0, t0 + 0.35, 24, (t) => talonPos(ta, t), (t) => glaivePos(rng.int(1, 35), t), 1600, [1.0, 0.6, 0.2], 9, 0.5);
    }
    // fighters that die
    const fighterDeath = (t, p, v, veyl) => {
      this.explode({ t, p, v: v.clone().multiplyScalar(0.6), r: 14, temp: 5200, dur: 1.2, light: 0.7, shock: true });
      sparks.burst(rng, { p, t0: t, count: 260, speed: 170, life: 1.4, size: 0.35, carry: v.clone().multiplyScalar(0.7) });
      (veyl ? this.debrisNacre : this.debrisPlate).burst(rng, { p, t0: t, count: 34, speed: 40, size: 1.8, carry: v, radius: 3 });
    };
    GLAIVE_PLAN.forEach((g, i) => {
      if (g.dieAt < 100) fighterDeath(g.dieAt, glaivePos(i, g.dieAt), glaivePos(i, g.dieAt).sub(glaivePos(i, g.dieAt - 0.1)).multiplyScalar(10), true);
    });
    TALON_PLAN.forEach((g, i) => {
      if (g.dieAt < 100) fighterDeath(g.dieAt, talonPos(i, g.dieAt), talonPos(i, g.dieAt).sub(talonPos(i, g.dieAt - 0.1)).multiplyScalar(10), false);
    });

    // ---------- the torpedo of shot 8 ----------
    {
      const lx = lancerXf(1, TORP_T);
      const out = BL(-0.55, 0.25, 0.8).normalize();
      const p = lx.p.clone().addScaledVector(out, 112);
      this.torpedo = { p, out };
      this.explode({ t: TORP_T, p, r: 52, temp: 6200, dur: 2.3, light: 1.5, shock: true, shockV: 520, soot: 0.4, big: true });
      this.explode({ t: TORP_T + 0.06, p: p.clone().add(BL(18, -22, 12)), r: 24, temp: 5200, dur: 1.6, light: 0.4 });
      sparks.burst(rng, { p, t0: TORP_T, count: 2600, speed: 380, speedPow: 0.45, life: 2.6, size: 0.34, heat: 4300 });
      sparks.burst(rng, { p, t0: TORP_T, count: 1500, speed: 150, life: 4, size: 0.2, mode: PM.ICE, color: [0.85, 0.92, 1.0], intensity: 2.2, radius: 20 });
      sparks.burst(rng, { p, t0: TORP_T, count: 220, speed: 230, life: 3, size: 0.9, mode: PM.EMBER, heat: 3300 });
      this.debrisPlate.burst(rng, { p, t0: TORP_T, count: 170, speed: 210, minSpeed: 40, size: 3.2, radius: 12 });
      this.debrisNacre.burst(rng, { p: lx.p.clone().addScaledVector(out, 38), t0: TORP_T + 0.12, count: 90, speed: 90, minSpeed: 20, size: 2.6, radius: 14, dir: out, spread: 0.7 });
      const h = out.clone().applyQuaternion(lx.q.clone().invert()).divide(SHIELD_R.lancer).normalize();
      this.torpedoHit = h;
      for (let i = 0; i < 9; i++) this.addHit('lancer', 1, h.clone().add(rng.sphere().multiplyScalar(0.55)).normalize(), TORP_T - 0.02 + i * 0.012);
      this.shatterAt = { lancer1: TORP_T + 0.07 };
      this.shatterDir = { lancer1: h };
      this.addScar(this.lancers[1], out.clone().applyQuaternion(lx.q.clone().invert()).multiplyScalar(26), 15, TORP_T + 0.2);
      // incoming body of the torpedo
      this.torpedoPath = { t0: TORP_T - 1.4, from: p.clone().add(BL(-1500, 200, 700)), to: p };
    }

    // ---------- the mass driver shot ----------
    {
      const muzzle = toWorld(dreadXf(SHOT_FIRE), this.dread.muzzle);
      const hitXf = arkXf(SHOT_HIT);
      const target = toWorld(hitXf, V3(380, 40, -40));
      const v = target.clone().sub(muzzle).multiplyScalar(1 / (SHOT_HIT - SHOT_FIRE));
      this.heavy = { t0: SHOT_FIRE, p0: muzzle, v, tHit: SHOT_HIT, target };
      const h = hitEllipsoid(muzzle, v, hitXf, SHIELD_R.ark);
      const tShield = h ? SHOT_FIRE + h.t : SHOT_HIT - 0.1;
      const hd = h ? h.dir : V3(1, 0, 0);
      this.heavy.tShield = tShield;
      for (let i = 0; i < 10; i++) this.addHit('ark', 0, hd.clone().add(rng.sphere().multiplyScalar(0.5)).normalize(), tShield + i * 0.016);
      this.shatterAt.ark = tShield + 0.17;
      this.shatterDir.ark = hd;
      const ip = muzzle.clone().addScaledVector(v, tShield - SHOT_FIRE);
      this.heavy.shieldPoint = ip;
      this.explode({ t: tShield, p: ip, r: 90, temp: 7200, dur: 0.9, light: 2.5, shock: true, shockV: 900 });
      sparks.burst(rng, { p: ip, t0: tShield, count: 900, speed: 600, life: 1.6, size: 1.3, mode: PM.PLASMA, color: [0.4, 0.8, 1.0], intensity: 7 });
      this.explode({ t: SHOT_HIT, p: target, v: v.clone().normalize().multiplyScalar(25), r: 80, temp: 5600, dur: 2.2, light: 3, soot: 0.5 });
      sparks.burst(rng, { p: target, t0: SHOT_HIT, count: 1800, speed: 420, life: 2.4, size: 1.0, dir: v.clone().normalize().negate(), spread: 1.1, heat: 4200 });
      this.debrisNacre.burst(rng, { p: target, t0: SHOT_HIT, count: 220, speed: 190, minSpeed: 20, size: 8, radius: 25, dir: v.clone().normalize().negate(), spread: 1.0 });
      this.addScar(this.ark, V3(380, 40, -40), 70, SHOT_HIT);
      this.addScar(this.ark, V3(300, 60, -20), 40, SHOT_HIT + 0.08);
      this.addScar(this.ark, V3(470, 25, -45), 35, SHOT_HIT + 0.04);
      // muzzle exhaust
      sparks.burst(rng, { p: muzzle, t0: SHOT_FIRE, count: 900, speed: 520, life: 0.9, size: 0.8, dir: AXIS, spread: 0.45, heat: 5200 });
    }

    // ---------- Lightfall: the cut, the secondaries, the reactor ----------
    {
      const dxf = (t) => dreadXf(t);
      for (let i = 0; i < 40; i++) {
        const x = 1180 - i * 59 + rng.range(-20, 20);
        const tc = 50.06 + (CUT_START_X - x) / CUT_SPEED;
        const [W, T, B] = profileAt(DREAD_PROFILE, x);
        const t = tc + rng.range(0.12, 0.85);
        const side = rng.f() < 0.72 ? 1 : -1;
        const local = V3(x, rng.range(-B * 0.6, T * 0.9), side * W * rng.range(0.55, 1.02));
        const out = dirWorld(dxf(t), V3(rng.range(-0.2, 0.2), local.y > 0 ? 0.7 : -0.7, side)).normalize();
        const big = rng.f() < 0.2;
        const p = toWorld(dxf(t), local);
        this.explode({ t, p, v: out.clone().multiplyScalar(rng.range(10, 40)), r: big ? rng.range(55, 85) : rng.range(18, 40), temp: rng.range(4300, 5800), dur: big ? 2.6 : 1.6, light: big ? 1.6 : 0.5, shock: big, soot: 0.5 });
        sparks.burst(rng, { p, t0: t, count: big ? 500 : 180, speed: 260, life: 2.8, size: 1.0, dir: out, spread: 0.9 });
        this.debrisPlate.burst(rng, { p, t0: t, count: big ? 26 : 9, speed: 90, minSpeed: 10, size: big ? 13 : 7, radius: 12, dir: out, spread: 0.9 });
      }
      // secondaries still chaining through the hull up to the reactor
      {
        const r2 = makeRng(0x2c0de);
        for (let i = 0; i < 16; i++) {
          const t = 52.0 + i * 0.105 + r2.range(0, 0.08);
          const x = r2.range(-900, 1050) * (1 - i / 34);
          const [W, T] = profileAt(DREAD_PROFILE, x);
          const side = r2.f() < 0.78 ? 1 : -1;
          const local = V3(x, r2.range(-30, T * 0.8), side * W * r2.range(0.75, 1.05));
          const out = dirWorld(dxf(t), V3(r2.range(-0.3, 0.3), local.y > 0 ? 0.8 : -0.8, side)).normalize();
          const p = toWorld(dxf(t), local);
          const r = r2.range(38, 84);
          this.explode({ t, p: p.addScaledVector(out, r * 0.45), v: out.clone().multiplyScalar(r2.range(20, 60)), r, temp: r2.range(4200, 5900), dur: 1.9, light: 1.1, shock: i % 4 === 0, soot: 0.45 });
          sparks.burst(r2, { p, t0: t, count: 240, speed: 240, life: 2.6, size: 1.0, dir: out, spread: 0.8 });
        }
      }
      for (let i = 0; i < 60; i++) {
        const x = rng.range(-1100, 1150);
        const tc = 50.06 + (CUT_START_X - x) / CUT_SPEED;
        const side = rng.f() < 0.7 ? 1 : -1;
        const p = toWorld(dxf(tc + 0.3), V3(x, rng.range(-12, 12), side * profileAt(DREAD_PROFILE, x)[0]));
        const out = dirWorld(dxf(tc), V3(0, rng.range(-0.35, 0.35), side)).normalize();
        // venting atmosphere freezing into glittering ice
        sparks.burst(rng, { p, t0: Math.max(tc + 0.1, SPLIT_T - 0.7), spreadTime: 5.5, count: 150, speed: 55, speedPow: 0.35, minSpeed: 18, life: 9, size: 0.7, mode: PM.ICE, color: [0.82, 0.9, 1.0], intensity: 1.0, dir: out, spread: 0.3 });
      }
      // slag and sparks thrown from the point where the beam is cutting
      for (let i = 0; i < 44; i++) {
        const tc = 50.08 + i * 0.035;
        const x = clamp(CUT_START_X - CUT_SPEED * (tc - 50.06), -1150, 1200);
        for (const side of [1, -1]) {
          const p = toWorld(dxf(tc), V3(x, rng.range(-8, 8), side * profileAt(DREAD_PROFILE, x)[0]));
          const out = dirWorld(dxf(tc), V3(rng.range(0.1, 0.7), rng.range(-0.5, 0.5), side)).normalize();
          sparks.burst(rng, { p, t0: tc, spreadTime: 0.04, count: 46, speed: 340, speedPow: 0.6, minSpeed: 40, life: 2.4, size: 1.6, heat: 3900, dir: out, spread: 0.55 });
        }
      }
      const rp = toWorld(dxf(REACTOR_T), V3(-520, 0, 0));
      this.reactor = { p: rp, t: REACTOR_T };
      this.explode({ t: REACTOR_T, p: rp, r: 260, temp: 7800, dur: 2.9, light: 2.2, soot: 0.3, big: true });
      this.explode({ t: REACTOR_T + 0.12, p: rp.clone().add(BL(140, 40, 30)), r: 150, temp: 6200, dur: 2.4, light: 2 });
      sparks.burst(rng, { p: rp, t0: REACTOR_T, count: 3000, speed: 900, speedPow: 0.4, life: 4, size: 2.2, heat: 4600 });
      this.debrisPlate.burst(rng, { p: rp, t0: REACTOR_T, count: 150, speed: 380, minSpeed: 60, size: 16, radius: 80 });
    }

    // ---------- warp arrivals ----------
    this.warps = [{ t: ARRIVE_ARK, p: arkXf(30).p.clone().copy(BL(5600, 120, -300)), r: 760, pre: 1.25 }];
    for (let i = 0; i < 6; i++) this.warps.push({ t: lancerArrive(i), p: lancerXf(i, lancerArrive(i) + 0.5).p, r: 190, pre: 0.5 });
    GLAIVE_PLAN.forEach((g, i) => { if (i % 3 === 0) this.warps.push({ t: g.ta, p: glaivePos(i, g.ta + 0.2), r: 40, pre: 0.2 }); });

    // aftermath: the wounded hero trails vapour
    this.after = this.cloud();
    {
      for (let i = 0; i < 2600; i++) {
        const t0 = 55 + i * 0.002;
        const xf = this.heroAfterXf(t0);
        const p = toWorld(xf, V3(-1.2, 0.2, 3.4)).add(rng.sphere().multiplyScalar(0.15));
        const v = this.heroAfterXf(t0 + 0.05).p.sub(xf.p).multiplyScalar(20 * 0.35).add(rng.sphere().multiplyScalar(rng.range(0.1, 1.1)));
        this.after.add({ p, v, t0, life: rng.range(1.5, 4), size: rng.range(0.012, 0.05), color: [0.8, 0.88, 1.0], intensity: 1.2, mode: PM.ICE, seed: rng.f() });
      }
    }

    // ---------- the opening salvo, thickened (own generator, so every other beat keeps its timing) ----------
    {
      const sr = makeRng(0x5a170);
      // ripple broadsides: turrets fire in sequence from bow to stern
      const bySide = dreadTurrets.slice().sort((a, b) => b.pos.x - a.pos.x);
      const targets = [['ark'], ['lancer', 0], ['lancer', 2], ['ark'], ['lancer', 4], ['lancer', 1]];
      for (const [tr, gap] of [[13.62, 0.021], [14.78, 0.024], [15.92, 0.022], [17.04, 0.026]]) {
        let k = 0;
        for (const turret of bySide) {
          if (k >= 22) break;
          const tg = targets[k % targets.length];
          if (fireSlug(tr + k * gap + sr.range(0, 0.012), 'dread', undefined, turret, tg[0], tg[1], 0.86, turret.scale > 1.2 ? 1.7 : 1.1, sr)) k++;
        }
        for (const e of [0, 1, 2, 3, 4]) {
          this.escorts[e].turrets.slice(0, 4).forEach((turret, j) => fireSlug(tr + 0.18 + e * 0.07 + j * 0.03, 'escort', e, turret, e % 2 ? 'ark' : 'lancer', e % 2 ? 0 : (e + j) % 6, 0.8, 0.8, sr));
        }
      }
      // a second missile ripple off the dorsal cells
      for (let i = 0; i < 44; i++) {
        missile(17.35 + i * 0.032 + sr.range(-0.2, 0.2), sr.pick(['lancer', 'ark', 'lancer']), sr.pick([1, 2, 3, 4, 5]), i % 5 === 4 ? 'escort' : 'dread', i % 5, { swat: 0.45, rng: sr });
      }
      // more lances answering
      for (const [t0, d, sk, si, tk, ti] of [[14.05, 0.55, 'lancer', 4, 'escort', 0], [14.55, 0.8, 'lancer', 1, 'dread'], [15.0, 0.55, 'lancer', 5, 'escort', 2], [15.55, 0.75, 'lancer', 0, 'dread'], [16.35, 0.5, 'lancer', 3, 'dread'], [17.55, 0.4, 'lancer', 1, 'dread']]) {
        lance(t0, d, sk, si, tk, ti || 0, tk === 'dread' ? V3(sr.range(-700, 950), sr.range(10, 70), sr.range(60, 150)) : V3(sr.range(-100, 100), sr.range(-10, 20), sr.range(10, 30)), { rng: sr, gain: 0.85 });
      }
      // point-defence walls: fans of streams from the forward mounts
      const wall = (from, aimAt, t0, dur, fan, rate) => {
        for (let j = 0; j < fan; j++) {
          const off = V3((j - (fan - 1) / 2) * 190, sr.range(-110, 110), sr.range(-110, 110));
          for (let t = t0 + j * 0.017; t < t0 + dur; t += 1 / rate) {
            const p0 = from(t);
            const v = aimAt(t).add(off).sub(p0);
            const dist = v.length();
            v.multiplyScalar(1750 / dist).add(sr.sphere().multiplyScalar(16));
            tracers.add({ p: p0, v, t0: t, life: sr.range(0.75, 1.25), size: 2.4, color: [1.0, 0.46, 0.09], intensity: 26, mode: PM.TRACER, streak: 0.027 });
          }
        }
      };
      for (let i = 0; i < 13; i++) {
        const e = i % 3 === 2 ? sr.int(0, 4) : -1;
        const l = e < 0 ? V3(sr.range(100, 1000), sr.pick([80, -70]), sr.pick([-1, 1]) * sr.range(70, 140)) : V3(sr.range(-80, 80), sr.pick([24, -20]), sr.range(-26, 26));
        const from = e < 0 ? (t) => toWorld(dreadXf(t), l) : (t) => toWorld(escortXf(e, t), l);
        const li = sr.pick([0, 1, 2, 4, 5]);
        wall(from, () => lancerXf(li, 15.5).p.clone(), 13.7 + i * 0.31 + sr.range(-0.12, 0.12), sr.range(0.45, 0.85), 4, 28);
      }
      // flak: a broken screen of airbursts between the lines
      for (let i = 0; i < 110; i++) {
        const t = sr.range(13.9, 18.0);
        const p = dreadXf(t).p.clone().lerp(lancerXf(sr.pick([0, 1, 2, 4]), t).p, sr.range(0.2, 0.52)).add(sr.sphere().multiplyScalar(sr.range(60, 520)));
        this.explode({ t, p, r: sr.range(9, 17), temp: 3900, dur: sr.range(0.35, 0.6), light: 0.06, flak: true });
        sparks.burst(sr, { p, t0: t, count: 22, speed: 190, life: 0.5, size: 0.75, heat: 4000 });
      }
    }
  }

  // the hero Glaive gliding home past the camera in shot 13
  heroAfterXf(t) {
    const cam = AFTER_CAM;
    const a = t - 56;
    const p = cam.pos.clone().addScaledVector(cam.right, -17 + a * 7.0).addScaledVector(cam.up, -6.2 + a * 1.35).addScaledVector(cam.fwd, 24 + a * 6.6);
    const dir = cam.right.clone().multiplyScalar(7.0).addScaledVector(cam.up, 1.35).addScaledVector(cam.fwd, 6.6).normalize();
    const q = quatLook(dir, cam.up).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), 0.82 - a * 0.065));
    return { p, q };
  }

  // ===================================================================== chase
  _chase() {
    const rng = makeRng(0x1ce);
    const rocks = [];
    const paths = [];
    for (let t = 23.6; t <= 34.6; t += 0.12) paths.push(heroChasePos(t), chaseTalonPos(0, t), chaseTalonPos(1, t));
    const clear = (p, r) => paths.every((q) => q.distanceToSquared(p) > (r + 13) ** 2);
    const add = (pos, r, o = {}) => {
      const rock = Object.assign({ pos, r, axis: rng.sphere(), spin: rng.range(-0.25, 0.25) * Math.min(1, 6 / r), phase: rng.f() * TAU, shape: rng.int(0, 4) }, o);
      rocks.push(rock);
      return rock;
    };
    // dense lane around the flight path
    let guard = 0;
    while (rocks.length < 1750 && guard++ < 40000) {
      const s = rng.range(-300, 3100);
      const rad = 18 + Math.pow(rng.f(), 1.5) * 520;
      const a = rng.f() * TAU;
      const r = 0.5 + Math.pow(rng.f(), 7) * 34 + Math.pow(rng.f(), 2) * 2.8;
      const p = V3().addScaledVector(CH_F, s).addScaledVector(CH_R, Math.cos(a) * rad).add(V3(0, 104 + Math.sin(a) * rad * 0.34, 0));
      if (clear(p, r)) add(p, r);
    }
    // big landmarks that sweep past
    for (const [t, dx, dy, r] of [[24.7, 46, -12, 22], [25.6, -52, 18, 30], [26.5, 38, 24, 18], [27.9, -40, -20, 26], [30.4, 55, 6, 34], [31.7, -60, -10, 24], [33.6, 48, 18, 28]]) {
      const p = heroChasePos(t).addScaledVector(CH_R, dx).add(V3(0, dy, 0));
      if (clear(p, r)) add(p, r);
    }
    for (let i = 0; i < 420; i++) {
      const p = V3().addScaledVector(CH_F, rng.range(-2000, 6000)).addScaledVector(CH_R, rng.range(-2600, 2600)).add(V3(0, 104 + rng.range(-260, 160), 0));
      if (p.clone().sub(heroChasePos(29)).length() > 600) add(p, 8 + Math.pow(rng.f(), 3) * 70);
    }
    // near miss: a boulder beside the hero is blown apart by a tracer
    const nm = heroChasePos(28.9).addScaledVector(CH_R, 21).add(V3(0, 5, 0));
    add(nm, 9.5, { hideAt: 28.86, spin: 0.2 });
    // the boulder that Talon 2 does not clear
    const hit = chaseTalonPos(1, T2_DIE + 0.02).addScaledVector(CH_R, -4);
    add(hit, 11, { spin: 0.1 });
    this.boulders = new BoulderField(this.engine, rocks);

    // ice grains: sparkle everywhere near the path
    const ice = this.cloud();
    for (let i = 0; i < 34000; i++) {
      const s = rng.range(-150, 2800), rad = 3 + Math.pow(rng.f(), 1.4) * 240, a = rng.f() * TAU;
      const p = V3().addScaledVector(CH_F, s).addScaledVector(CH_R, Math.cos(a) * rad).add(V3(0, 104 + Math.sin(a) * rad * 0.4, 0));
      ice.add({ p, v: V3(), t0: 23.0, life: 22, size: rng.range(0.03, 0.14), color: [0.86, 0.9, 1.0], intensity: 0.55, mode: PM.ICE, seed: rng.f() });
    }
    const fx = this.cloud();
    this.chaseFx = fx;
    const boom = (t, p, v, r) => {
      this.explode({ t, p, v: v.clone().multiplyScalar(0.55), r, temp: 5600, dur: 1.35, light: 1.2, shock: true, chase: true });
      fx.burst(rng, { p, t0: t, count: 800, speed: 150, life: 1.7, size: 0.16, carry: v.clone().multiplyScalar(0.65), heat: 4100 });
      fx.burst(rng, { p, t0: t, count: 1400, speed: 45, life: 4, size: 0.08, mode: PM.ICE, color: [0.88, 0.93, 1.0], intensity: 2.5, carry: v.clone().multiplyScalar(0.55), radius: 3 });
      fx.burst(rng, { p, t0: t, count: 90, speed: 70, life: 2.4, size: 0.3, mode: PM.EMBER, carry: v.clone().multiplyScalar(0.6), heat: 3200 });
      this.debrisPlate.burst(rng, { p, t0: t, count: 60, speed: 55, size: 1.5, carry: v.clone().multiplyScalar(0.75), radius: 4, sector: 'chase' });
    };
    // boulder shatter
    fx.burst(rng, { p: nm, t0: 28.86, count: 1800, speed: 40, life: 3, size: 0.1, mode: PM.ICE, color: [0.85, 0.9, 1.0], intensity: 2.2, radius: 7 });
    fx.burst(rng, { p: nm, t0: 28.86, count: 200, speed: 130, life: 0.7, size: 0.12, heat: 4400 });
    this.debrisIce.burst(rng, { p: nm, t0: 28.86, count: 260, speed: 26, minSpeed: 3, size: 1.5, radius: 7, sector: 'chase' });
    // Talon 1: shot down; Talon 2: clips the boulder
    const v1 = chaseTalonXf(0, T1_DIE).v, v2 = chaseTalonXf(1, T2_DIE).v;
    boom(T1_DIE, chaseTalonPos(0, T1_DIE), v1, 11);
    boom(T2_DIE, chaseTalonPos(1, T2_DIE), v2.clone().multiplyScalar(0.5), 9);
    this.debrisIce.burst(rng, { p: chaseTalonPos(1, T2_DIE), t0: T2_DIE, count: 150, speed: 36, minSpeed: 4, size: 1.2, radius: 8, carry: v2.clone().multiplyScalar(0.2), sector: 'chase' });

    // Talon gunfire whipping past the camera; hero returns fire after the flip
    const tr = this.cloud();
    this.chaseShots = [];
    for (const [k, t0, t1] of [[0, 24.35, 25.15], [1, 25.5, 26.2], [0, 26.45, 27.5], [1, 27.8, 28.2], [0, 28.45, 29.1], [1, 29.9, 30.3], [0, 30.2, 30.6], [1, 31.9, 32.4]]) {
      let i = 0;
      for (let t = t0; t < t1; t += 0.065) {
        const xf = chaseTalonXf(k, t);
        const side = i++ % 2 ? 6.4 : -6.4;
        const p = toWorld(xf, V3(6, -1.1, side));
        const aim = heroChasePos(t + 0.09).add(rng.sphere().multiplyScalar(rng.range(6, 15)));
        const v = aim.sub(p).normalize().multiplyScalar(1150).add(xf.v);
        tr.add({ p, v, t0: t, life: 0.65, size: 0.11, color: [1.0, 0.5, 0.12], intensity: 26, mode: PM.TRACER, streak: 0.011 });
        this.chaseShots.push({ t, p });
      }
    }
    // the shot that kills the boulder
    tr.add({ p: chaseTalonPos(0, 28.78), v: nm.clone().sub(chaseTalonPos(0, 28.78)).multiplyScalar(1 / 0.08), t0: 28.78, life: 0.08, size: 0.2, color: [1.0, 0.6, 0.2], intensity: 40, mode: PM.TRACER, streak: 0.012 });
    this.heroBolts = [];
    for (let i = 0; i < 9; i++) {
      const t = 30.3 + i * 0.11;
      const hx = heroChaseXf(t);
      const side = i % 2 ? 1 : -1;
      const p = toWorld(hx, V3(9.4, 0.45, side * 8.2));
      const tgt = chaseTalonPos(0, t + 0.1).add(rng.sphere().multiplyScalar(i > 6 ? 0.8 : 6));
      this.heroBolts.push({ t, dur: 0.075, a: p, b: tgt, side });
      fx.burst(rng, { p: tgt, t0: t + 0.02, count: i > 6 ? 80 : 6, speed: 60, life: 0.5, size: 0.12, heat: 4800 });
    }
  }
}
