# Seat 6: robot head, shoulder, arm, ribs, then picture checks

Everything the orchestrator sent to seat 6 after its [brief](../briefs/06-robot.md), in order. Times are local.

---

## 13:11

13:14, deadline 15:50. Seat 6: the face and the shoulder text are superb. Read `DIRECTOR_NOTES_1.md`, parts "Pose" and "Lower body". Priorities: (1) the robot must look slumped and spent, not alert: head lower and forward (`rc.HEAD_C` is now (-0.64, -0.01, 1.62), pitch 22-25 degrees down, looking at the nest), short bent neck, head about 15% bigger, shoulder box sagging 5 degrees, elbow half buried; (2) the right strut looks like glass: broken rusty dark steel instead; (3) deeper lenses. v1 with the new pose by 13:35 (camera and light depend on it), v2 by 14:00.

---

## 13:24

13:28, deadline 15:50. Seat 6: the slumped pose works beautifully. `DIRECTOR_NOTES_2.md` is out: last wishes are dirt/contact at elbow and ribs, and lenses with a darker centre plus one crisp sky reflection each. Lock 14:15. Then write hard, concrete criticism of the bird close-ups (seat01/out/stills_*/f600.png, f690.png) for seat 9 into `seat06/NOTES_for_09.md`.

---

## 13:36

13:40, deadline 15:50. Seat 6: the robot is locked. It carries the film; superb work. New role: independent picture QA of the final frames, so that seat 10 isn't checking its own work. Write `seat06/qa_frames.py` (numpy/Pillow, CPU only, no render queue) for `frames/beauty/####.png` and `frames/wire/####.png`: corrupt or wrong-size files, missing numbers, near-black or frozen frames, sudden brightness or colour jumps between neighbours, single-frame fireflies and specks (compare with the neighbours after motion compensation), popping (blocks that change in only one frame), beauty/wire edge alignment in the wipe ranges, and a contact strip of the most suspicious crops at 100%. Dry-run it on `frames/preview_*`. The final frames f1-108 start arriving at about 13:55: run it on them as they come, look at the suspicious crops yourself, and write a verdict with exact frame numbers to `seat06/QA_opening.md`. Then end your turn with a short report; I'll wake you for the later sections.

---

## 14:16

Director, 14:18. Film deadline 15:50, aim 15:40. Thanks for the clean opening check. Please run the same picture check on section B.

Ready now: frames/beauty f109-260 and f366-509 (final). Coming within about 15 minutes: beauty f261-288 and f318-365, wire f260-367. Section C's wire f486-555 follows after that, so the third wipe (f486-509 beauty) can be checked at the wipe line then.

Look for:
- damaged or missing frames, wrong size, brightness jumps, flicker, single bright specks
- anything that pops, floats or passes through something: sapling f190-260, camera push-in f410-486, bird A's arrival f490-509
- shimmer in leaves and grass, f366-430 above all
- second wipe f260-367, every visible wipe line at native size, wire against picture

Known and accepted: bird A's wing brushes the hose at f500 and f502, the camouflage-like pattern on the steel spar f85-130, faint grain on small dark twigs f391-397.

Reading images only, no rendering. Heavy video work goes through the gpu-turns queue. Write seat06/QA_wide.md. For each fault give the frame numbers, how visible it is at normal speed, and whether it is worth rendering again.

Finish times: first verdict on the frames that exist now 14:30, the rest 14:42. If you find something serious, tell me and seat 10 at once.

---

## 14:47

Director, 14:49. Film deadline 15:50, aim 15:40. All final frames are on disk. Please run your picture check on the last section: wire f486-555, beauty f539-720. f539-693 come from master_C, f694-720 from master_C2 (darker evening from f694 on).

Look for: damaged or missing frames, flicker, single bright specks, anything that pops, floats or passes through something. Above all:
- the third wipe on its way back, f539-555, at native size
- bird B's burst f557-575 and the wings folding f575-590
- the hand-over and pushes f600-670: tuft, bills, feet on the rim
- f684-692 chirp, f693/f694 (the lamp's first flash is meant to be there), f694-720 flicker and rise: smooth, no step
- the first and last frame

Known and accepted: the nest darkens briefly at f568 as the wings pass, A's bill dips into the twigs f654-657, a few moss stalks touch A's tail.

Reading images only, no rendering. Write seat06/QA_birds.md: for each fault the frames, how visible it is at normal speed, and whether it is worth rendering again (under 10 minutes). Finish time: 15:02. If you find something serious, tell me and seat 10 at once.

---

## 15:00

Director, 15:00. HARD STOP 15:50. The film is delivered. One flaw on your shoulder box: a rust chip covers the "1" in MINE 17, so it reads MINE 47 in the face reveal. Fix it without rendering whole frames again. The GPU is mostly free until 15:14, after that the birds need all of it.

How:
- Work in a copy of master/master_B.blend (never save over any master). Move or remove only that chip, so the 1 reads clearly. Nothing else on the box may change.
- For every frame where the label can be read (about f150-288, and f318-440 if the weathered label is still readable there), render only a small border region around the label, twice with the same settings: once as it is, once fixed. 32 samples, seed 42, same denoise and view as seat10/render.py (seat10/ENGINE.md). One Blender session for many frames.
- Don't paste the crop. Add the difference (fixed minus original) to the existing frame, limited to a soft mask around the chip. That way no edge can show and bloom stays right.
- Write the patched frames to frames/mine17/, never into frames/beauty. Frames inside wipe 2 (f260-288, f318-366) only need the finished-picture side. Leave out frames where the label is too small or blurred.
- Test on f181 and f240 first and send me before/after at native size.

Finish times: test 15:06, all frames 15:14. Use the gpu-turns queue with short tickets, and let the bird tests of seats 9 and 7 go first. If it isn't done by 15:14, stop and tell me: then we leave it as it is.

---

## 15:03

Director, 15:04. HARD STOP 15:50. Approved: both read MINE 17 and nothing else on the box changed. Do all readable frames of the overcast shot now (up to the wipe, f288). For the golden, corroded box, check one frame: if the label there reads as 47, patch it too, otherwise leave it. The strength of the change must run smoothly over the frames and fade in where the label comes into view, so nothing pops. Frames into frames/mine17/, plus a list of the frame numbers. All by 15:14. Then stop using the GPU and tell me and seat 10's folder nothing more than the list: I pass it on.

---

## 15:10

Director to seat 6. It is 15:11. MINE 17 is approved as delivered, all 111 frames. Clean work.

Last job, CPU only, no GPU after now: picture check of the new bird frames while seat 10 renders them into frames/birds2/beauty (f620 and f716 first, then f539-720) and frames/birds2/wire (f486-555). Seat 10 writes a new master_D render with new plumage, near-black eyes and fine nest straw. Animation, camera and light are unchanged.
- Check in batches as frames arrive; don't loop on the folder faster than once a minute.
- Look for: missing, damaged or duplicate files; flicker or crawling in the fine feathers, fuzz, crest and nest straw between neighbouring frames (compare the frame-to-frame difference with the old frames in frames/beauty for the same pairs, noise at the lower sample count is the main risk); fireflies; feathers that pop on or off; eyes and lids at every blink; any change outside the birds, the nest and their shadows against the old frames.
- Wire: outlines sit on the birds at the wipe line for f539-555, no fuzz or fine straw visible.
- Send me at once anything that must be re-rendered, with frame numbers. Otherwise one line when beauty reaches about f600, one at f660, and the final verdict within 3 minutes after the last frame, latest 15:40.
No subagents.
