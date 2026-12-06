# Music Box City

[`prompt.md`](prompt.md) asks a coding agent for a 45-second film in one self-contained three.js HTML file: a living city built on the brass cylinder of a music box, whose towers play the tune. As the cylinder turns, each tower's tip catches a tooth of the steel comb, bends it and lets go. The order of the towers around the cylinder is the score. Only at the end does the camera pull back to show a small music box on a child's windowsill at dusk, winding down.

- **Scale:** the city is built at 1:10,000, in "citizen metres". The cylinder is 1,000 m long and 400 m across, and each of the comb's 50 teeth is a blue-steel blade 150–400 m long. Gravity points toward the cylinder's axis.
- **The height law:** nothing may rise above 40 m except the pluck towers, whose steel-tipped spires reach about 55 m to catch the teeth. The comb cuts the skyline flat.
- **The mechanism:** real music-box parts that would actually work, from the drive gear and the mainspring to the governor fan. Every gear turns the right way at the right speed.
- **The city:** 50 ring streets, one under each tooth and named after its note, with markets, a canal, parks, trams and thousands of walking people. The sunward side is in golden light. The far side is night, where each street's lights pulse as its note plays.
- **The score:** an original waltz in 3/4 that fills one turn of the cylinder. Each note is one tower, and the audio is computed from the moment each tower's tip releases its tooth, so the pluck, the lanterns, the street lights and the sound can never drift apart.
- **Sound:** all synthesised, with each note modelled as a clamped steel bar. It sounds colossal at citizen scale and blends into a small music box in a quiet room as the camera pulls back.

The film is one continuous camera move with second-by-second targets:
- the pluck, as the hook: frame 0 is the thumbnail on X, with the caption "Every tower in this city plays one note."
- the reveal of the comb
- a low flight through the city from day into night
- a crescendo along the comb
- the pull-back out of the box as the spring runs down

The live page plays the film after "Click to wind", then lets you explore from the room down to street level.

Each generation delivers:
- **`music-box-city.html`:** the live film and explore mode. With `?render=1` it exposes `window.ready`, `window.renderAt(t)` and `window.renderAudio()`.
- **`music-box-city.mp4`:** 1920×1080, 60 fps, exactly 45.000 s (2700 frames), H.264 at CRF 16 or lower, with AAC sound at −14 LUFS.
- **`score.json`:** every note's time, tooth, pitch and tower.
- **`stills/`:** 10–14 frames from the video.
- **`NOTES.md`:** what was built, the techniques, the controls, the render commands and the build time.

Before sending, `{{FOLDER}}` is replaced with the path of the output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, frame 0: a blue-steel comb tooth over a brass pluck tower, under the caption Every tower in this city plays one note"> | Claude Code (T3 Code) | xhigh | 5 h 59 min | [video](generations/sonnet-5.6-next-new-checkpoint/music-box-city_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/music-box-city.html) · [source](generations/sonnet-5.6-next-new-checkpoint/build/src/) · [score](generations/sonnet-5.6-next-new-checkpoint/score.json) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame0_hook_t00.00s.png" width="260" alt="0.0 s, a blue-steel comb tooth over a brass pluck tower with a lit balcony, dust in the air and the opening caption"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_comb_reveal_t04.70s.png" width="260" alt="4.7 s, the comb's blue teeth overhanging a city of red roofs and a park"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_comb_over_the_city_t09.40s.png" width="260" alt="9.4 s, the comb over the city wrapped around the turning drum, with the brass gear at its end"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_ring_street_by_day_t14.80s.png" width="260" alt="14.8 s, a red tram and walking citizens on a cobbled street signed G4 Ring"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_market_and_tower_arch_t18.25s.png" width="260" alt="18.25 s, a market seen through a stone arch, with stalls, bunting and an F4 Ring sign"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_canal_at_evening_t19.10s.png" width="260" alt="19.1 s, a canal at evening between town houses, with bunting and a lit tower"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_night_quarter_and_great_gear_t21.80s.png" width="260" alt="21.8 s, the night side, clock towers and lit windows around a park curving away under the great gear"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_crescendo_along_the_comb_t31.00s.png" width="260" alt="31.0 s, flying along the comb above the city's clock towers"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_windowsill_t44.50s.png" width="260" alt="44.5 s, the open music box on a windowsill with a teddy bear, toy blocks, a lamp, an alarm clock and a snowy window"> |

All 12 stills, including the first note at 0.45 s, the lead weights under the bass teeth and the rise through the glass lid, are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

The build time is wall-clock from the task message to the agent's final reply. It is not a clean speed measure:
- The GPU was shared with up to four other demo builds, and renders waited in a queue.
- The PC crashed and rebooted once.

The session used 85,237,696 tokens (746,919 output), about $23.13 at Sonnet 5.5 list prices. See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message, the skill file the agent read and the two follow-up messages:
- an automatic resume after the crash
- a rule to put every render through the shared GPU queue

Neither changed the brief.

What the agent wrote:
- [`build/src/`](generations/sonnet-5.6-next-new-checkpoint/build/src/): 14 JavaScript modules (6,411 lines) and the page head, in build order.
  - the core and the score
  - textures and shaders
  - geometry, the mechanism, the city, the towers and the life on the streets
  - the room, the renderer, the camera and the audio
  - the main module, which runs the film and the live page
- [`build/`](generations/sonnet-5.6-next-new-checkpoint/build/): 15 scripts (720 lines).
  - the bundler, the audio render and the chunked capture
  - checks for determinism, camera collisions, the live page and note timing
  - review sheets and a spectrogram. [`build/shots/spectrogram.png`](generations/sonnet-5.6-next-new-checkpoint/build/shots/spectrogram.png) is the agent's spectrogram with the notes from `score.json` marked on it.
- [`score.json`](generations/sonnet-5.6-next-new-checkpoint/score.json): all 202 notes.

`npm install` and `node build.js` in `build/` rebuild the page. NOTES.md gives the render commands.

What the generation built:
- **The score:** an original waltz in D minor at about 113 bpm, ending on a major chord.
  - 202 notes on all 50 teeth, so 202 towers.
  - Release times are detected from the cylinder's rotation, including the gentle start and the spring running down from 37.5 s to a stop at 43.9 s.
- **Height law:** everything else stays under 38.8 m. The steel picks reach exactly 55 m, and a tooth is released after being lifted 9 m, so only a tower can touch the comb.
- **Mechanism:** the great gear, the gear train and worm, a governor fan turning 20 times a second, the spring barrel at a third of the cylinder's speed, a ratchet, and a stop lever that catches the fan at the end. All of it is computed from the cylinder's angle.
- **Picture:**
  - textures generated on the GPU at load
  - blued steel with temper colours and grinding marks, and windows with interior mapping, so lit rooms have depth
  - the room and the box interior drawn in separate passes with their own depth ranges, so the city keeps its precision
  - three soft shadow cascades, ambient occlusion, bloom, haze and ACES tone mapping
  - depth of field only at room scale, motion blur on the vibrating teeth and the governor, and grain
  - frames rendered at 2880×1620 and downsampled to 1080p
- **Sound:**
  - Each tooth is a clamped-free beam with its four partials, a pick tick, a buzz when a ringing tooth is struck again and a little detune.
  - The citizen-scale mix (case resonance, a long reverb, creaks, window rattles, a crowd and birds) crossfades with the room-scale one (a small, dry music box, a snow-muffled room and a ticking clock) by the camera's distance.
  - The governor's whirr, gear clicks, the ratchet and the final stop complete it.
  - It measures −14.0 LUFS with a −1.9 dBTP true peak.
- **Checks:**
  - Pick ticks land a median 0.17 ms after their score times, and 201 of 202 notes show a rise at their own pitch.
  - Renders of the same times, in scrambled order and on a fresh page, gave identical pixels.
  - The camera path never hits geometry.
  - The live page was ready in 12.1 s and ran at 124–190 fps in headless Chrome on the RTX 4070 Ti.
  - The review caught a pop as the camera passes through the glass lid at 39.27 s. The pane now thins as the lens reaches it.

Where it falls short (the agent's own report):
- **Unheard:** nobody has listened to it. Note timing, loudness and clipping were only measured.
- **Street level:** the weakest picture is about 0:13–0:17. The tram, riders and shopfronts look simple up close, and the box walls behind them read as plain wood.

Seen in the stills by the coordinating session:
- **Best shots:**
  - the comb at 0:09, over a dense city wrapped around the drum
  - the night side at 0:22, with clock towers, lit windows and a park under the great gear
  - the windowsill ending, where the reveal reads clearly
- **The opening frame:** the caption reads well and the citizens on the balcony are visible. But the teeth look like flat blue blocks rather than a steel tooth bending under strain, so the hook is less dramatic than the prompt asks.
- **The look:** it's closer to a polished animated film or game than a real, full-size city, and the bright blue teeth read more like plastic than steel.

`music-box-city_share.mp4` is the agent's video re-encoded to fit GitHub's 100 MB limit, with the same audio stream. It is about 16 Mbit/s against the master's 45, and measured against the master it averages 0.962 SSIM and 38.4 dB PSNR, so the loss is small. The master `music-box-city.mp4` (253.9 MB) and `build/audio.wav` are not here. The page loads three.js from jsDelivr, so it needs a network connection once.
