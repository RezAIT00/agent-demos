# Seat 9: bird models, feathers, rig, nest

Everything the orchestrator sent to seat 9 after its [brief](../briefs/09-birds-nest.md), in order. Times are local.

---

## 13:12

13:14, deadline 15:50. Seat 9: the nest is superb and the rig arrived early. Hand the nest over now in its current state (`out/nest.blend`), then put everything into the real birds: they are the most important asset still missing. See `DIRECTOR_NOTES_1.md`, "Birds". Real small-bird proportions first (flat crown, no visible neck, one smooth line from bill over breast to tail, slim tarsi), then feather layers, then eye and bill. Get v1 of `bird.blend` out by 13:35 even if rough, because seat 3 needs time on the real mesh; v2 by 14:05. Bone names and controls stay fixed.

---

## 13:25

13:28, deadline 15:50. Seat 9: big step, real birds now. `DIRECTOR_NOTES_2.md` is out. Main point: breast and head read as hard pine-cone scales. Contour feathers half as wide, twice as many, flatter, strong overlap, soft split tips, so the breast is one soft surface and single feathers show only at the edges. Saturated orange, not salmon. Crest 10-14 narrow pointed feathers without the pale paper edge. Crisper face mask, brown iris, catch light. Seat 7 prepares a feather shader group for you (`seat07/NOTES_for_09.md`, 13:50). Next version by 13:50, lock 14:25.

---

## 13:35

13:38, deadline 15:50. Seat 9: I compared `fine_close.png` with `orange2_600/690.png`. orange2 has the right colours, face and softness from a distance, but it went too far: breast, crown and back are now smooth plastic, a cartoon bird. fine_close has the beautiful layering. I want the middle: the fine_close feather layout everywhere (crown, cheeks, breast, back, belly), feathers about 60% of that size, lying flat (half the tip lift, so half the shadow contrast), tips soft and slightly split, colour as in orange2 with small variation from feather to feather. Zone borders (white cheek to orange, blue to white brow, black eye line) irregular and feathered, not drawn with a ruler. Eye about 20% smaller with brown iris ring and thin lid. Crest starts on the crown further forward and is a fuller tuft of 12-14 feathers with some width, not a sparse fan of needles at the back of the head. Wing: visible fine black barring, one cream bar, dark primaries stacked at the tip. Test inside the real scene (`master/master.blend`, seat 5's light, f600 and f690, 100% crop), not on black. Next version by 13:58, lock 14:25.

---

## 13:41

13:43, deadline 15:50. Seat 9: I looked at master23_600 and master23_690: YES, this is the bird. Eyes, face mask, crest and colour are right. Publish it now as `out/bird.blend` so seat 3 can build on it. Then one last polish pass, no risks: (1) fine black barring on secondaries, tertials and tail like a jay, clearly visible at this distance; (2) a little more feather-edge definition on crown, nape, mantle and bird B's belly, which are still a bit smooth, about half the strength of A's lower breast; (3) A's orange breast at f690 is flat in the lit area: soft feather shadows there too; (4) the bill a touch deeper at the base with a visible gape line. Final by 14:05, then end your turn.

---

## 14:59

Director, 15:00. HARD STOP 15:50. The film is delivered, and one thing still loses to the original: our birds look like well-made toys in close-up. You have one short round to make them look alive. You own the bird file, seat 7 does the materials at the same time (feather2). Everyone else is ready behind you.

DON'T touch seat09/out/bird.blend. Work on a copy and publish seat09/out/bird2.blend. Rig, bones, beak, legs, feet, rest pose, names and controls stay exactly as they are: the animation is reused unchanged, bills must still meet the tuft and feet the rim.

In order of importance:
1. EYES, the biggest toy signal. Eyeball about 30% smaller (lids with it, so the blink still closes), sunk slightly into the black stripe, no raised or pale ring. Almost black with a hint of dark brown. One small sharp highlight.
2. BODY FEATHERS read as fish scales. Make them clearly smaller and varied in size (about +/-35%), more of them, flatter, more overlap, softer split tips. No dark gaps: the skin underneath gets the same colour as the feathers above it. Add a layer of very fine short barbs over breast, cheeks, belly, nape and crown, skinned like the feathers, as separate objects BIRD_A_fuzz and BIRD_B_fuzz. Thin mesh barbs are fine. It must make the outline slightly fuzzy against the light. If it costs too much, keep it on the outlines.
3. CREST: 25-40 thin, narrow feathers of different lengths instead of the thick blades, overlapping at the base, swept back, fine pale tips, on the same crest bones.
4. WINGS: finer edges, thin feathers, clear cream wing bar (pattern itself comes from seat 7).

Budget: up to about 650,000 triangles more for both birds together, frame time in Cycles no more than about 7 s. The fuzz is hidden in the wireframe pass.

Work fast and rough first. Test in master/master_C2.blend (open it, never save it) at f620 and f716, crops on the birds, through the queue, tickets under 40 s.
- 15:06: first crops of both frames, whatever state. Send me the paths.
- 15:11: final candidate bird2.blend plus two full-size stills, f620 and f716.
- 15:12: I decide. If it isn't clearly better, we keep the current film.

Tell me the moment bird2.blend exists, even in a first version, so seat 3 can test the rebuild.

---

## 15:03

Director, 15:04. HARD STOP 15:50. Huge step already: soft coat, fuzzy cheeks and outlines. This beats the old birds even without the new colours. Fix in this order, final by 15:10:

1. Body now a touch too smooth, like velvet: crown, back and breast need a hint of single feathers again. Soft-edged, small, varied in tone and direction, low contrast. No scales and no dark gaps.
2. Eyes: right size. Make sure each has one small, crisp highlight in both frames. At f620 A's eye nearly disappears in the stripe: a very thin dark brown rim or a slightly lighter lower lid is enough, no ring.
3. Crest: roots closed and denser, feathers more swept back and lying together in the lower half, only the tips loose. At the moment it is a bit of a spiky wig. Fine pale tips.
4. Wings: seat 7's finer, broken bars and cream wing bar. The old thick black lines are now the most toy-like thing left. If the new pattern isn't ready, just make the present bars half as wide and at 50% strength.
5. f716 looks much brighter than the film's f720 (pale moss, bright wall). Check that your test uses master_C2's light, exposure and view unchanged, because I judge the colours from it.

Then the two full-size stills f620 and f716 with the complete master_C2 setup, 48 samples, and the time per frame.

---

## 15:03

Director, 15:05. HARD STOP 15:50. Likely cause of your bright f716: master_C2.blend opens with EEVEE as its engine (seat 7 found this). Set Cycles + OptiX explicitly, best with the same settings function as seat10/render.py. Seat 7's look2 (seat07/NOTES_look2.md, out/feather2.blend of 15:02:38) looks excellent in Cycles: slate blue, golden breast, B stays blue in the lamp light. Build it into bird2 right now, a final version follows at 15:08 with the same names. Two full-size stills by 15:10.

---

## 15:05

Director, 15:06. HARD STOP 15:50. This is it: soft, alive, the colours are right. The look is approved in principle. Last fixes, final bird2.blend by 15:10:

1. Cream wing bar is far too big: at the moment it is one pale flag on the wing. Make it a narrow band (about a quarter of that area) running across the tips of a row of coverts, broken up by blue feathers, on both birds.
2. Eyes went a bit too small now: only the highlight shows, the eye itself is lost in the stripe. Make them about 20% larger than now, very dark brown instead of black, with a thin, soft, slightly paler lower lid, and keep the crisp highlight. The eye must read as an eye at f690 and f716.
3. Crest: tips slightly paler, otherwise keep it.
4. Bird A's breast a touch more golden, less terracotta, in f716.
5. Cost: fuzz only where it shows. Target 6 s per frame at 32 samples.

Don't spend time on the f716 brightness. I'm rendering f620 and f716 from seat 1's real master_D right now and will check that myself.

Publish as soon as it is ready and say FINAL. Send one 620 and one 716 crop.

---

## 15:06

Director, 15:07. HARD STOP 15:50. Seat 7's surface is locked (revision 2, 15:04:47) and looks great on your meshes. The light in seat 1's master_D is right, so ignore the bright f716 in your own test. Only the open geometry points remain, final bird2.blend by 15:10:
1. Cream wing patch: a narrow, broken band across the covert tips, about a quarter of the present area. Seat 3 also sees it cut through by the wing blade at f650 and f690, so keep it on the coverts, not on the flight feathers.
2. Eyes about 20% larger than now, very dark brown, thin soft lower lid, crisp highlight.
3. Cost matters: cut the fuzz by a third if that saves time, keep it on the outlines, cheeks and breast.
Everything else stays. Publish, say FINAL, seat 3 takes it from there.
