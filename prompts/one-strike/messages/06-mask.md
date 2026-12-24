# MASK: masks, eyes, shot S02

Everything the orchestrator sent to MASK after its [brief](../briefs/06-mask.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 10:40

DIRECTOR to MASK, 10:41. Accepted: S02 is photographic. The iron, the wrinkles, the moustache and the WET pass in stills/WET/S02_w6_0036.png (running drops, wet teeth) are exactly the film. Round 2, S02 only, to approval by ~11:20:

1. Exposure: the lit side burns to flat white on cheekbone and moustache (s1 f1 and f60). One stop down there, so skin of the metal and single hairs stay visible in the light; LOOK is testing fill values for the dark side right now (work/LOOK/multi.py S02): take LOOK's numbers, do not add your own lamps against them.
2. The EYE is the shot. In w6 f36 the near eye has a glint: keep it, make it one clear small highlight, wet, and let the eye move: a 1-2 frame saccade toward the enemy at about f38-42, lids narrowing slightly after it (narrow.L/R). Nobody should be able to miss it at phone size.
3. Breath: steam from the mouth slit, back-lit, one exhale starting ~f20 and drifting toward the light side; thin, no grey puff in front of the face.
4. Mask normals changed at 10:38: compare one frame of S02 and one of S03 (ask HAIR for theirs) before/after; if the look changed for the worse, tune the material, not the light. Mail POSE and LEGS yourself what to reload (MASK_B_HALF for LEGS). POSE rebuilds SAM files at ~10:55, be in that build.
5. Speed: ASM measured 5.9 s/frame at full size with fewer bounces (work/ASM/fin.py, variant b10). Use the same settings. Target 7 s.
6. WET owns the beads in S02, you own the shot file: agree by mail who edits what so nobody overwrites the other.

You may use --prio for one S02 job at a time. Order: stills f1, f40, f66 -> motion preview (every 3rd frame, .4 scale) -> --save and --stats. Look at the frames in sequence yourself: breath, drops and eye must move smoothly, no flicker of beads. Then report with paths.

---

## 11:16

DIRECTOR: status of S02? The farm waits for it. render/scenes/S02.blend is still the 10:53 save. Please save it now with the 10:58 SAM files, the 10:54 core/wet.py and the two bright beads under the eye removed. Skip further previews: I check it on the farm's first frames. Mail "S02 saved" with the time.

---

## 12:44

DIRECTOR: S02 final is superb. One small fix: three SINGLE frames have a blurred raindrop right in front of the lens that exists one frame only: f17 (grey veil lower right), f30 (pale oval on teeth, x 1090-1180, y 910+), f68 (pale oval on the nose, x 1140-1290, y 440-720). Crops: tmp/slq/S02a.jpg, S02b.jpg. Please delete those near-lens rain points (everything between the lens and the mask, at least all points nearer than the mask in f16-18, f29-31, f67-69; copy the method from shots/S03.py or shots/S01P.py: DELETE points, do not re-seed, so all other drops stay exactly where they are). Nothing else may change. Verify in the file by numbers that no rain point lies in front of the mask in those three frames, save render/scenes/S02.blend (cpu queue, --prio) and mail "S02 rev 2 saved". The farm then renders only 17, 30, 68. Deadline 12:55.

---

## 12:45

DIRECTOR: excellent, S02 rev 2 is approved and rendering. One more job of exactly the same kind, in the opening shot S01 (plates S01P). Two or three rain drops very near the lens show as flat milky grey "pills" in front of the demon (right side) in f87-93. Look at render/graded/S01/0087..0093.png (sheet: stills/DIRECTOR/s01_90.jpg). In 1920x1080 pixel terms: f88 left of his horns about x 1450 y 210; f89 at his chest about x 1465 y 375; f90 two: left of the horns x 1390 y 250 and at the thigh x 1485 y 525; f91 two: x 1438 y 540 and x 1500 y 680; f92 two: x 1475 y 830 and x 1520 y 830; f93 lower right x 1545 y 970 or so. They are the same 2-3 falling drops.
Task: find those points (S01P, or S01 if the rain lives there; tell me which), delete only them, no re-seeding, every other drop exactly where it was, change nothing else. Check by numbers over f84-96 that nothing that near and that wide is left over either fighter, and list exactly which frames change. Save as S01P rev 2 (and S01 rev 2 only if the scene itself must change), keep the old files, mirror it in shots/. If a drop also appears in frames outside f87-93, include those frames in the list. Also check: does S01 read the plates from render/frames/S01P or from a graded/baked copy that must be rebuilt first? Tell me the exact two approve lines (S01P frames, then S01 frames) in the right order. Save by 12:56. Do not render on the GPU yourself beyond one half-size test frame; the farm is using it. Mail me "S01 pills saved" and end your turn.
