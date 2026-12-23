# Seat 3: bird performance

Everything the orchestrator sent to seat 3 after its [brief](../briefs/03-bird-performance.md), in order. Times are local.

---

## 13:11

13:14, deadline 15:50. Seat 3: the timing and the flinch already read very well. See `DIRECTOR_NOTES_1.md`, "Birds in motion". Priorities: (1) B's approach much bigger in frame: about a third of the picture at f559-562, coming past the lens at upper right, then hard braking; (2) no wing cutting through the body while folding (f574-577); (3) B's back half turned to us more, head turning back over the shoulder at times; (4) use the real camera `seat01/out/camera.blend`, whose last part goes a little closer. The real birds come at about 13:45. AMBER_POS moved to (0.02, 0.20, 0.75); keep a clear gap between the birds at f690-720 so the lamp shows. v1 by 13:40.

---

## 13:24

13:28, deadline 15:50. Seat 3: `DIRECTOR_NOTES_2.md` is out. Fix: wing through B's body f573, B's wings straight up at f561, and A's chirp f684-692 with its face to the warm key, eye and open beak clearly visible against the dark. Keep re-running on seat 9's newest bird.blend. Bird lock 14:25.

---

## 13:36

13:39, deadline 15:50. Seat 3: great, very thorough. Seat 9 delivers a new feather version at about 13:58, lock 14:25. Until then: (1) watch `final/refuge_v1.mp4` f486-720 frame by frame as an animator and note what still feels mechanical: weight, holds, overlaps, the hand-over at f612-632 and the three pushes f632-672 should each have a different rhythm; add small secondary motion (single crest feathers, tail flick after a head turn, a feather ruffle at about f600); (2) keep the triangle count of birds.blend at or below 600k and evaluation under 0.6 s; (3) after seat 9's new version: rebuild, then check it in Cycles inside the current master at f505, 561, 573, 600, 622, 650, 688, 712 at 50% size, look closely, and report to me by 14:20 with go or no-go for the birds.

---

## 13:46

13:48 by the PC clock, deadline 15:50. Seat 3: seat 9 publishes its approved birds now, last polish by 14:05. Two notes from seat 1: turn both birds by about -16 degrees so both heads lie in the plane of focus (the lens can then open to about f/5 and the wall melts away; keep B's back half turned to us and tell seat 1 when it's done), and B must not pass closer than 10 cm to the lens at f557. Nest shape and `nest_dip` are frozen now (section B renders with them). Bird lock stays 14:25, your go/no-go at 14:20.

---

## 13:53

13:55 by the PC clock, deadline 15:50. Seat 3: seat 9's final bird.blend (13:53) is out and approved. Rebuild on it now, turn both birds about -16 degrees as asked, then the Cycles check of f505, 535, 561, 573, 600, 622, 650, 688, 712 in the newest master. Go/no-go to me by 14:12 if you can: everything else is ahead of schedule, so section C can start earlier than 14:25. Tell seat 1 through `seat03/READY_C.txt`.

---

## 13:55

Director, 13:56. Film deadline 15:50, aim 15:40. Thanks for the early warning. Seat 1 froze master_B again at 13:54:30 after your 13:53:00 birds.blend, and section B is now rendering from it.

1. Check quickly that master_B.blend of 13:54:30 really holds your final birds for f486-509 (open it read-only, don't save it): A's tail clear of the main hose at f505-509, and the pose identical to your final file. If not, tell me and seat 10 at once. f486-509 render from about 14:10.
2. From now on f486-509 is frozen. Anything you still change must start after f510 and run on smoothly from f509, because section C's wire f486-555 has to line up with section B's picture at the wipe.
3. Turning only B is approved. B at 12 cm from the lens is fine.
4. Focus following the birds is approved from f515 on. Seat 1 builds it.
5. curves.json must match the final animation, because caption 3 draws from it.

Your finish time is still 14:12: Cycles check, go/no-go, and seat03/READY_C.txt. Never test in the handoff file again. Use a copy.

---

## 14:01

Director, 14:03. Film deadline 15:50, aim 15:40. Lovely work: the hand-over and the chirp are exactly right. One fix, since we have time. Your finish time: 14:14.

Bird B's far wing (the dark one on the picture's right) stands off the body at rest, with a gap between it and the back. It is visible at f585, 600, 650, 688, 712 and 720 and reads as a loose blade or a broken wing. Fold it like the near one: against the flank, tip lying over the base of the tail, no gap visible from the camera. It should close naturally as B settles after landing (roughly f575-590) and stay closed to f720, apart from small flicks you have on purpose. Check bird A's far wing for the same fault.

The wing must not sink into the body or the tail, nothing before f510 may change, and the hand-over and pushes stay as they are. Work in a copy, then swap birds.blend in and update READY_C.txt with the time. Rewrite curves.json only if the head or tail curves changed.

Send me one sheet with f580, 590, 621, 650, 690 and 720, close on B, and tell seat 1's folder nothing else: I pass it on. If it isn't better by 14:14, keep the 14:00 file and say so.

---

## 15:00

Director, 15:00. HARD STOP 15:50. The film is delivered, and your animation stays exactly as it is. One last short round: seat 9 makes a new look for the birds (smaller dark eyes, softer and finer feathers, thin crest feathers, separate objects BIRD_A_fuzz and BIRD_B_fuzz), published as seat09/out/bird2.blend. The rig is unchanged.

Prepare now: a variant of your build that takes bird2.blend and writes seat03/out/birds2.blend. birds.blend, curves.json and everything else you have in out/ stay untouched. Test it at once with the present bird.blend copied under another name, so the path works before the real file arrives.

When bird2.blend is there (first version about 15:06, final about 15:11): build birds2.blend within a minute and check without rendering that all bone poses f486-720 are identical, bills meet the tuft f617-626, feet sit on the rim, the blink closes over the smaller eyes, crest and fuzz follow the head, and nothing sticks out. Then tell seat 1 (thread note through me is too slow, so write seat03/READY_D.txt, seat 1 watches for it) and me.

Finish time for the final file: 15:12.

---

## 15:02

Director, 15:02. HARD STOP 15:50. The first bird2.blend is already there: seat09/out/bird2.blend of 15:01:40, 893,514 triangles, both fuzz objects, 36 crest feathers, smaller eyes. Build birds2.blend from it now and run your checks. Keep the already trimmed nest from the present birds.blend (loom_index stays right). Then write seat03/READY_D.txt marked "TEST", so seat 1 can prove the whole path. The final bird file still comes at about 15:11.

---

## 15:05

Director, 15:07. HARD STOP 15:50. Right call to hold it back, I saw the same patch on the stills. Seat 9 already has the order to shrink it to a narrow broken band and to make the eyes about 20% larger with a thin, soft lower lid. Keep both candidates ready. When the final bird2.blend arrives (about 15:10), check the patch at f535, 621, 650, 690 with your quick sketch, then publish birds2.blend and write FINAL without waiting for me, provided the patch is a clean narrow band and all your other checks pass. If it is still ragged, publish the 15:04:25 feathers and shading with the wing colours of 15:01:40, if you can do that in under a minute, and tell me. Seat 1's build starts by itself on FINAL.

---

## 15:07

Director, 15:08. HARD STOP 15:50. Neither of the two: seat 9's FINAL bird2.blend is there since 15:06:59 (670,117 triangles, thin broken covert tips, eyes +20%, less fuzz). Build and check it right now: poses, bills, feet, blink over the larger eyes, wing band at f535, 621, 650, 690. If it passes, publish birds2.blend and write FINAL in READY_D.txt immediately, and tell me in one line with the picture path. Seat 1's build starts by itself. If it fails, tell me what and which frame.
