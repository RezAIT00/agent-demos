# Thunder from the simulated channel

Code: `strike/thunder.js` (impulse synthesis) and the thunder block of `src/audio.js` (mixing).

The listener is the film's final camera on the hillside at (36, 77, 636) m.

| | |
|---|---|
| Channel pieces that sound | 4839 |
| Distance to the nearest / farthest piece | 660 m / 3096 m |
| Physical delay of the first sound | 1.92 s after the stroke |
| First / last arrival in the film | 52.90 s / beyond 60 s (faded out with the film) |

## How it is built
1. Every segment the return stroke lights is a source (main channel, upward leader, branches
   at 0.4 of their current share). Its weight is length × current share / distance
   (spherical spreading).
2. A segment is not a point: its sound is spread between the arrival times of its near and
   far ends at 343 m/s, so broadside stretches crack and end-on stretches rumble.
3. Arrival times are physical (stroke time + distance / 343) and are put on film time by the
   same time map as the picture. By then the film is back to real time.
4. The pieces are convolved with an 11 ms N-wave (after Ribner and Roy, JASA 72, 1911, 1982:
   https://books.nap.edu/read/898/chapter/31 ).
5. Air absorption: a two-pole low-pass chosen by distance:
   - up to 800 m: 1100 Hz
   - up to 1100 m: 760 Hz
   - up to 1500 m: 520 Hz
   - up to 2100 m: 360 Hz
   - up to 2900 m: 250 Hz
   - up to any distance: 180 Hz
6. Three weaker subsequent strokes (52, 118 and 176 ms later, 0.2, 0.14, 0.09) add the same
   channel again.

## What is shaped for the ears (not physics)
- High-pass at about 32 Hz, low-pass at 1.5 and 1.7 kHz.
- The first half second is faded in so the arrival is a roll and not a bang.
- Soft saturation evens out the loudest claps, and four low-passed echoes (0.43 to 2.63 s)
  stand in for reflections from hills and cloud.
