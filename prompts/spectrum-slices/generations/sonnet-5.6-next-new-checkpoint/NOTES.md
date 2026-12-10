# Spectrum Slices

A 40 s vertical film and a live page. A sunbeam strikes a glass prism about 100 m tall, floating over a sea of
clouds, and fans out into seven slices of land, one per colour. Each land is exactly as wide as its colour's
real angle out of the glass, is lit by that colour, and sets the key of the music.

- `spectrum-slices.html` — the whole thing in one file (film, sound, free flight)
- `spectrum-slices.mp4` — 1080×1350, 60 fps, 40.000 s
- `optics/` · `hook/` · `audio_report/` · `stills/`

## How it is built

Everything is generated in code at load time: terrain, rock, plants (instanced, with several level-of-detail
variants), buildings, animals, vehicles, textures, cloud volume, glass, water, particles and sound. No models,
images or samples are loaded. The only external dependency is three.js 0.180.0 (core and `examples/jsm`) from
jsDelivr through an import map.

Picture per frame: opaque scene with three shadow cascades → sky and ray-marched cloud sea → water, falls,
particles → sunbeam, fan in the haze and a ray-traced glass prism with Sellmeier dispersion → 16 jittered
sub-samples (anti-aliasing, lens depth of field, motion blur) at 1620×2025 → bloom, flare, AgX tone map and
grade, vignette, downsample with slight chromatic aberration, fine grain.

Sources are in `src/` (plain scripts, no imports); `node tools/build.mjs` joins them into the HTML file.

## The law

1. **Dispersion.** Equilateral SF11 prism near minimum deviation; Sellmeier index per wavelength; Snell's law
   at both faces (with Bravais' correction because the sun is 12° high); the sun's 0.533° disc softens every
   band edge. Full table in [optics/dispersion.md](optics/dispersion.md), plot in `optics/dispersion.png`.
2. **Width.** Each land is the wedge between its band's two exit azimuths.
3. **Light.** Each land takes its key light from its own band, with a faint skylight fill.
4. **Music.** Each band's centre frequency halved forty times gives its key.
   Table in [optics/notes.md](optics/notes.md).

### Where the picture bends the physics (on purpose)

- Plan-view angles are exact; vertically a band is treated as reaching the whole depth of its land.
- Within one azimuth the colour is weighted so that every land gets a comparable amount of light.
- Some white is mixed into each key light, plus skylight fill, so that things of other colours still read.
- The cloud sea under the open fan takes the same band colours as its key light, and the lit haze in the air
  hides a little of what is behind it, so the fan stays saturated against bright cloud.
- The sunbeam is drawn 24 m wide, and its core fades close to the lens.
- Inside the glass the split is drawn about 20× wider than real, and refraction seen from inside exaggerates
  dispersion 3×. Every angle outside the glass is true.
- Other glasses in the live page re-aim the sunbeam so that 500 nm stays on the same line; the lands keep
  their SF11 size.
- Lands begin 650 m from the prism, with gaps of at most 6 m between neighbours.
- Seen from within the fan, the glass is painted with a spectrum that slides across it. A real prism would show
  one slowly changing colour of the sun there; the whole rainbow is shown so the idea reads at a glance.
- The lens passes through the glass surface in a short dissolve into a film of split light, and a soft
  rotating spectral halo sits around the frame during the opening dive and the passage through the glass.
- Exposure, saturation and the strength of the lit haze are keyed over the film like a colour grade.

## Sources

- Sellmeier coefficients: SCHOTT catalogue via the refractiveindex.info database,
  <https://github.com/polyanskiy/refractiveindex.info-database/tree/main/database/data/specs/schott/optical>
  (`SF11.yml`, `N-BK7.yml`, `F2.yml`, `SF57.yml`, `N-SF66.yml`).
- CIE 1931 colour matching functions, analytic fit: C. Wyman, P.-P. Sloan and P. Shirley, *Simple analytic
  approximations to the CIE XYZ color matching functions*, JCGT 2(2), 2013, <https://jcgt.org/published/0002/02/01/>.
- Loudness: ITU-R BS.1770, <https://www.itu.int/rec/R-REC-BS.1770>.
- AgX view transform: Troy Sobotka's AgX, polynomial fit by Benjamin Wrensch,
  <https://iolite-engine.com/blog_posts/minimal_agx_implementation>.

## Live page

Serve the folder over HTTP (or open the file), wait for the ring, press play.

| input | does |
|---|---|
| click the play icon, or Space | play the film with sound |
| Space | pause / resume |
| `E` | leave the film and explore (also happens at the end) |
| drag | orbit |
| right-drag or Shift-drag | pan |
| wheel | zoom from the whole fan down to street level, toward the pointer |
| click a land (or its light) | fly into that colour |
| click the prism, or open cloud | return to the view of the whole fan |
| drag the prism | turn it; the fan sweeps by the real optics |
| `G` | change glass: SF11 → SF57 → N-SF66 → N-BK7 → F2 |
| `T` | replay the film |

Three round icons in the corner do replay, glass and pause. There are no words anywhere.

## Render it again

Every GPU job runs through the shared queue.

```
npm install                       # playwright-core and a local copy of three.js
node tools/build.mjs              # src/*.js -> spectrum-slices.html
node tools/optics.mjs && python tools/optics_plot.py
node D:/demos/_gpu/turn.mjs --name spectrum-slices -- node tools/capture.mjs --audio
node tools/render_all.mjs         # six resumable 400-frame turns, then tools/mux.mjs: join, sound, verify
python tools/hook.py              # hook/ from the finished video
node tools/audio.mjs && python tools/audio_report.py
node tools/stills.mjs             # stills/ from the finished video
```

`?render=1` gives a bare canvas with `window.ready`, `window.renderAt(t)` and `window.renderAudio()`.
`renderAt` depends only on `t`: the same time gives the same pixels, checked by hash.

## Measurements

Machine: NVIDIA GeForce RTX 3090 (driver 610.88), Ryzen 7 9700X, Windows 11, Edge with ANGLE / D3D11.

### The video (`ffprobe`)

| | |
|---|---|
| video | H.264 High, yuv420p, BT.709 (primaries, transfer, matrix), limited range, CRF 16, 32.9 Mb/s |
| picture | 1080×1350 (4:5), 60 fps, 2400 frames, 40.000 s |
| audio | AAC-LC, 48 kHz stereo, 315 kb/s average (the encoder is asked for 360 kb/s so that it spends about 320) |
| file | 165,959,425 bytes (166 MB), `+faststart` |
| loudness | −14.0 LUFS integrated, −1.7 dBTP true peak |

### The hook (`hook/colour.json`, every 6th frame of the finished video)

| | fewest hue bins | required | lowest mean value | required |
|---|---|---|---|---|
| first 5 s | 5 | 5 | 0.647 | 0.35 |
| after 5 s | 4 | 4 | 0.473 | 0.30 |

No sample fails (400 of 400 pass). `hook/phone_0s.png` and `hook/phone_2s.png` are the phone-size views.

Flashing (`hook/luma.png`), measured as in WCAG 2.3.1 on a 6 × 8 grid: at most 0.5 full-frame flashes in any
second. The largest area that passes 3 flashes in a second is 3 of 48 cells (6 % of the frame) at 3.0 s,
from fast motion past bright and dark detail. The brightest frame has mean luma 0.69; there is no white flash.

### Sound (`audio_report/`)

| | |
|---|---|
| integrated loudness | −14.0 LUFS (the same measured on the MP4) |
| true peak | −1.7 dBTP |
| loudness range | 3.6 LU |
| short-term loudness | −16.6 to −11.9 LUFS; largest change over 1 s 1.7 dB |
| clipped samples / DC offset | 0 / 0.000003 |
| longest steady tone above 2 kHz | 0.46 s (2.1 kHz, −53 dBFS); fading overtones ring for up to 1.5 s |
| octave bands 63 Hz … 16 kHz (dB) | −37, −29, −27, −26, −28, −38, −43, −53, −68 |

The balance is warm: flat from 125 Hz to 1 kHz, then falling faster than pink, with very little above 8 kHz
and very little below 60 Hz. Files: `spectrogram.png`, `loudness.png`, `octaves.png`, `ebur128.txt`,
`astats.txt`, `mp4_ebur128.txt`, `soundtrack.wav`. `window.renderAudio()` gives the same samples as the
muxed track, checked by hash.

### Live page

Ready 4.5 s after loading. Film playback and free flight hold about 55 fps at 1080×1350 (95th percentile
frame time 19 ms) at full resolution; the resolution scales down if the frame rate drops. The offline
renderer takes 0.6 to 0.9 s per frame and about 3 GB of video memory in total.

### Checks

- Same `t`, same pixels: frames 0, 600 and 2245 hashed twice, identical.
- The six render chunks join without a step (frame differences at the joins match their neighbours).
- Last frame to first is about two frames of camera motion, so the loop reads as continuous.
- The finished file decodes without errors.

## Compromises

- **Not truly photographic.** The glass and the cloud sea come closest. Rock, trees, buildings and animals read
  as a very detailed, saturated miniature or animated film, most visibly up close.
- The light-show devices listed under "Where the picture bends the physics" are art direction, not optics.
- The camera enters the glass through its third face (the one the sunbeam never touches) and leaves through
  the top, not out through a far side face.
- Camels, foxes, bees and canoes are there but tiny at the film's height; zoom in on the live page to see them.
- At frame 0 the base of the prism reaches about 40 px into the bottom 12 % of the frame.
- The prism itself fills about a third of the frame's width; it is the prism, beam and fan together that fill it.

## Build time

About **7 hours 12 minutes** of wall-clock time: 7 December 2026, 16:49 to 8 December 00:01. That includes
waiting in the GPU queue shared with the other builds; single turns waited up to about 50 minutes.
