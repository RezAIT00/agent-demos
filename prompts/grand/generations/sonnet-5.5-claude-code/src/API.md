# Spine API (piano, score, time, physics, camera path)

Owned by the spine helper. Plain ES modules, no DOM, no wall clock, no `Math.random`.
Everything runs in Node and in the esbuild bundle. `three` is never imported here: anything that needs it takes `THREE` as an argument.

STATUS: implemented and checked by `node tools/spine-check.mjs`. This file describes what is there.

## Units and axes
- World unit = 1 mm of piano = 1 citizen metre. Right handed, Y up.
- X: bass(-) to treble(+). Z: key fronts at 0, tail toward -Z (about -2740). Pianist at +Z facing -Z.
- y = 0 is the soundboard plain. Plain strings y about 30, bass strings about 48 (they cross above), key tops y = -160, stage floor y = -870, audience floor y = -1900.
- Physics inside `scale.js` is SI (m, kg, N). Everything in `layout`, `kinematics` and string displacement is world units (mm).
- `tau` = piano real time, s (0 = the first hammer first touches its string). `t` = film time, 0..50 s.

## One call
```js
import { createPiano } from './physics/index.js';
const piano = createPiano();                 // film: score loaded, sympathy precomputed
const piano = createPiano({ live: true });   // live page: empty performance, you add events
piano.layout  piano.score  piano.time  piano.performance
piano.physics       // PianoModel
piano.kinematics    // Kinematics
piano.createStringState(THREE, { modes: 64 })
```
These are the module-contract `ctx` fields `layout, score, time, physics, kinematics, stringState`. The harness already calls `kinematics.update(tau)` and `stringState.update(tau)` before your `update(state)`.

## core/
- `rng.js`: `rng(name)` -> callable `r()` with `.next() .range(a,b) .int(n) .pick(arr) .sign() .normal()`; `hashString(s)`, `hash01(...parts)`.
- `interp.js`: `pchip(points)`, `clamp, lerp, smoothstep, smootherstep`.
- `constants.js`: `FPS 60, DURATION 50, FRAMES 3000, MM 1, NOTE_COUNT 88, A4 440`.

## piano-data/scale.js
`NOTES[88]` (index = note - 1; note 1 = A0, 40 = C4, 56 = E5): `{ note, midi, name, strings, wound, gauge, L, d, dWrap, dOuter, F, mu, T, Z, f0, f1, B, cents, strikeRatio, hammer:{mass,K,p}, damped, section, src }`.
`SCALE_SUMMARY`, `noteByName(name)`, `noteName(n)`, `isWound(n)`, `LAST_DAMPER_NOTE` (71).

## piano-data/layout.js
Exports `layout` (and `buildLayout()`, `restPoint(stringId, s)`, `hammerPoint`, `hammerAngleForGap`, `bellyZ`, `soundboardY`, `strikeX(n)`, `stringAngle(n)`) and the constants `STRIKE_Z -560, BLOW 45, LETOFF 1.8, CHECK_GAP 14, KEY_DIP 10, DAMPER_LIFT 5, UNA_CORDA_SHIFT 3.8, UNISON_SPACING, STRING_Y, FLOOR_Y, AUDIENCE_Y, KEY_TOP_Y, NOTE_PITCH, SECTION_GAPS, CASE_THICKNESS, CASE_TOP_Y 82, CASE_BOTTOM_Y -232`.
Points are `[x,y,z]`; plan outlines are `[x,z]`.

- `strikeZ`
- `strings[236]`: `{ id, note, k, count, wound, radius, coreRadius, L, agraffe, bridge, hitch, duplex, pin, dir, strikeS, strike, offset, section }`. `s` runs 0 (agraffe/capo) to 1 (bridge).
- `notes[88]`: `{ note, name, stringIds, strikeX, strike, agraffe, bridge, dir, dirPlan, perp, angle, L, radius, hammer, damper|null, keyIndex }`
  - `hammer = { note, pivot, yaw, shank, rise, width, length, restAngle, strikeAngle: 0, colour }`. Hammer space: origin at the flange pivot, head at `(0, rise, -shank)`, three.js `rotation.set(angle, yaw, 0, 'YXZ')`; `hammerPoint(hammer, angle, shiftX, local)` gives the world point. At `angle = 0` the crown meets the string underside.
  - `damper = { note, s, length, width, height, felt, restBottom, center, dir, yaw, lift, wireTop, wireBottom }` (add `kinematics.damperLift[note-1]` to y).
- `keys[88]`: `{ note, midi, name, white, x, width, zFront, zBack, yTop, height, pivotZ, dip }`
- `bridges.long` (notes 21-88) and `bridges.bass` (1-20): `{ path, width, pins:[{pos, lean, radius, height, stringId}], stringY, notes }` (path y = underside of the strings).
- `capo { path, radius }`, `agraffes[52] { note, base, center, radius, yaw, eyes }`, `tuningPins[236] { stringId, base, top, radius, coilY }`
- `plate { topY, bottomY, pinblock{topY,bottomY}, pinField[[x,z]], sideRail{outer,inner,topY,bottomY}, hitchRails[2]{path,width,topY,bottomY}, struts[4]{points[2],width,topY,bottomY}, holes[{x,z,r}], bolts[{pos,radius}] }`
- `case { outline, inner, thickness, topY, bottomY, fallboard, cheeks, keybed, musicDesk }`
- `soundboard { outline, grain, thickness, y(x,z), bellyZ(x), ribs[{a,b,width,depth,crown}] }`
- `lid { hingeX, hingeY, angle (rad), outline (closed, plan), thickness, flap, prop{base,top,radius}, point(x,z,depth) }` (hinge axis parallel to Z at x = -780).
- `pedals[3] { name, x, pivot, pad, width, length, travel }`, `lyre { posts, box }`, `bench { center, size, topY }`, `floor { stageY, audienceY, stageEdgeX }`, `legs[3] { top, bottom, radius }`
- `crossings[379] { upper, lower, sUpper, sLower, x, z, yUpper, yLower }` (bass over tenor).

## score/
- `score.js`: `score = { bpm, beat, bar, key, meter, notes[], heroNote, encoreIndex, pedals{sustain[], soft[], sostenuto[]}, sections{hero,theme,echo,pedal,top,crescendo,fermata,ending,encore: [tau0,tau1]}, tauChord, tauNextPhrase, tauEncore, tauLastRelease }`.
  Note: `{ id, note, midi, name, hand:'R'|'L', finger, dyn, vel (m/s at the string), tau, off, bar, encore? }`. Also `checkPlayability()`.
- `time.js`: `tau(t)`, `rate(t)` (dtau/dt; 1 = real time, 0.001 = 1000x slow), `lnRate`, `slowFactor`, `filmTime(tau)`, `frameOfTau(tau)`, `time` (the same as one object), `TAU_AT_ZERO`, `SLOW_OPEN, SLOW_HELD, RAMP_UP, DIP, RAMP_DOWN, NEXT_PHRASE_T`. Defined outside 0..50 (rate held).

Film clock: real time from 4.0 s; echo (soft pedal) about 14-18; sustain pedal 18-23.6; top-treble figure 23.6-25.5; crescendo to the ff chord at 27.3; 300x slow 30.15-34.65 (C2 completes one cycle); real time again at 36.0; last chord dies by about 41; nothing moves 45-48; the encore hammer touches at 49.47.

## physics/
- `strings.js`, `PianoModel`:
  - `modalState(tau, out?, modes = 64)` -> Float32Array `[stringId*modes + (n-1)]`, mm. `u(s) = sum_n q_n sin(n pi s)`, positive = up. Includes hammer contact, coupling, dampers, sympathy.
  - `noteState(note, tau, modes)` -> one array per string of the note; `displacement(stringId, s, tau)` mm.
  - `modes(note)` -> `{ n, f, alpha, damperAlpha, detuneCents, coupling }`.
  - `damperClock(note)` -> `.engaged(tau)` 1 on the string, 0 clear.
  - live: `addStrike(note, vel, tau, { off })`, `release(note, tau)`, `setPedal('sustain'|'soft'|'sostenuto', 0..1, tau)`. To make a key press start now, strike at `tau = now + touchTime(vel)` (`touchTime` from `kinematics.js`). Live velocities are stepped to 0.25 m/s and long-dead strikes are forgotten. (`sostenuto` moves the pedal only.)
  - `bridgeSignal({ tau0, tau1, sampleRate, groups, maxFreq })` -> `{ sampleRate, tau0, length, groups:[{ x, force: Float32Array }] }`, newtons, piano real time.
- `kinematics.js`, `Kinematics`:
  - `update(tau)` fills `keyDip[88]` (mm at the key front, 0..10), `hammerAngle[88]` (rad, for the pose above), `hammerGap[88]` (mm, crown relative to the string underside: -45 rest, 0 touching, positive bows it), `damperLift[88]` (mm, 0..5), `shiftX` (mm, una corda: add to hammer x and key x), `pedal {sustain, soft, sostenuto}` 0..1.
  - getters `keyDipAt(note,tau)`, `hammerGapAt`, `damperLiftAt`, `pedalAt(name,tau)`, `shiftAt(tau)`; `events` sorted by tau, `{ type: keyStart|strike|keyBed|backcheck|keyRelease|damperUp|damperDown|pedalDown|pedalUp, tau, note?, vel?, pedal? }`.
- `gpu.js`: `createStringState(THREE, physics, layout, { modes })` -> `{ modes, data, modeTexture, geomTexture, uniforms, glsl, update(tau) }`.
  GLSL (vertex or fragment): `vec3 stringPoint(float id, float s)`, `void stringFrame(float id, float s, out vec3 p, out vec3 tangent)`, `float stringDisp(float id, float s)`, `vec3 stringRest(float id, float s)`, `float stringRadius(float id)`, `float stringCoreRadius(float id)` (0 for plain wire). Add `state.uniforms` to the material and put `state.glsl` before your code. Working example: `realStrings()` in `render/testscene.js`.

## Audio: signals in real time
```js
const bridge = piano.physics.bridgeSignal({ tau0: -0.2, tau1: piano.time.tau(50) + 0.05,
  sampleRate: 48000, groups: 8, maxFreq: 12000 });
```
Radiate and filter in the tau domain, then read at `tau(t)` for each output sample (`i = (tau(t) - bridge.tau0) * sampleRate`, cubic interpolation). That is exact varispeed: only tau changes pitch.
- Loop: the soundtrack at t = 0 continues from t = 50 because both read the same touch of the same hammer; add nothing that is not a function of tau (or periodic in t).
- The bridge starts to move one wave transit after the touch (long in film time at 1000x). That is physics.
- Top-octave force is about 12 dB under the middle register.
- Action noise times: `piano.kinematics.events`; film time = `piano.time.filmTime(tau)`.

## film/storyboard.js
`keyframes[] = { t, position, target, focalLength, fNumber, lensScale, focus }`, `cameraAt(t)` -> `{ t, position, target, focus, focalLength, fNumber, lensScale, focusDistance }` (smooth, periodic over 50 s; focusDistance is along the view axis), `SENSOR {width 28.8, height 36}` mm, `verticalFov(focalLength)`, `apertureDiameter(frame)` = `focalLength / fNumber * lensScale / 1000` world units, `landmarks { name: { position, radius, window:[t0,t1], note } }`.
`lensScale` 1 = a citizen-sized camera (deep focus in the city); 1000 = a real camera in the hall.
The keys are a first pass for a director to refine.
