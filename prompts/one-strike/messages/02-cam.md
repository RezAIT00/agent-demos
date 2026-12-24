# CAM: cameras, timing, animatic

Everything the orchestrator sent to CAM after its [brief](../briefs/02-cam.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 09:19

DIRECTOR: change to your clock only. End your turn as soon as the first full grey animatic of all 10 shots plus one contact sheet with 3 frames per shot exists (aim for 09:40-09:45), so I can review compositions before the others build on them. I call you back at once.

---

## 09:35

DIRECTOR: strong first pass, the story reads. Decision S09: yes, stay on the gate side, back light wins; 134 degrees is fine. Notes, most important first:

S02: far too much helmet. Frame the MASK: eyes on the upper third, chin just inside the frame at the start, crest out of frame early; slow push ending on an extreme close-up (one eye, cheek wrinkles, nose, corner of the snarling mouth). Longer lens, thinner focus.
S03: same idea: mask fills ~70 % of frame height, camera slightly lower than his chin looking up so he towers; horns may leave the frame. End with the gold tusk + hanging drop large on a third, then the cut.
S08: faces are pushed out to the edges with a hole in the middle. Longer lens, compress: both masks clearly bigger (each ~45-50 % of frame height), overlapping the blades, crossing at face height, contact point near the centre-top third. The masks must close in during the push. End frame = first frame of S09 in energy and light.
S09: opening frame is blocked by A's back: start further round so B's mask sits between the crossed blades over A's shoulder, clean and lit by sparks. Make the radius breathe: start tight (chest up), widen to full bodies with water reflections at the profile, then come in tight again and end over B's shoulder on A's mask with the crescent. Low hero height at the profile (~0.5 m), rising at the ends. At least three drops pass really big near the lens (agree with BACKDROP).
S10: mask much bigger and closer: at rest ~45 % of frame height, sharp, lower right third, camera 5-8 cm above the water, 24-35 mm. Both warriors soft but clearly readable behind it, B big left, A small right.
S01: frame 1 the drop ~70 % of frame height, slightly off centre. The final wide: lower camera, at least a quarter of the frame is black water mirroring them and the lanterns.
S05: lower and closer, wider lens (20-24 mm) so foot and crown tower over us; rim droplets come at the lens.
S04: hide whatever blocks the tsuba, cheat the scabbard and hand out in front; only the hand, tsuba, steel and a soft bit of armour matter.
S06: SPLIT decides, but the blade should fill a good part of the frame, not a thin line.
S07: blade bigger than half the frame height, the reflected mask upright and readable by its middle.

Work these in with the shot owners as the real assets land. Next report ~10:20 with the updated animatic/sheet using real armour.

---

## 10:26

DIRECTOR: these are the right pictures now; all cameras approved, S09 at 121 degrees is OK. You become the EDITOR as well:
1) `post/edit.py`: assembles the film from the newest graded frames of every shot (final frames when they exist, otherwise the newest preview frames, otherwise your animatic), upscaled to 1080p, exact cut from shots.json, plus sound/one_strike_mix.wav, to `render/one_strike_WIP.mp4`; and a final mode: visually lossless master (H.264 High, crf ~12, yuv420p, bt709 tags, 24 fps, aac 320k) and an upload version for X (1080p, ~20-25 Mbps, faststart). Final fades: hard cut in on frame 1, S10 cuts to black at its end with the 1 s sound tail. Collect previews from stills/<OWNER>/ step renders as they come. Rebuild the WIP every ~20 minutes and check it frame by frame around all nine cuts (eye position, brightness jump, screen direction, motion match).
2) Smoothness: compute speed and acceleration of all camera and focus curves, remove any jerk, plateau or sudden stop; add/keep subtle hand-made drift; S09 must feel like one breath.
3) If a shot feels too long or short against the sound, propose trims to me now (before 11:20), with frame numbers; we can afford to lose weak frames, not to add many.
4) When KATANA, SPLIT, RAIN, SPLASH, HANDS change their cameras, keep the final numbers in core/cams.
Report ~11:05 with the WIP path and your notes per cut.

---

## 12:28

DIRECTOR: finals are landing. Finished and graded in render/graded: S03, S06, S07 (11-84), S10; S09 in 2 minutes; S01, S02, S08, S05, S04 until about 13:08. CPU only please, no GPU encoding or rendering (the farm needs the card), max 6 threads.
1) NOW: rebuild the cut with all finished graded shots + the best previews for the rest + sound/one_strike_mix_v3.wav as render/one_strike_WIP2.mp4. Check frame-wise at every cut: no doubled or missing frame, exact 878 frames, 24 black at the end, sound offset 0.
2) Look at each cut between finished shots (S06 to S07, S09 to S10, and all as they land) for exposure/colour jumps that are not intended; send LOOK concrete numbers if a shot needs a trim in the grade. S07 looks a touch dark to me: tell me if the demon's face is readable on a phone at 30 % brightness (compare its mean and p95 with S06 and S08).
3) Prepare the final commands so they run in one go when the farm reports the last shot: (a) master: H.264 High, CRF ~12, 1080p24, yuv420p, bt709 tags, AAC 320k 48 kHz; (b) X version: 1080p24, 20-25 Mbit/s target, max 512 MB, faststart, AAC 256k; (c) a still for the thumbnail: propose 3 frames. Also test whether dark gradients (S07, S10, S01 plates) band in 8 bit after encoding; if yes, add fine grain/dither in the final encode, not more bitrate only.
Names: render/one_strike_MASTER.mp4 and render/one_strike_X.mp4. Mail me when WIP2 is ready, then wait for my "all final" message.

---

## 13:08

DIRECTOR: ALL FINAL. All 854 graded frames in render/graded are final (LOOK, ASM and SLEEVES confirm; only SLEEVES' last look at S09 f84-156 is still running and I am looking at it too). Sound: sound/one_strike_mix_v3.wav unchanged, confirmed by SOUND. Please run `bash post/final.sh` now and build MASTER, X version, thumbnails and DELIVERY.txt. Before you run it: do not re-grade anything (S08 has frame patches, S09 has a blend f84-96 that a regrade would destroy). When the files are there, look critically at your own cut in the finished film: frames on both sides of all 9 cuts, the last 30 frames and the black tail, and banding in the dark blue areas of the X version. Then mail me with the results and an honest list of the 3 weakest moments (shot, frames, why, fixable in how many minutes). Keep this first build as a safe copy too: copy both files to render/safe/ when done. Aim: 13:16.

---

## 13:31

DIRECTOR: thanks, your list was exactly right; S08 is improved (real blade tip f1-7, faces lifted f1-9, f11 level, bird-foot sparks gone f44-64) and S09 f1-24 too. All switched and final (LOOK 13:31). Please run `bash post/final.sh` again now for v2: same cut, same sound (one_strike_mix_v3.wav), same names render/one_strike_MASTER.mp4 and render/one_strike_X.mp4, thumbnails and DELIVERY.txt again. render/safe stays the first build, do not overwrite it. Afterwards look at S07>S08, S08 f1-12, S08>S09 and S09 f20-30 in the X version. Mail me the result; aim 13:38. No more changes after this unless something is broken.
