# Mogged

[`prompt.md`](prompt.md) asks a coding agent for **Mogged**: a 40-second vertical film in which a richly detailed spaceship is dwarfed by a far bigger one, which is dwarfed by a ship the size of a moon, which turns out to be one of millions spread across the universe. In the end the universe rests in the palm of one colossal alien who controls them all.

**The story.**
- **Frame 0:** a 400 m warship fills the frame, so close that an astronaut on its hull and people behind its lit windows are visible. Its drive ignites in a magenta plume over a vivid ringed planet.
- **Mogged:** a shadow falls across it. A 40 km dreadnought slides overhead, and the hero ship rises into one of its thousands of hangars.
- **Mogged again:** the dreadnought burns toward a moon that isn't a moon. It is a 4,000 km world-ship, its surface scaled with thousands of docked dreadnoughts.
- **Mogged by millions:** the world-ship is one of a stream leaving its star. Pulling back, millions of them glitter along every galaxy's arms and the threads of the cosmic web, across the whole observable universe.
- **The twist:** the universe is a glowing sphere resting in the palm of one colossal alien. Threads of light run from the fingertips of its other hand into every ship. It moves one finger, and every ship in the universe turns at once.
- **The loop:** the camera dives back through it all to the first ship, which ends exactly as it was at frame 0.

**The law.**
- **The ladder:** each ship is 100× bigger than the one before, and its finest detail is the ship before it. Astronauts on the hero ship, hero ships in the dreadnought's hangars, dreadnoughts as the world-ship's scales.
- **Real size reads as real:** depth of field, motion speed and light come from each object's true size and distance. A 40 km ship seen from 60 km is in deep focus from end to end, and vacuum has no haze.
- **Real spaceflight:**
  - Ships turn with paired thruster puffs and never bank.
  - Habitat rings spin at ω = √(g/r).
  - Radiators glow at their real temperatures.
  - Each drive plume glows in the real emission lines of its propellant: hydrogen magenta, argon violet, sodium gold, xenon blue.
- **Honest exaggeration:** at galaxy scale a ship would be invisible, so each drive is drawn as a point of light, and the notes say which brightnesses are boosted.
- **One continuous camera move** through about 27 orders of magnitude, with no cuts, dissolves or fades, ending on frame 0 so film and music loop.

**The hook.** The film is made for X:
- **Frame 0 is the thumbnail**, so it has to be one of the best images in the film.
- **Pace:** something happens by 1 s, and the idea is clear by 5 s.
- **Colour:** every second must be vivid and many-coloured, proved by a hue count on every 6th frame.
- **No text** appears on screen or anywhere in the world: no lettering, numbers or insignia on any ship.

**The live page.** After the film, anyone can orbit and zoom continuously through every scale, from an astronaut's visor out to the alien's hand. Clicking a ship flies alongside it, and `F` makes the alien move its finger so every ship turns at once.

Each generation delivers:
- **`mogged.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`mogged.mp4`**: 1080×1350 (4:5) at 60 fps, exactly 2,400 frames, with the soundtrack at about −14 LUFS.
- **`scale/`**: the ladder with each tier's true size, finest detail and camera, the physics with sources, and the cosmic figures with the exaggerations.
- **`hook/`**: the colour and brightness measurements, and the opening frames at phone size.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="200" alt="Sonnet 5.6 (next) new checkpoint, frame 0: an astronaut on EVA beside the hero ship's lit cabin, its magenta drive plume firing over a ringed planet banded in every colour"> | Claude Code (T3 Code) | xhigh | 3 h 33 min | [video](generations/sonnet-5.6-next-new-checkpoint/mogged_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/mogged.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the time from the task message to the agent's final reply, not counting time spent waiting for the shared GPU.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame_0_hero_drive_ignites.png" width="240" alt="Frame 0: an astronaut beside the hero ship's lit cabin as its magenta drive ignites over the ringed planet"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/02_shadow_of_the_dreadnought_on_the_hero.png" width="240" alt="The hero ship with its spinning habitat ring and drive plume above the ringed planet"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_hero_rises_into_the_hangar.png" width="240" alt="The hero ship rising into a hangar in the dreadnought's belly"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_whole_dreadnought_in_violet_drive_light.png" width="240" alt="The whole 40 km dreadnought firing its drives across the planet's rings"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_world_ship_scales_docked_dreadnoughts.png" width="240" alt="The world-ship's surface: rows of docked dreadnoughts"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_world_ship_drive_plume.png" width="240" alt="The 4,000 km world-ship lighting its polar drive in front of the ringed planet"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_stream_of_world_ships.png" width="240" alt="A stream of world-ships with plumes in different colours leaving past a nebula"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/09_galaxy.png" width="240" alt="A spiral galaxy glittering with drives"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_universe_in_the_palm.png" width="240" alt="The alien's eye and six-fingered hands, the glowing universe resting in its palm with threads of light from the other hand"> |

All 14 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 3 h 33 min, not counting time spent waiting for the shared GPU.
- The session used 104,022,214 tokens (953,722 output), about $26.83 at Sonnet 5.5 list prices.
- The agent worked alone, with no helpers and no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 21 JavaScript files (7,262 lines) and the page's HTML. [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) joins them into the 401 KB `mogged.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 21 scripts (724 lines) that capture and assemble the film, measure the hook, the loop, determinism and the sound, and test the live page.
- [`scale/`](generations/sonnet-5.6-next-new-checkpoint/scale/): the ladder, the physics and the cosmic figures, with sources.

**What the generation built:**
- **The ladder.**
  - A 1.8 m astronaut, then the 400 m hero ship, about four times the length of the International Space Station.
  - The 40 km dreadnought, whose hangar cells hold rows of hero-class ships, with shipyards of half-built hulls, welding sparks and trains.
  - The 4,000 km world-ship, its hull built of docked dreadnoughts in latitude rows.
  - A stream of about 760 world-ships, then a galaxy, a cosmic web of 900,000 particles and the 93-billion-light-year observable universe.
  - The camera covers about 27 orders of magnitude, from about 1 m to 3 × 10²⁷ m.
- **The physics.**
  - The hero's habitat ring has a radius of 99.4 m and turns at 3.00 rpm for exactly 1 g, two full turns in the 40 s film. The dreadnought's rings have a radius of 4,650 m and turn at 0.439 rpm.
  - Radiators glow as blackbodies at 700–1,400 K, with colours computed from the CIE 1931 colour-matching functions.
  - The plumes take their colours from NIST's tables of emission lines: hydrogen for the hero, argon for the dreadnought, sodium for the world-ship, and xenon, lithium, oxygen and others for the squadrons of the armada.
- **The ships** are generated from rules: white ceramic panels with orange and teal bands, black tiles, gold foil, radiators, spin rings and windows with crews, and no letters, numbers or symbols anywhere.
- **The alien** is a signed-distance-field hand with six fingers, each with an extra joint. It has wrinkles, pores, glowing veins, subsurface scattering and obsidian nails with thin-film colour. One vast eye has an iris like a landscape. At about 35 s a finger moves, a ripple runs down the threads, and every glint turns at once.
- **The renderer.** A G-buffer with ambient occlusion, two shadow cascades, bloom with lens flares, AgX tone mapping and grain, with 12 to 24 accumulated sub-frames for motion blur, at 1.5× size.
- **Sound.**
  - An original theme in D major at 84 bpm, synthesised in code, that grows with each tier:
    - low strings and piano for the hero
    - brass and soft timpani for the dreadnought
    - a wordless choir for the world-ship
    - the full orchestra for the armada
  - At the twist it hushes to one warm chord with celesta, and the dive swells back into the opening downbeat.
  - Space is silent, so the drives are only soft low swells.
  - Every voice wraps around the loop point, so the music joins its own start.
  - It measures −14.0 LUFS with a true peak of −1.7 dBTP.
- **The loop.** The last frame differs from frame 0 by 7.5/255 on average, against 5.7 and 12.5 between neighbouring frames at the two ends of the film.
- **The hook.**
  - Every sampled frame passes the colour check, with at least 5 hue bins in the first 5 s (4 required) and 3 after.
  - 33 of the 400 samples sit exactly at the minimum.
  - The darkest sampled frame has a mean brightness of 0.44 in the first 5 s and 0.24 after (the requirements are 0.30 and 0.12).
- **The live page** ran at 55–57 fps at 1080×1350 on this RTX 3090 when the GPU was free, as measured by the agent. With other builds on the GPU it dropped its render size to as little as 0.4× and held 35–50 fps.

**Where it falls short.** The first four points are from watching the contact sheet and the stills; the rest come from the agent's own notes and measurements:
- **It reads as psychedelic illustration, not spaceflight photography.**
  - The ringed planet is banded in candy colours.
  - The grade tints whole frames violet.
  - The ships look like detailed CG models rather than hardware filmed at true size.
  - The alien looks like fantasy art.
- **The scale jumps don't all land.**
  - The world-ship mostly reads as a small dark ball with a plume in front of the planet's rings, not a 4,000 km world.
  - Its surface of docked dreadnoughts is a regular grid of very similar shapes.
  - The armada is about 760 world-ships drawn as small balls; the "millions" only appear as points of light in the galaxy and the web.
- **The twist stalls.** From about 30 s to 37 s the frame holds almost the same view of the eye, the hands and the sphere. The finger moves at about 35 s, but the prompt asks for something new at least every 3 s.
- **The dreadnought's argon plume** reads pink-magenta, much like the hero's hydrogen, rather than clearly violet.
- **False colour for the hook.**
  - A first measurement failed the hue count in 56 of 320 samples.
  - The agent then added a false-colour hue drift across the frame in five windows (2.6–5.7 s, 7.9–9.9 s, 11.6–13.1 s, 26.9–30.2 s and 38.0–39.25 s).
  - `NOTES.md` discloses it.
- **Jagged shadows:** while the dreadnought docks on the world-ship (16.4–18.4 s), the shadows on the hull have stair-stepped edges from a too-coarse shadow map. The agent calls it the film's weakest stretch and left it.
- **Other exaggerations:**
  - The cosmic-scale lights are about 1,000× too bright.
  - The world-ship stream is far denser than a real fleet.
  - Docking and the dreadnought's flip are time-compressed.
  - The ships are rearranged during the dive.
  - `scale/cosmos.md` lists them.
- **No lens depth of field:** focus is deep everywhere, as the law asks for the huge ships. The prompt also asks for a real lens with bokeh, and only the alien's background universes are defocused.
- **Flicker:** one corner cell of the frame, about 3% of it, swings in brightness four times a second as the camera whips out of the hangar at 10.7–11.0 s, and briefly at five other moments. The full frame never does.
- **The live page's load** took 17.8–22.1 s while eight other builds shared the GPU, so it sometimes missed the 20 s limit.
- **Determinism is nearly exact:** 7 of 9 re-rendered frames were bit-identical. The other two differed in at most 27 of 364,500 pixels by one level.
- **Audio bitrate:** the AAC track averages about 283 kb/s against the prompt's 320.
- Nobody has listened to the soundtrack; it is checked by measurement only.

`mogged_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 91.4 MB, two-pass H.264 at about 18.0 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.972 and PSNR 40.3 dB on average (34.0 dB on the worst frame).
- The master `mogged.mp4` (179.0 MB) and the agent's 15 MB soundtrack WAV are not here.
