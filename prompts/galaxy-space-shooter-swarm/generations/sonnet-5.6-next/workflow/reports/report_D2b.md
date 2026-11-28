# WP-D2b report - sky bake / farbody match / dust / station
**Done** (screenshot-verified, 0 console errors, create/dispose churn leaks nothing):
1. **Sky cubemap bake**: `SkyDome` bakes Milky Way+nebulae+galaxies+60k faint stars into a HalfFloat cube once per skySeed (1536/face; 1024 medium, 2048 ultra; `skyInfo.bakeSize`), 5 tiles/frame, `pending()`; live shader shows meanwhile. Runtime = one cube fetch + 300 sprites + star disk: **sky+star ~0.1-0.2 ms @1080p** (was 1.5-3).
2. **Farbody match**: `bake.worker.js` (2 workers) samples B's `createTerrainFn` into a 512x256/1024x512 albedo+height(+emissive) map; starts lazily within 90 radii, cross-fades in; continents/oceans/poles/lava follow the real biomes. `pending()` counts it.
3. **`engine.spaceDust`** (dust.js): toroidal motion-streak fields; speed from `player.ship.vel` or camera delta, minus nearest body; faint at 1 m/s, long streaks at 3e6; fades with `skyInfo.dim`.
4. **Station**: `buildStation(seed,{kind:'ring'|'spire'|'derelict'})` + `factories.station({desc:{seed,kind},centerUniv,quat})` -> `{group,update,sync,dispose,radius,dockPoints,dockPointUniv(i,pos,dir),setBounce}`. Rotating ring, spindle, spokes, docking arms, sun-tracking arrays, LOD-faded windows, 3.5k instanced greebles, beacons, chasing dock lights. 50 km -> 64 m. Dev scene `d2_station`.
5. **Rings** no longer clip near the plane (all 3 passes, disjoint depth windows) and resolve into ice chunks when close.
6. **belt.hide(id)/unhide(id)** added; `nearby()` unchanged. WP-A perf patch applied: typed-array uniforms (gas giant, dome), zero-alloc belt hash/loops, station loops.
**Known issues**: station hull reads warm/cream (art pass left); farbody map is colour-only (no relief); first-bake 0.4-1.5 s per planet.
**REQUESTS**: A: include station/dust in `prewarm`. D1/I: spawn stations via the factory; docking via `dockPointUniv`. Shots: `shots/d2_station*.png`, `d2_dust_*.png`.
