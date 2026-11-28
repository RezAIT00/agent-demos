// WP-D1b postcards.js - curated showcase picks found by SCORING real system descriptors (deterministic, pure, Node-testable).
//   buildPostcards(galaxy, { search: 320 }) -> { list: [{ kind, name, systemId, planetIndex, moonIndex?, why, score }], byKind, searched }
// Searches the ~320 systems nearest the home star first (those are reachable in play); any kind still missing is searched galaxy-wide.
export const SHOWCASE_KINDS = ['home', 'ringed', 'lava', 'ice', 'jungle', 'crystal', 'desert', 'redDwarf', 'blueGiant', 'binary-feel'];
const HAB = new Set(['terran', 'ocean', 'jungle']);

function scoreSystem(sys, out, galaxyHome) {
  const st = sys.star, P = sys.planets, ids = new Map(P.map((p, i) => [p.id, i]));
  const ringed = P.some((p) => p.rings);
  const star = `${st.cls}${st.giant ? '-giant' : ''} star ${sys.name} (${st.temperature} K)`;
  const consider = (kind, score, planetIndex, why, extra = {}) => { const b = out[kind]; if (!b || score > b.score) out[kind] = { kind, score: +score.toFixed(3), systemId: sys.id, planetIndex, name: `${P[planetIndex].name} (${sys.name})`, why, ...extra }; };
  P.forEach((p, i) => {
    const atm = !!p.atmosphere, ocean = !!p.ocean, cl = !!p.clouds, R = p.radius / 4e6;
    const moons = P.map((m, j) => ({ m, j })).filter((x) => x.m.kind === 'moon' && x.m.orbit.parent === p.id);
    const aHost = p.kind === 'planet' ? p.orbit.a : P[ids.get(p.orbit.parent)].orbit.a;
    const starAng = st.radius / aHost;                                       // angular radius of the star (rad)
    const glow = 'GKF'.includes(st.cls) ? 0.4 : 0;
    // -- ringed: ringed gas giant, ideally with a habitable moon
    if (p.type === 'gas' && p.rings) {
      const hab = moons.filter((x) => HAB.has(x.m.type) && x.m.atmosphere);
      const habBest = hab.sort((a, b) => b.m.radius - a.m.radius)[0];
      const s = p.rings.opacity * 2 + ((p.rings.outer - p.rings.inner) / p.radius) * 1.5 + moons.length * 0.15 + (habBest ? 6 + habBest.m.radius / 2e6 + (habBest.m.ocean ? 1.5 : 0) : 0) + (moons.some((x) => x.m.atmosphere) ? 1 : 0) + glow + (st.giant ? -1 : 0);
      consider('ringed', s, i, `ringed ${p.subtype || ''} giant ${p.name}, ${moons.length} moons` + (habBest ? `, incl. ${habBest.m.type} moon ${habBest.m.name} (${(habBest.m.radius / 1e3).toFixed(0)} km, atmosphere${habBest.m.ocean ? ' + ocean' : ''})` : '') + ` - ${star}`, { moonIndex: habBest ? habBest.j : null });
    }
    if (p.kind !== 'planet') return;
    const ring = ringed ? 0.8 : 0;
    if (p.type === 'lava') consider('lava', R + (atm ? 1 : 0) + (cl ? 1 : 0) + p.climate.volcanism + Math.min(1.5, starAng * 40) + moons.length * 0.4 + ring + glow, i, `lava world ${p.name} (${(p.radius / 1e3).toFixed(0)} km${cl ? ', ash clouds' : ''}, ${moons.length} moons) - ${star}`);
    if (p.type === 'ice') consider('ice', R + (atm ? 1 : 0) + (cl ? 0.8 : 0) + moons.length * 0.4 + ring * 1.5 + glow, i, `ice world ${p.name} (${(p.radius / 1e3).toFixed(0)} km${atm ? ', thin atmosphere' : ''}${ringed ? ', ringed giant in the sky' : ''}) - ${star}`);
    if (p.type === 'jungle') consider('jungle', R + (ocean ? 1 : 0) + (cl ? 1 : 0) + moons.length * 0.5 + p.climate.life + glow + ring * 0.5, i, `jungle world ${p.name} (${(p.radius / 1e3).toFixed(0)} km, life ${p.climate.life.toFixed(2)}, ${moons.length} moons) - ${star}`);
    if (p.type === 'crystal') consider('crystal', R + (atm ? 1 : 0) + (cl ? 0.8 : 0) + moons.length * 0.4 + ring + glow, i, `crystal world ${p.name} (${(p.radius / 1e3).toFixed(0)} km) - ${star}`);
    if (p.type === 'desert') consider('desert', R + (atm ? 1 : 0) + moons.length * 0.6 + (cl ? 0.5 : 0) + ring * 0.6 + glow, i, `desert world ${p.name} (${(p.radius / 1e3).toFixed(0)} km, ${moons.length} moons) - ${star}`);
    // -- redDwarf: dramatic red light on an atmosphere
    const tau = Math.log2((st.refDist / p.orbit.a) ** 2);
    if (st.cls === 'M' && !st.giant && atm && p.type !== 'gas' && tau > -1.6 && tau < 1.4) consider('redDwarf', 3 + 1 + (ocean ? 1.5 : 0) + (cl ? 1 : 0) + R + p.climate.life + (st.temperature < 3200 ? 0.6 : 0) + moons.length * 0.3, i, `${p.type} world ${p.name} lit red by M-dwarf ${sys.name} (${st.temperature} K)${ocean ? ', oceans' : ''}${cl ? ', clouds' : ''}`);
    // -- blueGiant: hot luminous star, planet with an atmosphere close enough to be washed in blue-white light
    if ((st.cls === 'B' || st.cls === 'O' || st.cls === 'A') && atm && p.type !== 'gas') consider('blueGiant', (st.cls === 'A' ? 1 : 4) + st.luminosity / 60 + (cl ? 1 : 0) + R + Math.min(2, starAng * 80) + moons.length * 0.3, i, `${p.type} world ${p.name} under ${st.cls}-class star ${sys.name} (${st.temperature} K, ${st.luminosity.toFixed(0)} L)`);
    // -- binary-feel: a big close moon AND a big sun in the same sky
    for (const { m, j } of moons) {
      const mAng = m.radius / m.orbit.a;
      const s = Math.min(1.5, mAng / 0.08) + Math.min(1.5, starAng / 0.012) + (atm ? 0.7 : 0) + (ocean ? 0.7 : 0) + (cl ? 0.3 : 0) + (mAng > 0.05 && starAng > 0.006 ? 1 : 0) + glow;
      consider('binary-feel', s, i, `${p.name}: moon ${m.name} spans ${(mAng * 114.6).toFixed(1)} deg, star ${(starAng * 114.6).toFixed(2)} deg across (${st.cls}-class)`, { moonIndex: j });
    }
  });
}

export function buildPostcards(galaxy, opts = {}) {
  const want = opts.search || 320, hp = galaxy.posOf(galaxy.homeId);
  let radius = 40, ids = [];
  for (; radius <= 400; radius += 20) { ids = galaxy.near(hp, radius); if (ids.length >= want) break; }
  ids = ids.slice(0, want);
  const out = {};
  const hs = galaxy.system(galaxy.homeId), hi = hs.homePlanet;
  out.home = { kind: 'home', score: 99, systemId: galaxy.homeId, planetIndex: hi, name: `${hs.planets[hi].name} (${hs.name})`, why: `the garden world: terran, ocean + clouds, a big moon, a ringed giant and an asteroid belt around a G star` };
  for (const id of ids) scoreSystem(galaxy.system(id), out, galaxy.homeId);
  let searched = ids.length;
  const missing = () => SHOWCASE_KINDS.filter((k) => !out[k]);
  if (missing().length) { // widen to the whole galaxy for the kinds that are still empty
    const seen = new Set(ids);
    for (let id = 0; id < galaxy.count && missing().length; id++) { if (seen.has(id)) continue; const tmp = {}; scoreSystem(galaxy.system(id), tmp, galaxy.homeId); searched++; for (const k of missing()) if (tmp[k]) out[k] = tmp[k]; }
  }
  const list = SHOWCASE_KINDS.filter((k) => out[k]).map((k) => out[k]);
  return { list, byKind: out, searched };
}
