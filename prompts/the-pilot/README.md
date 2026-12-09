# The Pilot

[`prompt.md`](prompt.md) asks a coding agent for **The Pilot**: a 40-second vertical film that pulls out from a 10-metre mech to reveal that it is the pilot of a 200-metre mech, which pilots a 4-kilometre mech, which pilots an 80-kilometre mech, which pilots a 1,600-kilometre mech standing on a planet. The giant's pilot is the first little mech, so the film loops forever.

**The story.**
- **Frame 0:** the 10 m mech's glowing eye fills the frame as sparks rain around it from a welder above. It sits in a pilot's cradle with its hands on two control yokes.
- **It is a pilot:** the camera pulls back through a curved canopy. The 10 m mech sits in a cockpit in the head of a 200 m mech.
- **Which is a pilot:** the 200 m mech sits in a cockpit hall in the head of a 4 km mech, which sits in an 80 km mech, which sits in a 1,600 km mech. Each cockpit is a bigger, stranger world. The 80 km mech's has clouds under its ceiling, and the 1,600 km mech's has its own weather.
- **The giant:** the camera leaves the last canopy into space. The 1,600 km mech stands on a planet, its ankles in the clouds, its head in space and its shadow across continents.
- **The loop:** the camera dives back into the giant's head to find its pilot, the little 10 m mech from frame 0. The last frame matches frame 0.

**The law.**
- **The ladder:** each mech is 20× bigger than the one before and is piloted by it. The cockpits scale too, from 20 m across in the 200 m mech to 160 km in the giant.
- **Froude scaling:** motion under gravity scales with the square root of size, so each tier moves √20 ≈ 4.5× more slowly than the one below. A gesture by the 10 m mech ripples up the chain, each bigger copy following later and slower.
- **Square–cube honesty:** bigger mechs are stockier, and the agent has to say in NOTES.md that no real material could build the big ones.
- **The real atmosphere:** sky colour from Rayleigh scattering at each altitude, clouds at their real heights and aerial perspective from real air density. The whole atmosphere comes no higher than the giant's shins.
- **Real size reads as real size:** depth of field, motion speed and haze come from each object's true size and distance, so nothing looks like a model.
- **One continuous camera move:** no cuts, dissolves or fades. Each tier is handed over to the next through a canopy, a glare or a surface that fills the frame.

**The hook.** The film is made for X:
- **Frame 0 is the thumbnail**, so it has to be one of the best images in the film.
- **Pace:** something happens by 1 s, and the idea is clear by 5 s.
- **Colour:** every second must be vivid and many-coloured, proved by a hue count on every 6th frame.
- **No text** appears on screen anywhere.

**The live page.** After the film, anyone can drag to orbit and use the wheel to zoom through all five tiers, click a mech to sit in its cockpit, and press `G` to make the 10 m mech raise its hand and watch the gesture ripple up the chain.

Each generation delivers:
- **`the-pilot.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`the-pilot.mp4`**: 1080×1350 (4:5) at 60 fps, exactly 2,400 frames, with the soundtrack at about −14 LUFS.
- **`scale/`**: the ladder, the Froude timing of every tier and the atmosphere by altitude, with sources.
- **`hook/`**: the colour and brightness measurements, and the opening frames at phone size.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="200" alt="Sonnet 5.6 (next) new checkpoint, frame 0: the 10 m mech's orange-and-teal head with its glowing cyan lens eye, sparks raining around it"> | Claude Code (T3 Code) | xhigh | 3 h 39 min | [video](generations/sonnet-5.6-next-new-checkpoint/the-pilot_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/the-pilot.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the time from the task message to the agent's final reply, not counting time spent waiting for the shared GPU.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame0_lens_eye.png" width="240" alt="Frame 0: the 10 m mech's lens eye in a rain of sparks"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_pilot_in_its_canopy.png" width="240" alt="The 10 m mech seated in its cradle inside a glass canopy"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_200m_mech_seated_hall.png" width="240" alt="The blue-and-yellow 200 m mech seated in its cockpit hall"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_nested_canopies.png" width="240" alt="Nested canopies, one mech's cockpit inside the next"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_4km_mech_cathedral_clouds.png" width="240" alt="The green-and-white 4 km mech in a cockpit as big as a cathedral"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_1600km_cockpit_weather.png" width="240" alt="The red 80 km mech in the 1,600 km cockpit, with clouds and weather inside"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_giant_on_planet_shadow.png" width="240" alt="The violet 1,600 km mech standing on the planet, with an aurora behind it"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/13_pilot_found_in_the_giants_cockpit.png" width="240" alt="The first 10 m mech found in the giant's cockpit"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/14_last_vs_first.png" width="240" alt="The last frame beside frame 0"> |

All 14 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 3 h 39 min, not counting time spent waiting for the shared GPU.
- The session used 88,523,348 tokens (808,584 output), about $24.57 at Sonnet 5.5 list prices.
- The agent worked alone and received no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 15 JavaScript files (6,307 lines). [`build.mjs`](generations/sonnet-5.6-next-new-checkpoint/build.mjs) joins them into the 350 KB `the-pilot.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 12 scripts (768 lines) that capture the film, measure the hook, the motion, the loop and the sound, take stills and test the live page.
- [`scale/`](generations/sonnet-5.6-next-new-checkpoint/scale/): the ladder, the motion law and the sky, with sources.

**What the generation built:**
- **The ladder.**
  - Five procedurally built mechs, each with its own livery: orange, teal and yellow at 10 m; cobalt blue, yellow and white at 200 m; jade green, white and amber at 4 km; crimson, gold and cream at 80 km; violet pearl and gold at 1,600 km.
  - They get stockier with size, and the 80 km tier has more than 15,000 parts.
  - One physically based shader covers painted metal with clear coat, brushed steel, gold foil, chrome, rubber, thin-film pearl and frosted glass, with procedural seams, rivets and scratches.
- **The cockpits.** Each of the four cockpits is the head of the next mech, with a dichroic canopy. The 80 km cockpit has clouds under its ceiling, and the 1,600 km cockpit has storms, rain and lightning in a volume pass.
- **The planet.** A 6,371 km procedural world with a spectral Rayleigh, Mie and ozone atmosphere, an aurora, city lights and the giant's shadow.
- **The motion.** Each tier moves √20 = 4.47× slower than the one below, so the giant moves about 400× slower than the 10 m mech.
- **The journey.**
  - One continuous camera, with each tier in its own units and a floating-origin handover between them.
  - The dive at the end finds the first 10 m mech seated in the giant's head.
  - The last frame differs from frame 0 by 6.65/255 on average, against 5.13/255 between the film's last two frames, so the join looks like an ordinary frame step.
- **The hook.**
  - Every sampled frame passes the colour check, with at least 6 hue bins in the first 5 s (4 required) and 3 after. 42 of the 400 samples sit exactly at the minimum.
  - The darkest sampled frame still has a mean brightness of 0.46 in the first 5 s and 0.34 after (the requirements are 0.28 and 0.12).
  - There are no flashes: mean brightness stays between 0.25 and 0.50.
- **Sound.**
  - An original theme in E minor rising to G major at 90 bpm, synthesised in code. A four-bar subject on felt piano over a low-string ostinato is answered tier by tier by horns at half speed, low brass at a quarter and a wordless choir at an eighth, with the full orchestra for the giant.
  - Tuned machinery sits in the key: a deep clank, hydraulic breaths and small welding sparks.
  - The buffer is circular, so the music joins its own start with no click.
  - It measures −14.0 LUFS with a true peak of −1.4 dBTP.
- **The live page** is ready in about 8.5 s from a cold start, and ran at 56–57 fps at 1080×1350 on this RTX 3090 while 2–3 other builds shared the GPU, as measured by the agent.
- **Determinism:** the same time rendered twice gives byte-identical frames at five points through the film.

**Where it falls short.** The first four points are from watching the contact sheet; the rest are the agent's own notes:
- **It reads as polished CG, not photographs.** The mechs look more like detailed toys than colossal machinery, and the giant standing on the planet looks like a model on a globe.
- **The first three tiers look alike.** They share the same rainbow scaffolding and saturated purple light, so the 20× jumps don't feel big until clouds appear at about 22 s.
- **Every frame is very busy.** At phone size there is a lot of colourful detail at once.
- **The dive back (about 32–38 s) is hard to follow.** It is mostly purple blur and the holographic guide rings.
- **Colour help for the hook:** the giant's violet livery, the planet's saturated continents and a saturation boost around the hook were chosen to pass the hue count, not for physical accuracy. 42 samples sit exactly at the minimum.
- **Exaggerations:** the aurora is far brighter than a real one so it reads from 3,000 km, the planet's weather is a thin shell (volumetric weather is only inside the cockpits), and the storms in the 160 km cockpit are a crowded day.
- **The 80 km mech is absent from the final dive.** The intermediate worlds are folded away while the camera passes them in under a second.
- **The live page** renders one sample per frame with temporal accumulation, so it is noisier than the film, and its speed was measured with other builds sharing the GPU.
- **A late fix:** one discarded encode had a 3-frame ghost at 31.4 s where two camera paths switched. It is fixed by blending the paths over a second.
- Nobody has listened to the soundtrack; it is checked by measurement only.

`the-pilot_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 89.2 MB, two-pass H.264 at about 17.5 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.980 and PSNR 41.2 dB on average (37.3 dB on the worst frame).
- The master `the-pilot.mp4` (144.4 MB) is not here.
