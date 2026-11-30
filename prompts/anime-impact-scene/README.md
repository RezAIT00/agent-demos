# Anime Impact Scene

[`prompt.md`](prompt.md) is a short, open brief, exactly as the repo owner typed it. It asks a coding agent for an anime scene that:
- is "extremely mind blowing and extremely detailed"
- focuses heavily on the impact scene
- looks like a production scene
- changes colour on impact
- feels heavy
- is done entirely in code

Everything else is up to the agent: the characters, story, length, resolution, sound, tools and deliverables. There is no `{{FOLDER}}` placeholder, so run it in an empty working folder.

> **Flashing:** during the impact, the whole screen switches between black, white and red every 2 frames, far more than 3 flashes per second. Don't watch it if you are sensitive to flashing light, and add a photosensitivity warning if you repost it.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="260" alt="Sonnet 5.6 (next), the two fists locked against a cracked red sky"> | Claude Code (T3 Code) | xhigh | 39 min | [video](generations/sonnet-5.6-next/ichigeki_share.mp4) · [html](generations/sonnet-5.6-next/index.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [impact sheet](generations/sonnet-5.6-next/impact_sheet.png) |

Build time is wall-clock time from sending the prompt to the agent's final reply. [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details, including what the label rests on.

The Sonnet 5.6 (next) generation is **一撃 ICHIGEKI** ("One Strike"): 39.7 s in 19 shots at 1920×1080 and 24 fps, with sound. A lone fighter in a red scarf meets a mountain-sized oni god fist to fist above a ruined city.

How it builds the hit:
- **Silence:** the picture slows almost to a stop, a raindrop is squashed between the two fists and the sound drops out.
- **Contact (19.2 s):** the cinema bars open to full frame. Ink-style impact frames follow, in white on black, black on white with red, crimson, gold, cyan and magenta, a blue negative, and a linework frame where only the scarf has colour.
- **Hit-stop:** for 54 frames, the bodies and the rain hold still while the screen cracks and the energy keeps moving.
- **Colour:** night blue gives way to the impact frames, then blood red, then a wave that repaints the picture violet and gold, and finally dawn.
- **Delay:** in the city-wide shot, the light arrives about 0.9 s before the boom and the camera shake.

In its final reply, the agent gave these limits:
- It couldn't listen to the sound, so it checked it only by waveform and level measurements.
- It reviewed stills, contact sheets and some runs of consecutive frames, but never watched the film in real-time motion.
- The film isn't redrawn frame by frame like studio animation. In the main clash, the fighter largely holds one pose while cloth, cracks, effects and the camera move.
- The close-ups look stronger than the full-body drawings.

The renderer is the agent's own JavaScript. Canvas2D draws the colour, glow and screen-fracture layers over a shader sky, and a WebGL2 compositor adds bloom, shockwave distortion, the colour repaint and the impact looks. The score and sound effects are synthesized in Python with numpy. No image or audio models and no sample files are used. The two title kanji are painted stroke by stroke; installed system fonts are used only for the red 拳 seal and the "ICHIGEKI" subtitle. The code is in [`index.html`](generations/sonnet-5.6-next/index.html), [`src/`](generations/sonnet-5.6-next/src/) and [`tools/`](generations/sonnet-5.6-next/tools/), about 4,650 lines.

To rebuild it, follow [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md). It needs Windows with Edge, Node, ffmpeg, and Python with numpy. Run `python tools/audio.py` before opening `index.html`, or it plays without sound. A clean copy of the uploaded files was rebuilt before publishing. The soundtrack matched the original byte for byte. The picture matched closely but not bit for bit: about 45 dB PSNR on average and 40 dB on the worst frame. Two renders of the same code differ by about the same amount.

The repo has the 82 MB copy of the film. The 245 MB master and the soundtrack WAV are left out.
