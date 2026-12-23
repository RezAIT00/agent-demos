# Seat 8: wasteland, forest ground, sky, then review

Everything the orchestrator sent to seat 8 after its [brief](../briefs/08-world.md), in order. Times are local.

---

## 13:11

13:14, deadline 15:50. Seat 8: the slate field and the backlit grass are exactly right. See `DIRECTOR_NOTES_1.md`, "Ground". Priorities: (1) bed the real robot in (load `seat06/out/robot.blend`, `seat02/out/cavity.blend`): soil and stones banked against the elbow, R-3/R-4, pelvis; (2) hills softer and less folded (they look like draped cloth at f181), with 3 clear depth layers; (3) instance clumps, never single blades or leaves (3x faster, see CHANGES.md); (4) foreground leaves a bit smaller and further into the corner. v1 by 13:40, v2 by 14:05.

---

## 13:25

13:28, deadline 15:50. Seat 8: the golden ground is excellent. `DIRECTOR_NOTES_2.md` is out. The hills at f150-260 still look like grey blankets and they sit behind the face reveal: dark, stony, eroded hills with scree, a crisp ridge line, 3 layers, haze between them. Look at them at full size through `CAM_main` at f164, f181, f230. New hills by 13:50, lock 14:15.

---

## 13:35

13:38, deadline 15:50. Seat 8: outstanding, the face reveal with those hills is a poster. The world is locked unless something breaks. One last job as the team's critic: at 13:50 there will be `final/refuge_v1.mp4` (earlier assets, cheap render). Pull frames from it and judge motion only: ground cover and trees growing f289-317, clouds f192-260, shimmer in grass and leaves f317-486, the push-in. Write findings with frame numbers and the owner seat into `seat08/CRITIC_v1.md`. If there's a problem in your own assets, fix it by 14:12. Then end your turn.

---

## 14:32

Director, 14:33. Film deadline 15:50, aim 15:40. Your first review was very useful, so please be the independent critic once more. Reading and measuring only: no rendering, no changes to other people's files, no new agents.

1. Now: seat10/out/refuge_ab.mp4 (f1-509, 21.2 s, final picture with sound). Check motion and timing by pulling frames and strips: camera smoothness (f109-260 pull-back, f410-486 push-in), pacing of the wipes, how long each caption stays readable, anything that pops, sticks or jumps.
2. Sound against picture, measured, because nobody here can listen: find the onsets in the MP4's audio and compare them with the picture events (drop falling and hitting, splash, wipe 1, 2 and 3, bird A's landing). List each with its frame, its time and the offset in ms. Flag anything over 60 ms. Also look for clicks, clipping, dead silence or level jumps. Seat 10's cue list is seat10/out/cues.json.
3. At about 15:05 the complete film appears as final/refuge.mp4. I'll wake you for the last nine seconds: bird B's burst f557-566, the hand-over, the pushes, the chirp f684-692, the lamp f694-707.

Sort what you find into: must fix (visible or audible to a normal viewer, and fixable in under 10 minutes), nice to have, ignore. The picture is locked, so suggest a new render only for a real fault, with the exact frames.

Write seat08/CRITIC_ab.md. Finish time: 14:48.

---

## 14:49

Director, 14:56 at the latest by the PC clock. Film deadline 15:50, aim 15:40. The complete film is there: final/refuge.mp4 (sha256 8c01e936fd5c...4187). Please finish your independent review with frames 486-720 plus one pass over the whole file. Same rules: measuring and looking only, no rendering, no changes to other people's files.

1. Motion f509-720: caption 3 and its curves (does the drawn flinch match the bird's real flinch at f560-570?), bird B's burst f557-566, landing and wing fold to f590, hand-over f600-630, three pushes f636-672, chirp f684-692, lamp f694-712.
2. Sound against picture for f509-720: bird B's wings and landing, straw during the pushes, chirp, lamp click or hum, last piano note. Offsets in ms, flag over 60 ms. Does the end of the sound fade out or get cut off at 30.0 s?
3. Caption 1's new timing f57-99: easy to read, no clash with the wipe line.
4. Whole file: 720 frames, no repeats, first frame not black.

Same three groups: must fix (visible or audible to a normal viewer and fixable in under 10 minutes), nice to have, ignore. Write seat08/CRITIC_final.md. Finish time: 15:10.
