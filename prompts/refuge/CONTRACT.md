# REFUGE: shared rules for all ten seats

Read `BRIEF.md` in full, then this. **Deadline: finished film delivered by 15:50 local, 2026-12-23. Aim 15:40. Start was 12:50.** Run `date` often. If you're late on a time below, cut your own scope at once and hand over what works.

The orchestrator is the only one who edits this file, `common/refuge_common.py` and `CHANGES.md`. **Re-read `CHANGES.md` before every handoff**; newer entries there win over this file.

## 1. Clock

| Local time | What must be true |
|---|---|
| 13:01 | everyone started |
| 13:20 | **v0 of every asset**: rough but right place, right size, right names. Render engine chosen (seat 10) |
| 13:25 | seat 1 blockout of the full 30 s with the real camera |
| 13:50 | **v1 of every asset** in the master. A complete ugly 30 s film with sound exists on disk |
| 14:10 | **v2**: first full-quality version of every asset. Opening macro (f1-108) starts its final render |
| 14:30 | asset lock. After this only fixes the orchestrator asks for |
| 14:35 | final render has priority over every test |
| 15:25 | all frames done |
| 15:40 | final MP4 checked |

Hand over early and often: a new handoff file simply overwrites the old one (write to a temp name, then rename, so nobody reads half a file).

## 2. Tools

- Blender 5.2.3: `{{BLENDER}}`, always `-b --factory-startup -noaudio`. **Never open a Blender window. Never use the Blender MCP server.**
- ffmpeg: `{{FFMPEG}}`, `-threads 8`
- **Every render and video encode goes through the queue:** `node {{RENDER_QUEUE}} --name refuge-seatNN -- <command>`. The queue is first come, first served, and another project is using it all day. Building a .blend without rendering needs no queue.
- **GPU etiquette:** at most ONE queued render per seat at a time. Test stills: 25-50% size, 16-32 samples, a few frames in one Blender launch (load once, render 2-4 stills, exit). Aim for under 30 s per turn. Only about 3 GB of VRAM is free, so tests load only your own asset plus stand-ins.
- Never touch other projects' jobs or files. Everything stays inside `{{FOLDER}}\`. Free CC0 Poly Haven files already on disk (read only): `{{SHARED_ASSETS}}\ph\` (hdris, models: ferns, grass, shrubs, moss, rocks, roots; textures: rock, ground, moss, bark). Copy what you use into your seat folder and list it in your `STATUS.md` for the credits.
- Don't start agents of your own. Don't ask questions: decide, write the decision in your `STATUS.md`, go on.

## 3. Units, axes, places

Metres. Z up. **X = screen right in the wide shots. The camera sits at -Y looking toward +Y.** Ground around the robot is z = 0 (±6 cm). The robot faces +X, so we see its right side. Film frame = round(seconds x 24) + 1, frames 1-720, 24 fps.

All coordinates live in `common/refuge_common.py` (`import refuge_common as rc`): `BOLT_TIP, IMPACT, CONNECTOR, NEST_BASE, NEST_RIM_Z, SEEDLING, AMBER_POS, BIRD_A_FEET/DIR, BIRD_B_FEET/DIR, HEAD_C, SHOULDER_C, JOINT_C`, the hose centrelines `HOSE_MAIN, HOSE_ORANGE, CABLE_BLACK` and radii. **Build exactly to these.** The same file has `reset()`, `ensure_ctrl()`, `drive()`, `preview_setup()`, `beat_camera(scene, frame)` (a test camera close to the film's view at any frame), `test_light()`, `standins()` (grey stand-ins for everyone else's parts), `append_collection()`. Use them; it saves you time.

Robot layout in the X-Z plane (side view):
- Body diagonal about 40 degrees, rising from pelvis (0.62, 0.05, 0.22) to neck base (-0.80, 0.08, 1.34).
- Head centre (-0.72, 0.02, 1.72), 0.34 long x 0.27 deep x 0.34 tall without hat extras, faces +X, tilted about 12 degrees down. Neck bellows (-0.84, 0.06, 1.38) to (-0.78, 0.04, 1.56).
- Shoulder box centre (-1.08, -0.22, 1.24), size 0.46 x 0.26 x 0.32, its big flat face toward -Y (the camera) carries REFUGE / MINE 17 / RESCUE. Joint centre (-1.10, -0.26, 0.92), radius 0.15, axis Y. Upper arm from the joint down-left into the ground at about (-1.50, -0.30, 0.0), elbow drum near (-1.42, -0.30, 0.22).
- Collar slab along the diagonal on the upper front of the chest, from (-0.30, -0.04, 0.98) up to (-0.62, -0.02, 1.24), about 0.12 thick, dark bolted plate near the top end, then the torn sheet burst from about (-0.58, 0, 1.26) out to (-0.36, 0.05, 1.46), pointing up-right into the sky between chin and chest.
- Rib plates R-1..R-4 on the near side at y = -0.23: top pivots evenly from (-0.56, -0.22, 0.98) to (-0.16, -0.24, 0.56), each bar 0.42 long, 0.075 wide, hanging down and slightly left (20 degrees from vertical). They must not cover the nest or the hoses in the chest from the camera.
- Chest bowl: opening about x -0.30..0.30, y -0.18..0.28, floor about z 0.45-0.50. Near side is torn open to the camera (near lip no higher than z 0.55). Back wall at y about 0.28 with a ragged top edge between z 0.95 and 1.18, open sky behind it. AMBER_POS (0.06, 0.20, 0.74) is a small caged work light on that wall, visible between the two birds.
- Bolt bracket: a broken strut from the collar's lower end reaching over the main hose, carrying the wet rusty hex bolt whose lowest point is BOLT_TIP.
- Soil heap where chest meets pelvis: centre (0.42, 0.02), top z about 0.56, so SEEDLING (0.38, 0.02, 0.56) sits on it. Hoses dive into its left flank. Struts from (0.55, 0.12, 0.5) rising to (0.90, 0.15, 1.02). Clevis arm with round eye at about (0.50, -0.26, 0.36).
- Nest: base at (0, 0, 0.615) on the main hose, rim z 0.70, rim centreline radius 0.085, cup about 5.5 cm deep.
- Trees: hero birch = seedling at SEEDLING. Second birch at about (0.95, 0.75, 0). Others behind and to the sides; keep clear sky around the head silhouette (nothing within 0.35 m of the head outline as seen by the camera in f366-396) and keep the camera corridor clear (x -1..1, y -7..-0.3).
- Bird B's flight comes from upper right in front (y < 0, from about (0.8, -0.25, 1.15)); bird A's from the left (from about (-0.9, -0.35, 1.0)). Keep those lanes free of leaves.

## 4. Beats in frames

| Frame | What |
|---|---|
| 1-22 | drop swells on BOLT_TIP; 22 lets go; **32 = impact** |
| 38-58 | green speck in the crack, moss swells |
| 56-109 | wipe 1: 80-86 rests at 45%; caption "One point bends the hose." f62-106; hose pull f74-104 |
| 109-192 | crane out; f181 face and REFUGE fully readable |
| 200 | seedling breaks soil; two leaves by f216; 40 cm sapling at f258 |
| 260-289 | wipe 2 out; full wire 289-317; back 317-367, resting near the middle f334-353; caption "One path flies the camera." f286-336 |
| 366-396 | golden wide hero frame (peak f380) |
| 397-486 | push-in to the chest |
| 486-510 | wipe 3 crosses; full wire 510-538; back out 538-555 |
| **505** | bird A touches down (flies in from f489) |
| 517-590 | caption "Keyframes time the flinch." with Wing and Head curves |
| 557-**570** | bird B flies in, touches down f570; A flinches f566-582 |
| 612-632 | tuft B to A; both hold it about f618-626 |
| 632-672 | A tucks it, 3 pushes; B watches, tilts head |
| 672-680 | A straightens, crest up |
| **684**-692 | one chirp, beak clearly open (moved earlier than the brief so the ending has time to land) |
| 694-697 | amber light flickers once; 699-707 comes up; holds to 720. A's tiny flinch f695-702 |

## 5. Shared controls

Everything that changes over time is driven from custom properties on one empty called **`CTRL`** (`rc.ensure_ctrl()` makes it with all keyframes): `growth, ageing, tod, wet, hose_pull, nest_build, nest_dip, amber, wipe`. The numbers and what they mean are in `CONTROLS` in the common file. Use `rc.drive(owner, path, prop, expr)`; it works on modifier inputs, shape keys, Value nodes in materials, lights. **Never animate your own private copy of these.** Growth uses the shared `growth` number only: f38 = 0, f58 = 0.10, f108 = 0.25, f192 = 0.40, f200 = 0.42, f258 = 0.60, f288 = 0.66, f317 = 1.00. Nothing may pop: things grow from zero size at a surface, extend along a curve, or unfold.

## 6. Names and handoff files

Each seat hands over `{{FOLDER}}\seatNN\out\<file>.blend` with ONE top-level collection of the given name, plus the script that builds it. Origin and scale as in section 3, ready to append with no changes. Stand-ins must come from `rc.standins()` (they carry `refuge_ext=True` and get thrown away) or be your own object with `ob["refuge_ext"]=True` and the real object's contract name (the master swaps in the real one).

| Seat | File | Collection | Must contain these names |
|---|---|---|---|
| 1 | `master/master.blend`, `seat01/assemble.py` | everything | `CAM_main` |
| 2 | `cavity.blend` | `CAVITY` | `HOSE_main` (mesh, clean quads, shape keys `pull` and `dip`, UV along length), `HOSE_orange`, `CABLE_black` (both with shape key `dip`), `CONNECTOR`, `BOLT_drip`, `AMBER_lamp` (caged lamp mesh, glass material `M_amber_glass`), back wall, torn edge, collar slab, burst |
| 3 | `birds.blend` (animated, final) | `BIRDS` | `BIRD_A_rig`, `BIRD_B_rig`, `NEST`, `TUFT` |
| 4 | `growth.blend` | `GROWTH` | `MOSS_*`, `BIRCH_hero`, `BIRCH_2`, `BIRCH_bg_*` |
| 5 | `drop.blend` / `light.blend` | `DROP` / `LIGHT` | `DROP_main`, `SPLASH_*`, `BEADS_*` / `SUN_key`, `AMBER_light`, world `W_refuge`, mist setup |
| 6 | `robot.blend` | `ROBOT` | `HEAD_*`, `SHOULDER_*`, `ARM_*`, `RIB_1..4`, `PELVIS_*`, `NECK_*` |
| 7 | `materials.blend` | (materials only) | the `M_*` list below, `wear.py` with `bake_wear(obj)` |
| 8 | `world.blend` | `WORLD` | `GROUND_near`, `GROUND_far`, `HILLS_*`, `SOIL_heap`, `COVER_*`, `FG_leaves`, sky textures for seat 5 |
| 9 | `bird_rig_v0.blend` (by 13:13), `bird.blend`, `nest.blend` | `BIRD_A`, `BIRD_B`, `NEST`, `TUFT` | rig as in section 7 |
| 10 | `seat10/*.py`, `final/` | wire materials, wipe compositor, captions, render scripts, sound |

Robot materials (seat 7 owns, seats 2 and 6 assign by name through `rc.placeholder_material(name)`; the master swaps in the real ones): `M_enamel_white, M_enamel_yellow, M_connector_yellow, M_steel_dark, M_steel_bare, M_rust_torn, M_chrome, M_rubber_black, M_rubber_grey, M_hose_orange, M_glass_lens, M_glass_lamp, M_decal_black, M_decal_grey, M_decal_pale, M_soil_crust`. They are procedural in world/object space, need no UVs, read the optional colour attribute `wear` (red = exposed edge, green = crevice) and the `ageing` control. Stencil letters are thin real geometry (text converted to mesh, 0.3-0.5 mm above the surface), modelled by the seat that owns the panel.

Prefix your own materials, meshes, node groups and images with your seat (`S4_leaf`...) so nothing collides.

## 7. Bird rig (seat 9 builds, seat 3 animates)

Rest pose: midpoint between the feet at the origin, facing +X, up +Z, wings folded, 15 cm from beak tip to tail tip. Armature `BIRD_A_rig` / `BIRD_B_rig`, same bones on both. Suffix `.L` / `.R` (the bird's own left and right).

Deform and pose bones: `root` > `body` > `chest` > `neck` > `head`; `head` > `beak_upper`, `beak_lower`, `crest_1`..`crest_6`; `body` > `tail` ; `chest` > `wing_1.L` (upper arm) > `wing_2.L` (forearm) > `wing_3.L` (hand); `body` > `leg_1.L` > `leg_2.L` > `foot.L` > `toe_1.L`..`toe_4.L`; IK targets `ik_foot.L/.R` (children of nothing, so feet stay planted). `beak_tip` empty bone at the closed beak tip for holding the tuft.

Animation controls are custom properties on the pose bone `root` (float, animate these, the rig does the rest): `fold.L`, `fold.R` (0 spread .. 1 folded; flight feathers fan and stack), `flap.L`, `flap.R` (degrees, up positive), `wing_sweep` (degrees), `tail_fan` (0..1), `tail_pitch` (degrees), `crest` (0 flat .. 1 fully up; feathers move individually with small offsets), `beak` (0 closed .. 1 open), `blink` (0..1), `breathe` (0..1), `fluff` (0..1, body feathers sleek to puffed).

Seat 3 writes `seat03/animate_birds.py` with `animate(...)` that runs on ANY file with this rig, so it can be re-run when the real bird arrives. Seat 3 then saves the combined `birds.blend` for the master.

## 8. Budgets (hard)

VRAM is the limit: about 3 GB free in total for the whole film scene at 1080p.
- Unique triangles: robot 500k, cavity + hoses 450k, birds 450k for both, nest 200k, trees 700k, moss 250k, ground + cover 600k, drop 60k. Everything else must be instances. Total instances under 250k.
- Textures: 2K at most, 8-bit, each seat under 60 MB in GPU memory. Prefer procedural. HDRI 2K.
- Per-frame evaluation (geometry nodes, modifiers, drivers): under 0.4 s per seat. Bake or simplify if it's more. Time it.
- No volumes, no hair curves with more than 60k strands, no particle systems, no subdivision above what the camera sees.
- Transparent surfaces cost a lot: model leaf outlines in geometry instead of alpha cards.
- No fluid simulation. Model it.

Topology matters here: the wireframe pass shows your real mesh. Clean, deliberate quads on robot, hoses and birds; no 200k-triangle blobs.

## 9. Look

Follow the colours in the brief. View transform AgX, look "Medium High Contrast" unless seat 5 changes it for all. Keep the picture dark, soft and expensive, never flat grey. Subjects first: the robot's face, the golden wide, the birds in close-up.

## 10. Reporting

Keep `seatNN/STATUS.md` short and current: time, what's handed over, what's next, outside files used with source and licence, known problems. End your turn with 5-10 lines: file paths, what works, what's weak. Look at your own renders with your own eyes before you hand over, and fix what looks wrong. When your turn ends you may get more work in the same thread.
