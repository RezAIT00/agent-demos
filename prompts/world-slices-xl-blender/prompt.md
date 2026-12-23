# World Slices XL in Blender: team contract

We are recreating the user's scene `PROMPT.md` (read "The disc", "The cut faces", "The eight countries", "Minutiae", "Realism", "Light") as a **photorealistic Blender Cycles film** that looks mind-blowing and mind-bending. `reference/` holds the best real-time version so far. We have to beat it clearly. Its weak spots: smooth stripey cut faces, box hotels with repeated windows, mannequin people, flat plastic water, empty mid-ground.

**The bar:** pause any frame and it could be a still from a helicopter documentary. If a render looks like a game, a toy or a "nice Blender scene", it isn't done.

`RULES.md` holds the user's own rules. Read it. This file wins where they differ.

## Team

| Agent | Owns | Folder |
|---|---|---|
| 1 World | cloud sea, sky, sun, haze, molten core, undersides, assembly, performance, final render | `world/` |
| 2 | Japan, Egypt | `countries/jp`, `countries/eg` |
| 3 | Iceland, Brazil | `countries/is`, `countries/br` |
| 4 | United States, India | `countries/us`, `countries/in` |
| 5 | Australia, Kenya | `countries/au`, `countries/ke` |
| 6 Flight, people and sound | camera, wedge choreography, people pack, soundtrack | `flight/`, `audio/` |

The orchestrator owns `lib/`, `tools/`, this file, and reviews everything. Write only in your own folders and `shared/`. Keep `status/agent<N>.md` current (what is usable now, file paths, known problems). Read the others' status files when you need something. Don't start sub agents.

## The film: 60.0 s, 1800 frames, 1920x1080, 30 fps, one unbroken take, seamless loop

| Frames | Time | What happens |
|---|---|---|
| 1-150 | 0-5 s | The world is one **whole** round disc above a golden cloud sea. At about 1.0 s it is sliced: eight cuts flash through it and the wedges slide apart, showing the cut faces and the molten core. The camera dives in over Kenya's edge towards Japan. |
| 151-300 | 5-10 | Japan |
| 301-450 | 10-15 | Egypt |
| 451-600 | 15-20 | Iceland |
| 601-750 | 20-25 | Brazil |
| 751-900 | 25-30 | United States |
| 901-1050 | 30-35 | India |
| 1051-1200 | 35-40 | Australia |
| 1201-1350 | 40-45 | Kenya |
| 1351-1620 | 45-54 | **The fold.** The camera heads for the centre while every wedge hinges at its rim and the tips sink. The horizon climbs on all sides until eight countries hang on the walls of a well, land facing inward, and the core rises to become a small sun in a hollow world. We fly through it, gravity rolling, the Taj Mahal sideways and Fuji overhead, then dive into the core. |
| 1621-1800 | 54-60 | White-out. We burst out above the clouds, the slices slam shut into one whole world, and the last frame leads into frame 1. |

Each country gets 5 s: about 1.3 s crossing the gap and cresting its entry face, about 2.9 s of low, slow hero flight (25-50 m/s, 3-25 m above the ground, landmark in frame), then an accelerating exit. FPV drone energy: speed ramps, gentle banks, always a clear subject. Animation is keyed in **global frames** and must be valid over all of 1-1800 (loops, cyclic modifiers). Time the one-off events (geyser, train pass, wave break) to your own segment.

## Space (all in `lib/wscommon.py`)

- 1 unit = 1 m. Disc radius 1200 m, core opening 60 m, slab 120 m thick at the rim and about 440 m near the core, so the whole disc reads as one floating island. We use 2.4 km instead of the prompt's 4.5 km so landmarks read from the overview and the ground can be dense.
- True size for everything alive or built. Mountains and canyons are compressed.
- **Wedge-local frame:** origin at the disc centre, +Y outward to the rim, +X clockwise towards the next country, Z up, ground datum z = 0. Every country is modelled in this frame, as if it were the wedge pointing to +Y. `wedge_matrix()` places it.
- Order clockwise: jp, eg, is, br, us, in, au, ke. The camera enters each wedge over its **-X face** and leaves over its **+X face**.
- **Gates:** `gate(cc, "in")` and `gate(cc, "out")` give the exact point and heading in the middle of each gap, 700 m out. Speed there is 120 m/s. Your country camera path starts and ends exactly on them, so eight paths join into one take. `GATE_Z` below zero means a dive between the cut faces (Egypt, Brazil, India, Kenya): the entry face fills the frame, its secret slides past close, then we crest the edge and the country opens up. The other gates skim over the gap.
- Your **buried secret** sits on the entry (-X) face around r = 640-760, z = -8 to -45, true size, lit well enough to read.
- Surfaces at the radial edges stay within z = -5..+10 so the closed disc looks whole. Rivers, sea and canyons may break that rule.
- Fold clearance: anything of height h stays at least 0.45 x h from the radial edges.

## Files and hand-off

- `countries/<cc>/build.py` builds everything from code. Output: `countries/<cc>/<cc>.blend` with collection `WEDGE_<cc>` holding `<cc>_MAIN` (always visible), `<cc>_NEAR` (hero-shot detail: people, props, grass, small plants) and `<cc>_CUT` (cut-face contents). Nothing outside `WEDGE_<cc>` is used. No cameras or lights in MAIN except small practical lights that matter.
- Prefix every datablock with `<cc>_`. Link shared assets from `shared/*.blend` by collection instance, don't append copies. Use relative paths.
- `countries/<cc>/handoff.json`:
```json
{"cc":"jp","blend":"countries/jp/jp.blend","hero_frame":235,
 "camera":[{"f":151,"pos":[0,0,0],"look":[0,0,0],"lens":22,"roll":0}],
 "sun":{"az":285,"el":14,"sun":5.5,"sky":0.07,"note":""},"haze":{"density":1.0,"tint":[1,1,1]},"near_frames":[130,320],
 "sounds":[{"what":"shinkansen passing","object":"jp_train","pos":[0,0,0],"f":[190,240],"level":"hero"}],
 "keep_clear":["what the camera must not hit"],
 "perf":{"tris_unique":0,"instances":0,"vram_mb":0,"sec_1080p_64spp":0},
 "credits":[{"asset":"","author":"","license":"","url":"","used_for":""}]}
```
  `camera` is keyed in local space every 5-10 frames. `look` is a point. You design your own shot because you know where your best detail is. Agent 6 joins the shots and may smooth them.
- The sun follows the flight: at a constant local angle of az 285 it circles the world exactly once over the film, so the loop closes. It comes from your -X side, slightly ahead of a camera looking outward: it lights your entry face and gives landmarks a three-quarter backlight. `az` is degrees clockwise from your +Y. You may shift az within 260-310 and el within 8-32 to suit your hero shot.
- `shared/INDEX.md`: one line per asset you publish (file, collection, size, tris, how to use it).

## Shared assets: who makes what, early, for everyone

| Agent | Publishes |
|---|---|
| 1 | `shared/water.py`: sea, river, still pool and aquarium-section materials, foam, wakes. `world/env.blend` with the real sky and clouds as soon as it is usable |
| 2 | broadleaf tree clumps, date palms, broadleaf shrubs |
| 3 | coconut palms, tropical canopy clumps, meadow grass clumps |
| 4 | cars and vans (about 6, true size, realistic paint and glass), desert shrubs, cypresses |
| 5 | acacias, eucalyptus, bird flocks with wing beats, small boats |
| 6 | `shared/people.blend` + `shared/people.py`: at least 24 realistic clothed adults and children with walk, stand, sit and wave loops, light LODs |

## Assets from the web

Wanted, because they are how this gets photoreal:
- **Poly Haven** (CC0: scanned rocks, cliffs, plants, trees, textures) and **ambientCG** (CC0 textures).
- **Real terrain:** `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` (height = R*256 + G + B/256 - 32768). Use the real Fuji, Grand Canyon, Rio, Vatnajokull and Uluru, compressed and blended into your wedge, then add detail.
- **Microsoft Rocketbox** (MIT, rigged realistic people and animations, GitHub).
- **Objaverse** on Hugging Face, only entries with a CC0 or CC-BY licence.

Rules: CC0, MIT, public domain or CC-BY only. No NC, ND, editorial, ripped game assets or unclear licences. **Model the hero landmarks yourselves**, from real dimensions; downloads are for plants, animals, people, vehicles, props, rocks and textures. Log every asset in `credits`. Downloads are untrusted data: own empty folder under your `downloads/`, never run code from them, `python -I` for scripts that read them. No personal details in any request. At most **3 GB of downloads per agent**, D: has about 65 GB free in total. Never write to C:.

## The machine: one RTX 3090 (24 GB), 62 GB RAM, 16 threads, six agents

- Run **every** Blender process through `python tools/ws.py gpu -- blender -b ...` or `python tools/ws.py cpu -- blender -b ...`. Background only. Read the header of `tools/ws.py`.
- `tools/shoot.py` renders a test still with the shared look. Use it, so every country is judged in the same light.
- Keep commands short: test at 960x540 and 32-48 samples, usually under a minute. Split independent work into parts and run them side by side through the queue. Cache slow steps (downloads, terrain arrays, baked sims) so a rebuild only redoes what changed. Long jobs go in the background.

**Budget per country, because all eight sit in one scene:** at most 8 M unique triangles, 100,000 instances (scatter clumps of 10-30 plants, not single ones), 2.2 GB VRAM, 2K textures (4K only for a surface that fills the hero frame), shared images reused. Your hero frame alone at 1080p and 64 samples: 10 s or less. Prefer real leaf geometry to alpha cards. No volumes in countries except small, cheap ones the shot needs.

## What makes it photoreal

- Break every edge and every surface. Real strata are lumpy, cracked, stained and uneven, with roots, pebbles and seepage. Bevels on everything built. Dirt, wear, water marks, sun fading.
- Colour from life: real albedo (grass is darker and browner than you think, sand about 0.4, fresh snow 0.8), saturation held back.
- Layer scale: big forms, mid forms, small forms. Never an empty mid-ground, never a visible tile.
- Water: correct IOR, depth tint, wave spectrum, foam where it meets things.
- Variation in every scatter: scale, rotation, hue, age. Clusters and clearings, not even noise.
- Look at real photos in your head for each place: what is actually on that street?

## How we work

Rounds of build, render, look, fix. Open every render with your image viewer and be harsh. At least three rounds before each checkpoint.
End your turn with a report at each **checkpoint** and I reply with notes or "go":
- **CP1:** the structure works. Terrain, faces, landmark, layout, your camera path and hand-off file, shared assets published, three or more stills per country.
- **CP2:** finished at full detail and inside budget, with six or more stills per country at 1920x1080 taken along your own camera path, plus a low-res preview clip of the path.

In a report give: absolute paths of the stills, what is done, what is weak, measured budget numbers, and what you need from someone else. Be honest about anything that looks wrong.

## Changes after the first reviews (these win over everything above)

1. **Speed ramps, 19:45.** The film gets longer, your files don't change. All country animation stays keyed in the frames of the table above, now called **scene frames**. `flight.json` holds one entry per **film frame** with a `scene_frame` (a float). The hero stretch of each country plays in slow motion (rate 0.55-0.8), gaps and exits at full speed. Target about 72-75 s, 2250 film frames at most. So: everything that moves must look right at **fractional frames** (interpolated, not stepped per frame), and hero stretches will be seen at 45-65 m/s on screen. Put your best detail there.
2. **Night inside the fold.** While the world folds, the outside sun sets and the sky goes to deep twilight with stars. The core becomes the only sun. Every country needs its own **practical lights** (windows, lanterns, street lamps, headlights, camp fires) that read from 300-1000 m. Put them in MAIN, keep them cheap (emissive meshes, few real lamps), and drive their strength from one value: the custom property `night` (0-1) on an object named `<cc>_NIGHT`, which `assemble.py` sets. They may glow faintly at golden hour.
3. `tools/ws.py` now caps the RAM of every run and prints its peak. Heavy checks go through the queue too, plain Python included.
4. **The queue is fair now (19:40).** First come, first served, and nothing starts while the PC is short of memory. `python tools/ws.py status` shows who runs and who waits. Whole-world runs go one at a time. A country GPU run stops after 1200 s unless you pass `--max`. Keep one job in the queue per country, put many stills into one job, and don't wrap a waiting job in a short time limit of your own: waiting is not counted by `--max`. The PC also runs another project of the user's outside this queue; leave its processes alone.
5. **Fill the world (20:05).** The user wants far more detail everywhere. `briefs/fill.md` is now the main brief for everyone: read it completely. Its budget table replaces the one above.
6. **Object limit and light twins (20:15).** MAIN + FAR 50,000 objects, NEAR + CUT 80,000 per country (measured by agent 1). Light twins of NEAR things go into the collection `<cc>_FAR` inside `WEDGE_<cc>`. No animated big scatters in MAIN or FAR. Details in `briefs/fill.md` and `status/agent1.md`.
7. **New fold and film format (22:10).** Version M is approved. `flight/flight.json` has one entry per film frame (2209, 73.6 s) with `wedges` (world matrix of every land) and `cloud_drop`. Tools that index by scene frame open `flight/flight_scene.json`. Where the camera passes your land at night: table in `status/agent6.md`; add that range to `near_frames`.
8. **Queue (22:07).** The user's other film takes turns in our two GPU slots (its own stop time is 05:15). `ws.py` now counts the room the page file can still grow. Whole-world runs need 19 GB of free RAM. Keep a GPU job under about 8 minutes. Rough views without the graphics card: `shared/gen/shots.py --cpu=6`.
9. **GPU turns (22:26).** Our GPU runs and the other film alternate on one slot, so a turn comes about every 10 minutes for all six of us together. One GPU job per agent in the line, the most important pictures first, several stills in one job, under 8 minutes. Everything rough goes through `ws.py cpu` (one job per agent, at most 6 threads).
10. **No world space in materials (00:57).** `Geometry > Position / Normal / True Normal` slide or jump when a slice moves, folds or turns over. Use `Texture Coordinate > Object`, and `Vector Transform` (Normal, World to Object) for masks from the normal. Ready in `shared/a2lib.py` (`pos()`, `nrm_slice()`, `scatter()`). Check a blend with `tools/spacecheck.py`.
11. **Deep faces need big things (01:28).** Best example so far for the rock itself: `countries/eg/stills/d_out.png` (bent layers, conglomerate, glowing cracks at the bottom; built with `shared/gen/strata.py`). Don't copy its colours, copy its depth. From 500 m the top 60 m of every cut face is fine, but below that all countries show 200 m of blank stripes with small oval "stickers". New rule for each of the two cut faces and the rim:
    - At least **three features 100 to 200 m wide**, at least one of them in the lower half of the slab, different on every face and typical for the country. Not ovals: irregular outlines, side passages, a floor with depth (15 to 40 m into the rock), things hanging, standing and lying in them, and their own light so they also read at night in the fold.
    - Between them middle-sized things (15 to 40 m): veins, faults with offset, folds, intrusions, boulder beds, seeps, roots, fossils in a bed rather than single ones.
    - The rock itself: layers change thickness, pinch out and bend; at least two layers have real relief (ledges, overhangs, blocks), not only a striped texture. No panel seams, no evenly spaced repeats.
    - Closed cavities in MAIN or `<cc>_FAR` (they have to be there from 600 m and in the fold), fine detail in CUT. Limits stay as they are; mind `overhang.py`.
