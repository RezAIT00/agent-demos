# Seat 1: camera, blockout, master scene

Everything the orchestrator sent to seat 1 after its [brief](../briefs/01-camera-master.md), in order. Times are local.

---

## 13:04

13:06 local, deadline 15:50. Seat 1: excellent, 20 minutes ahead. The move works. Next round, finish by 13:30:

1. AMBER_POS is now (0.02, 0.20, 0.75) in the common file. Recheck the gap between the birds at f694-720 with it.
2. Golden wide f366-396: the robot reads a bit small and sits left. Make it bigger and more central: try frame width about 3.95-4.1 m, robot from about 8% to 72% of the width, hard hat with a clear margin at the top, elbow and where the arm enters the ground in frame. In the last shot (f640-720) ease in a little tighter, to about 0.40 m, with both crests and tails' roots inside the frame.
3. Write `seat01/audit.py`, run on the master: (a) camera clearance against all real geometry over f1-720, (b) popping check: per-object evaluated bounds, instance counts and visibility between neighbouring frames, list jumps, (c) interpenetration check birds/nest/hoses/lamp/robot at f505, 570, 600, 622, 650, 690, 715, (d) evaluation time per frame per collection, (e) total unique tris, instances, texture memory against the budgets in the contract.
4. v0 of cavity, robot, world, growth, materials and nest is due by 13:20 (some earlier). Rebuild the master as they land. At about 13:22-13:28 render a new full blockout with real assets and seat 5's light (cheap: every 4th frame, 30% size, few samples, one or two queue turns). Also save stills at 960x540 of f8, 45, 85, 150, 181, 230, 300, 345, 380, 430, 486, 600, 690, 712 into `seat01/out/stills_v0/`.
5. In `seat01/NOTES_v0.md` list concrete problems per seat (what, where in frame, which frame), so I can send them round.

Then report back in 5-10 lines.

---

## 13:10

13:12, deadline 15:50. Seat 1: CONTROLS["wipe"] changed in the common file (wipe 1 rests at 0.57, f78-89). Pick it up in your next master rebuild. All v0 files except the nest are in now.

---

## 13:12

13:14, deadline 15:50. Seat 1: camera changes, see `DIRECTOR_NOTES_1.md`. (1) Opening tighter: f1-21 frame width about 0.10 m, bolt and drop just right of centre-top, connector still soft at lower left; ease out as the drop falls. (2) The robot's head moves lower and forward (`rc.HEAD_C` now (-0.64, -0.01, 1.62), 15% bigger, new robot.blend at about 13:35): f181 can go tighter, about 2.5 m wide, face and REFUGE both large, hat clear of the top edge. (3) f640-720 ends at about 0.40 m. (4) Bird B should come past close to the lens at upper right at f558-562: coordinate through seat 3's birds.blend, camera must not hit it (min 10 cm). Then the v0 blockout as planned, 13:30.

---

## 13:25

13:28, deadline 15:50. Seat 1: your notes are exactly what I need; all seats have been told to read them. `DIRECTOR_NOTES_2.md` is out with earlier locks: opening 13:50, wide shots 14:15, birds 14:25. For you: (1) chest shots: wider aperture so the wall 20 cm behind the birds melts more while both heads stay sharp; (2) watch the crane f109-181 in motion; (3) at 13:51 build `master/master_A.blend`, a frozen copy for the final render of f1-108, run the audit for f1-108 on it, look at f1, 24, 36, 45, 60, 85, 100 at full size, then report to me at once with go or no-go. Until then rebuild as files land and keep the notes file current.

---

## 13:39

13:41, deadline 15:50. Seat 1: seats 2, 4, 5, 7 are all in for the opening and the queue is empty. Do it NOW, not at 13:51: `seat04/refresh.sh`, `seat03/refresh.sh`, rebuild, freeze as `master/master_A.blend`, run seat05/check_master.py and your audit for f1-108, render f1, 24, 33, 38, 50, 85, 100 at full size with 64 samples, look closely, report go/no-go to me. Bloom (seat 5's `light.bloom`) is applied by seat 10's render script, not by you.

---

## 13:42

13:45, deadline 15:50. Seat 1: I looked at all seven stills_A at full size: the opening is beautiful, GO from me with one change. At f78-105 the wet highlight crosses the "/" so the text reads "EP†CR". I changed CONTROLS["wet"] in the common file to dry faster (0.30 at f84). Rebuild and freeze `master/master_A.blend` again right away, render f85 and f100 once to confirm the slash is clean and nothing else moved, then create the file `master/GO_A.txt` with the time in it. Seat 10 starts the final render of f1-108 on that file. If the highlight is still there, reduce its strength yourself (seat 2's hose material, `wet` input) and go on; don't lose more than 5 minutes on it.

---

## 13:44

13:46 by the PC clock, deadline 15:50. Seat 1: fast and clean, thank you. One hitch: master_A was built 13:43:07 but seat 5's light.blend is from 13:43:21 (it removes a noisy grey smear beside the hose at f40-60). Rebuild master_A right now with the newest files, check in the manifest that LIGHT is 13:43 or newer, one still at f47 and f85, then write `master/GO_A2.txt`. Seat 10 restarts on that file.

---

## 13:47

13:49 by the PC clock, deadline 15:50. Seat 1: excellent. New section plan: read the last entry in CHANGES.md (B = f109-509, C = the rest, seam hidden in the full wireframe). The steel spar stays as it is, because it crosses the open seam at f108/109. As soon as `seat05/LOCK_B.txt` exists: rebuild, freeze `master/master_B.blend`, audit f109-509, full-size stills at f109 (compare with A's f108), 125, 145, 164, 181, 230, 258, 330, 345, 380, 410, 440, 470, 500 and wire-relevant checks f293-303 (sapling fix), look closely at each for anything floating, clipping or popping, then write `master/GO_B.txt` and report to me with the paths. Seat 10 starts B only after my go. In the camera, only the f-stop from f515 on may still change (open it once seat 3 has turned the birds); path and focal data stay frozen.

---

## 13:55

Director, 13:56. Film deadline 15:50, aim 15:40. I looked at all 17 B stills and your 13:54 audit: approved, and f108/f109 match by eye. I have released section B to seat 10 with master_B.blend of 13:54:30 (sha256 d5bb594b...d9db).

1. master_B.blend is now locked. Don't rebuild, resave or overwrite it, and set freeze.sh so it can't. Write GO_B.txt with that checksum for the record.
2. If you still know of a fault in f109-509 that the stills don't show (sapling f293-303, birds f486-509), tell me at once with the frame numbers.
3. Next is master_C.blend for wire f486-555 and beauty f539-720. Seat 3's request to let the focus follow the birds is approved from f515 on, not before, with a smooth start so that nothing jumps. F-stop from f515 about f/5: both birds' eyes sharp, wall behind them still soft. The camera path stays frozen.
4. Build master_C when seat 3's READY_C.txt and seat 5's chest light lock are both there (expected 14:12 and 14:25). Audit f486-720, including nest_dip and the birds against nest, hoses and lens. Full-size stills at f540, 557, 560, 564, 580, 621, 660, 690, 696, 703, 720, plus wire f520.

Your finish time for master_C with audit and stills: 14:32. Seat 10 starts C only after my go.

---

## 13:57

Director, 13:58. Film deadline 15:50, aim 15:40. Seat 5's chest light is ready early (light.blend of 13:55:39, LOCK_C.txt). Build a first master_C candidate with it now, and with seat 3's birds as soon as READY_C.txt is there, so the focus, f-stop and audit work is done early. Seat 5 is trying one stronger amber version for f694-720 until 14:14. If I approve it, you only swap the light file in. Don't name anything final until I confirm the light. master_C due with audit and stills: still 14:32, earlier is welcome.

---

## 14:00

Director, 14:02. Film deadline 15:50, aim 15:40. Seat 3's birds are GO: seat03/READY_C.txt, new birds.blend with a wing fix from f510 on. Your 13:57:31 master doesn't have that file yet, so rebuild the master_C candidate with it before you audit. Watch the 2 to 4 mm margin between A's tail and the hose. A few moss stalks brushing the tail are fine. Seat 5's amber version follows by 14:14. The rest of my 13:56 list stands.

---

## 14:01

Director, 14:03. Film deadline 15:50, aim 15:40. For your planning: seat 3 is folding bird B's far wing against the body for f575-720 until 14:14, and seat 5's stronger amber arrives at the same time. Use the current files for the audit and focus work now, then swap both files in at about 14:15 after my word and run only the short audit again. Aim for the final master_C at 14:25.

---

## 14:09

Director, 14:10. Film deadline 15:50, aim 15:40. Wire stills approved, and seat 3's wing fold is approved: birds.blend of 14:09:02. Rebuild the master_C candidate with it now and run the audit for f486-720 (birds against nest, hoses, lens; f486-555 must be the same as master_B apart from the lamps that are off). Only the light file may still change. Report the audit result as soon as you have it. My word on the amber comes at about 14:15, then swap it in, freeze master_C and send me the checksum. No more beauty stills until the light is final, so the render queue stays free for section B.

---

## 14:11

Director, 14:12. Film deadline 15:50, aim 15:40. Seat 5's new light is approved: light.blend of 14:10:54 (LOCK_C.txt). Build and freeze master_C.blend now with it and birds.blend of 14:09:02. The manifest must show both times. Short audit, seat 5's check_master.py, f486-555 the same as master_B apart from lamps that are off. Then full-size stills f558, 563, 621, 656, 668, 690, 703, 720 (two short tickets). Look at them, write GO_C.txt with the sha256 and report to me. Finish time: 14:25.

Heads-up: seat 5 may offer one last variant that changes light only from f694 on. If I take it, you build it as a separate master_C2.blend for f694-720 only. master_C.blend itself is never touched again after the freeze.

---

## 14:28

Director, 14:29. Film deadline 15:50, aim 15:40. I'm taking the darker evening. Build master/master_C2.blend now, for f694-720 beauty only.

- Same as master_C.blend in everything, with seat05/out/light_end.blend instead of light.blend. Read seat05/LOCK_END.txt first: light.py stays as it is.
- master_C.blend stays untouched, seat 10 is rendering from it.
- Prove it: only lights (and what they drive) differ from master_C, no difference at all f539-693, first change at f694. Run seat 5's check_master.py.
- One pair of full-size stills, f693 and f694, in one short ticket, to show there is no jump. Then f720.

Write GO_C2.txt with the sha256, then tell me. Finish time: 14:37, because seat 10 reaches f694 at about 14:40. If it can't be ready by 14:42, tell me at once.

---

## 15:00

Director, 15:00. HARD STOP 15:50. The film is delivered. One last short round: a new look for the birds, everything else identical.

Prepare now: a build of master/master_D.blend that is exactly master_C2.blend (light_end, camera, focus, all inputs) with seat03/out/birds2.blend in place of birds.blend, plus seat04/out/nest_fine.blend if that file exists. It serves wire f486-555 and beauty f539-720. Your proof that C2 equals C for f539-693 lets us use one file. All present masters stay untouched.

Run it once right away with the present birds.blend under the new name, so the path is proven and you know how long it takes. The new objects BIRD_A_fuzz and BIRD_B_fuzz must survive packing and keep their modifiers, drivers and materials.

The first version of birds2.blend comes at about 15:07, the final one at about 15:12, announced in seat03/READY_D.txt. Build within a minute, check with objdiff that only the birds (and NEST_fine) differ from master_C2, seat 5's check_master.py, no missing materials. Skip the long audit. Write master/GO_D.txt with the sha256 and tell me.

Finish time: 15:13. Test stills only if I ask, because the GPU is needed for the bird tests.

---

## 15:09

Director to seat 1. It is 15:09:50. Finish by 15:11:30. This is my word to unlock and rebuild master_D once more, for ONE material change.

Why: the birds' irises render orange-brown with a visible rim. The client wants almost black. Cause: in material "S9_Cornea | tear film" the node S7_wet_eye takes Base Color and Emission Color from the Color Attribute node "pigment" (seat 9 wired this after apply_eyes).

Do this in your build, right after appending birds2:
- In "S9_Cornea | tear film" put a multiply between that Color Attribute and S7_wet_eye, for both Base Color and Emission Color: pigment x (0.10, 0.085, 0.07). ShaderNodeMix RGBA MULTIPLY with factor 1, clamp off. Nothing else in the material changes, no geometry changes.
- Everything else is identical: same birds2.blend (5917bb31...), same nest_fine.

Then your usual quick checks: only this material differs from the 15:08:14 master_D. Write it as master/master_D.blend (keep the 15:08:14 file as master_D_prev.blend), lock it, and write GO_D.txt with "DARK EYES", the new sha256 and the time. Send the sha256 to seat 10 directly (it is waiting for this) and to me in one line. Seat 10 may have master_D.blend open for a timing test; opening doesn't lock it, but if the rename fails, publish as master/master_D2.blend and say so in GO_D.txt.

No subagents, no GPU use.
