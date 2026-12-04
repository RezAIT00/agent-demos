# Space Battle

[`prompt.md`](prompt.md) asks a coding agent for **Lightfall at Kessra**: a 60-second, photorealistic, cinematic space battle between two original alien civilizations, fought in starships above a ringed gas giant. It must be one self-contained three.js HTML page with a 1080p60 film and a soundtrack synthesized in code. Three.js is the only dependency; there are no models, textures, HDRIs or audio files.

The two sides:
- **The Veyl** grow their ships: iridescent nacre over obsidian glass, translucent fins with pulsing bioluminescent veins, and gravitic drives that visibly lens space. They fight with lance beams, refractive shields that shatter like glass, and a drone swarm of tens of thousands that assembles into geometric formations.
- **The Kharr Dominion** forge theirs: greebled gunmetal and bronze armour, glowing heat radiators and fusion drives with shock diamonds, led by a 2.4 km dreadnought. They fight with railguns, missile swarms, point defence, hex shields and a spinal mass driver.

The film is planned as 13 shots with fixed timings: an orbital sunrise, the dreadnought reveal, the Veyl warp arrival, the opening salvo, a shield impact, a fighter launch, a 10-second dogfight through the ring's ice boulders (with a glimpse of the alien pilot), a bullet-time orbit around an explosion, the swarm forming a lens array, the mass driver charging and firing, the lens beam cutting the dreadnought in two, and the hero fighter flying into the star. The prompt asks for real scale, Newtonian motion, brief explosions as they would be in vacuum, every weapon lighting the hulls around it, real lens and camera-operator behaviour, and true motion blur from sub-frame accumulation.

Each generation delivers:
- `battle.html`: the live page, which plays the battle with a scrubber, a shot list, director, free-fly and follow cameras, slow motion and a photo mode, plus `window.renderAt(t)` and `window.renderAudio()` for deterministic capture
- `battle.mp4`: 1920×1080 at 60 fps, exactly 3,600 frames, with the synthesized soundtrack at about −14 LUFS, under 500 MB for X
- `battle.wav`, 12–14 stills, a Playwright test of every interactive feature, and `NOTES.md` with an inspection log and an honest realism critique

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the opening salvo between the two fleets"> | Claude Code (T3 Code) | xhigh | 5 h 8 min | [video](generations/sonnet-5.6-next-new-checkpoint/battle_x.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/battle.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_orbital_sunrise.png" width="260" alt="Orbital sunrise over Kessra"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/02_dreadnought_hull_closeup.png" width="260" alt="The Dreadnought's hull close up"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_veyl_warp_arrival.png" width="260" alt="The Veyl warp arrival"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_opening_salvo_wide.png" width="260" alt="The opening salvo"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/09_ring_chase_canopy_pilot.png" width="260" alt="The Veyl pilot through the canopy in the ring chase"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_bullet_time_detonation.png" width="260" alt="The bullet-time detonation"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_swarm_forming_lens.png" width="260" alt="The swarm forming the lens array"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/13_dreadnought_cut_in_two.png" width="260" alt="The Dreadnought cut in two"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/14_final_glaive_against_star.png" width="260" alt="The hero Glaive against the star"> |

All 14 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

The build time is wall-clock from the prompt to the agent's final reply. The agent worked alone with no helpers or follow-up messages, and the build includes two full film renders of about 35 minutes each. The session used 173,105,386 tokens (1,151,344 output). See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline and how the session was started.

What the agent wrote:
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 25 JavaScript files (11,769 lines) and an HTML template, which [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) joins into the 562 KB `battle.html`
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 5 Node scripts and 2 Python scripts that build, render, capture stills and measure the audio
- [`tests/test.mjs`](generations/sonnet-5.6-next-new-checkpoint/tests/test.mjs): a Playwright test of the live page; [`tests/output.txt`](generations/sonnet-5.6-next-new-checkpoint/tests/output.txt) shows 70 of 70 checks passing

What the generation built:
- **Scene:** about 26.6 million triangles, 572 meshes and 260,000 instances. The Dreadnought alone has 4.3 million triangles, 94 turrets, 40 coil rings and 2,713 lit windows and running lights.
- **Kessra:** a cloud map baked at start-up on the GPU at 8192×4096 by advecting bands through a flow field with jets, vortices and a great storm, with a raymarched atmospheric limb. The rings are ray traced from a 4,096-sample profile and become 2,166 instanced ice boulders near the dogfight.
- **Rendering:** deferred linear HDR with 3 shadow cascades of 4096 px, contact shadows, screen-space AO, up to 64 battle lights per frame, AgX tone mapping, depth of field, bloom, anamorphic streaks, ghosts, lens dirt and auto exposure. Each film frame is rendered at 1.5× (2880×1620) with 8 to 40 shutter sub-samples for motion blur.
- **Battle:** 27 lance beams, 325 railgun slugs, 114 missiles on proportional navigation, 500 raymarched blackbody explosions, 52,000 GPU swarm drones and about 75,000 analytic particles, all computed from birth time so any frame can be drawn in any order.
- **Sound:** every sound and the score are synthesized in JavaScript, mixed through an `OfflineAudioContext` and mastered to −14.1 LUFS and −1.8 dBTP. The worst sync offset across 15 key hits is 13.3 ms.

Where it falls short (the agent's own lists):
- **Realism:** it is not truly photorealistic. The Veyl pilot looks like a smooth mannequin, the planet's clouds look painted, the beams are too clean and the ring ice looks like granite.
- **Planet and rings:** the planet is a baked map whose clouds shift but don't truly evolve, and up close the rings read as a streaky sheet.
- **Effects:** beams, tracers and drones are analytic glows rather than volumes, and screen-space effects miss whatever is off screen.
- **Determinism:** `renderAt(t)` is pixel-exact in a freshly loaded page, which is how the film was rendered. After the live page has played at several quality settings, a repeat can differ by 1/255 on up to 144 pixels. The agent changed one test check to allow for that.
- **Sound:** the choir and brass are recognisably synthetic, and the limiter flattens the dynamics through Lightfall. Nobody has listened to the soundtrack.

`battle_x.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit. The master `battle.mp4` (182.3 MB) and `battle.wav` are not here; `node tools/render.mjs` and `node tools/audio.mjs` rebuild them.
