# Reality Has a Bug: notes

68 s, one shot, 1920x1080, 60 fps, stereo. Everything in the picture and the sound is computed by the code in `src/` and `tools/`. No image, video, audio, font or model file is read, and the page makes no network request.

## Files
| file | what it is |
|---|---|
| `reality_bug.mp4` | the film: H.264 crf 16, yuv420p, AAC 320k, faststart |
| `reality_bug_x.mp4` | the same film, two-pass, under 90 MB |
| `index.html` | the whole film in one page. Opened normally it is the live bay; with `?capture=1` it is the renderer (`window.DURATION`, `window.renderAt(t)`) |
| `src/` | the program, the story, the world, the engine (WGSL) and the live mode |
| `tools/` | build, capture, render, score and every check below |
| `soundtrack.wav` | the score and sound design, 48 kHz |

## How it works
**The program is real.** `src/01_program.js` holds an edit log: every keystroke with its time. After each edit the text is executed line by line as JavaScript inside `with (env)`, where `env` is a Proxy that answers any word the universe doesn't know with `{unknown: word}`. A line runs only once it has its newline, which is why Enter is what makes things happen. The picture code never reads the edit log for state: it calls `track('sky')`, `track('boats')` and so on, which return what the execution produced, and since when.

**Undo is real.** The picture is a function of *history time*. At 25 s that clock runs backwards to 9.62 s, jams, and snaps back.

**The film's own settings are real.** `camera.roll`, `fps` and `resolution` come out of the same execution. `fps = 6` holds frames, `resolution = 108` resamples the output, `camera.roll = 90` turns the camera.

**The canyon is the film's own source.** The page reads its own script text (`document.currentScript`) and hangs it in the canyon. Changing a comment in `src/` changes the film, so the live mode sits in a second script and leaves that text alone.

**The renderer** is hand-written WebGPU, no libraries: reverse-Z, deferred surfaces, three shadow cascades, a mirrored pass for the water, a ray-marched distance field for the glue with light passing through it, volumetric clouds, up to 30,000 particles per fountain. While the rip is open the bay and the canyon are two worlds, both drawn, joined through a torn hole with thickness and threads, and each lights the other.

**Motion blur and anti-aliasing** are the average of 32 complete renders per frame, spread over the shutter. When the camera moves fast the count rises by itself, up to 128 (35 or so on average).

**The score** is `tools/score.py` (numpy/scipy). It reads its times from the same edit log, so a key and its sound can't drift apart. The bugs are done to the music itself: glue bends pitch and tempo, undo plays the score backwards, `fps = 6` chops it at 6 Hz, `resolution = 108` crushes it, and each system lost in the dive takes its instruments with it.

## Rebuild it
```
node tools/build.mjs                                                        # index.html
node tools/timing.mjs && python tools/score.py                              # soundtrack.wav
node tools/render.mjs --dir out/seg --n 32 --crf 8 --out out/film.mp4       # about 25 min, resumes if stopped
python tools/deliver.py && python tools/final_check.py                      # the two MP4s and their checks
```
Needs node, Edge, ffmpeg and Python with numpy and scipy. `out/` is temporary; `tools/determinism.py` needs the one the render leaves behind.

## Checks on the delivered files
| check | result |
|---|---|
| Full decode, both files | no errors, 4,080 frames, 68.000 s of video and 68.000 s of audio |
| Size | `reality_bug.mp4` 266.8 MB, `reality_bug_x.mp4` 84.5 MB |
| Loudness, both files | -14.1 LUFS integrated, 7.3 LU range, true peak -1.2 dBTP |
| Silence before the blue, 54.17-55.50 s | `soundtrack.wav`: every sample is 0. In the MP4s the encoder leaves a residue of 4e-8 of full scale (-148 dB), which is 0 at 16 or 24 bits |
| First sound after it | 55.50 s in the WAV, within 3 ms in the MP4s |
| Flashes | worst second 2.5 flashes (36.5 s); none above 3 (`tools/flash.py`) |
| Brightness pops | largest one-frame change of mean brightness 0.046, at 46.4 s as the camera is thrown upwards. One single-frame blip, at 39.08 s, is the jolt of the key that fixes `camera.roll` |
| Determinism | 10 frames rendered alone in a fresh browser, in the middle of a run, and from the delivered `index.html`: all pixels identical (`tools/determinism.py`) |
| Code law | on all 4,080 frames the text was read back from the letters sent to the graphics card, executed again, and compared with what was drawn: 28,168 lines, no mismatch (`tools/law.js`) |
| Does the law check really fail? | 5 of 5 deliberate lies were caught: another word on screen than in the program, a blue sky under `glue`, one goat too many, a missing letter, full resolution under `resolution = 108` |
| Is the picture really driven by the text? | with the film's edits changed, `b` typed at 8.4 s gives a blue sky and no glue, `boats = 17` gives 17 boats, `fps = 3` gives 3 fps |
| `camera.roll` | text 90, camera 90.2 (still settling); text 9, camera 9.0; text 0, camera 0.0 |
| Keys against picture | 93 key sounds, median error 0.02 ms, worst 8 ms. 90 stand out as their own attack in the mix; the ones at 6.58, 40.7 and 42.2 s are masked by other sounds |
| Low end and harshness | the 2-5 kHz band is strongest in the void (52.5-54 s, very quiet) and under the fountains (8.8 dB below the level of that section); the band below 60 Hz leads only in the B-key slam |
| Graphics memory | my browser used about 0.6 GB |
| Network | the film's code contains no address, request or file reference. The only file the page ever opens is `soundtrack.wav` beside it, when a visitor presses *play the film* |
| Live mode, RTX 5090 | about 55 frames per second at 1080p: 4 sub-frames on a blue sky, 1 under glue, no GPU errors |

## What each critique pass changed
**Pass 1** (stills). Splashes looked like cotton; bridge and city appeared without being built; undo didn't read on mute; the fountains couldn't be seen; the dive and the void were confusing. All five rebuilt: ballistic spray, parts that fly in and lock, letters un-typing with the rip zipping shut, fountains in frame, lines of code smashed one by one by the falling key.

**Pass 2** (stills and strips). A flat shot of sun and cloud at 14-16 s; `camera.roll` cropped by the frame and black letter backs at 37.5 s; a white foam slab as the keyboard sank; stray `goats = 1` clutter at 57-61 s; small closing text. All rebuilt. Also fixed: fog from the fountains covering the dive, broken pixels at the horizon.

**Pass 3** (with sound and motion). The cursor hid the `//` at 29-32 s; the canyon whip strobed; a glue strand wiped the lens at 44 s; the cursor pointed away from `bridge` as it fell; cramped closing lines. In the sound: goats inaudible, small keys masked by music, too much below 60 Hz. All fixed.

**Pass 4** (on a full-quality render, after the checks above had been run once). The automatic checks and full-size frames turned up five more, so the film was rendered again:
1. The canyon walls dimmed in a single frame as the camera crossed the rip (mean brightness fell by 0.14 at 37.2 s). They now ease down over two thirds of a second.
2. At 36.6 s a highlight crossed the frame so fast that the 32 sub-frames showed as a comb of stripes. Hence the sub-frame count that follows camera speed.
3. In the dive the cursor covered `shadows` and then `gravity`. It now stays on the other side of the key.
4. `fountains = 9` was the weakest joke: peaks behind clouds, the `9` behind glue, small fountains. Restaged: the line hangs in clear sky over nine visible peaks, the peaks drop, and the fountains stand where they were, with a goat in the foreground.
5. The camera left that joke too early; it holds longer now.

## Decisions made without asking
- `b` to `g` is the same slip for `glue` and `goats`: G sits right above B.
- The panic fix for `camera.roll = 90` deletes the wrong digit, so the film stays 9 degrees crooked until everything is restored.
- No sky is a grey checkerboard, and it is the first thing in the film, so it needs no explaining at 29 s.
- `sky = lue` is an unknown word, so the sky goes out completely.
- The last goat is there because the program says so: `boats = 11`, `goats = 1`.
- The brief asks for the live mode only after the film is finished. It was drafted while the film was rendering, from a frozen copy of the page. The film's script in the final `index.html` is byte-for-byte the one that was rendered, and frames from both match exactly.

## Live mode
Open `index.html` in a current Chrome or Edge on a computer with a graphics card. Type in the program, or use the buttons. Enter runs what you typed, and so does a short pause. Words reality doesn't know, and lines that aren't valid, crack the sky. *Play the film* runs it in real time, with sound if `soundtrack.wav` is beside the page; Esc comes back. Counts are capped at what the engine can draw: 24 boats, 24 goats, 16 mountains, 16 fountains, 400 city blocks. The picture gets smoother when the graphics card has time to spare.

## Build time
About 3 hours on the clock (13:36 to 16:35 on 16 December 2026), with another render sharing the graphics card for part of it. The final render of 4,080 frames took 24 minutes (0.2-0.5 s per frame); a first full-quality render, replaced after pass 4, took another 24. The score takes 55 s.

## Weak spots
- **36.6-38 s, the flight into the canyon.** It is dense, and the lines there can't be read while the camera whips round. The film waits for the next line, but the turn itself is a blur of letters.
- **48-52 s, the dive.** Each lost line (`textures`, `colors`, `shadows`, `gravity`, `solid`) is on screen for well under a second and shares the frame with debris. The change in the world reads; the words take a second viewing.
- **1.3-1.9 s.** `mountains` is small while it's being typed, because the camera is still behind the wave.
- The wireframe stage (51.5-52.5 s) is a bit hairy where the city is thickest.
- The goats are stylised and simple up close.
- Sound was judged from measurements, not by ear.
