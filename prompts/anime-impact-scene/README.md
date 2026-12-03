# Anime Impact Scene

[`prompt.md`](prompt.md) is a short, open brief, exactly as the repo owner typed it. It asks a coding agent for an anime scene that:
- is "extremely mind blowing and extremely detailed"
- focuses heavily on the impact scene
- looks like a production scene
- changes colour on impact
- feels heavy
- is done entirely in code

Everything else is up to the agent: the characters, story, length, resolution, sound, tools and deliverables. There is no `{{FOLDER}}` placeholder, so run it in an empty working folder.

A longer version of this brief, at least 30 seconds and with sound effects from Lumina SFX, is [Anime Impact Scene (Lumina SFX)](../anime-impact-scene-lumina-sfx/).

> **Flashing:** the Sonnet 5.6 (next) film switches the whole screen between black, white and red during its impact. A rough whole-frame check counted up to 5.5 flashes in one second, over the guideline limit of 3. Don't watch it if you are sensitive to flashing light, and add a photosensitivity warning if you repost it. The same check counted none in the GPT-6.2 Astra film. It is not a full photosensitivity test.
>
> The Sonnet 5.6 (next) new checkpoint film also flashes. The strictest pixel-by-pixel count from its own script peaked at 5 flashes in one second (6 for red); its whole-frame and area counts stayed at 1 to 2. Add a photosensitivity warning if you repost it.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="260" alt="Sonnet 5.6 (next), the two fists locked against a cracked red sky"> | Claude Code (T3 Code) | xhigh | 39 min | [video](generations/sonnet-5.6-next/ichigeki_share.mp4) · [html](generations/sonnet-5.6-next/index.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [impact sheet](generations/sonnet-5.6-next/impact_sheet.png) |
| [GPT-6.2 Astra (Codex)](generations/gpt-6.2-astra-codex/) | <img src="generations/gpt-6.2-astra-codex/thumbnail.png" width="260" alt="GPT-6.2 Astra (Codex), the sword reaching a cracking fox mask as a wave rises"> | Codex (T3 Code) | xhigh | 20 min | [video](generations/gpt-6.2-astra-codex/porcelain_thunder.mp4) · [html](generations/gpt-6.2-astra-codex/index.html) · [notes](generations/gpt-6.2-astra-codex/NOTES.md) · [impact sheet](generations/gpt-6.2-astra-codex/impact_sheet.jpg) |
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, an ink impact frame of the hero's fist hitting stone"> | Claude Code (T3 Code) | xhigh | 51 min | [video](generations/sonnet-5.6-next-new-checkpoint/one_strike.mp4) · [source](generations/sonnet-5.6-next-new-checkpoint/source/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [impact sheet](generations/sonnet-5.6-next-new-checkpoint/impact_sheet.png) |

Build time is wall-clock time from sending the prompt to the agent's final reply. Each generation's `generation.json` has the details: [Sonnet 5.6 (next)](generations/sonnet-5.6-next/generation.json), including what the label rests on, and [GPT-6.2 Astra](generations/gpt-6.2-astra-codex/generation.json), [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/generation.json).

**How the first two runs were set up.** Both ran on the same PC, one after the other, once each.
- **Sonnet 5.6 (next)** ran first. The repo owner typed the prompt into the session, and nothing was added to it.
- **GPT-6.2 Astra** ran afterwards. At the owner's request, that same Claude session started it as a delegated agent with no history from the session. It got the prompt word for word, followed by four setup notes: work in an empty folder, don't read or reuse other projects, don't use other agents or models, and don't publish. A check of its session log found no access to the Sonnet project or the published entry.

The two setups differ in ways that matter for a comparison:
- **Skills:** Astra loaded the HyperFrames and general-video skills installed on the PC. The Sonnet run loaded none.
- **Speed:** Astra ran on the `priority` service tier, so the build times don't directly compare model speed.
- **Harness:** the runs used different harnesses, and only Astra got setup notes.

## Sonnet 5.6 (next)

This film is **一撃 ICHIGEKI** ("One Strike"): 39.7 s in 19 shots at 1920×1080 and 24 fps, with sound. A lone fighter in a red scarf meets a mountain-sized oni god fist to fist above a ruined city.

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

## GPT-6.2 Astra (Codex)

This film is **Porcelain Thunder**: 13.4 s in 6 shots at 1920×1080 and 30 fps, with sound. A swordswoman strikes a hovering porcelain fox mask at a flooded mountain shrine.

How it builds the hit:
- **Wind-up:** an eye close-up and a shot of the hand on the sword lead into the backswing. The wind and drone in the score dip just before contact.
- **Contact (6.10 s):** three ink-style impact frames cut in, in cream, vermilion and near-black.
- **Colour:** the jade-green evening turns cinnabar red on the hit, then ash for the aftermath.
- **Break:** the mask cracks into pieces. The agent's code cuts it into 29 cells.
- **Aftermath:** a wall of water rises after the strike, the porcelain breaks apart in slow motion, and the last shard settles into the lake.

The agent's final reply listed no weak spots. Its [`REVIEW.md`](generations/gpt-6.2-astra-codex/REVIEW.md) says that audio timing and levels were measured digitally, and that the hand-on-sword shot is the quietest and holds briefly before the fast cut.

The seven JavaScript files in [`src/`](generations/gpt-6.2-astra-codex/src/) paint the film with Canvas 2D. It is rendered to video with `@napi-rs/canvas`, and numpy synthesizes the score and sound effects. A check of the source found no image, font or sample files. The code in `src/` and [`tools/`](generations/gpt-6.2-astra-codex/tools/) is about 1,300 long lines (96 KB).

To rebuild it, follow the commands in [`NOTES.md`](generations/gpt-6.2-astra-codex/NOTES.md), which is the agent's own README. It needs Node, ffmpeg, and Python with numpy. A clean copy of the uploaded files was rebuilt before publishing: the soundtrack and `index.html` matched the originals byte for byte, and all 402 decoded video frames were identical.

The repo has the delivered film, renamed from `Porcelain Thunder.mp4`; a rebuild writes it under the original name. The generated `composition/` folder is left out, and `node tools/composition.cjs` rebuilds it.

## Sonnet 5.6 (next) new checkpoint

This film is **一撃 ONE STRIKE**: 27.5 s in 14 shots at 1920×1080 and 24 fps, with sound. A hero falls out of a night sky and punches a city-sized rock colossus in the palm.

How it builds the hit:
- **Wind-up:** an eye close-up, the gauntlet charging, a dive on the city and a held breath before contact.
- **Contact (about 12.1 s):** ink impact frames, then a suspended instant as the debris and shockwave spread.
- **Colour:** cold indigo night, ink frames in black, cream and crimson, a red-gold blast, then dawn.

Its weakest moments, as the agent named them, are the shock front in the street, the fireball dome and the clouds and city in the dive. The label and the setup differ from the other two runs: the session had answered one short question first, got the prompt through a coordinating session with setup notes and a request to measure flashes, and ran while other agents were rendering on the same PC. See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json), including what the label rests on, and [`NOTES.md`](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) for how to rebuild it.

<img src="generations/sonnet-5.6-next-new-checkpoint/stills/t_12.4s.png" width="49%" alt="The impact"> <img src="generations/sonnet-5.6-next-new-checkpoint/stills/t_25.5s.png" width="49%" alt="Dawn over the broken colossus">

