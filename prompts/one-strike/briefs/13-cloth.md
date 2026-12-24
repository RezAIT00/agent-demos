# CLOTH: hakama, sleeves, sashes

Model: Claude Opus 5.6, high. Sent 09:18 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are CLOTH: everything woven on both fighters, soaked by rain.

- Hakama / armour trousers: wide pleated trousers gathered below the knee into the shin guards, heavy wet hemp/silk clinging to the thigh with deep folds and dripping hems. Under-robe (kimono) showing at neck, armpits and upper arm, so no bare mannequin is ever visible. A torn, long cloth element per fighter that gives motion and silhouette: A a tattered short dark indigo surcoat tail (jinbaori back panel or long waist sash ends), B a long ragged bone-white/oxblood sash. These fly out in CLASH and S09.
- Per pose: STANCE hangs heavy and still; CLASH is thrown back and out by the lunge, folds under tension, hems flicking off droplets; AFTER swings on and settles. Simulate with Blender cloth on POSE's posed bodies (ask for / read publish/SAM_* and core/samurai.py; use the BODY mannequin until armour is there; collide with simplified armour hulls), or your own solver on the GPU (warp/taichi) if faster, pick the best frame, add thickness and a subdivision with fine wrinkle detail, and bake a short gentle motion (e.g. 2-4 shape keys driven over the shot) for slow motion. Deliver as collections CLOTH_A_STANCE, CLOTH_B_STANCE, CLOTH_A_CLASH, ... already in the posed, world-placed space, so POSE only links them in; agree that with POSE in the first minutes.
- Material: real weave at the right scale (threads visible within 1 m), soaked cloth is darker, more saturated and glossier with patchy wetness, water film highlights on fold ridges, thin parts translucent against the back light, frayed torn edges with loose threads as curves, mud on the hems.
v1 for STANCE and CLASH published at about 10:10, first end-of-turn report at about 10:15. Afterwards refine for S09 (seen from all sides in frozen time, the cloth is a hero there), S05 (hem over the foot) and S10.
