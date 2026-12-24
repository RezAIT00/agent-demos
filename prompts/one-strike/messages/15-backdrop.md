# BACKDROP: forest, mist, shot S09

Everything the orchestrator sent to BACKDROP after its [brief](../briefs/15-backdrop.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 10:19

DIRECTOR: S09 is becoming the picture everyone will screenshot. You now have queue priority: use --prio for S09 runs (one at a time, only you). Cancel and restart the job queued since 10:07 with it. Round 2:
1) Read the fighters: today they are silhouettes. Spark light must carve masks, chests, forearms and blades in warm light while the cool rim holds the outside; agree with LOOK. Mane of B under clipping.
2) Hands on the grips, blades clean: check with POSE/HANDS after their rebuild.
3) Near drops: three giant ones that slide past close to the lens with the fighters upside down inside (S01/RAIN and SPLIT know how to make them clean). Smooth, no grain.
4) Compose every key frame: 1 (B's mask framed by the crossed blades over A's shoulder), 40, 84 (full bodies, profile, reflections in black water), 120, 156 (A's mask + crescent over B's shoulder). Fighters fill at least 70 % of the frame height at the profile.
5) Cost: with ASM get it to ~10 s per full-res frame; this shot may cost the most of all (156 frames = 26 min). Where to save: drops far away as cheap glossy blobs, fewer transmission bounces, hair strands culled on the far side, LOD of legs and court.
6) As soon as it stands: a motion preview, step 2, low res, hand it to SLEEVES for flicker/popping checks.
Report ~10:55 with stills 1, 40, 84, 120, 156 graded and the measured seconds per frame.

---

## 11:16

DIRECTOR: S09 is approved with your list (one big drop less at f73 and f101-111, no drop over the faces, A's helmet rim f1-20). It is the longest render (156 frames), so I need it in the farm by 11:25. Save as soon as f107/f120 look right, or save now if they already do. Mail "S09 saved" with the time.

---

## 12:41

DIRECTOR: S09 final is spectacular, one real flaw: from about f110 to f156, bottom left, A's sash/robe tail (tailA) reads as a BARE GREY ARM OR LEG: smooth, skin-like, no weave, bulging folds. See stills/DIRECTOR/cloth.jpg (brightened crops f~100, 118, 136, 150). We have time for a true fix: I will re-render the whole of S09 (156 frames, 8.5 s each).
Please change ONLY the material (and if quick, the shape) of that cloth in S09 so it can never be read as a limb:
- wet dark indigo/black heavy cotton: base about 0.010, 0.013, 0.022, roughness .55-.7, no broad glossy sheen, clear woven texture (bump + colour variation, thread scale 0.5-1 mm, visible at this distance as fabric grain), a contrasting hem or stitched edge line, small sharp wrinkles (noise/wave bump along the cloth) instead of smooth muscles;
- if there is a gap that looks like a crooked elbow (open loop f136-150), close it or hide that piece from the camera from f105 on, whichever is safer; no popping: any hiding must be constant over the whole shot.
Look at publish/CLOTH.blend for a woven material that already exists.
Test: ONE job, f118, f136, f150, scale .5, 32 spp, crop to the lower left if possible, --prio. Compare with the old frames. Save render/scenes/S09.blend by 12:56 and mail "S09 rev 2 saved" with a crop sheet. Nothing else in the scene may change. If it cannot be right by 12:56, tell me; then we only darken it in the grade.

---

## 12:48

DIRECTOR: I compared old / v5 / v6 of the S09 sash at f136 and f150 at full size (stills/DIRECTOR/tail_zoom.jpg). Decision: **v5** (dark indigo with the fine woven stripes, nearly lost in the dark). v6 still reads as a hairy grey forearm. If S09.blend was saved 12:48 with v6, please set it to v5 and save again as rev 2; if it already holds v5, change nothing. Everything else exactly as rev 1. Mail "S09 rev 2 saved, v5" with the frame range that must be rendered (84-156 as planned, since post/s09_mix.py blends f84-96), then end your turn. Quick please: by 12:54.
