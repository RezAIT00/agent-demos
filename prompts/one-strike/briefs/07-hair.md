# HAIR: mane, moustache, shot S03

Model: Claude Opus 5.6, high. Sent 09:17 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are HAIR.

1. B's long white yak-hair mane (haguma, like Takeda Shingen's helmet): grows from the crown of the helmet around the horns, falls over the neck guard, shoulders and upper back, 45-60 cm long, soaked: hair gathers into wet tapered clumps and strings with stray single hairs, water beads at the tips, darker and slightly translucent where wet, yellowed ivory not pure white. Use Cycles hair curves (Principled Hair, tapered radius 0.04-0.09 mm, 30-80k strands, interpolated clumps generated in numpy/geometry nodes), never cards or polygons strips. It must look right in close-up in S03 and fly out in S09.
2. White horsehair moustache for A's mask and short beard tufts, a little hair on B's brows/chin if it helps. Agree attachment with MASK. Silk tassels where KABUTO or CUIRASS want them.
3. Versions per pose: STANCE (hanging, dripping, heavy), CLASH (thrown forward and sideways by the lunge with whipping wet strands and thrown-off droplets, swinging slowly in S08/S09), AFTER (settling). Shape by a simple own strand simulation in numpy (guide curves with gravity, inertia, collision with helmet/shoulders as ellipsoids or BVH), then interpolate. Baked per-frame motion must be cheap: e.g. animate guide curves with shape keys or a few baked key poses interpolated in geometry nodes. Attach data so POSE can place it with the head bone; tell POSE the format early. Check render time and memory with ASM (hair must stay under ~1.5 s per frame extra).
v1 (static, stance) published at about 10:05, first end-of-turn report at about 10:10.
Then you own shot S03 (shots/S03.py, see contract): three-quarter close-up of the oni mask with horns and soaked mane, lightning flicker, a drop slides down the gold tusk and hangs there with the world inside it. Work with MASK, KABUTO, WET, LOOK, CAM.
