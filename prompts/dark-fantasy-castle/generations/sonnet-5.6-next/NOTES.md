# Vaelmorrow, the Ashen Bastion

A dark-fantasy fortress on a granite crag above a sea of clouds: explorable in the browser, with a 60-second film and a
soundtrack that the same page synthesises. One HTML file, three.js 0.180.0 from jsdelivr, nothing else.

| File | What it is |
| --- | --- |
| `castle.html` | the whole thing. Title screen, walking, flying, photo mode, tours, the film, `window.renderAt(t)`, `window.renderAudio()` |
| `castle.wav` | the film's soundtrack: 48 kHz, 24-bit stereo, 60.000 s, written by `renderAudio()` |
| `castle.mp4` | the film: 1920x1080, 60 fps, 3600 frames, H.264 High, AAC 320k |
| `stills/` | stills from every district, every atmosphere preset, the interface and photo mode |
| `tests/` | the Playwright feature tests, their output and screenshots, audio checks, frame-rate data, the purity audit |
| `src/`, `tools/` | the 30 hand-written modules and the build, render and measurement scripts |

**To play:** open `castle.html` in a current Chrome or Edge (it needs internet once, for three.js), click
*Enter the Bastion*. Building the world takes about 13 to 20 seconds on the test machine. `?quality=low|medium|high|ultra`
picks a tier (default high).

## The place

> *When the sun began to fail, the keepers of Vaelmorrow shut a single flame beneath their altar and waited for someone
> to carry it back to the height. Their king would not. He left his crown on the seat, and the road has been empty since
> the siege.*

Vaelmorrow was raised so that the dying sun would never be without a home. Its keepers tended the Last Flame under the
cathedral altar and a great beacon on Vael's Needle, the spire that was to hand the fire back to the sky. The Unlit King
held court halfway up and never lit it. The besiegers came along the Pale Causeway; the Vigil Gate was opened from
within. Nothing in the game says so in text beyond a title-screen paragraph, place names and the short captions of the
guided walks; the rest is left to what is lying about: where the defenders fell, a door barricaded from outside with
claw marks on the inner side, candles still burning on an altar in an empty city, one knight sitting against a pillar
facing the sunset. The location, names, lore, sculpture and music are original to this build.

## What was built, district by district

The walk runs south to north in this order. The crag with its bridge is about 750 m from end to end; the tip of the
spire's iron needle stands 260 m above the courtyard.

1. **The Pale Causeway** (approach bridge). About 390 m of road on tall pointed arches that vanish into cloud. Two spans
   are broken, one torn open along its east side and one holed, with masonry caught mid-fall over the void, and a rope
   barrier left by whoever came after. Gargoyles on corbelled ledges under the parapet, knight statues on pedestals
   (two headless), torn banners, swinging iron lanterns, a trebuchet with its arm fallen and counterweight spilled, an
   abandoned battering ram slung on chains, shields, spears, arrows, carts and thrown stones thickening toward the gate.
2. **The Vigil Gate.** Twin drum towers with machicolations, arrow slits, crenels and conical slate roofs; a drawbridge
   on chains worked by a lever; a portcullis worked by a winch; two great doors; a guard room; curtain walls with
   walkable wall walks, stairs and flanking towers. **The last stand:** a barricade of carts and sharpened stakes with
   one gap forced through, defenders lying where they held the line facing the gate, those who came through it, arrows
   standing in the timbers, and their captain still kneeling against a planted greatsword beside the fallen standard.
3. **The Sootmarket Ward.** Ruined half-timbered houses, a market with stalls, a well, carts and barrels, a crooked
   chapel with a bell you can ring, and the Keepers' Rest graveyard with railings, headstones, mausoleums, dead trees and
   one tended light. Crows sit on ridges, rails and the ground and take off when you come near. **The barricaded door:**
   planks nailed from outside, furniture heaped against it, claw marks scored from the inside edge, light underneath, two
   eyes between the boards, and it shudders when something strikes it.
4. **The Cathedral of the Last Flame.** Clustered piers, arcade and clerestory, ribbed vaults, flying buttresses, twin
   towers and a carved front, a steep roof holed where the vault below fell. A great rose and five lancets throw
   coloured shafts through incense haze onto the floor. Pews, chandeliers, candle stands, a swallow's-nest organ, the
   altar with fresh candles, and the **Fallen Keeper**, a colossal statue lying broken across the nave. Light all seven
   great candelabra and the altar grinds back to open the **crypt**: a candlelit stair, keepers' tombs, an ossuary and
   the small pale Last Flame.
5. **The Cloister of the Quiet Keepers.** An arcaded walk round a dry fountain and a petrified tree, ivy, and a keeper
   statue that **swivels** to uncover a reliquary.
6. **The Drowned Cistern and the Weeping Aqueduct.** A stair down to columns standing in black water; a section of wall
   that is not there (**strike it** and it dissolves to a treasury). Above, the aqueduct is walkable from the water
   tower out to where it breaks and the water leaps into the chasm; beyond, a ruined three-storey viaduct strides west.
7. **The Great Keep.** Ground hall, a 22 m spiral stair, a working **counterweight lift** (cage, chains, turning gear
   wheels, a weight that sinks as you rise, call levers on both floors), the Hall of the Empty Seat with throne, the
   crown left on its cushion, pillars, chandeliers and tall windows, and the West Gallery with a view over everything and
   a knight's armour slumped against a pillar facing the sun.
8. **Vael's Needle** (the High Spire). A bridge from the throne hall to an outer stair that winds to a summit under a
   crown of eight stone ribs and an iron needle, with the **beacon brazier** you can light.
9. **Vistas.** A mountain wall at the edge of the world, thirteen far crags carrying ruined strongholds, rock needles
   rising out of the cloud, the sea of clouds itself, the huge limb-darkened dying sun, and the **Forgotten King**, a
   colossal crowned figure half sunk in the cloud and rock to the south-east.

## How it is made

### Generation
- Everything is placed by code with seeded random numbers, one seed per district, so the world is the same on every load.
  The finished world is about 7.1 million triangles, with 88 interactive objects and 146 light sources carrying 766
  individual flames.
- A Gothic kit builds pointed arches from their two circle arcs, moulded archivolts, traceried rose windows and lancets,
  clustered columns with capitals and bases, ribbed groin vaults, flying buttresses, pinnacles with crockets,
  machicolations, corbel tables, round towers with conical roofs, straight and spiral stairs, and chains.
- Statues are sculpted as signed-distance fields, meshed with surface nets, given baked occlusion in the vertex colours
  and swapped for a coarser mesh at range (knights, mourner, saint, gargoyles, the King, slumped armour, skulls).
- Static geometry is merged into spatial cells per material and detail class; repeated pieces (blocks, boulders, skulls,
  rubble and so on) are instanced with per-instance scale, rotation and tint.

### Materials
- Sixteen PBR layers (two masonry stones, cobble, flagstone, slate, rock, wood, iron, gold, bone, plaster, marble, soil,
  bark, statue stone, dressed stone) are painted by shaders into two texture arrays at start-up (1024 px at high, 2048 px
  at ultra), with a 96³ noise volume.
- One triplanar uber-material adds parallax occlusion on masonry, large-scale colour variation to break tiling, moss on
  upward faces and in joints, soil drifts, settled ash, wetness with rippled puddles, and awareness of whether a surface
  is indoors. Cloth, foliage, stained glass, glowing things, water, wings and the dissolving wall have their own shaders.

### Lighting and atmosphere
- A custom deferred renderer: three-target G-buffer; sun or moon with four shadow cascades; hundreds of flickering torch,
  candle and brazier lights drawn as instanced light volumes, the four most relevant casting cube-map shadows;
  half-resolution horizon ambient occlusion and screen-space reflections; a half-resolution atmosphere pass with high
  cloud, a ray-marched cloud sea below the crag, and volumetric fog with shadowed in-scattering (god rays).
- The cathedral's coloured light is computed analytically: each point asks which window the sun is shining through and
  what colour the glass is there, with its own shadow map, both on surfaces and in the haze.
- Indoor spaces are described as simple volumes that darken sky light, add haze and warmth, and choose the reverb.
- Sky: analytic atmosphere keyed over the hour, a limb-darkened sun with corona, moon and stars. Lightning has a bolt, a
  sky flash and its own shadow map.
- Weather (clear, overcast, rain, thunderstorm, ash fall, thick fog) and the six presets (Dying Sun, Ashen Dusk, Blood
  Moon, Grey Dawn, Thunderstorm, Moonlit Mist) are sets of numbers that blend smoothly; a time-of-day slider runs the
  clock. Rain streaks, splashes, wetness that builds and dries, drifting ash that settles, embers, dust motes, leaves,
  waterfalls with mist, bats at night, and wind that drives cloth, chains, foliage and lanterns.
- Post: temporal anti-aliasing while playing (jittered sub-frame accumulation for the film), depth of field, bloom, ACES
  tone mapping, a grade per preset, film grain and vignette.

### Performance
- Frustum culling per merged cell plus distance culling by detail class, statue LODs, instancing, and merged geometry.
- Screen-space passes test only the indoor volumes near the camera; distant shadow cascades are redrawn every 2nd, 5th
  and 11th frame while playing; point and window shadow maps are cached until something moves.
- All shaders are compiled during the loading bar. Four quality tiers, switchable in Settings (texture and shadow sizes
  apply on reload).

### Sound
- Every sample is computed in JavaScript: wind (with resonant whistles through slits, louder and higher with altitude),
  rain with thousands of individual drops, fire, water, drips, modal bells, thunder at three distances, crows, bats,
  footsteps on stone, wood, gravel and water, creaks, chains, ratchets, stone grinding, lift clanks, and a score of
  formant-synthesis choir, additive strings and a low drum that changes with district and hour.
- Positional sounds use HRTF panners. Reverbs are generated impulse responses, one per kind of space, cross-faded as you
  move (the cathedral's is the longest and largest). Thunder is delayed by its real distance at 343 m/s.
- The film mix is composed on an offline context with the same engine and mastered in code (ITU-R BS.1770 loudness to
  -16 LUFS, then a true-peak limiter).
- Two things were needed for `renderAudio()` to return identical samples every call: Chrome adds a node's several inputs
  in no fixed order, so offline mix points are wired as binary trees; and Chrome's positional audio in an offline render
  was not repeatable while a live AudioContext was running, so the live one is paused while the offline one works.

## The film

Four shots, **three cuts**; every move is a Hermite spline with limited tangents, eased, with gentle banking.

| Time | Shot |
| --- | --- |
| 0-8 s | rises out of the chasm mist into the dying sun over the cloud sea; the causeway and the bastion appear |
| 8-18 s | glides along the causeway past a gargoyle and the wreckage while the drawbridge falls and the portcullis climbs |
| 18-28 s | through the gate into the ward; crows burst up; the graveyard slides past |
| *cut* 28-40 s | into the cathedral: shafts, haze, the Fallen Keeper, the candelabra lighting, the crypt opening |
| *cut* 40-50 s | the storm: up the outside of the keep between its flying buttresses, with rain and lightning |
| *cut* 50-60 s | the beacon catches; pull back to the whole fortress as the sun breaks through; the film ends on that frame |

`renderAt(t)` poses the mechanisms, lights, weather, crows and camera from `t` alone, resets everything a previous frame
could have cached, and renders one frame with two jittered sub-frames. No wall clock is involved: every particle is a
pure function of time. A test renders four times, renders others, renders the four again in reverse, and compares hashes.
The very first call also draws and discards twenty warm-up frames, so the graphics driver has settled (see limitations).

The finished MP4 was checked by extracting frames at the start, every 3 s and the last frame (`tests/mp4_frames/`), and
the camera path is scanned by `tools/clearance.mjs`, which reports how much of each frame is within 3 m of the lens and
how dark it is, every 0.1 s. That review caught a camera that flew through a flying buttress at 45 s (the first full
render was thrown away), a geometry fault that made steep flying buttresses bulge instead of arch, a crow passing close
enough to the lens to look like a black rag, a statue base that looked like melted wax, a comb-like distant viaduct and a
crypt opening that read as a flat panel. All are fixed in the delivered film.

## Pure code

- The only dependency in the page is three.js 0.180.0, loaded through an import map from jsdelivr.
- There are no image, audio, video, model, HDRI or font files, no samples or recorded impulse responses, no data URIs,
  base64 blobs or pre-baked tables, no physics or audio libraries, and nothing made by another tool and pasted in.
- Textures are painted on the GPU at start-up; geometry and collision are generated in JavaScript; all sound, including
  reverb impulses, is synthesised; the interface is CSS and inline SVG built in code, using fonts already on the system.
- The numbers written into the source are hand-chosen design values (layout coordinates, material settings, camera keys,
  chords, colour grades) and the two K-weighting filter coefficient sets published in ITU-R BS.1770.
- `node tools/build.mjs` only concatenates `src/*.js` into `src/page.html`. No minifier, bundler or asset step.
- Loaded from disk, the page makes exactly three requests: itself and the two three.js files (`three.module.js` and the
  `three.core.js` it imports) from jsdelivr.
- `node tools/audit.mjs` scans the built page for outside URLs, data URIs, long encoded runs, asset loaders, network
  calls, string evaluation and large number tables. Its output is in `tests/purity.txt`: the one thing fetched is three.js
  (the other URL in the file is the SVG namespace name).
- playwright-core drives the browser for tests and rendering, and ffmpeg encodes. Neither contributes content.

## Feature checklist and test results

**74 of 74 feature tests pass** on the final build (quality high, Microsoft Edge on the RTX 3090, run 2026-12-01 13:34 UTC).

Setup in the tests uses a small test surface (teleport, aim); actions under test are real key, mouse or interface
events, and every assertion reads the running world. The one exception is the whole-route walk: `tests/route.js` opens
the doors, drawbridge and portcullis, finds a path through the walking collision, then drives the game's real walking
code with the walk key held, one simulation step at a time, for about 2 km.

**That walk was added last, and it found two real defects that 72 passing tests had missed,** because each of them
teleported to its own starting place. A slot about a metre wide ran across the whole causeway some 13 m from the
starting point, hidden under the paving: walking forward from the start dropped you into the clouds (running just
cleared it). And the aqueduct could only be reached by jumping, because its walkway's collision overlapped the top steps
of the water tower stair. Both are fixed, and both are now tested.

Full output: `tests/output.txt`; data: `tests/results.json`; screenshots: `tests/screenshots/`.

| Requirement | Result |
| --- | --- |
| Real GPU, title screen, silent until the first click | pass (3/3) |
| **The whole route walked on foot, in order**, start to summit, and the first steps from the start with real keys | pass (2/2) |
| Walking: gravity, run, jump, head bob on/off, stairs (wall walk, keep spiral, spire) | pass (7/7) |
| Collision: parapet, curtain wall, cathedral piers and walls, falling off the road | pass (4/4) |
| Free flight with speed control; photo mode (UI hidden, free camera, depth of field, capture) | pass (2/2) |
| Drawbridge lever, portcullis and winch, great gate doors | pass (4/4) |
| Nine hinged doors | pass (9/9) |
| Counterweight lift and its call levers | pass (2/2) |
| Bell, torches, braziers, beacon | pass (4/4) |
| Hidden passages: swivel statue, illusory wall, crypt from seven candelabra | pass (3/3) |
| Barricaded door; crows, bats, swaying lanterns and chains, leaves, fires, water | pass (4/4) |
| Six weathers with smooth transitions | pass (6/6) |
| Six atmosphere presets, distinct from one another; time-of-day slider | pass (8/8) |
| Compass with district names, minimap and large map, settings, fast travel to 12 places | pass (4/4) |
| Three guided walks and the live cinematic tour | pass (4/4) |
| Sound: beds, altitude wind, footsteps by surface, thunder delay, reverb by space | pass (6/6) |
| `renderAudio()` and `renderAt(t)` repeatable | pass (2/2) |
| No page or console errors in the whole run | pass (1/1) |
| Storytelling scenes (last stand, barricaded door, altar candles, slumped knight) | not an automated test: built; the barricaded door is also tested |
| PBR materials, shadows, volumetrics, cloud sea, sky, rain wetness, post effects | not an automated test: seen in `stills/` and the film; no automated image test |
| LOD, culling, instancing, merging, shader warm-up, quality tiers | not an automated test: in code; tiers switched by the settings test |

<details><summary>Every test with its measurement</summary>

| | Test | What was measured |
| --- | --- | --- |
| pass | boot: runs on the real GPU, not a software rasteriser | NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0 |
| pass | boot: title screen is shown with its menu | Enter the Bastion / Watch the Cinematic Tour / Guided Walks / Settings / Controls |
| pass | sound: is silent until the first click, then starts | AudioContext running at 48000 Hz |
| pass | sound: beds are audible: analyser sees signal on the master bus | rms 0.050 |
| pass | sound: wind rises with height, rain and fires are heard, the score follows the district | wind 0.17 on the road, 0.49 at 215 m; 6 fires in the gate; themes bridge, cathedral, spire |
| pass | walk: gravity drops the pilgrim onto the road | fell 3.5 m to y=0 |
| pass | walk: W walks and Shift runs faster | walk 6.5 m, run 12.9 m in 1.5 s |
| pass | walk: Space jumps and gravity brings you back | rose to 0.82 m |
| pass | walk: head bob moves the eye and can be switched off with B | amplitude on 0.049 m, off 0.000 m |
| pass | walk: walking on from the starting point crosses onto the causeway (real keys, no running) | from z=534.5 to z=511.7, feet at y=0.00 |
| pass | walk: the whole route is walkable on foot, in order, from the start to the summit | 11 legs, 2004 m, 7.8 min of walking with only W held, no teleport after the start: Vigil Gate 399 m, Sootmarket Ward 59 m, Keepers' Rest 73 m, cathedral nave 88 m, Cloister 57 m, Drowned Cistern 90 m, Weeping Aqueduct 156 m, Great Keep 158 m, throne hall 92 m, West Gallery 31 m, summit of Vael's Needle 801 m |
| pass | collision: the causeway parapet holds | stopped at x=6.03 (parapet inner face 6.37) |
| pass | collision: the curtain wall stops you | halted at z=104.873 |
| pass | collision: cathedral piers and aisle walls are solid | never nearer than 1.27 m to the pier axis (collider 0.93 + body 0.34); wall stop x=15.21 |
| pass | collision: stepping off the road falls into the clouds and recovers | raised drawbridge leaves the pit open; woke at z=140 |
| pass | walk: stairs: climb to the wall walk | y=13 on the curtain wall |
| pass | walk: the keep's spiral stair climbs 22 m to the throne hall | arrived at y=22 |
| pass | walk: the High Spire's outer stair winds upward | climbed from 22 m to 41.749 m |
| pass | modes: V toggles free flight; Space and C move vertically; wheel sets speed | speed 16 -> 19 m/s |
| pass | mechanism: the lever lowers the drawbridge, and its collision follows | "Pull the lever — lower the drawbridge"; walked across to z=116.842 |
| pass | sound: footsteps follow the surface: wood, stone, gravel and water | drawbridge:wood causeway:stone graveyard:gravel cistern:water, 240 step sounds |
| pass | mechanism: the lever raises the drawbridge again | down -> up -> down |
| pass | mechanism: the closed portcullis blocks; the winch raises it | blocked at z=114.14, then walked under |
| pass | mechanism: the great gate doors swing shut and block, then open | shut gate stopped at z=98.47 |
| pass | doors: guard-door opens and closes on its hinges | shut -> open -> back |
| pass | doors: chapel-door opens and closes on its hinges | shut -> open -> back |
| pass | doors: cathedral-doors opens and closes on its hinges | shut -> open -> back |
| pass | doors: cathedral-side-door opens and closes on its hinges | shut -> open -> back |
| pass | doors: cloister-door opens and closes on its hinges | shut -> open -> back |
| pass | doors: keep-doors opens and closes on its hinges | shut -> open -> back |
| pass | doors: house-door-a opens and closes on its hinges | shut -> open -> back |
| pass | doors: house-door-b opens and closes on its hinges | shut -> open -> back |
| pass | doors: house-door-c opens and closes on its hinges | shut -> open -> back |
| pass | mechanism: the counterweight lift carries you up while the weight sinks | pilgrim 0 -> 9.5 -> 22 m; weight 20.6 -> 1.7 m |
| pass | mechanism: the call lever brings the lift down again and you can ride back | called down from below and up from above |
| pass | mechanism: the bell tolls when its rope is pulled | swinging 21.0 degrees |
| pass | mechanism: a torch can be snuffed and lit again | torch-3 |
| pass | mechanism: a cold brazier can be lit | brazier-2 |
| pass | mechanism: the beacon on the High Spire ignites | beacon burning at 212 m |
| pass | story: something knocks behind the barricaded door | knock and a pair of eyes between the boards |
| pass | hidden: the keeper statue swivels to reveal a stair, which can be walked | walked down to y=-4.1 |
| pass | hidden: the illusory wall is solid until struck, then dissolves | solid at x=-90.44; after the strike reached x=-86.992 |
| pass | hidden: lighting all seven candelabra opens the crypt beneath the altar | 7 of 7 lit; walked down to y=-5.6 |
| pass | life: crows take off when you come near | 5 crows in the air |
| pass | life: lanterns, chains and chandeliers sway | 24 of 24 hanging things moving |
| pass | life: bats fly only after dark; ash, leaves and waterfalls are present | bats 0 by day, 90 by night; 146 light sources, 381 flames drawn here |
| pass | weather: overcast transitions smoothly from the settings panel | cover 0.74 rain 0.00 ash 0.00 fog x1.5 wet 0.08 |
| pass | weather: rain transitions smoothly from the settings panel | cover 0.80 rain 0.70 ash 0.00 fog x2.1 wet 1.00 |
| pass | weather: storm transitions smoothly from the settings panel | cover 0.85 rain 1.00 ash 0.00 fog x2.2 wet 1.00, lightning struck |
| pass | weather: ashfall transitions smoothly from the settings panel | cover 0.70 rain 0.00 ash 1.00 fog x2.5 wet 0.61 |
| pass | weather: fog transitions smoothly from the settings panel | cover 0.50 rain 0.00 ash 0.00 fog x6.2 wet 0.22 |
| pass | weather: clear transitions smoothly from the settings panel | cover 0.46 rain 0.00 ash 0.00 fog x1.0 wet 0.00 |
| pass | sound: thunder is delayed by the distance of the strike at 343 m/s | 305 m -> 0.89 s, 984 m -> 2.87 s |
| pass | sound: reverb follows the space: open air, cathedral, cistern | open (1.3 s tail) -> cathedral (6.8 s) -> cistern |
| pass | presets: dyingsun applies a complete look | hour 17.6, clear, mean RGB 124/85/69 |
| pass | presets: ashendusk applies a complete look | hour 18.25, ashfall, mean RGB 56/33/34 |
| pass | presets: bloodmoon applies a complete look | hour 23.2, clear, mean RGB 61/14/22 |
| pass | presets: greydawn applies a complete look | hour 6.7, overcast, mean RGB 72/75/82 |
| pass | presets: thunderstorm applies a complete look | hour 17.1, storm, mean RGB 40/42/54 |
| pass | presets: moonlitmist applies a complete look | hour 22, fog, mean RGB 50/65/91 |
| pass | presets: the six looks are visibly different from one another | closest pair ashendusk / bloodmoon, distance 31.8 |
| pass | time: the slider moves sun, sky, fog and shadows continuously | 97 samples, largest step 0.034; frames at 06:30/13:00/17:36/22:00 mean 88/86/96 117/120/125 123/84/68 15/23/44 |
| pass | ui: fast travel: every district is reached on solid footing | 12 destinations |
| pass | ui: compass turns with the pilgrim and names districts | Vigil Gate, Drowned Cistern |
| pass | ui: minimap is drawn from the real layout and follows you | 70 colours in the ward view; large map opens with M |
| pass | ui: settings panel: tabs, quality tiers, audio mix and head bob | internal sizes 1200x675 1440x810 1600x900 1600x900 |
| pass | modes: photo mode hides the UI, frees the camera, focuses and captures | DoF changed pixels by 3.3/255; captured 1600x900 PNG, 2.4 MB (download fired) |
| pass | tours: guided walk "siege" plays with captions and restores the world | 44 s, captions "The Pale Causeway" … "What the Besiegers Left" |
| pass | tours: guided walk "flame" plays with captions and restores the world | 58 s, captions "Cathedral of the Last Flame" … "Beneath the Altar" |
| pass | tours: guided walk "ascent" plays with captions and restores the world | 56 s, captions "The Great Keep" … "The Hall of the Empty Seat" |
| pass | tours: the cinematic tour plays live with its soundtrack | film clock 2.6 s -> 4.6 s with audio |
| pass | film: renderAudio(): 60 s of 48 kHz stereo, identical on every call, at about -16 LUFS | sha256 ebbb437a2ee8a9a3… twice; -16.04 LUFS, -1.60 dBTP |
| pass | film: renderAt(t) is deterministic, even after other frames and live play | t=12.5:4f7fc9a1 t=37:f0f6b1f2 t=46.6:2ee38aa3 t=58:86d02b8c |
| pass | health: no page errors or console errors during the whole run | clean console |

</details>

## Measured frame rate, walk mode, 1920x1080

High tier at 1920x1080 on an NVIDIA GeForce RTX 3090, measured by `tools/fps.mjs`: about six seconds of walking (real key presses, the head turning) per row.

| District | Weather | Live fps | Median frame, ms | 99th percentile, ms | One frame including GPU, ms | Card busy |
| --- | --- | --- | --- | --- | --- | --- |
| Pale Causeway | clear | 53 | 18.1 | 19 | 8.2 | 39% |
| Pale Causeway | overcast | 52 | 18.1 | 19 | 8.3 | 28% |
| Pale Causeway | rain | 55 | 18.1 | 19 | 8.1 | 39% |
| Pale Causeway | thunderstorm | 55 | 18.1 | 19 | 8.3 | 38% |
| Pale Causeway | ash fall | 55 | 18.1 | 19 | 8.6 | 38% |
| Pale Causeway | thick fog | 55 | 18.1 | 19 | 9.3 | 41% |
| Sootmarket Ward | clear | 55 | 18.2 | 19 | 13.2 | 48% |
| Sootmarket Ward | overcast | 55 | 18.1 | 19 | 15.2 | 50% |
| Sootmarket Ward | rain | 54 | 18.2 | 19 | 14.4 | 33% |
| Sootmarket Ward | thunderstorm | 55 | 18.1 | 19 | 13.8 | 52% |
| Sootmarket Ward | ash fall | 55 | 18.1 | 19 | 13.1 | 49% |
| Sootmarket Ward | thick fog | 55 | 18.1 | 19 | 13.4 | 51% |
| Cathedral | clear | 54 | 18.1 | 19 | 13.4 | 51% |
| Cathedral | overcast | 54 | 18.2 | 19 | 15.2 | 52% |
| Cathedral | rain | 53 | 18.3 | 36 | 17.6 | 50% |
| Cathedral | thunderstorm | 55 | 18.2 | 19 | 14.2 | 52% |
| Cathedral | ash fall | 55 | 18.1 | 19 | 13.6 | 52% |
| Cathedral | thick fog | 55 | 18.2 | 19 | 13.5 | 55% |
| Cloister | clear | 55 | 18.1 | 19 | 10.7 | 41% |
| Throne hall | clear | 53 | 18.1 | 19 | 9.7 | 38% |
| Spire summit | clear | 55 | 18.1 | 19 | 6.0 | 38% |

**How to read this.** Headless Edge on this machine delivers animation frames at about 55 Hz at most: a blank page
measured 18.0 ms per frame. A live figure of 53 to 55 fps therefore means the page made essentially every frame the
harness offered; it cannot show 60. The column "one frame including GPU" is not capped: it times drawing a frame and
waiting for the GPU to finish it, and the 60 fps budget is 16.7 ms. All rows are within it except the cathedral in rain
(17.6 ms), which is also the one row whose 99th percentile shows a missed frame.

**With the card shared it is much worse.** An earlier run, while other jobs kept the card 50 to 100 % busy
(`tests/fps_gpu_contended.json`, an earlier build), gave 21 to 55 fps in the ward and 19 to 54 fps in the cathedral,
with 99th-percentile hitches of up to 217 ms. The table above was taken when nothing else was using the card (0 % busy
before launch), so "card busy" there is this page's own load.


The frame-rate table was measured on the build just before the two collision fixes described above; they change two walkway colliders and one hidden slab of deck, and nothing in how a frame is drawn.

## Soundtrack checks

From `tools/audiocheck.mjs` (full report `tests/audio/report.txt`, spectrograms of the whole piece, every section and the effects bus in `tests/audio/`):

- Loudness -16 LUFS integrated (ffmpeg's EBU R128 meter), range 11.6 LU, true peak -1.6 dBTP.
- 0 samples at full scale; DC offset left -3.01e-5, right 9.30e-6; click detector: 0 candidates; 100 ms windows below -55 dBFS: none.
- Timing: thunder is heard at exactly distance / 343 m/s after each of the 7 flashes (waveform match on a render of the effects alone, correlation 0.46 to 0.80). The drawbridge pawl, the portcullis stop and the crypt stone match 6 ms after their cue, which is the delay of the HRTF filter. Where a sound is masked by others (the first candle, the beacon boom under its own rush of flame) the report says so instead of claiming a match; their cue times come from the same table the picture uses.
- In the delivered MP4 the lightning of strikes 2 to 7 appears on exactly its cue frame (0 ms, from frame brightness; `tests/audio/picture_sync.txt`). Strike 1 falls while the camera is still inside the cathedral and barely brightens the frame; its thunder arrives just after the cut.
- Fixed during these checks: a click at the 28 s cut (the listener jumped in one sample), chapel bell tolls swamping the choir indoors, an over-loud portcullis clank, a final chord cut off too sharply, and wingbeats and thunder attacks that arrived late.

## Rendering it again

Needs Node, ffmpeg on the PATH, and Chrome or Edge. Run from this folder:

```
npm install                                   # playwright-core
node tools/build.mjs                          # src/ -> castle.html
node tools/render.mjs audio                   # renderAudio() twice, compared -> castle.wav (24-bit, 48 kHz)
node tools/render.mjs video --chunk=600 --crf=17   # renderAt(i/60), i = 0..3599 -> work/chunks/*.mp4
                                              #   defaults: --quality=ultra --ss=1.5 --samples=2
node tools/render.mjs mux                     # joins the segments, adds castle.wav as AAC 320k -> castle.mp4
node tools/audiocheck.mjs                     # loudness, peaks, clicks, silence, spectrograms, event timing
node tools/clearance.mjs                      # film camera clearance and dark-frame scan
node tests/features.mjs                       # the feature tests
node tools/fps.mjs high tests/fps.json        # walk-mode frame rate
node tools/stills.mjs                         # stills/
node tools/flashcheck.mjs                     # lightning in castle.mp4 against the thunder cues
node tools/audit.mjs                          # purity audit
```

Frames are read straight back from the WebGL canvas and piped as raw RGBA into x264 (never screen-recorded), rendered at
2880x1620 and downsampled to 1920x1080 by the page's own filter. The render script stops if the WebGL renderer is a
software one.

The delivered `castle.mp4`:

- Video: H264 High, 1920x1080, yuv420p, 60 fps, 3600 frames, 60.000 s, 18.7 Mbit/s, crf=17.0, BT.709, faststart.
- Audio: AAC LC, 48000 Hz, 2 channels, 302 kbit/s (320k asked), 60.000 s, starts at 0.000 s; -16.1 LUFS, true peak -1.5 dBTP as decoded from the MP4.
- File: 142,466,779 bytes.

## Honest limitations

- **Tested in one browser on one machine:** Microsoft Edge 158 on Windows 11 with an RTX 3090 (Chrome is not installed
  here). It needs WebGL2 with float render targets. No mobile or touch controls, and no measurements on weaker GPUs.
- **Frame rate has little margin in the heavy views.** The ward and cathedral run to millions of triangles and over a
  thousand draw calls including shadow passes. On an idle RTX 3090 they cost up to 17.6 ms a frame at 1080p; when other
  programs load the card they drop frames and hitch (see the frame-rate section). Slower cards will need the medium or
  low tier, and none were measured.
- **Loading takes 13 to 20 seconds** on the test machine, because textures are painted, sculptures meshed and the world
  built on every visit. Nothing is cached between visits.
- **Collision is simplified** to boxes, cylinders, ramps and helices rather than the drawn mesh: small props and parts of
  statues can be walked through, and rubble feels smoother than it looks. The route between districts is proven walkable;
  not every corner off that route has been walked.
- **Figures are soft up close.** Knights, the saint, gargoyles and the King are signed-distance sculptures: they read
  well at walking distance but have no faces or fine carving, and the fallen saint is the weakest of them in close-up.
- **Distant scenery is simple.** Far crags, their ruins and the mountain wall are low-polygon and rely on haze; from free
  flight far outside the walls they look plain.
- **No global illumination.** Indoor mood comes from hand-placed volumes (less sky light, haze, warmth) with no bounced
  light, so some rooms look flatter than an offline render and light can be wrong near a volume's edge. Rain stops
  inside those volumes, not under every small overhang.
- **Shadows and reflections are limited:** only the four most relevant flames cast shadows; reflections are screen-space,
  so nothing off screen reflects; cistern water has no refraction or caustics; the stained-glass light is analytic and
  made for the cathedral only.
- **The score sounds synthesised.** The choir is formant synthesis and the strings are additive: atmospheric, but nobody
  would mistake them for a recording.
- **The live Cinematic Tour is softer than the MP4,** since it runs through the real-time renderer (temporal
  anti-aliasing instead of supersampling) at whatever rate the machine manages, in time with its audio.
- **Repeatability is proven per machine.** Tests hash identical frames and audio on this GPU and browser; another GPU or
  driver could differ by a level in some pixels. On this driver the first renders after switching into frame mode
  sometimes differed from later ones in about twenty pixels by one level, so the first `renderAt` call draws and discards
  twenty warm-up frames (about ten seconds, once).
- **One unexplained crash:** during one full test run the browser tab crashed in the soundtrack test, at a time when
  another job was using the machine. Memory stayed flat over five repeated renders, the same tests passed when rerun,
  and three later full runs completed without it.

## How long it took

Started 2026-12-01 01:11 and finished at about 08:06 local time: **about 6 h 55 min of wall-clock time**, working alone, with no subagents or delegation. Much of it was unattended. The film was rendered in full four times, about half an hour each: the first was thrown away when the frame review found the camera flying through a buttress; the second came before a last change to the Blood Moon preset; the third came before the two walking fixes; the fourth, the delivered one, was made from the exact final `castle.html` after it passed every test. The full test suite takes 8 to 11 minutes and was run several times.
