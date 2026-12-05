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
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the flying squirrel gliding over the crimson valley with red dragonflies and a river of leaves"> | Claude Code (T3 Code) | xhigh | 3 h 59 min | [video](generations/sonnet-5.6-next-new-checkpoint/film_share.mp4) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_04.42s.png" width="260" alt="4.4 s, the sacred cedar over the sea of mist before dawn"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_11.29s.png" width="260" alt="11.3 s, the squirrel yawning in its hollow beside the hawk feather"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_22.00s.png" width="260" alt="22.0 s, the sunrise catching the ridges above the mist"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_28.21s.png" width="260" alt="28.2 s, the membrane snapping open against the sun"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_35.79s.png" width="260" alt="35.8 s, looking up through the spiral of leaves"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_42.21s.png" width="260" alt="42.2 s, banking above the sea of cloud"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_48.00s.png" width="260" alt="48.0 s, gliding over the valley"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_57.00s.png" width="260" alt="57.0 s, on the far branch with a leaf on its head"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_61.79s.png" width="260" alt="61.8 s, the brushed title card and the 秋風 seal"> |

All 10 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

The build time is wall-clock from the prompt to the agent's final reply. The agent worked alone with no helpers or follow-up messages. The session used 97,488,977 tokens (1,010,996 output). See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline and how the session was started.

What the agent wrote:
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 53 Python files (15,683 lines). They cover a command-line renderer, the brush, cel and lettering engines, one module per shot, and the score and sound effects. [`src/README.md`](generations/sonnet-5.6-next-new-checkpoint/src/README.md) gives the exact rebuild commands.

The only dependencies are numpy, SciPy, OpenCV, pycairo, numba and soundfile, plus ffmpeg for encoding. There are no image files, fonts or samples.

What the generation built:
- **Painting:** a gouache brush engine (bristled strokes, dabs, paper tooth and mottling) paints every background. That covers the sky, the ridges, the old cedar with its straw rope, the hollow and its treasures, the cliffs, the cloud sea, and the valley with its waterfall, river, stairway, shrine, torii, village and terraces.
- **The squirrel:** inked cels at 2× supersampling with pressure-varied lines, flat colour and hard shadows. A head rig turns and emotes, and the seated, curled, crouched, leaping and tumbling poses are drawn separately. A small 3D "kite" rig drives the gliding views and is inked flat.
- **Animation:** mostly on twos, with held key poses, smear drawings, impact frames and speed lines. Every leaf, dragonfly, mote and wisp of mist comes from its own seed.
- **Title:** washi paper, lettering written on from hand-defined stroke paths with dry-brush gaps and ink bloom, and a red 秋風 seal with its own stroke data.
- **Sound:** every instrument and effect is synthesized. The instruments are bamboo flute, strings, brass, choir, taiko, timpani, harp and bell. The effects include wind, the creek, the waterfall, claws on bark and the membrane snap. It is mastered to −15.7 LUFS and −0.9 dBTP, and the key hits are within about 40 ms of the picture.
- **Rebuild:** a clean rebuild from a fresh copy of `src/` took 16.5 minutes with 4 workers and produced a byte-identical `film.mp4`, `film.html` and soundtrack.

Where it falls short (the agent's own lists):
- **Animation:** much of it goes from key pose to key pose with few in-betweens. In the glides the 3D rig turns and slides rigidly, so the squirrel can read as a cut-out moved over a painting.
- **Character:** front and three-quarter views are solid. Back, top and extreme views are plainer and less on-model, and the spread membrane becomes a straight-edged square.
- **Backgrounds:** distant forests are many similar brush trees, the cliff has regular fluting, the cloud sea repeats its shapes and the burst out of the cloud looks like white chalk. The valley is rich but not a master painter's plate.
- **Prompt:** the film runs 62.5 s, not 60. The leaves often read smaller than the squirrel, and only shots 7 and 8 were laid out with the 3D pinhole camera the prompt asks for.
- **Sound:** the flute, strings and choir will not pass for recorded players. Nobody has listened to the soundtrack.

`film_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit. The master `film.mp4` (205.8 MB) and the 123.4 MB `film.html` are not here; `python src/render.py all` rebuilds them.
