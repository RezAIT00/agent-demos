# CHANGES (newest at the bottom)

- 12:57 First version of CONTRACT.md and common/refuge_common.py is out.
- 12:59 `rc.HOSE_MAIN` and `rc.CABLE_BLACK` centrelines moved about 2 cm so they no longer cut through the nest (the main hose now drops a little earlier at left; the black cable passes BEHIND the nest). Always import the points from the common file, never copy them. `CAM_BEATS` f181 and f260 raised so the hard hat is not cropped. All other numbers are unchanged.
- 13:05 `rc.AMBER_POS` moved to (0.020, 0.200, 0.750) so the lamp shows in the gap between the two birds (seats 2 and 5: re-read it from the common file).
- 13:05 Real camera is out: `seat01/out/camera.blend` (`CAM_main`) and `camera.json`. Use it instead of `rc.beat_camera` for test renders from now on. First master scene: `master/master.blend`.
- 13:05 Things must stay invisible until their time. `NEST` must not be visible before f289 (follow `nest_build`). Splash crown and film must have zero size before the impact at f32.
- 13:10 **ENGINE DECISION: Cycles OptiX for the whole film**, 32 adaptive samples, OptiX denoise, 4 bounces (1 diffuse, 2 glossy, 4 transmission, 4 transparent), no caustics, motion blur shutter 0.42, real depth of field, AgX Medium High Contrast. Details in `seat10/ENGINE.md`. Target is under 4 s per frame on the master with everything in it. **Foliage: instance whole twigs (about ten leaves each), never single leaves. That is three times faster.** Same for ground cover: instance clumps. Because 1 diffuse bounce is dark, light for it: test with exactly these settings.
- 13:10 Render the master with `--enable-autoexec`.
- 13:10 We are ahead of the clock. Use the time for quality, not for new features. The v1 and v2 times in the contract stay as latest times; hand over earlier if you can.
- 13:12 Wipe 1 now rests at 57% of the width during f78-89 (was 45%, f80-86) so the pulled hose point sits on the wireframe side. CTRL values changed in the common file; seat 1 rebuilds the master.
- 13:14 Read DIRECTOR_NOTES_1.md: notes for every seat after the first renders.
- 13:17 The render queue has got slow (up to 6 min). Keep every test turn under 30 s, one ticket per seat, load once and render several stills.
- 13:28 DIRECTOR_NOTES_2.md is out, with EARLIER LOCK TIMES (opening 13:50, wide shots 14:15, birds 14:25).
- 13:45 CTRL wet dries faster (0.30 at f84, 0.15 at f110) so the wet highlight no longer crosses the slash in EP / CR.
- 13:48 **Render sections (final):** A = f1-108 (master_A). B = beauty f109-509 + wire f109 and f260-367 (master_B). C = wire f486-555 + beauty f539-720 (master_C). The B/C seam is hidden inside the full wireframe f510-538, so chest light and birds may still change for C, but hoses, moss, cavity, nest shape and nest_dip are FROZEN from now on. The A/B seam at f108/109 is open: nothing that is visible at f100-120 (hoses, cavity, connector, moss, metal materials, tod 0 light, camera) may change any more.

## 13:56 - Section B released by the director
- `master/master_B.blend` of 13:54:30 is final for f109-509 (beauty and wire). Nobody rebuilds or overwrites it.
- Birds' animation f486-509 is frozen with it. After f510 it may still change until master_C, but must continue smoothly from f509.
- Seam f108/f109 looked at: match.

## 14:12 - Section C inputs approved by the director
- Birds: `seat03/out/birds.blend` 14:09:02 (B's far wing folded, f510 on). `curves.json` of 13:59:55 is current for caption 3.
- Light: `seat05/out/light.blend` 14:10:54 (stronger amber from f694, burst light eased at f558-560).
- Seat 1 freezes `master_C.blend` with these, due 14:25. Renders wire f486-555 and beauty f539-720 at 48 samples after the director's go.
- Optional: `light_end.blend`, a darker evening for f694-720 only, due 14:28. If accepted it becomes `master_C2.blend`.

## 14:17 - Section C released by the director
- `master/master_C.blend` (sha256 da2c8525...ebc9) is final for wire f486-555 and beauty f539-720. f694-720 are rendered last, in case `master_C2` is accepted.

## 14:29 - Darker evening accepted for f694-720
- Seat 5's `light_end.blend` replaces the approved light from f694 on only. Seat 1 builds `master_C2.blend`, due 14:37.
- `master_C.blend` stays the source for f539-693. The last 27 frames come from one version only, never mixed.

## 14:52 - Complete film exists
- `final/refuge.mp4` of 14:48:32 (sha256 8c01e936...4187) passed seat 10's strict check and the director's own check. It is the safe version, copy in `seat10/out/refuge_safe_1448.mp4`.
- Optional polish until 15:20: droplets f34-52 at 256 samples, bt709 colour tags. Otherwise the picture is locked.

## 15:00 - Bird look round (only the look, nothing else)
- `final/refuge.mp4` of 14:56 is delivered and stays until a complete, checked and clearly better version exists. Copy: `final/refuge_v1.mp4`.
- New files only: `seat09/out/bird2.blend`, `seat07/out/feather2.blend`, `seat03/out/birds2.blend`, `seat04/out/nest_fine.blend`, `master/master_D.blend`, `frames/birds2/`, `frames/mine17/`.
- Decision 15:12, render from 15:14, frames done 15:37, checked film 15:45, hard stop 15:50. Old and new birds are never mixed in one film.

## 15:11 - Bird look round, final decisions
- Look approved on f620 and f716. One change after the last crops: irises were still orange-brown, so the cornea pigment is multiplied by (0.10, 0.085, 0.07). Now near black with one sharp highlight.
- master_D.blend of 15:10:11 (sha256 f8e83691...) is the only file for wire f486-555 and beauty f539-720 in frames/birds2/.
- NEST_fine (seat 4) is in. MINE 17: frames/mine17/0159-0269 approved, the old beauty frames stay untouched.
- final/refuge.mp4 stays the 14:56 film until seat10/out/refuge_v2.mp4 is complete, checked and approved.

## 15:35 - Version 2 delivered
- final/refuge.mp4 = seat10/out/refuge_v2.mp4, sha256 e01a6734...e1d7, in place 15:34:58. final/refuge_v1.mp4 = the 14:56 film (cdab605e...ee51).
- New: wire f486-555 and beauty f539-720 from master_D (new plumage, near-black eyes, thinner crest, fine nest straw), 24 samples, 6.24 s per beauty frame, 1.22 s per wire frame. MINE 17 label repaired in f159-269. Sound, animation, camera, light, captions unchanged.
- Checked by the director, seat 6 (all 252 frames) and seat 10 (all 720 decoded frames against sources).
- Left: slight straw shimmer, tiny glint f665, B's back cool blue-grey in the amber light, MINE 17 hard to read under heavy rust in the golden shot (f380).
