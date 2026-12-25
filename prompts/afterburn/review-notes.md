# Afterburn · Review notes

These are the directions sent back to the artists after reviewing work in progress. Dates, filenames and frame numbers refer to the original production. The sound designer used [the camera projection data](shared/reviews/Rig-movement.json) for the final stereo pass.

## 01 · Aircraft

Love the airframe silhouettes, I reviewed them in renders/Airframe/proof/Shapes.png with the camera and lighting modules. This early pass has a very clean uniform orange/blue look, so please emphasize premium, highly visible real racing livery and decals as you finish. Give both craft large race numbers that read from the wide shots, contrasting graphic panels, asymmetry, physically subtle texel detail/dirt/wear/fasteners. Important angles include frames 1, 29, 137, 344, 412, 960, no need for a new camera test if you can review as part of your existing work.

## 02 · Cockpits and pilots

Please remove the arbitrary speed scaling in assets/cockpit/gen/textures.py and regenerate the screen atlas before handoff, so the visible readout actually matches the km/h derived from your excellent course telemetry, spd=q['v']. Please confirm in your report. Thanks!

## 03 · Skyline

I compared Alpha first frame and DistrictD. In Alpha and AltGrade latest f1 there's a huge near-uniform flat grey wall up high on the right instead of the city. Horizon a dead straight line, worse than previous. See renders/AltGrade/polish/f_0001.png on disk. Please check against latest and fix if still an issue, give us back a richly detailed skyline behind the hero under the balloons (DistrictD f1).

## 08 · Track gates and effects

My DistrictB integration showed an artifact in renders/DistrictB/master/f_0467.png AND f_0447.png (16-bit so convert to rgb24 to review): chalk-white, grainy hollow polygon/arc silhouettes floating 1m above each exhaust against blue sky. You can see the mesh and aliasing. Please fix these; disable offending pressure sheets or reduce opacity, adjust falloff mesh etc as needed. Also reduce uniform white pencil tip trails a bit if appropriate for realism. The fireworks, race gantries & flames look great, preserve that. Please do not edit other artists' files. Let me know how you fixed it.

Arena artist found three firework shells (FX_Shell_-0.16_44, FX_Shell_0.62_32, FX_Shell_0.95_-22) intersect the launch stands or roof. Please lift/relocate to clear if still present, preserving opening impact. Please also check a red piece of confetti crossing the lens f932. Thanks!

Deck artist saw FX_Wash0, FX_Wash1 and FX_Spray1 cut through the deck near 0s. Check if non-intended/noticeable, if so ensure they sit above -5.625m. Thanks.

## 11 · Sound and score

I heard the first mix and like it. Agreed on bringing out the train and crowd. Keep that finish and intense scoring. Camera module timing will follow the plan exactly. If your other work is done before camera.py, just deliver, no need to block on it.

The camera module is here. Please check and refine spatial synchronization on your final stereo mix, same paths, retain an original before revision. In reviews/Rig-movement.json at project root ({{FOLDER}}) I have exported numerical transforms + projected positions for every frame with actual cameras, .data array row [frame index beginning at 1, shot name, camera world position, quat, focal length, relative height, subjects]. Subjects [orange,blue] each contain 6 [x,y,depth] points (center, pilot, nose, tail, fans L/R). x goes from 0 left to 1 right, y 0 top to 1 bottom, depth<0 means behind cam. Check the opening front tracking, blue whip, launch, finish and tune pans based on this especially where hero and rival swap visual sides. Keep other achievements intact. If no substantial issues or noticeable improvements warranted just tell me. No need to wait for final scenes, don't delegate or use desktop sound.
