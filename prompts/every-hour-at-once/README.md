# Every Hour at Once

[`prompt.md`](prompt.md) asks a coding agent for **Every Hour at Once**: one HTML file and a 100-second film rendered from it, showing all of Hong Kong at every hour of one day at the same time.

**The idea.** The whole city is a vast round disc floating above the clouds, cut into 24 wedges like a cake.
- Every wedge is the same city at a different hour of the same day, lit by its own sun or moon.
- Going round the disc you pass from dawn to rush hour, noon, sunset, the neon night and the empty small hours.
- The wedges are pulled slightly apart and breathe. The cut faces show the harbour as an aquarium wall, the granite, the metro and the tunnels, and every third one hides a buried secret.
- The film is one take: the whole disc as a clock with no numbers made of light, a descent into 5 a.m., a flight round all 24 hours, then back up to where it began, so it loops with no seam in picture and sound.

**The law.** Every hour must be honest:
- the sun and moon for each wedge come from a real ephemeris for one clear autumn day at 22.3° N
- light never leaks between wedges, and the sky follows the wedge under the camera
- each wedge shows what really happens in Hong Kong at that hour: the wet market at 7 a.m., the Star Ferry at 9, the noonday gun, the 3 p.m. shower and rainbow, the 8 p.m. light show, a shop cat asleep on the rice sacks at midnight

There is no text on screen or in the world: Hong Kong's signs are kept, but as neon pictograms and abstract strokes. The sound must be pleasant, and the brief asks for proof.

Each generation delivers:
- **`every-hour-at-once.html`**: the live page and the film in one file.
  - Opened normally, it plays the film and then lets you explore: orbit, zoom to street level, step hour by hour, or fly.
  - With `?render=1` it exposes `window.renderAt(t)` and `window.renderAudio()` for frame-exact capture.
  - three.js is its only outside request.
- **`every-hour-at-once.mp4`**: 1920×1080 at 60 fps, exactly 6,000 frames (100.000 s), with the soundtrack at about −14 LUFS.
- **`hours/`**: the sun and moon angles and colours for every wedge, and what happens in each hour and why, with sources.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 12–16 stills and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the whole disc of Hong Kong floating above the clouds, its 24 slices lit from dawn to night"> | Claude Code (T3 Code) | xhigh | 2 h 52 min | [video](generations/sonnet-5.6-next-new-checkpoint/every-hour-at-once_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/every-hour-at-once.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the time the agent spent working: the wall-clock time from the prompt to its final reply, minus every stretch in which it was only waiting on the GPU, either for a turn in the shared GPU queue or for its own renders to finish.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame0_the_whole_day.png" width="260" alt="Frame 0: the whole disc above the clouds, its slices running from dawn pink to night"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_7am_trams_and_wet_market.png" width="260" alt="7 a.m.: red trams crossing the end of a wet-market street"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_9am_star_ferry.png" width="260" alt="9 a.m.: a packed Star Ferry crossing the harbour, the island's towers behind"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/09_cut_face_harbour_aquarium.png" width="260" alt="The harbour cut open like an aquarium wall, with fish, the road tunnel and a metro train below"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_3pm_rain_and_rainbow.png" width="260" alt="3 p.m.: umbrellas along the waterfront in the shower, a rainbow over the harbour"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_6pm_sunset_on_the_peak.png" width="260" alt="6 p.m.: a crowd on the Peak terrace at sunset"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/13_8pm_light_show.png" width="260" alt="8 p.m.: beams and lasers from the tower tops over the harbour"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/14_10pm_neon_street.png" width="260" alt="10 p.m.: a street of neon pictogram signs, taxis and crowds"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/15_midnight_rice_shop_cat.png" width="260" alt="Midnight: a cat asleep on the sacks in a rice shop"> |

All 16 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 2 h 52 min.
- The wall-clock time was 17 h 14 min. For 14 h 22 min of it, the agent was only waiting on the GPU:
  - **The queue.** It waited for turns in a GPU queue shared by up to eight builds on one RTX 5090.
  - **Its own renders.** The build ran 216 GPU jobs totalling 7 h. Each frame is drawn at 2880×1620, and the final full capture alone took 55 minutes.
- The session used 193,778,073 tokens (1,282,352 output), about $48.97 at Sonnet 5.5 list prices.
- The agent worked alone and received no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 33 JavaScript files (14,142 lines), with the shaders in `src/glsl/`. [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) bundles them into the 666 KB `every-hour-at-once.html`.
- [`hours/`](generations/sonnet-5.6-next-new-checkpoint/hours/): [`hours.md`](generations/sonnet-5.6-next-new-checkpoint/hours/hours.md), what happens in each slice and why it is true of that hour, with sources, and [`sun_moon.json`](generations/sonnet-5.6-next-new-checkpoint/hours/sun_moon.json), the sun and moon angles and colours for every slice.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 21 scripts (1,045 lines) for the resumable capture, the mux, the audio report, the determinism and loop checks, the camera-clearance checks, the live-page test, the frame-rate bench and the stills.

**What the generation built:**
- **The disc.** Hong Kong as a disc 5,000 m across, in true metres, in rings from the hub:
  - the Peak, then Hong Kong Island's terraces and streets
  - Victoria Harbour, 42 m deep, as a full ring of water with ferries, junks and container ships
  - Kowloon, then the New Territories hills to the rim, with Lion Rock and the Aberdeen fishing harbour
- **The slices.** 24 slices of 15°, clockwise from 5 a.m. The gaps between them open and close between 30 and 60 m on a 50-second cycle.
  - The cut faces show the harbour behind glass-clear walls with hulls and fish, granite and piles, a metro with lit trains and a road tunnel. Underneath are broken rock, hanging roots and dripping water, over a sea of cloud.
  - The buried secrets are a porcelain wreck (5 a.m.), a brick tomb (8 a.m.), an air-raid shelter (11 a.m.), a sunken junk (2 p.m.), a bronze bell (5 p.m.), the old sea wall (8 p.m.), a cannon (11 p.m.) and rock carvings (2 a.m.).
- **The light.**
  - **The day.** The Sun and Moon are computed for 22–23 September 2026 at 22.3° N, 114.17° E, for a quarter past each hour, and agree with the Hong Kong Observatory's sunrise, sunset, moonrise and moonset to within a minute. The Moon is a waxing gibbous, 77–85% lit.
  - **One slice, one light.** Every surface carries its slice number, and each slice is lit from its own row of a light table: sun or moon direction and colour, sky, haze, exposure, wetness and which lamps are on.
  - **Shadows never cross slices.** Each slice is drawn alone into its own shadow map.
  - **The sky follows the camera.** It blends between the slices the camera is between, and the cloud sea takes each slice's colour, giving the ring of dawn, noon, sunset and night around the disc.
- **How a frame renders.** A custom deferred renderer on WebGL2 and three.js:
  - ambient occlusion, thousands of lamps, shopfronts and headlights as instanced light volumes, and screen-space reflections on the water and wet streets
  - a single-scattering sky per slice, with stars, a phase-correct Moon and a ray-marched sea of cloud
  - rain, the rainbow placed 42° from the point opposite the sun, light shafts, aerial perspective, bloom, AgX and film grain
  - procedural materials in the shaders, and towers with rooms behind the glass whose windows go on and off floor by floor
- **The 24 hours.** Each slice shows its hour, for example:
  - **Morning.** Tai chi below Lion Rock at sunrise, the wet market and the first trams, a dim sum teahouse, the escalator running downhill and a packed Star Ferry.
  - **Afternoon.** A dai pai dong at noon and the noonday gun, a temple hung with incense coils, red-sailed junks, the shower and rainbow, and the Peak Tram in gold light.
  - **Night.** The sunset crowd on the Peak, towers lighting floor by floor, the light show, the night market, the neon street, the last ferry and a cat asleep in a rice shop.
  - **Small hours.** A noodle shop, idle taxis and sleeping trams, one night-fishing sampan, and the wholesale market opening at 4.
- **The flight.** A 3-second hook on the whole disc, a descent into 5 a.m., about 3.75 s per hour, and two dives through the gaps past the cut faces. Then it climbs back to the first frame.
  - The horizon stays level and the camera banks by at most 5.7°.
  - None of the 6,000 camera positions is inside the ground or a building, and the closest anything in view comes is about 2 m.
  - The frame at 100 s is identical to frame 0.
- **Sound.**
  - **The music.** One theme in D major at 64 bpm, one bar per hour on the same grid as the camera, re-orchestrated as the day passes: piano, pads, plucked strings, bells and flute.
  - **The city.** Quiet city sound runs under it. Everything is synthesised sample by sample, with no samples and no speech.
  - **Measurements.** −14.0 LUFS with a true peak of −1.7 dBTP. It has no clicks and no steady tones above 2 kHz, and folded to mono it loses 0.12 dB. The step across the loop point is 0.005 of full scale.
- **The live page.**
  - **Controls.** Click the play triangle for the film with sound. At the end, or on `E`, you take over: drag to orbit, right-drag to pan, use the wheel to zoom down to 2 m, and use the arrow keys to step between hours. `C` turns slowly round the clock, `F` flies with `W` `A` `S` `D` and the mouse, and `T` replays the film.
  - **Speed.** With the GPU otherwise idle, it is ready in 6.9 s and runs at 56–58 fps at 1920×1080, the cap of the headless browser it was measured in.

**Where it falls short.** These are the agent's own notes.
- **Not photoreal up close.** Everything is procedural, so from the air the city reads well, but close up it looks like a very detailed model rather than a photograph. People, food and furniture are simple shapes.
- **Adjusted light.**
  - **Low sun.** At 6 a.m. and 6 p.m., when the real Sun is within a few degrees of the horizon, surfaces and shadows are lit as if it were about 10° up, so the streets are not black. The Sun and Moon in the sky are at their true angles.
  - **The Moon** is drawn about 1.9 times its true size, and after moonset the city's sky glow is turned up a little.
- **Reflections and lamps.** Reflections are screen-space only, and lamps far from the camera glow without lighting the surfaces around them.
- **Landmarks.** Lion Rock, the Peak Tower and the temple are suggestions of the real ones, not surveys.
- **Near the lens.** A few neon signs are raised and a few tram wires left out where the camera would otherwise brush them.
- **Live page speed.** While another program rendered on the same GPU, the whole-film run fell to a median of 27 fps, even at its lowest render resolution.
- **Not watched or heard.** The agent checked the film as frames every half second and as stills at full size, and judged the sound by measurement and its spectrogram. It never watched the film in motion or heard the sound.

`every-hour-at-once_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 97.4 MB, two-pass H.264 at about 7.5 Mbit/s, with the sound copied unchanged (−14.0 LUFS). Against the master it measures SSIM 0.894 and PSNR 34.1 dB on average (30.3 dB on the worst frame).
- The master runs at about 81 Mbit/s, so this copy has about a tenth of its bits. Fine texture, such as the granite of the cut faces, the rain and the grain, is visibly softer than in the master.
- [`contact_sheet.jpg`](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) shows one frame every 2.5 s of the master.
- The master `every-hour-at-once.mp4` (1.0 GB) and the agent's 468 MB upload copy are not here.
