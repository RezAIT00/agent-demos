# WP-F interim note (10:08) — player / flight / camera / autopilot / warp

**Status: working on the REAL stack** (D1 world + B planet + C atmosphere + B2 surface + E ship). Files: `src/player/*`, dev scenes `f_flight` (stub planet) and `f_world` (real stack). `installPlayer(engine)` ready (order 20 flight / 40 camera / 60 fx).

## Seamless descent, real planet (R = 3.67 Mm, home world), autopilot `orbit -> land`, `world.timeScale = 1` (planets moving 16 km/s, surface 197 m/s)
```
t(s)  mode   alt(m)    speed(m/s)  heat  gear
 1.6  combat 254173    7087        0     0      orbit (255 km)
 4.6  combat 202625    63617       0     0      coast/deorbit
 7.4  atmo    78862    31450       0     0      <80 km: cruise->atmo handoff
 9.0  atmo    44078    19061       0.99  0      REENTRY plasma (heat 1.0 from 52 km to 3.6 km)
10.6  atmo    22828    11447       1.0
12.1  atmo    10253     6964       1.0
13.6  atmo     3015     3767       1.0
14.8  atmo      819      854       0.76
16.3  atmo      536      210       0.12           speed = clamp(0.35*alt, 40..) rule
22.9  atmo      188      171       0              LOW FLIGHT, terrain-following ~190 m / 170 m/s
31.6  atmo      181      170       0     0.75     gear deploys
36.0  atmo      105      133                1
39.2  atmo       26       15                1      terminal approach
42.3  atmo      3.3      2.7                1
44.7  landed    2.2        0                1      touchdown 0.027 m/s, hull 100, 'landed' + 'autopilot:done'
```
Total orbit→landed ≈ 45 s of sim time. Deterministic: two identical runs are bit-identical (headless test).

## Moving / spinning planets (orchestrator request)
Ship velocity is **relative to the reference body** (nearest body inside 40 radii); each frame the ship is carried by the body's real pose delta (translation always; co-rotation faded in below the atmosphere), landed ships are attached in body-local coordinates, drag/landing use the relative velocity. Measured on the real stack, hover 20 s at 300 m: drift **0.000 m**, altitude exactly 300 m at `ts=0`, `ts=1` (body 16 km/s) and `ts=40` (body 649 km/s, surface 7.9 km/s). Landed ship stays planted (0.0000 m); takeoff works. (Found+fixed while testing: tiny-spin rotation carry was thresholded away; altitude was paired with stale ship pos.)

## Shots (D:\Ascendant\shots\)
`f_c1.png` low flight over forest, `f_d0.png` reentry plasma (chase), `f_e0.png` orbit view, `f_e1.png` tier-5 Ascendant, `f_e2.png` cockpit, `f_h1.png` low flight (ts=1), `f_w0.png` arrival.

## Perf
Player systems CPU: flight 0.23 ms + camera 0.02 ms + fx 0.005 ms per frame. Full real stack with player: 8.5 ms avg / 12.4 ms p95 (118 fps) @1280x720 on the 3090.

## Also verified headless (`node src/player/f_check.mjs`)
control signs (pitch+ nose up, yaw+ right, roll+ right wing down), atmo coordinated turns + auto-level, death/respawn events, `goTo`, warp controller against real `world.enterSystem` (spool 2.4 s -> tunnel -> switch under fade -> `warp:arrived`).
