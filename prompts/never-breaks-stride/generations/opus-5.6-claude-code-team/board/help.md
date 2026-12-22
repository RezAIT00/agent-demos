
### DONE HELP1 Beach camera 8–14.5: closer and alive
RESULT (HELP1): published 20-beach.js. Horse 45-55% of the width 9.0-13.4 (peak 59% at 8.6), whole horse in frame from 7.4, sun passes behind the head at ~12.5; 0-7 and 16.5+ run the old camera code unchanged. loop + determinism checks pass. Sheet: shots/h1_b.png
File: wip/20-beach.js (copy from src first), camera keyframes near line 310 (`spec`).
Problem: from t=8 to 14.5 the camera is a static wide side view, the horse is only a third of the frame width for 6.5 s, right after the great close-ups.
Wanted: one continuous move with the horse at 45–55% of the frame width between 8.5 and 13.5: low over the water, starting a bit behind the shoulder (3/4 rear), drifting past to slightly ahead (3/4 front) with the sun passing behind the horse's head, spray towards the lens; ease out to the shared side view so that everything from t=16.5 on stays exactly as it is now, and leave 0–7 untouched (t=0 must stay equal to t=90). Whole horse in frame (ears, hooves) all the time, horizon level or nearly.
Check: sheet at t=6.8,7.5,8.2,9,10,11,12,13,14,15,16,16.6 plus 720p single frames with --sub 8; `node tools/check.mjs --only loop,determinism --wip 20-beach.js`. Publish.

### DONE HELP2 Horse breast: pale hard-edged crescent
Result: it was the mesh (far point of shoulder carried forward by the humerus bone). Published 10-horse.js: fuller breast, shoulder glides under the skin; hoof check passes. See shots/breast.png, shots/h2-clay4.png.
File: wip/10-horse.js (copy from src first).
Problem: at t=5.2 (1280x720, area x 600–650, y 470–640) the front of the breast looks like a separate bright shell with a hard dark line behind it, between neck and foreleg. Same at t=1 and 3.6.
Wanted: neck flows into a broad rounded breast, no crease line, no lip; far shoulder point does not stick out as its own shape. If the mesh is fine and it is only the rim light in 20-beach.js, say so on the board and stop (the other job owns that file).
Check: `node tools/shot.mjs --wip 10-horse.js --t 1,3.6,5.2 --cols 1 --w 1280 --h 720 --sub 4 --out shots/breast.png`, a clay sheet over one stride, and `node tools/check.mjs --only hooves --wip 10-horse.js`. Publish.
