# Seat 07 | 15:07 local | Bird look 2 FINAL

- out/feather2.blend and feather2.py are the new files. The group S7_feather retains all six controls and uses pigment, quill and S9_bar. Notes in NOTES_look2.md. Original feather.blend, feather.py, materials.blend, master and film untouched.
- First usable round at 15:02:38. Revision 2 published 15:04:48. Confirmed in seat 09's staged 15:06:33 bird file by validate_look2.py -- --embedded --staged. Seat 09 owns final bird publication and the latest cream-tip shape and eye pigment. No external artwork.
- Native Cycles crop checks tests/look2b_620.png and tests/look2b_716.png, with the 15:04:25 bird2 geometry and revision 2 surface loaded into master_C2 in memory, delivered to the director. This test predates seat 09's narrower cream panels and cornea adjustment. Lower contrast small feathers, matching single-lobe fuzz, dark eyes and one catchlight, feather-specific changes in tone and hue. Warm under amber light.
- Cycles OptiX two-frame test took 10.34 s at 24 samples. First comparison inherited Eevee from the master and ran 50 s with compilation, so it cannot establish a render-time delta. Both subsequent Cycles tickets were below 11 s.

## Original handoff

- out/materials.blend has all 16 contract materials with fake users and CTRL.ageing drivers. Rebuild with build_materials.py. Call wear.bake_wear(obj) from wear.py after modelling bevels. All procedural, no external assets, UVs or images.
- Full-size CAM_main checks f8, 32, 37, 56, 85 in tests/macro2_* and finalmacro_*. The bolt is dark on one side. Connector checked separately in focus in finalmacro_086.png. Wide and nest checks use production light and camera without forest or terrain. See NOTES_for_02.md and NOTES_for_06.md for the wire tip near the brim.
- Ageing 1 preserves 97.9% of REFUGE and 94.7% of the yellow in isolated masks. MINE 17 weathers more. R-2 is rustiest. Lenses catch sky glints. Struts are opaque.
- validate.py passed all 16 materials at ten frames in Blender 5.2.3. About 0.13 ms/frame for drivers and boxes. Initial f181 comparison +40 ms at 960×540 and 24 samples. GPU contention made the 32-sample v2 comparison inconclusive. verify_feather.py passed all five plumage material families.
 
At 15:07:30 the published seat09/out/bird2.blend from 15:06:59 passed validate_look2.py -- --embedded. Revision 2, all material assignments, crown masks and group interface confirmed.
