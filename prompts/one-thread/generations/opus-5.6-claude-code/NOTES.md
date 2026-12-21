# One Thread

A 30-second loop in which everything on screen is one unbroken silk thread. It has 4,194,304 points, one start and one end. The peacock, tiger, meadow, sea, balloons and city are all that same thread, laid differently.

## What is here

| File | What it is |
|---|---|
| `one-thread.html` | The film, live. One self-contained file with no libraries, downloads or network access. |
| `one-thread.html?render=1` | The same file, offering `window.renderAt(t)`, `window.walk(t)` and `window.info()` instead of playing. |
| `one-thread.mp4` | The film, rendered frame by frame from that file. The copy in this repo is a 100 MB re-encode; the numbers below are for the 205 MB master. |
| `stills/` | Six frames taken from the finished MP4's own source frames. |
| `src/`, `build.mjs` | The source. `build.mjs` packs it into the one HTML file. |
| `tools/` | The render script and the checks quoted below. |

**Live controls** are four icons with no text: play/pause, hand/orbit, sound, reset view. With the hand, press on any part of the picture and pull: the shape unravels from that point and winds itself back when you let go. Space, the arrow keys and M also work.

## How it is made

**One thread, one draw call.** Each of the five shapes (peacock; tiger and meadow; reef; balloon valley; city) is sewn on the CPU, in a worker, as a list of 4,194,304 points in thread order. Point 1,000,000 of the tiger is point 1,000,000 of the peacock. At any time `t` a shader works out where every point is, directly from `t`. The thread is then drawn as a single triangle strip from first point to last (`thread()` in `src/engine.js`). The only other thing drawn is the soft coloured backdrop. The moon, sun, sunbeams, windows and lanterns are thread too.

**The changes are movements, not blends.** Each point leaves the old shape, travels and is laid on the new one in thread order, so what you see is thread running from one to the other (`src/deform_fly.js`):

1. Peacock to tiger: the tail runs off in one great spiral, past the lens, and winds up the tiger nose first.
2. Tiger to sea: in mid-leap its windings go slack, slip off as hoops, fall, and open into rings on the water.
3. Sea to balloons: the sea is gathered into twisting columns that rise and flare into balloon panels.
4. Balloons to city: the thread is strung up like a harp, strummed four times, then let down as walls and streets.
5. City to peacock: the city turns out to be one feather, and the thread runs out of it to make all the others.

In every change one strand passes close to the lens. That strand is a real stretch of the same thread, and you can see its twist and stray fibres.

**Silk.** The strand's shader has a twisted-ply normal, two shifted highlights that run along the fibre, light coming through from behind, and stray fuzz at the edges. Stitch direction follows the form: satin stitch on feathers, loops for fur and coral, coils for eyes, open lace for foam, straight lines for walls and beams.

**Light.** Every sample casts real shadows from the sun, from a rim light and from one direction of sky, and light from the sky picks up the colour of the thread it bounces off. Averaged over 128 samples, this gives soft shadows, dark gaps between layers, colour bleeding, depth of field, motion blur and clean edges, all from the same loop.

**No shimmer.** Each film frame averages 128 complete renders with 4 coverage points per pixel, so 512 points per pixel, each render shifted slightly. Distant thread stays fibrous without sparkling.

**One take.** Camera, focus, light and backdrop are continuous curves in `src/film.js`. Every movement completes a whole number of cycles in 30 s, so the end meets the beginning.

**Sound.** `src/audio.js` synthesises the score sample by sample: plucked, bowed and strummed strings, silk rushing past, felt thumps, tram bells. Events use the same times as the picture. It is written into a 30-second ring and the reverb runs round it twice, so there is no join.

## Proof that the thread is unbroken

`walk(t)` reads all 4,194,304 positions back from the GPU and measures the distance from each point to the next, first to last. No point was missing or invalid at any of the 29 moments.

Lengths are in the film's units. The tiger is modelled roughly life-size with one unit as one metre. On that scale the peacock is about 57 km of thread.

| Time (s) | What is on screen | Length | Median segment | 99.9 % of segments under | Longest segment | Segments over 0.1 |
|---|---|---|---|---|---|---|
| 0 | frame 0, peacock | 57,222 | 0.0143 | 0.0262 | 0.0310 | 0 |
| 2 | peacock looks at us | 57,225 | 0.0143 | 0.0262 | 0.0305 | 0 |
| 3.6 | end is pulled | 53,020 | 0.0136 | 0.0253 | 0.0304 | 0 |
| 4.2 | tail unravelling | 33,063 | 0.0101 | 0.0284 | 0.0386 | 0 |
| 4.65 | middle of peacock to tiger | 19,314 | 0.0028 | 0.0310 | 0.0395 | 0 |
| 5 | tiger's head being wound | 25,599 | 0.0039 | 0.0323 | 0.1274 | 122 |
| 6.4 | tiger at full run | 66,006 | 0.0140 | 0.0374 | 0.0914 | 0 |
| 7.5 | leap | 55,013 | 0.0114 | 0.0372 | 0.0507 | 0 |
| 7.9 | middle of tiger to water | 27,968 | 0.0056 | 0.0507 | 0.1640 | 68 |
| 8.6 | rings opening into the sea | 65,644 | 0.0146 | 0.0568 | 0.0657 | 0 |
| 9.4 | reef | 67,494 | 0.0150 | 0.0369 | 0.0429 | 0 |
| 11.5 | manta | 67,831 | 0.0150 | 0.0369 | 0.0431 | 0 |
| 12.8 | manta rising | 66,640 | 0.0148 | 0.0363 | 0.0423 | 0 |
| 13.3 | middle of sea to balloons | 28,262 | 0.0066 | 0.0180 | 0.0295 | 0 |
| 14.3 | balloons filling | 96,953 | 0.0231 | 0.0580 | 0.0580 | 0 |
| 16 | balloon valley | 114,819 | 0.0274 | 0.0580 | 0.0580 | 0 |
| 17.6 | middle of balloons to strings | 101,093 | 0.0226 | 0.0580 | 0.0580 | 0 |
| 18.2 | strings strummed | 42,585 | 0.0114 | 0.0277 | 0.0803 | 0 |
| 18.8 | middle of strings to city | 91,581 | 0.0188 | 0.3590 | 0.7925 | 10,516 |
| 19 | city being knitted | 130,577 | 0.0260 | 0.6228 | 0.8360 | 14,928 |
| 21 | city | 156,073 | 0.0341 | 0.6888 | 1.2337 | 15,039 |
| 23 | city, just before the burst | 156,087 | 0.0341 | 0.6888 | 1.2337 | 15,039 |
| 23.5 | burst, city is one feather | 3,799 | 0.0008 | 0.0168 | 0.0301 | 0 |
| 24.6 | pulling back | 4,530 | 0.0008 | 0.0182 | 0.0301 | 0 |
| 25.5 | middle of feather to peacock | 10,350 | 0.0009 | 0.0197 | 0.0301 | 0 |
| 26.5 | feathers filling in | 30,324 | 0.0043 | 0.0247 | 0.0357 | 0 |
| 27 | tail closed | 44,091 | 0.0140 | 0.0260 | 0.0338 | 0 |
| 28 | tail opening | 57,223 | 0.0143 | 0.0262 | 0.0316 | 0 |
| 30 | last instant = frame 0 | 57,222 | 0.0143 | 0.0262 | 0.0310 | 0 |

How to read this:

- **At rest, no segment is longer than normal for its shape.** The longest is .031 for the peacock, .043 for the reef and .058 for the balloons.
- **The city's long segments are its scale, not gaps.** The whole city stands on one tail feather, enlarged 41 times. That feather's 15,000 points are 41 times further apart, and its thread is 41 times thicker, so each segment is still only about five times as long as the thread is thick. It is the same shape as at frame 0.
- **From 23.2 s the peacock's own units are used**, 41 times larger than the city's, which is why the length appears to drop.
- **A few segments do stretch in mid-flight.** At 5.0 s, 122 segments (0.003 %) reach up to .13. At 7.9 s, 68 reach up to .16. At 18.8 to 19 s about 600 outside the big feather reach .19. In that same moment the big feather's own thread is still being laid and is thinner than its final width, so its long segments are stretched too. All of these are still joined end to end and drawn as one strip, but at those three moments the strict test (no segment longer than a normal one) does not fully pass.
- **The length changes** because the thread is let out and taken in between shapes. The number of points never does.

Repeat it with `node tools/walk.mjs 0 4.65 7.9 13.3 18.2 25.5`.

## Checks on the finished film

| Check | Result |
|---|---|
| File | 1080×1350, 60 fps, 1,800 frames, 30.000 s, H.264 High, yuv420p, CRF 15, faststart, 205.2 MB |
| Sound | AAC stereo, 48 kHz, 269 kbps, exactly 1,440,000 samples; −15.1 LUFS, true peak −2.4 dB before encoding |
| Colour, every frame measured | 98.3 % of frames show at least 5 of 12 hue families strongly saturated; average 9.0, lowest 4 |
| Saturation | 0.69 on average; 3.2 % of pixels greyish |
| Loop | `renderAt(30)` and `renderAt(0)` are identical in every pixel. The step from the last frame to the first is 1.10 times its neighbours' |
| Order of rendering | 14 frames rendered in shuffled order: repeats were identical except two values off by 1 of 255. In another run 193 of 1.46 million pixels were off by 1 or 2 |
| Sound against picture | The splash (8 s), manta rise (13 s), four strums (17.75–18.5 s), burst (23 s), strand past the lens (24 s) and return of the peacock (27 s) all start within 20 ms of their planned times. The pull at 4 s is a gradual rush with no sharp start |
| GPU | `ANGLE (NVIDIA GeForce RTX 5090, Direct3D11)`, about 1.3 GB of video memory at most |

A hue family counts when it covers over 1 % of the frame at saturation above .55 and brightness above .35. Frames with only four are at 7.98–8.00, 8.12–8.23, 8.43–8.45, 11.58–11.82, 12.08 and 13.08–13.13 s, all in open blue water.

## Rendering it again

```
cd one-thread   # the folder with one-thread.html
node build.mjs && node tools/render.mjs 128 build
```

This needs Node, ffmpeg and Microsoft Edge. Run `npm install` in `tools/` first. It draws each frame through `renderAt(t, { samples: 128 })` and pipes it to ffmpeg as lossless one-second chunks in `build/`. If it stops, the same command carries on from the last finished chunk. It then encodes the MP4 with the score. `renderAt(t)` without options uses 48 samples, which is quicker and slightly grainier. The work is sent to the GPU in small pieces, about 5 ms each.

`python tools/check_mp4.py` (needs numpy) repeats the colour, jump and loop measurements.

## How long it took

- Final render of all 1,800 frames, including the encode: 20.0 minutes, about 0.6 s a frame at 128 samples.
- Whole job, from reading the brief to the finished film: about 2 hours 35 minutes, including one earlier full render and one partial one.

## What still falls short

- The strands get tangled and hard to read for a few tenths of a second at 4.5–4.8 s (meadow arriving), 17.6–17.8 s (balloons coming undone) and 18.7–18.9 s (strings becoming streets).
- At 24.7–26 s the returning feathers look fluffy and loose before they tighten.
- About 1.7 % of frames show four strong hues instead of five.
- A few segments stretch in mid-change, as listed above.
- The sound was checked by measurement and against the picture's timing. Nobody has listened to it yet.
- Live mode uses 4 to 6 samples a frame, so its shadows and blur are grainier than the film's. It held about 55 to 60 frames a second on an RTX 5090 and lowers its own quality on slower machines, which were not tested. It takes about 15 s to load the first time.
