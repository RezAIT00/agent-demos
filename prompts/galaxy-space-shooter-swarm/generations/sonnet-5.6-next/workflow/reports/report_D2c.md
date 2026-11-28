# WP-D2c report - station art pass + farbody hand-over fix
**Station** (`src/sky/station.js`, rewritten; 0 console errors; ~3-4 ms full frame @1080p):
- Scale bug fixed: the factory now scales the 1.6 km model to `desc.radius` (the game's ring is 300-700 m; before it was ~3x too big, camera inside the ring).
- Ring: 24 toned habitat modules + joint ribs, armoured band, bold teal/amber chase-light bands, **counter-rotating inner ring**, spokes with conduits.
- Spindle: glowing plasma **reactor waist**, 5-nozzle **engine cluster** + cyan plumes, dishes, phased-array masts, white radiators with hot lines, huge segmented **sun-tracking wings** (gold-framed cells).
- ~6k flickering window strips (instanced quads <2.6 km, sprites beyond), blazing on the night side, dimmed in sunlight; 3.5k aligned greebles; panel/groove/rivet hull with bump, AO, **strong rim light**.
- Docking arms: chasing guide lights, pulsing beacons, soft landing-light cones. **Ships**: 10 flying (engine glow + strobes, some inside the ring) + docked ones for scale.
- **Derelict**: dark rust hull, broken ring, debris, dead lights, sparks, red flicker. **Spire**: disks, crown masts, reactor, pylons.
- LOD 50 km (shot) to ~100 m (shot), pixel-stable.
**Farbody pop**: the farbody wrote depth at the same renderOrder as C's ocean and the dt=0 settle steps collapsed its fade into one frame. Now: renderOrder 30 (after ocean/clouds), rate-limited time fade (no dt=0 jumps, also for the baked map), late 15->8.5R window, `done` only after hidden frames. Hide-frame luma step in the planet crop **24.4 -> 2.2** (`shots/d2c_handover_luma.png`); harness `d2_handover`. A separate ~+50 luma glitch at ~8.4R occurs identically with/without the farbody: it is real-planet (B/C), not D2.
**Shots**: `d2c_before_game.png` / `d2c_after_game.png` (integrated), `d2c_hero_0..3.png`, `d2c_final_4/5.png`.
**REQUESTS**: D1/I: nothing.
