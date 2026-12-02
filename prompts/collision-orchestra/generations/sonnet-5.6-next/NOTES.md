# Brass Orrery: a machine orchestra where every note is a collision

A 45 s performance film in one self-contained three.js page. Steel balls leave aimed launch tubes,
fly, and strike tuned instruments. The soundtrack is synthesised **only from the collisions the physics
simulation detects**. `synth.js` never imports or reads the score.

## Deliverables

| file | what it is |
|---|---|
| `orchestra.html` | the page: live and interactive when opened, plus `window.renderAt(t)` and `window.renderAudio()` |
| `orchestra.wav` | `renderAudio()` exported: 48 kHz, stereo, 24-bit, 2,160,000 samples |
| `orchestra.mp4` | 2,700 frames from `renderAt()` of that same file, 1920x1080, 60 fps, with the WAV as AAC |
| `stills/` | 8 frames taken from the finished MP4 |
| `score_vs_collisions.png` | the score against the collisions that actually happened, plus timing offsets |
| `qa/` | logs and measurements behind every number below (`collision_log.json`, `audio_checks.json`, spectrograms, review sheets) |
| `src/`, `tools/` | readable source of the page, the build script, the render script and the checks |

## The machine

- **Turret.** 24 launch tubes on a ring that rotates, up to 2.3 rad/s in the build. Each tube swivels
  (±22.5°), tilts, recoils and puffs air. The ball is visible in the slotted barrel and accelerates down
  it. The muzzle velocity includes the ring's tangential velocity. A separate **gong cannon** on the
  collar fires the heavy ball (62 mm radius, 7.84 kg).
- **Closed loop, 213 balls** (212 of 28 mm radius and 0.722 kg, plus the heavy one):
  hopper → feed pipe → barrel → flight → catch net → return rail → sump → chain elevator
  (about 11 buckets/s) → dump chute → hopper. The same 213 balls exist from the 4 s pre-roll to the last
  frame. The hopper never held fewer than 55 balls before the 38 s mark.
- **70 tuned elements:**
  - 15 rosewood marimba bars. Lengths come from free-beam theory with a tuning-arch factor (D4 37.2 cm
    to D6 18.6 cm), each over a quarter-wave resonator (27.3 cm to 5.4 cm).
  - 6 tuned toms (F2 to D3), snare, kick, hi-hat and 2 crash cymbals.
  - 8 tubular bells on cords and a 12-string zither.
  - An 8-tongue steel tongue drum and a 1.6 m gong.
  - A 15-bar spiral glockenspiel staircase (D7 down to D5) fed by a catch cup and an escapement gate.

## The piece

96 BPM, D minor, 18 bars, so every section boundary of the brief falls on a bar line:

| time | section |
|---|---|
| 0-5 s | bell call and motif |
| 5-15 s | marimba theme over a tom bass line (Dm B♭ F C) |
| 15-30 s | full groove |
| 30-37.5 s | build, ending in a half-beat of silence |
| 37.5 s | climax: the gong and 15 other voices at once |
| 40-45 s | resolution on bells, ending on one soft D |

There are **356 notes from 328 launches**. Two are **bounce chains**: one ball plays 15 notes down the
staircase at 20.000-24.375 s, and a second ball repeats the run through the build at 31.250-35.625 s.

## Physics (`src/physics.js`, `src/machine.js`)

- **Integrator.** A deterministic **2400 Hz** fixed step, with **8 sub-steps (19.2 kHz)** whenever a
  ball is near or inside a compliant contact. Forces are gravity, quadratic drag, Magnus force and
  spin decay.
- **Contacts.** Velocity-dependent restitution and Coulomb friction coupled to spin, with per-material
  values.
- **Tuned surfaces** are spring-damper contacts. The damping ratio comes from the restitution, and the
  contact time shrinks as speed^-1/5. A 0.72 kg ball on a tensioned head acts like roughly a 10 kN/m
  spring. In the run, drumheads give 17-27 mm over 17-26 ms, which is what you see in the macros.

| material | e | μ | contact time (at 2.5 m/s) |
|---|---|---|---|
| rosewood | 0.56 | 0.22 | 2.8 ms |
| glockenspiel steel | 0.66 | 0.16 | 1.6 ms |
| tom / snare / kick head | 0.62 / 0.56 / 0.40 | 0.30 / 0.28 / 0.35 | 23 / 19 / 27 ms |
| cymbal / bell / tongue / gong | 0.52 / 0.50 / 0.50 / 0.40 | 0.15 / 0.14 / 0.20 / 0.20 | 2.2 / 1.8 / 3.0 / 7.5 ms |
| netting / brass / drum shell | 0.08 / 0.55 / 0.42 | 0.42 / 0.18 / 0.30 | impulse |

- **Bells, cymbals and gong** are two-axis pendulums. They receive the equal and opposite contact force,
  using the two-body effective mass at the strike point, and swing freely (solved exactly) between hits.
  A later note therefore lands on a target that is still moving. The largest swing anywhere is about 14°.
- **Strings** give a grazing pluck impulse as the ball passes through the zither plane.
- **Catch nets** are curved bowl surfaces that soak up energy. **Return rails** are rolling
  bead-on-a-wire dynamics (5/7 g along the slope, rolling resistance, bend losses) with knocks between
  balls on the same rail. The **hopper and sump piles** use spring-damper sphere contacts. Balls in
  flight collide with each other.

## Launch solving (`src/solver.js`)

Notes are solved in time order, and everything is solved when the page loads. No launch parameter is
stored in the file. For each note:

1. **Candidates.** Strike points and flight times are ranked by how closely they give the impact speed
   the score's dynamic asks for.
2. **Inverse ballistics.** Solve the muzzle fixed point (the muzzle moves with the aim) and pick a free
   tube.
3. **Correction against the simulation.** Fly it with the real integrator (drag, Magnus, ring rotation)
   and correct the velocity until the miss is under 2 µm.
4. **Proof by full collision run.** The run must pass all of these:
   - the first contact is the intended element within 0.6 ms;
   - nothing but netting is touched afterwards;
   - the ball reaches a net throat and stays off the rim;
   - it keeps clear of every committed trajectory (sampled at 300 Hz);
   - bell, cymbal and gong state comes from all earlier hits.

   328 launches took 486 trial runs, about 2 s in the browser.

**Staircase.** The physics builds it. For each beat, a Newton iteration finds the bar's tilt that sends
the ball over the next waypoint exactly one beat later, and the next bar is placed where the ball then
is. The turret lobs a ball into the catch cup, and the escapement releases it so it leaves the lip on
time. The second run leaves the same lip in the same state exactly 27,000 steps later, so it repeats
the first exactly; a trial run confirms this.

**Why there are no other chains.** The code includes a two-note chain solver (Newton on strike point
and flight time), but I could not use it. I probed 12 instrument pairs on a grid of strike points and
flight times. Because the incoming arcs carry so much horizontal speed, the rebound came back down well
clear of the second target: for the tongue-drum pairs, 0.5-0.9 m from the intended tongue. Snare →
hi-hat came closest (about 0.24 m from the hi-hat's centre, just off its 0.17 m radius), but moving the
hi-hat there would have put it in the path of every other snare rebound.

## Sound (`src/synth.js`)

Every voice is driven by one logged collision: its time (sub-sample), impact speed and strike position.
Impact speed sets loudness and, through a Hertzian force-pulse spectrum, brightness. Strike position
sets the balance between modes.

- **Marimba and glockenspiel:** free-free beam modes, excited according to the beam mode shape at the
  strike point. Rosewood is tuned 1 : 3.99 : 9.2, with a resonator that swells in; steel uses
  1 : 2.756 : 5.404 : 8.933.
- **Tubular bells:** free-tube partials proportional to (2n+1)², with beating pairs. The pitch you hear
  is the virtual strike note under modes 4-6.
- **Tongue drum:** tuned fundamental and octave, plus a body resonance.
- **Drums:** ideal-membrane modes weighted by the Bessel shape J_m at the strike radius, a tension
  pitch glide, snare-wire noise that slaps in step with the head, and a falling-pitch kick.
- **Strings:** Karplus-Strong with all-pass fine tuning, a triangular pluck at the contact point and
  speed-dependent brightness.
- **Cymbals:** about 90-130 modes from Chladni's plate law, late-blooming highs and a noise wash.
- **Gong:** a tuned boss, 300 dense partials in beating pairs (the slow shimmer), and highs that build
  up over about a second.
- **The machine** (all from the simulation): pneumatic thumps scaled by muzzle speed, rolling noise
  that follows each ball's recorded rail speed with rail-tie ticks, hopper and sump clacks from the
  pile contacts, chain ticks, net thuds, the escapement and ball-to-ball clicks. 7,363 voices in all.
- **Stereo and hall:** equal-power pan and distance gain from the **film camera**, glided across cuts.
  The hall is my own 8-line feedback delay network (all-pass diffusion, early reflections, RT60 about
  2.35 s low and 1.15 s high).
- **Master:** my own BS.1770 loudness measurement targets -16 LUFS, followed by a 4x-oversampled
  look-ahead true-peak limiter at -1.45 dBTP (largest gain reduction 5.1 dB).

The acoustic force pulse is deliberately shorter than the mechanical compliance: 0.5 ms for steel on
rosewood, against 2.8 ms in the 2400 Hz contact model. The softer value is what the mechanics can
resolve and what the eye sees. Using it for the audio would have low-passed the bars at a few hundred
hertz.

**Live and offline share the same code.** The live page plays the same voice functions through Web
Audio, panned each frame to whatever camera you are using. Its hall is a convolver loaded with an
impulse response produced by the same delay network.

## Film and rendering (`src/film.js`, `src/scene.js`, `src/post.js`)

- **Film:** 23 shots, **every cut on a beat** (0.625 s grid), real time throughout. The follow-cameras
  track recorded ball paths.
- **Look:** a hand-written HDR pipeline:
  - 4x MSAA plus 1.5x supersampling;
  - ray-marched spotlight haze that samples the shadow maps;
  - depth of field, bloom, ACES, vignette and grain seeded by frame number.
- **Reactions** are pure functions of time computed from the collision log:
  - drumheads wrap the ball to the simulated depth, then ring;
  - bars sag, then flex;
  - cymbals, bells and gong swing on the physics pendulums with ripple waves on top;
  - strings are pushed aside, then blur into a standing wave;
  - every hit gets a glint and a ripple of light across the struck surface;
  - drumheads lift dust, tubes puff, and the gong answers with a lens flare.

## Pure code

- **Only external dependency:** `three@0.170.0` from jsdelivr through an import map (core plus the
  `RoundedBoxGeometry` and `BufferGeometryUtils` addons).
- **Nothing loaded or embedded:** no image, audio, video, model, HDRI or font files; no data URIs or
  base64; no physics or audio libraries.
- **Generated at load:** every texture is painted on a canvas from seeded noise, the studio environment
  map is rendered from a procedural scene and pre-filtered, every mesh is built from `layout.js`, and
  every sound is computed.
- **No stored data:** launches, trajectories and stair-bar poses are never saved. The written-in
  numbers are the score, the machine's design dimensions and material values, and textbook constants
  (13 Bessel zeros, 8 beam eigenvalues, the BS.1770 K-weighting coefficients).
- **Audit of the final HTML:** the only URLs are the two jsdelivr ones. It has no `data:` URI,
  `base64`/`atob`, asset loader, `fetch`, `Math.random` or `Date.now`, no string over 200 opaque
  characters, and no numeric literal array of 60 or more entries.
- `tools/` uses playwright-core, ffmpeg and Python (numpy, matplotlib, Pillow) **only to render and
  measure**. Nothing they produce goes into the page.

## Render commands

```bash
cd tools
npm install                       # playwright-core 1.49.1 (three 0.170.0 is here only for reference)
node build.mjs                    # src/*.js -> ../orchestra.html
node render.mjs                   # -> ../orchestra.wav, ../orchestra.mp4, ../qa/collision_log.json
node qa_motion.mjs && node qa_mesh.mjs && node qa_determinism.mjs && node qa_stress.mjs && node qa_interactive.mjs
node qa_pendulum.mjs && node qa_feed_overlaps.mjs   # swing angles; where the hidden overlaps are
bash verify_final.sh   # ffprobe, loudness, A/V sync, audio and picture timing, spectrograms, plot, stills
```

`render.mjs` serves the page on a random 4xxxx port and drives the installed Edge headless with
`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu`. It aborts if the
WebGL renderer is software. It reads every frame back with `gl.readPixels` and pipes raw RGBA into:

```bash
ffmpeg -f rawvideo -pix_fmt rgba -s 1920x1080 -r 60 -i - -i orchestra.wav \
  -vf vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p \
  -c:v libx264 -profile:v high -preset slow -crf 17 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 \
  -c:a aac -b:a 320k -ar 48000 -ac 2 -t 45 -movflags +faststart orchestra.mp4
```

## Checks

### Physics against the score (`score_vs_collisions.png`)

| check | result |
|---|---|
| notes struck by the correct element | **356 / 356** |
| worst \|collision time − score time\| | **0.124 ms** (mean 0.0009 ms) |
| unscored hits on tuned surfaces | **0** |
| failed launches / lost balls | 0 / 0 |

### Audio onsets against collision times, measured on the WAV

| detector | result |
|---|---|
| linear prediction (order 64, fitted to the 40 ms before each strike; onset = first sample it cannot predict) | 146 of 158 strike instants detectable: **worst 2.60 ms**, 99% within 0.96 ms, median 0.15 ms |
| amplitude threshold, on strikes that start out of relative quiet | 161 strikes: worst 2.12 ms, median 0.15 ms |
| the same linear-prediction detector on the AAC audio decoded from the MP4 | 144 of 158: worst 2.60 ms, 99% within 0.96 ms, median 0.15 ms |

The worst case is the soft low tongue-drum note at 42.19 s, whose voice has a 2.5 ms raised-cosine
attack. The 12 undetected instants are masked by louder sound still ringing. Their voices are still
placed from the same sample-accurate event times. I first tried a matched filter and rejected it: on a
sustained tone it locks onto neighbouring cycles, so its apparent 15 ms "errors" were just the edge of
its search window.

### Pitch: measured fundamental against the intended note (cents)

| note | intended Hz | in the full mix | solo voice |
|---|---|---|---|
| tubular bell A4 (strike note, from partial 2x) | 440.00 | -0.24 | -0.24 |
| tubular bell D5 (same method) | 587.33 | -0.23 | -0.18 |
| tongue drum D4 | 293.66 | +0.88 | +0.02 |
| tongue drum A3 | 220.00 | -0.02 | -0.04 |
| marimba D5 / F5 / A5 | 587.33 / 698.46 / 880.00 | +0.42 / -0.03 / +0.03 | 0.00 |
| marimba B♭5 / C6 | 932.33 / 1046.50 | +0.12 / -0.15 | 0.00 |
| tom D3 / B♭2 / F2 | 146.83 / 116.54 / 87.31 | +5.35 / -12.24 / +15.28 | 0.00 |
| zither A4 / C5 | 440.00 / 523.25 | -0.21 / -0.50 | -0.22 / -0.21 |
| staircase D7 / D6 / D5 | 2349.32 / 1174.66 / 587.33 | -0.02 / -0.06 / +0.23 | 0.00 |
| gong D2 (boss) | 73.42 | -2.69 | -9.95 |

The toms read worse in the mix because their short, low notes give coarse spectral resolution while
kicks and other toms are ringing. The gong's boss is two deliberately beating partials, so a short
window reads between them.

### Soundtrack health (`orchestra.wav`)

| check | result |
|---|---|
| integrated loudness / true peak (ffmpeg `ebur128`) | **-16.0 LUFS / -1.4 dBTP** |
| sample peak / clipped samples | -1.45 dBFS / 0 |
| DC offset | below 5·10⁻⁵ |
| clicks | 12 outlier sample steps, all on the attack of a logged collision; none elsewhere |
| silence | below -70 dBFS only in the final fade (44.75-45.0 s); quietest window before that is -68 dBFS at 0.95 s, before the first note |
| `renderAudio()` determinism | a fresh second synthesis is bit-identical (SHA-256) |

Spectrograms of all six sections are in `qa/spectrograms/`. They show the melody, the tom bass line and
the drum pattern separately, the staircase as a descending diagonal, the accelerating snare roll, the
gap before 37.5 s and the gong's sustain.

### Do balls cheat?

| check (every ball, whole film) | result |
|---|---|
| teleports or pops (480 Hz samples) | none; the fastest ball anywhere moves 6.98 m/s |
| free balls sunk into any collider beyond its simulated give | none |
| free-flight samples inside **rendered** static geometry, decoration included (47,299 samples against 392,504 triangles; muzzle zone and below net height excluded) | **0** |
| balls overlapping by more than 6 mm anywhere outside the hopper bowl and turret housing (120 Hz) | none |
| overlaps that do exist | only inside the hopper bowl pile and the opaque turret housing, where feeds converge (see limitations) |

### Frame determinism

- `qa_determinism.mjs` renders 24 instants as the first calls on a fresh page, again after 200 random
  frames, and again in reverse order on a second page load. All were pixel-identical.
- A stress test repeats 13 instants 8 times each and compares both the raw half-float scene buffer and
  the final frame: **0 differing pixels**.
- `render.mjs` runs a 7-instant, 3-order check before every capture. It passed on the delivery render.

Getting there took real fixes, and these checks are what found them:

- A drumhead stayed faintly tinted after its first hit.
- Overlapping transparent blending inside the multisampled half-float target was **not bit-reproducible**
  on this GPU. It changed a few pixels between identical calls, first from the dust and later,
  intermittently, from the impact glints. Every transparent layer (dust, glints, streaks, string ghosts,
  lens flare) is now drawn in a single-sample pass after the MSAA resolve, depth-tested by hand.

(The renderer also needed the pendulums' full history: evaluating only the latest kick made bells swing
wildly in the past.)

### Finished video (`tools/verify_final.sh`)

| check | result |
|---|---|
| video stream | H.264 High, yuv420p, BT.709, 1920x1080, 60 fps, **2,700 frames**, 45.000 s, 13.6 Mb/s, CRF 17, `moov` before `mdat` |
| audio stream | AAC-LC, 48 kHz stereo, 45.000 s; encoded with `-b:a 320k`, which ffmpeg's encoder averaged to 305 kb/s |
| file size | 78,205,965 bytes |
| loudness / true peak of the muxed audio | **-16.0 LUFS / -1.1 dBTP** (WAV: -16.0 / -1.4) |
| sync of the muxed audio with the WAV (cross-correlation, 5 windows from start to end) | **0 samples** everywhere, r ≥ 0.9999 |
| `orchestra.html` hash before the render and after it | identical; rebuilding from `src/` also reproduces it byte for byte |

**Picture against collisions**, read from the MP4's pixels at each projected contact point (164
strikes on screen and away from cuts):

- **100** light up on exactly the first frame at or after the collision.
- **51** show no clear brightness step (small, bright or covered background).
- **13** brightened one frame earlier, so I cropped each one (`qa/video_sync_early_cases.png`). In 10,
  the incoming ball's own highlight enters the crop, and the struck surface lights only on the impact
  frame. In 3, a blurred foreground object or passing ball covers the spot. None shows an effect before
  its collision, and the code only draws effects for collisions already logged at that time.

**Worst offset between audio onsets and the visible impact:** across 92 strikes measurable both ways,
the first lit frame comes between -0.2 and **+16.58 ms** after the audio onset (mean 7.1 ms; the worst
is tom B♭2 at 33.75 s). That is the 60 fps frame grid: the picture can only change every 16.7 ms.
Against the physics collision itself, the audio is within 2.60 ms.

### Interactive mode (`qa_interactive.mjs`, real mouse and keyboard)

- The hint shows on load and goes once sound starts.
- The first click starts Web Audio (the live master peaked at 0.57, with signal present).
- Clicking a drum fires a ball at it.
- **70/70 instruments** can be played on demand.
- Dragging orbits, the wheel zooms, and R restarts.
- About 55 fps at 1280x720 in headless Edge; no page errors.

### Looking at it

I reviewed rendered frames repeatedly while building, ending with every quarter-second of the finished
MP4 (`qa/sheet_dense_*.png`). That caught:

- a zither beam filling the lens at the start of the marimba shot (5.0 s), and again at the end of the
  ball-height weave (29.75 s); both camera paths were moved;
- a staircase feed chute with nothing visibly holding it up;
- bells floating above their frame;
- shells under the drumheads that balls struck through;
- a see-through seam under each head;
- spiral rail turns too close for a ball to pass, and rails doubling back on themselves;
- a sump ball launched at 140 m/s;
- a flat, black gong;
- a milky blue haze;
- an opening shot that never showed the first bell being struck.

One weak spot remains: the macro at 17.5 s holds on an empty drumhead for 0.6 s before its strike at
18.125 s. `stills/` and `qa/final_frames/` come from the finished MP4.

## Honest limitations

- **I never heard it.** Every claim about the sound comes from measurement and spectrograms.
- **Not everything is full rigid-body physics.** Rails are a one-dimensional rolling constraint, not 3D
  contact with two tubes. The hopper and sump are sphere piles without spin. The feed pipe, barrel
  travel, escapement gate, elevator buckets and dump chute are continuous scripted paths. Free flight
  and every note-making contact are fully simulated.
- **Hidden overlaps.** While a ball is drawn from the hopper pile to the outlet, it can pass through its
  neighbours for about 0.1 s, and feed paths merge inside the opaque turret hub.
- **Few bounce chains.** There are only the two staircase runs, and they use the same bars (see "Why
  there are no other chains").
- **Exaggerated vibration.** Bar, head, string and cymbal vibration is drawn at 10-30 Hz because the
  real audio-rate motion is invisible at 60 fps, and bar flex is exaggerated to a few millimetres.
  Drumhead compression under the ball uses the simulated depth.
- **Contacts shorter than a frame.** Metal and wood contacts last 1.5-8 ms, so most frames show the ball
  just before or just after touching them. The glint and ripple carry those hits.
- **The gong cannon fires once.** The heavy ball rolls home to its own cup rather than riding the
  elevator.
- **Interactive balls are separate.** A ball you fire runs on the same integrator against the machine,
  but it does not collide with the film's balls or change the film's pendulum state (its swing is added
  visually). After riding home it merges into the sump. If no clean shot into a net exists at that
  moment, the ball is allowed to bounce on after its strike.
- **Loading** takes about 11-17 s on an RTX 3090 machine (solve, 49 s of simulation including pre-roll
  and tail, scene build and voice synthesis). A slower machine will take longer.
- **Reproducibility** is verified on this GPU, driver and Edge. Another GPU may round differently.
- **Pan and reflections.** `renderAudio()` pans to the film camera; the quiet rolling-noise bed in free
  orbit is panned in three zones. Ball reflections come from a procedural studio environment, not
  ray-traced reflections of the machine.

## Build time

Wall clock from **2026-11-30 23:28 to 2026-12-01 01:43** (local, UTC-6): about
**2 h 15 min**. That includes several full or partial 2,700-frame renders. I threw
earlier ones away after finding order-dependent frames, the missing second bounce chain and the blocked
camera shots.
