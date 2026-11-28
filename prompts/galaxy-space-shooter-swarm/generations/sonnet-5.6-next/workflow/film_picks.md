# FILM PICKS — WP-D1c (curated by eye, galaxy seed 7 = the game's default)

Everything below was scouted with real factories (`dev/d1_scout`, seed 7) and the top picks re-shot in the **integrated game** (tier 5, `hud=0`).
Home = system **858 "Auralis"**, Elysia = `planetIndex 4` (flat index), moon "Elysia a" = flat 5, station "Elysia Gate" (ring, r 495 m, 648 km up, period 83 min).
Elysia has **WP-B sky islands** (floating islands + glowing waterfalls) over most land - they are in nearly every low shot - and (WP-C3) `atmosphere.aurora = 0.55`, `colony = true`.
✅ = reproduced in the integrated game · 🟡 = dev scene only (same World calls). Previews are in `D:\Ascendant\shots\` (contact sheets: `film_game_sheet.png`, `film_game_sheet2.png` = in-game; `film_coast_sheet.png`, `film_fj_sheet.png`, `film_ms_sheet.png`, `film_b2_sheet.png`, `film_oa_sheet.png`, `film_aur_sheet.png` = dev scouting).
Note: in-game orbit/approach stills show D2's speed streaks (space dust) because the ship is moving - set `engine.spaceDust.enabled = false` for clean stills, keep it for motion.

## How to apply a pick (same calls the previews used)
```js
const w = engine.world, body = w.bodies[1 + 4];                          // Elysia
w.setSunElevation(body, LAT, LON, SUN, { evening: false });              // BEFORE placing the ship (the ground turns)
const site = w.siteAt(body, LAT, LON, HEADING, KM);                      // or w.findSite(body, { kind, seed })
const pose = w.sitePose(body, site, { alt: AGL, pitch: PITCH_RAD });     // faces along the flight line
engine.player.teleport(pose.pos, pose.quat, pose.vel);                   // + forward speed (~70 m/s low flight, 5.3 km/s at 600 km orbit)
```
Site picks also run as the game scenario: `__game.scenario('site', { kind, seed, sunel, alt })` (✅ = identical lat/lon). `sunAz` = sun azimuth relative to the heading (+ = right; 0 = dead ahead; ±180 = behind).
Tools: `node build.mjs d1_scout && node tools/shot.mjs dev/d1_scout --q "mode=site&lat=..&lon=..&hd=..&km=40&sun=7&alt=120"` · `node src/world/d1_gameshot.mjs list.json` (boots the game, screenshots scenarios).

## (A) HERO ORBIT (tier-5 ship, sunrise)
| # | pick | parameters | preview | notes |
|---|------|------------|---------|-------|
| A1 | **Elysia limb sunrise** | orbit alt 600 km, lat 2.1726, lon 41.686, heading 90 (east), pitch -10°, `setSunElevation(body,2.1726,41.686,4)`; sun ~32° right of heading, ~36° above the limb (horizon dip at 600 km is 32°; flare), Milky Way band + brown nebula | ✅ `film_game_A1_orbit_sunrise_clean.png` (no streaks; with streaks: `film_game_A1_orbit_sunrise.png`; dev: `film_oa_1.png`) | cloudy continents lit gold under a long flare. No moon in frame (the moon is 20,862 km out; it only fits at ≥1,500 km with a wide pitch). |
| A2 | **Ship + Elysia Gate station + planet** | `__game.scenario('station')` (dist 5 station-radii = 2,475 m) | ✅ `film_game_station.png` | twin-ring station above the blue limb, sun flare, ship in front. Best "hero" frame found; doubles as (F). |
| A3 | **Aurora from orbit** (night side) | alt 400 km, lat 66, lon -120, heading 45, pitch -20°, sun -10° | ✅ `film_game_A3_orbit_aurora.png` (dev: `film_aur_7.png`; variant lat 62, lon 20, alt 500 km, hd 0, pitch -25°, sun -14°: `film_aur_6.png`) | green curtains glowing over the polar region under a nebula - spectacular. Needs `aurora` on (Elysia 0.55 ✓). |
| A5 | **Night-side settlements at dawn** (C3 `colony`) | alt 250 km, lat 25, lon 0 (variant lon -60), heading 90, pitch -50° (looking down), `setSunElevation(body,25,0,-12)`; set `engine.spaceDust.enabled=false` | ✅ `film_game_A5_night_settlements_lon0.png`, `…_lon-60.png` (dev: `film_city_sheet.png`) | golden city clusters across the dark continents, orange dawn glow on the limb. Lon 0 and -60 have the most lights; lon 60/180 are empty ocean/dark. |
| A4 | Ringed giant + ocean moon | `await world.enterShowcase('ringed')` (system 3166, see B1) | 🟡 `film_oa_4.png` | arrival view is nearly pole-on, so the rings read as full circles; the dark band is the giant's shadow falling across its rings (looks right). The moon is only 0.25° across at this distance - it is not visible; for the moon use A6. |
| A6 | Giant rising over the ocean moon's limb | system 3166, body flat 8 (Sirunon b), alt 200 km, lat 41.386, lon 84.093, heading 270.3, pitch -7°, `setSpin` 0; sun 3.9° (behind the camera), giant 7.8° above the horizon, 6.2° radius, rings edge-on (thin line) | 🟡 `film_o2_0.png` (spins 120°/240° give other terrain: `film_o2_1/2.png`) | lower rank: the moon's surface is dim at that sun angle - raise the sun to ~20-30° (`setSunElevation`) if you use it. |

## (B) ARRIVAL SYSTEM after warp (nebula skies, ranked)
All three are far from home (74-131 ly): use `engine.emit('warp:request',{systemId})` or `world.enterSystem` directly.
| # | system | what | call | preview |
|---|--------|------|------|---------|
| B1 | **3166 "KOI 73621"** (G 5835 K, 74.8 ly, danger 0.17) | ringed jovian **Sirunon** (flat 6, R 64.6 Mm, rings 1.47-2.62 R) + **ocean moon Sirunon b** (flat 8, R 2.67 Mm, aurora 0.6) + jungle world Perioar (flat 4); yellow-orange nebula behind the belt ring | `enterSystem(3166,{arrive:'outer'})` then `enterShowcase('ringed')` | 🟡 `film_b2_10.png` (outer), `film_oa_4.png` |
| B2 | **370 "Beliax"** (M 2956 K, 118 ly) | terran **Selalda** (flat 2: atmosphere + clouds + ocean) washed orange-red by the dwarf; small galaxy in the sky | `enterSystem(370,{arrive:'planet:2'})` | 🟡 `film_oa_5.png`, `film_b2_11.png` |
| B3 | **4925 "Verarex"** (K 5048 K, 131 ly) | toxic **Verarex I** (flat 0) with moon **Ulos spanning 16.2°** | `enterShowcase('binary-feel')` | 🟡 `film_oa_6.png` |

## (C) APPROACH + DESCENT planet: **Elysia** (best atmosphere / cloud / limb of everything scouted)
Approach: `__game.scenario('approach')` (integrator pose, ✅ `film_game_C_approach.png`: gibbous Elysia + moon + nebula, ship in cruise) or start at 100 Mm (28 R): the limb, thin blue atmosphere, cloud swirls and the moon read well (`shots/d1_handover_00…13_*.png` + `d1_handover_sheet.png` are a real cruise-law descent 100 Mm → 3 km with no hole/pop).
**Descent that lands on pick D1** (coast, sun-glitter): `setSunElevation(body, 3.4781, -59.3696, 7)`; start at orbit alt 600 km, lat 3.48, lon **-77.4** (18° west of the target), heading 90 (sun low and ahead during the dive); `autopilot.descendTo(body, 3.4781, -59.3696, 120, {speed})`. 🟡 not flown end-to-end by me.

## (D) LOW-FLIGHT at golden hour (sun 7°, AGL 120, 40 km lines) — ranked
| # | kind | start lat, lon | heading / end lat, lon | sunAz | preview | what you get / what is wrong |
|---|------|----------------|------------------------|-------|---------|------------------------------|
| D1 | **coast s8** | 3.4781, -59.3696 | 120° → 3.1397, -58.7830 | +3° | ✅ `film_game_coast_s8.png` | **sun disc dead ahead with a glitter path on the sea**, beach + forest shore. Best. Line leaves the coast over open water. |
| D2 | **coast s0** | 29.6038, -9.3463 | 105° → 29.4267, -8.5962 | +28° | ✅ `film_game_coast_s0.png` | golden rim light, forest shore, sky islands overhead. |
| D3 | **coast s1** | 7.3926, 113.5263 | 30° → 7.9782, 113.8678 | +94° | ✅ `film_game_D3_coast_s1.png` (dev: `film_coast_1.png`) | lagoons with white surf over **turquoise shallows**, island offshore; side-lit (flatter light). Closest to the "turquoise shallows" brief. **Flaw:** in-game a sky-island root/waterfall dangles in the LEFT foreground (islands are hash-placed) - re-aim with `yawDeg` (e.g. +25°) or use coast s4 (-49.6408, 58.34, hd 180) instead. |
| D4 | **jungle s2** | -3.2485, 158.3001 | 90° → -3.2483, 158.9776 | +32° | ✅ `film_game_jungle_s2.png` | golden horizon haze, grass/jungle plain, 8+ sky islands. Valley-free but very "world". |
| D5 | **snow mountains** (mountains s2) | 22.7887, 120.7651 (ground 7,492 m, AGL 150) | 150° → 22.2025, 121.1304 (ends 4,964 m) | -21° | ✅ `film_game_mountains_s2.png` | sun disc + a vertical light beam over a snow plateau, green valley far below. |
| D6 | forest s3 | 23.9538, -64.1564 | 300° → 24.2907, -64.7991 | -170° | 🟡 `film_fj_3.png` | sky islands very close, warm light, sun behind. |
**Honest gaps:** the terrain has **no sea cliffs** (shores are beaches/low slopes; best relief near water ≈ 1.2-1.4 km over 15 km, coast s1/s4) and **no true valleys** - relief is broad (the mountain pick is a plateau edge). B's floating islands are the "valley" substitute. Jungle planet **Alpha Zepheline III** (sys 4705, flat 2, 111.7 ly) is the alternative for lush jungle if you want a non-home world (not scouted at ground level).
**Twilight / aurora low flight (new, C3):** sun -5…-6°, pitch +12-14°, near a pole: `lat 63.5513, lon 59.9691, hd 30, km 40, sun -5.75 (the minimum reachable there), AGL 120` → green aurora band on the horizon (✅ `film_game_T1_twilight_aurora.png`, dev `film_aur_2.png`; dark scene - raise exposure/eye adaptation a little); `lat 59.6929, lon -0.2173, hd 330, sun -5` → blue twilight, nebula + star cluster + a sky-island waterfall column (🟡 `film_aur_0.png`). Aurora is thin at 60-63°; go above 65° for curtains (A3 shows them from orbit). City lights (colony): verified from orbit - see A5 (sun -12°, alt 250 km, looking down); at low altitude they were not in my twilight frames (not searched).

## (E) LANDING spot — flat meadow, striking backdrop
| # | `findSite({kind:'clearing', seed})` | lat, lon | heading | sun | preview | notes |
|---|------|----------|---------|-----|---------|-------|
| E1 | **seed 5** | 27.4301, 135.1179 (ground 1,627 m ≈ 244 m above sea) | 90° (toward the backdrop) | 12°, +46° | ✅ `film_game_E1_clearing_s5.png` (dev: `film_b2_5.png`) | open meadow, sky islands + waterfall column over the horizon, ridges 1.9 km high within 15 km. Use `alt 25, pitch -1°`, then `autopilot.land`. |
| E2 | seed 1 | 31.7356, 32.9983 (1,563 m) | 210° | 12°, -70° | 🟡 `film_b2_1.png` | grass clearing with trees at the edge, islands above. |
Caveat: B2 may scatter trees into the clearing (flatness is checked at 60/150/400 m, not tree-free); the game's own `land` scenario uses the integrator's flat-spot finder instead of this one.

## (F) STATION shot
| # | pick | parameters | preview |
|---|------|------------|---------|
| F1 | **ship + station + planet** | `__game.scenario('station')` (integrator pose) | ✅ `film_game_station.png` |
| F2 | station at the limb with the Milky Way | dev: 7 station-radii (3.5 km) from "Elysia Gate" on the planet-far side, az 70°, el 18°, `setSunElevation(body, 7.44, 118.55, -4)` | 🟡 `film_b2_7.png` (variants `film_b2_6/8/9.png`) |
Station facts: kind ring, r 495 m, inclination 0.35 rad, host altitude 648 km; D2's real model is used (`model: factory`).

## Recommended order for the film
B1 arrival (nebula, ringed giant) → C approach to Elysia (limb, clouds) → A1/A2 orbital sunrise + station → A5 night settlements → A3 polar aurora → descent → D1 (sunrise glitter) → D2/D4 → D5 snow → T1 twilight aurora → E1 landing.

## Files I added for this (all in `src/world/`, mine)
`d1_scout.dev.js` (preview scene: modes site / orbit / orbit2 / station / arrive, prints exact params) · `d1_gameshot.mjs` (boots the integrated game, runs scenarios / custom page code, screenshots) · `sites.js`: new kind `'clearing'`, `siteAt()` · `world.siteAt(body,lat,lon,heading,km)`, `world.setSpin(body,deg)`.
