# Ouroboros: build notes

A 30 second infinite zoom through seven nested 3D worlds that ends on the frame it began on.
Built by Claude Sonnet 5.5. One three.js file, everything generated in code.

## What is here

| file | what it is |
|---|---|
| `ouroboros.html` | the whole film: live loop, plus `?render=1` for deterministic capture |
| `ouroboros.mp4` | 1920x1080, 60 fps, 1800 frames, rendered from that file |
| `loop-check.mp4` | the film three times end to end |
| `stills/` | PNG frames pulled from the finished video |
| `src/`, `tools/` | the source modules and the build / capture scripts |

The only external dependency is three.js 0.170.0 from jsDelivr, through an import map.

## The seven worlds

1. **Marble**: a ray-traced glass sphere in a child's cupped hand. Dispersive refraction, a ray-marched
   coloured ribbon in the same two-arm shape as the galaxy, bubbles, scratches, reflections of the room
   and lamp, a caustic and contact shadow on the skin.
2. **Galaxy**: about 840,000 star particles over a ray-marched unresolved glow with dust lanes, pink
   star-forming regions, young blue clusters, a golden core, globular clusters, and a volumetric nebula
   that the camera flies through on the way to one star.
3. **Solar system**: granulated star with prominences, scorched inner planet, the blue world and its moon,
   banded giant with storms, ringed giant with particle rings, asteroid belt, comet with an anti-solar tail.
4. **Blue world**: procedurally generated continents (the same cube map drives the bedroom globe), ocean
   glint, cloud systems and a hurricane, atmospheric scattering, aurora, dusk line with city lights.
5. **Coast**: cliffs, river mouth, forests, surf, boats with wakes, roads with moving headlights,
   lighthouse beam, volumetric cloud decks.
6. **City**: harbour town with towers, an old quarter of tiled roofs, traffic, trams, people, a ferry,
   and windows that light one by one.
7. **Room**: rain-beaded window, lamp, bookshelves, toys, planet mobile, globe, glow-star stickers laid out
   from the galaxy's brightest stars, crayon drawings, and the child holding the marble up to the lamp.

## Key techniques

**Nested worlds.** World *k+1* lives inside world *k*: `p_k = portal(k,t) + NEST[k] * p_{k+1}`. All worlds
share one orientation, so a single camera quaternion serves them. `inWorld(camera, j)` re-expresses the
camera in any world's coordinates, which lets a parent and a child world be drawn into the same frame.

**Precision.** No world ever sees large numbers: each one is drawn with its own origin, unit and near/far
planes, and the depth buffer is cleared between nesting levels. The camera's active world changes at
fixed hand-over times.

**The zoom.** Each segment is driven through its zoom *rate* (e-folds per second) between keys, so the
distance curve is C2, never reverses and never stops. Orientation, roll and field of view follow a periodic
spline.

**Hand-overs.** Marble: the portal galaxy is rendered inside the disc of the sphere and the refraction
index, reflections and ribbon ease to nothing as the camera presses through. Galaxy to star: a nebula.
Planet to coast: the same coastline as a terrain patch on the globe, then atmosphere and cloud decks.
Coast to city: the town is already standing on the coast. City to room: the room is built behind the one
window and is seen through a rain-beaded pane. No cross-fades, dissolves or cuts.

**The seam.** Story time wraps at 30 s. Every looping motion has a period that divides 30 s, or restarts while
it is off screen. Film grain and the motion-blur jitter are functions of the frame number modulo 1800.

**Rendering.** HDR targets, rendered at 1.5x and Mitchell-filtered down, 4 to 10 deterministic motion-blur
sub-frames per frame (more when the image moves further), depth of field for the macro and interior shots,
a restrained bloom, ACES, grain and dither.

**Materials.** All textures are procedural (noise in shaders, canvas drawing, signed-distance meshes for the
child and hand). The skin has pores, creases, fingerprints and a subsurface wrap.

**Sound.** Synthesised sample by sample in code, with seeded noise: a Shepard-Risset glissando with a 10 s
octave period, an eight-chord progression, one layer per world, and a feedback-delay reverb run over the
loop twice so tails wrap. Mastered to -14 LUFS with a true-peak limiter. 1,440,000 samples at 48 kHz.

## Live page controls

- **Click** (or Space): start, with sound
- **Mouse wheel**: dive in or pull back, forever in either direction
- **3 seconds after the last scroll**: eases back into autoplay
- **Space**: pause and resume

## Render commands

Run from `tools/` (needs Node, ffmpeg, installed Chrome, and `npm install playwright-core`).

```bash
cd tools
npm install playwright-core
node build.mjs            # src/*.js -> ../ouroboros.html
bash render-all.sh        # capture, score and mux: resumable, one queue turn per step
node verify.mjs           # then: ffprobe, loudness, seam and pop analysis, stills
```

`render-all.sh` runs these (on the shared PC each one through the GPU queue):

```bash
node capture.mjs chunk 0      # ... chunk 7: 240 frames each, renderAt(f / 60) at ?render=1&ss=1.5
node capture.mjs audio        # renderAudio() -> build/score.wav
node capture.mjs mux          # ouroboros.mp4 and loop-check.mp4
```

Frames are read back from the canvas and piped to ffmpeg (nothing is screen-recorded):
H.264 High, yuv420p, CRF 15, preset slow, BT.709, +faststart; audio AAC-LC 48 kHz stereo 320 kb/s.
The chunks are joined without re-encoding. `loop-check.mp4` repeats the same video packets three
times; its audio is the same PCM three times, encoded in one pass. A finished chunk is never rendered
again unless `ouroboros.html` changes (`status` and `mux` both reject chunks from another build), and the
capture refuses to run unless WebGL reports a real GPU.

**Shared machine.** Other builds were using the same PC and GPU. Every render and encode after the
queue rule came in (23:21 local on 4 December onwards, including the whole final capture) went through the shared GPU queue
(`node <agent-skills>/skills/gpu-turns/turn.mjs --name ouroboros -- <command>`), one job
at a time, with ffmpeg capped at 8 threads.

## Other tools

`sheet.mjs` (contact sheets), `shot.mjs` (single frames), `popcheck.mjs` (renders all 1800 frames small
and flags jumps), `detcheck.mjs` (determinism and seam on the page), `livecheck.mjs` (load time, frame
rate and controls of the live page), `audio.mjs` (score to WAV). `framehash.mjs` and `framediff.mjs` compare
two builds frame by frame; `capture.mjs keep <chunks>` carries unchanged chunks over to a new build, and
`capture.mjs mux <dir>` copies the soundtracks of the MP4s in `<dir>` instead of encoding new ones.

## Verification of the finished files

- `ouroboros.mp4`: H.264 High, 1920x1080, yuv420p, 60 fps, 1800 frames, 30.000 s, 133,909,885 bytes;
  AAC-LC 48 kHz stereo, 320 kb/s. -14.1 LUFS integrated, true peak -1.8 dBFS.
- `loop-check.mp4`: 5400 frames, 90.000 s, 401,726,547 bytes.
- Seam, on the page: `renderAt(30)` and `renderAt(0)` are identical to the pixel.
- Seam, in `loop-check.mp4`: mean frame-to-frame change at frames 1800 and 3600 runs
  5.24, **5.23**, 5.12; no sudden jumps in 5400 frames. Largest audio sample step within 10 ms of either
  seam is 0.034 (99.9th percentile of the whole track: 0.190); no dropouts.
- The spectrogram has a thin high-frequency hole just before each loop point. It is the child's breath
  turning around (3.75 s period) while no other noise layer is playing; the decoded AAC matches the
  score there, and the level runs smoothly across the seam.
- Live page (headless Chrome, 1920x1080, shared GPU): ready in 11.7 s, 76 to 170 fps. Not measured in a
  visible window.

## Known weaknesses

- On the way in from the room (about 27.5 to 29.3 s) the child's whole hand is in view. Only part of it
  is in frame from about 29.5 s through the dive.
- Seen from behind, the child's body hides the upper arm and elbow until about 26.5 s.
- Rendering the same build twice, a few scattered frames between 3.7 and 17.9 s differ very slightly
  (mostly by 1 level in 255, 11 at most in those sampled). It cannot be seen.
- The child and the hand are the least photographic things in the film.
- The solar system approach is sparse and dark, the far town grid is regular, and the distant cliffs
  show wavy streaks.
- The soundtrack was checked by measurement, waveform and spectrogram, not by ear.

## Arm fix (5 December)

The first version held the marble with the elbow out to the side and the wrist bent about 90 degrees.
The arm is now built back from the wrist as a two bone chain in `65_room.js`:

- upper arm and forearm 15.8 cm each, hand about 11.3 cm;
- elbow bent to 116 degrees inside, 8 cm below the shoulder and 14 cm in front of it;
- wrist 23 degrees extended and 5 degrees ulnar; the hand tipped 11 degrees up toward the lamp.

To suit that arm the child now sits just right of the marble, turned 68 degrees toward the lamp, and the
quilt dent follows. The camera path, the marble and the soundtrack are unchanged. Chunks 0, 4, 5, 6 and
7 were rendered again (4 only for the child seen small through the window from 19 s); chunks 1 to 3 are
the same files as before, and the audio packets of both MP4s are identical to the old ones.
`build/pose_before_after.png` compares 26.0 to 29.5 s. The previous version is in `build/before_pose/`.

## Build time

**5 h 53 min** wall clock (4 December 2026 21:30 to 5 December 03:23, local). Queued commands spent
about 2 h 56 min of that waiting for a GPU turn, some of it overlapping other work.

The arm fix afterwards took another **1 h 12 min** (5 December, about 08:20 to 09:32).
