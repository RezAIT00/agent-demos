# Prismhold: Realms: build notes

**Provenance.** This version was made at the owner's request: turn the game's global Lens switch into biome-like **Realms**, so the world itself is made of regions that each wear one Lens for good. The original build, with the global Lens switch, was kept: it is untouched in `C:\Users\Ryner\demos\prismhold\KEEP-lens-switching-original\`, and its ledger and notes are copied to `prior/` here. The old global switch still exists as the setting **"Unify the world in one Lens"** (off by default).

Everything here is code. The only external file is the pinned three.js module (import map, jsdelivr 0.187.0); `tools/audit.js` checks the shipped HTML for external URLs, data URIs, base64, asset loaders, 200-number tables, `Math.random` and library names, and finds none (one false positive: the word "notch" in a leaf shader).

Folder map: `prismhold-realms.html` (built by `node build.js` from `src/`), `prismhold-realms.wav`, `prismhold-realms.mp4`, `realm_atlas.png`, `border_matrix.png`, `stills/` (37), `tests/`, `tools/`, `FEATURES.md`, this file, `prior/` (old ledger and notes), `work/` (plan, logs, plans for the trailer locations, scratch scripts; `work/PLAN.md` is the running log).

---

## 1. What changed and why

| Area | Change | Why |
|---|---|---|
| `src/shared/07_realms.js` (new) | the realm map: a pure seeded function of seed and position, shared by the main thread and every worker | one source of truth for meshing, rendering, UI, audio and tests |
| `04_gen.js`, `09_worker.js`, `06_light_mesh.js` | every column carries its realm (Lens, deep-Neon depth, ground height); the mesher writes the Lens into each vertex (byte 6 and 7 of the 24-byte vertex) and per-mesh Lens masks | the renderer must know a block's Lens without asking the map per pixel |
| `src/main/08_realm_render.js` (new) | the multi-Lens renderer (section 3) | the whole point of the brief |
| `00_gfx.js`, `06_lens_core.js`, `07_lens_kit.js` | scissored passes, per-Lens chunk filter, outlines that fade with distance | per-region passes must not cost a full frame each, and far terrain looked hard-edged |
| `30_entities.js`, `05_batches.js` | every box carries a Lens (instance attribute); a crossing turns the boxes over one by one | entities take the Lens at their feet |
| `46_realms.js` (new) | realm state, hysteresis, arrival card, mood, atlas data | live game integration |
| `51_ui_zrealms.js` (new), `style.css`, `51_ui_screens.js`, `52_input.js`, `53_progress.js`, `61_commands.js` | Realm Atlas (M), arrival card, UI skin by realm, Unify setting, four milestones, `/bench` that flies across borders | brief |
| `56_audio.js` | foley by the realm where it happens, per-realm ambience, music arrangement moves on the next bar, an envelope fix (section 8) | brief |
| `62_atlas_export.js` (new), `tools/atlas.js`, `tools/border_matrix.js` | atlas and border-matrix export from the running game | deliverables |
| `70_film.js`, `71_film_scenes.js` (rewritten) | the realm trailer, deterministic `renderAt(t)` | deliverable |

Everything else (crafting, villages, bosses, redstone-like engineering, saving) is untouched and still passes its original 49 tests.

---

## 2. The realm map

**Cells.** Jittered grid, 640 blocks between cell centres (440 in the Cinder Deep). Each cell holds one Lens. Every column belongs to the cell that minimises *distance + a climate/biome pull* (the pull is capped at `MU = 0.22` cell spacings, and a gentle domain warp makes the edges wander), so borders lean toward biome borders instead of running on straight Voronoi lines. **Measured**: realms wholly inside the 4096-block atlas window have an equivalent diameter of 400 to 1000 blocks in 86 % of cases (median 753, 10th percentile 630, 90th 1006, max 1099); the shapes are irregular, the longest side of a realm reaches 3456 blocks. The biome 24 blocks either side of a border differs at 56 % of border samples, against 47 % for random pairs of points 48 blocks apart, so the biome pull is real but modest (`tools/mapstats.js`). I lowered the pull from 0.32 to 0.22 because stronger pulls broke the two guarantees below.

**Guarantees, solved on a hero set.** Around spawn (radius 3400) the cells are assigned together: Classic Pixel goes to the home cell, every other Lens gets a cell within 1750 blocks of spawn (hardest-to-place first), the rest take the best Lens none of their neighbours wears, and a repair pass removes clashes. Adjacency is read from a lattice of samples (40 blocks apart) plus cell-corner linking. Outside the hero set the same rule is applied lazily by cell priority. **Measured**: all twelve Lenses lie within 2000 blocks of spawn on seed 1234 and on ten other seeds (`tools/realmcheck.js`: 12 of 12 each time; test 51 checks five more). Test 52 finds no two neighbouring realms with the same Lens on 9251 realm-to-realm neighbours over three maps (66 distinct Lens pairs). **Not guaranteed**: sampling every 8 blocks finds 5 corner contacts between same-Lens cells on seed 2024 (seed 1234: none); the 40-block lattice cannot see a contact thinner than that.

**Pairings.** Each biome family has a weight for every Lens (weight 1 = best fit); a cell takes the best weight left after its neighbours' Lenses are ruled out, with seeded noise so the same biome does not always map to the same Lens. First choices and the reasons, quoted from `PH.REALM_PAIRING`:

| Biome family | Best Lenses (weight) | Why |
|---|---|---|
| plains (spawn) | Classic 1, Console 0.35, Anime 0.3 | the readable, 16-texel world a player starts in |
| flower meadow | Watercolor 1, Anime 0.4, Paper 0.25 | colour that bleeds: pigment on wet paper |
| oak and birch forest | Photoreal 0.95, Console 0.5, Clay 0.3 | old forests reward soft light, depth and moss |
| Gloamwood | Neon 0.85, Photoreal 0.55, ASCII 0.4 | a dark place; Neon lets it glow from within |
| redwood taiga | Photoreal 0.8, Console 0.75, Woodblock 0.4 | fog-bound pines read well through short draw distance and vertex wobble |
| snow and ice | Handheld 0.9, Woodblock 0.45, Blueprint 0.3 | white fields collapse gracefully into four shades of an LCD |
| alpine peaks | Photoreal 1, Handheld 0.35, Blueprint 0.3 | scale, haze and light |
| desert | Clay 1, ASCII 0.5, Paper 0.3 | soft, hand-shaped heaps: clay with thumbprints |
| badlands | Blueprint 1, Clay 0.6, Woodblock 0.3 | terraced canyons already look like survey contours |
| savanna | Anime 0.95, Clay 0.45, Watercolor 0.3 | golden grass and a huge sky suit cel colour and bold outlines |
| jungle and mangrove | Paper 1, Neon 0.3, Watercolor 0.3 | layered leaves become layered cut paper |
| cherry hills | Woodblock 1, Anime 0.45, Watercolor 0.4 | blossom hills are the classic subject of a carved ink print |
| warm ocean | Neon 0.7, Anime 0.6, Watercolor 0.5 | coral reefs glow |
| cold ocean | Woodblock 0.9, Handheld 0.4, Blueprint 0.3 | stormy grey coasts are a woodblock wave |
| deep ocean | ASCII 0.8, Blueprint 0.5, Handheld 0.4 | open deep water is mostly empty: sparse glyph rain |

**Names.** Generated from the Lens and the landscape: a Lens-flavoured prefix (five per Lens, for example Lumen/Silverleaf for Photoreal, Claypot/Slipglaze for Clay) plus a landscape noun ("The Canopy of Seepwash", "The Whiteout of Ink", "Glyph Deeps"). Checked: 121 of 121 hero realms have a name whose prefix belongs to their Lens. Realm ids are 28-bit and unique per cell; a bug where the plain hash was point-symmetric (cell (1,5) and cell (-1,-5) shared an id, so the second took the first's name in the atlas) was found by reading the atlas and fixed (see section 8).

**Caves, the deep.** Decision: *caves inherit the realm of the column above them*, so a cave under the Watercolor realm is Watercolor. Below a seeded depth (about y 2 to 14 by column, ragged by up to 4 blocks as a mosaic of its own) the overworld becomes the **Neon Deep**, one realm under all the others, where "the Realms end and only lines remain" (a shrine tablet says so). Test 53 asserts both.

**Other dimensions.** The Cinder Deep has its own cells by biome (ash plains, basalt forest, fungus forest, lava sea): the test finds 9 Lenses there. The Pale Reach is six angular wedges plus a heart disc; the six Lantern Spires (radius 50, angle `i/6·2π + 0.26`) each stand in a different Lens: neon, anime, watercolor, woodblock, blueprint, paper (test 54).

**Nominal lookup.** Sky, mood, UI skin and music use the realm without the border mosaic (`nominalInfoAt`), so the music does not flicker when the player walks through the band.

---

## 3. The multi-Lens renderer (`08_realm_render.js`)

One frame, up to twelve Lenses, every pixel in the Lens of its own realm.

1. **ID pass.** All visible geometry (opaque, cut-out, entities, transparent) is drawn flat with its realm's Lens in an 8-bit target plus depth. Sprites do not write ID. Its vertex shader animates leaves and water from the shared clocks, which the code now sets itself before the pass (a stale clock here made repeated frames differ; section 8).
2. **One pass per Lens on screen.** A Lens draws only the chunks that hold its blocks plus a one-chunk margin (so screen-space effects stay honest at borders), through its normal pipeline (shadows, G-buffer, post chain), scissored to the screen rectangle those chunks project to. Entities and sprites are drawn in every pass. Masks are kept per layer (surface and deep) so a Neon pass is not spent on deep meshes.
3. **Composite.** Each Lens's output is copied only where the ID pass names that Lens. Sky pixels come from the camera realm's Lens, cross-faded from the realm before it over seconds. A Lens that is still being baked in the background draws as Classic Pixel until it is ready. The Prism Lantern overrides the ID inside its bubble.
4. **Haze.** Far ground fades toward the colour of the camera realm's sky (sampled from 96 hashed sky pixels), by horizontal distance, so a distant realm sits under the sky of the one you stand in without a hard edge. Strength is 1.0 live; the trailer sets 0.5 for the drone flight and 0.35 for the aerial so the distant realms stay distinct.
5. **Shimmer.** (a) *Seam*: where the ID changes between neighbouring pixels at the same depth, a prismatic spectrum is mixed in. (b) *Veil*: a faint curtain above every realm edge, raymarched in 30 log-spaced steps through a toroidal 1024×1024 world texture (R = Lens + 1, G = border density, B = ground height), strongest looking along the border and in the air above it, and switched on only when a border is within 160 blocks.

**Screen-space Lenses work per region** because each Lens runs its whole chain on its own pass and only its own pixels survive the composite. The cost is a known one: in a frame where the camera stands in a Blueprint realm, the compass and title block are drawn over the whole picture, not only over Blueprint pixels.

**Particles, water, plants, distance.** All are drawn in every pass and masked by the ID, water and leaf cards included (leaf cards are only grown by the Lenses that use them: `CARD_MASK`).

---

## 4. Border rules

- A band of whole blocks, each picking one side by clumpy seeded noise (two octaves of value noise at 2.4-block scale mixed with per-block hash), half-width 4.5 to 7.5 blocks (9 to 15 across). **Measured** (test 53, 28 parallel lines across a border, blocks of both realms counted): 6, 14, 7 and 26 blocks at four places (mean 13.3). The brief asks 8 to 16: the band is too narrow or too wide in some places.
- The ground, water and plants of a block belong to the block's realm, so a tree can stand half in one Lens and half in another.
- Shimmer as in section 3. No gaps (the ID pass is the single authority for each pixel), no double draw (each pixel is copied from exactly one Lens), no depth fighting (the seam uses ID and depth of the same pass). Test 55: 706 of 712 sampled pixels at a border carry the Lens of their block and 712 of 712 are copied from the ID pass (the six that differ were not analysed one by one).

---

## 5. Game integration

- **Realm state** follows the player's feet with 0.7 s hysteresis on the nominal realm; `G.lens` follows it. Sky, sun, clouds, fog and a mood tint (`ENV.mood`) blend from the realm before to the realm now over a couple of seconds.
- **Entities** take the Lens at their feet; on a crossing a shimmer plays and their boxes change Lens over about one second in a mosaic (`BOX_LENS`, `BOX_MIX`). Test 57 follows a sheep from Papercraft to Woodblock (73 ticks).
- **UI skin** (body class `lens-<id>`) follows the realm. The **arrival card** ("Entering The Coast of Carved", with the Lens's own plaque) shows once per realm per six seconds.
- **Audio.** Foley uses the Lens style of the realm *where the sound happens*, not of the listener (test 59: a block broken in Papercraft sounds Papercraft while the listener stands in Woodblock). Each realm has an ambience pad and noise colour, crossfaded over about 1.5 s. The music arrangement changes on the next bar line after a crossing.
- **Realm Atlas (M)**: explored 32-block tiles in realm colours with names and a legend of the twelve Lenses. **Milestones**: Border Walker, Twelve Realms, Changing Colours, Below the Lines. **Lore**: the two shrines and the archive tablet name Realms.
- **Unify** setting (`settings.unify`, off by default) restores the old global switch: number keys, wheel, `/lens`, title cycling. **Prism Lantern** projects one realm's Lens over another.

---

## 6. The trailer (`71_film_scenes.js`)

120 bpm, every cut on a half-second and on a bar line. `renderAt(t)` re-simulates from the scene start at 20 ticks per second, so the same `t` gives the same simulation. Sky, mood and music follow the camera's realm, worked out analytically from the camera path (`realmBlend`, `realmSegments`), never from frame history.

| Time | Scene | What the brief asked / what is on screen |
|---|---|---|
| 0 to 8 | `dawn_village` | dawn in the Classic home realm, a plains village; PRISMHOLD assembled from blocks |
| 8 to 22 | `drone_flight` | one unbroken flight: Classic, Blueprint (9.2 s), Watercolor (13.9 s), Handheld (18.1 s): four realms |
| 22 to 32 | `patchwork_aerial` | a high view over the patchwork (the floating labels name a Watercolor, a Neon and a Blueprint realm; Woodblock lies underneath and Handheld at the left edge), then a descent |
| 32 to 38 | `border_walk` | walking along a Papercraft | Woodblock border over the mosaic, rain |
| 38 to 44 | `border_creature` | a sheep crosses the line at 2.0 s and changes style box by box; rain over both realms |
| 44 to 50 | `mine_descent` | a minecart down a shaft into the Neon Deep |
| 50 to 56 | `blueprint_canyon` | a carved survey canyon in a Blueprint realm |
| 56 to 62 | `boss_matriarch` | the Bramble Matriarch charges out of Papercraft into Woodblock and changes style mid-attack |
| 62 to 68 | `boss_colossus` | the Geode Colossus on a Classic | Woodblock line |
| 68 to 74 | `pale_spires` | the Pale Reach: six spires in six Lenses |
| 74 to 80 | `pale_sovereign` | the Sovereign flies through the wedges and changes style at each border |
| 80 to 86 | `dusk_pullback` | pull-back at dusk over the patchwork of realms, names over them |
| 86 to 90 | `end_title` | a code-made title, fading to dark |

Locations (a drone route through four realms on dry land, the five-Lens junction, flat dry border sites, the mine, the canyon) came from `tools/plan_film.js`, `plan_flight.js`, `plan_film2.js` and `findspots.js`, which search the pure realm map; a few sites needed a levelled arena (`FS.flatten`) so that bosses and the sheep have ground.

**Music change on the bar after each crossing** (measured from `FILM.crossings`, test 62; a bar is 2.0 s):

| Scene | Crossing at | Arrangement changes at | Offset |
|---|---|---|---|
| drone_flight to Blueprint | 9.20 s | 10.00 s | 0.80 s |
| to Watercolor | 13.88 s | 14.00 s | 0.12 s |
| to Handheld | 18.08 s | 20.00 s | 1.92 s |
| border_creature | 40.00 s | 42.00 s | 2.00 s |
| boss_matriarch | 58.70 s | 60.00 s | 1.30 s |
| boss_colossus | 64.50 s | 66.00 s | 1.50 s |
| pale_sovereign (to Anime) | 75.40 s | 76.00 s | 0.60 s |
| pale_sovereign (to Watercolor) | 77.20 s | 78.00 s | 0.80 s |

Mean 1.13 s, every change on a bar line, none later than one bar. Live play (test 58): the arrangement changed 4.11 s after the crossing, on the next bar line the engine had scheduled (a live bar is longer than the trailer's).

---

## 7. Inspection log (what I looked at, what was wrong, what I did)

I read the stills, contact sheets of the trailer every 3 s, the border matrix and the atlas at full and reduced size. Findings, in the order I made them:

1. First multi-Lens frames had black or stale rectangles: the scissor must be set before the Lens target is fetched. Fixed (reordered).
2. Lenses not yet baked left holes in tool renders: now drawn as Classic until ready, and the tools prepare every Lens first.
3. A Neon pass was spent on the deep meshes in every frame: masks split by layer.
4. Far terrain was washed and hard-edged against another realm's sky: added the sky haze (first by distance, then by horizontal distance with an edge ramp and less mid-range strength) and made Lens outlines fade with distance.
5. Trailer locations: first border sites were in water or forest; the creature scene had black entities and console fog; the canyon was shallow; the Sovereign was invisible (camera 19 blocks away fixed it); the aerial started over Neon and read as a dark wedge. Each was moved, levelled, carved or re-aimed, and the frames re-read.
6. The drone flight and the aerial were murky at 1.0 haze (Watercolor's cream sky swallowed the land). Reviewed three strengths side by side; set 0.5 and 0.35, and lowered the aerial's start altitude from 265 to 205 so the patchwork reads.
7. Stills: the first realm interiors put the camera inside a canopy or against a cliff (`above` was measured from the bare ground). Now the camera rises above the tallest tree, roof or hill ahead (`topAhead` in `tools/stills.js`). The console realm still is a mountainside (a poor view), kept.
8. The arrival-card still showed no card or showed Classic in a Woodblock realm: the Lenses were not prepared in that run. Fixed in the tool; the card is photographed from above the border.
9. The atlas labelled "The Gloam of Silverleaf" over a Classic region. Cause: realm ids were 28 bits of a hash that is point-symmetric, so mirrored realms shared an id. Fixed (unique ids); atlas, border matrix and stills regenerated.
10. Audio: the first click scan flagged 16 candidates at 22, 56, 65, 66, 77 and 79 s. Inspecting the samples showed steps of 0.15 to 0.26 at 64.862 and 65.612 s: the envelope function scheduled its decay after the note had ended, so any note shorter than its decay stayed at full level and then jumped. Fixed in `Synth.env` (the release starts from where the decay has got to). Four candidates remain, at the scene cuts 22 s and 79 s, which are the intended noise bursts of the cut hits.
11. Determinism: repeated renders of one frame differed by about 15 000 pixels. Causes, found one at a time: transparent meshes were re-sorted only three per frame (film frames now sort all); the ID pass read the clocks of the previous frame (now set before the pass); a game session in the same page could replace the world while the film believed it was still in its scene (now detected); and, found last by comparing a frame rendered alone with the same frame in the sequence (PSNR 27 dB at 41 s, rain scene), the camera paths that follow the sheep or a boss read the tick interpolation of the previous frame (now set before the camera is placed). I then re-rendered all 5400 frames. Afterwards frames 180, 1020, 1500, 2460, 3660, 4500 and 5100, each rendered alone by a fresh process from the shipped HTML, are bit-identical to the frames in the MP4 (PSNR infinite).

---

## 8. Results

### Tests
`node tests/run.js`: **62 of 62 passed** on the final build (275 s, 0 console errors; `tests/output/results.json`, log `work/logs/tests_final6.log`). On this shared machine five of the earlier full runs each lost one timing-sensitive test that passed on the next run: the village sleep test (4 to 5 of 13 villagers asleep, 6 needed), the performance test (35 fps with five realms while another job was loading the machine) and, twice, the fire-spread test (it needs one of 21 planks to catch in 600 ticks, by chance). All three are tests from the previous suite or my own performance test; I made them robust without lowering what they assert (the night runs up to 3200 ticks until enough villagers are asleep; the performance test takes the 10th-percentile frame of 30; the fire is relit up to five times until the wall catches), and the last full run passed 62 of 62. Cases 1 to 49 are the previous suite (still passing). New cases 50 to 62: realm map hash and determinism (50); twelve Lenses within 2000 blocks for five seeds (51); no equal neighbours (52); band, caves and Neon Deep (53); Cinder Deep, Pale Reach and spires (54); per-pixel Lens sampling at a border view (55); Unify, Prism Lantern and unready Lenses (56); creature crossing (57); arrival card, UI skin and music on the bar (58); foley by realm (59); Realm Atlas and settings (60); performance with three or more realms on screen (61); trailer determinism and music-on-the-bar for all eight crossings (62). Per-Lens frame time in the single-Lens (Unify) path, test 9: Photoreal 7.3 ms, Classic 1.6, Neon 2.0, Anime 6.0, Clay 5.4, Watercolor 5.7, Woodblock 5.5, Blueprint 2.1, Paper 5.3, Console 2.3, Handheld 1.9, ASCII 1.6.

### Performance (`/bench`, `node tools/bench_realms.js 24 high`; 1920×1080, High, render distance 12, RTX 3090)
The machine was shared: during these runs another job was using up to 99 % of the GPU and 50 to 100 % of the CPU (I watched `nvidia-smi` and the CPU load while the bench ran), so the figures below swing widely. I ran the flight twelve times on the final build and report the spread, not one pick. The first column is a run made at 18:16 on a quiet machine with an earlier build of the same renderer.

| 24 s flight over borders, average fps | Quiet machine, 18:16, earlier build | Final build, best run | Final build, median of 12 | Final build, worst run |
|---|---|---|---|---|
| single realm in view | 88.7 (1 % low 51) | 76.6 | 65.4 | 41.0 |
| up to three realms in view | 57.7 (1 % low 33.8) | 51.9 | 34.3 | 23.5 |
| exactly three realms | 54.4 | 48.1 | 32.2 | 24.8 |
| four or more realms | 56.9 | 51.7 | 39.7 | 23.0 |
| whole flight | 57.6 (1 % low 33.9, worst frame 629 ms) | 51.8 (1 % low 27.9, worst frame 804 ms) | 33.7 | 23.6 (1 % low 5.8, worst frame 1329 ms) |

Reading it against the brief (at least 45 fps with up to three realms, at least 30 fps in the worst case): the targets were met on the quiet-machine run and in the best final-build run (51.9 fps up to three realms, 51.8 over the whole flight, GPU idle before and after), and were **not** met in the median final-build run (34.3 fps up to three realms, 33.7 whole flight; the worst-case floor of 30 fps held in 9 of 12 runs). I cannot tell from these numbers how much of the gap is the other job's load: the static-view figures in test 61, which measure the GPU cost of a multi-realm frame without chunk streaming, ranged over the runs of the suite from 54 to 204 fps with three realms (4.9 to 18.6 ms), 49 to 172 with four and 35 to 164 with five, the low ends measured while the machine was loaded. The hitches (worst frame 800 to 1300 ms) happen when new chunks are generated and meshed as the camera crosses into new land, and when a Lens is baked for the first time.

Single-realm result from the same flight: median 65.4 fps. Raw files: `work/bench_runs/*.json`, `work/bench_realms_high.json`.

### Trailer files
- `prismhold-realms.mp4`: H.264 High, yuv420p, 1920×1080, 60 fps, 5400 frames, 90.000 s, x264 slow CRF 17, GOP 120, 2 B-frames, BT.709 tagged, `+faststart`; AAC-LC 320 kbit/s (measured 319 kbit/s), 48 kHz stereo; 640 MB.
- `prismhold-realms.wav`: 48 kHz stereo 24-bit PCM, exactly 90.0 s (4 320 000 samples per channel).
- **Loudness**, measured with ebur128 on the final AAC in the MP4: integrated **-16.0 LUFS**, loudness range 6.5 LU, **true peak -1.5 dBTP** (WAV peak -1.52 dBFS). DC offset 0.00002.
- **Clicks**: 4 candidates in 90 s, at the two scene-cut hits (22 s and 79 s). Longest exact silence 12 ms.
- **Spectrogram** (`work/audio/spectrogram.png`, 0 to 16 kHz, log scale, made from the final WAV): nearly all tonal energy lies under 3 kHz (bass and pad under 300 Hz, leads and arpeggios 500 Hz to 3 kHz, a few bell tones up to 6 kHz). Vertical broadband lines mark the hits and risers: the rising sweeps at about 3, 7.5, 29.5, 47 and 72 s, the noise bursts of the cut hits at the scene starts, the rumble at 56 s (Matriarch). The high-frequency floor changes with the style of the section: bright and noisy (red above 8 kHz) at 0 to 11, 33 to 41 and 45 to 58 s, nearly empty (dark above 6 kHz) at 22 to 30, 41 to 45 and 60 to 80 s where the Lenses are soft (Watercolor, Woodblock, Photoreal pads). I did not find gaps, DC drift or a lone narrow-band whine.
- **Frames**: extracted from the final MP4 at the start, every 3 s and the end, and read (`work/mp4frames/`). The last frame is deliberately near black (the title fades out).
- **Stills**: 37 PNGs, all 1920×1080: 01 to 12 every realm from inside (one per Lens); 13 to 21 nine borders (Classic|Woodblock, Watercolor|Photoreal, Neon|Handheld, Anime|Console, Anime|Blueprint, ASCII|Paper, Paper|Woodblock, Handheld|Clay, Photoreal|Classic); 22 the aerial with five Lenses in view; 23 the sheep mid-crossing; 24, 25, 27, 33, 34, 35 all six bosses; 26 the six Pale Reach spires; 28 to 32 trailer moments; 36 the Realm Atlas screen; 37 the arrival card.
- `realm_atlas.png`: 4096×4476 (4096×4096 blocks around spawn at one pixel per block, plus a legend strip), 62 realms, 46 labelled, coloured by Lens, shaded by biome and height, borders drawn dark, spawn marked, legend of the twelve Lenses with realm counts.
- `border_matrix.png`: 3840×3350, 53 tiles, one close-up for every pair of Lenses that meet on the seed-1234 map, labelled with both Lenses and both realm names.

---

## 9. Logistics

The 5400 PNG frames (19 GB, `work/frames`) were deleted after the encode to save disk; the first command below regenerates them bit for bit. Everything was rendered on the real GPU: Playwright driving Microsoft Edge with ANGLE/D3D11 on the RTX 3090 (`tools/harness.js`).

```
node build.js                                              # src/ -> prismhold-realms.html
FORCE=1 node tools/render_film.js 0 1800 work/frames       # one PNG per frame via renderAt(i/60); run 0-1800, 1800-3600, 3600-5400 in parallel
node tools/render_audio.js                                 # renderAudio() -> work/audio_raw.f32 (48 kHz stereo float32)
ffmpeg -f f32le -ar 48000 -ac 2 -i work/audio_raw.f32 -af volume=-0.7dB -c:a pcm_s24le -t 90 prismhold-realms.wav
ffmpeg -framerate 60 -i work/frames/f_%05d.png -i prismhold-realms.wav \
  -vf "scale=out_color_matrix=bt709:out_range=tv:flags=bicubic,format=yuv420p" -c:v libx264 -preset slow -profile:v high -level 4.2 \
  -crf 17 -g 120 -bf 2 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 320k -ar 48000 -ac 2 -movflags +faststart -t 90 -shortest prismhold-realms.mp4
# then, without re-encoding: tag BT.709 in the H.264 headers and put the final audio in
ffmpeg -i prismhold-realms.mp4 -c copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0 -movflags +faststart tagged.mp4
ffmpeg -i tagged.mp4 -i prismhold-realms.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -ac 2 -movflags +faststart -t 90 prismhold-realms.mp4
node tools/atlas.js 1234 realm_atlas.png
node tools/border_sites.js 1234 && node tools/border_matrix.js 1234 border_matrix.png
node tools/plan_stills.js && node tools/stills.js          # stills/
node tests/run.js [--shots]                                 # RE="a|b" runs several cases in suite order; AFTER=script.js runs a script afterwards
node tools/bench_realms.js 24 high                          # /bench numbers
node tools/audit.js                                         # pure-code audit
```

Frame rendering took 5 to 9 minutes for all 5400 frames in three parallel processes (70 to 350 ms per frame, depending on what else the machine was doing). The H.264 encode takes about 3 minutes. The soundtrack renders in about a minute. The final video was encoded from frames that the shipped HTML rendered (all 5400 re-rendered after the last determinism fix; that pass took 8 minutes per process because another job was using the machine, against 5 minutes the first time). The soundtrack was rendered earlier by a build whose audio code is the shipped code (apart from the `renderAudio` cache, which does not change the sound). The H.264 header colour tags are set with a bitstream filter, without re-encoding.

**Total build time: 6 hours 38 minutes of wall-clock time, from Tue Dec 1 17:21:39 CST 2026 (recorded in work/START_TIME.txt before anything else) to about 00:00 CST on Dec  2.**

---

## 10. Honest limitations

- **Performance.** The brief's figures were met on a quiet GPU (see the table) but not while another job shared it, and 1 % lows are about 34 fps with single frames of 150 to 600 ms when new chunks arrive across a border (chunk streaming, not rendering). The 50 ms hitch target of the previous version is still not met.
- **Realm size and borders.** 86 % of realms are 400 to 1000 blocks across, not all; the band is 6 to 26 blocks wide, mean 13.3, not always 8 to 16; borders follow biomes only weakly (56 % against 47 %); five corner contacts between same-Lens cells exist on seed 2024 at fine sampling.
- **Screen-space overlays.** The Blueprint compass and title block cover the whole frame when the camera is in a Blueprint realm. In the trailer the compass is visible over the Watercolor stretch at 15 s as well as through the Blueprint stretches (12 s and the canyon).
- **Haze is a design choice**: far land fades into the camera realm's sky, which makes the Watercolor and Handheld stretches of the drone flight (14 to 22 s) pale. At 1.0 it was worse; at 0 the realms stop sharing one sky.
- **Chunk streaming** in live play can briefly show Classic for a Lens that has not been baked yet; the first crossing into a Lens never seen in the session may hitch while it compiles.
- **Determinism.** Test 62 and seven frames re-rendered alone: bit-identical. Test 37 (older test, boss scenes): up to 315 pixels differ after other frames (mean 0.04 level); I did not isolate that residue (the frame at 61 s shows 74 differing pixels in a random-access probe). `renderAt` is deterministic for a given page; the browser's offline audio graph is repeatable to only about -60 dB between two renders, so `renderAudio()` keeps its first PCM and returns it on every call (identical, but two fresh sessions would differ in the last bits).
- **Atlas labels overlap** when the in-game atlas is zoomed far out (still 36); `realm_atlas.png` labels only the 46 realms that fit.
- **Untested live paths** (FEATURES.md "built"): the live ambience crossfade, the Prism Sweep and Block Flip transitions (still present, no longer used in the trailer), the lore text.
- **Shimmer** is prismatic and subtle by design; at 480 px tiles in the border matrix it reads as a rainbow edge, in the trailer it is mostly visible in the drone flight at 14 s and in the creature scene.
- Previous-version limitations that still apply: only the plains village style is inspected; crossbow, spear, fishing, currents, powder kegs, leaf decay and weather lightning are built but untested.
