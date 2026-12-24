# SPLASH: water splashes, shot S05

Everything the orchestrator sent to SPLASH after its [brief](../briefs/19-splash.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 11:16

DIRECTOR: S05 rev 2 f49 is rendered (render/graded/S05/0049.png, crop stills/DIRECTOR/s05_49crop.png). Much better, but the centre patch is still flat white with almost no detail, it reads like paper. Please lower the key in refraction further: 40% to f35, 12% at f39, then about 3% from f42 to f54 (smooth keys, no jump), so the sheet shows the misty background and only thin bright edge lines. Leave everything else alone. No previews (memory is very short): save render/scenes/S05.blend through the cpu queue with --prio and mail "S05 rev 3 saved". Frames before 41 stay as they are. The farm renders f49 as the test.

---

## 11:17

DIRECTOR: important, ASM measured that rev 2 changed NOTHING at f37/41/49 (f49: 8.56 % of the flame area above 1.0 in both saves). So the dimming in the saved file does not act in the render. Find out why before saving rev 3: is the keyed value really evaluated (driver/fcurve on the right datablock, light path node in the light's shader versus an emission mesh, clamp, wrong object = the patch may be the back light or the flash card and not the key)? Prove it with ONE tiny render of f49 from the saved file (scale 0.25, 16 spp, crop on the flame, --prio), old versus new number of pixels above 1.0. Then save rev 3 and mail me the two numbers. The farm holds 36-54 and works on other shots, so take the 10 minutes you need.

---

## 11:19

DIRECTOR: ASM solved the S05 white patch (picture tmp/v/s05t.png): it is the key seen THROUGH the film; the Light Path dimming does not reach it. visible_transmission=False on LOOK_KEY + LOOK_KEY_WATER brings the share above 1.0 from 8.56 % to 0.16 %. Do this in rev 3: two copies of the key, one normal, one with visible_transmission=False, sum constant, fade from the normal copy to the other over f33-40, leave about 2 % on the normal copy for a small glint. Remove the old Light Path dimming if it no longer does anything. Save with --prio, mail "S05 rev 3 saved" plus the measured share at f49. Stop your own clamp tests.
