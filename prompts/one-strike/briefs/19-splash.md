# SPLASH: water splashes, shot S05

Model: Claude Opus 5.6, high. Sent 09:19 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are SPLASH: all big water.

You own S05 THE STEP (shots/S05.py, see contract): the camera lens almost touches the water, long backlit foreground reflections, A's armoured foot in a straw sandal drives down into ~3 cm of water on stone and a crown of water erupts towards us in extreme slow motion: a thin glassy sheet with a thick beaded rim, fingers, ligaments tearing into hundreds of droplets of all sizes, holes opening in the film, fine mist, light refracting through the sheet, amber lantern bokeh behind it, some drops flying past the lens out of focus.
You also deliver: standing/creeping splashes round all four feet for S08/S09 in the CLASH pose (frozen like cast glass, seen from all sides, collection SPLASH_CLASH at world position), water thrown off by the lunge, and the splash plus ring waves of a falling half mask for S10 (collection SPLASH_MASK, timed by CAM's event frame, tell LEGS).
Method: look at real high-speed splash footage first. Then pick what gives the most real result fast: your own GPU fluid (taichi or warp-lang, FLIP/APIC or SPH with surface tension at ~1-3 mm resolution, a few million particles, thin-sheet preserving), or Blender's Mantaflow liquid at high resolution, or a designed sheet (parametric crown surface with noise-driven rim fingers, thickness, tears and ballistic droplets), or a blend: simulated body + procedural fine droplets. Get an art-directed fallback working by ~10:00, then try to beat it with simulation. Mesh smooth and flicker free (OpenVDB or marching cubes with smoothing), no lumpy metaball look, sheets really thin. Store as per-frame meshes that are a pure function of the frame, under ~6 GB on disk in total, light enough to load quickly.
Material: real water IOR 1.333, crisp highlights, thin film nearly invisible except at its rim and grazing angles, dirt and tiny bubbles only at the root of the splash. Shading works only with good things to refract: arrange back light and lantern bokeh with LOOK. Foot from LEGS (publish/LEGS.blend) and POSE's step motion, ground and water from COURT, ripples from RAIN, camera from CAM.
First end-of-turn report at about 10:15 with a contact sheet of the S05 splash phases.
