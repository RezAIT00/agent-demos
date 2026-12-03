# The Living Bridge

[`prompt.md`](prompt.md) asks a coding agent for a 24-second film in one three.js HTML file: army ants (*Eciton burchellii*) building structures out of their own bodies, first a living bridge across a gap in their trail and then, at dusk, a hanging nest of hundreds of thousands of ants. The behaviour must follow the real biology:
- a fan-shaped raid that pours across the leaf litter, with crickets and spiders fleeing ahead of it
- a bridge of workers hooked together by their claws, which grows wider when traffic is heavy and slides toward the shortest path, with ants joining and leaving it all the time
- a bivouac made entirely of interlinked ants, with tunnels and chambers inside for the queen and the brood, and soldiers with sickle-shaped jaws at the openings
- anatomically convincing workers and soldiers, thousands of them animated on the GPU with real alternating-tripod gaits, not sliding sprites
- a humid rainforest with dappled light, then blue dusk with fireflies
- a soundtrack of rainforest ambience, granular footsteps, claw ticks on the bridge, dusk frogs and cicadas, a hum inside the nest and a subtle percussive score

The picture and the sound must be generated in code, and three.js is the only dependency allowed.

Each generation delivers:
- `army-ants.html`: the film as one self-contained page. With `?render=1` it exposes `window.renderAt(t)` for frame-exact capture.
- `army-ants.mp4`: the silent film, exactly 24.0 s (720 frames) at 1080×1080 and 30 fps. `army-ants-sound.mp4` is the same picture with the soundtrack.
- `stills/`: 4 frames from the film.
- `audio/`: the soundtrack's source and its checks.
- `NOTES.md`: the agent's notes on what it built, the render command, the cue sheet and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/02_living_bridge_t09.0s.png" width="260" alt="Sonnet 5.6 (next), the living bridge at 9 s"> | Claude Code (T3 Code) | xhigh | 124 min | [video](generations/sonnet-5.6-next/army-ants-share.mp4) · [html](generations/sonnet-5.6-next/army-ants.html) · [notes](generations/sonnet-5.6-next/NOTES.md) |

Build time is the agent's working time from the prompt to its final reply. This generation got the prompt in two messages: the soundtrack brief came after the film was finished. That makes 98 minutes for the film and 26 for the sound, leaving out the 8 minutes between them (see [`generation.json`](generations/sonnet-5.6-next/generation.json)).

What the Sonnet 5.6 (next) generation built:
- **The ants are modelled part by part.** Workers and long-jawed majors are built from parametric surfaces, down to elbowed antennae, a two-part waist, segmented feet with twin claws, and individual hairs. Each caste has four levels of detail, from about 22,000 down to 470 triangles, and instance scale gives the range of worker sizes.
- **The gait runs on the GPU:** alternating tripods, with two-bone inverse kinematics for every leg. On the raid, the bridge, the roots and the galleries, the gait follows the distance walked, so feet mostly stay planted.
- **The raid is simulated:** 5,200 agents on a fixed 1/60 s step, cached and replayed. The fleeing crickets and spiders are jointed models on scripted escape paths.
- **The bridge moves only by ants joining and leaving.** It has 308 fixed places: each fills when the bridge reaches it and empties when the trailing edge passes, so the bridge thickens, widens and slides away from the point of the V. That is the migration reported for *Eciton* bridges. A second simulation holds the traffic back until the first span closes, then follows the span as it sags and shifts.
- **The nest** has 13,361 places on a hanging teardrop. They fill strands first, then the curtain. The cut-away chambers and galleries are a signed distance field meshed with surface nets, walled with about 4,500 linked ants, and hold the queen, eggs, larvae, pupae and majors at the openings.
- **The image** is rendered at 2160×2160 with 4× MSAA and 7 to 9 motion-blur sub-frames per frame. Lighting includes dappled canopy sun, volumetric shafts, depth of field, bloom and ACES tone mapping.

Checks the agent ran:
- 8 frames re-rendered out of order came out byte-identical.
- The final 720-frame capture had no console errors or warnings and needed no browser relaunches.
- A frame-difference scan of the MP4 flags only the intended cut at 5 s.

What it says it did *not* draw or simulate, so nothing is overclaimed:
- **"Hundreds of thousands" is suggested, not drawn.** A nest frame draws about 12,000 to 16,000 animated ants, and a dark core shaded to look like packed ants stands in for the rest. The raid draws 1,500 to 3,400 of its 5,200 simulated ants, and the bridge shows a few hundred at most.
- **Contact is aimed, not solved.** Claws are aimed with inverse kinematics, and bodies and legs pass through one another in places on the bridge and the nest.
- **The prey and the queen** are smoother and more model-like than the workers.
- **The rest is directed:** hours of dusk and nest-building squeezed into seconds, the opening wall (a documentary-style cut-away) and the warm light in the chambers. The agent cited the bridge study (Reid et al., PNAS 2015) from memory and did not check it.

The soundtrack is seeded synthesis in plain Node, with no samples or audio libraries. A probe build of the film runs its own simulations and camera to write the cue times. It covers:
- footfalls that follow the visible ants
- 290 claw latches and 79 releases taken from the bridge schedule
- 1,466 chain-link ticks as the nest forms
- a hum that grows as the nest fills
- a quiet score of hand drums, kalimba and marimba, with chimes on the real firefly flashes

Rendered one at a time, all 58 headline hits start inside their own frame. In the finished mix, an automated search found 48 of them, 47 within one frame. The mix is −16.1 LUFS with a −1.6 dBTP true peak. The agent couldn't listen to it, and says a person should before it's posted. In particular: do the synthetic birds, frogs and cicadas sound natural, and does the raid sound like feet rather than rain?

Where the code is:
- [`src/`](generations/sonnet-5.6-next/src/): the film's modules, which `tools/build.mjs` joins into the HTML
- [`tools/`](generations/sonnet-5.6-next/tools/): the build, capture and test scripts
- [`work/`](generations/sonnet-5.6-next/work/): the render log
- [`audio/`](generations/sonnet-5.6-next/audio/): the sound

The agent's CRF 17 renders are 115 MB each, over GitHub's 100 MB limit. The repo's film, `army-ants-share.mp4`, is a two-pass re-encode at about 30 Mbit/s with the same audio stream. Against the agent's master it scores SSIM 0.978 and an average PSNR of 40.3 dB. The agent warns that any re-encode softens the finest hairs and legs. The repo leaves out both 115 MB videos and the soundtrack WAV, so the `army-ants.mp4` and `army-ants-sound.mp4` named in NOTES.md are not here.
