# One Cut

[`prompt.md`](prompt.md) asks a coding agent for **One Cut (一太刀)**: a 9-second animated shot in a hand-painted, mixed-media comic style, built entirely in code with three.js and no Blender. A ronin made of living ink waits at the end of a neon alley in the rain, draws his sword once, and cuts the world in half.

**The shot.**
1. **Standoff (0–2.75 s):** a slow, low push-in down a rainy neon alley toward the ronin under a huge low moon. Ink drifts off his coat and rises against gravity.
2. **Tension (2.75–4 s):** his hand goes to the hilt. The rain freezes in mid-air, the colour drains to a cream, ink and vermilion duel palette, and focus lines close in on his eye. For single drawings he flickers into wireframe, chalk and woodcut.
3. **The cut (4–4.25 s):** three smash drawings: a cream negative, a white dry-brush slash, and a giant vermilion 斬 brushed stroke by stroke, never typed in a font.
4. **Aftermath (4.25–6.6 s):** one straight line cuts the whole frame just above his hat, through buildings, signs, cables, the frozen rain and the moon. Everything above it slowly slides along the cut; he is never sliced.
5. **Sheathe and click (6.6–7.4 s):** the blade slides home, and on the click the neon snaps back for one beat and the rain restarts.
6. **Collapse (7.4–9 s):** the upper half of the world falls away, ink floods the frame, and the shot ends on a poster: the red eye, 一太刀 in white brush, a hanko seal and "ONE CUT".

**The look.** The 3D render is only the underpainting. A painter pass in GLSL, with a Canvas 2D layer for the hand-drawn effects, must add a Kuwahara-style brush, ink lines that boil from drawing to drawing, Ben-Day halftone, CMY misregistration instead of blur, hatching in the deepest shadows, paper grain and smear frames. The character and effects are animated on twos (12 drawings a second) while the camera moves on ones. The style may draw on the mixed-media look of the Spider-Verse films, sumi-e ink painting and ukiyo-e prints, but everything is original: no existing character, shot, logo or brand.

**Where it came from.** The owner saw ChetasLua's [Ink Walker Street](https://github.com/ChetasLua/ink-walker-street), a code-built remake of a Spider-Verse shot made with Blender and a Python paint compositor, and asked for a new, original shot with that look and none of the Blender. A Claude Opus 5.5 session wrote this prompt for that.

Each generation delivers:
- **`one-cut.html`:** the whole shot in one page. Opened normally, it plays live with sound ("Click to play", Space, ←/→ and R). With `?render=1` it exposes `window.ready`, `window.renderAt(t)` and `window.renderAudio()` for frame-exact capture. A pinned three.js is its only outside request; every mesh, texture, brush stroke, letter and sound is generated in code.
- **`one-cut.mp4`:** 1920×1080 at 24 fps, exactly 9.000 s (216 frames), rendered at 1.5× or more and downscaled, with a soundtrack synthesised in code at −14 LUFS.
- **`stills/`:** 10–12 frames from the finished video, covering every beat and each smash drawing.
- **`NOTES.md`:** the painter pipeline pass by pass, the rig, how the cut works, the sound design, the controls and the exact render commands.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/thumbnail.png" width="260" alt="Opus 5.5, frame 0: the ink ronin at the end of a rainy neon alley under a huge moon"> | Claude Code (T3 Code) | xhigh | 1 h 13 min | [video](generations/opus-5.5-claude-code/one-cut.mp4) · [html](generations/opus-5.5-claude-code/one-cut.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) · [contact sheet](generations/opus-5.5-claude-code/contact_sheet.jpg) |

**Generation time** is the wall-clock time from the prompt to the agent's final reply, minus the time the build sat waiting in the shared GPU queue with none of its own jobs running.

### Opus 5.5 (Claude Code)

| | | |
|---|---|---|
| <img src="generations/opus-5.5-claude-code/stills/01_frame000_thumbnail.png" width="260" alt="Frame 0: the ronin under the moon at the end of the neon alley in the rain, with signs, lanterns and cables"> | <img src="generations/opus-5.5-claude-code/stills/05_tension_peak_duel.png" width="260" alt="Frame 94: the alley drained to cream, ink and vermilion, focus lines closing in on the ronin before the draw"> | <img src="generations/opus-5.5-claude-code/stills/08_smash3_zan.png" width="260" alt="Frame 101: a giant vermilion 斬 brushed on cream paper with ink splatter"> |
| <img src="generations/opus-5.5-claude-code/stills/09_cut_world.png" width="260" alt="Frame 132: the ronin crouched in follow-through while a glowing diagonal cut slices the alley and the red moon above him"> | <img src="generations/opus-5.5-claude-code/stills/10_click_hit.png" width="260" alt="Frame 177: the click, with カチッ, impact lines and the neon snapping back"> | <img src="generations/opus-5.5-claude-code/stills/12_final_poster.png" width="260" alt="Frame 215: the final poster, ink black with a red eye, 一太刀 in white brush, a hanko seal and ONE CUT"> |

Six of the agent's 12 stills, which it took from the finished MP4. The other six cover チャキ, the wireframe and woodcut flickers, the first two smash drawings and the ink flood. [`contact_sheet.jpg`](generations/opus-5.5-claude-code/contact_sheet.jpg) shows every 9th frame.

**Time and cost.**
- The generation time is 1 h 13 min. The wall clock was 1 h 14 min, of which 40 s was spent waiting in the GPU queue; the build ran 26 GPU jobs totalling 6.6 min on an RTX 4070 Ti, with no other build using the GPU at the same time.
- The session used 31,316,393 tokens (408,402 output), about $20.09 at Opus 5.5 list prices. It ran on a subscription plan, so nothing was billed per token.
- Claude Code compacted the context twice. The agent worked alone. See [`generation.json`](generations/opus-5.5-claude-code/generation.json) for the timeline, the task message and how the time was measured.

**How the run was set up.**
- The orchestrating Opus 5.5 session started the agent as a delegated task with no parent history. The task message pointed it at the prompt file, filled in `{{FOLDER}}`, and added the machine's GPU-queue rules; it is quoted in `generation.json`.
- Two Opus 5.5 xhigh runs of the prompt were made that evening, one after the other, on two different Claude accounts. The owner chose this one, the second, for the repo; the other is not included. The session log shows this agent never opened the other run's folder.

**What the agent wrote:**
- [`build/src/`](generations/opus-5.5-claude-code/build/src/): 13 files (3,839 lines): utilities and the drawing schedule, the brush engine, canvas textures, the GLSL materials, the alley, the ronin, rain, the painter chain, the hand-drawn overlay, the soundtrack and the main loop. [`build/assemble.mjs`](generations/opus-5.5-claude-code/build/assemble.mjs) joins them into the 206 KB `one-cut.html`.
- [`build/`](generations/opus-5.5-claude-code/build/): the resumable chunked capture, the audio export, a local server, a test-still renderer, a syntax check, and the agent's test scripts in `build/test/`: 12 scripts and pages (635 lines).

**What the generation built:**
- **The underpainting.** A procedural alley with neon and lightbox signs, lit windows, shutters, noren, lanterns, a vending machine and dozens of sagging cables, 7,600 instanced rain streaks with 1,100 splashes, and puddles with a real planar reflection rippled by the rain. It all renders into a G-buffer of graded colour, normal and depth, and masks. The palette drains outward from the ronin's eye like ink soaking through paper, not as a crossfade.
- **The painter.** A structure tensor steers an 8-sector anisotropic Kuwahara brush. Bloom only ever appears as halftone dots. Out-of-focus areas split into offset C, M and Y plates. Hatching replaces crushed black. In the duel palette the frame becomes a two-colour 1-bit print. The ink lines are re-traced every drawing, and the ronin alone gets a white boiling silhouette line.
- **The ronin.** A code-built skeleton with two-bone IK limbs and planted feet, seven key poses on twos, procedural cloth, a two-tailed scarf, ink tendrils and rising droplets, and smear frames with ghost arms and swords on the draw and the sheathe. The sword is always either locked to the grip or in the saya.
- **The cut.** One screen-space line at 19.5°, computed from the posed rig so the hat clears it in every aftermath frame. Everything above it is a rigid slab of the finished frame that slides, then rotates, shrinks and falls into an ink void after the click.
- **The hand-drawn layer.** A brush engine with pressure, ink load, dry-brush gaps, bristle hairs and splatter draws the 斬 in stroke order, the slash, the focus and impact lines, the flood and the poster. Without being asked, it added comic sound-effect lettering: チャキ on the hand to the hilt and カチッ on the click.
- **Sound.** Pure JavaScript DSP rendered offline: rain, gutters, neon buzz, the drone and freeze, the metallic ring and sub hit on the cut, the seam whine, the scrape and wooden click at exactly 7.400 s, and the rumble cut to silence by the ink. It measures −14.0 LUFS with a −1.5 dB peak.
- **The live page** runs at an average 7.8 ms per frame at 1920×1080 on the RTX 4070 Ti (agent's benchmark).

**Where it falls short.** These are mostly the agent's own notes.
- **The blade** is small on screen in the aftermath, so it reads as a glint rather than a long white line, and in the follow-through crouch the ronin reads more as a black mass than a clear swordsman.
- **Frame 0** shows him small and far away; the alley carries the image.
- **The seam's** halftone halo looks a little like a laser beam.
- **The sound** was measured, not listened to, and the limiter takes about 5.5 dB off the biggest hits.
- **The video** is 101 MB (CRF 14, about 90 Mbit/s), because heavy grain and halftone are expensive to encode.

`one-cut.mp4` is the agent's master, unchanged. The capture chunks, the soundtrack WAV and about 470 MB of test renders are not here.
