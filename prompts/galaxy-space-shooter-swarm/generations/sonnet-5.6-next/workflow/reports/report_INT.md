# WP-INT final report (integrator) - 11:38, release frozen

**Delivered.** `release/ASCENDANT.html` (= `dist/ascendant.html`): one self-contained strict build, 1697 KB, runs from file://; plus `release/README.md` and hero image. `src/main.js` + `src/boot/*` load every WP (sky, planet, atmo, surface, world, player, combat, missions, game, audio, ui, showcase) through try/catch: loading card -> `engine.prewarm()` + warm-up tour -> home system -> cinematic dawn-orbit title (H's menu) -> Launch -> play. Fault isolation (a system / listener / render error never stops the loop), NaN guard, null-safe `compileAsync`, pause, quit-to-title, resize, `?capture=1`. Hooks: `?autostart ?seed ?scenario=title|orbit|approach|reentry|low|land|combat|dogfight|warp|station|site ?tier ?hud ?frames ?capture` and `window.__game`. Film = game: `node src/boot/release.mjs` proves `i_build.mjs --min` yields an identical script payload.

**Verified** (strict build, 1080p, seed 7, `node tools/playtest.mjs --bench`): **24/24 phases GREEN**, 0 console errors / faults / NaN: descent 1e6 m -> 100 m, reentry, low flight, landing + takeoff, combat, dogfight, warp, station, 10/10 postcards, pause, quit-to-title, settings, capture hook, upgrades, resize, save -> Continue, real-time soak. Seeds 3 and 11 green. `tools/capture.mjs` verified end to end.

**Perf, avg / p95 ms** (`_orchestration/perf_table.md`): orbit 5.7/8.3, approach 3.5/5.5, reentry 4.3/6.6, low 8.0/10.7, land 7.5/10.4, combat 3.2/5.7, dogfight 3.7/7.1, station 5.0/7.9. Default quality `high`.

**Cold start** behind the loading card: 15-20 s (23 s the very first launch). Target <= 12 s not met: the terrain / ocean / cloud shader compile dominates.

**Known issues.** First-launch compile time; boosted blind flight at ~100 m AGL can still hit a ridge (F: predictive ground avoid); the headless real-time fps floor (~52) is the harness, not the game.

**Owned files:** src/main.js, src/boot/*, tools/playtest.mjs, README.md, _orchestration/int_*. No other WP's file was edited (`int_changes.md`).
