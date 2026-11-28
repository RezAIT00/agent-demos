# WP-INT interim report - 10:06 (details: _orchestration/int_issues.md)

**Wired (all live).** `src/main.js` + `src/boot/*` load sky/planet/atmo/surface/world/player/combat/game/audio/ui/showcase with try/catch: all `ok`. Flow: loading card -> `pickHome()` (Auralis / Elysia, seed 7) -> `enterSystem` -> dawn-terminator orbit + cinematic title camera + H's title menu -> Launch (Enter / click / `game:start`) -> smooth blend into F's chase cam -> play. Official `node build.mjs game` is strict-GREEN (1369 KB minified) and `src/boot/filecheck.mjs` proves it runs from file://.
Hooks: `?autostart&seed&scenario=title|orbit|approach|reentry|low|land|combat|warp&tier&hud&frames&capture`, `window.__game` (scenario / step / snapshot / bench / profile / targetAhead / setHud), `__ready` only when frame rendered + `pending()==0`. `?capture=1` (for tools/capture.mjs) = deterministic, no title / audio / pointer-lock / rAF loop, `engine.time`~0.03 at ready; WP-I's `installCaptureHook(engine, game)` is called.
Robustness: fault isolation of every system / listener / step / render (one WP's exception cannot stop the loop; logged once into `window.__errors`), NaN guard, tolerant integration build (`node src/boot/devbuild.mjs`), pause via `ui.paused`, real-time perf governor (resolution / quality; off in automation).
Tools: `tools/playtest.mjs` (13 phases: title, title->play camera blend, orbit, descent 1e6 m -> 100 m with 9 screenshots, reentry, low flight + terrain-pop probe, land + takeoff, combat, warp, map, upgrades, save -> reload -> Continue, `--bench`), `src/boot/{devbuild,filecheck,contact,where}.mjs`.

**Playtest @10:05:** every phase passes (descent 9/9 marks, land -> takeoff, warp 858 -> 2940, upgrades 9 bought, save/Continue across reload), 0 console errors (a transient terrain-shader compile error from B at 10:01 is already fixed). Perf @1080p forced GPU sync (09:56 build): orbit 7.2 ms avg / p95 11.2, approach 6.4 / 10.7, reentry 7.6 / 11.8, combat 8.6 / 11.9 = OK; **low-altitude 13.2 / 19.8 ms (7.9 M tris), landed 14.0 / 17.4 ms with hitches up to 98 / 303 ms = SLOW.**

**Missing / weak:** reentry `post.fx.heat` stays 0 (3.6 km/s at 88 km); scripted combat run = 0 kills in 360 frames; audio never auditioned; B2 flora toyish; chase cam / always-on shield dome (F-3/F-4, fixed visually since 09:50 - recheck).

**Top 5 risks**
1. Ground-level frame cost (B / B2): 7.9 M triangles at 120 m, p95 19.8 ms @1080p, first-use hitches 100-300 ms (shader compile / chunk creation).
2. F descent: cruise -> atmo hand-off bounces the ship back up to 101 km and clamps speed to 420 m/s (F-2); `autopilot.descendTo` from high altitude never plunges (F-1) - the showcase descent shot must start <= 120 km or aim 250 km ahead.
3. Reentry plasma never triggers (heat 0) - the hero reentry shot will look empty.
4. Combat effectiveness in a scripted run (0 kills) - check auto-aim / range / spawn distance.
5. Late churn: WP files keep changing until 10:35; I re-run the full playtest after each push (~3 min) and do the strict build check at 10:35; freeze 11:15.
