# The Maple Wind: production notes

## Deliverables

| file | what it is |
| --- | --- |
| `film.mp4` | the master: 62.5 s, 1500 frames, 2048×1152 at 24 fps, H.264 High, yuv420p (BT.709, TV range), CRF 16, AAC-LC 48 kHz stereo 256 kb/s, faststart. 206 MB |
| `film.html` | black cinema frame with one play button, film embedded. It embeds a **CRF 21 copy** of the same frames and sound (123 MB page), not the master: embedding the master would have made a 275 MB+ page |
| `src/` | all the code (about 15,700 lines of Python in 53 files) and `README.md` with the rebuild commands |
| `stills/` | `contact_sheet.jpg` (five frames from each shot plus five of the title) and ten full-size stills |

`work/` holds caches (about 6.5 GB of plates and frames) and my scratch test
scripts. It can be deleted; `render.py all` makes what it needs again.

## What was built

- **Painting:** a gouache brush engine (bristled strokes, dabs, paper tooth,
  mottling) used for every background: sky, ridges, trees, the old cedar and its
  straw rope, the hollow and its treasures, cliffs, cloud sea, the valley with
  waterfall, river, stairway, shrine, torii, village and terraces.
- **The squirrel:** inked cels at 2× supersampling with pressure-varied line, flat
  colour and hard shadows. A head rig turns and emotes; seated, curled, crouched,
  leaping and tumbling poses are drawn separately; a small 3D "kite" rig drives
  the gliding views, then is inked as flat 2D.
- **Animation:** mostly on twos, with held key poses, smear drawings, impact
  frames and speed lines. Leaves, dragonflies, motes, mist and spray are each
  generated from their own seed.
- **Title:** washi paper, lettering built from hand-defined stroke paths that
  write on with dry-brush gaps and ink bloom, and a red 秋風 seal with its own
  stroke data.
- **Finish:** halation, highlight shoulder, soft two-pixel grain on twos, vignette.
- **Sound:** every instrument and effect synthesised (bamboo flute, strings,
  brass, choir, taiko, timpani, cymbal, harp, bell; wind, creek, waterfall,
  claws, voices, membrane snap and so on). Original five-note-scale motif.
- No image files, image models, fonts or samples are used anywhere.

## How long each stage took

Wall-clock, 4 December 2026, one machine shared with other work. Approximate.

| stage | time |
| --- | --- |
| brief, setup, drawing engine, head rig and poses, shots 1–4 | 08:27–09:11 (44 min) |
| shot 8, the valley | 09:11–09:37 (26 min) |
| shot 5, the fall | 09:37–10:00 (23 min) |
| shot 6, into the wind | 10:00–10:12 (12 min) |
| shot 7, above the mist | 10:12–10:26 (14 min) |
| title lettering and seal | 10:26–10:30 (4 min) |
| shot 9, the far branch | 10:30–10:43 (13 min) |
| score, sound effects, mix | 10:43–11:00 (17 min) |
| first full render and review round (repairs below) | 11:00–11:44 (44 min) |
| final render, softer grain, encode, page checks | 11:44–12:05 |
| clean rebuild from scratch, last checks | 12:05–12:24 |

Machine time for one clean build, at most 4 workers, measured: 16.5 minutes in
all (installing 27 s, plates 155 s, frames 639 s, then sound, two encodes and
stills).

## Repairs made after looking at frames

- Tilt-down in shot 3: a hard seam mid-move, and forest that looked cut out above
  the mist.
- Fall: cliff trees whose trunks ended in mid-air; the brink seen from below was
  a flat line with a row of toy-like trees and a cedar with a square-cut base.
- Burst out of the cloud: the animal was drawn nose-down while rising.
- Top-down glide: a head turned so far that the face looked warped.
- Back and top views: the near ear sat in the middle of the head like a ring.
- Peek from the hollow: the breath puff covered an eye.
- The feather-catch click sounded two frames after the picture.
- The first encode was 343 MB; softer grain, held on twos, brought it to 206 MB.

## What was checked

- Contact tiles of every shot, three rounds of random frames from every shot, and
  1:1 crops. Frame-by-frame strips of the leap, membrane snap, landing and catch.
- A scan of all 1500 frames for one-frame flashes (none found); the large
  frame-to-frame jumps I opened were intended cuts.
- **Clean rebuild:** a fresh copy of `src/`, a new virtual environment and
  `render.py all`, as the README says, produced `film.mp4`, `film.html` and the
  soundtrack byte-identical to the delivered ones. (The float stem files under
  `work/audio/` carry a timestamp in their header; their samples match.)
- `film.mp4`: ffprobe specs, moov before mdat, full decode with no errors,
  −15.7 LUFS integrated, loudness range 19.5 LU, peak −0.9 dBTP.
- `film.html`: no external references; opened in headless Edge, playable after
  about 1.3 s, one click starts picture and sound, no script errors.
- **Sync was checked by measurement only.** I could not watch or listen to the
  film. Picture events were located from frame differences and rendered frames,
  sound events from the onsets in the stems. Snap, scramble, landing, leaf, seal,
  climax and the feather catch agree to within about 40 ms. The whoosh into the
  burst leads the cut by 70 ms on purpose.
  **Nobody has yet watched it with sound.** Please do.

## Where it still falls short

The brief asks for something indistinguishable from a theatrical anime film. It
is not there. Individual frames, above all the close-ups, the wide valley and the
title, come much closer than the motion does.

- **Animation is the weakest part.** Much of it is key pose to key pose with few
  true in-betweens. In the glide shots the 3D rig turns and slides smoothly and
  rigidly, so the squirrel can read as a cut-out moved over a painting. Fur,
  membrane and tail overlap only simply.
- **The character varies by angle.** Front and three-quarter views are solid.
  Back, top and extreme views are plainer and less on-model: the membrane becomes
  a straight-edged square, and heads seen from behind are close to a circle with
  ears.
- **Backgrounds show their method up close.** Distant forests are many similar
  brush trees that turn to stipple; the cliff has a regular vertical fluting; the
  cloud sea repeats its lump shapes; the burst of cloud looks like white chalk;
  water is simple. Shot 8 is rich, but it is not a master painter's plate.
- **Effects:** the leaf river in shot 6 spirals more neatly than a hand would
  draw it.
- **Scale:** the brief says the squirrel is barely bigger than a maple leaf; in
  many shots the leaves read smaller than that.
- **Layout:** the brief asked for every shot to be laid out with a metric 3D
  pinhole camera. Only shot 8 (valley terrain) and shot 7 (cloud sea) were. The
  others are composed directly in 2D.
- **Length:** 62.5 s, not 60, to leave time to read the title and line.
- **Sound:** synthesised instruments, especially flute, strings and choir, will
  not pass for recorded players. Levels were set by meters, not by ear.
- **File size:** the CRF 16 master averages 26 Mb/s, heavy for the web.
