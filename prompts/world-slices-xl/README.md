# World Slices XL

[`prompt.md`](prompt.md) asks a coding agent for the world as a vast round disc floating above the clouds, in one self-contained three.js HTML file. The disc is cut into eight wedges, one per country, clockwise:
- Japan, Egypt, Iceland and Brazil
- the United States, India, Australia and Kenya

Everything is at true scale, in metres. The disc is 4,500 m across and each wedge is 600 m thick. People are 1.7–1.8 m tall, and landmarks keep their real size where they fit: the Great Pyramid is 139 m high and the Opera House's tallest shell 67 m.
- **The disc:** the wedges stand 30–60 m apart and slowly breathe open to about 90 m and back. Rivers pour off the rim as waterfalls, and a molten core glows in the opening at the centre.
- **Cut faces:** each wedge is cut clean like a cake and shows its country's real geology. Where water meets a face, it shows like the glass wall of an aquarium. Each wedge hides one buried secret in a face, such as a painted tomb in Egypt.
- **Countries:** each has a landmark at its rim, a lived-in town to zoom into, and its own wildlife and traffic.

The prompt's "Minutiae" section lists the small, specific things each country must show at ground level, from koi in a Japanese pond to tourists on camels at the pyramids. Detail must hold up at three distances: the whole disc, a few hundred metres, and 5–30 m. The prompt also bans voxels, boxes and a tabletop look: every surface should look like a real place filmed from a drone.

The page opens on a slow orbit of the disc. You can zoom to 2 m above the ground, fly to any country with the number keys, fly down a gap to the core, switch to free flight, or play the guided flight. The video is that flight: one continuous 100-second drone take. It gives each country about ten seconds at low altitude, passes at least four cut faces, threads down a gap to the core and pulls back out to the whole disc. The picture must be generated in code, and three.js is the only dependency allowed.

Each generation delivers:
- **`world-slices-xl.html`:** the explorable world. With `?render=1` it exposes `window.ready` and `window.renderAt(t)`.
- **`world-slices-xl.mp4`:** 1920×1080, 30 fps, exactly 100.0 s (3000 frames), H.264 at CRF 17 or lower. The prompt says the video is silent.
- **`stills/`:** 8–12 frames from the video: the overview, every country at ground level, at least two buried secrets and the core.
- **`NOTES.md`:** what was built, the techniques, the controls, the render command and the build time.

Before sending, `{{FOLDER}}` is replaced with the path of the output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the whole disc of eight country wedges floating above the cloud sea"> | Claude Code (T3 Code) | xhigh | 13 h 24 min | [video](generations/sonnet-5.6-next-new-checkpoint/world-slices-xl_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/world-slices-xl.html) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |
| [Gemini Neon (Medium)](generations/gemini-neon-medium-antigravity/) | <img src="generations/gemini-neon-medium-antigravity/thumbnail.png" width="260" alt="Gemini Neon (Medium), the whole disc of eight country wedges floating above the cloud sea"> | Antigravity | medium | 3 h 36 min | [video](generations/gemini-neon-medium-antigravity/world-slices-xl_share.mp4) · [html](generations/gemini-neon-medium-antigravity/world-slices-xl.html) · [source](generations/gemini-neon-medium-antigravity/src/) · [notes](generations/gemini-neon-medium-antigravity/NOTES.md) · [contact sheet](generations/gemini-neon-medium-antigravity/contact_sheet.jpg) |

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_overview.png" width="260" alt="The whole disc above the cloud sea, eight wedges with gaps between them, the Grand Canyon wedge in front"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/02_japan.png" width="260" alt="Japan, Mount Fuji above the shinkansen viaduct and flooded rice paddies"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_egypt.png" width="260" alt="Egypt, feluccas and a rowing boat on the Nile below date palms and the pyramids"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_cutface_egypt_tomb.png" width="260" alt="Flying down the gap between two wedges past Egypt's cut face, which opens into a painted tomb with a sarcophagus, the core glowing at the far end"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_brazil.png" width="260" alt="Brazil, Copacabana beach with umbrellas, the wave-mosaic promenade, high-rises and Sugarloaf"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_india.png" width="260" alt="India, the Taj Mahal at the end of its reflecting pool, with visitors in the gardens"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/09_australia.png" width="260" alt="Australia, the Opera House and the city towers across the harbour, with a boat trailing a wake"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_kenya.png" width="260" alt="Kenya, wildebeest and zebras crossing a brown river under a striped hot-air balloon, with acacias behind"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_core.png" width="260" alt="Looking down a gap between two wedges at the molten core, with glowing veins in the rock"> |

All 12 stills, including Iceland, the United States and the reef in Brazil's cut face, are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

The build time is wall-clock from the task message to the agent's final reply. It is not a clean speed measure:
- The GPU was shared with up to four other demo builds, and renders waited in a queue.
- The PC crashed and rebooted once.
- The session stood still for about 8 minutes after its login expired.
- A soundtrack was added near the end.

The session used 317,172,451 tokens (2,651,614 output), about $87.47 at Sonnet 5.5 list prices. See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and the five follow-up messages:
- an automatic resume after the crash
- a rule to put every render through the shared GPU queue
- a note that the running render was the final one
- a new requirement to add a soundtrack synthesized in code. The prompt asks for a silent video, so this is the main way this generation departs from it.
- a wrap-up after the expired login, with the coordinating session's own check of the final video

What the agent wrote:
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 67 JavaScript modules (32,062 lines) and the page shell.
  - the disc, the terrain and the renderer, including water, shadows, foliage and post-processing
  - one layout and one world module per country, in [`src/layout/`](generations/sonnet-5.6-next-new-checkpoint/src/layout/) and [`src/world/countries/`](generations/sonnet-5.6-next-new-checkpoint/src/world/countries/)
  - people, animals and vehicles, and the camera flight
  - the Web Audio soundtrack in [`src/audio/`](generations/sonnet-5.6-next-new-checkpoint/src/audio/)
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 8 scripts (753 lines).
  - the bundler, the chunked render and the stills
  - the soundtrack render, mux and check
  - checks for camera clearance and the live page, and test shots

`npm install` and `node tools/build.mjs` rebuild the page. NOTES.md gives the render commands.

What the generation built:
- **Scale:** the geometry is stored with the disc closed and pushed apart in the vertex shader, so the breathing costs one value per frame.
- **Countries:**
  - Japan: Fuji, the pagoda, a shinkansen viaduct over mirrored paddies, a torii in a lake, bamboo and an onsen
  - Egypt: the pyramids and the Sphinx, the Nile with feluccas, a mud-brick village and a camel caravan
  - Iceland: the glacier, a black beach with sea stacks, a waterfall with a rainbow, a geyser and turf farms
  - Brazil: Sugarloaf with its cable car, Christ on Corcovado, rainforest, a favela and Copacabana
  - United States: the Grand Canyon, the watchtower, mules, rafts and condors
  - India: the Taj Mahal with its pool and gardens, the Yamuna, a market town and kites
  - Australia: the Opera House, the Harbour Bridge, ferries, towers, the outback and Uluru
  - Kenya: savanna, a wildebeest river crossing, a Maasai village, a safari truck and a balloon
- **Buried secrets:**
  - a hot-spring pocket in Japan and a painted tomb in Egypt
  - a Viking ship in a lava cave in Iceland, and a reef with a turtle in Brazil
  - fossils in the United States and a stepwell in India
  - a harbour water column with fish and jellyfish in Australia, and an aardvark burrow in Kenya
- **Terrain:** a 4096×4096 heightfield generated in web workers, drawn per wedge as a morphing quadtree, with eight procedural materials per country.
- **Detail:**
  - Instances are sorted into cells that are culled when off screen.
  - Plants, props, people and animals have several levels of detail that cross-fade without popping.
  - Blade grass grows in three rings around the camera.
  - About fifty procedural surfaces, from roof tile and marble inlay to thatch and lit office floors.
- **Life:** every person, animal, vehicle, boat and bird is a pure function of time.
- **Water:** refraction, screen-space reflection, foam, surf and boat wakes, with aquarium sections in the cut faces and falling sheets and mist at the rim.
- **Light:**
  - a golden-hour sun with four shadow cascades
  - ambient occlusion and aerial perspective
  - ACES tone mapping, bloom, 4× MSAA and grain
- **Video:** every frame is rendered at 3840×2160 and filtered down to 1920×1080 on the GPU, at about 0.53 s a frame, in six chunks of 500 frames.
- **Flight:**
  - Keyframes are smoothed in time, then the turns are smoothed again to take out whip pans. The largest bank is 8.8°.
  - A checker samples the path against terrain, vegetation, buildings and cut faces, and found no intersections.
- **Sound** (added after the follow-up), all Web Audio:
  - a soundscape for each country, built from what is in it, from frogs in the Japanese paddies to the balloon's burner in Kenya
  - sources that get louder as the camera nears and pan to their side of the frame
  - a deep slice on the frame the camera passes each of the 24 cut faces
  - a wind rush on the fast legs and a rumble at the core
  - a quiet score that resolves to D over the last overview

  Two renders of the soundtrack are bit-identical. In the MP4 it measures −14.1 LUFS with a −1.8 dBTP true peak. It was muxed in with `-c:v copy`, and the video stream is byte-identical to the one before the sound.

Where it falls short (the agent's own list):
- **People and animals:** they are simple procedural figures. From a few metres away they read as mannequins, with minimal faces and mitts for hands.
- **Cliffs:** some canyon and cliff walls show straight vertical creases close up, because the ground is a heightfield.
- **Iceland:** a few walkers stand shin-deep where a path crosses the lagoon outflow.
- **Core view:** on the live page, one hanging rock face under a wedge shows hard parallel glowing stripes instead of veins.
- **Determinism:** repeat renders of one time can differ in a few hundred pixels, by up to 35 levels out of 255. The prompt asks for the same image every time.
- **Live page:**
  - It ran at 55–95 fps on the RTX 4070 Ti, lowest 44 in the core dive, and was tested only in Chrome on Windows.
  - Single frames can hitch for up to about 0.2 s, and the first click costs about 0.15 s while the sound sets up.
- **Sound:** it was checked only with meters and spectrograms; nobody has listened to it. The live mix isn't mastered like the video's, and country sounds fill in over the first few seconds.

Seen in the stills by the coordinating session:
- **The look:** it reads as a detailed game or model world more than the drone footage the prompt asks for.
- **Buildings and people:** the Copacabana hotels and Sydney's towers are plain blocks with repeated window grids, and the people are simple coloured figures.
- **Backgrounds:** the countries sit close together, so a neighbour's landmark sometimes fills the background, such as a snowy peak behind the Opera House.

`world-slices-xl_share.mp4` is the agent's video re-encoded to fit GitHub's 100 MB limit, with the same audio stream. The master is a 726.5 MB file at about 58 Mbit/s, and this copy has about an eighth of that. It is visibly softer in fine ground texture and foliage. Measured against the master, it averages 0.851 SSIM and 30.9 dB PSNR. The master `world-slices-xl.mp4` and `audio/soundtrack.wav` named in NOTES.md are not here. The page loads three.js from jsDelivr, so it needs a network connection.

### Gemini Neon (Medium)

| | | |
|---|---|---|
| <img src="generations/gemini-neon-medium-antigravity/stills/01_overview.png" width="260" alt="The whole disc above the cloud sea with all eight country wedges and gaps between them"> | <img src="generations/gemini-neon-medium-antigravity/stills/02_japan_paddies_shinkansen.png" width="260" alt="Japan, flooded rice paddies, shinkansen viaduct and Mount Fuji"> | <img src="generations/gemini-neon-medium-antigravity/stills/03_egypt_nile_pyramids.png" width="260" alt="Egypt, the Nile with boats below date palms and the pyramids"> |
| <img src="generations/gemini-neon-medium-antigravity/stills/04_cutface_egypt_tomb.png" width="260" alt="Egypt's geological cut face opening into a painted tomb chamber"> | <img src="generations/gemini-neon-medium-antigravity/stills/06_brazil_copacabana_christ.png" width="260" alt="Brazil, Copacabana beach, city skyline and Christ the Redeemer"> | <img src="generations/gemini-neon-medium-antigravity/stills/09_india_taj_mahal.png" width="260" alt="India, the Taj Mahal and reflecting pool"> |
| <img src="generations/gemini-neon-medium-antigravity/stills/10_australia_harbour_opera.png" width="260" alt="Australia, Sydney Harbour and Opera House"> | <img src="generations/gemini-neon-medium-antigravity/stills/11_kenya_mara_crossing.png" width="260" alt="Kenya, Mara River wildebeest crossing"> | <img src="generations/gemini-neon-medium-antigravity/stills/12_molten_core_dive.png" width="260" alt="Dive down the gap to the glowing central molten core"> |

All 12 stills, including Iceland, Brazil's ocean aquarium cut face and the Grand Canyon, are in [`stills/`](generations/gemini-neon-medium-antigravity/stills/).

What the agent wrote:
- [`src/`](generations/gemini-neon-medium-antigravity/src/): 26 JavaScript modules (19,673 lines) and [`src/ui/overlay.css`](generations/gemini-neon-medium-antigravity/src/ui/overlay.css) (179 lines), bundled into [`world-slices-xl.html`](generations/gemini-neon-medium-antigravity/world-slices-xl.html) (677 KB) using three.js `0.174.0` via importmap.
- [`tools/`](generations/gemini-neon-medium-antigravity/tools/): 3 scripts (693 lines) for esbuild bundling (`build.mjs`), deterministic flight & clearance checking (`check_flight.mjs`) and chunked Chrome D3D11 rendering (`render.mjs`).

Highlights from [`NOTES.md`](generations/gemini-neon-medium-antigravity/NOTES.md):
- **Active build & render time:** ~3 h 36 min total (~1 h 15 min implementation, visual audit & fixes, excluding a quota pause; 2 h 20 m 43 s rendering 3,000 frames at `2880×1620` Lanczos-downscaled to `1920×1080` on Intel Iris Xe D3D11 ANGLE).
- **Determinism & clearance:** `0-byte diff` on repeated `renderAt(12.5)` before/after `renderAt(50.0)`; PCHIP spline flight checked across 2,001 samples with `4.48 m` minimum clearance and zero clipping/intersections.
- **Video:** silent `1920×1080` `30 fps` `100.0 s` H.264 as requested by the prompt. `world-slices-xl_share.mp4` is re-encoded at ~6.8 Mbit/s to fit GitHub's 100 MB limit; the 325.4 MB CRF 16 master is not stored in this repo.
