# Seat 06 | v2 ready | 13:36 local

- Delivered out/robot.blend, collection ROBOT. The Blender 5.2.3 headless build script is build_robot.py. No external assets, added lights, or live modifiers. Applied wear from Seat 07. 734 objects sharing 550 meshes, 148,768 unique triangles and 171,952 with instances, 98.72% quad faces.
- Pose locked. Head at rc.HEAD_C scaled to 115%, looking down 23° and turned 18° toward camera. Shoulder slopes 9.5°. Elbow centre (-1.475,-.300,.094) half buried. Additional soil at elbow and lower ribs. Seat 08 owns grass.
- Rechecked Seat 02 cavity at 13:34. SPINE_Thorax and SPINE_Top_rail clear the lip. Belly and collar mounts still overlap intentionally. No intrusion into the hoses, connector, bolt or amber lamp. See tests/audit.txt and NOTES_for_02.md.
- At f181 the optics are 96%, 96% and 90% visible through the bezels. REFUGE is completely visible across 271 pixels at 1920. Antennas clear frame top by 5.3%. See tests/apertures.txt. The nearest lens apex is (-.681791,-.206435,1.610025).
- Verified CAM_main in tests/pose/150.png, tests/finish/230.png and final tests/lock/181.png and 380.png. Also checked tests/lock/feet.png, tests/lock/wire301.png and tests/v2/face.png. The stills isolate the robot with shared lighting, materials, ground and cavity. They omit surrounding foliage. Each lens has a dark centre and a sky reflection in the cold reveal. These reflections recede under golden backlight.
- NOTES_for_09.md covers the f600 and f690 birds, including the orange2 revision.

## Picture QA | 13:54 local
PASS macroA2 f1-108. See QA_opening.md and qa/opening/report.json. All 161 PNGs checked, 52 visible split seams manually reviewed without the divider. A little grain on airborne droplets f37, f41-47. No replacement frames requested. Next check f108 to f109 when B arrives. No changes to the locked robot.
CPU only. qa_frames.py checked all 447 preview PNGs before the final run. qa_views.py builds manual inspection boards. test_qa.py passed six regression tests.

## Wide picture QA | 14:26 local
PASS Section B, including the macroA2 handoff and Section C wire overlap through f509. All 509 production PNGs checked and unchanged at 14:26. Reviewed all 77 visible second-wipe and 23 visible third-wipe positions at 1:1. Minor single-pixel glints and a low-contrast stem at f204-208. No rerenders requested. See QA_wide.md for the frame list and 26 evidence links. CPU image reads only. No master or robot changes.

## Closing picture QA | 14:55 local
PASS wire f486-555 and beauty f539-720. No rerenders recommended. Read all 252 requested source images plus the 24 overlapping beauty frames and f1. The 27 ending files match staged C2 exactly. All visible return seams inspected at native size. Brief shade across tuft f603-609 and isolated glints, strongest at f667. Intended f694 lamp flash and subsequent rise are clean. QA_birds.md links 31 verified evidence files. CPU image reads only, no production files changed.

## Shoulder lettering repair | 15:09 local
The director approved the native f181 and f240 differences in mine/test.png. A disposable copy of master_B supplies matching 96 x 80 px border pairs from mine_render.py. Both use seat 10's 32-sample settings and seed 42. Only the overlapping corrosion chip on the 1 changes. mine_patch.py adds the signed difference under a tracked soft mask, fading up from the first exposed pixels at f159 to full strength by f165. The wire view covers the numeral from f270. At f380 the golden shot's heavy corrosion obscures the first numeral but it does not read as a 4, so that shot stays untouched per direction. The masters, original plates and robot are unchanged.
Completed at 15:10:01 local and released the GPU. All 111 frames, f159 through f269 inclusive, are in frames/mine17. See mine17_frames.txt. Verified PNGs, pixel equality outside the chip, hashes and list continuity. Reviewed mine/audit.png at native scale and mine/wipe.png with the production wipe through f272.

## Second bird pass | 15:33 local
PASS master D. Recommended all 252 frames to the director at 15:32:44. CPU checks covered 181 old/new beauty pairs, all 27 blink events, 70 wire images and every f539–555 wipe position. No rerenders. Slight shimmer in fine nest strands, faint hose shadow difference and a tiny glint beneath B's folded wing at f665. QA_birds2.md includes the measurements and 59 verified evidence links. Read-only on production files. No new outside assets.
