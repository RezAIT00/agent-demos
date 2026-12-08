# The Strike

[`prompt.md`](prompt.md) asks a coding agent for **The Strike**: one HTML file and a 60-second film rendered from it, set inside the last thirty milliseconds before lightning hits a town.

**The story.** A market town at night, in a thunderstorm, with time slowed almost to a stop so the rain hangs in the air.
- Every raindrop is a tiny lens holding an upside-down image of the lit street.
- Above the clock tower, a faint violet leader steps down out of the cloud, fifty metres at a time, branching as it comes.
- The town answers: thin streamers rise from the lightning rod, the weathervane, an oak and a chimney.
- One of them wins. A wave of light climbs the channel at a third of the speed of light, slowed ten-million-fold, and every hanging drop holds a tiny bolt.
- Then time returns to normal, the rain falls, and the thunder rolls in.

**The law.** The physics must be honest, all on one physical clock with a smooth time map:
- a seeded stepped-leader simulation that matches the published statistics (Rakov & Uman, 2003)
- corona and upward streamers, and rolling-sphere attachment
- a return stroke at about a third of the speed of light
- thunder summed from every segment of the simulated channel

The photosensitivity limits are hard. There is no text on screen or in the world: the shop signs are pictures and the clock has no numerals.

Each generation delivers:
- **`the-strike.html`**: the live page and the film in one file.
  - Opened normally, it plays the film and then lets you explore, plant lightning rods and strike again.
  - With `?render=1` it exposes `window.renderAt(t)` and `window.renderAudio()` for frame-exact capture.
  - three.js is its only outside request.
- **`the-strike.mp4`**: 1920×1080 at 60 fps, exactly 3,600 frames, with the soundtrack at about −14 LUFS.
- **`strike/`**: the simulation code and its statistics against published values, the rolling-sphere check, the per-frame time map, a luminance plot and the thunder notes.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, hanging raindrops each holding the bolt as it strikes the clock tower"> | Claude Code (T3 Code) | xhigh | 2 h 5 min | [video](generations/sonnet-5.6-next-new-checkpoint/the-strike_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/the-strike.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the time the agent spent working: the wall-clock time from the prompt to its final reply, minus every stretch in which it was only waiting on the GPU, either for a turn in the shared GPU queue or for its own renders to finish.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame_zero.png" width="260" alt="Frame 0: hanging raindrops in a narrow half-timbered street, with the clock tower at the end"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_splash.png" width="260" alt="A child in a yellow raincoat mid-jump in a puddle, a couple under an umbrella beyond"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_cat_watching.png" width="260" alt="A cat in a lit upstairs window, watching the sky"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_corona_on_the_rooster.png" width="260" alt="Corona on the copper rooster weathervane as a streamer rises from it"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_streamers.png" width="260" alt="Streamers rising from the town toward the branching leader above the clock tower"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/09_return_stroke_climbing.png" width="260" alt="The return stroke climbing from the rod on the clock tower"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_drops_holding_the_bolt.png" width="260" alt="Hanging raindrops, each holding the bolt, in front of the clock tower"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_stroke_over_the_town.png" width="260" alt="The violet stroke over the whole town, seen from above"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/13_final_wide.png" width="260" alt="The final wide shot from a hillside: the rain falling on the glowing town"> |

All 13 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 2 h 5 min.
- The wall-clock time was 13 h 34 min. For 11 h 29 min of it, the agent was only waiting on the GPU:
  - **The queue.** It waited for turns in a GPU queue shared by up to eight builds on one RTX 5090.
  - **Its own renders.** The build ran 145 GPU jobs totalling 7 h 6 min. Each frame is drawn at 2880×1620 with four sub-frames, and up to 40 rays per pixel are traced through each near raindrop.
- The session used 146,876,801 tokens (948,376 output), about $33.91 at Sonnet 5.5 list prices.
- The agent worked alone and received no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 30 JavaScript files (9,662 lines), with the town, people, animals and tower in `src/geo/` and the renderer and the raindrop tracer in `src/gl/`. [`build.mjs`](generations/sonnet-5.6-next-new-checkpoint/build.mjs) bundles them into the 477 KB `the-strike.html`.
- [`strike/`](generations/sonnet-5.6-next-new-checkpoint/strike/): the leader, streamer, thunder and time-map code (5 files, 820 lines), with [`stats.md`](generations/sonnet-5.6-next-new-checkpoint/strike/stats.md), [`rolling_sphere.md`](generations/sonnet-5.6-next-new-checkpoint/strike/rolling_sphere.md), [`thunder.md`](generations/sonnet-5.6-next-new-checkpoint/strike/thunder.md), the per-frame `timing.json` and the photosensitivity and determinism checks.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 16 scripts (1,177 lines) for the resumable capture, the stills, the audio report, the brightness and popping checks, the determinism test, the live-page test and the seed search.

**What the generation built:**
- **The town.** An invented market town of about 6.6 million triangles:
  - a cobbled street and square, and a stone clock tower with its rod and down-conductor and its hands at ten to midnight
  - a turret with a copper rooster, and half-timbered houses with picture-only signs
  - market stalls, an oak, a fountain, forty frozen people, a cat in a lit window and a dog in a doorway
- **How a frame renders.** A custom deferred renderer on three.js:
  - ray-traced shadows from the lightning through a BVH, baked light probes and clustered lamps
  - mirrored puddles, volumetric haze and a lit cloud base
  - depth of field, glare, AgX tone mapping and grain
- **The drops.** Each near drop is traced as a flattened Pruppacher–Beard lens:
  - rays spread over the aperture and the shutter refract in and out, or reflect once inside, with Fresnel reflection and slight dispersion
  - they look into a cube map of the scene drawn each frame from just ahead of the camera
  - drops too small or too far out of focus to resolve become bokeh discs
- **The strike.**
  - **The leader.** With seed 431, it descends for 12.7 ms with 418 nodes and 64 branches.
  - **The streamers.** They rise from the rod, the rooster, the TV antenna, the chimney cap and the oak, each glowing with St Elmo's fire first.
  - **The attachment.** At 30 kA the striking distance is 91.2 m, and the tower rod (87.2 m) is the only point inside it. The weathervane (99.9 m), chimney (113.2 m), ground (118.0 m), antenna (122.6 m) and oak (127.3 m) are outside.
  - **The return stroke.** It climbs at 1.15 × 10⁸ m/s near the ground, fading from blue-white through violet-pink to an orange afterglow. Three weaker strokes follow 52, 118 and 176 ms later.
- **The time map.** About 1,500× slow motion at the start, 20,000× at 28 s and 6.6 million× at the stroke, back to real time from about 52 s.
- **The leader against published figures** (the agent's [`stats.md`](generations/sonnet-5.6-next-new-checkpoint/strike/stats.md)):

  | Quantity | Simulated | Published |
  |---|---|---|
  | Step length, mean | 46.3 m | about 50 m (range 3–200 m) |
  | Time between steps, whole leader | 35.8 µs | 20–50 µs |
  | Time between steps, one path | 199 µs | 20–50 µs (**does not match**) |
  | Downward speed | 1.44 × 10⁵ m/s | 1–2.5 × 10⁵ m/s |
  | Duration | 12.7 ms | 10–20 ms |
  | Turn between steps | 16.0° | about 16° |
  | Tortuosity | 1.08 by steps, 1.24 as drawn | 1.1–1.3 |
  | Winning upward leader | 1.08 × 10⁵ m/s | about 10⁵ m/s |
  | Return stroke near ground | 1.15 × 10⁸ m/s | c/3 to c/2 |

- **Photosensitivity.** The worst one-second window has 0.5 flashes, against a limit of 3, and no frame is full white.
- **Sound.**
  - **The music.** Warm pad harmony, a soft chime for each leader step and a clearer one for each new branch, harp-like notes for the upward leaders and a low, warm bloom at the stroke.
  - **Time returning.** Rain, drips and gutters fade back in.
  - **The thunder.** It is summed from 4,839 lit pieces of the channel between 660 m and 3.1 km away, and first arrives 1.92 s after the stroke.
  - **Measurements.** −14.1 LUFS with a true peak of −1.5 dBTP. Folded to mono, it loses 0.24 dB.
- **The live page.**
  - **Controls.** Click the play mark for the film with sound. `E` explores: drag to orbit, use the wheel to zoom, scrub with the thin bar, and click a roof, chimney or tree to plant a rod. `Space` strikes again with a new seed, and `T` replays the film.
  - **Speed.** With the GPU otherwise idle, it is ready in 7–11 s and runs at 56.7 fps at 1920×1080.

**Where it falls short.** These are the agent's own notes.
- **Short money shot.** The camera hangs among the drops holding the bolt for only about 1.5 s (40.8–42.3 s).
- **Composed rain.** The largest foreground drops are placed by hand and script, far more densely than real rain. The rest of the rain follows the measured distribution.
- **The time map.** It follows the simulated events, so it runs slower than the brief's guide: about 1,600–2,000× for the first 15 s (guide 3,000×) and about 20,000× during the race (guide 100,000×).
- **One figure misses.** The time between steps along a single path is 199 µs. The agent's reason is that the published step length, interval and speed cannot all hold for one tip, so the 20–50 µs cadence belongs to the leader as a whole.
- **Chosen and tuned.**
  - **The seed.** It was picked by search for a rod win and a shape that reads well.
  - **Picture licence.** The tower is floodlit, the lightning's light on the town is boosted, and the roofs get a violet fill. Mist is laid between the far hills, and the flash timing is shaped for photosensitivity.
- **Models.** The people are convincing at a few metres but look like mannequins very close up.
- **Live page.** While another build was rendering on the same GPU, it lowered its resolution and ran at 34–46 fps, below the 40 fps target in places.
- **Not watched or heard.** The agent checked the film through stills and measurements, never watched it in motion and never heard the sound.

`the-strike_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 90.8 MB, two-pass H.264 at about 11.8 Mbit/s, with the sound copied unchanged (−14.1 LUFS). Against the master it measures SSIM 0.969 and PSNR 43.5 dB on average (40.0 dB on the worst frame).
- [`contact_sheet.jpg`](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) shows one frame every 2 s of the master.
- The master `the-strike.mp4` (456 MB) is not here.
