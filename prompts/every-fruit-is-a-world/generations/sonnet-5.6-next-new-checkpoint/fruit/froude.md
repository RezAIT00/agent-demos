# Scale and time: why the worlds read as large places

## The rule
The film uses one scale for every world: **1 mm of fruit is 1 m of landscape** (1 : 1,000).

Motion ruled by gravity looks right at another size when its Froude number is unchanged,
`Fr = v / sqrt(g L)`. Gravity cannot be changed, so lengths scaled by 1,000 need time scaled by `sqrt(1,000) = 31.62`.

The film runs **32 times slower than life** (`SLOWMO = 32`), one clock for the knife, the falling halves, the juice and everything inside the worlds.

| | physical | on screen |
|---|---|---|
| gravity on the fruit | 9,810 mm/s² | 9,810 / 32² = **9.58 mm/s²** |
| read at 1 mm = 1 m | | 9.58 m/s², 2.3 % under Earth's 9.81 |
| a 3 mm drop | 24.7 ms | 0.79 s (a real 3 m fall takes 0.78 s) |
| a knife at 1 m/s | 1 m/s | 31 mm/s |

Froude numbers on screen are `sqrt(1,000) / 32 = 0.988` of the real ones: a 1.2 % difference.

## What follows from the one clock
* Waterfalls: a streak leaving the lip is at `y = -g t² / 2` with g = 9.58 mm per film second squared. The sheet's texture coordinate *is* flight time, so every streak speeds up as it falls.
* Waves on the seas, rivers and pools use the deep-water gravity-wave relation `omega = sqrt(g k)` with the same g.
* People walk at about 0.7 to 1.2 world metres per second, boats and camels at similar everyday speeds, so a village reads at village pace.

## What does not scale
Surface tension. The capillary length of juice, `sqrt(sigma / rho g)`, is about 2.2 mm, so on a real kiwi a "waterfall" 3 mm high would be a clinging bead. The worlds deliberately behave as full-size places (gravity only). The juice threads, droplets and the final drop belong to the kitchen and do keep surface tension (see `cutting.md`).

## Measured check: the kiwi waterfalls, from rendered pixels
Method (`tools/froude.js`, run with `node tools/dbg.mjs tools/froude.js work/dbg 1080x1350 1`): look at one waterfall at a time with only the water sheets visible, render every 2nd film frame from t = 6.0 s (24 frames, gap 1/30 s), sample brightness along 17 streaks at points labelled by "time since the lip" under free fall, and cross-correlate consecutive frames. If the water falls with g = 9.58, the pattern moves by exactly 1/30 s of flight time per frame pair (ratio 1.000).

Two estimators are reported because each has a known weakness: **raw** (each streak's linear trend removed) is pulled toward 0 by shading that stays put, and **difference** (frame-to-frame differences) removes that shading but amplifies the finest, noisiest detail.

| waterfall | drop | flight time | raw ratio (correlation) | difference ratio (correlation) |
|---|---|---|---|---|
| 1 | 3.79 mm | 0.889 s | 0.994 (0.91) | 1.103 (0.93) |
| 2 | 3.57 mm | 0.863 s | 1.008 (0.93) | 1.072 (0.95) |
| 3 | 3.45 mm | 0.848 s | 0.985 (0.92) | 1.057 (0.93) |
| 4 | 3.65 mm | 0.872 s | 0.956 (0.91) | 1.061 (0.92) |
| 5 | 3.75 mm | 0.885 s | 0.889 (0.87) | 1.080 (0.83) |
| 6 | 3.60 mm | 0.867 s | 0.750 (0.80) | 1.070 (0.75) |

**Result:** the water in the rendered pixels moves at **1.00 × free fall** averaged over the twelve readings (median 1.03; the three cleanest falls read 0.99, 1.01 and 0.99 with the raw estimator). The geometry itself, read back from the vertices (height fallen against flight time), gives g = 9.580 mm/s² on every fall. Read at 1 mm = 1 m, a 3.6 m fall takes 0.87 s on screen; on Earth it takes 0.86 s.

The other three falls in the crater pass behind the rope bridge and were left out.
