Benchmark build task. Carry out the task below yourself, exactly as written and at the full quality bar: don't shorten it, skip deliverables or settle for a quick version. This run is your public showcase. Record the wall-clock start time first (e.g. run `date`) so you can report the total build time at the end.

Build a single self-contained three.js HTML page: **Vaelmorrow, the Ashen Bastion**. It is an extraordinarily detailed, fully explorable dark-fantasy fortress, plus a 60-second cinematic tour film of it with a soundtrack synthesized in code.

The aesthetic is grand, melancholic dark fantasy in the tradition of the great dark-fantasy action-RPGs: colossal Gothic architecture, ruin, decay, a dying sun and a sense of vast, ancient scale. It must be an **original location with its own lore**. Don't use the names, places, characters, items, logos, UI or music of any existing game, film or book, and don't copy any famous landmark from one. It should feel like a hand-crafted level from an AAA studio, not a procedural castle or a low-poly demo.

## The fortress (all of it explorable)

Vaelmorrow crowns a granite crag above a sea of clouds. The whole site is about 700 m across, and its tallest spire rises about 260 m above the courtyard. Build these districts, each with its own character, and connect them so that you can walk through them in order:

1. **The Approach Bridge:** a 400 m stone bridge on tall arches over a misty chasm.
   - Some arches are broken, with rubble hanging over the void.
   - Gargoyles and weathered knight statues line the parapets.
   - Abandoned siege engines (a trebuchet and a battering ram) sit among scattered shields and spears.
   - Tattered banners stream in the wind, and lanterns sway on iron posts.
2. **The Gatehouse and outer walls:**
   - a barbican with twin drum towers, machicolations, arrow slits and crenellations
   - a **working drawbridge** on chains and a **working portcullis** with a winch
   - curtain walls with wall walks, and towers with conical slate roofs
3. **The Lower Ward**, a ruined town inside the walls:
   - houses with collapsed roofs, a market square with broken stalls, a well, carts and barrels
   - a crooked chapel, and a graveyard with leaning headstones, mausoleums and dead trees
   - crows that take off when you come near
4. **The Cathedral of the Last Flame:**
   - a nave with ribbed vaults, clustered pillars and flying buttresses outside
   - a rose window of procedural stained glass that throws coloured light shafts through incense haze
   - pews, candles, an altar and a colossal toppled statue lying across the nave
   - a pipe organ, and a **hidden crypt** beneath the altar
5. **The Cloister and dead garden:** a covered arcade around a dry fountain, a petrified tree and overgrown ivy
6. **The Aqueduct and the Cistern:** an aqueduct feeding a waterfall that drops into the chasm, and an underground cistern of columns standing in dark water
7. **The Great Keep:**
   - a spiral stair and a **working counterweight lift** of chains, gears and a cage
   - a throne hall with a monumental throne, giant pillars, chandeliers and tall windows
   - a balcony with a view over everything
8. **The High Spire:** the tallest needle of stone, with a beacon brazier at its summit
9. **Vistas:**
   - distant ruined spires on other crags and a mountain range
   - a sea of clouds below, and a huge dying sun low on the horizon
   - an enormous ruined statue of a forgotten king half-sunk into the cliffs

Environmental storytelling: let the ruin tell a story without a single line of text. Show:
- the last stand at the gate
- a barricaded door with something behind it
- an altar with fresh candles in a dead place
- a knight's armour slumped against a pillar facing the sun

## Architecture and materials

- **Real Gothic vocabulary:** pointed arches, tracery, ribbed and fan vaults, clustered columns, crockets, finials, pinnacles, gargoyles, buttresses, corbels, string courses, lancet windows, rose windows, battlements and machicolations. Geometry must have real depth: bevelled blocks, recessed windows, protruding mouldings, broken edges and fallen stones. No flat textured boxes.
- **Thousands of details:** use instancing for blocks, crenellations, statues, candles, rubble, ivy, roof slates and grave markers, with a seeded random variation in scale, rotation, wear and colour on each instance.
- **Procedural PBR materials, made in shaders:**
  - stone with mortar lines, chipping, staining and soot
  - moss and grime gathered in crevices and on upward faces
  - wet darkening and puddles with reflections when it rains
  - rusted iron, rotting wood, tarnished gold, torn cloth, stained glass and bones
  - triplanar mapping, detail normals and parallax where it helps

## Light, atmosphere and weather

- A dynamic sky with volumetric or ray-marched clouds, a huge dying sun (with a limb-darkened disc, corona and haze), and a moon and stars at night.
- Height fog and volumetric light shafts (god rays) through windows and clouds.
- Cascaded or otherwise high-quality soft shadows; hundreds of torches and candles with flicker, with the nearest few casting shadows.
- Drifting ash, embers from braziers, rain with streaks, splashes and wet surfaces, lightning that lights the whole scene, and wind that moves banners, cloth, trees and fog.
- **Time of day:** a slider that changes sun position, colour, sky, fog and shadows continuously.
- **Weather:** clear, overcast, rain, thunderstorm, ash fall and thick fog, with smooth transitions between them.
- **Atmosphere presets**, each a full look: Dying Sun, Ashen Dusk, Blood Moon, Grey Dawn, Thunderstorm and Moonlit Mist.
- **Post-processing:** ACES tone mapping, bloom, ambient occlusion (SSAO or GTAO), anti-aliasing (SMAA or TAA), depth of field for cinematic shots, colour grading for each preset, subtle film grain and vignette.

## Interactivity (every feature must really work, and be tested)

- **Exploration modes:**
  - **Walk:** first person, with collision against all architecture, gravity, stairs and slopes, jumping, running, and head bob you can turn off
  - **Free-fly:** WASD plus the mouse, with adjustable speed
  - **Tour:** the 60 s film path, plus three shorter guided tours
- **Interactions** (E on a highlighted object):
  - open and close doors and gates on their hinges
  - pull a lever to raise and lower the drawbridge
  - work the winch to lift the portcullis
  - ride the counterweight lift, with the counterweight visibly moving the other way
  - ring the cathedral bell
  - light torches and braziers, and ignite the beacon on the High Spire
- **Hidden passages:**
  - a statue in the cloister that swivels to reveal a stair
  - an illusory wall that dissolves when struck
  - the crypt entrance that opens when all the cathedral candles are lit
- **Life:** crows, bats at night, swaying chains and banners, falling leaves and dust, flickering fires, and the waterfall
- **An elegant dark-fantasy UI, made in code with CSS and SVG and no image files:**
  - a title screen
  - a compass bar with district names
  - a minimap drawn from the real layout
  - interaction prompts
  - a settings panel for quality, time, weather, presets and the audio mix
  - a photo mode that hides the UI and has a free camera with depth-of-field controls
  - a fast-travel list of districts
- **Performance:** level of detail (LOD), frustum and distance culling, instancing, merged static geometry, shader warm-up and quality tiers. Target 60 fps at 1920×1080 on a modern desktop GPU in walk mode, and report what you measure.

## Sound (all synthesized in code, with spatial audio)

Use Web Audio with HRTF panning, and no samples, audio files or libraries. It should include:
- wind that howls louder and higher as you climb, and whistles through arrow slits
- rain on stone, and thunder delayed by the lightning's real distance at the speed of sound
- distant tolling bells, crows and bats
- torch crackle near torches, and footsteps that change between stone, wood, gravel and water
- creaking doors, chains and gears, grinding stone and the clank of the lift
- the cathedral's reverb, much bigger than outside
- a melancholic procedural score of choir and strings, made with formant and additive synthesis, that changes by district and time of day

## The 60-second cinematic tour (what `renderAt` plays)

- 0-8 s: the dying sun over a sea of clouds. The camera rises out of the chasm mist to reveal the bridge and the silhouette of the fortress.
- 8-18 s: a glide along the bridge past gargoyles and siege wreckage. At the gatehouse the drawbridge lowers and the portcullis rises.
- 18-28 s: through the gate into the Lower Ward, with ash drifting, crows bursting into flight and the graveyard sliding past.
- 28-40 s: into the cathedral, with stained-glass light shafts through incense haze and the toppled statue. The crypt opens behind the altar.
- 40-50 s: a storm rolls in, with rain and lightning outlining the spires. The camera climbs the outside of the keep along the flying buttresses.
- 50-60 s: the summit of the High Spire. The beacon ignites, and the camera pulls back to a vast wide shot of the whole fortress as the dying sun breaks through the storm. End on that frame.
- The camera moves smoothly and cinematically, with eased motion and gentle banking. Cut only where it is motivated, and use at most four cuts.

## Pure code only

Every piece of geometry, every texture, every effect, every sound and the whole UI are generated by code at runtime. The only external dependency allowed is three.js. Not allowed:
- image, audio, video, model, HDRI or font files
- samples or recorded impulse responses
- base64 or data-URI blobs, or pre-baked data tables
- anything made by another tool or AI model and pasted in
- physics or audio libraries

The UI may use installed system fonts through CSS. Note in `NOTES.md` how you kept it pure code.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Other renders may be running on this machine's GPU at the same time, so expect it to be shared.

1. `castle.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map.
   - Opened normally, it shows the title screen and is fully explorable, with sound starting after the first click.
   - `window.renderAt(t)` (t in seconds) poses everything for time t of the 60 s tour and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
   - `window.renderAudio()` (async) returns the tour's soundtrack as 48 kHz stereo float PCM, produced by the same synthesis code the live page uses, and identical on every call.
2. `castle.wav`: the tour soundtrack, 48 kHz, stereo, 24-bit, exactly 60.0 s.
3. `castle.mp4`: rendered from that same file.
   - Picture: 1920x1080, 60 fps, exactly 60.0 s (3600 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`. No UI in frame.
   - Sound: the soundtrack as AAC 320 kbps, 48 kHz stereo, starting at frame 0. Mix to about -16 LUFS integrated, with true peak at or below -1 dBTP.
   - Capture video deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg (ffmpeg is on PATH). Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu` on Windows, or run headed.
   - Render supersampled (e.g. 1.5-2x) and downscale for crisp edges.
4. `stills/`: 10-12 PNGs:
   - one for each district
   - each atmosphere preset
   - the UI (title screen, minimap and settings)
   - photo mode
5. `tests/`: an automated Playwright test script that drives the live page and proves each feature works: every mechanism, door, hidden passage, mode, preset, weather state, the time slider, fast travel and walk-mode collision. Include its output and screenshots.
6. `NOTES.md`:
   - what you built, district by district
   - the key techniques (architecture generation, materials, lighting, weather, performance and sound)
   - how you kept it pure code
   - a feature checklist with test results
   - measured fps in walk mode in three districts and under each weather type
   - the exact render commands, honest limitations, and how long it took

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly against a real AAA dark-fantasy environment.
- Is the scale overwhelming?
- Is the silhouette iconic from the bridge?
- Is every surface weathered and believable up close?
- Is the light dramatic, with deep shadows and glowing fog?
- Any flat lighting, repeated-looking instances, z-fighting, holes, floating objects, stretched textures, aliasing, light leaks or dead, static areas?

You cannot listen to audio, so check the sound by measurement instead:
- render spectrograms of every section as images and look at them
- measure loudness and true peak
- check for clipping, clicks, DC offset and unintended silence
- check that the timing of events (thunder after lightning, bells, mechanisms) matches the picture

Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s and end), and run the feature tests one last time on the final build.

Final reply:
- absolute paths to `castle.html`, `castle.wav` and `castle.mp4`
- ffprobe stats for both streams: resolution, fps, frame count, duration, audio codec, sample rate, channels and file size
- the measured loudness and true peak
- the feature-test pass count and the measured fps
- a 3-5 line summary
- the total build time
