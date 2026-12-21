# The Zipper: notes

## What this is
`the-zipper.html` is one self-contained page (three.js 0.187.0 from jsDelivr is the only outside file). It holds six worlds, seven working zippers, the child, the camera and the soundtrack, all made in code. `the-zipper.mp4` is rendered from that same page.

The film is one camera move of 40 s without a cut. Every world is real geometry placed inside the one before it by a similarity transform (position, rotation, scale), so what is seen through an opening is the next world itself, with true parallax. The seventh world is the first one again: the frozen lake is the inside of the child's jacket.

## How it is made
- **Renderer:** WebGL2 with its own physically based materials, image based light from skies computed in code, cascaded sun shadows, sky visibility, ambient occlusion, ray-marched air and water, AgX tone mapping, fine grain. Distances use a reversed floating point depth buffer.
- **Film quality by accumulation:** every frame is the average of many sub-frames. Each one has its own moment inside a 180 degree shutter (motion blur), its own point on the lens (depth of field), its own point on the sun and on the opening (soft shadows) and its own pixel offset (antialiasing). The result is computed at 1.5 times the size and scaled down.
- **Cloth:** mass-spring cloth on the GPU, solved once when the page loads and stored, so that every moment can be shown in any order. In explore mode it is solved live.
- **Zippers:** teeth are rigid bodies on the solved tape. See `law/zippers.md` for sizes, pitch, speeds, cloth settings and the check that no teeth touch.
- **Same time, same picture:** nothing depends on the clock or on frames shown before.

## The law and its sources
`law/zippers.md`, `law/worlds.md` and one file per world (`ocean.md`, `desert.md`, `city.md`, `jungle.md`, `ice.md`) list the real places, species and measured values with links.

## Controls of the live page
| | |
|---|---|
| Click the play icon | start, with sound |
| Space | pause and go on (leaves explore mode) |
| T | from the beginning |
| M | sound off and on |
| E | explore: hold the zipper |
| Explore: drag the pull | open and close it; let go and it stays |
| Explore: scroll | fly through the opening, and back |
| Explore: right-drag | look around |

The jacket can be opened too (from 35.2 s on): the frozen lake's sky is still inside. The mitten follows the pull.

## Commands
```
node tools/build.mjs                                                          # src -> the-zipper.html
sh tools/render.sh final2 --w 1080 --ss 1.5 --subs 32 --crf 14 --preset slow   # all segments, resumable
node tools/wav.mjs .work/soundtrack.wav --html the-zipper.html               # the page's renderAudio()
node tools/film.mjs --tag final2 --join the-zipper.mp4 --audio .work/soundtrack.wav
python tools/hook.py the-zipper.mp4 hook                                     # colour, brightness, phone stills
python tools/audio.py the-zipper.mp4 audio_report
python tools/stills.py the-zipper.mp4                                        # stills, contact sheet, loop check
node tools/teeth.mjs --times 160                                             # no tooth touches another
node tools/compare.mjs                                                       # the page against the film, every time rendered twice
node tools/cold.mjs                                                          # time until ready, first and second visit
node tools/live.mjs --fps --first                                            # frame rate, second by second
python tools/queue_wait.py                                                   # time spent waiting for the GPU
```
Every command that opens a browser or encodes runs through the machine's queue: `sh tools/q.sh <log> <command>`.

## Measurements
### The film
| | |
|---|---|
| Picture | 1080 x 1350, 60 fps, 2400 frames, 40.000 s, H.264 High, yuv420p, BT.709, CRF 14 (42.95 Mb/s) |
| Sound | AAC-LC, 48 kHz, stereo, 320 kb/s set (344 kb/s measured), 40.000 s |
| File | 216,546,773 bytes, header first (faststart), decodes without an error |
| Sub-frames | 32 per frame, up to twice as many in fast moments, at 1.5 times the size |

### Colour and brightness (`hook/colour.json`, every sixth frame of the MP4)
| | Fewest hue ranges | Lowest mean brightness | Asked for |
|---|---|---|---|
| First 5 s | 4 | .640 | 4 and .30 |
| Whole film | 3 | .354 | 3 and .25 |

No sample fails. The largest step in brightness between two frames is .022 (34.18 s, coming out of the jacket). No frame differs from the one before it by more than 1.19 times what its neighbours do, so there is no jump at any crossing.

### Sound (`audio_report/`)
-14.2 LUFS integrated, -1.3 dBTP, loudness range 5.1 LU, no clipped sample, no DC. Short-term loudness changes by at most 4.35 LU in a second. In mono it loses .9 dB. The longest steady tone above 2 kHz lasts .49 s. The sample step across the loop is .02, against up to .73 inside the music near it.

### Loop
Last frame against frame 0: mean difference 4.59 of 255. Two neighbouring frames there differ by 4.05 and 4.28, so the step over the end is one normal frame of movement. `stills/16_last_frame_beside_frame0.png` shows both.

### Same time, same picture
`node tools/compare.mjs` opens the delivered page from disk and renders eleven times forwards and backwards: every pair is identical, byte for byte. Against the MP4 the mean difference is 2.1 to 5.4 of 255, which is compression; one frame off would be 17 to 21 where it was tested.
In small test pictures with 2 sub-frames, 33 s still showed up to 21 of 273,000 values changed by 1 or 2 of 255 after some other frames. At full quality it does not show.

### Teeth
All seven zippers, 160 film times each, 397,740 pairs: none overlap. Smallest gap .013 of a tooth pitch, in the jacket.

### Live page
Measured on 21 December at 04:15 in Edge on an **NVIDIA GeForce RTX 3090** (driver 610.88) at 1080 x 1350.
| | |
|---|---|
| Frame rate, second by second | lowest 56.4, median 57.3 fps |
| Picture size | 75 to 80 % per side for the first 6.4 s of the first loop, full size after that |
| Ready, very first visit (no shader cached) | 19.6 s |
| Ready, second visit | 17.3 s |
| Ready, shaders cached by earlier runs (measured earlier that night) | 9.9 to 11.4 s |
| Page errors | 0; all controls tested by `tools/controls.mjs` |

**What else was running:** nothing in the GPU queue before the test, so neither of the two other films. The graphics card was 0 % busy with 897 MB in use by the desktop and other programs.
The first visit is only just under the 20 s that were asked for. On a slower card or beside another heavy job it takes longer (21.7 s was measured while other builds were loading).

## Critique and improvement passes
Every pass: a complete render of the film, one frame from every second looked at in full size and at phone size, the three weakest shots, the three biggest signs of computer graphics, then changes in the scene itself (never in the grading) and a new render. The two helpers also judged everything they had not built: `.work/critique/reef_1.md`, `reef_2.md`, `falls_1.md`.

### Pass 1, on the first complete render (19 December, 20:15)
- **Weakest shots:** the child's face and the closing jacket (35 to 36.8 s), the dog team from behind (29.4 to 31.6 s), the dive into the jungle (22.5 to 24 s).
- **Signs of CG:** painted falls, a jacket like an inflated toy, noise for mountains.
- **Also found:** a flash of one frame at 28.17 s, a black band at 5.7 s, the jacket's zip gone in one frame at 36.85 s, the slit in the sky changing colour at 38.55 s.
- **Changed:** the four faults at the crossings; the falls rebuilt from water parcels that really fall; nylon with sharp small creases and puckers at the seams; new camera beside the dogs; the sky zipper gets a perspective of its own, so that it no longer looks like a pole; the soundtrack gets an arc, air above 5 kHz and irregular bursts.

### Pass 2 (21:08)
- **Weakest shots:** the jungle seen from above, the neon city from above, the pouring sea at 3 to 4.7 s.
- **Signs of CG:** blocks of 2 x 2 pixels in every bump map, trousers like felt tubes, a flat green opening in the street.
- **Changed:** sub-frames shifted by whole pixels so that the blocks cancel; denim with warp streaks, wear and stitching; forest and river below the gorge; new cars, roofs and neon; the ocean's corals in warm colours beside the path.

### Pass 3 (22:44)
- **Weakest shots:** the canopy through the split street (22.3 to 23.3 s), the city from above (17.5 to 19 s), the blurred mountains (30 to 33 s).
- **Signs of CG:** comb edges in fast pans, macaws that all hold one pose, sand ripples like contour lines.
- **Changed:** the camera now also moves inside each sub-frame, so that fast pans are smooth; the jacket was burnt out (93 % of its pixels had red at the limit at 34.4 s) and now shows cloth, seams and folds; the face lies in the shade of the hood; snow drifts out of the open jacket; sky cloth with pinched creases that start at the tape; glass towers as one warped mirror instead of random panes; five postures for the pigeons; new mountains with rock faces, couloirs, a glacier and spruce forest; macaws with five ways of flying and three that pass close to the lens.

### Pass 4, on the fourth complete preview (20 December, 00:27 to 20:35)
- **Weakest shots:** the child's jacket from the front (34.3 to 37 s, still like wax), the lake under a night sky with snow as grey as at noon (28.3 to 33 s), the dogs and the falls from close by.
- **Signs of CG:** jade and stone teeth that looked like one plastic part, a rainbow like an opaque ribbon in front of everything, neon windows as flat fields of colour.
- **Changed:** nylon with a satin highlight on every small crease, ripstop threads and a rounder hood, the exposure stopped down while the cloth fills the picture; moon, blue shade and aurora light on the mountains; the rainbow is now made by the drops along each ray and is hidden behind tape and slider; dogs with a waist and paws that meet the teeth; falls that break into strands; every jade tooth in its own tone; hewn stone teeth and an S-shaped crest; rooms behind the neon windows, thin rusty pillars; octopus with spots, wrinkles and wet skin; the lens is sampled in another order than time, and fast moments get up to twice the sub-frames.
- **Found by the way:** the invisible loading ring of the page swallowed clicks in the middle of the picture.
- The two helpers handed in their last work during this pass (`HANDOFF_reef.md`, `HANDOFF_falls.md`). Everything after it was done by the lead alone.

### Pass 5, on the first render at full quality (21 December, 00:20 to 01:05, by the lead alone)
- **Weakest shots:** the back of the train (19.5 to 22.5 s), the child's face in the blink (36.5 s), the slider of the lake (32 to 32.8 s).
- **Signs of CG:** the end of the train was one flat pastel green, because clean flat steel mirrors one spot of the street; the eyeball came through the closed eyelid, the nose was a red spot and the mouth hardly there; blurred snow crystals and frost on the red enamel looked like noise.
- **Also found:** the colour test failed for one sample, 32.3 s, with 2 hue ranges instead of 3.
- **Changed:** the ends of the train have red enamel, a black mask round the windows, dirty steel with marks of running rain, and deep red lamps; a closing lid now presses the eye back, the nose is paler, nostrils, lips and the line of the smile are drawn; the enamel of the ice slider stays free of frost, its inlay is finer, and the ice gives back a little more of the aurora, which also cured the colour test. 16 to 23 s and 25 to 38 s were rendered again.

### Pass 6, on the finished film (21 December, 01:05 to 02:15, by the lead alone)
Not a new look at the scenes but a check of everything the film promises, on the encoded file and on the page.
- **Found:** two steam signs in the street could be read as digits; in the sky, some closed teeth a kilometre below the picture overlapped by .05 pitch for 0.03 s near 38.6 s; the same time gave a slightly different picture depending on the frame shown before it (fur of the mitten, pull of the desert slider, first picture after loading); the AAC encoder pushed the peak to -0.2 dBTP; one bell rang long enough to count as a steady tone.
- **Changed:** noodle bowls now have chopsticks, the cup a tea leaf; the sky's cloth starts from its settled state; every value is computed before it is used; the encoder runs without noise substitution and the peak is back at -1.3 dBTP; high bells fade sooner; the live page has a new table of picture sizes and holds more frames.
- The whole film was then rendered again from that one page with 32 sub-frames instead of 24.

## Build time
| | |
|---|---|
| Start | 19 December 2026, 15:10 |
| End | 21 December 2026, 04:26 |
| From start to end | 37 h 15 min |
| Pause, nothing ran (the account's weekly usage limit was reached) | 19 h 13 min, 20 December 00:47 to 20:00 |
| **Working time** | **18 h 2 min** |
| Waiting in the GPU queue, lead | 7 h 18 min in 226 turns |
| Waiting in the GPU queue, all three agents added up | 18 h 21 min in 496 turns |

The agents waited side by side and while they were writing code, so the last two rows are not part of the clock time. Part of the lead's waiting was behind its own renders. The last full render took 1 h 56 min.

## What still falls short
- The child's face is simplified and a little doll-like when it is close (35.5 to 37 s).
- The sea behind the opening in the sky looks slightly like cloud where it is thickest.
- The rainbow is never a full arc in one frame.
- The sky's slider falls nearly four times as fast as sound for a moment. That is directed, not physics.
- The close-up of the jacket's teeth in `law/` is from the first complete version; the other six are from the last one.
