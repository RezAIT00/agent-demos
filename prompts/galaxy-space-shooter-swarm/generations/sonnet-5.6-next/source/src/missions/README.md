# src/missions (WP-G2)

`installMissions(engine, opts?)` → `engine.missions` (system order 56, after D2's belt at 54). Safe if world / player / game / combat / input are absent. **Not yet wired into `main.js`** (integrator: add `['missions', ['installMissions'], null, 'Charting objectives']` after `combat` in INSTALLS and `ok('missions', await import('../missions/index.js'))` in boot/modules.js). `?missions` dev entries: `g2_real` (real game + missions), `g_real` (real game + missions + demo pilot).

## engine.missions
`current = [{ text, progress, goal, done, type:'kill|scan|mine|land|collect', reward:{credits,kind,amount} }]` (H's HUD slot renders it) · `scanner` · `miner` · `completed` · `suppressSecondary` (combat skips missiles while the mining laser is on a rock) · `danger()`.
Events out: `mission:progress {mission,progress,goal}` · `mission:complete {mission,reward}` · `mission:new` · `discovery {body,kind,name,credits,data}` · `mining:fracture {id,radius,ore}`.
Rewards are paid as `loot {kind,amount,source:'mission'|'discovery'}` (WP-H GameState credits them; missions ignore their own `source` to avoid feedback).

## Scanner
Hold `interact` (F) within 20 radii of an unscanned planet/moon (or inside an asteroid belt: a rock within 2.5 km) → 3 s progress ring (DOM overlay `#asc-scan`) → `discovery` + data/credits (scaled by system danger: x(1+1.2·danger), +1 data above 0.6). Scanned ids persist in `localStorage['asc.scanned.v1']` in real play only (never in automation/dev).

## Mining
Aim at a rock (D2 `belt.nearby`, aim cone = angular radius + 2.6°, ≤ 900 m) and hold `fire2` → laser (energy 14/s, 45 hp/s × `mods.damage`; rock hp = 30 + 6·min(radius,150)). The rock fractures (dust, debris, sparks, ring), drops ore (1–8 pickups) + occasional crystal through `combat.spawnPickup` (magnet + `loot` events). Hidden afterwards by zeroing `belt.rad[]` after the belt's own update. No mining while a hostile is within 1.2 km (fire2 stays missiles).

## Objectives
3 per system, seeded by `system.seed` + rotation index, types unique at a time: kill N hostiles / scan K new bodies / mine M ore (counts collected ore) / land on a planet / collect N credits. Goals and rewards scale with `world.system.desc.danger` (reward ×(1+1.6·danger)). A finished objective is replaced 5 s later by a new one; everything regenerates on `system:entered`.

## Dev
`node build.mjs g2_missions` → `node tools/shot.mjs dev/g2_missions --q "shot=scan|mine|obj&danger=0.6&frames=200"` (`sim=kill:4,ore:9,scan:2,land:1,credits:100` fires events; `window.__act` is the fake input).

## Tuning (WP-G3)
`engine.missions.tune = { reward: 2.25, scan: 1.5, mine: 1 }` multiplies objective rewards, discovery credits/data and mining ore. Economy simulation + proposals: `_orchestration/g3_findings.md`.
