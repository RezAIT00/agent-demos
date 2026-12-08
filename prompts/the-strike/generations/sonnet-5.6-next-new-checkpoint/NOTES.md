# The Strike

Sixty seconds on the last thirty thousandths of a second before lightning hits the clock
tower of a small, invented market town. One continuous camera move, one physical clock,
no words on screen.

| | |
|---|---|
| Film | `the-strike.mp4`, 1920×1080, 60 fps, 3600 frames, 60.000 s |
| Live page | `the-strike.html` (single file; three.js 0.170.0 from a pinned import map) |
| Machine | NVIDIA GeForce RTX 5090 (ANGLE, Direct3D 11), Edge, Windows 11 |
| Build time | about 13 h 28 min of wall-clock time on 2026-12-07, much of it waiting in the shared GPU queue |

> *Added by the coordinating session:* not counting the time the agent was only waiting on the GPU, for a turn in the shared GPU queue or for its own renders, the generation time is **2 h 5 min** (13 h 34 min wall clock from the task message to the final reply, minus 11 h 29 min of waiting on the GPU). See [`generation.json`](generation.json).

## What is in it
- A town built entirely in code: cobbled street and square, a stone clock tower (hands at ten
  to midnight) with rod and down-conductor, a stair turret with a copper rooster, half-timbered
  houses with picture-only signs, market stalls, an oak, a fountain, forty frozen people,
  a cat in a lit window watching the sky, a dog in a doorway, the town and countryside beyond,
  and the hillside the camera ends on. About 6.6 million triangles.
- A custom deferred renderer on three.js: reversed-Z, ray-traced shadows for the lightning
  through a BVH, baked light probes, clustered lamps, mirrored puddles, volumetric haze and a
  lit cloud base, depth of field, glare, AgX, grain.
- Everything is a pure function of film time, so any frame can be drawn on its own.

## The physics
Code in `strike/`. Numbers in `strike/stats.md`, `strike/rolling_sphere.md`,
`strike/thunder.md` and `strike/timing.json` (regenerate with `node tools/record.mjs`).

- **Stepped leader** (`strike/lightning.js`): seeded, negative cloud-to-ground, from inside the
  cloud above a 1.55 km base. One step event every 20 to 50 µs, shared between up to 26 live
  tips; log-normal step length; branching, stalling and dying side branches; direction from the
  ambient field, the induced charge on grounded points and noise. 12.7 ms, 418 nodes, 64 branches.
- **Upward streamers**: from the rod, the rooster, the TV antenna, the chimney cap and the oak,
  with St Elmo's fire on all of them beforehand.
- **Attachment**: rolling sphere, r = 10·I^0.65 = 91.2 m for 30 kA. The tower rod wins.
- **Return stroke**: from the junction at about c/3, slowing with height; blue-white, through
  violet-pink to an orange afterglow. Only the lit part of the channel lights the town. Three
  weaker later strokes follow 52, 118 and 176 ms after it.
- **Rain**: 25 mm/h, Marshall–Palmer sizes, Gunn–Kinzer fall speeds, Pruppacher–Beard flattened
  drops; splash crowns, Worthington jets, drips, the fountain, the child's splash.
- **Thunder**: an N-wave from every lit channel segment, delayed at 343 m/s.

## The time map
`strike/timemap.js`. The curve is log10 of the slow-motion factor against film time: monotone
cubic through a set of keys, then Gaussian-smoothed (σ = 0.32 s), with two free levels solved
so that the leader is at the cloud base at 0 s, the winning streamer starts at 28 s and the
gap closes at 36.5 s. About 1,500× at the start, 20,000× at 28 s, 6.6 million× at the stroke,
and real time from about 52 s. `strike/timing.json` has physical time and slow-down for every
frame: strictly increasing, and log10 never changes by more than 0.021 between frames.

## How the drops are traced
`src/gl/water.js`.
- Each frame a 512² cube map is drawn from a point just ahead of the camera: the same town,
  sky and channel (drawn a little broader there so it stays resolved inside a small lens).
- Each resolved drop is an oblate "bun" (two half-ellipsoids of equal volume with its
  Pruppacher–Beard axis ratio). Per pixel, up to 40 rays are spread over the camera's aperture
  and shutter; each refracts in, refracts out (with a little dispersion) or reflects totally
  once, adds Fresnel reflection, and looks into the cube map. That is what turns every drop into
  a lens holding an inverted town, and at the return stroke an inverted bolt.
- Drops too small or too defocused to resolve are drawn as their average light spread over the
  right bokeh disc, with the right coverage.
- Each of those small drops also takes what the street lanterns send through it (a forward-lobed
  phase function, inverse-square, no shadows), so rain between the camera and a lamp sparkles
  and the rest stays dim. This is an approximation, not a trace.
- Drops smear by their own fall during the shutter (physical time), so frozen rain stays sharp.
- Approximations: the cube map is taken from one point, not from each drop, and drops do not
  see one another. A drop about to reach the lens dissolves over a few millimetres, and the
  resolved and averaged drawings cross-fade, so that no drop ever blinks in or out.

## Photosensitivity
- No full-frame white. The tone curve is held below paper white.
- Flashes are shaped on the film's own clock: the return stroke grows over seconds of film as
  it climbs, and the later strokes rise over 0.2 s, once each, at far less than full strength.
- Exposure adapts with a 0.45 s release and cannot step.
- Measured on the encoded film (`strike/luma.png`, `strike/photosensitivity.txt`):
  - mean frame luminance (linear, 0 to 1) stays between 0.012 and 0.127;
  - largest frame-to-frame change of it, whole picture or any quarter window: 0.0066
    (0.033 within 0.1 s), against a 0.10 swing counting as a transition;
  - at most 5.0 % of pixels change by 0.10 or more between two frames;
  - worst one-second window: 0.5 flashes (the limit is 3). One transition in the whole film.

## Sound
All synthesised in `src/audio.js` from the same strike, deterministic: warm pad harmony, a soft
chime for each leader step (a clearer one for each new branch), harp-like notes for the upward
leaders, a low warm bloom at the return stroke, rain, drips and gutters, then the physical
thunder. Reports in `audio_report/`, measured on the MP4's audio:
- integrated loudness −14.1 LUFS, loudness range 8.7 LU, true peak −1.5 dBFS;
- the energy sits between 250 Hz and 1 kHz (octave bands, dB: 63 Hz −30, 125 −28, 250 −20,
  500 −17, 1 k −20, 2 k −30, 4 k −53, 8 k −65, 16 k −78); below 44 Hz −43, above 12 kHz −79;
- folded to mono it loses 0.24 dB;
- the fastest rise in short-term loudness is 2.2 LU in one second.

## Controls (live page)
Open `the-strike.html` in a current Chrome or Edge, straight from disk or from any local web
server. It needs the network once, for three.js from the CDN.
A thin ring fills while the town builds, then a play mark appears.

| Input | Does |
|---|---|
| click the play mark | the film, with sound |
| `E` | explore (also happens by itself at the end) |
| drag | orbit |
| wheel | zoom |
| thin bar | scrub through the strike (laid out in film seconds, so the microseconds get room) |
| click a roof, chimney or tree | plant a lightning rod |
| `Space` | strike again with a new seed; the rolling sphere decides where |
| `T` | replay the film (planted rods come down) |

Measured in Edge at 1920×1080 on the GPU above (`node tools/live.mjs`), with the GPU otherwise
idle: ready in 7 to 11 s; 56.7 fps in every part of the film and after a re-strike, at full
internal resolution, worst frame 19 ms; a re-strike takes about 0.2 to 0.4 s to start; no errors.
With another build rendering on the same GPU it lowered its internal resolution and ran at
34 to 46 fps.

## Rendering it again
```
npm install
node build.mjs                                   # -> the-strike.html
node tools/capture.mjs --audio --budget=460      # repeat until "0 of 12 chunks left"
node tools/capture.mjs --mux                     # -> the-strike.mp4, strike/ffprobe.txt
node tools/luma.mjs the-strike.mp4 strike        # photosensitivity
node tools/popcheck.mjs the-strike.mp4           # whole-frame hitches
node tools/localpop.mjs the-strike.mp4           # something appearing or vanishing
node tools/stills.mjs                            # -> stills/
node tools/audioreport.mjs the-strike.mp4 audio_report
node tools/record.mjs                            # stats, rolling sphere, timing, thunder
node tools/determinism.mjs                       # same t, same pixels
node tools/live.mjs                              # drive the live page, measure fps
```
On this shared machine every browser or ffmpeg step was run as
`node C:/demos/_gpu/turn.mjs --name the-strike -- <command>`.

The page also offers `?render=1` (no UI) with `window.ready`, `window.renderAt(t)` and
`window.renderAudio()`. Capture renders each frame at 2880×1620 with four sub-frames across a
180° shutter, resolves to 1920×1080 and pipes raw pixels straight into x264 (High, CRF 15).
Audio is ffmpeg's AAC-LC at `-q:a 3.15`, which averages 320 kb/s on this soundtrack (its
`-b:a 320k` mode only reached 272).

## Compromises
- Published step length, step interval and average speed cannot all hold for a single tip, so
  the 20 to 50 µs cadence belongs to the leader as a whole (see `strike/stats.md`).
- Seed 431 was picked by search for a rod win and a legible shape.
- The losing streamers creep at 2 to 5 × 10⁴ m/s (the winner runs at 10⁵), and are dimmed and
  extinguished quickly at the stroke.
- Flash timing and the later strokes are shaped on film time for photosensitivity.
- The time map follows the simulated events, so it departs from the brief's guide rates: about
  1,600× to 2,000× for the first 15 s (guide 3,000×) and about 20,000× during the race
  (guide 100,000×).
- The camera hangs among the drops that hold the bolt for only about 1.5 s (40.8 to 42.3 s).
- Picture license: floodlights on the tower, a stronger lightning light on the town, a violet
  fill on the roofs during the leader, longer light reach for the streamers, a soft halo on faint
  leader channels, a glow inside the cloud over the opening, faint after-glows far off in the
  cloud, a cool night white balance, lamp pools baked into the far streets, mist laid in the
  folds between the far ridges, faint rain streaks on the hillside and a light breeze in the rain.
- The largest drops in the foreground are placed by hand and script (4 to 6 mm, the big end of
  the Marshall-Palmer range, far more of them near the lens than real rain would give): in the
  opening and around the return stroke. The rest of the rain
  follows the distribution.
- The weathervane's electrical tip is on the rooster's tail.
- The soundtrack's AAC averages 321 kb/s from a quality setting rather than a fixed bit rate.
- People are the weakest models: convincing at a few metres, mannequin-like very close.
- In explore mode a new strike's cloud charge is placed nearer the town so it often lands there.

## Sources
- V. A. Rakov and M. A. Uman, *Lightning: Physics and Effects*, Cambridge University Press, 2003.
- Attachment and leader observations: https://par.nsf.gov/servlets/purl/10249792
- Step figures: https://assets.cambridge.org/97811070/72237/excerpt/9781107072237_excerpt.pdf
- Channel tortuosity (Hill 1968, about 16°): https://www.glassner.com/wp-content/uploads/2014/04/CG-CGA-PDF-00-03-The-Digital-Ceraunoscope-1-Mar00.pdf and https://arxiv.org/pdf/1004.3203
- Return stroke speed and temperature: https://books.nap.edu/read/898/chapter/21
- Thunder (Ribner and Roy, JASA 72, 1911, 1982): https://books.nap.edu/read/898/chapter/31
- Standard relations used from memory, coefficients not re-checked online: IEEE/IEC striking
  distance; Marshall and Palmer 1948; Gunn and Kinzer 1949 (fit after Atlas et al. 1973);
  Pruppacher and Beard 1970; Berger et al. 1975 (peak current).
