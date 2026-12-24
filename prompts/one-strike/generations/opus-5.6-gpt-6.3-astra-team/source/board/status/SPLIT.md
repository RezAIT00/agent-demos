S06 THE SPLIT (owner SPLIT)
- Water: real two-phase fluid simulation (work/SPLIT/sim.py) on A's true blade section (9.6 deg half angle, ridge at 21 mm); 108 meshes in work/SPLIT/m/K1, pure function of the frame.
- Scene is tiny (~1 GB): courtyard + B are baked into a 360 panorama (work/SPLIT/pano.py: re-run job.py with bake when COURT / B change). Shot renders only water, blade, beads: ~2-4 s/frame at 960 px.
- Events: blade_enters 4, blade_touches_drop 24, drop_cut_through 41, sheets_tear 58, necks_stretch 84, last frames neck pinch. Speed of the cut eases up x2 from frame 66 to 95.
- Camera: work/SPLIT/rig.py (starts above the flat side, cranes down 28 deg so both halves show). Steel = KATANA_A_STEEL.
- Preview without Blender: venv/Scripts/python.exe work/SPLIT/pv.py out.png work/SPLIT/m/K1 '{"cols":2}' 26,42,52,60 960 128

## 10:29 (v1)
- FOUND AND FIXED: water meshes were inside out until now (every still before 10:18 showed an air bubble). work/SPLIT/m/final = correct, outward faces, 108 frames, volume steps < 0.5 %.
- Fixed: free drop slid 8 mm before contact; water on the steel jittered up to 0.1 mm (now interpolated between sim steps).
- Water sees its own graded world (work/SPLIT/pano_t.exr via prep.py), steel and camera see others. Pipeline: seq.py -> m/K1, polish.py -> m/final; pano.py bake -> prep.py.
- phases_v3_preview.png and motion2.mp4 come from my own preview tracer (pv.py; simplified steel), NOT Cycles.
- Not verified yet: Cycles render of the corrected water, 1080p time, core/shot.py with all 108 meshes.
- Queued: jb.json (re-bake + B mask), jc.json (z0_*.png half size, zf_0026.png 1080p).

## 10:56 (v2, accepted by DIRECTOR, SAVED render/scenes/S06.blend 10:54)
- Pipeline: sim K1 -> seq.py (m/K1) -> polish.py (m/K1s) -> halves.py (m/final). Frames 1-57 simulation, 57-86 blend, 86-108 procedural halves + pinching beads. Volume 179.3-187 mm3.
- Real core/shot.py run: 1.7 s/frame 1080p 128 spp, 4.4 GB VRAM, commit peak 7.1 GB.
- Background, water world, steel world: prep.py from the 10:31 bake (SAM_B of that time). Re-bake = job.py {"bake":3072}, then save again.
- Known: faint comb of ticks on the lobe (30-58), threads slightly ribbed (71-77). Motion checked in Cycles at step 2 (stills/SPLIT/mo/S06_motion.mp4): no jumps. Saved .blend itself not yet rendered.
