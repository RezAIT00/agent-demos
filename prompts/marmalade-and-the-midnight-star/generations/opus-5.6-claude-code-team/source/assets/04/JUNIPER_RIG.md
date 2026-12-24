# Juniper's skeleton (for 10)

`rig = objs["CHR_juniper"]`, `rig["film_rig"] == "quadruped"`. **Built and live in all three qualities (2026-12-22).** Shoulder height 1.60 m, faces -Y, hooves on Z = 0.
Bone names are the same as in the stand-in (`QUAD_BONES` in `core/rig_core.py`), so anything you blocked keeps working. **Names are frozen.**
What differs from the stand-in: a higher neck and a bigger head, so nose, eyes and antlers are further up and forward. Legs, spine and IK are where they were.

**One rule, as for the bipeds: +X rotation swings the tip of a bone forward (neck, legs, antlers, ears) or lifts it (head, spine, tail, hooves); the jaw opens with +X.** .L is her left (+X).

## Bones

| Part | Bones, from the root outwards | Notes |
|---|---|---|
| Whole animal | `root` | carries everything, IK controls too. Travel and heading go here |
| Body | `hips` > `spine_01` > `spine_02` > `chest` | run from back to front at about 1.40 m. `hips` moves the body, the hooves stay planted |
| Neck, head | `chest` > `neck_01` > `neck_02` > `head` > `jaw` | proud neck: `neck_01` +X lowers it forward, -X lifts it. `head` +X lifts the nose. To graze: `neck_01` 45, `neck_02` 25 |
| Face | `eye.L/R`, `ear_01.L/R` > `ear_02.L/R`, `antler.L/R` | ears: +X forward, Z turns them out or in. Antlers may lag 1 to 2 degrees on hard stops, no more |
| Front legs | `shoulder` > `upper_arm` > `forearm` > `cannon_f` > `hoof_f` (.L/.R) | shoulder blade slides: rotate `shoulder` a few degrees with every stride |
| Back legs | `thigh` > `shin` > `cannon_b` > `hoof_b` (.L/.R) | |
| Tail | `tail_01` > `tail_02` | short: a flick of 20 to 30 degrees |

## Controls

| Control | What it does |
|---|---|
| `ik_hoof_f.L/R`, `ik_hoof_b.L/R` | on the ground under each hoof, world-aligned axes, location in metres. Rotation turns the cannon bone and the hoof together: **+X lifts the heel** and rolls over the tip. Property `ik` 1 = planted by IK (default), 0 = FK |
| `pole_knee_f.L/R`, `pole_knee_b.L/R` | which way the front knees and the hocks bend. Leave them alone, except for a rearing pose |
| `look_target` | `anim.look(rig, frame, target, head=0.5)` works as with everybody else. Eyes rest at 2.29 m, looking straight ahead |

## Measured on the real model

- Nose tip 1.61 m in front of the origin at about 2.1 m height, tail tip 1.22 m behind it. Top of the antlers 3.28 m, antlers 1.37 m across. Keep that free under arches and garlands.
- The legs reach about 0.35 m forward and 0.40 m back from their rest marks before the IK is at full length.
- Tried and clean: trot (hoof 0.30 m up, 0.28 m forward, heel +55), gallop with all four off the ground, grazing, head turned 90 degrees, one front leg raised.
  `assets/04/tools/pose_quad.py` holds these five poses to copy from; picture: `sh assets/04/tools/poses.sh CHR_juniper`.

## Good to know

- Trot = diagonal pairs (`f.L` with `b.R`), gallop = `b.L, b.R` then `f.L, f.R` 3 to 4 frames apart with all four off the ground after the front pair. For a gallop turn `ik` off (0) and
  animate FK, or move the IK hooves in arcs; both work. In SH130 "landing on nothing" reads best when the IK hooves stop dead for 3 frames while `hips` and `chest` keep sinking 6 to 10 cm.
- Bounce the harness bells with `spine_02` and `chest`: they are skinned to them.
- Face: all contract shape keys exist and move something (`blink`, `wide`, `squint`, `brow_*`, `smile`, `mouth_open`, `mouth_o` ...), used through `anim.face`. From the side the camera
  sees only one eye, so act with ears, brows and neck first.
- `ATT_PRP_sleigh` (on `chest`, middle of the breast strap, **1.06 m** high, 0.57 m in front of the origin). New: `ATT_trace.L/.R` on both sides of the girth, where traces really end.
  The sleigh's origin stands about 2.9 m behind hers; that distance fits 07's sleigh.
- `ATT_FX_breath` on `head`: breath leaves the mouth along its -Y.
