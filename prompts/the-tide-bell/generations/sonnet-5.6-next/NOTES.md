# The Tide Bell — notes

*60 s · 2048×1152 · 24 fps · painted, animated and scored entirely in code (Python: numpy, scipy, opencv, pycairo, soundfile; ffmpeg only for encoding).*

## What was built

**One drawing machine, nine shots.** There are no image files, samples or fonts anywhere: every stone, tile, barnacle, kelp strand, fish, bubble, droplet, letter and note comes from code in `src/`, every random number is seeded, and a render is repeatable.

* **Painting engine (`core.py`).** A bristle-brush: each stroke is 3–28 fine lines with colour jitter, ragged ends, wander and dry-brush gaps, laid over a smooth underpaint so the result has visible gouache brushwork. Backgrounds are built from hundreds to thousands of those strokes, then given paper tooth, pigment granulation and colour mottling. Perspective comes from a metric pinhole camera (`Cam`): the sea rows, the belfry, the drowned rooftops, the stair shaft, the aerial town and the flagstones are all projected from 3-D layouts and then painted as 2-D marks.
* **The otter (`otter.py`).** A pose rig (angles and lengths, so it stays on-model) is turned into smooth-blended body shapes, cut by a pseudo-normal into hard-edged cel colours (base, shadow, deeper core shadow, cool rim light), and inked with pressure-varied lines through pycairo at 2× supersampling. The head is built on a sphere, so ears, big moonlit eyes (two highlights, lower iris crescent, blink with a held closed frame), nose, whisker pad, whiskers and the pale face stay consistent from any angle. Drawings change on twos; camera moves on ones; blinks, ear flicks, drag in tails/ears/fur are layered on the key poses.
* **Water, bells, fish, light.** Waves are hand-brushed crest dashes cycled on threes; the moon glade, ripples, spray (each droplet individually seeded, with smear) and bubbles (each one drawn with a broken outline and glint) are cairo marks, never particle sprites. The bell is a surface of revolution shaded into smooth cel bands with brushed verdigris. The fish school is 5,400 individually proportioned, tinted and phased fish flowing along a 3-D spiral ribbon. The rope is a verlet chain that really falls, whips, takes the otter's weight and swings.
* **Lettering (`brushtext.py`).** The title, the line below it and the hanko 潮音 are stroke skeletons written in code (no font). Each stroke is rendered with pressure, thick-thin contrast, dry-brush "flying white" and an ink bleed, and revealed in sequence along its own arc length, with faint flying-white hairlines joining the letters (a chain of strokes, not literally one stroke).
* **Finish (`core.finish`).** Halation, a highlight shoulder, luminance-weighted grain and a gentle vignette. Nothing else.
* **Score and sound (`audio.py`).** Everything is additive/subtractive synthesis plus convolution reverb: inharmonic bell partials with beating, a harp (pluck + decaying harmonics), strings/brass/choir-ish pads, timpani and rolls, and filtered-noise effects (sea, buoy creak, shell tap/crack, spray, drips, rope creak, bubbles, fish rush, brush on paper, the seal). Key of D; the harp motif A–D–E–F♯…E–D ("one note, then another") is the only melody and returns at full scale over the drowned town (44 s). The film falls silent at 25.0 s, and drops to a low held drone for the beat of stillness at 31.25–32.0 s.

## How long each stage took

Wall-clock, this machine (Ryzen 7 9700X, shared with three other renders; render workers capped at 4).

| stage | time |
|---|---|
| Writing and iterating the code (core, otter, nine shots, audio, packaging), with test stills after every step | about 75 min (14:22, first complete render done 15:37) |
| QA passes, fixes and re-renders of affected ranges (ripples, shaft, shot 3 expression, title timing, shot 7 life) | about 35 min |
| **Clean from-scratch rebuild with `python src/rebuild.py` (the exact README commands)** | **843 s, about 14 min** |
| painted plates: night exterior 12.7 s, interior 3.4, bell chamber 1.6, drowned town 2.1, sunrise 5.5, aerial town 6.4, ledge 4.8, paper and lettering 2.0, on-demand plates 4.0 | 42 s total |
| score and sound design (all synthesis plus reverb) | 28 s |
| 1,440 frames, 4 workers (about 1.5-2.5 s per frame; the aerial shot about 5-7 s) | 661 s |
| H.264 encode (CRF 16, preset slow) plus AAC mux | 78 s |
| single-file HTML (re-encodes a 57.6 MB web copy and base64-embeds it) plus contact sheet | 35 s |

## What was checked

* **Specs of `film.mp4`** (ffprobe): H.264 High, yuv420p, 2048x1152, 24/1 fps, 1,440 frames, exactly 60.000 s; AAC-LC 48 kHz stereo, 192 kb/s; `+faststart`; 429 MB (about 57 Mb/s; the restrained 35 mm grain is expensive at CRF 16).
* **Frame-by-frame, 28-34 s.** I looked at frames 672-816 (every 3rd-6th frame) in sequence strips: underwater bells, the shattering reflection, the clinging otter, the wide bulge, the frozen close-up (frames 750-767), then the cut at frame 768 to the first bell with its ring and flash. The held frames differ from each other only by film grain and the 2.5% creep (measured mean difference about 4.4/255, the same as any other grain-only frame), and the cut into the hold (frame 750) and out of it (frame 768) are single-frame cuts.
* **Otter on-model.** I built the model sheet (`stills/otter_model_sheet.png`), then rendered and looked at test frames of every otter shot, then at seeded random frames from every shot with 1:1 (640x480) crops (`src/t_qa.py`, seeds 77 and earlier ones; the contact sheet is `contact_sheet.jpg`, 6 frames x 9 shots). That caught and fixed: a cowlick that read as a horn, overlapping cream shapes cancelling each other, a smiling open mouth in the frozen "afraid" frame, arms that had to reach the rope, the otter floating above the rail in shot 7, the face being too low in the held close-up.
* **Determinism.** A second full rebuild of all 65 painted plates is byte-identical (md5) to the first, and frames 600, 755 and 1100 re-rendered in new processes are pixel-identical (max difference 0) to the render.
* **Sync.** The score is built on the picture's own cue times (shell taps, crack, rope drop, the strike at 23.58 s, the answering bells at 26.45 and 26.90 s, the hold at 31.25 s, the first drowned bell at 32.000 s, the burst, the last ring at 56.10 s, the seal press at 57.75 s). Onset detection (`src/t_sync.py`) puts the hard transients (taps, crack) within 3 ms of the picture. Soft bell and pad attacks are placed on the same cue times but a spectral-flux detector peaks up to about 170 ms late on them, which is the detector, not the placement; the hit at 32.000 s was checked directly instead (4 ms rms envelope: -34.7 dBFS in 31.99-32.00 s, -19.2 dBFS in 32.00-32.02 s). Cross-correlating the audio decoded from the final `film.mp4` against `score.wav` gives 0.00 ms offset in three windows, and video and audio are both exactly 60.000 s with start time 0.
* **Silence and held breath.** 25.0-26.0 s ("Silence.") is -62 dBFS rms in the mp4, the swell before the hold runs about -23 dBFS, the held breath -38 to -33 dBFS, the hit -11 dBFS.
* **Loudness.** -14.3 LUFS integrated, true peak -0.5 dBFS, loudness range 18.4 LU (the quiet opening, the held breath and the orchestral swell are far apart on purpose). I inspected a spectrogram of the whole score.
* **`film.html`.** 77.3 MB. Loaded in headless Edge: the page is black with a single circular play button and nothing else; the self-test decodes the embedded video as 2048x1152, 60.01 s. It embeds a lighter web copy of the film (same picture size, CRF 26, AAC 128 kb/s) because a 429 MB base64 page is not practical. Nothing autoplays; click the button or press Space.

## Where it still falls short (honestly)

I could not **listen** to the film (no audio output here), so the sync checks above are numeric and the musical result is unjudged by ear. In particular I could not hear whether the 0.75 s held breath reads as tension or as a gap; I made the numbers (-38 to -33 dBFS drone, swelling, then a -11 dBFS hit) and the picture (frozen, charged close-up) do what the brief describes, but that is a judgement for ears. The score is pure synthesis (additive bells and harp, sawtooth string/brass/choir pads, convolution reverb); it will sound synthetic next to a real orchestra, and I would not claim it moves anyone yet. The click-to-play path with sound in a real browser was tested only as far as headless decoding.

On the picture, honestly: it is a coherent, consistently drawn short with a readable story, but **it does not fully pass as a still from a finished theatrical anime film.** Where it falls short:

* **Hand-animation quality.** Poses are interpolated between key drawings (on twos, with held blinks and flicking ears) rather than redrawn by an animator, so there is little true overlapping action, few smears (the shake, the splash and the roll rely on them) and the otter's body is soft and blobby in places. The sunrise otter is small and still a squat standing pose (short legs, short arms) with sway and a paw-lift; the seated pose in the last shot is the best-drawn one. The otter reads as a sea otter, but it is a clean modern mascot design rather than a classic hand-inked animal, and from the back and in fast moves (the roll and the shake in shot 2, covered by spray) it is still the rig's weakest drawing.
* **Backgrounds.** The sky, moon, sea and belfry have convincing brushwork, but the interior stone (a tiling of rectangular blocks) is repetitive, the stairwell-from-above shot is graphic (flat blue stair slabs and scribbly light streaks instead of painted shafts), and the faint rooftops under the first shot's sea are barely there.
* **The climax is the weakest big shot.** The aerial drowned town is a grid of flat-shaded box houses with tile-row strokes, a toy-town look rather than a richly painted vista; the 5,400 fish are individually proportioned, tinted and phased (no two alike) but they form one flat ring-and-ribbon rather than a vast, deep, spiralling swarm, and the bell-light rings are thin. Every drowned bell in shots 5-6 shares one bell profile (different sizes, tilts, tints and timing, but the same silhouette), which breaks the "no repeated props" rule.
* **Lettering.** The title is a single-weight stroke skeleton I drew (no fonts): strokes are joined by faint flying-white hairlines rather than being one truly continuous brush stroke, and the seal 潮音 is drawn in simplified uniform strokes, not seal script. It reads correctly and arrives with the bell's ring, but it is not calligraphy.
* **Small things.** Subtle rectangular patches show in the interior pool at the stair silhouette; the finish is restrained (no gate weave, no cel dust); film.mp4 is large because of the grain.

The held beat is a hard freeze plus a 2.5% camera creep; if it still feels too long or too short it is the single constant `T_HOLD` (and the matching audio times) in `s5.py` / `audio.py`.

`work/` (cached plates, PNG frames and test images, about 8 GB) is not included here; `python src/rebuild.py` regenerates it.

