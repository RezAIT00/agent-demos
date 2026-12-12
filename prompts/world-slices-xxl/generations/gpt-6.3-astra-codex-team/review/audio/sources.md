# The Great Turn | Two in the Glass

This revision replaces the earlier score and effects in `src/sound.js`. Everything is generated in JavaScript, including the ambiences and contact noises. There are no recordings, sample libraries, downloaded instruments, speech or network assets. The writing follows the supplied `brief/02-the-great-turn.md`, the camera and local animation timings in this project.

## What to listen for

The expansion joint plays D–A–E–F♯, dropping a fourth, climbing a fifth and stepping up. The train plays it first at 0.042 s with unequal intervals of 0.3125, 0.6667 and 0.5625 s. The bowed phrase enters above the paddies at 12.29. The harbour cables play it from 60.72. The principal and sympathetic wires sound at 66.21 and 66.49. The high A returns at 131.31, with the Paris violin approaching from below at 132.02 and playing the phrase from 135.02.

The A passage moves from D major toward an unresolved dominant. The eight parts separate across the image from 76 seconds, over the lower sound of moving rock. A B♭ sonority carries the fan toward the eclipse. The last instrument has released by 98. The first exhalation is at 99.39, the surface closes from 100.49 and the underwater voices begin at 101.11. A single viola introduces the new dawn at 103.92. The B passage returns through the minor subdominant, then a minor tonic and suspended dominant resolve to D in Venice.

At 186.448 and 187.098 the train supplies D and A. The calf's second, smaller exhalation supplies E and F♯ at 188.485 and 189.655. The fingertip is heard from 188.07. The eye lands at 191.58 and the finger releases at 191.63. The final six seconds avoid a new orchestral entrance. The portrait score has its own train pickup, six-second separation, eclipse and window, with shot changes at 6, 12 and 18 seconds. Its tones, impulses and decays are rendered at native speed.

## Local cues

| Place | Near action or return |
| --- | --- |
| Japan | Hollow drain, egret entering and leaving the paddy, wire and passing viaduct |
| Egypt | Loose sail, sudden load, skiff slap, enclosed leak under the two keels |
| Iceland | Surf opens up, spray falls overhead, darker water behind the falls, pressure pulse |
| Brazil | Wet tyre, rooftop net at 38.146, cable tower at 39.29, lift catch at 42.765 |
| USA | Uneven hoof pairs, bridle, raft splash at 47.58 and two opposed sheets of water |
| India | Cloth, petal ripple at 54.48, successive stair reflections and the first drop |
| Australia | A passing boat, fender impact at 63.607, two differently tuned cables |
| Kenya | Layered hoofbeats, calf slip, recovery, muted impacts in the gallery, balloon burner |
| Canada | Propeller crossing, orca breaths, water and the other side of the same stampede |
| France | Viaduct joints, tyres, the A string and the saucer touching down at 135.20 |
| Mexico | Pole and hull, a drop in the cenote and a rising bank of wingbeats |
| Peru | Narrow channel, stone reflections, distant rail and short bird calls |
| China | Tram bell and wheels, vinyl awning, splash and ferry wake |
| Indonesia | A sticking gate, flowing water, disturbed ducks |
| Norway | Capstan teeth, rope tension, ice, then the two Egyptian chamber cues in reverse |
| Italy | The opening bell upright, wakes and the return to the enclosed train |

## Method and tests

The synthesizer uses a seeded xorshift generator, pressure-dependent wavetable spectra, detuned courses, delayed vibrato and filtered bow noise. Struck objects have separately decaying inharmonic modes. Noise beds use shaped turbulence, droplets use pitch sweeps, and sticky glass combines pitched friction with short irregular impulses. Timed early reflections distinguish the carriage, concrete bridge, stone chamber and canyon. A damped four-path feedback reverb carries the distant field. The final stage removes DC and controls stereo peaks with linked gain ramps over 4 ms blocks.

The following results are preflight measurements from Node 24.19.0 and FFmpeg loudnorm. The AAC rehearsal uses the mux script's encoder and bitrates, carried over ADTS in memory. Final WAV and MP4 measurements belong to the actual capture run.

| Mix | Frames per channel at 48 kHz | Float PCM LUFS / dBTP | AAC rehearsal LUFS / dBTP | PCM LRA |
| --- | ---: | ---: | ---: | ---: |
| 192 s wide | 9,216,000 | −14.00 / −2.58 | −14.02 / −2.54 | 4.7 LU |
| 24 s portrait | 1,152,000 | −14.05 / −2.59 | −14.05 / −2.57 | 6.1 LU |

The raw and minified workers produced bit-identical PCM. The capture test exercised the real local WebSocket receiver and independent Node workers in wide, portrait, portrait, wide order. The hashes matched both the meter run and the fresh-worker repeat. The most recent direct renders took 2.41 and 0.28 seconds. Stereo energy differed by 0.10 and 0.17 dB between channels. `meters.json` preserves raw SHA-256 values and one-second RMS readings.

Run from the project root with these commands.

```powershell
node review/audio/test.mjs --repeat --aac --check --report
node review/audio/test-capture.mjs
node review/audio/test-live.mjs
```

The first command uses the production worker source with Node stand-ins for Blob and AudioBuffer, then meters PCM and a temporary in-memory AAC encode. The second uses Node worker threads with the same byte transport as `audio.mjs`. The third uses three.js matrices, real generated sounds and a recording stand-in for WebAudio automation parameters. No graphics renderer or build is launched. No master audio files are written by these tests.

## Integration and limits

See `integration.md` for the controls hook and capture order. The 27 optional exploration loops use a smaller 24 kHz mono bank, with orientation, distance, filtering, moving blade anchors, near-train speed and cabin detection calculated in real time. Their motion is approximate. They repeat local events and do not solve room acoustics or trace an occlusion ray per object. The 48 kHz stereo film mix uses authored pan and perspective curves timed to the camera. These tests do not replace listening in the finished scene or metering the final mux. The controls hook, rebuilt page and final encodes are owned by the parent.
