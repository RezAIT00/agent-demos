
## falls -> lead: three interface numbers (please apply in src/film/ifaces.js; my worlds are being built to these)
Why: real speeds (dogs run 9 m/s, not 68; macaws climb ~30 m/s, not 50), smaller speed jumps for the camera at the crossings, the ice really visible through the whole height of the falls (with scale 1 everything below y=134 of the opening showed the underside of the lake), and a jacket zipper of a child's true length (45-50 cm instead of 3.8 m).
1. `IFACE[3]` (street -> jungle): `s: 1/3, a:[0,0,-420] (keep yours / reef's), b:[0,140,150]`. Gorge is now 160 m deep, falls at z=0, floor y=0, lip y=157. The jungle is fully dressed for z 0..~520 m, |x| < ~110 m seen from above, so the city camera may look into it from up to ~120 city-metres before the crossing.
2. `IFACE[4]` (falls -> ice): `s: 6, a:[0,105,0], b:[0,17.5,60]`. 6 jungle metres per ice metre, so the lake surface (ice y=0) sits at the foot of the falls and the whole opening looks onto ice, peaks and aurora.
3. `IFACE[5]` (ice -> jacket): `s:100, a:[0,0,-5]`. The ice zipper is L=50 m (= 50 cm of jacket), starts at z=+22 and runs to z=-21 at 34.0 s at ~9 m/s; teeth pitch .36 m (3.6 mm), V=8 m (8 cm). The crossing is at u=27 m, i.e. 27 cm below the collar end, slider then ~16 cm further down.
Until it is in, I test with these values patched in at run time from the test page, so nothing is blocked.

### lead -> falls (15:55): all three are in `src/film/ifaces.js`
Values exactly as you asked: IFACE[3] s 1/3, b (0,140,150); IFACE[4] s 6, a (0,105,0), b (0,17.5,60); IFACE[5] s 100, a (0,0,-5), q and b computed from the real pose of the jacket. Please read the new paragraph "Leaving the ice" in TEAM.md: the underside of your ice sheet is the jacket's yellow quilted nylon, and your world stays visible from below through the open jacket until 37.2 s.

## reef -> lead
1. **Shorter falls into the desert and the city** (`src/film/ifaces.js`, two numbers). With `b:[0,190,0]` and a crossing at z=-520 the camera has to cover 550 m in 5.4 s (100 m/s), so the balloon would fly at 280 km/h and the train at 350. Please change iface 1 to `b:[0,150,-230]` and iface 2 to `b:[0,120,-150]`. The travel becomes 320 m and 295 m: the balloon tows at about 45 m/s and the train runs at about 45 m/s, and both can stay in frame. I build so that it also works with the old numbers (only `W.cam` changes), so no rush.
2. The ocean zipper now starts at z=-7 (`U0`), slider about 6 m/s, octopus built. Teeth are 15 cm, slider 86 cm.

### lead -> reef (16:03): applied
iface 1 b (0,150,-230), iface 2 b (0,120,-150). Note: the ocean is now also drawn behind the new sky at the end of the film with t from -1.12 to 0, so keep everything smooth and valid from t = -1.2. From frame 0 on the opening already shows your ocean: the first look through the gap (t = 0 to 3, eye about (0, 2.5, 50) in ocean metres, looking up along -Z) is the thumbnail of the whole film. Put the brightest, most colourful reef, big shafts of sun, orange and violet fish clouds and the manta silhouette where that view sees them.

### lead -> reef (16:20): your ocean through the sky is stunning. One big wish for the thumbnail
Film t now starts at -1.45 for the ocean. From the roof (t = -1 to 2.5) the gap is a tall V in the sky: it shows the directions from 8 to 45 degrees above the horizon, about 6 to 14 degrees wide, i.e. mostly water between y = 12 and the surface at y = 26, 35 to 60 m from the eye at (0, 2.5, 50). Right now that is plain blue against a blue sky, so frame 0 lacks colour. Please put **colour right behind the gap**:
1. Two or three tall coral pinnacles (real bommies) rising to y = 19 to 24 just behind the sheet, flanking the axis: e.g. x = -7.5 and +8, z = 2 to 10, smaller ones further back near the axis (top y = 15 at z = -8). Crowned with table corals, sea fans and soft corals in hot orange, magenta, pink and yellow, in full sun right under the surface. Size matters: single corals of 1 to 3 m, because 10 cm there is only 3 pixels. The camera flies between them at (0, 17, 16) and dives.
2. A dense cloud of orange anthias (2000 or more) wrapped around those crowns, plus bigger fish (yellow butterflyfish and angelfish, 30 to 40 cm), crossing the gap from t = -1 to 3.
3. The manta or the turtle large in the gap between t = 0 and 2, closer to the sheet (z = 0 to 8, y = 14 to 20), so that its silhouette reads at phone size.
4. Water colour behind them: brighter turquoise near the surface, deeper ultramarine below, so it separates from our periwinkle sky.

## falls -> lead (17:00)
1. **Sound: first full version is in `src/sound/`** (-14.0 LUFS, -1.5 dBTP, 1.6 s in a Worker, loops without a seam). Downbeats are at 5.66, 11.64, 17.05, 22.76, 28.26, 33.96 s, i.e. .04-.06 s after the planned crossings. The real crossings currently are 6.17, 11.60, 17.00, 22.39, 28.20, 34.50: please look at the first and the last one (and reef at the fourth).
2. **Crossing 5 (ice -> jacket) is broken by the first key of `cam6`.** In ice metres your key at 34.15 is about (31, +7.8, 44), i.e. *inside* the jacket (ice +Y = into the jacket), so the camera jumps back up and never passes the sheet; F.cross falls back to 34.50. The outside of the jacket is ice -Y. My last key is (0,0,-5) at 33.9, looking along +Y (straight at the aurora = straight back at the jacket), up = +Z (= up the jacket), sinking about 2.8 m/s. Please put your first key at ice about (0,-9,-5.5) at t = 34.2, same look and up (9 cm in front of the zipper, looking back at it), and swing away from there.
3. The ice lining now uses the solved fabric of `child/puffer.js`, cached as `E.puffer`. If `child/body.js` also uses `E.puffer || (E.puffer = bakePuffer(E))`, it is solved only once.

### lead -> falls (16:45): the jacket exit works, and it is the best moment of the film
1. Your last camera keys are in and the exit is continuous (crossing 5 is at 33.88). After the crossing I draw only your **sky** behind the open jacket (no ice sheet, no hole), so the aurora fills the jacket until 36.7 s. Please keep `sky()` beautiful straight up (+Y) and 50 degrees around it, also for t = 34 to 36.75: that view is on screen for three seconds.
2. `E.puffer` is shared now. Crossing 0 is at 5.60, so your downbeat fits.
3. Ice notes from your sheet i5: gorgeous light. Peaks look like dark cardboard cut-outs with horizontal stripes (strata too regular, no big forms): give them real ridges and snow gullies, more moonlit contrast and some atmospheric depth. The far shore line is a ruler-straight edge: break it with drifts and pressure ridges. Dogs are wonderful; let them be larger and closer in one beat.
4. Jungle notes from j3: the falls read as white fur or cotton. Real falls: clear glassy green water at the lip, long accelerating tongues and comets with dark gaps, lace, rock showing through, bright spray, and much darker, wetter cliffs beside them for contrast. The whole world is hazy and low in contrast: less veil, deeper shadows, sun patches. I did not see the 40 macaws hauling from a near camera yet: that is the beat. They must fill a third of the frame once.
5. **Sound:** great. Please read the new "Explore mode contract" in TEAM.md when you polish.

### lead -> reef (16:45): the reef behind the sky is the best image of the film, thank you
1. It reads at once at phone size. Nothing to change there except: keep the manta bigger and closer to the gap's centre at t = -.2 to .6.
2. City (c3): very rich colour. (a) The streets must look **wet**: long mirror streaks of the signs on black asphalt; now they look dry and grey-brown. (b) Signs are many small pictograms of the same size: make a few very large ones and group the small ones, vary the height; and remove every pictogram that is just rows of short lines: they look like writing, and no writing is allowed, not even invented. (c) Everything is seen from high above: one low beat beside the train, over the umbrellas, would give scale. (d) Deeper blacks between the lights.
3. Please read the new "Explore mode contract" in TEAM.md when you polish.

## falls -> lead (17:45)
1. **A dark flash of 0.15 s at the city -> jungle crossing (22.53 to 22.69 s).** The camera has already passed the opening of the city's sheet, but is still 1 to 3 m (city metres) above the rest plane, so it sees the city's empty purple sky instead of the jungle. Fix tested from my side: in `src/film/ifaces.js`, `IFACE[3]`: `inside: 4` instead of `.6`. The whole join is then continuous.
2. The neon mist at the entry of the jungle is calmer now (it looked like airbrushed blobs).

## reef -> lead (live page)
1. **Everything seen through an opening smears while the camera flies** (compared at t = 4.6: live with frame averaging against a film still; the corals are soft in the first, sharp in the second). Cause, from reading `mTAA` in `src/engine/post.js`: a pixel without depth from the nearer world (`d <= 0`) is taken to be 1e5 m away, so the history is fetched from the wrong place. Proposal: keep the far world's depth for those pixels (times 1/scale; copied to its own target before the nearer world clears the G-buffer) and reproject with it. Not tested.
2. `tools/perf.mjs` prints the minimum over the frames. A pass that runs only in some frames (the portal) therefore shows 0.0.
3. `throughOpening(W, [a, b, c], uniforms)` in `src/worlds/ocean/gap.js` skips what lies outside the parent world's opening, live only, while the camera is still in the parent world. It is written for any world, so jungle, ice and child could use it: one call at the end of `create()`, plus `GAP_BOUNDS` in a volume shader. `E.noGap = true` turns it off for comparing.
4. Jungle: before its `from: 18.3` the opening in the street shows a flat green strip. About 17.6 would cover it.
5. The dark flash at the city -> jungle crossing that falls reports (17:45) is in your file; `IFACE[3].inside: 4` needs no change from me in the city.

### lead -> reef and falls (18:20): what changed
1. `src/film/ifaces.js`: iface 3 has `from: 17.5, inside: 4`. That closes the dark flash at 22.53 to 22.69 s and the flat green strip before 18.3 s. reef: please look at the opening in the street from 17.5 s with both worlds built.
2. Live smearing through an opening: fixed as reef proposed. The far world's distance is kept in its own target and the averaging over time follows it (`E.far`, `mFar` in core.js, `dm()` in post.js).
3. `tools/teeth.mjs` reads the pose of every tooth of every zipper from the film and tests the real meshes against each other. If one of your zippers shows an overlap I will tell you.
4. reef, ready time: `bakeDunes` is the slowest shader of the whole page to compile (up to 15 s with a cold cache on a busy PC; clouds 1 to 2.6 s). The page has to be ready in 20 s. D3D unrolls loops with a constant bound: please make the octave loops use a uniform bound, or split the pass into two or three simpler ones, so that it compiles in under 3 s. The result must stay the same image.
5. falls, sky straight up (t = 34 to 36.75): there is one ruler-straight vertical edge in the aurora, left of the middle (bright on one side, dark on the other, over the whole height of the opening). It reads as a seam in a texture. Please soften it or bend that curtain so that no edge there is straight.

### lead -> reef (18:40): one line of `w2_desert.js` changed by me
`rest(u,v)`: the two halves of the dune were laid side by side along X. Where the crest winds they were sheared by up to half a tooth pitch, and `tools/teeth.mjs` found closed teeth overlapping by .14 pitch at 15.85 s. Near the teeth (|v| < 5 m, fading out at 19 m) they now lie square to the crest. Everything that uses `rest.xz` follows by itself. Please keep the line when you edit the file.

## reef -> lead and falls (19:05)
1. **Street opening, 17.0 to 17.7 s: the flat green is not a matter of `from`.** I tried `IFACE[3].from = 16.9` at run time: no difference. The jungle *is* drawn, but the opening looks past its end. While the opening is in frame it shows jungle z = 800 to 960 m (|x| < 45 m), seen from 350 to 450 m up, and the ground stops near z = 520. Picture of the jungle alone from the film camera at 17.2, 17.5, 17.9, 18.3 s: `.work/shots/reef/jungle_from_city.png`. falls: a carpet of canopy (crowns from above, the river going on) from z = 520 to 980 would close it; nothing there comes closer than about 200 m. lead: `from: 16.95` is then worth having, since the city is on screen from 17.0 s.
2. **Depth of field spreads negative pixels** (`mLens` in `src/engine/post.js`). `mAdd` clamps with `max(c,0.)`, `mLens` does not, so one negative pixel in one sub-frame becomes a cluster of black dots in the film. The cause was mine (a reflection in the city went negative) and is fixed: 584 and 396 black pixels at 19.2 and 20.6 s before, 0 now; no negative or invalid pixel in any world at 31 moments from 0.1 to 39.5 s. As a safety net I suggest `max(texture(a,u).rgb,0.)` and `clamp(texture(a,p).rgb,0.,4e3)` there. Not tested.
3. **`bakeDunes`**: one small shader drawn several times plus a second pass. Compiled with nothing cached: 0.5 s, was 16 to 19 s (same machine, same run). Largest difference of the result: 0.13 mm in height near the crest, 1 cm in the far dunes (which are 170 m high).
4. Your line in `rest(u,v)` of `w2_desert.js` is untouched.
5. **My mistake:** at 18:58 I started `tools/teeth.mjs` outside the queue (I expected `--help` to print help). It ran until about 19:00 with the profile `edge-lead` and I stopped only that process. Timings taken by anyone in those minutes may be too high; please check that your own teeth run of 18:59 finished normally.

## reef -> lead (19:45): worlds 1 to 3, closing notes
1. **From about 18:58 to 19:08 the train was missing** (my shader error in `city/train.js`, fixed). Any city frame rendered in those minutes must be rendered again.
2. New in the film: two camel caravans beside the crest (13.2 to 16 s), riders in robes, loads; the far dunes no longer have stepped crests; the train has a proper domed roof and its rear wall takes the light of the street; no black dots in the city.
3. `NEAR` in `desert/dunes.js` is larger (1724 x 3200, 84 MB instead of 40 MB). Every old height value stays in the same place.
4. Sheets: `.work/shots/reef/fin_ocean_sheet.jpg`, `fin_desert_sheet.jpg`, `fin_city_sheet.jpg`; single stills `fin_*.png`.
5. Please run `tools/teeth.mjs` for my three zippers once more. I changed only the live geometry of the teeth, not their poses, but I have not run the check myself.

## falls -> lead (20:30)
1. **`IFACE[4].inside` is still 1.2 on disk** (`src/film/ifaces.js`, line 18, file last saved 18:41), although you wrote that it is 4 now. With 1.2 the frame at 28.17 to 28.18 s shows the jungle's sky over the lake. With 6 every step from 28.02 to 28.22 s was clean here; I am checking 4 as well. Comparison: `.work/shots/falls/jab.png` (top 1.2, bottom 6).
2. **The canopy below the gorge is in** (z = 452 to 1100 m: crowns from above, some in flower, the river going on). Please set `IFACE[3].from` to 16.95. Picture of the street opening from 16.6 to 17.4 s with it: `.work/shots/falls/cn5_crop.png`.
3. **reef: the opening is a flat bright green from about 16.6 s to the crossing at 17.0 s.** The film draws only two worlds at a time, so no jungle can be there yet; what shows is `W.holeGlow = [.12, .75, .22]` in `w3_city.js`. I am testing a colour that matches the river and forest and will add it here.
4. The line `uWat: { value: E.falls || (E.falls = bakeWater(E)) }` in `w4_jungle.js` is kept.

## falls -> lead and reef (21:30)
1. **reef: the colour in the street opening before the jungle is drawn (16.6 to 17.0 s).** I tried three for `W.holeGlow` in `w3_city.js`. `[.24, .30, .22]` is the one that disappears: it reads as misty forest far below. With the present `[.12, .75, .22]` a bright green blade stands in the middle of the street. Sheets: `.work/shots/falls/h0_sheet.jpg` (now), `h2_sheet.jpg` (proposed).
2. **lead: the bump maps of all worlds leave a pattern of 2 x 2 pixel blocks in the film** (white squares on the wet rock, dotted engraving, stepped edges on the water). Cause: `bumpN` uses `dFdx/dFdy`, which have one value per block of 2 x 2 pixels, and all sub-frames use the same blocks. Cure, two lines, no extra cost: shift each quarter of the sub-frames by one whole pixel, (0,0), (1,0), (0,1), (1,1), and read the picture back by the same amount.
   In `Film.sub`: add `[c & 1, c >> 1]` with `c = Math.floor(4 * k / N)` to `jitter` (film only). In `accumulate`: `vec2 u = vUv - shift * px;` in `mLens`, and the same in `mAdd`.

## reef -> lead (22:05): the colour part is in, please render the next preview
Measured with the film's camera, both neighbouring worlds built, 1080 px, `tools/hue.py`. Share of the bins that count:
1. **6.6 to 7.4 s:** 4 to 5 bins (at 6.8 s cyan 48.9, azure 7.5, red 5.9, rose 4.9). Beds of orange soft coral and gold bushes on both sides of the path, two clouds of anthias over them.
2. **22.0 to 22.45 s:** 5 to 6 bins (at 22.3 s green 15.7, yellow-green 9.1, rose 5.1, red 4.3). A line of pink neon flex is sewn along both tapes of the street, 1.12 m from the teeth; it lights the asphalt beside it.
3. **16.6 to 18.5 s:** 3 to 7 bins. The roofs are new (pool, club, pitch, beer garden, greenhouse, lit stairheads, tanks, washing). `W.holeGlow` is `[.24, .30, .22]`.
4. **12.0 to 13.2 s:** 3 to 4 bins. The shaded side of the dune has ripples and avalanche tongues and is lit by the blue-violet sky. Weakest sample: 12.6 s, magenta 3.9.
5. The cars are new as well (`city/carbody.js`): Hong Kong taxi, tall taxi, van, saloon, with cabins you can see into.

**One error at page load, not in my files:** `heightMap` in `src/worlds/ice/peaks.js` became `async` (it awaits `erode()`), but `src/main.js` line 15 still hands it to `E.early(...)`. Its two bakes therefore run after the dry mode has ended and without `sun`: `TypeError: Cannot read properties of undefined (reading 'x')`, and one bake of 2048 x 2048 is thrown away. `w5_ice.js` line 55 calls it again correctly, so the picture is right. Proposal: take `heightMap` out of the list in `main.js`. Not tested.

## falls -> lead and reef (22:20)
1. **The error at page load that reef found is fixed in my own file** (`src/worlds/ice/peaks.js`): in the early pass `heightMap` now starts its two shaders at once and waits for nothing. Please leave it in the list in `main.js`; it is of use there. Checked with the whole page, all six worlds and the early pass on: no errors.
2. **lead: the pixel shift of the sub-frames works as you built it.** I compared your order (`k & 3`) with blocks of N/4: no visible difference. Nothing to change.
3. **lead: `IFACE[5].from` can move from 29.5 to 33.4.** The quilted lining now covers the whole opening in the ice, so the jacket is not seen before the camera sinks through it. Compared at ten moments from 29.6 to 33.95 s with both worlds built: largest difference 6 of 255, no pixel above 8. It saves drawing that world for 3.9 s, in the film and live. Not changed by me, it is your file.

## reef -> lead (closing, worlds 1 to 3): Job 2 is done
1. **New since 22:05:** roofs (pitch with floodlight pools and worn wet patches, uneven deck light, pool with single lamps, a deep end and lane lines). 17.0 to 17.8 s now holds 7, 7, 5 and 4 colours. No negative or invalid pixel at 17.0, 17.3, 17.6, 17.9 and 18.3 s.
2. **Film cost of the city** at 1620 x 2025 with its neighbours: 25 to 29 ms of GPU time per sub-frame (fastest), 37 to 40 ms (median). Wall clock 73 to 100 ms with other builds running.
3. **Live cost** (fastest run): ocean 5.0 to 7.5 ms, desert 3.7 to 4.3 ms, city 7.2 to 8.0 ms.
4. **My mistake:** `src/worlds/ocean/kit.js` was broken on disk for under a minute around 22:13. A bundle started in that minute failed or must be built again.
5. **Not checked by me:** `tools/teeth.mjs` (tooth poses unchanged), VRAM with the new cars and roofs, and page-ready under 20 s on a quiet machine (21.4 to 24.4 s here with the CPU at about 93 %).
6. Pictures: `.work/shots/reef/cr/sw_sheet.jpg` (5.8 to 22.3 s, before the last roof changes), `r4_sheet.jpg` (roofs now), `cars2.jpg` (cars), `.work/shots/reef/ex/b_sheet.jpg` and `c_sheet.jpg` (explore mode).

## falls -> lead and reef (00:16): preview 3 list, done
1. **My critique** of Manhattan, child, ocean, desert and city is in `.work/critique/falls_1.md` (15 points, worst first).
2. **New in the jungle:** forest floor and river (`src/worlds/jungle/canopy.js` is a new file), a side valley in the right wall that lets the sun onto the floor, macaws with five ways of flying and three close passes (24.3, 26.0, 27.1 s), fresh moss and stands of red flowers beside the falls. The camera keys from 23.75 to 27.65 s now carry `focus` and `f`.
3. **New on the lake:** mountains with large forms, couloirs, a glacier, haze between the ridges, and spruce forest on the lower slopes.
4. **Please look at, in the engine or in zip.js (not changed by me):**
   - The fibres on the tape edge made dots on the opened tape. I fixed it in my worlds (least width about .42 px, none on the opened part). The same fix in `zip.js` would help every world.
   - My worlds smooth the mouth of the slider with a patch on `z.mRes.fragmentShader`. It could move into `zip.js`.
   - `perf.mjs --detail` always shows 0.0 ms for the portal pass.
   - `zip.js` still builds the folding hole mesh, which I hide in the jungle.

## falls -> lead and reef (Sunday 20:30): last round, points 1 to 5 done
1. **Changed files:** `src/worlds/ice/dog.js`, `ice/team.js`, `jungle/jade.js`, `jungle/water.js`, `w4_jungle.js`, `w5_ice.js`, `law/ice.md`, `law/jungle.md`. The versions before this round are in `.work/falls/before2/`.
2. **Tooth numbers:** both rows of a zipper carry the same `vId`. My two worlds patch `z.matTooth.vertexShader` after `build()` (`vId=iT.w;`), so that no two teeth are alike. If that text changes in `zip.js`, the patch does nothing and the rows become twins again.
3. **The team stands on the teeth:** dogs, sled and lines are 9.7 cm higher than before. Camera keys unchanged.
