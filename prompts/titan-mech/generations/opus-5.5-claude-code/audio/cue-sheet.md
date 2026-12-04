# Titan Mech Walk: cue sheet

Every sound in `titan-mech.mp4` is a Lumina SFX render. There is no music, no voice, and nothing synthesised in ffmpeg.

**Timing.** Times are film seconds (frame = t x 60). They come from the film's own event log: `window.getEventLog()` in `?render=1` mode, saved as `capture/events.json`. The camera distance at each event comes from `capture/audio-delays.mjs`, saved as `capture/audio-delays.json`.

**Sound travel.** World sounds arrive `d/340` s after the visible event. This is the same rule the renderer uses for the delayed camera shake. Examples:
- the near footfall, 10 m from the lens, arrives +0.030 s;
- the side-tracking footfalls, 73-85 m away, arrive +0.21-0.25 s;
- the hero-ridge footfall, 203 m away, arrives +0.60 s, together with its delayed shake.

The one editorial exception is the hero vent blast at 14.20 s. It sits on picture (+0.08 s) because its physical arrival (+0.60 s) would leave only 0.2 s of it before the last frame.

**Perspective.**
- Cockpit (11-13 s): the exterior wind is low-passed at 350 Hz by a Lumina `muffle` envelope, and the thunder is ducked 9 dB. The footfall is heard through the hull (a muffled design plus a chain rattle in the cabin).
- Distant cues use Lumina `--distance`/`distance` macros and outdoor spaces. Dock cues use `hallway` reflections.

## Cues (placement in the ffmpeg mix)

| t (s) | On screen | Lumina id(s) | Render | Mix |
|---|---|---|---|---|
| 0.000 | dry-dock room tone, transformer hum, crane drives | `wind-through-open-hangar-loop + energy-blade-hum-loop + mobile-crane-hydraulic-tension-hold-loop` | `audio/renders/dock-bed.wav` | +1 dB, pan 0 |
| 0.000 | welding arcs + spark showers on the assembly gantries | `electrical-arc-loop + spark-shower-across-steel-grating x3` | `audio/renders/welding.wav` | -14 dB, pan 0.105 |
| 0.050 | dock crane warning buzzer as the assembly starts | `factory-crane-warning-single-close-buzzer` | `audio/renders/crane-buzzer.wav` | -13 dB, pan -0.21 |
| 0.130 | weld arc strike @0.07 | `electrical-arc-snap` | `audio/renders/arc-snap.wav` | -12 dB, pan -0.221 |
| 0.438 | floor clamp jaws slam shut on the feet @0.380 | `heavy-metal-door-slam + blacksmith-anvil-strike + truck-air-brake-release` | `audio/renders/clamp-slam.wav` | +4 dB, pan -0.029 |
| 0.546 | deck clamp bolts home @0.480 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan -0.097 |
| 0.560 | deck clamp bolts home @0.510 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan 0.104 |
| 0.603 | deck clamp bolts home @0.540 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan 0.059 |
| 0.623 | deck clamp bolts home @0.570 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan -0.074 |
| 0.706 | floor clamp jaws slam shut on the feet @0.620 | `heavy-metal-door-slam + blacksmith-anvil-strike + truck-air-brake-release` | `audio/renders/clamp-slam.wav` | +4 dB, pan 0.15 |
| 0.812 | deck clamp bolts home @0.720 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan 0.095 |
| 0.830 | deck clamp bolts home @0.750 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan 0.248 |
| 0.872 | deck clamp bolts home @0.780 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan 0.201 |
| 0.889 | deck clamp bolts home @0.810 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -5 dB, pan 0.136 |
| 0.984 | leg/hip coupling locks + steam @0.920 | `heavy-metal-door-slam + car-central-lock + truck-air-brake-release` | `audio/renders/couple-lock.wav` | -1 dB, pan -0.038 |
| 1.083 | weld arc strike @0.98 | `electrical-arc-snap` | `audio/renders/arc-snap.wav` | -12 dB, pan 0.105 |
| 1.150 | leg/hip coupling locks + steam @1.060 | `heavy-metal-door-slam + car-central-lock + truck-air-brake-release` | `audio/renders/couple-lock.wav` | -1 dB, pan 0.146 |
| 1.583 | weld arc strike @1.52 | `electrical-arc-snap` | `audio/renders/arc-snap.wav` | -12 dB, pan -0.021 |
| 1.699 | leg/hip coupling locks + steam @1.620 | `heavy-metal-door-slam + car-central-lock + truck-air-brake-release` | `audio/renders/couple-lock.wav` | -3 dB, pan -0.045 |
| 1.719 | leg/hip coupling locks + steam @1.620 | `heavy-metal-door-slam + car-central-lock + truck-air-brake-release` | `audio/renders/couple-lock.wav` | -3 dB, pan 0.13 |
| 1.749 | hip actuators pressurise @1.660 | `mobile-crane-hydraulic-tension-hold-loop + soft-servo-work-arm-connects` | `audio/renders/hydraulic-rise.wav` | +5 dB, pan 0.05 |
| 2.093 | weld arc strike @2.00 | `electrical-arc-snap` | `audio/renders/arc-snap.wav` | -12 dB, pan -0.196 |
| 2.542 | weld arc strike @2.46 | `electrical-arc-snap` | `audio/renders/arc-snap.wav` | -12 dB, pan -0.081 |
| 3.116 | torso lowered onto hips @3.000 | `steel-tunnel-liner-hard-impact-and-scatter + heavy-metal-door-slam + supersonic-boom-through-a-hangar-wall + train-air-brake-at-a-stop` | `audio/renders/torso-drop.wav` | +2 dB, pan 0.02 |
| 3.150 | weld arc strike @3.00 | `electrical-arc-snap` | `audio/renders/arc-snap.wav` | -12 dB, pan 0.067 |
| 3.166 | impact wrenches run the waist-ring bolts @3.040 | `broken-relay-chatters-then-dies + ratchet-at-workbench-loose-return-stroke + heavy-truck-pneumatic-brake-seat` | `audio/renders/impact-wrench.wav` | +2 dB, pan 0.008 |
| 3.166 | waist ring clamp @3.040 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan 0.008 |
| 3.210 | waist ring clamp @3.085 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan 0.05 |
| 3.250 | waist ring clamp @3.130 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan 0.075 |
| 3.288 | waist ring clamp @3.175 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan 0.069 |
| 3.329 | waist ring clamp @3.220 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan 0.029 |
| 3.376 | waist ring clamp @3.265 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan -0.02 |
| 3.428 | waist ring clamp @3.310 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan -0.044 |
| 3.481 | waist ring clamp @3.355 | `car-central-lock` | `audio/renders/bolt-clunk.wav` | -3 dB, pan -0.031 |
| 3.642 | arm lock @3.520 | `heavy-metal-door-slam + car-central-lock + truck-air-brake-release` | `audio/renders/couple-lock.wav` | 0 dB, pan -0.118 |
| 3.867 | arm lock @3.720 | `heavy-metal-door-slam + car-central-lock + truck-air-brake-release` | `audio/renders/couple-lock.wav` | 0 dB, pan 0.11 |
| 4.447 | head lock + steam @4.300 | `heavy-metal-door-slam + car-central-lock + truck-air-brake-release` | `audio/renders/couple-lock.wav` | +1 dB, pan -0.019 |
| 4.613 | visor lights @4.450, running lights 4.62, floods contactor 4.72 | `capacitor-charge-up + power-core-spool-up + car-central-lock + energy-blade-hum-loop` | `audio/renders/power-up.wav` | -2 dB, pan -0.045 |
| 4.987 | exhaust stacks vent @4.850 | `truck-air-brake-release + plasma-vent-hiss` | `audio/renders/vent-steam.wav` | -4 dB, pan 0.043 |
| 5.000 | pocket doors grinding open + door warning pulse | `jet-interior-takeoff-rumble + industrial-warning-pulse-loop + chain-pulled-slowly-through-a-ring` | `audio/renders/door-rumble.wav` | -4 dB, pan 0 |
| 5.000 | ash-plain wind (muffled by the canopy 11-13 s) | `slow-wind-gusts-loop + rapid-wind-gusts-loop` | `audio/renders/ext-wind.wav` | -16 dB, pan 0, automated |
| 5.697 | footfall on dock apron @5.621 | `heavy-metal-door-slam + distant-blast-roll + dust-fallout` | `audio/renders/foot-concrete.wav` | +1 dB, pan 0.139 |
| 5.777 | leg chains and cable looms rattle on impact @5.621 | `chain-rattle-short` | `audio/renders/chain-rattle.wav` | -9 dB, pan 0.139 |
| 6.051 | knee/ankle servos lift foot @5.958 | `soft-servo-work-arm-connects` | `audio/renders/servo-step.wav` | -7 dB, pan -0.297 |
| 6.101 | chains swing as the foot lifts @5.958 | `chain-rattle-short` | `audio/renders/chain-rattle.wav` | -12 dB, pan -0.297 |
| 7.072 | NEAR footfall: crater + shockwave @7.042 | `deep-quarry-explosion-rock-slap + cinematic-c4-pressure-front + heavy-metal-door-slam + debris-falling-after-a-distant-blast` | `audio/renders/foot-near.wav` | +7 dB, pan -0.003 |
| 7.072 | near footfall metal contact @7.042 | `heavy-metal-door-slam + distant-blast-roll + dust-fallout` | `audio/renders/foot-concrete.wav` | +3 dB, pan -0.003 |
| 7.152 | leg chains and cable looms rattle on impact @7.042 | `chain-rattle-short` | `audio/renders/chain-rattle.wav` | -9 dB, pan -0.003 |
| 7.192 | rock spray @7.042 | `dust-burst-from-a-broken-wall` | `audio/renders/rock-spray.wav` | 0 dB, pan -0.003 |
| 7.455 | knee/ankle servos lift foot @7.379 | `soft-servo-work-arm-connects` | `audio/renders/servo-step.wav` | -7 dB, pan -0.149 |
| 7.505 | chains swing as the foot lifts @7.379 | `chain-rattle-short` | `audio/renders/chain-rattle.wav` | -12 dB, pan -0.149 |
| 8.300 | distant rolling thunder under the storm ceiling | `distant-rolling-thunder` | `audio/renders/thunder-roll.wav` | -13 dB, pan -0.28, automated |
| 8.360 | footfall on basalt slope @8.146 | `deep-quarry-explosion-rock-slap + heavy-metal-door-slam + debris-falling-after-a-distant-blast` | `audio/renders/foot-rock.wav` | +4 dB, pan 0.02 |
| 8.440 | leg chains and cable looms rattle on impact @8.146 | `chain-rattle-short` | `audio/renders/chain-rattle.wav` | -16 dB, pan 0.02 |
| 8.735 | knee/ankle servos lift foot @8.483 | `soft-servo-work-arm-connects` | `audio/renders/servo-step.wav` | -13 dB, pan 0.071 |
| 9.817 | footfall on basalt slope @9.567 | `deep-quarry-explosion-rock-slap + heavy-metal-door-slam + debris-falling-after-a-distant-blast` | `audio/renders/foot-rock.wav` | +4 dB, pan 0.003 |
| 9.897 | leg chains and cable looms rattle on impact @9.567 | `chain-rattle-short` | `audio/renders/chain-rattle.wav` | -16 dB, pan 0.003 |
| 10.126 | knee/ankle servos lift foot @9.904 | `soft-servo-work-arm-connects` | `audio/renders/servo-step.wav` | -13 dB, pan 0.091 |
| 11.000 | cockpit reactor hum + hydraulic whine | `energy-blade-hum-loop + mobile-crane-hydraulic-tension-hold-loop` | `audio/renders/cockpit-bed.wav` | -6 dB, pan 0, trim 2s |
| 11.030 | instrument chirp on the cut into the cockpit | `amber-guidance-console-connects` | `audio/renders/cockpit-chirp.wav` | -5 dB, pan 0.175 |
| 11.206 | footfall on basalt slope @10.988 | `deep-quarry-explosion-rock-slap + heavy-metal-door-slam + debris-falling-after-a-distant-blast` | `audio/renders/foot-rock.wav` | +4 dB, pan 0.018 |
| 11.286 | leg chains and cable looms rattle on impact @10.988 | `chain-rattle-short` | `audio/renders/chain-rattle.wav` | -16 dB, pan 0.018 |
| 11.450 | instrument relay ticks as the gait display updates | `interior-indicator-three-ticks` | `audio/renders/instrument-ticks.wav` | 0 dB, pan 0.245 |
| 11.457 | knee/ankle servos lift foot @11.325 | `soft-servo-work-arm-connects` | `audio/renders/servo-step.wav` | -9 dB, pan 0 |
| 12.000 | panel switch clicks over in the cabin | `dashboard-ignition-accessory-click` | `audio/renders/cockpit-switch.wav` | -2 dB, pan -0.21 |
| 12.533 | footfall heard inside the cockpit @12.408 | `heavy-metal-door-slam + distant-blast-roll + chain-pulled-slowly-through-a-ring` | `audio/renders/foot-cabin.wav` | +3 dB, pan 0 |
| 12.583 | load advisory beeps after impact @12.408 | `panel-advisory-warning-two-hardware-beeps` | `audio/renders/cockpit-advisory.wav` | +1 dB, pan 0.14 |
| 12.883 | knee/ankle servos lift foot @12.746 | `soft-servo-work-arm-connects` | `audio/renders/servo-step.wav` | -9 dB, pan 0 |
| 13.000 | thunder rolls over the ridge on the cut to the wide hero | `thunder-isolated-rolling-strike` | `audio/renders/thunder-strike-far.wav` | -8 dB, pan 0.35 |
| 14.280 | hero vent blast @14.200 (placed on picture) | `truck-air-brake-release + plasma-vent-hiss + train-air-brake-at-a-stop` | `audio/renders/hero-vent.wav` | 0 dB, pan -0.025 |
| 14.635 | distant footfall on the ridge @14.037 | `distant-blast-roll + deep-quarry-explosion-rock-slap` | `audio/renders/foot-far.wav` | -4 dB, pan 0.022 |

## Lumina render commands (run from `<lumina-sfx>`)

- **arc-snap** (`electrical-arc-snap`)
  ```
  node scripts/remix.mjs electrical-arc-snap --id arc-snap --space hallway --wetness 0.4 --distance 0.3 --format wav --dest <this folder>\audio\renders
  ```
- **bolt-clunk** (`car-central-lock`)
  ```
  node scripts/remix.mjs car-central-lock --id bolt-clunk --pitchShift=-7 --size 0.8 --space hallway --wetness 0.35 --format wav --dest <this folder>\audio\renders
  ```
- **chain-rattle** (`chain-rattle-short`)
  ```
  node scripts/remix.mjs chain-rattle-short --id chain-rattle --pitchShift=-5 --size 0.8 --space outdoor_open --wetness 0.25 --format wav --dest <this folder>\audio\renders
  ```
- **clamp-slam** (`heavy-metal-door-slam + blacksmith-anvil-strike + truck-air-brake-release`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\clamp-slam.json --format wav --dest <this folder>\audio\renders
  ```
- **cockpit-advisory** (`panel-advisory-warning-two-hardware-beeps`)
  ```
  node scripts/remix.mjs panel-advisory-warning-two-hardware-beeps --id cockpit-advisory --space small_room --wetness 0.1 --format wav --dest <this folder>\audio\renders
  ```
- **cockpit-bed** (`energy-blade-hum-loop + mobile-crane-hydraulic-tension-hold-loop`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\cockpit-bed.json --format wav --dest <this folder>\audio\renders
  ```
- **cockpit-chirp** (`amber-guidance-console-connects`)
  ```
  node scripts/remix.mjs amber-guidance-console-connects --id cockpit-chirp --space small_room --wetness 0.1 --format wav --dest <this folder>\audio\renders
  ```
- **cockpit-switch** (`dashboard-ignition-accessory-click`)
  ```
  node scripts/remix.mjs dashboard-ignition-accessory-click --id cockpit-switch --space small_room --wetness 0.1 --format wav --dest <this folder>\audio\renders
  ```
- **couple-lock** (`heavy-metal-door-slam + car-central-lock + truck-air-brake-release`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\couple-lock.json --format wav --dest <this folder>\audio\renders
  ```
- **crane-buzzer** (`factory-crane-warning-single-close-buzzer`)
  ```
  node scripts/remix.mjs factory-crane-warning-single-close-buzzer --id crane-buzzer --space hallway --wetness 0.5 --distance 0.4 --format wav --dest <this folder>\audio\renders
  ```
- **dock-bed** (`wind-through-open-hangar-loop + energy-blade-hum-loop + mobile-crane-hydraulic-tension-hold-loop`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\dock-bed.json --format wav --dest <this folder>\audio\renders
  ```
- **door-rumble** (`jet-interior-takeoff-rumble + industrial-warning-pulse-loop + chain-pulled-slowly-through-a-ring`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\door-rumble.json --format wav --dest <this folder>\audio\renders
  ```
- **ext-wind** (`slow-wind-gusts-loop + rapid-wind-gusts-loop`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\ext-wind.json --format wav --dest <this folder>\audio\renders
  ```
- **foot-cabin** (`heavy-metal-door-slam + distant-blast-roll + chain-pulled-slowly-through-a-ring`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\foot-cabin.json --format wav --dest <this folder>\audio\renders
  ```
- **foot-concrete** (`heavy-metal-door-slam + distant-blast-roll + dust-fallout`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\foot-concrete.json --format wav --dest <this folder>\audio\renders
  ```
- **foot-far** (`distant-blast-roll + deep-quarry-explosion-rock-slap`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\foot-far.json --format wav --dest <this folder>\audio\renders
  ```
- **foot-near** (`deep-quarry-explosion-rock-slap + cinematic-c4-pressure-front + heavy-metal-door-slam + debris-falling-after-a-distant-blast`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\foot-near.json --format wav --dest <this folder>\audio\renders
  ```
- **foot-rock** (`deep-quarry-explosion-rock-slap + heavy-metal-door-slam + debris-falling-after-a-distant-blast`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\foot-rock.json --format wav --dest <this folder>\audio\renders
  ```
- **hero-vent** (`truck-air-brake-release + plasma-vent-hiss + train-air-brake-at-a-stop`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\hero-vent.json --format wav --dest <this folder>\audio\renders
  ```
- **hydraulic-rise** (`mobile-crane-hydraulic-tension-hold-loop + soft-servo-work-arm-connects`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\hydraulic-rise.json --format wav --dest <this folder>\audio\renders
  ```
- **impact-wrench** (`broken-relay-chatters-then-dies + ratchet-at-workbench-loose-return-stroke + heavy-truck-pneumatic-brake-seat`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\impact-wrench.json --format wav --dest <this folder>\audio\renders
  ```
- **instrument-ticks** (`interior-indicator-three-ticks`)
  ```
  node scripts/remix.mjs interior-indicator-three-ticks --id instrument-ticks --space small_room --wetness 0.1 --format wav --dest <this folder>\audio\renders
  ```
- **power-up** (`capacitor-charge-up + power-core-spool-up + car-central-lock + energy-blade-hum-loop`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\power-up.json --format wav --dest <this folder>\audio\renders
  ```
- **rock-spray** (`dust-burst-from-a-broken-wall`)
  ```
  node scripts/remix.mjs dust-burst-from-a-broken-wall --id rock-spray --size 0.9 --space outdoor_open --wetness 0.2 --format wav --dest <this folder>\audio\renders
  ```
- **servo-step** (`soft-servo-work-arm-connects`)
  ```
  node scripts/remix.mjs soft-servo-work-arm-connects --id servo-step --pitchShift=-8 --size 0.8 --space outdoor_open --wetness 0.3 --format wav --dest <this folder>\audio\renders
  ```
- **thunder-roll** (`distant-rolling-thunder`)
  ```
  node scripts/remix.mjs distant-rolling-thunder --id thunder-roll --distance 0.5 --space outdoor_open --wetness 0.4 --format wav --dest <this folder>\audio\renders
  ```
- **thunder-strike-far** (`thunder-isolated-rolling-strike`)
  ```
  node scripts/remix.mjs thunder-isolated-rolling-strike --id thunder-strike-far --distance 0.7 --space outdoor_open --wetness 0.5 --format wav --dest <this folder>\audio\renders
  ```
- **torso-drop** (`steel-tunnel-liner-hard-impact-and-scatter + heavy-metal-door-slam + supersonic-boom-through-a-hangar-wall + train-air-brake-at-a-stop`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\torso-drop.json --format wav --dest <this folder>\audio\renders
  ```
- **vent-steam** (`truck-air-brake-release + plasma-vent-hiss`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\vent-steam.json --format wav --dest <this folder>\audio\renders
  ```
- **welding** (`electrical-arc-loop + spark-shower-across-steel-grating x3`)
  ```
  node scripts/remix.mjs --spec <this folder>\audio\design\welding.json --format wav --dest <this folder>\audio\renders
  ```

All 30 renders passed Lumina QA (`"pass": true`). The design JSONs are in `audio/design/`.

## Mix and master (ffmpeg)

The mix is built by `node capture/build-mix.mjs`:
1. Each stem is resampled to 48 kHz and panned with constant power.
2. Beds get a 14 ms Haas offset for width.
3. Each stem gets its volume in dB, then `adelay` to its cue time, then optional volume automation.
4. Everything is summed with `amix normalize=0`, high-passed at 24 Hz, faded 30 ms in and 0.4 s out, and trimmed or padded to exactly 15.000 s.

The full premix filtergraph is in `audio/filtergraph.txt`. The exact premix command is in `audio/cue-list.json` → `premixCommand`.

Master (exact command):
```
ffmpeg -y -hide_banner -loglevel error -i <this folder>\audio\titan-premix.wav -af "volume=0.30dB,aresample=192000,alimiter=limit=0.8318:attack=1:release=60:level=disabled:asc=1,aresample=48000:resampler=soxr,atrim=0:15,apad=whole_dur=15" -ar 48000 -ac 2 -c:a pcm_s24le <this folder>\audio\titan-mix.wav
```
The gain is computed to reach -16 LUFS. The limiter runs at 192 kHz (4x oversampled) so inter-sample peaks stay under -1 dBTP.

| | Integrated | True peak | LRA |
|---|---|---|---|
| Premix | -16.3 LUFS | -1.3 dBTP | 4.9 LU |
| Master `audio/titan-mix.wav` (48 kHz / 24-bit stereo, 720000 samples) | -16 LUFS | -1.6 dBTP | 4.9 LU |

Mux: `sh capture/mux.sh` (video stream copy, AAC-LC 256 kb/s 48 kHz stereo, `-t 15`, `+faststart`).

## Sync check

`capture/checks/sync-check.png` is generated by `node capture/sync-check.mjs`. It shows:
- a 1 fps thumbnail strip of the final MP4;
- a `showwavespic` of its AAC track;
- a tick at every cue time above. Red ticks are footfalls, amber are clamps, locks and impacts, cyan are steam, power, servo and UI, and green are beds. A 0.5 s ruler runs along the bottom.

Every red and amber tick sits on the leading edge of its transient.
