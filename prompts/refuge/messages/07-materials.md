# Seat 7: robot materials, rust, ageing

Everything the orchestrator sent to seat 7 after its [brief](../briefs/07-materials.md), in order. Times are local.

---

## 13:11

13:14, deadline 15:50. Seat 7: the surfaces are very convincing on the real robot. See `DIRECTOR_NOTES_1.md`, "Materials". Priorities: (1) at ageing 1 the REFUGE letters stay at least 75% intact and more of the yellow survives, so the name reads in the golden wide; (2) M_glass_lens with more depth: dark iris rings, faint cyan-blue, soft sky reflection, not flat blue; (3) make sure no strut or chrome part turns transparent. v1 by 13:40, v2 by 14:00.

---

## 13:25

13:28, deadline 15:50. Seat 7: ageing is well balanced now. `DIRECTOR_NOTES_2.md` is out. Check connector and bolt at full size f8-85 (lock 13:50), then help seat 9: a feather shader node group in your folder (`seat07/out/feather.blend`, group `S7_feather`): soft sheen, barb lines, no plastic, saturated orange breast instead of salmon, usage in `seat07/NOTES_for_09.md`, by 13:50.

---

## 15:00

Director, 15:00. HARD STOP 15:50. The film is delivered, and one thing still loses to the original: our birds look like toys in close-up. One short round to make them look alive. Seat 9 rebuilds eyes, feathers and crest and adds a fine fuzz layer, publishing seat09/out/bird2.blend. You make the new surface at the same time.

Deliver seat07/out/feather2.blend and feather2.py. DON'T touch feather.blend or feather.py. Same group, material and attribute names and the same interface as v2, so seat 9 only swaps the file. Put a short note for seat 9 in seat07/NOTES_look2.md as soon as the first version is usable, by 15:05 at the latest.

What it needs:
1. EYES: almost black with a hint of very dark brown, glossy, no visible iris ring, one small sharp highlight.
2. COLOUR: the blue is too pure and even. Slate blue, with hue and brightness varying from feather to feather, brighter only on wing and tail. Bird A's breast golden orange, not brick red. Bird B's front warm buff, and it must stay warm in the amber lamp light at f716 instead of going grey. B's back must not turn grey-green there either.
3. WINGS: the black bars look drawn on. Finer, broken bars that follow each feather, a clear cream wing bar, thin dark feather edges.
4. SHEEN: less plastic. Higher roughness, soft sheen at grazing angles, a little light through thin edges and tips.
5. No dark gaps: skin and feather bases take the colour of the feathers above them.
6. A simple, cheap material for the new fuzz barbs (BIRD_A_fuzz, BIRD_B_fuzz) that takes the colour of the plumage underneath, slightly paler at the tips.

Keep it cheap: no noticeable extra render time. Test on the current birds in master/master_C2.blend (open it, never save it) at f620 and f716, crops only, through the queue, tickets under 40 s.
- 15:05: first usable version for seat 9
- 15:09: final version
Send me crops as soon as you have them.

---

## 15:03

Director, 15:04. HARD STOP 15:50. Exactly the right direction: slate blue with life in it, golden breast, and bird B stays blue and warm in the lamp light. Final touches by 15:08:
1. Wing and tail a little brighter and more saturated than the body, so the wing reads as its own shape at f716.
2. The bars are now almost gone. Bring back a hint: fine, broken, soft-edged, about a third of the old strength, on the outer wing and tail only.
3. The cream wing bar clearly visible on both birds.
4. Bird A's crest and crown a touch lighter at the feather tips.
5. On seat 9's new small feathers and fuzz the surface can look like velvet. Give single feathers a low-contrast variation in tone, no dark edges on breast and cheeks.
Look at seat 9's current state in seat09/out/bird2.blend and tell seat 9 through NOTES_look2.md when the final version is there.
