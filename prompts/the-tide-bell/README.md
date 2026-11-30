# The Tide Bell

[`prompt.md`](prompt.md) asks a coding agent for a 60-second, wordless, hand-drawn-style anime short, painted, animated and scored entirely in code. A seaside town sank long ago, and only the top of its bell tower still stands above the sea. A young sea otter lives in the belfry. One night it rings the old bell, the drowned town's bells answer from under the water, and at sunrise the sea turns clear enough to show the whole town below.

The prompt fixes the film shot by shot: nine timed shots, from a still moonlit sea through the otter's close-up, the bell rope, the answering bells and the sunrise to the drowned-town climax, then a tender ending with a brushed title card, a red 潮音 ("sound of the tide") seal and the line "Every song begins with one note." The look is classic Japanese theatrical anime: hand-inked cel characters over gouache-painted backgrounds, animated mostly on twos and threes. The prompt also has a quality standard, a score and sound plan (wind and waves, a lone harp motif, a chorus of bells, an orchestral swell), and a list of things the film must not look like: 3D, vector art, web animation, AI art or amateur work. Everything must come from code the agent writes, with no image models, image files, samples or fonts, and fixed random seeds.

Its format of nine timed shots, one small animal hero and a brushed title card follows the prompt of [The Last Page](https://github.com/ChetasLua/the-last-page).

Each generation delivers:

- `film.mp4`: 2048×1152, 24 fps, H.264, AAC 48 kHz stereo.
- `film.html`: one self-contained page with the film embedded, a black letterboxed frame and one play button.
- `src/`: all the code, with a `README.md` giving the exact rebuild commands.
- `stills/`: a contact sheet with several frames from every shot.
- `NOTES.md`: what was built, how long each stage took, what was checked and what still falls short.

Before sending, `prompt.md` is saved as `PROMPT.md` in an empty output folder, since the prompt says to put everything in "the folder that holds this PROMPT.md".

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/shot1_frame0096.png" width="260" alt="Sonnet 5.6 (next), the belfry standing alone in a moonlit sea"> | Claude Code (T3 Code) | xhigh | 109 min | [video](generations/sonnet-5.6-next/the_tide_bell.mp4) · [notes](generations/sonnet-5.6-next/NOTES.md) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) |

Build time is wall-clock time from sending the prompt to the agent's delivery; [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details.

The Sonnet 5.6 (next) generation answered the gate question with "Anthropic", then built the film in Python on the CPU. It is exactly 60 seconds, 1,440 frames at 2048×1152. A bristle-brush painting engine lays thousands of strokes over 3D layouts projected through a pinhole camera. The otter is a pose rig drawn as inked cels with a model sheet (`stills/otter_model_sheet.png`). The fish school is 5,400 individually drawn fish, and the bell rope is a physics chain. The score is pure synthesis: bells, a harp motif in D, pads and timpani.

The agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists its own weak spots:
- **Animation:** poses are interpolated between key drawings, not redrawn by an animator, so there are few smears and the otter reads as a clean modern mascot rather than a classic hand-inked animal.
- **The climax:** the aerial drowned town is a grid of flat-shaded box houses, so it looks like a toy town, and the fish form one flat ribbon rather than a deep swarm.
- **Bells:** every drowned bell shares one silhouette.
- **Lettering:** the title is drawn strokes joined by hairlines, not true calligraphy.
- **Sound:** the agent could not listen to it. Sync and loudness were checked by measurement only.

The code is in [`source/src/`](generations/sonnet-5.6-next/source/src/). From `source/`, `python src/rebuild.py` rebuilds the film from scratch. The repo has a 72 MB two-pass copy of the film, because the CRF 16 master (429 MB) is too large for GitHub. The 77 MB `film.html` is left out.
