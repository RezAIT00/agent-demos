# Time Slices XL

[`prompt.md`](prompt.md) asks a coding agent for a giant spiral staircase of time in one self-contained three.js HTML file. Ten huge floating slices of the same river valley rise in a one-turn helix, from the age of the dinosaurs at the bottom to the year 10,000 at the top:
- 66,000,000 BC, 20,000 BC, 2500 BC and AD 100
- 1350, 1890 and 2025
- 2200, 4000 and 10,000

Everything is at true scale, in metres. Each slice is a slab 2,000 m across and 300 m thick, and every slice carries the same landform: a 200 m hill, an S-bend river and a low rocky bluff.
- **Waterfalls:** the river leaves each slice through a notch and falls into the river of the slice below.
- **Cut faces:** each slice is cut clean like a cake, and its edge shows the buried remains of every era beneath it, in order.
- **Year markers:** each slice has a building-sized marker made the way that era would make it, from years scratched into a cliff to years written in pure light.

The prompt's "Minutiae" section lists the small, specific things each era must show at 10–20 m above the ground, from dinosaur nests and a scribe at work to a newspaper boy. In 2025 it asks for people at their desks behind the glass. In 2200, 4000 and 10,000 it asks for nanotechnology visible at every distance. The prompt also bans voxels, boxes and a tabletop look: every slice should look like a real place filmed from a drone.

The page opens on a slow orbit of the whole spiral. You can zoom to 2 m above the ground, fly to any era with the number keys, switch to free flight, or play the guided flight. The video is that flight: one continuous 100-second drone take up through all of history, with the same view of the hill and the river bend returning in every era. The picture must be generated in code, and three.js is the only dependency allowed.

Each generation delivers:
- **`time-slices-xl.html`:** the explorable world. With `?render=1` it exposes `window.ready` and `window.renderAt(t)`.
- **`time-slices-xl.mp4`:** 1920×1080, 30 fps, exactly 100.0 s (3000 frames), H.264 at CRF 17 or lower. The prompt says the video is silent.
- **`stills/`:** 10–12 frames from the video.
- **`NOTES.md`:** what was built, the techniques, the controls, the render command and the build time.

Before sending, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the ten slices spiralling up above a golden sea of cloud toward the white spire"> | Claude Code (T3 Code) | xhigh | 12 h 53 min | [video](generations/sonnet-5.6-next-new-checkpoint/time-slices-xl_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/time-slices-xl.html) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_overview.png" width="260" alt="The whole spiral of ten slices above the cloud sea, with the 2200, 4000 and 10,000 markers and the spire at the top"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/02_66000000_BC.png" width="260" alt="66,000,000 BC, theropods and a horned dinosaur around a carcass among tree ferns and cycads"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_20000_BC.png" width="260" alt="20,000 BC, mammoth-bone huts, fires and a mammoth on the snow below the 20,000 BC marker"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_2500_BC.png" width="260" alt="2500 BC, the crowded mud-brick market below the 2500 BC marker, with the waterfall from the slice above"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_1350.png" width="260" alt="1350, knights jousting in front of a crowded stand under striped awnings"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_1890.png" width="260" alt="1890, a steam train trailing smoke across an iron viaduct on brick piers"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_2025.png" width="260" alt="2025, a downtown avenue with a red double-decker bus, traffic, a metro entrance and lit office floors"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_4000.png" width="260" alt="4000, the arcology's terraces of hexagonal nanostructure with glowing seams"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_10000_and_spire.png" width="260" alt="10,000, old forest over the arcology's ruins, with the white spire and its rings above"> |

All 12 stills, including AD 100, 2200 and a cut face, are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

The build time is wall-clock from the task message to the agent's final reply. It is not a clean speed measure:
- The GPU was shared with up to four other demo builds, and renders waited in a queue.
- The PC crashed and rebooted once.
- A soundtrack was added near the end.

The session used 279,790,449 tokens (2,430,590 output), about $75.99 at Sonnet 5.5 list prices. See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and the four follow-up messages:
- an automatic resume after the crash
- a rule to put every render through the shared GPU queue
- a note that the running render was the final one
- a new requirement to add a soundtrack synthesized in code. The prompt asks for a silent video, so this is the main way this generation departs from it.

What the agent wrote:
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 55 JavaScript modules (34,088 lines) and the page shell.
  - the shared landform, terrain, water, sky, materials, flight path, year markers and cut faces
  - one module per era in [`src/eras/`](generations/sonnet-5.6-next-new-checkpoint/src/eras/)
  - the Web Audio soundtrack in [`src/audio/`](generations/sonnet-5.6-next-new-checkpoint/src/audio/)
- [`build/`](generations/sonnet-5.6-next-new-checkpoint/build/):
  - the bundler that joins `src/` into the single HTML
  - the chunked capture and the soundtrack render
  - test tools for clearance along the flight, repeat-render comparison, live-page frame rate and screenshots

`npm install` and `node build.js` in `build/` rebuild the page. NOTES.md gives the render commands.

What the generation built:
- **Scale:** ten slabs on a 2,450 m helix, each turned 36° and raised 520 m from the one below. A reversed-Z float depth buffer holds everything from a 0.4 m grass blade to a 13 km overview.
- **One place:** one function defines the hill, the river spline and the bluff. Every era's terrain, water, collision and cut face reads it.
- **The eras:**
  - 66,000,000 BC: a kill with scavengers, and the asteroid overhead
  - 20,000 BC: a mammoth family and a hunters' camp
  - 2500 BC: a mud-brick market town
  - AD 100: a crowded amphitheatre
  - 1350: a cathedral going up under treadwheel cranes, and jousting lists
  - 1890: a steam train on an iron viaduct
  - 2025: a downtown with lit floors and desks behind the glass, traffic, signals and crossings
  - 2200: a tower assembling itself inside a nanobot murmuration
  - 4000: a grown arcology with a space-elevator tether
  - 10,000: the spire with its rings and orbiting crags
- **Cut faces:** each slab's edge holds every earlier age in order. Beside each waterfall, where the flight climbs, the finds are built 1.25–1.75 times life size and lit with hand lamps, so they read from the air.
- **Year markers:** each is building-sized and made in its era's own manner:
  - carved rock, ice and ochre, glazed brick
  - marble with gilt letters, a stone gatehouse wall, a gas-lit signboard
  - an LED wall, etched glass, grown living limbs
  - plain light
- **Light:**
  - one low sun, with a shadow map baked per slice and two cascades that follow the camera
  - a painted light map and up to eight point lights near the camera
  - ambient occlusion, aerial perspective and a ray-marched cloud sea
- **Finish:** motion blur, bloom, ACES tone mapping and FXAA.
- **Flight:**
  - The path is a time-aware spline smoothed so that velocity and acceleration stay continuous, with banking limited to about 6°.
  - Three climbs run along a cut face, through a buried record that thickens on each one.
  - A checker walks the path and measures clearance to the geometry.
- **Sound** (added after the follow-up), all Web Audio:
  - eleven era soundscapes
  - fifty sources placed in the scene and panned from the camera pose
  - a swell at each year
  - a rumble along the cut faces and a wind rush
  - a quiet score that resolves in D major

  Two renders of the soundtrack are byte-identical. In the MP4 it measures −14.1 LUFS with a −1.9 dBTP true peak. It was muxed in with `-c:v copy`. Four frames drawn by the finished page, with the audio code merged in, were bit-identical to those from the page that rendered the video.

Where it falls short (the agent's own list):
- **People and animals:** close up they are smooth stylised forms, and the animal and crowd voices are obviously synthetic.
- **Lawns:** some on the 2025 riverside and the 2200 hill are plain.
- **Free flight:** it cannot enter the sealed arcology core or the glacier.
- **Video:** around 1:18 the frame is mostly sky, with the 2200 marker half out of frame.
- **Stills:** one still covers both 10,000 and the spire.
- **Determinism:** at the full capture size, repeat renders of one time differed on up to about 200 pixels by at most 7 levels out of 255. The prompt asks for the same image every time.
- **Sound:** it was checked only by measurement and the spectrogram; nobody has listened to it. On the live page most sounds arrive 10–15 seconds after the first click.

Seen in review by the coordinating session:
- **The look:** it reads as a detailed game world more than the drone footage the prompt asks for. Grass and foliage are flat cards. The Roman arena and its fighters look toy-like, and the skeletons in the cut faces are flat and cartoonish.
- **The mix:** the spectrogram shows a bass-heavy mix, with steady high tones around 0:06–0:14 and 1:12–1:16.

`time-slices-xl_share.mp4` is the agent's video re-encoded to fit GitHub's 100 MB limit, with the same audio stream. The master `time-slices-xl.mp4` (335.7 MB) and `audio/soundtrack.wav` named in NOTES.md are not here. The page loads three.js from jsDelivr, so it needs a network connection.
