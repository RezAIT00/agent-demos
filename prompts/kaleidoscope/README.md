# Kaleidoscope

[`prompt.md`](prompt.md) asks a coding agent for **Kaleidoscope**: a 40-second vertical film that opens inside a kaleidoscope. Its jewel-coloured mandala turns out to be made of real, living miniature places. The camera dives into one of them, then comes out of the tube in a child's hands at a fair.

**The story.**
- **Frame 0:** a full-frame mandala in jewel colours, already turning in twelve-fold symmetry.
- **The tumble:** the tube turns, the pieces tumble and the pattern blooms, and movement shows inside it, repeated twelve times: waves, a tram, swaying tulips, glowing lava.
- **Down the tube:** the pieces are places a few millimetres across, cut like gems: a coral reef, a tulip field with a windmill, a lava flow meeting the sea, a neon street, a waterfall gorge, a blossom hill, a hot lake and a desert caravan.
- **The tulip field:** the camera dives into the tulip gem and lands at full scale. The sky above is the kaleidoscope's mirrors, reflecting the field again and again.
- **The fair:** it rises out through the frosted end of the tube into golden light. The kaleidoscope is in a child's hands, with a carousel turning behind, and the last frame returns into the mandala so the film loops.

**The law.**
- **Exact mirrors:** two first-surface mirrors meet at 30°, so the mandala has twelve-fold (dihedral) symmetry. It is rendered by real reflection, folding each pixel's ray into the wedge and counting the bounces.
- **Honest darkening:** each bounce loses about 10% of the light, so a segment seen through *k* reflections is darkened by 0.9ᵏ. The agent has to prove the symmetry pixel for pixel, with that darkening divided out.
- **Physics, not animation:** the pieces tumble in a seeded, deterministic simulation, so the patterns change because the physics moves the pieces.
- **Living places:** every place piece is alive, with moving water, people and wind, at about 1:1,000 scale.

**The hook.** The film is made for X:
- **Frame 0 is the thumbnail**, so it has to be one of the best images in the film.
- **Pace:** something happens by 1 s, and the idea is clear by 5 s.
- **Colour:** every second must be vivid and many-coloured, proved by a hue count on every 6th frame. For this prompt, the first 5 s need 5 hue bins, not the usual 4.
- **No text** appears on screen anywhere.

**The live page.** After the film, anyone can turn the tube to tumble the pieces, look deeper into the chamber, click a place to dive into it, and press `M` to change the mirrors to 45°, 60° or three mirrors in a triangle.

Each generation delivers:
- **`kaleidoscope.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`kaleidoscope.mp4`**: 1080×1350 (4:5) at 60 fps, exactly 2,400 frames, with the soundtrack at about −14 LUFS.
- **`mirrors/`**: the mirror geometry and folding method, the symmetry proof and the simulation's notes.
- **`hook/`**: the colour and brightness measurements, and the opening frames at phone size.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="200" alt="Sonnet 5.6 (next) new checkpoint, frame 0: a twelve-fold mandala of glass beads, shards and place gems in jewel colours"> | Claude Code (T3 Code) | xhigh | 3 h 22 min | [video](generations/sonnet-5.6-next-new-checkpoint/kaleidoscope_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/kaleidoscope.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the time from the task message to the agent's final reply, not counting time spent waiting for the shared GPU.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame_0_mandala.png" width="240" alt="Frame 0: the twelve-fold mandala in jewel colours"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/02_pieces_tumble_mandala_blooms.png" width="240" alt="The pieces tumble and the mandala blooms into a new pattern"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_down_the_tube_places_in_the_segments.png" width="240" alt="Down the tube: the places show inside the mirrored segments"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_in_the_chamber_coral_reef.png" width="240" alt="In the object chamber: the coral reef gem among glass beads"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_in_the_chamber_neon_street.png" width="240" alt="In the object chamber: the neon street gem"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_tulip_field_mirrored_sky.png" width="240" alt="The tulip field at full scale, with a windmill and a canal"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_rising_into_the_mirrored_sky.png" width="240" alt="Rising into the sky of mirrored tulip stripes"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_kaleidoscope_in_a_childs_hands.png" width="240" alt="The kaleidoscope in a child's hands at the fair"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/13_back_to_the_eyepiece.png" width="240" alt="Back to the eyepiece, before the loop into frame 0"> |

All 14 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 3 h 22 min, not counting time spent waiting for the shared GPU.
- The session used 98,855,158 tokens (834,557 output), about $24.83 at Sonnet 5.5 list prices.
- The agent worked alone and received no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 21 JavaScript files (6,876 lines) and the page shell. [`build.mjs`](generations/sonnet-5.6-next-new-checkpoint/build.mjs) joins them into the 386 KB `kaleidoscope.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 15 scripts (864 lines) that capture the film, measure the hook, the sound, the symmetry and the determinism, search for camera shots and test the live page.
- [`mirrors/`](generations/sonnet-5.6-next-new-checkpoint/mirrors/): the geometry, the folding method and the symmetry images and numbers.

**What the generation built:**
- **The kaleidoscope.**
  - Every pixel's ray is folded through two first-surface mirrors at 30°, so pieces that cross a mirror line join their own image with no seam, and the outer segments are darker.
  - With the 0.9-per-bounce darkening divided out, the mirror images agree within 2/255 on more than 99.99% of pixels.
  - The 25 pieces in the chamber (faceted shards, glass beads and eight place gems with real refraction) are ray traced per pixel in front of a frosted daylight window.
- **The tumble.** A seeded rigid-body simulation in an oil cell of 85% glycerol, recorded and replayed, so every frame is deterministic.
- **The places.** Eight separate 3D miniature worlds are rendered into their gems every frame, with parallax: a tulip field, a coral reef, a lava flow, a neon street, a waterfall gorge, a blossom hill, a hot lake and a desert.
- **The journey.** The camera dives into the tulip gem to fly over the full-size field, canal, windmill and cyclists. It rises into a sky made of the field reflected by the mirrors, and comes out at a fair with a carousel, tents, balloons and a Ferris wheel. The last frame flies into the eyepiece and meets frame 0.
- **The hook.**
  - Every sampled frame passes the colour check, with at least 5 hue bins in the first 5 s and 3 after. 19 of the 400 samples sit exactly at the minimum.
  - The darkest sampled frame still has a mean brightness of 0.56 in the first 5 s and 0.57 after (the requirements are 0.32 and 0.28).
  - There are no flashes.
- **Sound.**
  - An original waltz in G at 132 bpm, synthesised in code for music box, harp, celesta, strings, accordion and carousel organ. The melody answers itself in canon and mirror inversion, so the music has the kaleidoscope's symmetry.
  - Each place adds its own soft sound.
  - It measures −14.0 LUFS with a true peak of −1.5 dBTP.
- **The live page** is ready in about 15 s from a cold start, and draws a film frame in 3.5–16.3 ms (at least 61 fps) on this RTX 3090, as measured by the agent.

**Where it falls short.** These are the agent's own notes, except the first point, which is from watching the contact sheet:
- **The fair reads as polished CG more than as a photograph.** The child, the carousel horses and the fairgoers are simple and stylised, and the child's face is not modelled.
- **Two half-second cross-dissolves** cover the entry into the tulip field and the exit to the fair, though the prompt asked for one continuous move with no dissolves.
- **The places are separate worlds rendered into their gems,** not geometry sitting inside a 3.7 mm stone. To let the camera pass, the mirrors' far ends slide back, which a real camera could not do.
- **The mirrored sky** over the tulip field reflects a flat top view of the field, so it has no parallax and the windmill looks odd from above.
- **Colour help for the hook:** the frosted window carries soft bands of turquoise, violet, emerald and rose, the first two seconds are graded a little richer, and the eyepiece has a turquoise enamel inlay.
- **Physics shortcuts:** collisions use compound spheres, so shards can sink into each other slightly, and other browser engines would pile the pieces differently.
- **Load time:** one cold load took 23 s on a heavily loaded machine, over the 20 s limit, before the agent stopped the play button waiting for the sound.
- **A late fix:** near the end the agent found neon signs that read as letters, redrew or removed them and re-rendered the whole film.
- Nobody has listened to the soundtrack; it is checked by measurement only.

`kaleidoscope_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 90.4 MB, two-pass H.264 at about 17.7 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.979 and PSNR 41.9 dB on average (35.8 dB on the worst frame).
- The master `kaleidoscope.mp4` (161.0 MB) is not here.
