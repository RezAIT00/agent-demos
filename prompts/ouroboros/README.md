# Ouroboros

[`prompt.md`](prompt.md) asks a coding agent for "Ouroboros", a 30-second infinite zoom in one self-contained three.js HTML file that loops with no seam. The camera dives inward forever, through seven worlds, each nested inside the one before:
- a glass marble cupped in a child's palm
- a spiral galaxy inside the marble
- a solar system, then a blue world
- a coastline, then a harbour city
- one lit window into a child's bedroom, where the child is holding up the same marble

The last frame flows into the first, so people watching the loop on X should struggle to find where it starts.

- **Worlds:** each one is a full 3D scene with depth, parallax and life, never a flat picture or a zoomed texture. Each gets about 4.3 seconds, with second-by-second targets, and the marble is split across the seam.
- **Rhymes:** the worlds echo each other inside the bedroom.
  - The marble's swirl has the galaxy's shape.
  - The ceiling's glow stars copy the galaxy's star field.
  - A planet mobile matches the solar system.
  - A globe shows the same procedurally generated continents.
  - The window looks out on the same city.
- **Frame 0:** it is the thumbnail on X, so it must be a striking image by itself: mid-dive, with the marble filling about a third of the frame. The face is never seen in focus, and the palm is only ever partly shown.
- **Motion:** one continuous exponential zoom that eases to linger on each world but never stops.
- **Transitions:** each world is entered through something physical, such as the glass, a nebula's glow, cloud decks, coastal haze or a rain-beaded window. No cross-fades, dissolves or cuts are allowed.
- **Precision:** each world has its own coordinate frame and scale, so floating-point precision never breaks.
- **The seam:** `renderAt(30)` must match `renderAt(0)`. Everything that moves, down to the film grain, either repeats every 30 seconds or is hidden at the seam.
- **Sound:** an original score synthesised in code. A Shepard–Risset glissando rises forever, and each world adds its own layer. The audio loop is exactly 1,440,000 samples, with reverb tails that wrap around.
- **Look:** photographic throughout, from astrophotography to macro, with no voxels, low-poly shapes or cartoon planets.

The live page plays the loop after "Click to start". The mouse wheel takes over the zoom in either direction, forever.

Each generation delivers:
- **`ouroboros.html`:** the live loop. With `?render=1` it exposes `window.ready`, `window.renderAt(t)` and `window.renderAudio()`.
- **`ouroboros.mp4`:** 1920×1080, 60 fps, exactly 30.000 s (1800 frames), H.264 at CRF 16 or lower, with AAC sound at −14 LUFS.
- **`loop-check.mp4`:** the film three times end to end, to prove the seam.
- **`stills/`:** 10–14 frames from the video, including frame 0, every world and the last frame before the seam.
- **`NOTES.md`:** what was built, the techniques, the controls, the render commands and the build time.

Before sending, `{{FOLDER}}` is replaced with the path of the output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, frame 0: a glass marble holding a spiral galaxy, cupped in a child's palm in lamp light"> | Claude Code (T3 Code) | xhigh | 5 h 53 min + 1 h 16 min arm fix | [video](generations/sonnet-5.6-next-new-checkpoint/ouroboros_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/ouroboros.html) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0000_marble_frame0.png" width="260" alt="0.0 s, frame 0: the marble with a spiral galaxy inside, cupped in the palm, with the room reflected in the glass"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0180_galaxy.png" width="260" alt="3.0 s, a barred spiral galaxy with blue arms, pink star-forming regions and a golden core"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0300_nebula.png" width="260" alt="5.0 s, flying through a pink and blue nebula toward one bright star"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0480_solar_system.png" width="260" alt="8.0 s, the star with sunspots, an asteroid belt, the small blue world and the edge of a banded giant"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0720_blue_world.png" width="260" alt="12.0 s, the blue world with cloud systems, a hurricane, an aurora on the limb and city lights on the night side"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/1020_coastline.png" width="260" alt="17.0 s, a forested coastline at dusk with the city glowing on the bay"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/1200_city.png" width="260" alt="20.0 s, the harbour city at dusk, with towers, an old quarter of tiled roofs, a lit waterfront and a ferry"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/1455_room.png" width="260" alt="24.25 s, the bedroom: the child on a patchwork bed holding up the marble, the lamp, the planet mobile, glow stars on the ceiling, a globe and the city in the window"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/1740_marble_in_hand.png" width="260" alt="29.0 s, moving in on the marble in the child's hand, with the lamp behind"> |

All 12 stills, including the dive through the glass at 0.75 s, the apartment window at 22 s and the last frame before the seam, are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

The build time is wall-clock from each request to the agent's reply:
- **The film:** 5 h 53 min.
- **The arm fix:** 1 h 16 min, requested after the owner reviewed the finished video. The hours between the two are not counted.

It is not a clean speed measure:
- The GPU was shared with up to four other demo builds, and renders waited in a queue. The agent counted about 2 h 56 min of queued waiting in the first part.
- The PC crashed and rebooted once.

The session used 83,922,714 tokens (923,159 output), about $26.19 at Sonnet 5.5 list prices. The arm fix accounts for 18.7M of the tokens and $6.01 of the price. See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message, the skill file the agent read and the three follow-up messages:
- an automatic resume after the crash
- a rule to put every render through the shared GPU queue
- the arm fix

**The arm fix:** the first version held the marble with the elbow flared out and the wrist bent back about 90°, so in the wide shots the hand sat on a near-vertical forearm like a tray.
- **The request:** one natural arm chain from the child's shoulder, with child proportions, re-rendering only the changed chunks and keeping the seam, the soundtrack and everything else.
- **The new pose:** the agent rebuilt the arm as a two-bone chain, bent the elbow to 116°, 8 cm below and 14 cm in front of the shoulder, and kept the wrist within 23° of straight. It moved the child to sit just right of the marble, turned toward the lamp.
- **The re-render:** chunks 0 and 4–7. The audio packets are identical to the first version's.
- [`build/pose_before_after.png`](generations/sonnet-5.6-next-new-checkpoint/build/pose_before_after.png) compares 26.0–29.5 s before and after.

What the agent wrote:
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 14 JavaScript modules (7,268 lines) and the page head, in build order.
  - the core, the camera and the graphics setup
  - the galaxy, the solar system, the planet, the coast, the city and the room
  - the marble, post-processing and the audio
  - the main module and the live page
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 14 scripts (824 lines).
  - the bundler, the chunked capture, the audio render and the mux
  - checks for determinism, the seam, pops across all 1800 frames and the live page
  - frame-by-frame comparison of two builds, contact sheets and single shots
- [`build/`](generations/sonnet-5.6-next-new-checkpoint/build/): the agent's spectrogram, waveform, seam frames and the arm fix's before/after sheet.

`npm install` and `node build.mjs` in `tools/` rebuild the page. NOTES.md gives the render commands.

What the generation built:
- **Nesting:**
  - Each world sits inside its parent at a fixed scale, and all seven share one camera orientation.
  - Each is drawn with its own origin, unit and near/far planes, and the depth buffer is cleared between levels, so no world ever sees large numbers.
  - The zoom is driven by its rate between keys, so the distance curve is smooth, never reverses and never stops.
- **Hand-overs:**
  - The galaxy is rendered inside the marble's disc, and the glass, reflections and ribbon fade away as the camera presses through.
  - A nebula hides the move from the galaxy to the star.
  - The coastline is a terrain patch on the globe before the cloud decks.
  - The town already stands on the coast.
  - The room is built behind one rain-beaded window.
- **Worlds:**
  - a ray-traced marble with dispersion, bubbles, scratches and a caustic on the skin
  - about 840,000 galaxy stars over a ray-marched glow, with dust lanes and globular clusters
  - a granulated star with prominences, the planets, particle rings, an asteroid belt and a comet
  - the planet's oceans, clouds, a hurricane, an aurora and city lights at the dusk line
  - the coast's cliffs, surf, boats with wakes, headlights and a lighthouse beam
  - the city's towers, old quarter, trams, people, a ferry and windows that light one by one
  - the bedroom with all the rhymes, where the glow stars are laid out from the galaxy's brightest stars
- **The seam:**
  - Every loop has a period that divides 30 s, or restarts off screen.
  - The grain and motion-blur jitter follow the frame number modulo 1800.
  - On the page, `renderAt(30)` and `renderAt(0)` are identical to the pixel.
  - In `loop-check.mp4`, frame-to-frame change runs level across both joins.
- **Picture:**
  - rendered at 1.5× and filtered down
  - 4–10 motion-blur sub-frames a frame
  - depth of field for the macro and interior shots, plus bloom, ACES and grain
- **Sound:**
  - Synthesised sample by sample with seeded noise.
  - It has a Shepard–Risset glissando with a 10-second octave, an eight-chord progression, one layer per world, and reverb run over the loop twice so the tails wrap.
  - It measures −14.1 LUFS with a −1.8 dB true peak.
  - The largest sample step at either join is 0.034, against 0.190 for the 99.9th percentile of the track.
- **Live page:** ready in 11.7 s, at 76–170 fps in headless Chrome on the RTX 4070 Ti.

Where it falls short (the agent's own report):
- **Whole hand:** the prompt says never to show one, but the child's whole hand is in view from about 27.5 to 29.3 s.
- **Realism:** the child and the hand are the least photographic things in the film.
- **Weak spots:** the solar system approach is sparse and dark, the far town grid is regular, and the distant cliffs show wavy streaks.
- **Determinism:** rendering the same build twice, a few frames between 3.7 and 17.9 s differ slightly, by up to 11 levels out of 255 in those sampled. The prompt asks for the same image every time.
- **Unheard:** nobody has listened to the soundtrack. It was only measured and plotted.

Seen in the stills by the coordinating session:
- **Best shots:**
  - Frame 0 works as a thumbnail: the galaxy reads clearly inside the glass, which also reflects the window and lamp.
  - The galaxy and the blue world with its hurricane and aurora are the strongest space shots.
  - The bedroom shows every rhyme at once: the stars, the mobile, the globe and the city in the window.
- **Skin:** the palm is very orange and reads more like suede than skin, and its creases look drawn on.
- **Look:**
  - The city and the room read as a polished game more than aerial film or a cinematic interior.
  - The towers are plain blocks, and the hillside houses are small lit boxes.
  - In the room the child sits back on their heels rather than cross-legged as the prompt asks.

`ouroboros_share.mp4` is the agent's video re-encoded to fit GitHub's 100 MB limit, with the same audio stream. It is about 24 Mbit/s against the master's 35. Measured against the master, it averages 0.984 SSIM and 45.8 dB PSNR, so the loss is small.

These files are not here:
- the master `ouroboros.mp4` (133.9 MB) and `loop-check.mp4` (401.7 MB)
- the soundtrack master `build/score.wav`
- the render chunks and the two earlier versions

The page loads three.js from jsDelivr, so it needs a network connection once.
