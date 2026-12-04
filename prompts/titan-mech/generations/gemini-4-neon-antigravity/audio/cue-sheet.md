# Titan Mech Walk — Audio Cue Sheet

Every sound in `titan-mech.mp4` is rendered offline via **Lumina SFX** (`<lumina-sfx>\scripts\remix.mjs`, real foley catalog only — zero synthesized tones, zero ffmpeg noise/sine generators, zero music, zero vocals) and mixed to exact `15.000 s` 48 kHz stereo at **-16 LUFS** integrated / **<= -1.0 dBTP** true peak.

- **Total cue placements**: 85
- **Unique rendered Lumina stems**: 47
- **Unique Lumina catalog IDs used**: 38
- **Final WAV verification**: duration `15.000000 s`, `48000 Hz` stereo, integrated `-16.39 LUFS`, true peak `-1.79 dBTP`, LRA `9.00 LU`.

## Timeline Cue Table

| Visual Time (s) | Audio Arrival (s) | Delay (ms) | Stem ID | Lumina Catalog ID | Gain / Pan | On-Screen Event |
|---:|---:|---:|---|---|---|----|
| 0.000 | 0.000 | 0 | `bed-hangar-wind` | `wind-through-open-hangar-loop` | -11.0 dB / C | Act 1–2 Dry dock cavernous wind & hangar room tone (fades out as mech exits doors) |
| 0.000 | 0.000 | 0 | `bed-dock-hydraulic` | `mobile-crane-hydraulic-tension-hold-loop` | -14.0 dB / L15 | Act 1 Overhead gantry crane & assembly-bay hydraulic hold tension |
| 4.700 | 4.700 | 0 | `bed-canyon-wind` | `narrow-sandstone-canyon-by-day-loop` | -9.0 dB / C | Act 2–3 Volcanic plain exterior wind rushing in through parting blast doors |
| 11.000 | 10.980 | 0 | `bed-canyon-wind` | `narrow-sandstone-canyon-by-day-loop` | -24.0 dB / C | Act 4 Exterior volcanic wind heavily muffled through armored cockpit glass |
| 11.000 | 10.970 | 0 | `bed-cockpit-reactor` | `energy-blade-hum-loop` | -9.0 dB / C | Act 4 Pressurized cockpit interior: deep reactor core hum |
| 11.000 | 10.970 | 0 | `bed-cockpit-turbine` | `light-jet-taxi-thrust-loop` | -15.0 dB / R12 | Act 4 Cockpit interior: avionics ventilation & distant dorsal turbine drone |
| 13.000 | 12.970 | 0 | `bed-canyon-wind` | `narrow-sandstone-canyon-by-day-loop` | -8.0 dB / C | Act 5 Exterior volcanic ridge wind across open basalt basin |
| 0.000 | 0.000 | 0 | `crane-lower-foot` | `tractor-hydraulic-lift-lowering` | -3.0 dB / L22 | Gantry crane lowers 4-toed left foot onto wet steel assembly pad |
| 0.417 | 0.417 | 0 | `slam-foot-deck` | `heavy-metal-door-slam` | +2.0 dB / L22 | Left foot slams onto dry-dock steel deck (asm_foot_slam) |
| 0.417 | 0.417 | 0 | `sub-dock-impact` | `deep-industrial-blast` | -3.0 dB / C | Sub-bass deck shockwave reverberating through dry-dock concrete |
| 0.420 | 0.430 | +10 | `sparks-grating` | `spark-shower-across-steel-grating` | -6.0 dB / L28 | Steel contact spark shower spraying across wet dock grating |
| 0.420 | 0.455 | +35 | `clamp-latch-heavy` | `heavy-cabinet-closes-on-a-latch` | -3.0 dB / L18 | Ankle deck-lock clamps snap shut over left foot |
| 0.420 | 0.470 | +50 | `steam-dock-burst` | `truck-air-brake-release` | -6.0 dB / L15 | Pneumatic brake & steam purge around newly seated left foot |
| 0.620 | 0.620 | 0 | `hyd-legs-rise` | `tractor-hydraulic-lift-raising` | -4.0 dB / C | Hydraulic leg pistons pressurize and lift lower-leg frames into alignment |
| 0.850 | 0.850 | 0 | `bolt-clamp-lock` | `habitat-airlock-bolt-retracting` | -1.0 dB / L32 | Lower leg armor collar bolts drive home (asm_leg_clamps) |
| 0.850 | 0.880 | +30 | `impact-wrench-bolt` | `arcade-kill-confirm-ratchet-double-click` | -2.0 dB / L25 | Pneumatic torque-ratchet double-click securing left shin armor |
| 1.150 | 1.150 | 0 | `bolt-clamp-lock` | `habitat-airlock-bolt-retracting` | -1.0 dB / R32 | Upper thigh armor clamps lock onto right leg frame |
| 1.150 | 1.180 | +30 | `clamp-latch-heavy` | `heavy-cabinet-closes-on-a-latch` | -4.0 dB / R28 | Secondary knee armor latch snaps closed |
| 1.450 | 1.450 | 0 | `slam-foot-deck` | `heavy-metal-door-slam` | +1.0 dB / C | Pelvis block drops onto hip trunnions (asm_pelvis_lock) |
| 1.450 | 1.450 | 0 | `sub-dock-impact` | `deep-industrial-blast` | -4.0 dB / C | Deep structural thud as pelvis seats on twin leg frames |
| 1.450 | 1.500 | +50 | `pump-whine-connect` | `coolant-pump-bank-connects` | -2.0 dB / C | Hip hydraulic manifold couples and pressurizes |
| 1.450 | 1.520 | +70 | `steam-vent-hiss` | `plasma-vent-hiss` | -5.0 dB / R18 | Pressurized steam hiss venting from waist ring |
| 2.250 | 2.250 | 0 | `sub-dock-impact` | `deep-industrial-blast` | +0.0 dB / C | Torso hull slams onto waist slewing ring (asm_torso_lock) |
| 2.250 | 2.250 | 0 | `slam-foot-deck` | `heavy-metal-door-slam` | +2.0 dB / C | Massive steel-on-steel waist ring impact |
| 2.250 | 2.265 | +15 | `weld-arc-snap` | `electrical-arc-snap` | -5.0 dB / L35 | Perimeter welder arc ignition around waist clamps |
| 2.250 | 2.280 | +30 | `weld-arc-cascade` | `electrical-arc-loop` | -7.0 dB / R30 | Sustained welding spark shower cascading down torso glacis |
| 2.250 | 2.310 | +60 | `steam-dock-burst` | `truck-air-brake-release` | -6.0 dB / C | Dorsal manifold steam blast on torso seating |
| 2.380 | 2.380 | 0 | `bolt-clamp-lock` | `habitat-airlock-bolt-retracting` | -1.0 dB / L32 | Waist slewing-ring clamp cascade (left bank locking) |
| 2.520 | 2.520 | 0 | `impact-wrench-bolt` | `arcade-kill-confirm-ratchet-double-click` | -1.0 dB / R32 | Waist slewing-ring clamp cascade (right bank torque-lock) |
| 2.680 | 2.680 | 0 | `servo-arm-move` | `soft-servo-work-arm-connects` | -3.0 dB / L45 | Motorized left assembly rail swings 3-claw left arm into shoulder mount |
| 2.950 | 2.950 | 0 | `slam-arm-l` | `heavy-metal-door-slam` | +1.0 dB / L48 | Left arm locks into shoulder trunnion (asm_arm_L_lock) |
| 2.950 | 2.965 | +15 | `sparks-grating` | `spark-shower-across-steel-grating` | -8.0 dB / L45 | Shoulder lock spark burst (left arm) |
| 2.950 | 2.990 | +40 | `impact-wrench-bolt` | `arcade-kill-confirm-ratchet-double-click` | -3.0 dB / L45 | Left shoulder locking pin ratchet confirmation |
| 3.000 | 3.000 | 0 | `servo-arm-move` | `soft-servo-work-arm-connects` | -3.0 dB / R45 | Motorized right assembly rail drives right arm into shoulder socket |
| 3.250 | 3.250 | 0 | `slam-arm-r` | `heavy-metal-door-slam` | +1.0 dB / R48 | Right arm locks into shoulder trunnion (asm_arm_R_lock) |
| 3.250 | 3.265 | +15 | `weld-arc-snap` | `electrical-arc-snap` | -6.0 dB / R45 | Right shoulder arc-weld tack & spark flash |
| 3.250 | 3.290 | +40 | `bolt-clamp-lock` | `habitat-airlock-bolt-retracting` | -2.0 dB / R45 | Right shoulder collar locking bolt engagement |
| 3.680 | 3.680 | 0 | `pump-whine-connect` | `coolant-pump-bank-connects` | -4.0 dB / C | Overhead gantry lowers armored cockpit head module toward neck collar |
| 3.950 | 3.950 | 0 | `clamp-latch-heavy` | `heavy-cabinet-closes-on-a-latch` | +0.0 dB / C | Sensor head & cockpit module seats into neck collar (asm_head_lock) |
| 3.950 | 3.980 | +30 | `bolt-clamp-lock` | `habitat-airlock-bolt-retracting` | -1.0 dB / C | Neck gimbal security bolts engage |
| 3.950 | 4.010 | +60 | `steam-vent-hiss` | `plasma-vent-hiss` | -5.0 dB / C | Collar seal pressure equalization hiss |
| 4.350 | 4.350 | 0 | `visor-turbine-up` | `interceptor-turbofan-turbine-spool-to-takeoff` | -2.0 dB / C | Visor ignites cyan & dorsal fusion-turbine spools up to idle power (visor_ignite) |
| 4.350 | 4.352 | +2 | `weld-arc-snap` | `electrical-arc-snap` | -8.0 dB / C | High-voltage relay snap as cockpit optics power on |
| 4.550 | 4.550 | 0 | `clamp-latch-heavy` | `heavy-cabinet-closes-on-a-latch` | -4.0 dB / L35 | Left chest floodlight pod contactor snaps on (floodlights_doors_open) |
| 4.680 | 4.680 | 0 | `clamp-latch-heavy` | `heavy-cabinet-closes-on-a-latch` | -4.0 dB / R35 | Right chest floodlight pod contactor snaps on |
| 4.550 | 4.560 | +10 | `blast-doors-open` | `electric-metro-door-slides-open` | +2.0 dB / C | Colossal dry-dock steel blast doors groan & slide apart into concrete pockets |
| 5.380 | 5.380 | 0 | `hyd-leg-swing-close` | `tractor-hydraulic-lift-lowering` | -5.0 dB / R20 | Right leg hydraulic stride lifting across dry-dock threshold |
| 5.800 | 5.905 | +105 | `step-dock-exit` | `heavy-metal-door-slam` | +1.0 dB / R22 | First stride foot_R plants at dock exit (~36m -> +105ms acoustic arrival) |
| 5.800 | 5.905 | +105 | `sub-dock-impact` | `deep-industrial-blast` | -5.0 dB / R10 | Dock-threshold low-frequency concrete resonance on foot_R strike |
| 5.800 | 5.930 | +130 | `chain-rattle-close` | `chain-rattle-short` | -9.0 dB / R25 | Braided leg hoses & armor rattle plates clanking on first exit step |
| 6.200 | 6.200 | 0 | `hyd-leg-swing-close` | `tractor-hydraulic-lift-lowering` | -2.0 dB / L25 | Colossal left leg swings downward right above ground-level camera |
| 6.250 | 6.250 | 0 | `chain-drag-close` | `chain-pulled-slowly-through-a-ring` | -10.0 dB / L30 | Heavy hydraulic hoses & anchor chains shifting under left leg weight |
| 6.758 | 6.793 | +35 | `step-close-boom` | `cinematic-c4-pressure-front` | +3.5 dB / L10 | MONEY SHOT foot_L slams basalt ~12m from lens (+35ms arrival): seismic pressure front |
| 6.758 | 6.793 | +35 | `step-close-rock` | `deep-quarry-explosion-rock-slap` | +2.0 dB / L22 | Volcanic basalt slab fracturing into 4-toe crater beneath foot_L |
| 6.758 | 6.815 | +57 | `chain-rattle-close` | `chain-rattle-short` | -7.0 dB / L25 | Leg armor rattle plates & hydraulic hoses snapping under 2,000-ton shock |
| 6.758 | 6.795 | +37 | `shockwave-gust` | `narrow-sandstone-canyon-gust-peaks-over-camera` | -4.0 dB / C | Radial dust & gravel shockwave gust sweeping straight past camera lens |
| 6.758 | 6.830 | +72 | `debris-rain-close` | `concrete-stair-tower-blast-followed-by-falling-debris` | -2.0 dB / L10 | Ejected basalt boulders & gravel raining onto volcanic plain around lens |
| 6.758 | 6.920 | +162 | `dirt-fall-close` | `soft-earth-explosion-heavy-dirt-fall` | -4.0 dB / R18 | Pulverized volcanic ash & rock grit settling after foot_L blast |
| 7.340 | 7.340 | 0 | `hyd-leg-swing-close` | `tractor-hydraulic-lift-lowering` | -3.0 dB / R25 | Right leg massive pistons cycling forward for second exterior stride |
| 7.400 | 7.400 | 0 | `chain-drag-close` | `chain-pulled-slowly-through-a-ring` | -11.0 dB / R30 | Right leg braided cable & armor tension drag |
| 7.858 | 7.890 | +32 | `step-close-boom` | `cinematic-c4-pressure-front` | +3.0 dB / R12 | Second close foot_R slam ~11m from lens (+32ms arrival): seismic pressure front |
| 7.858 | 7.890 | +32 | `step-close-rock` | `deep-quarry-explosion-rock-slap` | +1.5 dB / R24 | Volcanic crust shattering under foot_R claw pads |
| 7.858 | 7.915 | +57 | `chain-rattle-close` | `chain-rattle-short` | -8.0 dB / R28 | Heavy steel leg linkage clatter on right foot shock absorption |
| 7.858 | 7.930 | +72 | `debris-rain-close` | `concrete-stair-tower-blast-followed-by-falling-debris` | -3.0 dB / R12 | Ballistic rock chunks cascading down behind camera |
| 7.858 | 8.010 | +152 | `dirt-fall-close` | `soft-earth-explosion-heavy-dirt-fall` | -5.0 dB / L15 | Secondary ash & scree scatter following foot_R impact |
| 8.560 | 8.750 | +190 | `hyd-leg-swing-close` | `tractor-hydraulic-lift-lowering` | -7.0 dB / L15 | Distant left leg hydraulic stroke across side-tracking frame (~66m) |
| 8.958 | 9.150 | +192 | `step-mid-rock-1` | `deep-quarry-explosion-rock-slap` | +8.5 dB / L15 | Mid-distance foot_L stride (~66m -> +192ms speed-of-sound arrival) with canyon echo |
| 8.958 | 9.170 | +212 | `chain-rattle-mid` | `chain-rattle-short` | -7.0 dB / L18 | Canyon-reverbed leg armor & hose clank on foot_L stride |
| 8.958 | 9.210 | +252 | `debris-rain-mid` | `debris-falling-after-a-distant-blast` | +1.0 dB / L12 | Distant volcanic rubble cascading down crag after foot_L impact |
| 9.650 | 9.840 | +190 | `hyd-leg-swing-close` | `tractor-hydraulic-lift-lowering` | -7.0 dB / R15 | Right leg climbing onto 18-degree sloped basalt ridge shelf |
| 10.058 | 10.220 | +162 | `rock-crunch-slope` | `concrete-fountain-rim-hard-impact-and-scatter` | +0.5 dB / R20 | Sloped volcanic shelf crushing beneath articulating 4-toe right foot (+162..192ms) |
| 10.058 | 10.250 | +192 | `step-mid-rock-2` | `soft-earth-explosion-heavy-dirt-fall` | +9.0 dB / R15 | Mid-distance foot_R plant on sloped rock (~66m -> +192ms arrival) with canyon slap |
| 10.058 | 10.300 | +242 | `debris-rain-mid` | `debris-falling-after-a-distant-blast` | +0.0 dB / R18 | Sloped ridge boulders tumbling down basalt scree (cuts cleanly into Act 4 cockpit) |
| 11.060 | 11.060 | 0 | `cockpit-tick-1` | `settings-slider-knurled-index` | +4.0 dB / L30 | Cockpit lidar terrain scanner stepping tick |
| 11.158 | 11.165 | +7 | `hull-footstep-1` | `distant-impact-through-a-floor` | +9.5 dB / C | Muffled structural foot_L thump conducted up 50m chassis into cockpit seat |
| 11.158 | 11.210 | +52 | `cockpit-warn-1` | `ceiling-detector-alert-isolated-pulse` | +8.5 dB / L25 | Non-vocal cockpit SHOCK LOAD annunciator pulse |
| 11.580 | 11.580 | 0 | `cockpit-tick-2` | `soft-touch-acknowledgement` | +5.0 dB / R25 | Gyro balance horizon & foot-load telemetry relay click |
| 12.020 | 12.020 | 0 | `cockpit-tick-1` | `settings-slider-knurled-index` | +4.0 dB / L20 | Cockpit reactor thermal gauge index click |
| 12.258 | 12.265 | +7 | `hull-footstep-2` | `distant-impact-through-a-floor` | +9.5 dB / C | Muffled structural foot_R impact felt inside armored cockpit |
| 12.258 | 12.310 | +52 | `cockpit-warn-2` | `garage-door-ajar-panel-chime` | +7.5 dB / R28 | Non-vocal cockpit HYD PEAK / TERR SLOPE panel chime |
| 12.760 | 12.760 | 0 | `cockpit-tick-2` | `soft-touch-acknowledgement` | +4.5 dB / R18 | Pre-ridge vent-purge valve arming relay click |
| 13.350 | 13.590 | +240 | `ridge-steam-valve` | `truck-air-brake-release` | -1.5 dB / C | Dorsal steam purge valves snap open atop ridge (~82m -> +240ms acoustic arrival) |
| 13.358 | 13.600 | +242 | `distant-sub-rumble` | `thunder-isolated-rolling-strike` | +2.5 dB / C | Final stopping foot_L atop volcanic ridge (~82m -> +242ms delayed sub-bass shockwave!) |
| 13.350 | 13.600 | +250 | `ridge-steam-geyser` | `geyser-lifts-then-rains-back` | -2.0 dB / C | Twin roaring dorsal steam exhaust plumes backlit by low volcanic sun (+250ms arrival) |
| 13.358 | 13.680 | +322 | `distant-tail-roll` | `distant-rolling-thunder` | +0.5 dB / Stereo | Wide stereo canyon rumble tail rolling across volcanic basin to final frame |

## Unique Lumina Catalog IDs Used

- `arcade-kill-confirm-ratchet-double-click`
- `ceiling-detector-alert-isolated-pulse`
- `chain-pulled-slowly-through-a-ring`
- `chain-rattle-short`
- `cinematic-c4-pressure-front`
- `concrete-fountain-rim-hard-impact-and-scatter`
- `concrete-stair-tower-blast-followed-by-falling-debris`
- `coolant-pump-bank-connects`
- `debris-falling-after-a-distant-blast`
- `deep-industrial-blast`
- `deep-quarry-explosion-rock-slap`
- `distant-impact-through-a-floor`
- `distant-rolling-thunder`
- `electric-metro-door-slides-open`
- `electrical-arc-loop`
- `electrical-arc-snap`
- `energy-blade-hum-loop`
- `garage-door-ajar-panel-chime`
- `geyser-lifts-then-rains-back`
- `habitat-airlock-bolt-retracting`
- `heavy-cabinet-closes-on-a-latch`
- `heavy-metal-door-slam`
- `interceptor-turbofan-turbine-spool-to-takeoff`
- `light-jet-taxi-thrust-loop`
- `mobile-crane-hydraulic-tension-hold-loop`
- `narrow-sandstone-canyon-by-day-loop`
- `narrow-sandstone-canyon-gust-peaks-over-camera`
- `plasma-vent-hiss`
- `settings-slider-knurled-index`
- `soft-earth-explosion-heavy-dirt-fall`
- `soft-servo-work-arm-connects`
- `soft-touch-acknowledgement`
- `spark-shower-across-steel-grating`
- `thunder-isolated-rolling-strike`
- `tractor-hydraulic-lift-lowering`
- `tractor-hydraulic-lift-raising`
- `truck-air-brake-release`
- `wind-through-open-hangar-loop`

## Exact Lumina CLI Commands Used (Run from `<lumina-sfx>`)

```powershell
node scripts/remix.mjs wind-through-open-hangar-loop --id bed-hangar-wind --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.35 --size 0.75
node scripts/remix.mjs mobile-crane-hydraulic-tension-hold-loop --id bed-dock-hydraulic --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.3 --pitchShift=-5 --size 0.85
node scripts/remix.mjs narrow-sandstone-canyon-by-day-loop --id bed-canyon-wind --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.25 --pitchShift=-3 --size 0.8
node scripts/remix.mjs energy-blade-hum-loop --id bed-cockpit-reactor --format wav --dest <this folder>\audio\stems --space small_room --wetness 0.22 --pitchShift=-14 --size 0.95 --distance 0.35
node scripts/remix.mjs light-jet-taxi-thrust-loop --id bed-cockpit-turbine --format wav --dest <this folder>\audio\stems --space small_room --wetness 0.2 --pitchShift=-10 --distance 0.62 --size 0.9
node scripts/remix.mjs tractor-hydraulic-lift-lowering --id crane-lower-foot --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.4 --pitchShift=-6 --size 0.9
node scripts/remix.mjs heavy-metal-door-slam --id slam-foot-deck --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.38 --pitchShift=-10 --size 1.0 --punch 0.95
node scripts/remix.mjs deep-industrial-blast --id sub-dock-impact --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.35 --pitchShift=-5 --size 1.0 --punch 0.9
node scripts/remix.mjs spark-shower-across-steel-grating --id sparks-grating --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.28 --punch 0.75
node scripts/remix.mjs heavy-cabinet-closes-on-a-latch --id clamp-latch-heavy --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.22 --punch 0.92 --grit 0.4
node scripts/remix.mjs truck-air-brake-release --id steam-dock-burst --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.35 --pitchShift=-4 --size 0.85
node scripts/remix.mjs tractor-hydraulic-lift-raising --id hyd-legs-rise --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.35 --pitchShift=-7 --size 0.9
node scripts/remix.mjs habitat-airlock-bolt-retracting --id bolt-clamp-lock --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.32 --pitchShift=-6 --punch 0.88
node scripts/remix.mjs arcade-kill-confirm-ratchet-double-click --id impact-wrench-bolt --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.28 --pitchShift=-11 --punch 0.95 --grit 0.45
node scripts/remix.mjs coolant-pump-bank-connects --id pump-whine-connect --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.3 --pitchShift=-4
node scripts/remix.mjs plasma-vent-hiss --id steam-vent-hiss --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.32 --pitchShift=-4 --size 0.82
node scripts/remix.mjs electrical-arc-snap --id weld-arc-snap --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.25 --punch 0.85
node scripts/remix.mjs electrical-arc-loop --id weld-arc-cascade --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.3 --grit 0.5
node scripts/remix.mjs soft-servo-work-arm-connects --id servo-arm-move --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.32 --pitchShift=-7 --size 0.85
node scripts/remix.mjs heavy-metal-door-slam --id slam-arm-l --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.38 --pitchShift=-8 --size 0.95 --punch 0.92
node scripts/remix.mjs heavy-metal-door-slam --id slam-arm-r --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.38 --pitchShift=-7 --size 0.95 --punch 0.92
node scripts/remix.mjs interceptor-turbofan-turbine-spool-to-takeoff --id visor-turbine-up --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.35 --pitchShift=-6 --size 0.9
node scripts/remix.mjs electric-metro-door-slides-open --id blast-doors-open --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.45 --pitchShift=-14 --size 1.0 --grit 0.65
node scripts/remix.mjs tractor-hydraulic-lift-lowering --id hyd-leg-swing-close --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.2 --pitchShift=-9 --size 0.95
node scripts/remix.mjs heavy-metal-door-slam --id step-dock-exit --format wav --dest <this folder>\audio\stems --space hallway --wetness 0.42 --pitchShift=-11 --size 1.0 --distance 0.32
node scripts/remix.mjs chain-rattle-short --id chain-rattle-close --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.2 --pitchShift=-7 --size 0.85
node scripts/remix.mjs chain-pulled-slowly-through-a-ring --id chain-drag-close --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.18 --pitchShift=-6 --size 0.85
node scripts/remix.mjs cinematic-c4-pressure-front --id step-close-boom --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.22 --pitchShift=-6 --size 1.0 --punch 1.0 --distance 0.05
node scripts/remix.mjs deep-quarry-explosion-rock-slap --id step-close-rock --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.25 --pitchShift=-3 --size 0.95 --punch 0.95 --distance 0.08
node scripts/remix.mjs narrow-sandstone-canyon-gust-peaks-over-camera --id shockwave-gust --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.18 --pitchShift=-3 --size 0.85
node scripts/remix.mjs concrete-stair-tower-blast-followed-by-falling-debris --id debris-rain-close --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.22 --pitchShift=-2 --distance 0.12
node scripts/remix.mjs soft-earth-explosion-heavy-dirt-fall --id dirt-fall-close --format wav --dest <this folder>\audio\stems --space outdoor_open --wetness 0.2 --pitchShift=-4 --distance 0.1
node scripts/remix.mjs deep-quarry-explosion-rock-slap --id step-mid-rock-1 --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.35 --pitchShift=-5 --size 1.0 --distance 0.42
node scripts/remix.mjs chain-rattle-short --id chain-rattle-mid --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.3 --pitchShift=-7 --distance 0.42 --size 0.85
node scripts/remix.mjs debris-falling-after-a-distant-blast --id debris-rain-mid --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.32 --pitchShift=-2 --distance 0.42
node scripts/remix.mjs concrete-fountain-rim-hard-impact-and-scatter --id rock-crunch-slope --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.3 --pitchShift=-5 --distance 0.38 --size 0.9
node scripts/remix.mjs soft-earth-explosion-heavy-dirt-fall --id step-mid-rock-2 --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.35 --pitchShift=-5 --size 1.0 --distance 0.44
node scripts/remix.mjs settings-slider-knurled-index --id cockpit-tick-1 --format wav --dest <this folder>\audio\stems --space dry --wetness 0 --pitchShift=-2
node scripts/remix.mjs distant-impact-through-a-floor --id hull-footstep-1 --format wav --dest <this folder>\audio\stems --space small_room --wetness 0.28 --pitchShift=-8 --size 1.0 --punch 0.85
node scripts/remix.mjs ceiling-detector-alert-isolated-pulse --id cockpit-warn-1 --format wav --dest <this folder>\audio\stems --space small_room --wetness 0.18 --pitchShift=-5
node scripts/remix.mjs soft-touch-acknowledgement --id cockpit-tick-2 --format wav --dest <this folder>\audio\stems --space dry --wetness 0 --pitchShift 2
node scripts/remix.mjs distant-impact-through-a-floor --id hull-footstep-2 --format wav --dest <this folder>\audio\stems --space small_room --wetness 0.28 --pitchShift=-9 --size 1.0 --punch 0.85
node scripts/remix.mjs garage-door-ajar-panel-chime --id cockpit-warn-2 --format wav --dest <this folder>\audio\stems --space small_room --wetness 0.18 --pitchShift=-4
node scripts/remix.mjs truck-air-brake-release --id ridge-steam-valve --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.35 --pitchShift=-5 --size 0.9 --distance 0.42
node scripts/remix.mjs thunder-isolated-rolling-strike --id distant-sub-rumble --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.45 --pitchShift=-7 --size 1.0 --distance 0.62
node scripts/remix.mjs geyser-lifts-then-rains-back --id ridge-steam-geyser --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.32 --pitchShift=-3 --size 0.9 --distance 0.46
node scripts/remix.mjs distant-rolling-thunder --id distant-tail-roll --format wav --dest <this folder>\audio\stems --space canyon_echo --wetness 0.42 --pitchShift=-4 --size 0.95 --distance 0.58
```
