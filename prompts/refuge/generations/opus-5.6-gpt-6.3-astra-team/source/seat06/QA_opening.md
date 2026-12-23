# REFUGE opening picture QA | 13:54 local, 23 December 2026

**PASS for f1–108. Keep the macroA2 renders. No replacement frames requested.**

All 108 beauty PNGs and 53 wire PNGs (f56–108) decoded at 1920 × 1080. No missing, corrupt, blank, near-black, duplicate or frozen frames. I checked the production folder against all 161 entries in the macroA2 render log and rechecked file sizes and modification times. The ten archived A1 files are excluded. The scanner started before A2 was published, so its controls field says macro. I compared the complete wipe curves from macro and macroA2 and they are identical. The seam boards use macroA2 directly.

## Frame review

| Frames | What I saw at source resolution |
| --- | --- |
| f3–5, f16 | Small warm glints on the cut edge and underside of the wet fastener. No isolated white flash. |
| f22–25 | The drop separates between f22 and f23. The strongest block alerts at f23 and f24 are the bolt's bright rim travelling out through the top. The camera follows the drop continuously. |
| f29–35 | Correct contact at f32. The brightest sheet at f33 spreads from the impact. The frame mean peaks at 34.21 out of 255. The acceleration through f29–33 accounts for the largest brightness and colour changes. |
| f37, f41–47 | Fine grain is visible on the airborne droplets, most clearly at f37 (1285, 516), f41 (1448, 95) and f43 (1829, 387). The rightmost dim droplet tracks through f41–44 and exits right. No detached single-frame spark worth a rerender. |
| f48, f50, f52, f54–55, f57, f59 | Moving specular highlights on the wet hose weave, then the leaves. Moisture persists as green growth emerges. No one-frame disappearance. |
| f57–108 | I inspected every visible wipe seam in full-height, 1:1 strips without the divider. The orange hose, torn rubber, moss and moving edge meet cleanly. The strongest ambiguous matches at f57, f60 and f66–68 occur along diagonal contours and painted letters. No visible spatial or timing slip. |
| f69, f73, f78, f81–83, f87–88, f90, f95, f101–102 | Wire alerts follow thin edges at mesh intersections or highlights on a moving diagonal. No stray coloured flecks or popping blocks visible. |
| f78–89 | Wipe rests at x1094. The point stays 65–87 px inside wire at f80–86. The slash between EP and CR remains distinct at f83–86. The hose returns smoothly through f104. |

## Coverage and limits

- NumPy and Pillow checked 159 neighbouring pairs, 157 three-frame windows and 53 matching beauty/wire pairs. Maximum absolute mean luma changes were 2.93/255 at beauty f29→30 and 0.17/255 at wire f56→57. Maximum colour spreads in the changes to channel means were 1.26 at beauty f28→29 and 0.16 at wire f95→96. No anomalous exposure or colour step.
- Zero-shift full-frame edge response was at least 93.25% of the best match in a ±10 px search. This measures similarity. It cannot prove exact registration where painted letters have no wire edges or the beauty pass has motion blur. The full-height strips are the visual check.
- The local motion search covers up to 47 px per axis at 1080p. Fast droplets and the departing bolt exceed this, so I also followed them in larger fixed-coordinate crops. No visible one-frame geometry glitch.
- This review covers the source images. F56 has a zero-width wipe. The f108→109 transition needs the next release. Text, glowing divider, encode and audio sit outside this check.

## Evidence

[Frame measurements](qa/opening/report.json) · [Summary](qa/opening/summary.txt) · [Impact](qa/opening/impact_0032_0037.png) · [Spray](qa/opening/rim_0041_0044.png) · [Speck candidates](qa/opening/beauty_spots_1.png) · [Block candidates](qa/opening/beauty_pops_1.png) · [Wire candidates](qa/opening/wire_spots_1.png) · [Alignment](qa/opening/both_alignment_1.png)

Native split strips cover [f57–65](qa/opening/seam_0057_0065.png), [f66–74](qa/opening/seam_0066_0074.png), [f75–83](qa/opening/seam_0075_0083.png), [f84–92](qa/opening/seam_0084_0092.png), [f93–100](qa/opening/seam_0093_0100.png) and [f101–108](qa/opening/seam_0101_0108.png).

Dry run completed on 331 beauty and 116 wire preview frames, including 87 overlapping pairs. Six regression tests passed, including deliberately damaged files, frozen frames, injected specks, a transient block, a shifted wire image and out-of-order replacements.
