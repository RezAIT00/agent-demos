Start: 2026-12-21 13:35:40
0:03 WebGPU proven headless on NVIDIA lovelace (not fallback), screenshot correct
0:12 agents A, B, C sent out
0:17 lead renderer first draft written (blocks, probes, trace, denoise, reflect, resolve, TAAU), first run
0:20 first integrated frame: real world + sky + post + traced light, no validation errors
0:31 perf baseline (no foliage): 48 fps at 5120x1440 High with GPU shared; optimising
0:35 look round 1: foliage, far terrain, mist, canyon live; notes sent to A and B
0:45 round 2 (10 views): soft-cloud, exposure, far-terrain, needle, edge-outline and masonry-look notes; perf valley 55 fps at 5120x1440 High; motion sequence stable
0:55 perf (valley, full game): 82 fps 5120x1440 High, 100 fps 2560x1440 High, 99 fps 5120x1440 Performance, 58 fps Ultra. Round 3 (12 views) reviewed: litter rows, night, waterfall, far water patch, birch bark next. Working build: builds/1428
1:00 agents report night, waterfall, rain, sharpening live; offline shader compiler check added (tools/lint.sh); GPU queue shared with another project, waits of 10+ min
1:03 GPU queue rule from the coordinator: at most 2 waiting jobs for the whole team; own tickets merged into shared launches
1:05 motion sequence 2: stable, but flowers left short trails; temporal filter now drops history behind moving things
1:08 round 4 (10 views + 12 from A and B): night, dawn mist, birches, rainy coast close to photographs. Fixed: daylight lingering into night, sky light leaking into caves after a jump, wide stone joints, bare turf steps; A fixed wind phase bug; B rain streaks; C fur highlight
1:14 round 5 (10 views + 6 from B): new conifers, forest rain, storm coast, forest floor, harts read as photographs; launcher test passed; working build in builds/1450
1:16 timing run overlapped with two other GPU jobs, discarded; clean slot agreed for 1:31
1:19 round 6 (10 views): canyon water, storm coast, lake shore, forest rain, night good; new far-cliff lighting gave speckled mountains, sent back to A and changed
1:19 fight test passed: both night creatures hit the player and die to an iron blade (3 and 5 blows), photo mode and 7680x4320 picture ok, 0 console errors. HUD captures ran with 0 errors
1:22 round 7 (5 views): mountains clean, forest rain and terraces better. Fixed after it: black wet soil, dark turf sides, stone plates sticking out of inner corners, a light line on the far sea
1:23 robustness run: 5 window sizes, 3 presets, forced graphics-device loss, no Chrome flags: all pass, console clean
1:26 round 8 (4 views): sea line and stone plates gone, moonlit shore recomposed. Temporal filter made strict from 1 pixel per frame (slow-moving grass smeared), falling leaves given a real leaf shape. Final check script drives the window that Play.cmd opens
1:27 motion sequence 4: grass and flowers sharper while moving, a strip at 8-12 m still slightly soft. Verified build saved; feature freeze from here
1:29 trial of the final check through Play.cmd: title, new world, walk, dig, pause, no game errors, server stops with the window. Two small finds fixed: missing window icon (404), hard dark oval behind hints
1:30 all agents finished; unit tests (8) pass; found and stopped one leftover test browser of ours from 14:39 before the timing run
1:32 clean timing window: GPU alone, but the same settings gave 35 to 114 fps from run to run, so the numbers are not used until the cause is known
1:34 final pictures 01 to 04 taken at 3840x2160 and checked
1:37 final pictures 05 to 08 taken at 3840x2160 and checked; timing script now logs card clocks and runs in time order
1:39 found why timings swung: world building was long finished, but the browser queued frames without limit and in bursts, so short measurements meant little (same rate at every resolution). The game now lets at most three frames wait for the card
1:40 both HUD pictures taken at 5120x1440 from the full game (0 errors); all ten final pictures checked by eye
1:42 with the frame cap, speed follows resolution and quality even while another job uses the card; before it, over 3 seconds of frames could pile up in an uncapped browser
1:42 all three frames-in-flight settings compared under load; three kept. Snapshot builds/1517
1:43 clean timing run with the frame cap
1:44 clean timing, nothing else on the card, three runs each (docs/perf.txt): 5120x1440 High 72 fps, Performance 90, Ultra 36; 2560x1440 High 97; 1920x1080 High 113. Walking and flying through new land at 5120x1440 High: no frame over 25 ms
1:44 final check from a clean start through Play.cmd: passed, 26.5 s, console empty (docs/final_check.txt)
1:45 robustness test repeated with the frame cap: 5 window sizes, 3 presets, graphics device loss all pass
1:47 60 s flight at 40 m/s over 2.4 km at 5120x1440 High: memory steady (JS 90 to 119 MB, card 5.6 GB), no browser tick over 12 ms, no errors
1:47 clean timing of the other presets (docs/perf_small_sizes.txt): 2560x1440 Performance 120, Ultra 49; 1920x1080 Performance 135, Ultra 66
1:49 black edge in the flight's last picture checked: the test camera had flown into a hill; same place from free air is complete, all land loaded
1:49 night fights, photo mode and a 7680x4320 picture repeated with the frame cap: pass, 0 errors
1:50 finished: ten pictures, documents, final snapshot in builds/
