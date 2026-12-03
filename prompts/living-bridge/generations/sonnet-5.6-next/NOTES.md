# Army ants: the living bridge and the living nest

A 24 s procedural film about *Eciton burchellii* in one HTML file (`army-ants.html`). The only outside dependency is
three.js 0.180.0 from jsDelivr. All geometry, textures, motion and lighting are generated in code.

Open the file to watch it live (space pauses). The first load downloads three.js and builds the scenes. `?render=1`
exposes `window.renderAt(t)`.

## The film
| time | what happens |
|---|---|
| 0–5 s | Macro view of wet leaf litter. A fan-shaped raid front, fed by trails, floods toward the lens. Crickets leap and spiders sprint ahead of it. Majors with pale heads and sickle jaws travel with the column, and returning raiders carry prey. |
| 5–12 s | Two leaves meet in a V. The column crowds the brink and chains reach across the narrow end. The bridge thickens, widens and migrates away from the apex, and the lens then rides across it. |
| 12–18 s | Dusk. Columns climb roots onto a fallen log, strands drip from its underside, and a curtain grows and swells into a hanging bivouac. |
| 18–24 s | The front wall parts into a cut-away: galleries and chambers walled with linked ants, a swollen queen with attendants, eggs, larvae, pupae, and majors at the openings. The wall closes as the lens pulls back among fireflies. |

## What is built, and how
**Ants**
- Parametric surfaces: head, eyes, toothed worker mandibles or long hooked soldier mandibles, elbowed antennae with a
  beaded funiculus, mesosoma, petiole and postpetiole, ridged gaster, and six legs (coxa, femur, tibia, segmented
  tarsus, twin claws, spur), plus individual hair triangles.
- Two geometry castes (worker and major) at four levels of detail, about 22,000 to 470 triangles, picked per ant from
  its on-screen size and blur. Instance scale gives the range of worker sizes.
- Gait runs on the GPU: alternating tripods (L1 R2 L3 against R1 L2 R3), duty factor 0.58, two-bone inverse
  kinematics per leg. In the raid, bridge traffic, root columns and gallery traffic, gait phase follows distance
  travelled, which keeps stance feet largely planted. Ants arriving on the nest or roaming the log use a nominal pace,
  and nest-surface crawlers a timed one, so their feet can slide.
- On the litter and bridge leaves, feet sample a terrain height map in the vertex shader. Antennae, jaws, head and
  gaster move independently.
- Cuticle: GGX gloss, procedural pitting, golden pile, translucent legs, banded gaster, ivory-orange heads on majors.

**Behaviour**
- Raid: 5,200 agents stepped at 1/60 s (lane following, a churning front, return traffic, separation), cached at
  30 Hz and replayed.
- Bridge: 308 fixed slots in the V. A slot fills when the bridge footprint reaches it and empties when the trailing
  edge passes, so the bridge moves only through ants joining and leaving. This follows the migration reported for
  *Eciton* bridges (Reid et al., PNAS 2015; cited from memory, not re-checked). Claws are aimed at a neighbouring ant
  or the leaf margin where one is within reach, and the aim blends as neighbours arrive and leave. Traffic is a second
  fixed-step simulation that queues until the first span can take it, then follows the span as it sags and moves.
- Bivouac: 13,361 places on a lumpy teardrop surface, each with a fill time (strands first, then the curtain, which
  swells front to back) and a walking route up the log or down the mass. Extra chains, floor strands, climbers and
  crawlers are added on top.
- Cut-away: chambers and galleries are a signed distance function, meshed with surface nets and covered in about 4,500
  linked ants. Ants on the front wall crawl to the rim as it opens, and back as it closes.
- Crickets and spiders are jointed models with inverse-kinematic legs on scripted escape paths.

**Image**
- 2160×2160 internal resolution with 4× MSAA, downsampled to 1080 with per-sample tone mapping.
- 7–9 jittered sub-frames per frame for motion blur. A fast-moving camera gets a shorter shutter, and so do the prey.
- Custom lighting shared across surfaces: dappled canopy sun, 4096² shadow map, procedural sky reflections, leaf
  translucency, and point lights for fireflies and chambers.
- Ambient occlusion, volumetric shafts built from the same kind of canopy noise as the leaf dapples, gather depth of
  field, bokeh particles sized by the lens model, bloom, ACES, grade and light grain.
- Leaf veins, lesions and holes are baked on the GPU at load. Droplets, bark, moss, ferns, fungi and sky are procedural.

**Determinism.** Every frame is a function of `t`. Simulations use a fixed step (starting with a 0.4–0.5 s pre-roll so
motion is already under way at t = 0) and are cached at load. Randomness is seeded. `renderAt` never reads the clock.

## Render
From the `tools` folder (Node 24, ffmpeg on PATH, Microsoft Edge installed):

```
npm install
node build.mjs                                      # optional: rebuilds army-ants.html from src/
node render.mjs --out ../army-ants.mp4 --crf 17     # captures renderAt() frames and pipes them into ffmpeg
```

`render.mjs` drives headless Edge through `playwright-core` with `--use-angle=d3d11 --enable-gpu
--ignore-gpu-blocklist`, loads three.js from the CDN, and refuses a software renderer. PNG frames go straight into
ffmpeg: H.264 High, yuv420p, BT.709, CRF 17, `+faststart`, no audio. If the GPU stalls or the WebGL context is lost,
the script relaunches the browser and resumes on the same frame. At the end it re-renders 8 frames out of order and
compares the PNG bytes.

**Final render:** 720 frames in 175.9 s (about 4 per second) on an RTX 5090 shared with other jobs, with 8/8
re-rendered frames byte-identical, 0 console errors or warnings and 0 browser relaunches. WebGL renderer:
`ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 (0x00002B85) Direct3D11 vs_5_0 ps_5_0, D3D11)`. The log is in
`work/army-ants.render.json`. `tools/shot.mjs` renders single test frames, and `tools/live.mjs` tests live playback.

**Output:** 1080×1080, 30 fps, 720 frames, 24.000 s, H.264 High, yuv420p, one video stream, 115,073,322 bytes
(115 MB, about 38 Mbps). The dense moving detail is what makes it large; any re-encode will soften the finest hairs
and legs.

## Time taken
- Total build, from 01:02 to 02:40 on 2026-11-26: about 1 h 38 min.
- Soundtrack, from 02:51 to 03:14 the same night: about 23 min.
- One earlier preview capture stalled partway on the shared GPU. I did not pin down the cause. I stopped it, added a
  GPU flush per sub-frame, frame timeouts and automatic resume, and the three later full captures completed without
  a relaunch.

## Review
I reviewed test frames and contact sheets throughout, plus nine frames taken from the final MP4 (0, 3, 6, 9, 12, 15,
18, 21 and 23.97 s). A frame-difference scan of the MP4 flags one jump, the intended cut at 5 s; 12 s is an intended
dissolve. The scan cannot catch every small pop, and it is no substitute for watching the film at full speed.

## Honest limits
- "Hundreds of thousands" is suggested, not drawn. The nest frames I sampled submit about 12,000–16,000 individually
  animated ants after view culling. A dark core shaded to look like packed ants stands in for those deeper inside.
  Sampled raid frames submit about 1,500–3,400 (5,200 are simulated), and the bridge shows a few hundred at most.
- Bodies and legs pass through one another in places in the bridge and nest. Claw contact is aimed with inverse
  kinematics, not physically solved.
- In the side views of the bridge, traffic nearest the lens can read as a tight file, and ants passing very close
  blur heavily.
- At full-nest distance each ant is only a few pixels long, so it reads as ants mainly through the legs, majors'
  heads, hanging strings and silhouette.
- The prey and the queen are smoother and more model-like than the workers.
- Hours of dusk and nest-building are squeezed into seconds. The opening wall is a documentary cut-away device, and the
  warm light inside the chambers is art direction.
- Live playback runs at lower quality than the MP4: no supersampling or motion blur, and fewer blur and shadow
  samples. It ran at 56–57 fps at 900×900 in headless Edge on the RTX 5090 and will be slower on smaller GPUs.
  Over `file://`, a cold load took 19 s (9 s of it downloading three.js) and a cached load 4 s.

## Sound
`army-ants-sound.mp4` is the same picture with a soundtrack (the video stream is copied, not re-encoded).
`army-ants.mp4` is unchanged and silent, and `army-ants.html` has no audio.

**Everything is synthesised in code** (`audio/synth.mjs`, plain Node) from seeded random numbers: no samples,
recordings, generative models or voices, and no audio libraries. The birds, frogs and insects are synthetic
impressions, not recordings or accurate calls of particular species.

**Timing.** `audio/extract_cues.mjs` builds a temporary probe copy of the film from the unmodified `src/` modules,
runs the film's own simulations and camera, and writes `audio/cues.json`: event times, with stereo position, distance
and visibility through that frame's camera. A single hit starts on the first sample of the first frame that shows the
event (frame × 1600). Dense footfalls keep their sub-frame spacing inside that frame, so they do not pulse at 30 Hz.

| layer | what drives it |
|---|---|
| Forest by day | canopy air, tree and field crickets, katydids, drips, distant bird phrases (including antbird-like rising whistles). It crossfades into dusk on the picture's own dissolve curve. |
| Dusk | cicada swell, tink, whoop and croaking frogs, peepers, night crickets, drips. Ducked and dulled while the camera is inside the nest. |
| Raid | granular footfalls whose density and stereo follow the visible ants. 183 hero-ant and 144 spider foot touchdowns use the picture's gait phase. Cricket kicks, wings, passes and landings. The hero major's jaws. |
| Bridge | 1,156 traffic and 2,739 recruit footfalls solved from each ant's gait, a quieter granular patter under them, 290 claw latches and 79 releases from the bridge schedule, creaks while it migrates, air as the lens rides across. |
| Nest | climbing rustle, settle ticks in proportion to ants arriving each frame, 1,466 chain-link ticks, and a hum (detuned partials from 73 to 294 Hz plus a murmur) that grows with the filled fraction and pulses with the queen's gaster when she is close. |
| Cut-away | leg shuffle in proportion to ants moving aside, a swell as the wall opens and closes, a close inside space, nurse patter, larva clicks, the queen's breath, majors' jaw clacks and lunges, the seal. |
| Score | modelled frame drum, slit drum, shaker, udu, marimba, kalimba and bamboo-like drone; 120 BPM, D minor pentatonic. The changes at 5, 12 and 18 s fall on beats. Late chimes use real firefly flash times, pitched by screen height. It sits 3.7 to 6.1 dB under the loudest layer in each section. |

**Mix.** Layer balance set from per-section loudness (`node audio/synth.mjs --stems`), a soft knee on millisecond
transients, a high-pass, and a look-ahead true-peak limiter (deepest reduction 3.5 dB). The WAV ceiling is
−2.75 dBTP because the AAC encode adds peak overshoot: a −2.1 ceiling came out at −0.9 dBTP in the MP4, over the
limit. Fades: 90 ms in, 240 ms out.

### Cue sheet (time → sound)
Times are frame / 30. Printed by `node audio/cue-table.mjs`; full data is in `audio/cue-sheet.json`.

| time (s) | frame(s) | sound |
|---|---|---|
| 0.000 | 0 | rainforest day bed starts: canopy air, tree and field crickets, katydids, drips *(continuous layer; time is its start or marker)* |
| 0.000 | 0 | raid: granular footfalls of thousands, panned and swelled from the visible ants (peaks just before the cut) *(continuous layer; time is its start or marker)* |
| 0.100, 1.000 | 3, 30 | cricket 2 leaps |
| 0.367 | 11 | distant antbird: rising whistles (antbirds follow army-ant raids); trogon and wren phrases later *(continuous layer; time is its start or marker)* |
| 0.500, 1.567 | 15, 47 | cricket 1 leaps |
| 0.500 | 15 | cricket 2 lands |
| 0.800, 1.900 | 24, 57 | cricket 7 leaps |
| 0.900, 2.133, 3.200 | 27, 64, 96 | cricket 3 leaps |
| 0.967 | 29 | cricket 1 lands |
| 1.133 | 34 | spider 2 bolts |
| 1.233 | 37 | cricket 7 lands |
| 1.300, 2.767 | 39, 83 | cricket 3 lands |
| 1.467, 2.767, 3.500 | 44, 83, 105 | cricket 6 leaps |
| 1.500 | 45 | hero major starts to open its jaws (stridulating creak) |
| 1.533 | 46 | spiders skitter: 144 on-screen foot touchdowns from their gait *(continuous layer; time is its start or marker)* |
| 1.900, 3.200 | 57, 96 | cricket 6 lands |
| 1.900, 4.067 | 57, 122 | spider 3 bolts |
| 1.967 | 59 | hero major: jaws wide (click) |
| 2.967 | 89 | hero major snaps its jaws shut |
| 4.100 | 123 | cricket 6 passes close to the lens (air rush peaks) *(continuous layer; time is its start or marker)* |
| 5.000 | 150 | hard cut: the raid roar stops (only its short echo remains); close-up patter of legs and claws begins, footfall by footfall *(continuous layer; time is its start or marker)* |
| 5.000 | 150 | score: deep drum on the cut |
| 6.167 to 6.667 | 185, 189, 191, 193, 194, 195, 199, 200 | claws latch: first chain |
| 6.167 | 185 | claws hooking: 290 latches, each on the frame its ant hooks in *(continuous layer; time is its start or marker)* |
| 6.667 | 200 | first unbroken span from leaf to leaf (claws knit together) |
| 6.667 | 200 | score: the span closes (kalimba D + A, low drum) |
| 7.300 | 219 | score: first ant out onto the span (rising three notes) |
| 8.100 | 243 | claws letting go: 79 releases as the trailing edge is abandoned *(continuous layer; time is its start or marker)* |
| 8.100 | 243 | bridge migrates: soft fibrous creaks follow its speed *(continuous layer; time is its start or marker)* |
| 10.367 | 311 | lens rides onto the bridge: the nearest feet come right up to the ear *(continuous layer; time is its start or marker)* |
| 11.733 | 352 | dissolve (frames 352-368): day bed and bridge crossfade into dusk on the picture's own curve *(continuous layer; time is its start or marker)* |
| 12.000 | 360 | climbing columns: soft granular rustle, loudness and pan from the ants walking in view *(continuous layer; time is its start or marker)* |
| 12.000 | 360 | score: dusk falls (deep drum, bamboo drone fades in) |
| 12.300 | 369 | chains drip from the log: a tiny claw tick as each of 1466 visible links hooks on *(continuous layer; time is its start or marker)* |
| 12.433 | 373 | dusk: cicadas swell, tink frogs begin; peepers, night crickets, whoop frogs and croaking frogs join from 12.8 s on *(continuous layer; time is its start or marker)* |
| 13.000 | 390 | curtain grows: settle ticks in proportion to the ants arriving in each frame *(continuous layer; time is its start or marker)* |
| 14.433 | 433 | fireflies appear: quiet chimes on the brightest flashes (pitch follows screen height) *(continuous layer; time is its start or marker)* |
| 15.033 | 451 | bivouac half built; its low hum is rising underneath *(continuous layer; time is its start or marker)* |
| 15.100 | 453 | strands start reaching for the forest floor (fibrous creak) |
| 17.633 | 529 | bivouac complete: the mass settles |
| 18.000 | 540 | score: the finished nest (long low boom) |
| 18.133 | 544 | cut-away: the front wall starts to part (low rush and unzipping legs) |
| 18.133 | 544 | score: rising kalimba as the wall opens |
| 19.333 | 580 | window fully open: we are inside; the forest ducks and dulls, the hum closes around *(continuous layer; time is its start or marker)* |
| 19.333 | 580 | score: chord as the window stands open |
| 20.133 | 604 | brood in view: faint wet clicks from the larvae *(continuous layer; time is its start or marker)* |
| 20.133 to 22.100 | 604, 606, 625, 629, 663 | a major at a gallery mouth snaps its jaws |
| 20.267 | 608 | a major at a gallery mouth snaps its jaws (door guard) |
| 20.267, 21.333, 21.567 | 608, 640, 647 | a major lunges |
| 20.700, 22.533 | 621, 676 | the queen: a low breath as her gaster swells |
| 21.233 | 637 | closest pass of the queen: hum pulses in time with her gaster *(continuous layer; time is its start or marker)* |
| 22.167 | 665 | the wall starts to knit shut |
| 23.000 | 690 | pull-back: the forest opens up again around the whole bivouac, firefly chimes over it *(continuous layer; time is its start or marker)* |
| 23.700 | 711 | sealed: the last gap closes |
| 23.700 | 711 | score: sealed (low drum and open D chord, ringing to the end) |

### Exact commands
Run from the demo folder (Node 24.19.0, ffmpeg 9.0.1; the extractor also needs `tools/node_modules` and Edge):

```
node audio/extract_cues.mjs      # film timing code -> audio/cues.json
node audio/synth.mjs             # -> audio/army-ants.wav (48 kHz, 24-bit stereo, 24.000 s) and audio/cue-sheet.json
ffmpeg -i army-ants.mp4 -i audio/army-ants.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart army-ants-sound.mp4
node audio/verify.mjs            # all measurements -> audio/verify-report.json (about 1 min; run synth.mjs first)
node audio/plots.mjs             # spectrogram and waveform, plain and with cues
node audio/cue-table.mjs         # the cue table above
```

The loudness and image checks by hand (add `-y` to overwrite):

```
ffmpeg -hide_banner -nostats -i army-ants-sound.mp4 -map 0:a -af ebur128=peak=true -f null -
ffprobe -v error -show_streams -show_format army-ants-sound.mp4
ffmpeg -i audio/army-ants.wav -lavfi showspectrumpic=s=1600x800:legend=1:scale=log:fscale=log:start=40:stop=16000:drange=100 audio/spectrogram.png
ffmpeg -i audio/army-ants.wav -lavfi "showwavespic=s=1920x420:split_channels=1:colors=0x7fd1ff|0xffc27f:scale=lin" audio/waveform.png
```

On this machine, extracting and synthesising again gave byte-identical `cues.json` and WAV, and muxing again gave a
byte-identical MP4.

### Measured
| | WAV | AAC in `army-ants-sound.mp4` |
|---|---|---|
| integrated loudness | −16.0 LUFS | −16.1 LUFS |
| true peak | −2.7 dBTP | −1.6 dBTP |
| loudness range | 4.7 LU | 4.7 LU |
| samples at or above 0.999 | 0 | 0 |
| duration | 24.000 s (1,152,000 samples) | 24.000 s |

- **MP4:** H.264 High 1080×1080, 30 fps, 720 frames; AAC-LC, 48 kHz stereo, about 197 kb/s; 115,681,504 bytes.
  The video stream's MD5 equals the silent file's, and the silent file's SHA-256 is unchanged.
- **Gaps:** no 20 ms window between 0.1 and 23.7 s is below −50 dBFS (quietest −29.4 dBFS at 0.42 s). The first and
  last samples are zero.
- **Clicks:** no isolated sample jumps flagged (a step above 0.25 and 14 times the local RMS step). The step across
  the cut is 0.006. A click buried in dense material could pass this test.
- **A/V offset:** decoded AAC against the WAV is 0 samples at 2, 6.4, 12, 18.1 and 23.5 s; both streams start at 0.
- **Headline hits (58):** all are scheduled on frame boundaries. Each was also rendered alone through the whole chain
  and subtracted from a render with none: 58/58 start inside their own frame, with a median of 0.04 ms after the
  frame starts. The three swells (frames 529, 544, 665) take 12–18 ms to rise above 2 % of their peak.
- **The same hits in the finished MP4, under everything else:** a waveform search picks out 48 of 58; 45 are within
  2 ms and 47 within one frame. Ten are too buried to locate this way. The one match outside its frame (a faint
  cricket landing, frame 37) locked onto a similar, louder landing two frames later.
- **Dense events:** footfalls, most claw latches, chain ticks and granular layers follow the same timing rule but
  were not measured one by one.
- **Against the picture:** MP4 frames show the cut at 150; the bridge halves apart at 188 and joined at 200; the wall
  intact at 543, holed at 547, open at 580 and sealed at 711; a cricket taking off between 104 and 107; and the hero
  major's jaws nearly closed at 45, wide at 59 and 75, and shut at 89. Not every cue was checked by eye.
- **Images:** `audio/spectrogram-cues.png` and `audio/waveform-cues.png`. They show the raid band thickening up to
  the cut, the drop at 5 s, denser patter on the ride from about 10.4 s, dusk calls from 12 s, two broadband bursts
  as the wall opens and closes, and the fades. `legend=0` with a log frequency axis drew a mirrored spectrogram in
  this ffmpeg, so the plots keep the legend.

### Sound limits
- **Nobody has listened to this.** I cannot hear audio. Balance and timbre were set from loudness figures and plots,
  which say nothing about whether it sounds good. **A person should listen before it is posted**, on headphones and
  on a phone speaker.
- Worth checking by ear: whether the birds, frogs and cicadas sound natural or electronic; whether the raid reads as
  feet rather than rain or static; whether claw ticks and cricket kicks are too sharp or the dense patter tiring;
  whether the score is subtle enough; and whether the cut and dissolve feel smooth.
- The nest hum sits mostly below 300 Hz, with a murmur to about 550 Hz. A phone speaker will lose much of it.
- This is cinematic sound design: real ants are far quieter than this.

## Files
`army-ants.html` (deliverable) · `army-ants.mp4` (silent) · `army-ants-sound.mp4` (with sound) · `stills/` (4 frames
taken from the MP4) · `src/` (modules that `build.mjs` joins into the HTML) · `audio/` (sound source, cue data, WAV,
plots and verification report) · `tools/` (build, capture and test scripts) · `work/` (render log)
