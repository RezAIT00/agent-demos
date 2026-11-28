// D1 dev scene: the World driving the REAL factories of the other work packages (sky/farbody/gasgiant/rings/star, planet, atmosphere, surface if present).
// params: same as d1_system  (+ approach=1 to fly in from 90 radii down to `alt`; frames=N to let async chunk jobs settle)
import { boot } from '../dev/boot.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from './planet/index.js';
import { installAtmosphere } from '../atmo/index.js';
import { installSurface } from './surface/index.js';
import * as THREE from 'three';
import { installWorld } from './index.js';

/** Space -> ground sweep with ALL real factories. Steps a camera log-radially from r0*R down to `alt` above the arrival site (capture-style: stepAsync waits for async jobs),
 *  logging state transitions and a frame-to-frame POP METRIC (mean / max block luma difference of the final image) - spikes at hand-overs show up as outliers.
 *  params: sweep=1 n=<steps 480> r0=<radii 150> stop=<0..1 fraction of the path to end on (screenshot there)> */
async function sweep(engine, world, arr, p, bodyIdx) {
  const body = world.bodies[1 + bodyIdx], R = body.radius, stop = p.stop != null ? +p.stop : 1;
  const n = arr.pos.clone().sub(body.centerUniv); const r1 = n.length(); n.normalize();
  // cruise=1: the game's descent law (speed = cap x altitude, cap 0.35/s) from `from` metres of altitude (default 100 Mm); frames are captured at set altitudes into window.__frames (see d1_handover.mjs)
  const cruise = !!p.cruise, cap = +(p.cap || 0.35), alt0 = +(p.from || 1e8);
  const r0 = cruise ? R + alt0 : +(p.r0 || 150) * R, N = cruise ? Math.ceil((Math.log(alt0 / Math.max(r1 - R, 1)) / cap) * 60) : +(p.n || 480);
  const marks = cruise ? (p.marks ? p.marks.split(',').map(Number) : [1e8, 6e7, 4e7, 2.5e7, 1.2e7, 6e6, 3e6, 1.2e6, 5e5, 2e5, 8e4, 3e4, 1e4, 3e3, 1.5e3]).sort((a, b) => b - a) : [];
  const frames = []; let mi = 0;
  const up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), qLook = new THREE.Quaternion(), tmp = new THREE.Vector3(), pos = new THREE.Vector3();
  if (engine.spaceDust && !p.dust) engine.spaceDust.enabled = false; // D2's speed streaks would swamp the pop metric (dust=1 keeps them)
  const gl = engine.renderer.getContext(), W = engine.width, H = engine.height, buf = new Uint8Array(W * H * 4), BW = 40, BH = 22;
  const blocks = new Float32Array(BW * BH), prev = new Float32Array(BW * BH); let have = false;
  const rows = [], ev = [];
  let lastKey = '';
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  engine.addSystem({ order: 5, update() { /* pose is set below before each step */ } });
  const steps = Math.max(1, Math.round(N * stop));
  for (let i = 0; i <= steps; i++) {
    const t = i / N, r = cruise ? Math.max(r1, R + alt0 * Math.exp(-cap * i / 60)) : Math.exp(Math.log(r0) * (1 - t) + Math.log(r1) * t);
    pos.copy(body.centerUniv).addScaledVector(n, r);
    engine.camPos.copy(pos);
    m4.lookAt(pos, body.centerUniv, tmp.set(0, 1, 0).addScaledVector(n, -n.y).lengthSq() > 1e-6 ? up : new THREE.Vector3(1, 0, 0)); qLook.setFromRotationMatrix(m4);
    engine.camQuat.copy(qLook).slerp(arr.quat, sm(3 * R, 1.08 * R, r));
    const wantCap = mi < marks.length && r - R <= marks[mi]; let capData = null;
    if (p.rt) { engine.step(1 / 60); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); if (wantCap) capData = engine.canvas.toDataURL('image/png'); await new Promise((res) => setTimeout(res, +(p.rt) > 1 ? +p.rt : 12)); } // REAL-TIME style: one render per frame (read back / capture BEFORE yielding, the buffer is cleared on composite); async jobs land whenever the workers finish
    else { await engine.stepAsync(1 / 60); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); if (wantCap) capData = engine.canvas.toDataURL('image/png'); }
    blocks.fill(0); const bw = W / BW, bh = H / BH;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const k = 4 * (y * W + x), l = 0.2126 * buf[k] + 0.7152 * buf[k + 1] + 0.0722 * buf[k + 2]; blocks[((y / bh) | 0) * BW + ((x / bw) | 0)] += l; }
    const cnt = (bw / 2) * (bh / 2); let sum = 0, mx = 0;
    for (let k = 0; k < blocks.length; k++) { blocks[k] /= cnt; if (have) { const d = Math.abs(blocks[k] - prev[k]); sum += d; if (d > mx) mx = d; } prev[k] = blocks[k]; }
    const fb = body.parts.farbody, pl = body.parts.planet;
    const row = { i, r: +(r / R).toFixed(3), alt: Math.round(r - R), mean: have ? +(sum / blocks.length).toFixed(3) : 0, max: +mx.toFixed(2), st: body.state, fba: fb ? +fb.alpha.toFixed(2) : -1, pend: pl && pl.pending ? pl.pending() : 0, parts: Object.keys(body.parts).filter((k) => k !== 'farbody').join('+') + (body._fb ? '+fb' : '') };
    rows.push(row); have = true;
    while (capData && mi < marks.length && r - R <= marks[mi]) { frames.push({ label: marks[mi], i, r: +(r / R).toFixed(2), alt: Math.round(r - R), st: row.st, parts: row.parts, fba: row.fba, pend: row.pend, data: capData }); mi++; }
    const key = row.st + '|' + row.parts;
    if (key !== lastKey) { ev.push(`i=${i} r=${row.r}R alt=${row.alt}m  ${row.st} [${row.parts}] farbody.alpha=${row.fba} planet.pending=${row.pend}`); lastKey = key; }
  }
  { // how long was the real planet still loading while the farbody had already started to fade (the dangerous overlap)?
    const bad = rows.filter((x) => x.fba > 0.01 && x.fba < 0.98 && x.pend > 0);
    console.log(`[sweep] frames with farbody fading while planet still pending: ${bad.length}` + (bad.length ? ` (first at r=${bad[0].r}R)` : ''));
    const wait = rows.filter((x) => x.pend > 0); console.log(`[sweep] frames with planet jobs pending: ${wait.length}${wait.length ? ' between r=' + wait[0].r + 'R and ' + wait[wait.length - 1].r + 'R' : ''}`);
  }
  // spike detection: metric vs the median of its neighbours (+-4 frames)
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const spikes = [];
  for (let i = 4; i < rows.length - 4; i++) {
    const nb = []; for (let j = i - 4; j <= i + 4; j++) if (j !== i) nb.push(rows[j].mean);
    const nbm = []; for (let j = i - 4; j <= i + 4; j++) if (j !== i) nbm.push(rows[j].max);
    const sMean = rows[i].mean / Math.max(med(nb), 0.05), sMax = rows[i].max / Math.max(med(nbm), 0.4);
    if ((sMean > 2.2 && rows[i].mean > 0.25) || (sMax > 2.6 && rows[i].max > 3)) spikes.push({ i, r: rows[i].r, alt: rows[i].alt, mean: rows[i].mean, max: rows[i].max, sMean: +sMean.toFixed(1), sMax: +sMax.toFixed(1), st: rows[i].st, parts: rows[i].parts, fba: rows[i].fba });
  }
  engine.step(0); // re-render the final pose so the page screenshot is valid in real-time mode too
  console.log('[sweep] events:\n  ' + ev.join('\n  '));
  console.log(`[sweep] ${rows.length} frames; spikes (${spikes.length}):\n  ` + (spikes.map((s) => `i=${s.i} r=${s.r}R alt=${s.alt} mean=${s.mean}(x${s.sMean}) max=${s.max}(x${s.sMax}) ${s.st} [${s.parts}] fba=${s.fba}`).join('\n  ') || 'none'));
  window.__sweep = rows; window.__frames = frames;
}

boot(async (engine, p) => {
  installSky(engine); installPlanets(engine); installAtmosphere(engine); installSurface(engine);
  if (p.no) for (const k of p.no.split(',')) delete engine.factories[k]; // e.g. no=ocean,clouds to isolate other WPs' parts
  const world = installWorld(engine, { seed: +(p.seed || 1337) });
  if (p.ffs) world.farbodyFade = { start: +p.ffs, end: +(p.ffe || 9) }; // experiment: shift the farbody cross-fade window (radii)
  const home = world.pickHome();
  const sys = p.sys === undefined || p.sys === 'home' ? home.systemId : +p.sys;
  const arrive = p.arrive || (sys === home.systemId ? `planet:${home.planetIndex}` : 'outer');
  const opts = { arrive };
  if (p.oc || p.od) { const dd = world.galaxy.system(sys).planets[(/planet:(\d+)/.exec(arrive) || [0, home.planetIndex])[1] * 1]; if (dd.ocean) { if (p.oc) dd.ocean.color = p.oc.split(',').map(Number); if (p.od) dd.ocean.deep = p.od.split(',').map(Number); if (p.ocl) dd.ocean.clarity = +p.ocl; } } // experiment: override ocean colours
  if (p.cov !== undefined) { const dd = world.galaxy.system(sys).planets[(/planet:(\d+)/.exec(arrive) || [0, home.planetIndex])[1] * 1]; if (dd.clouds) dd.clouds.coverage = +p.cov; } // experiment: override cloud coverage
  for (const k of ['altitude', 'distance', 'from', 'variant', 'pitch']) if (p[k] !== undefined) opts[k] = +p[k];
  if (p.alt !== undefined) opts.altitude = +p.alt;
  if (p.exp) engine.post.exposure = +p.exp;
  if (p.fov) engine.fov = +p.fov;
  if (p.sweep) { opts.arrive = 'outer'; delete opts.altitude; } // the sweep derives its final pose from findSite/sitePose (no parts are created before the flight starts)
  const arr = await world.enterSystem(sys, opts);
  if (p.t) world.timeScale = +p.t;
  const d = world.system.desc;
  console.log(`[d1] system ${d.id} "${d.name}" arrive=${arrive} factories=${Object.keys(engine.factories).join(',')} parts=` + world.bodies.map((b) => `${b.desc.name || b.id}:${Object.keys(b.parts).join('+')}${b._fb ? '+fb' : ''}[${b.state}]`).join(' '));
  if (world.lastSite) console.log('[d1] site: ' + JSON.stringify(world.lastSite));
  const tb = world.bodies[1 + (/planet:(\d+)/.exec(arrive) || [0, home.planetIndex])[1] * 1], pl = tb && tb.parts.planet;
  if (pl && pl.surfaceAt) { const sa = pl.surfaceAt(arr.pos, {}); console.log('[d1] surfaceAt(arrival): ' + JSON.stringify({ altitude: sa.altitude, groundAlt: sa.groundAlt, seaAlt: sa.seaAlt, onWater: sa.onWater, biome: sa.biome })); }
  if (p.prof) { // CPU cost of the World's own update/sync (ms/frame), reported via --eval "JSON.stringify(window.__prof())"
    const u = world.update.bind(world), s = world.sync.bind(world); let tu = 0, ts = 0, n = 0, mu = 0;
    world.update = (dt) => { const t = performance.now(); u(dt); const d = performance.now() - t; tu += d; mu = Math.max(mu, d); n++; };
    world.sync = (e) => { const t = performance.now(); s(e); ts += performance.now() - t; };
    window.__prof = () => ({ frames: n, updateAvgMs: +(tu / n).toFixed(4), updateMaxMs: +mu.toFixed(3), syncAvgMs: +(ts / n).toFixed(4) });
  }
  window.__world = world; window.__arr = arr;
  if (p.sweep) {
    const idx = +(/planet:(\d+)/.exec(arrive) || [0, home.planetIndex])[1], tb2 = world.bodies[1 + idx];
    const site = world.findSite(tb2, { kind: p.site || 'coast', seed: +(p.sseed || 0) });
    world.setSunElevation(tb2, site.latDeg, site.lonDeg, +(p.sun || 20));
    const end = world.sitePose(tb2, site, { alt: +(p.alt || 1500), pitch: p.pitch != null ? +p.pitch : -0.08 });
    console.log(`[sweep] final site: ${JSON.stringify({ lat: site.latDeg, lon: site.lonDeg, biome: site.biome, alt: site.altitude })} sun ${world.sunElevationAt(tb2, site.latDeg, site.lonDeg).toFixed(1)} deg`);
    await sweep(engine, world, end, p, idx);
  }
});
