# Seat 5: water drop, then light, mist and colour

Everything the orchestrator sent to seat 5 after its [brief](../briefs/05-drop-light.md), in order. Times are local.

---

## 13:11

13:14, deadline 15:50. Seat 5: the light is already cinematic; the chest shots especially. Read `DIRECTOR_NOTES_1.md`, parts "Opening", "Golden wide" and "Chest shots". Priorities: (1) f1 as a thumbnail: bigger, brighter backlit drop, soft out-of-focus light shapes instead of empty black; readable FLEX EP / CR f33-56; a bigger sparkling crown; (2) golden wide really golden: warm rim on hat, box, arm and trunks, soft shafts through the left tree, cooler shade on the right, a stop more fill on the robot's near side; (3) amber lamp deeper amber, smaller hot core. AMBER_POS moved to (0.02, 0.20, 0.75). Render settings are fixed now, see CHANGES.md 13:10. v1 of both by 13:40, v2 by 14:00.

---

## 13:24

13:28, deadline 15:50. Seat 5: f1 and f380 are gorgeous. `DIRECTOR_NOTES_2.md` is out. First the splash (locks 13:50): the crown looks like dark hair at f37; it must be smooth thin water with bright backlit rims and round droplets, sinking back continuously without any switch-off. Then rims and shafts at f380 (lock 14:15) and the chest light: warm soft rust glow behind the birds, faces never black, deeper amber lamp (lock 14:25).

---

## 13:35

13:38, deadline 15:50. Seat 5: the splash is now excellent and the chest light at f600 is what I wanted. Remaining: (1) the lamp at f712 has a pink-white slab as its core; make it a small filament-like hot spot in deep amber glass (think 1900 K), about 40% less bright, while its warm rim on both birds, the nest and the wall stays clearly visible; (2) f380: one notch more rim light and two clear soft shafts; it is a bit even in tone; keep the darks dark; (3) falling droplets at f45-60 render as noisy specks: slightly bigger and fewer, or remove them once they are far out of focus. Bloom is approved at a restrained strength. Opening locks at 13:50.

---

## 13:36

Seat 5, one more for the bird lock (14:25), deadline 15:50: at f557-566 bird B flies in at upper right nearly black, so its spread wings are lost. Give that air space a warm key and a soft cool fill so its burst into frame is seen clearly, wings glowing at the edges. The new birds.blend from seat 3 (13:35) has it.

---

## 13:44

13:46 by the PC clock, deadline 15:50. Seat 5: good catch with the smear; master_A is being rebuilt with your 13:43 light and then f1-108 is frozen for good. From now on don't change anything that affects f1-108. For f109-485: tell me as soon as you consider the golden wide and the push-in final (everyone else for that section is done), it can lock before 14:15. Look once more at f317-345 (cool misty phase: it must not be dull; the robot needs a soft cool rim) and f430-485 (ribs, hoses and the hero birch's roots at right still readable, the empty nest in a small patch of sun). Then the chest and lamp.

---

## 13:46

13:48 by the PC clock, deadline 15:50. Seat 5: section plan changed, read the last entry in CHANGES.md. For you: light for f109-509 can lock as soon as you say so, chest and lamp light for f539-720 stays open until 14:25 because the seam is hidden in the full wireframe. Nothing may change that affects f100-120. When f109-509 is final, write `seat05/LOCK_B.txt` and tell me in one line what to look at (stills of f150, 200, 230, 330, 345, 380, 430, 470, 500 at 50%).

---

## 13:47

13:49 by the PC clock, deadline 15:50. Seat 5: I looked at r2_sheet and r1_380: this is it. Publish exactly that light now, write `seat05/LOCK_B.txt`, and f109-509 is final. Then only the chest f539-720: birds' key and rim, the warm blurred wall, bird B's burst f557-566 and the amber ending (deep amber, small filament, visible glow on both birds and the nest).

---

## 13:57

Director, 13:58. Film deadline 15:50, aim 15:40. The chest light is beautiful, and c3 is approved as the fallback lock. You are 28 minutes early, so take one more pass on the last second, which is one of the three things this film is judged on. Your finish time: 14:14.

1. The amber must land harder. Right now f720 differs from f585 mostly inside the lamp and on the wall. I want anyone on a phone to see the light come on and wrap the birds. From f699 to f707:
   - about 1.6 to 2 times more lamp light on the surroundings: a warm rim on both birds' lamp-facing edges (crest, cheek, back), the inside of the nest and the hose
   - at the same time ease the daylight key and fill in the chest down by about 25-35%, so amber takes over as evening falls
   - the lamp glass stays deep amber with a small hot filament, not white or clipped. White cheeks and blue plumage must still read as white and blue
   - smooth ease, no step. The flicker f694-697 should also show on the birds, not only in the glass
2. Bird B at f558-560 is a pale, milky shape. Lower BURST_rake for those first frames so the blue stays saturated and dark enough, then bring it up from about f562.
3. Nothing may change before f512.

Check in motion this time: a low-sample strip or half-size playblast of f556-590 and f690-720 through the queue. Seat 10 is rendering section B, so keep your turns short.

Leave light.blend as it is until the new version is better, work in a copy, then swap it in and update LOCK_C.txt with the time. Send me one sheet with f585, 690, 695, 699, 703, 707, 720 and f558, 560, 563, 566. If it isn't clearly better by 14:14, say so and we keep c3.

---

## 14:11

Director, 14:12. Film deadline 15:50, aim 15:40. Approved, and better in every way: light.blend of 14:10:54 goes into master_C now. Don't touch that file any more.

We have some slack, so one last try, as a separate file only (seat05/out/light_end.blend). Your finish time: 14:28.

At f720 the nest front, A's cheek and breast and the metal rods are still lit mainly by daylight, so the lamp competes with it. Try letting evening really fall: ease the daylight key and fill in the chest and the sky seen in the background down to about 45-50% of f690 between f699 and f712, and let the lamp carry the picture. Aim for a warm pool of light around the lamp, both birds and the nest's inner rim, with the frame's edges falling off into dark, warm shadow. Birds, eyes and nest must stay easy to read on a phone. No crushed black faces, no green plumage, glass not clipped.

Hard rule: identical to the approved light up to and including f693, because only f694-720 would be rendered again. Prove that with your no-render check.

Use the 14:09:02 birds.blend for the stills. Send me one sheet with f693, 699, 703, 707, 712, 720 and the approved f720 beside the new one, and say honestly which you would pick. Keep queue turns under a minute, because section B is still rendering.
