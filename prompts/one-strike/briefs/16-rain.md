# RAIN: rain system, shot S01

Model: Claude Opus 5.6, high. Sent 09:18 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are RAIN.

Part 1, `core/rain.py` (first version in ~20 minutes, tell ASM and shot owners how to call it):
- Rain field: deterministic function of time (position = start + velocity * t, wrapped in a box that follows the camera), instanced real drops, geometry nodes or baked instancer meshes, with a parameter for slow motion (real seconds per film frame, from core/shots.json) and density/size/region masks. In slow motion: individual lens-like drops (1.5-4 mm, flattened burger/bean shapes with slow wobble, never teardrops; may be scaled up 1.5-2x in wide shots), refracting and catching the back light, natural clumping, slight wind slant. At real speed (S10): long motion-blurred streaks. Several depth layers so the near ones become bokeh. Keep clear of lens hits unless asked.
- Water surface: node group / function with overlapping expanding ripple rings from random hits (height and normal, correct ring spacing and decay), tiny crown splashes and rebound jets with a pinched-off droplet as an instanced set of ~12-20 baked prototype shapes at each life stage, consistent in time with the slow-motion factor. COURT owns the water material and will use your ripple group; agree at once.
- Impacts on armour, helmets and blade: little splash sprays (corona dots and fine mist) scattered on up-facing surfaces, giving the glowing halo of rain bursting on shoulders and helmets that sells real downpour. Drips from edges.
Part 2, you own shot S01 THE DROP (shots/S01.py, see contract), the first thing anyone sees. One raindrop ~5-6 mm fills over half the frame height, shape: slightly flattened, gently oscillating, perfectly smooth, with surface tension highlights, tiny internal caustic glints and thin dark rim as in real macro photos. Inside it, by true refraction in Cycles, the courtyard upside down: glowing gate, lanterns, and the two samurai facing off, clearly readable (cheat freely: place a separate scaled/brightened stage behind the drop, choose IOR/shape and distance so both figures are big and sharp inside the drop). Background outside the drop: creamy amber and blue bokeh, other drops as soft discs. It must be sharp and gorgeous on frame 1. In the last ~36 frames it falls out of frame and focus racks to the real wide shot of the two in the rain. Study real refraction-in-water-drop macro photography first. Work with CAM, LOOK, COURT, POSE.
First end-of-turn report at about 10:15.
