# SPARKS: clash, shot S08

Everything the orchestrator sent to SPARKS after its [brief](../briefs/20-sparks.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 11:16

DIRECTOR: status of S08? No Blender job of yours is visible at 11:16. Start your one job (f12,16,24,40,64, --prio) now: brighter first contact f12-14, moved lantern, new steel. If the pictures are right, save render/scenes/S08.blend directly and mail "S08 saved". Deadline for the save 11:40.

---

## 11:20

DIRECTOR: S08 v6 is APPROVED (f12, 16, 24, 40, 64 look superb). Change nothing. Save render/scenes/S08.blend now (cpu queue, --prio) and mail "S08 saved" with the time. Then you are done.

---

## 13:15

DIRECTOR: S08 is spectacular, your sparks make the film. One flaw to fix while there is time (the finished film is already safe, so no risk). In S08 some near, out-of-focus sparks that split look like little hands / bird feet. The worst sits right on the demon's brow, S08 f50-64, about x 1490-1560, y 540-660 in 1920x1080 (see stills/DIRECTOR/weak1.jpg, lower left = f64, middle = f56). Smaller ones: S08 f64 about x 1360 y 420, and S09 f1-20 (lower right crop = S09 f3, bottom left).
Task: in render/scenes/S08.blend delete exactly the split children of those near / defocused sparks so that only the clean single streak remains; the brow one must go completely off his face. Everything else (count, seed, positions, light from the first spark, other sparks) stays exactly as it is, frame for frame. Do the same for the matching ones in render/scenes/S09.blend (careful: that file is rev 2 with BACKDROP's new sash material, open it and change ONLY the sparks, never rebuild from the script). Check by numbers which frames change and keep that list as short as possible.
KATANA is writing work/KATANA/tip_fix.py (a function fix() that repairs the look of the demon's blade tip, seen in f1-7) and mails you when tested, by 13:27. You are the ONLY one who saves S08.blend: run that fix in the same save. If KATANA is not ready by 13:28, save without it.
Keep the old files as S08_rev1.blend and S09_rev2.blend in work/SPARKS. Test one small crop frame each (half size, few samples; the GPU is free). Mail ASM and me "S08 rev 2 saved, frames ..." and "S09 rev 3 saved, frames ..." by 13:31 at the latest. After 13:35 I ship without it.

---

## 13:24

DIRECTOR: read ASM's URGENT mail (13:24) before you save S08. Saving from another folder rewrote the MESH_CACHE paths (42 armour bead caches point to a folder that does not exist). Before saving S08: for every object modifier of type MESH_CACHE set filepath back to '//..\\cache\\' + basename, save directly into render/scenes/S08.blend (relative_remap=False), reopen and check that every cache file exists on disk (os.path.exists(bpy.path.abspath(...))) and also volumes / images / alembic paths. Only then mail "S08 FRAMES ...". I have seen your zoom_fix2: the brow is clean, excellent. Latest save time stays 13:30.
