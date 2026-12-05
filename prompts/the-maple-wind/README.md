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

None yet.
