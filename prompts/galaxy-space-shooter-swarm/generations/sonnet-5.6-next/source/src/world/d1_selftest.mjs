// WP-D1 self-test. Run:  node src/world/d1_selftest.mjs [seed] [sampleSystems]
// Verifies CONTRACT 4.1 ranges, determinism, JSON-safety, parent links, name uniqueness; prints distributions.
import { createGalaxy } from './galaxy.js';
import { orbitState } from './orbits.js';

const seed = +(process.argv[2] ?? 1337), SAMPLE = +(process.argv[3] ?? 800);
let fails = 0; const failMsgs = new Map();
function fail(msg) { fails++; failMsgs.set(msg, (failMsgs.get(msg) || 0) + 1); }
const inR = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
const isRGB = (c) => Array.isArray(c) && c.length === 3 && c.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0);

function jsonSafe(o, path = '') {
  if (o === undefined) return fail('undefined at ' + path);
  if (o === null) return;
  if (typeof o === 'number') { if (!Number.isFinite(o)) fail('non-finite at ' + path); return; }
  if (typeof o === 'string' || typeof o === 'boolean') return;
  if (ArrayBuffer.isView(o)) return fail('typed array at ' + path);
  if (Array.isArray(o)) { o.forEach((v, i) => jsonSafe(v, path + '[' + i + ']')); return; }
  if (typeof o === 'object') { for (const k in o) jsonSafe(o[k], path + '.' + k); return; }
  fail('bad type at ' + path);
}

let t0 = performance.now();
const gal = createGalaxy(seed, 6000);
console.log(`galaxy: ${gal.count} stars in ${(performance.now() - t0).toFixed(0)} ms, radius ${gal.radiusLy} ly, homeId ${gal.homeId} (${gal.nameOf(gal.homeId)})`);

// names unique
const nm = new Set(); for (let i = 0; i < gal.count; i++) { const n = gal.nameOf(i); if (nm.has(n)) fail('duplicate star name ' + n); nm.add(n); }

// determinism
const g2 = createGalaxy(seed, 6000);
for (let i = 0; i < 6000; i += 61) if (JSON.stringify(gal.system(i)) !== JSON.stringify(g2.system(i))) fail('non-deterministic system ' + i);
if (gal.stars.pos.some((v, i) => v !== g2.stars.pos[i])) fail('non-deterministic positions');

// sample systems
const clsCount = {}, typeCount = {}, kindCount = { planet: 0, moon: 0 };
let nPlanets = 0, ringed = 0, belts = 0, withAtm = 0, withOcean = 0, withClouds = 0, withMoons = 0, maxPl = 0, minPl = 99, habitable = 0, tid = 0;
t0 = performance.now();
const step = Math.max(1, Math.floor(gal.count / SAMPLE));
let sampled = 0;
for (let id = 0; id < gal.count; id += step) {
  const s = gal.system(id); sampled++;
  jsonSafe(s, 'sys' + id);
  const st = s.star;
  clsCount[st.cls] = (clsCount[st.cls] || 0) + 1;
  if (!inR(st.radius, 6e7, 2.5e8)) fail('star radius out of range');
  if (!isRGB(st.color) || Math.max(...st.color) > 1.0001) fail('star color');
  if (!inR(st.power, 0.5, 40) || !inR(st.refDist, 5e9, 2e11) || !inR(st.temperature, 2000, 50000)) fail('star power/refDist/temp');
  if (!inR(s.danger, 0, 1)) fail('danger');
  if (!Array.isArray(s.posLy) || s.posLy.length !== 3) fail('posLy');
  const byId = new Map(s.planets.map((p) => [p.id, p]));
  if (byId.size !== s.planets.length) fail('duplicate planet ids');
  const names = new Set();
  let pl = 0;
  s.planets.forEach((p, i) => {
    if (names.has(p.name)) fail('dup planet name in system'); names.add(p.name);
    if (p.id !== `${s.id}.${i}`) fail('planet id format');
    kindCount[p.kind]++; typeCount[p.type] = (typeCount[p.type] || 0) + 1;
    if (p.kind === 'planet') pl++;
    if (p.type === 'gas') { if (!inR(p.radius, 2e7, 7e7)) fail('gas radius ' + p.radius); } else if (!inR(p.radius, 8e5, 4e6)) fail('rocky radius ' + p.radius);
    if (!inR(p.gravity, 0.5, 40)) fail('gravity');
    if (!inR(p.rotationPeriod, 1000, 1e8)) fail('rotationPeriod');
    if (!inR(p.axialTilt, 0, 1.8)) fail('axialTilt');
    const o = p.orbit;
    if (p.kind === 'planet') { if (o.parent !== null) fail('planet parent'); if (!inR(o.a, 4e9, 2.2e11)) fail('planet a ' + o.a); if (o.a > 8e10 && !(st.refDist > 3.0e10)) fail('planet a>8e10 around cool star'); }
    else {
      const host = byId.get(o.parent); if (!host || host.kind !== 'planet') fail('moon parent');
      else {
        if (host.type !== 'gas' && !inR(o.a, 5e6, 4e7)) fail('moon a (rocky host) ' + o.a);
        if (o.a < host.radius * 1.5) fail('moon inside host');
        if (host.rings && o.a < host.rings.outer) fail('moon inside rings');
        if (host.type === 'gas' && o.a < host.radius * 2) fail('moon inside gas giant');
        if (p.radius > host.radius * 0.61) fail('moon bigger than 0.6 host');
        if (!inR(p.radius, 8e5, 4e6)) fail('moon radius');
      }
    }
    for (const k of ['e', 'inc', 'node', 'peri', 'M0', 'period']) if (!Number.isFinite(o[k])) fail('orbit.' + k);
    if (!inR(o.e, 0, 0.3)) fail('orbit e');
    const t = p.terrain;
    if (p.type === 'gas') { if (t.amplitude !== 0) fail('gas terrain'); } else if (!inR(t.amplitude, 3e3, 1.4e4)) fail('terrain amplitude ' + t.amplitude);
    if (t.seaLevel !== null && !inR(t.seaLevel, -2e3, 1.4e4)) fail('seaLevel');
    if (t.seaLevel !== null && !p.ocean) fail('seaLevel without ocean');
    if (t.seaLevel === null && p.ocean) fail('ocean without seaLevel');
    for (const k of ['temp', 'humidity', 'ice', 'volcanism', 'life']) if (!inR(p.climate[k], 0, 1)) fail('climate.' + k + '=' + p.climate[k]);
    if (!inR(t.roughness, 0, 1) || !inR(t.continents, 0, 1)) fail('terrain roughness/continents');
    if (p.atmosphere) {
      const a = p.atmosphere; withAtm++;
      if (!inR(a.pressure, 0, 2) || !inR(a.height, 1e4, 4e6) || !isRGB(a.rayleigh) || !inR(a.mie, 0, 1e-3) || !inR(a.mieG, 0, 1) || !inR(a.scaleH.r, 100, 1e6) || !inR(a.scaleH.m, 10, 1e6) || !isRGB(a.tint)) fail('atmosphere fields');
    }
    if (p.clouds) { withClouds++; const c = p.clouds; if (!inR(c.coverage, 0, 1) || !inR(c.altitude, 500, 3e4) || !inR(c.thickness, 100, 1e4) || !isRGB(c.color) || !inR(c.speed, 0, 200)) fail('clouds fields'); if (!p.atmosphere) fail('clouds without atmosphere'); }
    if (p.ocean) { withOcean++; const c = p.ocean; if (!isRGB(c.color) || !isRGB(c.deep) || !inR(c.clarity, 0, 1) || !inR(c.foam, 0, 1)) fail('ocean fields'); }
    if (p.rings) { ringed++; const q = p.rings; if (!(q.inner > p.radius && q.outer > q.inner && q.outer <= p.radius * 2.95) || !inR(q.opacity, 0, 1) || !isRGB(q.color) || !Number.isFinite(q.tilt) || !Number.isInteger(q.seed)) fail('rings fields'); if (Math.abs(q.tilt - p.axialTilt) > 1e-6) fail('ring tilt != axial tilt'); }
    if (!Array.isArray(p.palette) || p.palette.length < 3 || !p.palette.every(isRGB)) fail('palette');
    if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 0xffffffff) fail('planet seed');
    if (p.tidallyLocked) tid++;
    if (p.climate.life > 0.5 && p.atmosphere && p.kind === 'planet') habitable++;
    // kepler sanity: position finite & |r| within [a(1-e), a(1+e)]
    const st2 = orbitState(o, 123456.7, {});
    const rr = Math.hypot(st2.x, st2.y, st2.z);
    if (!(rr >= o.a * (1 - o.e) * 0.999 && rr <= o.a * (1 + o.e) * 1.001)) fail('kepler radius');
  });
  nPlanets += pl; maxPl = Math.max(maxPl, pl); minPl = Math.min(minPl, pl);
  if (s.planets.some((p) => p.kind === 'moon')) withMoons++;
  belts += s.belts.length;
  for (const b of s.belts) if (!(b.inner < b.outer) || b.count < 1000) fail('belt');
  const sorted = s.planets.filter((p) => p.kind === 'planet').map((p) => p.orbit.a);
  for (let i = 1; i < sorted.length; i++) if (sorted[i] <= sorted[i - 1]) fail('planet orbits not ascending');
  if (!Number.isInteger(s.skySeed)) fail('skySeed');
}
const dt = performance.now() - t0;
console.log(`sampled ${sampled} systems in ${dt.toFixed(0)} ms (${(dt / sampled).toFixed(2)} ms each)`);
console.log('star classes   :', JSON.stringify(clsCount));
console.log('body types     :', JSON.stringify(typeCount), JSON.stringify(kindCount));
console.log(`planets/system : avg ${(nPlanets / sampled).toFixed(2)} (min ${minPl}, max ${maxPl}); systems with moons ${(100 * withMoons / sampled).toFixed(0)}%; belts/system ${(belts / sampled).toFixed(2)}`);
console.log(`atmosphere ${withAtm}, clouds ${withClouds}, ocean ${withOcean}, ringed giants ${ringed}, tidally locked ${tid}, life>0.5 planets ${habitable}`);

// home
const home = gal.pickHome(); const hs = gal.system(home.systemId); const hp = hs.planets[home.planetIndex];
console.log(`\nHOME: system ${hs.id} "${hs.name}" ${hs.star.cls}${hs.star.temperature}K R=${(hs.star.radius / 1e6).toFixed(0)}Mm refDist=${(hs.star.refDist / 1e9).toFixed(1)}Gm tags=[${hs.tags}] danger=${hs.danger}`);
hs.planets.forEach((p, i) => console.log(`  [${i}] ${p.kind === 'moon' ? '   moon' : 'planet'} ${p.name.padEnd(12)} ${p.type.padEnd(7)} R=${(p.radius / 1e6).toFixed(2)}Mm g=${p.gravity.toFixed(1)} a=${(p.orbit.a / 1e9).toFixed(1)}Gm P=${(p.orbit.period / 86400).toFixed(1)}d atm=${p.atmosphere ? p.atmosphere.pressure.toFixed(2) : '-'} cl=${p.clouds ? p.clouds.coverage.toFixed(2) : '-'} sea=${p.terrain.seaLevel ?? '-'} ${p.rings ? 'RINGS' : ''}${i === home.planetIndex ? '  <== HOME' : ''}`));
console.log('belts:', JSON.stringify(hs.belts));
if (hp.type !== 'terran' || !hp.atmosphere || !hp.clouds || !hp.ocean) fail('home planet must be terran with atmosphere/clouds/ocean');
const near = gal.near(gal.posOf(gal.homeId), 25);
console.log(`stars within 25 ly of home: ${near.length}; within 12 ly: ${gal.near(gal.posOf(gal.homeId), 12).length}`);
const hd = near.map((i) => `${gal.nameOf(i)}(${gal.distanceLy(i, gal.homeId).toFixed(1)})`).slice(0, 8).join(', ');
console.log('nearest:', hd);

// near() brute-force check
{
  const p = gal.stars.pos, q = [100, 5, -200], r = 40; const exp = [];
  for (let i = 0; i < gal.count; i++) if (Math.hypot(p[3 * i] - q[0], p[3 * i + 1] - q[1], p[3 * i + 2] - q[2]) <= r) exp.push(i);
  const got = gal.near(q, r);
  if (exp.length !== got.length || exp.some((i) => !got.includes(i))) fail('near() mismatch'); else console.log(`near() ok (${got.length} stars)`);
}
// a few random full-system dumps for eyeballing
for (const id of [7, 1234, 4321]) { const s = gal.system(id); console.log(`\n#${id} ${s.name} ${s.star.cls}${s.star.giant ? 'giant' : ''} ${s.arch} [${s.tags}] danger ${s.danger}: ` + s.planets.map((p) => (p.kind === 'moon' ? '  .' : '') + p.type).join(' ')); }

// ---- WP-D1b: stations ------------------------------------------------------------------------------------------------------------------------------
{
  let withSt = 0, total = 0; const kinds = {};
  for (let id = 0; id < gal.count; id += 3) {
    const s = gal.system(id); total++;
    if (!Array.isArray(s.stations)) { fail('stations missing'); continue; }
    if (s.stations.length > 1) fail('more than one station');
    for (const st of s.stations) {
      withSt++; kinds[st.kind] = (kinds[st.kind] || 0) + 1;
      const host = s.planets[st.host];
      if (!host || host.kind !== 'planet' || host.id !== st.orbit.parent) { fail('station host'); continue; }
      if (!['ring', 'spire', 'derelict'].includes(st.kind) || !st.name || !st.id || !Number.isInteger(st.seed)) fail('station fields');
      if (!inR(st.radius, 100, 800)) fail('station radius');
      const alt = st.orbit.a - host.radius, atmH = host.atmosphere ? host.atmosphere.height : 0;
      if (host.type !== 'gas' && alt < atmH * 1.3) fail('station inside the atmosphere');
      if (host.rings && st.orbit.a < host.rings.outer * 1.04) fail('station inside rings');
      const moons = s.planets.filter((m) => m.kind === 'moon' && m.orbit.parent === host.id);
      if (moons.some((m) => Math.abs(m.orbit.a - st.orbit.a) < 0.08 * m.orbit.a)) fail('station shares a moon orbit');
      if (!(st.orbit.period > 0) || !inR(st.orbit.e, 0, 0.05)) fail('station orbit');
      if (!s.tags.some((t) => /station/.test(t))) fail('station tag');
    }
    if (s.tags[0] !== `${s.star.cls}-class ${s.star.giant ? 'giant' : s.star.cls === 'M' ? 'dwarf' : 'star'}`) fail('tags[0] must stay the star-class tag');
  }
  const rate = withSt / total;
  console.log(`\nstations: ${(100 * rate).toFixed(1)}% of systems (target ~40%), kinds ${JSON.stringify(kinds)}; home: ${JSON.stringify(gal.system(gal.homeId).stations.map((x) => x.name + ' ' + x.kind + ' alt ' + ((x.orbit.a - gal.system(gal.homeId).planets[x.host].radius) / 1e3).toFixed(0) + ' km'))}`);
  if (rate < 0.33 || rate > 0.47) fail('station rate out of range');
  if (gal.system(gal.homeId).stations.length !== 1) fail('home must have a station');
}

// ---- WP-D1b: postcards -----------------------------------------------------------------------------------------------------------------------------
{
  const { buildPostcards, SHOWCASE_KINDS } = await import('./postcards.js');
  const t = performance.now(); const P = buildPostcards(gal); const ms = performance.now() - t;
  const P2 = buildPostcards(createGalaxy(seed, 6000));
  if (JSON.stringify(P.list) !== JSON.stringify(P2.list)) fail('postcards not deterministic');
  console.log(`postcards: ${P.list.length}/${SHOWCASE_KINDS.length} kinds in ${ms.toFixed(0)} ms (searched ${P.searched} systems)`);
  for (const k of SHOWCASE_KINDS) {
    const c = P.byKind[k]; if (!c) { fail('postcard missing: ' + k); continue; }
    const s = gal.system(c.systemId), p = s.planets[c.planetIndex];
    if (!p) { fail('postcard planetIndex invalid ' + k); continue; }
    if (c.moonIndex != null && (!s.planets[c.moonIndex] || s.planets[c.moonIndex].orbit.parent !== p.id)) fail('postcard moonIndex invalid ' + k);
    const okType = { lava: 'lava', ice: 'ice', jungle: 'jungle', crystal: 'crystal', desert: 'desert', ringed: 'gas' }[k];
    if (okType && p.type !== okType) fail(`postcard ${k} wrong type ${p.type}`);
    if (k === 'ringed' && !p.rings) fail('ringed postcard has no rings');
    if ((k === 'redDwarf') && s.star.cls !== 'M') fail('redDwarf postcard star class');
    if ((k === 'blueGiant') && !'BOA'.includes(s.star.cls)) fail('blueGiant postcard star class');
    console.log(`  ${k.padEnd(11)} ${c.systemId}/${c.planetIndex}${c.moonIndex != null ? '/m' + c.moonIndex : ''}  ${c.why}`);
  }
}

// ---- WP-D1b: site finder (needs WP-B's terrain-fn) ------------------------------------------------------------------------------------------------
try {
  const { findSite, SITE_KINDS } = await import('./sites.js');
  const hsys = gal.system(gal.homeId), planet = hsys.planets[hsys.homePlanet];
  console.log('\nsites on the home planet:');
  let tt = 0, nCalls = 0;
  for (const kind of SITE_KINDS) {
    const t = performance.now(); const a = findSite(planet, { kind }), b = findSite(planet, { kind }), c = findSite(planet, { kind, seed: 3 }); tt += performance.now() - t; nCalls += 3;
    if (JSON.stringify(a) !== JSON.stringify(b)) fail('findSite not deterministic ' + kind);
    for (const r of [a, c]) {
      if (![r.latDeg, r.lonDeg, r.altitude, r.flight.start.latDeg, r.flight.end.latDeg, r.flight.end.lonDeg].every(Number.isFinite)) fail('findSite non-finite ' + kind);
      if (!inR(r.flight.lengthKm, 20, 60)) fail('flight length ' + kind);
      if (Math.abs(r.latDeg) > 90 || Math.abs(r.lonDeg) > 180) fail('lat/lon range ' + kind);
      const dl = Math.hypot((r.flight.end.latDeg - r.latDeg) * Math.PI / 180 * planet.radius, (r.flight.end.lonDeg - r.lonDeg) * Math.PI / 180 * planet.radius * Math.cos(r.latDeg * Math.PI / 180));
      if (dl < 15000 || dl > 65000) fail(`flight line geometry ${kind}: ${(dl / 1000).toFixed(1)} km`);
    }
    if (kind !== 'desert' && a.note) fail(`weak site for ${kind}: ${a.note}`);
    console.log(`  ${kind.padEnd(18)} seed0 ${a.latDeg.toFixed(1)},${a.lonDeg.toFixed(1)} ${a.biome.padEnd(10)} alt ${a.altitude} score ${a.score} | seed3 ${c.latDeg.toFixed(1)},${c.lonDeg.toFixed(1)} ${c.biome} | flight ${a.flight.lengthKm} km hdg ${a.flight.headingDeg} relief ${a.flight.reliefM} m${a.note ? '  (' + a.note + ')' : ''}`);
    if (c.latDeg === a.latDeg && c.lonDeg === a.lonDeg && !a.note) fail('seed does not change the spot ' + kind);
  }
  console.log(`  mean ${(tt / nCalls).toFixed(0)} ms per findSite call`);
} catch (e) { console.log('\n(sites: ' + String(e.message).split('\n')[0] + ')'); fail('sites.js failed: ' + e.message); }

// ---- compatibility with WP-B's terrain function (if present): every sampled planet must yield finite heights inside [min,max]; report land fraction per type
try {
  const { createTerrainFn } = await import('./planet/terrain-fn.js');
  const land = {}, cnt = {}; let bad = 0, nTested = 0;
  const rr = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
  for (let id = 0; id < gal.count; id += 23) {
    for (const d of gal.system(id).planets) {
      if (d.type === 'gas') continue;
      const T = createTerrainFn(d); nTested++;
      let n = 0, above = 0;
      for (let k = 0; k < 220; k++) {
        const z = rr(k * 3 + 1) * 2 - 1, a = rr(k * 3 + 2) * 6.2832, s = Math.sqrt(1 - z * z), x = s * Math.cos(a), y = z, zz = s * Math.sin(a);
        const h = T.height(x, y, zz);
        if (!Number.isFinite(h)) { bad++; break; }
        n++; if (d.terrain.seaLevel == null || h > d.terrain.seaLevel) above++;
      }
      land[d.type] = (land[d.type] || 0) + above / Math.max(1, n); cnt[d.type] = (cnt[d.type] || 0) + 1;
    }
  }
  console.log(`\nB terrain-fn compat: ${nTested} rocky bodies, non-finite heights: ${bad}; mean land fraction by type: ` + Object.keys(land).map((t) => `${t} ${(100 * land[t] / cnt[t]).toFixed(0)}%`).join(', '));
  if (bad) fail('terrain-fn produced non-finite heights');
  const gardenT = createTerrainFn(hp); let ga = 0, gn = 0;
  for (let k = 0; k < 2000; k++) { const z = rr(k * 5 + 1) * 2 - 1, a = rr(k * 5 + 2) * 6.2832, s = Math.sqrt(1 - z * z); if (gardenT.height(s * Math.cos(a), z, s * Math.sin(a)) > hp.terrain.seaLevel) ga++; gn++; }
  console.log(`home planet land fraction ${(100 * ga / gn).toFixed(0)}% (Earth 29%)`);
} catch (e) { console.log('\n(B terrain-fn not available for compat check: ' + String(e.message).split('\n')[0] + ')'); }

console.log(fails ? `\nFAILED: ${fails} issues` : '\nALL OK');
for (const [m, c] of failMsgs) console.log(`  x${c}  ${m}`);
process.exit(fails ? 1 : 0);
