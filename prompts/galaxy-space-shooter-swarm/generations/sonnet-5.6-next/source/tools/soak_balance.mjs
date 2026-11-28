// ASCENDANT economy / difficulty simulation (WP-G3).  Invoked by:  node tools/soak.mjs --mode balance [--sim-minutes 5] [--tiers 1,2,3,4,5] [--danger auto]
// For each progression stage (tier T, matching system danger, upgrade levels) it loads the REAL game, enters a system of that danger, applies the stage to engine.game,
// then runs engine.step(dt,false) (no rendering -> fast) with the wave director + engine.combat.demoPilot (UNPROTECTED, auto-respawn) + missions for N simulated minutes and records
// credits / resources per minute (pickups, mission rewards), kills, deaths, damage taken, wave clear times.  Then a Node-side economy model replays H's real upgrade costs
// (engine.game.UPGRADES) with a buying policy to estimate when each ship tier is reached.   Output: _orchestration/balance_report.json + console tables.
const STAGES = [
  { tier: 1, danger: 0.20, levels: 0 }, { tier: 2, danger: 0.35, levels: 3 }, { tier: 3, danger: 0.50, levels: 6 }, { tier: 4, danger: 0.70, levels: 9 }, { tier: 5, danger: 0.85, levels: 12 },
];
const ORDER = ['weapons', 'hull', 'shield', 'reactor', 'engines', 'cargo', 'scanner', 'warp'];

/** runs inside the page: one stage, no rendering */
async function simStage({ st, simSec, seed, tune }) {
  const ORDER = ['weapons', 'hull', 'shield', 'reactor', 'engines', 'cargo', 'scanner', 'warp'];
  const e = window.engine, g = e.game, w = e.world, c = e.combat, P = e.player;
  if (tune) { Object.assign(c.tune, tune.combat || {}); if (e.missions) Object.assign(e.missions.tune, tune.missions || {}); }
  // 1) a system whose danger is closest to the stage target
  let sid = -1, best = 9, dsel = 0; const N = Math.min(w.galaxy.count, 2500);
  for (let id = 1; id < N; id++) { const d = w.galaxy.system(id); if (!d.planets || d.planets.length < 2) continue; const dd = Math.abs(d.danger - st.danger); if (dd < best) { best = dd; sid = id; dsel = d.danger; if (dd < 0.02) break; } }
  await window.__game.goto({ systemId: sid, planetIndex: 0 });
  // 2) progression state (credits/resources reset: we measure what the stage EARNS)
  g.reset(); g.tier = st.tier; const up = {}; let left = st.levels, k = 0; const cap = Math.min(5, st.tier + 1);
  while (left > 0 && k < 200) { const id = ORDER[k % ORDER.length]; if ((up[id] | 0) < cap) { up[id] = (up[id] | 0) + 1; left--; } k++; }
  g.upgrades = up; g._v++;
  try { P.setTier(st.tier); } catch (_) { /* optional */ }
  e.emit('upgrade:purchased', { id: 'weapons', level: up.weapons | 0, tier: st.tier });
  await window.__game.scenario('combat', { settle: 30 });
  P.respawn && P.respawn();
  c.clear(); c.director.enabled = true; c.director.force = true; c.director.timer = 3; c.director.wave = 0; c.director.dangerOverride = null; c.kills = 0;
  c.stats.dmgTaken = {}; c.stats.shots = 0; c.stats.hits = 0;
  const S = { sid, danger: +dsel.toFixed(3), loot: {}, drops: {}, lootMission: {}, lootDisc: {}, kills: {}, deaths: 0, waves: 0, clears: [], missionsDone: 0, hullMin: 1e9, shieldMin: 1e9, shieldAvg: 0, n: 0 };
  const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  e.on('loot', (l) => { if (l.source === 'mission') add(S.lootMission, l.kind, l.amount); else if (l.source === 'discovery') add(S.lootDisc, l.kind, l.amount); else add(S.loot, l.kind, l.amount); });
  e.on('enemy:destroyed', (x) => { add(S.kills, x.entity.kind, 1); for (const l of x.loot || []) add(S.drops, l.kind, l.amount); });
  e.on('mission:complete', () => { S.missionsDone++; });
  let waveT = null; e.on('combat:wave', () => { S.waves++; if (waveT === null) waveT = e.time; });
  e.on('player:destroyed', () => { S.deaths++; });
  c.demoPilot.enable({ seed, autoSpawn: false, protect: false, boost: true, fire2: true });
  const dt = 1 / 60, total = Math.round(simSec * 60); let deadT = 0;
  for (let i = 0; i < total; i++) {
    e.step(dt, false);
    if (waveT !== null && c.enemies.length === 0) { S.clears.push(+(e.time - waveT).toFixed(1)); waveT = null; }
    const sh = P.ship, stt = P.stats;
    if (sh.mode === 'dead') { deadT += dt; if (deadT > 3) { deadT = 0; P.respawn(); c.clear(); waveT = null; } }
    else if ((i & 15) === 0) { S.hullMin = Math.min(S.hullMin, stt.hull / stt.hullMax); S.shieldMin = Math.min(S.shieldMin, stt.shield / stt.shieldMax); S.shieldAvg += stt.shield / stt.shieldMax; S.n++; }
    if ((i & 255) === 255) await new Promise((r) => setTimeout(r, 0));
  }
  c.demoPilot.disable();
  const mins = simSec / 60, per = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / mins).toFixed(2)]));
  return { stage: st, system: S.sid, danger: S.danger, mins, perMin: { drops: per(S.drops), pickups: per(S.loot), missions: per(S.lootMission), discoveries: per(S.lootDisc), kills: per(S.kills) },
    wallet: { credits: g.credits, resources: { ...g.resources } }, deathsPer10: +(S.deaths / mins * 10).toFixed(2), waves: S.waves, clearAvg: S.clears.length ? +(S.clears.reduce((a, b) => a + b, 0) / S.clears.length).toFixed(1) : null, clears: S.clears.length,
    hullMinPct: +(S.hullMin * 100).toFixed(0), shieldMinPct: +(S.shieldMin * 100).toFixed(0), shieldAvgPct: S.n ? +(S.shieldAvg / S.n * 100).toFixed(0) : null, dmgTakenPerMin: per(c.stats.dmgTaken),
    shots: c.stats.shots, hits: c.stats.hits, acc: c.stats.shots ? +(c.stats.hits / c.stats.shots * 100).toFixed(0) : 0, missionsDone: S.missionsDone, missions: window.engine.missions ? window.engine.missions.current.map((o) => o.text) : [],
    maxHull: P.stats.hullMax, maxShield: P.stats.shieldMax };
}

/** Node side: replay H's upgrade costs with a buying policy; income per minute depends on the stage (= current tier) */
export function economy(upgrades, rates, explore) {
  const costOf = (id, l) => upgrades.find((u) => u.id === id).costs[l];
  const state = { t: 0, tier: 1, lv: Object.fromEntries(ORDER.map((i) => [i, 0])), w: { credits: 0, ore: 0, crystal: 0, salvage: 0, data: 0 } };
  const log = []; const total = () => ORDER.reduce((a, i) => a + state.lv[i], 0);
  const rateAt = (tier) => { const r = rates[Math.min(tier, 5)]; const o = { credits: r.credits + explore.credits, ore: r.ore + explore.ore, crystal: r.crystal + explore.crystal, salvage: r.salvage, data: r.data + explore.data }; return o; };
  const afford = (c) => state.w.credits >= c.credits && Object.entries(c.resources || {}).every(([k, v]) => state.w[k] >= v);
  let lim = 'credits';
  const timeToAfford = (c, rate) => { let tm = Math.max(0, (c.credits - state.w.credits) / Math.max(1e-6, rate.credits)); lim = 'credits'; for (const [k, v] of Object.entries(c.resources || {})) { const tk = Math.max(0, (v - state.w[k]) / Math.max(1e-6, rate[k])); if (tk > tm) { tm = tk; lim = k; } } return tm; };
  const spend = (c) => { state.w.credits -= c.credits; for (const [k, v] of Object.entries(c.resources || {})) state.w[k] -= v; };
  for (let guard = 0; guard < 400 && state.tier < 5 && state.t < 600; guard++) {
    const rate = rateAt(state.tier), need = state.tier * 3, fl = state.tier - 1, frame = costOf('frame', fl);
    let pick = null, c = null;
    if (total() >= need) { pick = 'frame'; c = frame; }
    else {                                   // buy the cheapest next system level (respecting the cap) until the frame unlocks
      const cap = Math.min(5, state.tier + 1); let bc = 1e18;
      for (const id of ORDER) { if (state.lv[id] >= Math.min(cap, 5)) continue; const cc = costOf(id, state.lv[id]); if (cc.credits < bc) { bc = cc.credits; pick = id; c = cc; } }
    }
    const dt = timeToAfford(c, rate);
    for (const k of Object.keys(state.w)) state.w[k] += rate[k] * dt; state.t += dt;
    spend(c);
    if (pick === 'frame') { state.tier++; log.push({ tier: state.tier, atMin: +state.t.toFixed(1), frameCost: c.credits, limiter: lim }); } else state.lv[pick]++;
  }
  return { log, levels: state.lv, minutes: +state.t.toFixed(1) };
}

export async function run({ opt, ev, load, ROOT, fs, path }) {
  const tiers = String(opt.tiers).split(',').map(Number), stages = STAGES.filter((s) => tiers.includes(s.tier)).map((s) => (opt.dangerAll != null ? { ...s, danger: opt.dangerAll } : s));
  const out = { opt: { simMin: opt.simMin, tiers }, stages: [], economy: null, costs: null };
  for (const st of stages) {
    await load('autostart=1');
    const t0 = Date.now();
    const r = await ev(simStage, { st, simSec: opt.simMin * 60, seed: 3 + st.tier, tune: opt.tune || null });
    out.stages.push(r);
    const pm = r.perMin, sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
    console.log(`tier ${st.tier} danger ${r.danger} (sys ${r.system}) ${((Date.now() - t0) / 1000).toFixed(0)}s: credits/min DROPPED ${pm.drops.credits || 0} (collected ${pm.pickups.credits || 0}) missions ${pm.missions.credits || 0} | drops ${JSON.stringify(pm.drops)} | ore ${pm.pickups.ore || 0} crystal ${pm.pickups.crystal || 0} salvage ${pm.pickups.salvage || 0} data ${pm.pickups.data || 0} (+mission ${JSON.stringify(pm.missions)}) | kills/min ${sum(pm.kills).toFixed(1)} ${JSON.stringify(pm.kills)} | deaths/10min ${r.deathsPer10} | wave clear ${r.clearAvg}s (${r.clears}/${r.waves}) | hull min ${r.hullMinPct}% shield min ${r.shieldMinPct}% avg ${r.shieldAvgPct}% | dmg/min ${JSON.stringify(r.dmgTakenPerMin)} | acc ${r.acc}% | hp ${r.maxHull}/${r.maxShield}`);
  }
  out.costs = await ev(() => window.engine.game.UPGRADES.map((u) => ({ id: u.id, maxLevel: u.maxLevel, costs: Array.from({ length: u.maxLevel }, (_, l) => u.cost(l)) })));
  // income per stage (combat + missions) ; explore = modelled scan/mining income per minute (documented assumption)
  const rates = {}; for (const r of out.stages) { const pm = r.perMin, eff = +(opt.collect ?? 0.85), g = (k) => (pm.drops[k] || 0) * eff + (pm.missions[k] || 0) + (pm.discoveries[k] || 0); rates[r.stage.tier] = { credits: g('credits'), ore: g('ore'), crystal: g('crystal'), salvage: g('salvage'), data: g('data') }; }
  for (let t = 1; t <= 5; t++) if (!rates[t]) rates[t] = rates[Math.max(...Object.keys(rates).map(Number).filter((x) => x < t), 1)] || { credits: 0, ore: 0, crystal: 0, salvage: 0, data: 0 };
  const explore = Object.assign({ credits: 60, ore: 3, crystal: 0.6, data: 0.8 }, opt.explore || {});
  out.rates = rates; out.explore = explore;
  out.economy = { combatOnly: economy(out.costs, rates, { credits: 0, ore: 0, crystal: 0, data: 0 }), withExploration: economy(out.costs, rates, explore) };
  console.log('\nECONOMY (H costs as shipped): time to reach tier (minutes)');
  for (const k of ['combatOnly', 'withExploration']) console.log(`  ${k.padEnd(16)} ${out.economy[k].log.map((l) => `T${l.tier}@${l.atMin}(${l.limiter})`).join('  ') || '(none)'}   levels ${JSON.stringify(out.economy[k].levels)}`);
  console.log('  rates/min per stage:', JSON.stringify(rates));
  if (!opt.noWrite) try { fs.writeFileSync(path.resolve(ROOT, '_orchestration/balance_report.json'), JSON.stringify(out, null, 1)); console.log('report: _orchestration/balance_report.json'); } catch (e) { console.log('could not write report: ' + e.message); }
  return 0;
}
