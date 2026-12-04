// ---------------------------------------------------------------- THE PROGRAM
// Every typed line lives here. Each is executed at its Enter with new Function against a `world` object.
// The picture reads only the values that execution produces (see useValue / assertProgram).
const FPS = 60;
const DURATION = 60;

const PROGRAM = [
  { code: 'let there = light',      type: [0.10, 0.85], enter: 1.00 },
  { code: 'sea.wind = 40',          type: [3.40, 3.85], enter: 5.00 },
  { code: 'moon.distance = 18000',  type: [8.60, 9.70], enter: 11.00,
    edit: { first: 'moon.distance = 384400', select: [9.95, 10.15], from: 16, over: [10.30, 10.75], text: '18000' } },
  { code: 'camera.speed = 11200',   type: [16.90, 17.80], enter: 19.00 },
  { code: 'sun.mass *= 30',         type: [25.10, 25.75], enter: 27.00 },
  { code: 'time.scale = 1e15',      type: [33.20, 34.00], enter: 35.00 },
  { code: 'view.width = 1e26',      type: [39.30, 40.10], enter: 41.00 },
  { code: 'collapse()',             type: [43.70, 44.15], enter: 45.00 },
];
// Typed after the collapse; never executed.
const FINALE = {
  lines: ["I'm Sonnet.", 'What should we make next?'],
  type: [49.00, 51.90],
  erase: [56.40, 58.40],
  slideIn: [48.40, 48.90],
  slideBack: [58.50, 59.00],
};

function makeWorld(now) {
  const rec = { ignited: null, collapsed: null };
  const world = {
    sea: { wind: 3 },              // m/s at 10 m, a nearly calm dawn
    moon: { distance: 384400 },    // km, centre to centre
    camera: { speed: 0 },          // m/s
    sun: { mass: 1 },              // solar masses
    time: { scale: 1 },            // simulated seconds per film second
    view: { width: 1.2e21 },       // metres across the frame
    get light() { rec.ignited = { t: now(), place: 'cursor' }; return rec.ignited; },
    collapse() { rec.collapsed = { t: now() }; },
  };
  return { world, rec };
}

// Execute every line whose Enter is at or before t on a fresh world. Pure function of t.
const _execCache = new Map();
function runProgram(t) {
  let n = 0;
  while (n < PROGRAM.length && PROGRAM[n].enter <= t + 1e-9) n++;
  let hit = _execCache.get(n);
  if (!hit) {
    let clock = 0;
    const { world, rec } = makeWorld(() => clock);
    for (let i = 0; i < n; i++) {
      clock = PROGRAM[i].enter;
      // sloppy-mode `with`: bare names in the typed line resolve against the world
      new Function('world', 'with (world) { ' + PROGRAM[i].code + ' }')(world);
    }
    hit = {
      count: n,
      light: rec.ignited ? rec.ignited.t : null,
      seaWind: world.sea.wind,
      moonDistance: world.moon.distance,
      cameraSpeed: world.camera.speed,
      sunMass: world.sun.mass,
      timeScale: world.time.scale,
      viewWidth: world.view.width,
      collapse: rec.collapsed ? rec.collapsed.t : null,
    };
    Object.freeze(hit);
    _execCache.set(n, hit);
  }
  return hit;
}
// Values after the whole program: used only for planning things that must be baked before their Enter.
const FINAL = () => runProgram(DURATION);

// Every value the picture consumes goes through here so that it can be audited.
let _used = [];
function useValue(t, name) {
  const v = runProgram(t)[name];
  _used.push([t, name, v]);
  return v;
}
function assertProgram(t) {
  const W = runProgram(t);
  const expected = PROGRAM.filter(p => p.enter <= t + 1e-9).length;
  if (W.count !== expected) throw new Error(`program did not run: ${W.count}/${expected} lines at t=${t}`);
  if (t >= PROGRAM[0].enter && W.light === null) throw new Error('program did not run: light never ignited');
  if (t >= 45 && W.collapse === null) throw new Error('program did not run: collapse() missing');
  // independent re-execution, then compare with what the picture used
  const fresh = {};
  for (const [tu, name, v] of _used) {
    let f = fresh[tu];
    if (!f) {
      const { world, rec } = makeWorld(() => 0);
      for (const p of PROGRAM) if (p.enter <= tu + 1e-9) new Function('world', 'with (world) { ' + p.code + ' }')(world);
      f = fresh[tu] = {
        light: rec.ignited ? PROGRAM[0].enter : null, seaWind: world.sea.wind, moonDistance: world.moon.distance,
        cameraSpeed: world.camera.speed, sunMass: world.sun.mass, timeScale: world.time.scale, viewWidth: world.view.width,
        collapse: rec.collapsed ? PROGRAM[7].enter : null,
      };
    }
    if (f[name] !== v) throw new Error(`picture used ${name}=${v} at t=${tu}, program produced ${f[name]}`);
  }
  _used = [];
}

// ---------------------------------------------------------------- physics computed from the typed values
const PHYS = {
  G: 6.674e-11,
  R: 6371000,           // planet radius, m
  muE: 3.986004e14,     // planet GM
  rhoE: 5514, rhoM: 3344,
  massRatio: 0.0123,    // Moon / planet
  Rm: 1737400,          // Moon radius, m
  AU: 1.496e11,
  Rsun: 6.957e8,
  kpc: 3.0857e19,
  Myr: 3.156e13,
};
PHYS.roche = 2.44 * PHYS.R * Math.cbrt(PHYS.rhoE / PHYS.rhoM); // fluid Roche limit, m
// equilibrium tide amplitude (m) for a Moon at distance d (m)
PHYS.tide = d => PHYS.massRatio * Math.pow(PHYS.R / d, 3) * PHYS.R;
PHYS.star = mass => {
  const L = Math.pow(mass, 3.5), R = Math.pow(mass, 0.8), T = 5772 * Math.pow(L / (R * R), 0.25);
  return { L, R, T, collapses: mass > 8 };
};

// ---------------------------------------------------------------- typing events (picture and key clicks share these)
function typingSchedule(text, t0, t1, seed) {
  const rng = mulberry32(seed);
  const w = [];
  for (let i = 0; i < text.length; i++) w.push((text[i] === ' ' ? 1.5 : 1) * (0.7 + 0.6 * rng()));
  const total = w.slice(1).reduce((a, b) => a + b, 0) || 1;
  const out = [];
  let acc = 0;
  for (let i = 0; i < text.length; i++) {
    if (i > 0) acc += w[i];
    out.push(t0 + (t1 - t0) * (acc / total));
  }
  return out;
}
const TYPING = (() => {
  const lines = PROGRAM.map((p, i) => {
    const first = p.edit ? p.edit.first : p.code;
    const l = { text: first, times: typingSchedule(first, p.type[0], p.type[1], 101 + i), enter: p.enter };
    if (p.edit) {
      l.edit = p.edit;
      l.overTimes = typingSchedule(p.edit.text, p.edit.over[0], p.edit.over[1], 201);
      const edited = p.edit.first.slice(0, p.edit.from) + p.edit.text;
      if (edited !== p.code) throw new Error('live edit does not produce the program line: ' + edited);
    }
    return l;
  });
  const fin = FINALE.lines.join('\n');
  const finTimes = typingSchedule(fin, FINALE.type[0], FINALE.type[1], 909);
  const eraseTimes = typingSchedule(fin, FINALE.erase[0], FINALE.erase[1], 910); // eraseTimes[k] removes one char
  return { lines, finale: { text: fin, times: finTimes, eraseTimes } };
})();

// Sound events generated from the same strings.
function keyEvents() {
  const ev = [];
  TYPING.lines.forEach(l => {
    for (let i = 0; i < l.text.length; i++) ev.push({ t: l.times[i], kind: l.text[i] === ' ' ? 'space' : 'key', ch: l.text[i] });
    if (l.edit) {
      ev.push({ t: l.edit.select[0], kind: 'select' });
      for (let i = 0; i < l.edit.text.length; i++) ev.push({ t: l.overTimes[i], kind: 'key', ch: l.edit.text[i] });
    }
    ev.push({ t: l.enter, kind: 'enter' });
  });
  const f = TYPING.finale;
  for (let i = 0; i < f.text.length; i++) ev.push({ t: f.times[i], kind: f.text[i] === '\n' ? 'enter' : (f.text[i] === ' ' ? 'space' : 'key'), ch: f.text[i] });
  for (let i = 0; i < f.text.length; i++) ev.push({ t: f.eraseTimes[i], kind: 'back' });
  return ev.sort((a, b) => a.t - b.t);
}
