# ASM: assembly and render

Everything the orchestrator sent to ASM after its [brief](../briefs/01-asm.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 10:30

DIRECTOR: you are carrying this production, thank you. Decisions:
- GPU-exclusive windows of up to 4 minutes: yes, whenever you need them (use --prio or set gpu slots to 1 and back). Announce nothing, just do it.
- Render budget: 882 frames. Farm must start with the first approved shot at ~11:20 and end by 13:25: about 7500 s, so AVERAGE 8 s per frame at 1080p on an otherwise idle card. Suggested split (s/frame): S01 6, S02 7, S03 8, S04 7, S05 8, S06 6, S07 6, S08 8, S09 12, S10 8. If a shot cannot reach it: first bounces/materials (merge wet film into fewer BSDF layers, no nested transparency, glossy 2-3, transmission 4-6 only where drops matter), light count, hair LOD; second 48 -> 32 spp with OIDN/OptiX temporal-safe denoising; last resort render that shot at 1600x900 and upscale. Tell me which knob you pull per shot; no visible flicker or smeared detail.
- Overrides: apply render settings centrally per shot in the farm so owners cannot break them.
- You collect the scenes yourself: at 11:00 mail all shot owners their --save slot, run the saves in an order that keeps memory safe, and do a farm dry run with 3 real frames per shot at final settings. Compare look with the owner's still (LOD, wet, light identical).
- Continuous EXRs go to render/frames/<Sxx>/ ; tell SLEEVES (motion QA), LOOK (grade) and CAM (edit.py) the path pattern.
Report at ~11:00 with the table (s/frame, VRAM, RAM, chosen settings) and the dry run result.

---

## 11:16

DIRECTOR: S07 and S04 are approved and in the farm. Your S10 haze test (pid 152848, fin.py S10 50,51, 16 GB) doubles LOOK's side by side and leaves only 2-8 GB commit free: please stop it now. LOOK sends me the S10 haze picture. Then your one job is the farm: keep it running without gaps, set procs 2 as soon as commit allows (previews stop 11:25), check the first frames of each shot for missing textures/black frames, and mail me at once on failures.

---

## 13:15

DIRECTOR: great work, the first final is built and safe in render/safe. One last small farm round until 13:42: SPARKS saves S08 rev 2 (split near sparks removed, about f46-64, plus the demon's blade tip f1-7 from KATANA) and S09 rev 3 (same sparks, about f1-20) by 13:31. Please keep the farm alive with both workers and warm. The moment SPARKS' mails arrive, you may approve them yourself with exactly the frame lists they give, at most 30 frames for S08 and 24 for S09 (comma lists work), S08 first. Before that make a safe copy of the current EXRs and of render/graded/S08 and S09 (render/safe/graded_S08, graded_S09). Check that new frames match their neighbours at the joins (S08 f7/f8 and f45/f46, S09 f20/f21, S08 f64 > S09 f1), tell LOOK which frames to grade. If anything looks wrong or it is later than 13:44, restore the safe copies and tell me: then the first build ships. When the last frame is done and accepted: shut down farm, workers and guard cleanly, only our own processes.
