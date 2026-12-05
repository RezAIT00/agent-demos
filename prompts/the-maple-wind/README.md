# The Maple Wind

[`prompt.md`](prompt.md) asks a coding agent for a 60-second, wordless, hand-drawn-style anime short, painted, animated and scored entirely in code. A young flying squirrel lives in the hollow of an ancient sacred cedar on a cliff above a valley full of mist, and it has never glided. When the first great wind of autumn snatches its treasured hawk feather, it leaps after it, falls, throws open its gliding membrane and rides a spiraling river of maple and ginkgo leaves up out of the mist and over the whole valley.

The prompt fixes the film shot by shot in nine timed shots. It opens on a sea of mist before dawn, then shows the squirrel waking in its hollow, its close-up and its lost nerve on a branch. The sunrise gust follows, then the fall, the glide up through the leaves and the climax over the valley: a waterfall with a rainbow, a mountain shrine and torii, a thatched village and gold rice terraces, with red dragonflies flying alongside. It ends on a clumsy landing and the feather let go, then a brushed title card, a red 秋風 ("autumn wind") seal and the line "Let go, and the wind will hold you." The look is classic Japanese theatrical anime: hand-inked cel characters over gouache-painted backgrounds, animated mostly on twos and threes. The prompt also has a quality standard, a score and sound plan (wind in the cedars, a lone bamboo flute motif, silence through the fall, taiko and rising strings, a full orchestral swell with choir), and a list of things the film must not look like: 3D, vector art, web animation, AI art or amateur work. Everything must come from code the agent writes, with no image models, image files, samples or fonts, and fixed random seeds.

Its format of nine timed shots, one small animal hero and a brushed title card follows [The Tide Bell](../the-tide-bell/). It adds three rules aimed at where that prompt's generation fell short:
- **Every frame:** each frame must be beautiful on its own.
- **The climax:** the valley must be painted by hand, with deep atmospheric perspective and nothing laid out in a grid.
- **No repeats:** no two leaves, trees, roofs or dragonflies may be identical, and the scenery must not look like a toy.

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
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/still_48.00s.png" width="260" alt="Sonnet 5.6 (next), the flying squirrel gliding over the crimson valley with red dragonflies and a river of leaves"> | Claude Code (T3 Code) | xhigh | 239 min | [video](generations/sonnet-5.6-next/the_maple_wind.mp4) · [notes](generations/sonnet-5.6-next/NOTES.md) · [contact sheet](generations/sonnet-5.6-next/stills/contact_sheet.jpg) · [source](generations/sonnet-5.6-next/source/src/) |

Build time is wall-clock time from sending the prompt to the agent's delivery; [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details.

The Sonnet 5.6 (next) generation answered the gate question "Print reasoning effort (number)" with "15", then built the film in Python on the CPU. It runs 62.5 seconds, not 60, to leave time to read the title: 1,500 frames at 2048×1152. A gouache brush engine paints every background, from the sea of mist to the valley with its waterfall, shrine, torii, village and rice terraces. The squirrel is inked cels with a head rig and separately drawn poses, plus a small 3D "kite" rig for the gliding views that is inked flat. The title lettering and the 秋風 seal are built from hand-defined stroke paths. The score is pure synthesis: bamboo flute, strings, brass, choir, taiko and timpani.

The agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists its own weak spots:
- **Animation:** much of it goes key pose to key pose with few in-betweens. In the glides the 3D rig turns and slides rigidly, so the squirrel can read as a cut-out moved over a painting.
- **The character:** front and three-quarter views are solid, but back, top and extreme views are plainer and less on-model.
- **Backgrounds:** distant forests are many similar brush trees, the cliff has regular fluting and the cloud sea repeats its shapes. The valley is rich but not a master painter's plate.
- **Scale and layout:** the leaves often read smaller than the squirrel, and only shots 7 and 8 were laid out with the 3D pinhole camera the prompt asks for.
- **Sound:** the agent could not listen to it. Sync and loudness were checked by measurement only.

The code is in [`source/src/`](generations/sonnet-5.6-next/source/src/), with the exact commands in its [`README.md`](generations/sonnet-5.6-next/source/src/README.md). From `source/`, `python src/render.py all` rebuilds the film from scratch in about 17 minutes. The agent reports that a clean rebuild produced a byte-identical `film.mp4`. The repo has a 76 MB two-pass copy of the film, because the CRF 16 master (206 MB) is too large for GitHub. The 123 MB `film.html` is left out.
