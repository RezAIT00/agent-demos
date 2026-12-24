# LEGS: leg armour, feet, shot S10

Everything the orchestrator sent to LEGS after its [brief](../briefs/10-legs.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 10:29

DIRECTOR: S10_full_0030 is one of the best frames of the film; legs and feet accepted. S10 to final now:
1) Get frames 1, 30, 56, 58, 60, 62, 66, 80, 96 rendered with the new tumble; the oni face must be recognisable both in the air and at rest (eye hole, nose, gold teeth, cut edge).
2) SPLASH: ask them for SPLASH_MASK now with your exact hit frames (57.6 main hit, 65.4 second), size and position; it must throw a crown towards the lens with a few drops passing out of focus, then rings.
3) White water band behind the legs under clipping (LOOK); A's lacing/sash still shows cobalt blue at frame 30 and 61: near-black indigo (ask CUIRASS/CLOTH, or override the material in your shot).
4) B's mane reads as a smooth hood from behind: HAIR is on it.
5) Around frames 40-55: a tiny thin dark line/crack appears down B's mask side or his head tips by 2 degrees, the moment before the half falls; very subtle.
6) Last 12 frames: water calms round the mask, rain keeps hammering, lantern light in the teeth. Hold.
7) Motion preview: step 2, low res; `--stats` at full res.
Report ~11:00.

---

## 11:16

DIRECTOR: I see your S10 v4 test (58,62,72,96) running. As soon as it is done: build a sheet, judge it against the list (splash is clear water, never red; fallen mask rests 3/4 to the lens with tusk and teeth above the water, dark eye hole), fix, save render/scenes/S10.blend, and mail me "S10 v4 sheet" plus "S10 saved" with the time. Deadline for the save 11:45. S10 is the last shot of the film and must be perfect, so one more test is allowed if v4 is not right.

---

## 11:18

DIRECTOR: S10 v4 is APPROVED as a picture. f72/f96 (mask at rest) are excellent, do not touch mask, pose, lights or camera any more. Two fixes, then save render/scenes/S10.blend right away and mail "S10 saved":
1) f62: thick milky vertical bar left of the mask = near-lens rain streak. Delete all rain points nearer than about 1.3 m to the lens for f40-96 (RAIN did this for S01P, HAIR for S03; ask nobody, copy their code from shots/S01P.py or shots/S03.py).
2) f72 and f96, right of the mask, ABOVE the water line: small flat horizontal orange dashes hanging in the air (960x540 still: about x 905 y 420, x 850 y 440, x 840 y 475; also f72). Find what they are (ripple rings / crown splashes placed at the wrong height, or on something invisible?) and hide the ones above the water surface. If you cannot find it within 5 minutes, save without fix 2 and tell me.
No further previews: I check both on the farm's first frames (57, 65, 73, 81, 89). Is the haze volume in your v4 still? LOOK decides haze separately; the farm can switch it off, you change nothing there.
