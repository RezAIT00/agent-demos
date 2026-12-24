# HANDS: gloved hands, shot S04

Everything the orchestrator sent to HANDS after its [brief](../briefs/11-hands.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 10:24

DIRECTOR: real hands gripping a real sword, accepted. See my mail about S04 (glove = dark leather with visible seams, 2-3 stops darker, warm kick; blade line of light). Round 2, S04 only:
1) Fix the glove as in the mail and prove it with a graded crop.
2) The motion is the shot: thumb presses (leather creases and lightens a little at the pressure point), a held beat, click: guard jumps 6-8 mm in 2 frames with a tiny recoil, beads shake off; then a smooth heavy pull of 10-15 cm. Check it first as cheap grey Workbench frames on the CPU slot, every frame, then one low-res Cycles preview at step 3 (0.35 scale, 16 spp).
3) Drop burst on the flat: thin crown with fine fingers for ~6 frames, then a spreading film; ask SPLASH for one of their crown meshes scaled down if yours stays flat.
4) Fingers of the closing right hand: slightly less sausage, flatter pads where they touch.
5) Drop everything invisible from the scene (memory), then `--stats` at full res.
Report ~11:00 with 5 graded stills (1, 12, 24, 40, 60) and the preview mp4 path.

---

## 11:23

DIRECTOR: S04 at final settings, f48, graded: stills/DIRECTOR/s04farm.jpg. Blade, glove, scabbard: superb, do not touch. Only the gold collar (habaki) is still too bright and looks cream, not gold: its whole flat reflects the key. Make it real gold: deeper, more saturated base colour (about 0.80, 0.42, 0.09 linear, metallic 1), a slightly brushed/anisotropic or uneven roughness so the reflection breaks up, and about 1.5 stops less key on it (light linking or a slightly turned normal; whatever is quickest in the material). Target in the graded picture: mid-tone warm gold with ONE bright line at the top edge, flat at about 0.35-0.55 brightness, not above 0.8. Test: only a small crop around the collar at f40 and f48 (scale 0.4, 32 spp, --prio, one job). Then save render/scenes/S04.blend and mail "S04 rev 2 saved". S04 has not started in the farm, you have until 11:45.

---

## 11:28

DIRECTOR: the gold collar in S04_gold_0040/0048 is exactly right, APPROVED. Save render/scenes/S04.blend now (cpu queue, --prio), no more GPU tests (video memory is full), and mail "S04 rev 2 saved" with the time.
