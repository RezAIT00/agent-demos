# WP-F3 report: automatic dogfight cinematographer (for WP-I) + low-flight safety + teleport revive

**Use** (after `engine.combat.demoPilot.enable(...)`):
```js
engine.player.camera.shot('dogfight', { seed: 5, cutEvery: [2.2, 4.0], killDur: 1.7, slowmo: 0.3, slowDur: 0.4 });
// per frame, optional slow motion after a kill:   const dt2 = dt * engine.player.camera.slowmo;
```
Leave it by calling `camera.setMode('chase')` or another shot (it unsubscribes itself). Live state: `camera.director = {shot, t, cuts, kills, blend}`.

**What it does** (`src/player/dogfightcam.js`, exported as `cine.dogfight`; docs in `src/player/index.js`): reads `engine.combat` (target, enemies) and `'enemy:destroyed'`; Rng(seed) + camera time only (deterministic). Shots: chase, wing (ship at frame edge, bolt tracers ahead), enemyPOV (over the targeted enemy's shoulder, longer lens when far), flythrough (camera ahead on the path), establishing (planet / cruiser backdrop), kill (hard cut, FOV punch + shake, player passes through frame; wide two-shot if the kill is far). All other cuts are smooth cross-blends. Player + target (+ explosion) are kept in frame; the camera never enters ships or planets; FOV breathes with speed.

**Verified** in the integrated `dogfight` scenario (`hud=0`, 2700 frames): 7 kills, all six shot types, min clearance to any hull 7.9 m, only per-shot jump = kill-to-kill re-cut (intended). Grabs: `shots/f3_dogfight_*.png`. Re-run: `node src/boot/devbuild.mjs --out dist/f_ascendant.html && node src/player/f3_grab.mjs --frames 2700 --seed 5 --dseed 3`.

**Also changed**: speed-dust streaks now follow the camera's own motion (none for fixed cameras).

**Notes for others**: heavy red edge vignette in the frames is `post.fx.hit` (A/G); a thin straight line crossing some frames looks like a cruiser beam (G).

---

## Low-flight safety + teleport revive (from WP-G's soak findings; `src/player/player.js`)

**Predictive ground assist** (`Player._groundAvoid`): manual flight only (flight assist ON, mode `atmo`, no autopilot guidance, speed >= 80 m/s, ground within `500 + 1.5*speed` m). Each frame the straight-line flight path is sampled at +0.4/0.8/1.3/1.9/2.6/3.3 s through `planet.surfaceAt` (real terrain), wanted clearance = `18 + 0.05*speed` m (48 m at 600 m/s). Needed pull-up = max over horizons of `2*deficit/t^2` (far horizons => gentle early pull, near ones firmer), capped at 170 m/s^2, blended smoothly (attack ~0.1 s, release ~0.3 s). It is applied as an up-acceleration plus a proportional nose-up pitch bias. Deliberate low flying is not fought: pitch-down or descend input cuts the help to 20 %; assist OFF = fully manual (no help at all). Flora height is not known to the planet API, so the speed-scaled margin covers it.

**Forgiving crash model** (`_collide`): damage = `0.9*(impact-12)` m/s (+ gear-up extra), capped at 45 % of max hull unless the contact is BOTH > 170 m/s and head-on (> 80 % of the speed along the surface normal); repeat hits within 0.6 s are reduced to 15 %; the ship bounces (normal restitution 0.3, tangential drag) and tumbles/shakes; belly skid only hurts above 80 m/s of slide.

**`player.teleport(pos, quat, vel, opts)`** now revives a dead ship (hull/shield/energy full, heat 0, mode `combat`, model damage cleared, hit vignette off) and emits `'player:revived'`; it also clears the assist state. `opts.cruise` unchanged.

**Verified**: headless `node src/player/f_check5.mjs legs=6` (boosted low flight, 0 of 6 dead; nose-down pull-up ratio 0.20; assist off = 0; teleport after death -> alive); real game `node src/player/f_lowprobe.mjs --variants on --legs 6` (boosted, NO steering input, 6 headings, 900 frames each: 0 of 6 dead, hull 100, min AGL 46..144 m); `node tools/playtest.mjs --page f_ascendant --quick` = GREEN (5/5); f_check / f_check2 / f_check3 / f_check4 / f_sim land unchanged (landing 1.0 m/s, determinism bit-identical).

**Not done**: sky-island collision (`planet.skyIslands.list`) - needs a collision response, not trivial/safe in the remaining time.

---

## Late fixes (11:20, from WP-I's film work)
1. **Red hit wash**: `Player.update` now decays `engine.post.fx.hit` by `exp(-3 dt)` (0 below 0.005); `teleport()` and `respawn()` clear it.
2. **`autopilot.orbit()` roll**: `Autopilot._look` now works on its own copy of the up hint (the orbit passed its scratch vector `_a`, which `_look` overwrites -> ship rolled ~90 deg). Orbit now keeps up . radial = 0.999 (was 0.004).
Check: `node src/player/f_check6.mjs` (fails on the old code, passes now); `node tools/playtest.mjs --page f_ascendant --quick` = GREEN 5/5; f_check..f_check5 unchanged.
