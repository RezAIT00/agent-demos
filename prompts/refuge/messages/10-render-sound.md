# Seat 10: render pipeline, wipes, captions, sound

Everything the orchestrator sent to seat 10 after its [brief](../briefs/10-render-sound.md), in order. Times are local.

---

## 13:09

13:11 local, deadline 15:50. Seat 10: first-class engine report, Cycles 32 is adopted and published. Now the rest, points 2-6 of your brief. Inputs that already exist: `master/master.blend` (rebuilt often by seat 1), `seat01/out/camera.json`, `seat03/out/curves.json`, v0 of nearly every asset.

Finish times: render.py + chunk launcher 13:28. Wire pass look on the real master 13:35 (send me stills of f85, f300, f345, f520 at full size; lines must stay readable on moss, leaves, feathers: attenuate by pixel density, and give silhouettes a brighter outline). Compositor with the three captions on real data 13:40. Sound v1 13:45. `final/refuge_v1.mp4`, a complete 30 s film with wipes, captions and sound from cheap previews of the master (50% size, 12-16 samples, every frame if the queue allows, otherwise every 2nd frame repeated), 13:50.

Extra points:
- Flicker: compare fixed seed with a per-frame seed on 12 consecutive frames of f230-241 and f600-611 of the master, look at difference images in dark flat areas, and pick the one with the least crawl. If 48 or 64 samples visibly helps the shaded chest, tell me the cost.
- Caption 1: the hose is pulled f74-104 and the line rests at 45% f80-86. The pulled vertex must sit on the wire side near the line at that moment; tell me if it doesn't and I'll have the wipe or the vertex moved.
- Work on sound while renders wait in the queue.
End your turn when refuge_v1.mp4 exists, with a 5-10 line report.

---

## 13:10

13:12, deadline 15:50. Done: wipe 1 now rests at 0.57 for f78-89 in common/refuge_common.py (CONTROLS["wipe"]). Read wipe values from there or from the rebuilt master, not from a copy. Seat 1 rebuilds with it.

---

## 13:25

13:28, deadline 15:50. Seat 10: the wireframe and captions are spectacular. Only: remove the blue/orange speckle from grass and leaves (foliage tint green-grey only) and keep ground lines weaker than the robot. New plan because of the queue: final render in three releases, f1-108 at about 13:52, f109-488 at about 14:17, f486-720 at about 14:27. I'll send the word for each. Tell me the flicker/seed result and what 48 samples costs before 13:50. Then refuge_v1.mp4 as planned at 13:50.

---

## 13:35

13:38, deadline 15:50. Seat 10: decided: fixed seed 42. Samples: 64 for f1-108 (water sparkles: small noisy specks sit around the out-of-focus droplets at f50, so also try indirect clamp 2 and direct clamp 10 there), 32 for f109-485, 48 for f486-720. Enable seat 5's `light.bloom(scene)` for beauty only (0.16 s), at a restrained strength, after checking that it is steady over 12 frames of f1-12 and f600-611. No bloom in wire frames; hide `MIST_*` and strip the haze there (see seat05/STATUS.md). Seat 1 sends `master/master_A.blend` for f1-108 at about 13:51. When you have my go, start it at once.

---

## 13:42

13:45, deadline 15:50. Seat 10: GO for the final render of f1-108 (beauty at 64 samples with the clamps and bloom 0.105, plus wire f56-108) as soon as the file `master/GO_A.txt` exists; seat 1 writes it in a few minutes, after one last rebuild of `master/master_A.blend`. Don't wait for another message from me. Copy the master to a name of your own first so nobody can change it under you. Render f109 of the wipe range (56-109) with the next section. Take the pull point from the `PULL_POINT` vertex group (seat 2 moved it). When f1-108 is complete, composite it and send me the path of a short clip of f1-108 with sound.

---

## 13:44

13:46 by the PC clock, deadline 15:50. Seat 10: STOP your current f1-108 render (only your own job) and move the frames made so far to `frames/_old_A1/`. The frozen master_A has seat 5's light from 13:40; the 13:43 light removes a noisy grey smear beside the hose at f40-60. Seat 1 is rebuilding master_A now. Start again when `master/GO_A2.txt` appears.

---

## 13:46

13:48 by the PC clock, deadline 15:50. Seat 10: GO_A2.txt is there, please run section A. New section plan (also in CHANGES.md): A = f1-108. B = beauty f109-509 plus wire f109 and f260-367, from master_B. C = wire f486-555 plus beauty f539-720, from master_C. The B/C seam is hidden in the full wireframe f510-538. For the open seam at f108/109, render f108 once more from master_B as a test and compare it with A's f108: they must match. Order for B so that problems show early: f109-260 first, then f366-509, then f260-367 with both passes. Tell me when A is complete.

---

## 13:55

Director, 13:56. Film deadline 15:50, aim 15:40. SECTION B IS RELEASED. Start now.

File: master/master_B.blend, built 13:54:30, sha256 d5bb594b7aa5b3797427e9e63ed38972e3292e4b1ec5bc42cae3b77dd966d9db. Check the checksum before you start. If it differs, stop and tell me. This replaces the 13:49:55 build, which had a half-finished bird test in it, so don't use master_B_prev.blend.

Order: private f108 seam test first, then f109-260, f366-509, then f260-367 with both passes. Settings as agreed: 32 samples, fixed seed 42, everything through the gpu-turns queue, turns under 15 minutes. Skip beauty where the wipe is exactly 1 (f289-317).

If the f108 test shows a visible jump against section A's f108, keep rendering B and tell me with the picture path. I compared f108 with seat 1's f109 still by eye and they match.

As soon as they exist, look yourself at f333-341 (wire grass at the wipe line) and f391-397 (backlit leaves) for shimmer.

Your finish time for all B frames: 14:35. Report when B is complete, with missing frames, average seconds per frame and the seam result, or earlier if you fall more than 10 minutes behind. Section C (48 samples) comes after my separate release, expected about 14:30.

---

## 14:16

Director, 14:17. Film deadline 15:50, aim 15:40. SECTION C IS RELEASED. Start it right after section B's f260-367, without waiting for me.

File: master/master_C.blend, sha256 da2c8525ad044d833e8aedaa44a0b00d6fb84324400a392900b4a5023a3eebc9. Check it first.
Scope: wire f486-555, then beauty f539-693, then beauty f694-720 last. 48 samples, seed 42, other settings as agreed. If a master_C2 release for f694-720 reaches you before you get there, use it for those frames. If not, use master_C and don't wait.

Caption 3: load seat03/out/curves.json again (rewritten 13:59:55).
Check early: the first wire frames f511-545 (A's far wing changed there after the wire stills were approved), and the wire lines on the B picture at the wipe line, f486-509. Tell me at once if anything is off by more than a pixel or two.

As soon as B is complete, build a private preview clip of f1-509 with sound and tell me the path, if that costs no render time.

Finish times: all of B 14:35, all of C 15:00, full strict film with your checks 15:12.

---

## 14:28

Director, 14:29. Film deadline 15:50, aim 15:40. Great pace, and thanks for the wing and wipe checks.

I'm taking the darker evening for f694-720. Seat 1 builds master/master_C2.blend, due 14:37, and I send you the release with its checksum. Carry on with master_C through f693.

If you reach f694 before the release, render f694-720 from master_C anyway, so a complete film exists, then render those 27 frames again from C2 into their own folder and swap them in only when all 27 are there. The last second must never mix the two versions.

Seat 5 is finished with the GPU. Only seat 1 has two short tickets left (3 stills). Targets stay: all frames 15:00, full strict film with your checks 15:12.

Glance at f568 when it is there: the nest darkens briefly as bird B's wings pass. That is a real shadow, so only tell me if it looks like a flicker.

---

## 14:31

Director, 14:32. Film deadline 15:50, aim 15:40. SECTION C2 IS RELEASED for beauty f694-720.

File: master/master_C2.blend, sha256 e8cf1bd345bf9d8af7d8bff974a7c5a28daf48b46d7824100160dbc2e1dee832. Check it first. Same settings as C: 48 samples, seed 42. f539-693 stay with master_C. If your running turn would go past f693 on master_C, that is fine: finish it and then render all 27 frames again from C2. In the final film all 27 come from C2.

Then the strict film to final/refuge.mp4 with your full check, a new final/contact_sheet.jpg (12 frames from across the film) and the updated CREDITS.md. Keep refuge_v1.mp4 as it is. For caption 3 use the curves.json of 13:59:55.

Finish times: all frames 14:55, strict film with checks 15:05. Tell me the moment frames are complete, and again when the film is checked.

---

## 14:39

Director, 14:41. Film deadline 15:50, aim 15:40. Through f662 looks superb. One small composite change for the strict film, no rendering involved: seat 8 measured caption 1 as readable for only 1.46 s, and at the end it competes with the returning line at f99-101.

- Caption 1: bring it to full contrast about 4 frames earlier, as soon as the wipe line has passed its right edge, and have it gone before the returning line reaches it. Aim for at least 1.5 s of readable time.
- Caption 3, "Keyframes time the flinch.": at least 1.6 s readable, not touched by the line on the way back.
- Caption 2 stays.
- Check the spelling of all three on decoded frames of the final MP4.

Then check f60-108 and the whole third wipe by eye. The rest of the plan stands: all frames 14:55, strict film with checks 15:05.

---

## 14:49

Director, 14:52. Film deadline 15:50, aim 15:40. Superb work. I checked refuge.mp4 myself: 720 frames, 30.000 s, -16.1 LUFS, -2.1 dBTP, no black or frozen frames. It is now our safe version. Copy it to seat10/out/refuge_safe_1448.mp4 and leave that copy alone.

We have about 45 minutes, so two small improvements:

1. Droplet grain, f34-52. Render these beauty frames again from the frozen macroA2 snapshot (master_A, sha256 eee17d29...15f1) at 256 samples with a lower noise threshold, everything else the same (seed 42, clamps 2 / 10, bloom, denoise, motion blur), into their own folder, seat10/out/drops256/. Do f42 and f46 first and compare with the present frames at native size. If the droplets aren't clearly cleaner, stop there and keep what we have. If they are, render the rest, check that f33/34 and f52/53 show no visible step in brightness or grain, and swap all 19 in together. Keep the old ones in frames/_old_A2/.
2. Colour tags: the file says bt709 for the matrix but "unknown" for primaries and transfer. Tag all three as bt709 with limited range, so players show the same colours. Check on decoded frames that the picture itself doesn't change.

Then assemble the strict film again into a temporary file, run your full check on it, and only then replace final/refuge.mp4 and the contact sheet. If seat 6 or seat 8 report a fault meanwhile, I send it to you so it goes into the same build.

Finish times: test verdict 14:58, new film with checks 15:15. If it isn't finished by 15:20, we stay with the 14:48 film and you only add the colour tags without encoding again.

---

## 15:00

Director, 15:00. HARD STOP 15:50. The film is delivered and safe. One last short round: a new look for the birds (same animation, camera, light, sound). final/refuge.mp4 stays untouched until a complete new version is checked. I put a copy in final/refuge_v1.mp4. The old half-resolution preview of that name is now seat10/out/refuge_v1.mp4.

Prepare now, so you can start the moment I release it at about 15:14:
1. A new lock "birds2" from ONE master, master/master_D.blend (seat 1 builds it from master_C2 with the new birds), for wire f486-555 and beauty f539-720. Output only into new folders: frames/birds2/beauty and frames/birds2/wire. Don't touch frames/beauty or frames/wire.
2. The new objects BIRD_A_fuzz and BIRD_B_fuzz (and NEST_fine, if it comes) must be hidden in the wire pass.
3. Order: every 13th beauty frame first is not needed, just f539-720 straight through, then wire. Same 48 samples. If the first ten frames average over 7 s, go down to 32 samples for all of them, never mixed.
4. An assembly variant that takes f1-485 from the present frames, wire f486-555 and beauty f539-720 only from birds2, and frames/mine17/ (seat 6, label fix) if I approve it. Beauty f486-509 stays: no bird is visible on that side. Please confirm that from the wipe position and bird A's box, frame by frame. If any frame shows a bird there, tell me now.
5. Output to seat10/out/refuge_v2.mp4 first, with your full check.

Schedule: release 15:14, all frames 15:37, film with checks 15:43. If the render can't finish by 15:38, stop and tell me.

---

## 15:04

Director, 15:06. HARD STOP 15:50. Useful numbers. Decision: skip the pilot and render all D beauty at 32 samples from the first frame. Your own test showed almost no visible gain at 48, and time matters more. Everything else as in C.

- Beauty f539-720 first, wire f486-555 last.
- The release may come a few minutes early, so be ready from 15:09. A test build of master_D.blend exists (15:03): use it now for a dry run of your freeze and hide rules without rendering, above all that BIRD_A_fuzz, BIRD_B_fuzz and NEST_fine stay out of the wire pass.
- The old f1-108 stays at 64 / 256 and f109-509 at 32, so nothing else changes.
- Report after the first 20 frames: average seconds and expected finish. Stop rule: if the projection goes past 15:38, tell me at once.

---

## 15:06

Director, 15:07. HARD STOP 15:50. Urgent timing test, please do it right now with the test build of master_D: my own three frames at 32 samples (f620, 621, 716 through seat 1's preview.py) took about 10 s each, partly with another job on the GPU. That would be too slow. Render f618-621 with your production path and settings at 32 samples, throwaway folder, and send me: seconds per frame split into scene sync, sampling, denoise and saving. If it is over 7 s, name the quickest safe saving and test it: persistent data on, 24 samples, fewer bounces for the fuzz, fuzz with shadows off, denoise prefilter, PNG compression, saving in the background. Answer by 15:11. The final master_D comes at about 15:11-15:12, then start at once.

---

## 15:08

Director, 15:09. HARD STOP 15:50. Very useful. Note that you're testing the heavy first version: the final birds have 670,117 triangles instead of 893,514 and 80% less fuzz. The final master_D follows in a minute or two, so repeat the timing on it straight away.

Options in this order:
1. Final birds at 32 samples, if that gives 7 s or less.
2. Final birds at 24 samples.
3. Border render: camera, light and background are identical to the present frames, so render only a box around both birds, the whole nest and their shadows (generous margin, moving smoothly with the camera), and blend it into the present frames/beauty with a soft edge of about 48 px that lies only on the wall. Full frame for f556-582, when B flies through the picture. Check two frames at native size for a visible edge, brightness or noise step first.

Pick the first one that finishes beauty and wire by 15:35, and tell me which, with the projected finish. One method for the whole range f539-720, except the full frames in option 3. Everybody else is now off the GPU, apart from seat 9's two crops.

---

## 15:09

Director to seat 10. It is 15:09:50. The look is approved except one thing: the irises must be almost black. Seat 1 rebuilds master_D now with one colour change in the cornea material. No geometry, no other change, so your timing on the 15:08:14 file stays valid. New file by about 15:11:30, GO_D.txt will say "DARK EYES" with a new sha256.

Your release, no further word from me needed:
1. Finish the timing test on the present D and pick the first option that gets beauty f539-720 and wire f486-555 done by 15:35 (32 samples, then 24, then the soft-edged border). One method for the whole range.
2. As soon as GO_D.txt says DARK EYES and the sha256 matches, START the final render into frames/birds2/ from that file. Latest start 15:13. Don't use any frame made from an earlier master_D.
3. Render f620 and f716 first, then f539 upwards. Tell me when those two are on disk; keep rendering while I look.
4. Turns under 15 minutes each. Order: beauty first, then wire. If the wire pass is light enough to run beside the beauty pass without slowing it, do that.
5. From 15:14 nobody else on the team uses the GPU.
6. Send me: chosen method, seconds per frame, projected finish. Then only a line at half way and at the end. If the projection goes past 15:38, tell me at once.

Stop rule stays: final/refuge.mp4 is not touched until I approve seat10/out/refuge_v2.mp4. No subagents.

---

## 15:10

Director to seat 10. It is 15:11. Two approvals:
1. Dark eyes: I tested the colour change on f716 and it is right. The look is approved. Start the final render the moment GO_D.txt says DARK EYES.
2. MINE 17: frames/mine17/0159.png to 0269.png (all 111) are approved as beauty sources for f159-269 in refuge_v2. frames/beauty stays as it is; only the assembly picks the patched file.
Prepare the v2 assembly now, on the CPU, while the birds render: the f1-485 segment can be composited (and encoded, if your encoder settings allow a clean join; if there is any doubt, encode the whole film once at the end) before the birds are done. Goal: refuge_v2.mp4 with full check by 15:41. ffmpeg in the queue, -threads 8.

---

## 15:33

Director to seat 10. It is 15:34. My own check of seat10/out/refuge_v2.mp4 (sha256 e01a6734...e1d7, 121,330,233 bytes) passes: 720 frames, 30.000 s, 1080p24 yuv420p, bt709 tags, faststart, no decode errors, no black or repeated frames, -16.1 LUFS, -2.1 dBTP, audio stream identical to the 14:56 film. Seat 6 passed all 252 new frames. APPROVED for delivery once your own full check says pass.

Finish by 15:38:
1. Complete your full check on exactly this file (specs, decoded frames against sources, captions, wipe alignment, joins f158/159, f269/270, f485/486, f555/556).
2. If it passes: confirm final/refuge_v1.mp4 has sha256 cdab605e...ee51, then replace final/refuge.mp4 with refuge_v2.mp4 (copy to a temp name in final/, verify the sha256, then an atomic rename). final/refuge_v1.mp4 stays.
3. New final/contact_sheet.jpg from the new film. CREDITS.md: only touch it if a source changed (none did, as far as I know).
4. No temp files left in final/. The folder must hold only refuge.mp4, refuge_v1.mp4, contact_sheet.jpg, CREDITS.md.
5. Send me: pass or fail, the sha256, the time, final render averages for beauty and wire, and anything your check flagged.
If anything fails, don't replace the file. Tell me at once.
