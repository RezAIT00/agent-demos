# LOOK: light, haze, grade

Everything the orchestrator sent to LOOK after its [brief](../briefs/03-look.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 09:19

DIRECTOR: change to your clock only. End your turn as soon as core/look.py v1 works and you have 2-3 graded look-test stills (a wide with both fighters as mannequins, and one close-up on wet lacquer/steel), aim for 09:45, so I can judge the look before everyone lights to it. I call you back at once.

---

## 09:40

DIRECTOR verdict: the look is approved, reference_clash is exactly the film. Send your three rules to everybody now. Improve while you go on:
1) Blacks: the haze lifts the whole background to one even blue-grey. Keep the depth, but let the sides and top fall to near black so the back light reads as one shaft/pool behind the fighters; more contrast between lit mist and dark forest.
2) Out-of-focus rain sparkle must go (it will flicker): larger/softer reflection sources for drops, clamp, more samples only there, or drops rendered as smooth emissive-ish lenses when far out of focus. Work with ASM and RAIN.
3) Water glints lower right clip into hard white blobs: softer source, more roll-off.
4) S08/S09: warm spark light is the event of the film, leave headroom for it: the scene before contact should be ~1 stop darker.
5) Real assets are landing (COURT, BACKDROP, masks, armour): move the look onto the real set now, S01 wide and S09 profile first. Check that lacquer, iron and silk read as different materials at night, and that A does not vanish into black: rim on both sides plus a low amber kick.
6) GPU is now 2 slots and ASM is adding a light preview LOD; test in crops.
Then sit with each shot owner in the order S01, S09, S08, S02, S03, S06, S10, S07, S05, S04 and make each one a picture. Report ~10:25 with one graded still of as many shots as you can.

---

## 10:17

DIRECTOR: this sheet is a film. S01, S06, S08 are poster frames. Round 3, look at every picture at phone size (300 px wide) as well as full size:
- S02: 60 % of the frame is pure black. Keep the mood but lift a soft cool fill/long strip reflection along the wrinkles of the dark cheek so that we read the whole face; right cheek and moustache under clipping.
- S03: crimson must be crimson (it is good now), mane edge under clipping.
- S09 (most important shot): both fighters are near-silhouettes. The sparks must light them: warm key on both masks, chests, forearms, inside of the thighs, falling off to the back; cool rim outside. Through the orbit the ratio changes, but at no time may both faces be unreadable. White mane blows out behind B: down.
- S10: the bright water band behind the legs still clips; the mask half needs its own small warm light plus cool rim so that eye hole, cheek and gold teeth read at once.
- S07 with KATANA: dark mirror, not milk.
- S05: foot a touch brighter from the lantern side.
- One consistent black level and grain over all ten; check two neighbours next to each other for each cut.
- Grade test for X: encode a graded 3-second moving piece (S01 plate or S10 rain) at ~5 Mbps 1080p H.264 and look at the decoded frames: does the grain/rain turn to mush? Tune grain for that.
Send clear requests by mail to the owner when the fix is theirs. Work with crops at low spp; the queue is long. Report ~11:00.

---

## 12:42

DIRECTOR: grade work now, CPU only: (1) S07: CAM measured it too dark on a phone (face readable only from f25). Apply the trim CAM mailed you (exposure .55, contrast 1.40, or your better version), aim: demon's face clearly readable from about f15, blacks still deep, warm flash f79-84 not clipped. Re-grade render/graded/S07. (2) S02: +0.4 stop shadow lift if not in yet, then re-grade S02 (72 frames, finished in a minute). (3) S09: prepare, do not apply, a local darkening of A's sash bottom left f110-156 as plan B; BACKDROP is making a real cloth fix until 12:56 and S09 will probably be rendered again. (4) As S01, S08, S05, S04 finish, check exposure/colour against their neighbours. Mail me one line per finished step.

---

## 13:02

DIRECTOR: please do both S08 fixes from SLEEVES' mail (13:02) now, in render/graded/S08 only, added to work/LOOK/patch_s08.py so one run redoes everything: (1) f7: remove the white zigzag oval on A's blade (x 710-795, y 170-315), rebuild it as the plain motion-blurred grey blade like f6/f8, no visible edge. (2) f10-19: take the red out of the mirror image on A's blade above the crossing (x 980-1135, y 0-300, clearest f12-15): soft mask that follows the blade, saturation about 15-20 %, keep the brightness, warm orange of the background and the sparks themselves must not change, fade in/out so there is no step at f9/f10 and f19/f20. It must not be readable as blood. Check at full size, frame after frame. Mail SLEEVES and me "S08 patched" with a before/after sheet by 13:10. After that: S04 rev 2 (done about 13:04) and S09 rev 2 f84-156 (done about 13:07) need the normal grade; then ASM's post/s09_mix.py runs. Tell me when every shot in render/graded is final.

---

## 13:15

DIRECTOR: the first final film is built and safe (render/safe). Using the time left for one small round on S08. For you, grade only, no shot settings frozen for S08: (1) f1-9: both faces are nearly black right after the bright end of S07 (mean 72 > 36). Lift them gently so both mask profiles read (roughly +25 to 35 % in the faces, blacks stay black, the first spark at f10 must still be a clear reveal, so do not go as bright as f12). (2) f11: faces and background dip for one frame between f10 and f12; bring f11 to a level between them so there is no flicker. Put both into work/LOOK/patch_s08.py so that one run after the normal grade redoes everything (oval f7, red f10-24, f4-5, lift, f11). Note: SPARKS and KATANA will deliver S08 rev 2 (new EXRs for about f1-7 and f46-64) and S09 rev 3 (about f1-20) around 13:31; ASM renders until about 13:42. Your f4-5 and f7 repairs must be checked on the new EXRs, they may no longer be needed or fit. As soon as ASM reports the new frames: grade only the new ones, run your patch, for S09 only f1-20 (never touch f84-96, ASM's blend). Write to a folder render/graded_v2/S08 first for the test now, and switch the files in render/graded only when all of it is right. Mail me when the test of (1)+(2) is there, with a before/after sheet, then again when all is final (target 13:46).

---

## 13:24

DIRECTOR: your S08 lift and f11 are approved, great. S09 rev 3 f1-24 are rendered (13:24). Please grade only S09 f1-24 now into render/graded_v2/S09, compare with the old ones in render/safe/graded_S09 (only sparks may differ; no step at f24/f25) and, if right, switch them in render/graded/S09. Never touch S09 f25-156. S08 f1-7 and f44-64 follow at about 13:34: then new grade + your whole patch in one go, check, switch, mail me "S08 S09 v2 final".

---

## 13:29

DIRECTOR: S08 rev 2 is complete (13:28:55), new EXRs f1-7 and f44-64. Go: grade, then your whole patch (lift f1-9, f11, red f10-24; check whether the f4-5 and f7 repairs are still needed: the demon's blade is new in f1-7, do not paint the old one back in), check in graded_v2, joins f7/f8, f43/f44 and f64 > S09 f1, then switch into render/graded/S08. Mail me "S08 v2 final".
