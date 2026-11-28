# WP-D1 report (Galaxy / Systems / World)

**Done.** `src/world/{names,orbits,system,galaxy,world,index}.js`. `node src/world/d1_selftest.mjs` passes: §4.1 ranges, determinism, JSON-safety, parent links, unique names, B's `createTerrainFn` finite on 1584 bodies. 6000-star spiral (bar, blue clusters, globulars; danger rises toward core); 0.08 ms/system; Kepler orbits; World with lazy parts and fallbacks for any missing factory; `pickHome()` → Auralis / Elysia (terran, ~26% land, ocean+clouds, big moon, ringed giant, belt). Verified with real B/C/D2/B2 parts: load at 40R, unload 56R, no leaks on re-entry, World CPU ≈0.01 ms/frame, full scene 6 ms @1080p from orbit (10 ms at 900 m).

**API vs §4:** as specified, plus: flat `planets[]` (moons follow parent; ids `sys.idx`; moon elements in parent's equatorial frame); star light = `color*power*(refDist/d)²`; `world.timeScale` defaults 0 (frozen; F's carry handles >0); `body.angVelUniv`, `surfaceVelocityAt`, `galaxy.homeId/radiusLy/starSummary`, `stars.{cls,temp,lum,danger,giant}`; `enterSystem(id,{arrive,altitude,distance,from,variant,pitch})` resolves `{pos,quat,vel}`. Gas-giant moons orbit beyond 4e7 m; hot stars may have planets to 2.2e11 m.

**Known issues:** none in D1.

**REQUESTS:** C — ocean pass paints over land at low altitude (Elysia, 900 m: land 311 m above sea renders as water; with ocean disabled it is forest), needs a terrain depth test; `desc.ocean` colours show no effect from orbit.

Shots: `shots/d1_*.png` (galaxy, orrery, types_rocky/gas, stars_sheet). Dev scenes: d1_system / full / galaxy / orrery / approach.
