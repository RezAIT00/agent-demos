# How to make things here

Run everything from ROOT with system Python. Every tool has `--help`. Lines that start with `->` are finished pictures and movies: open them
with the Read tool. Never start `blender.exe` yourself. `core/` and `tools/` belong to 01; if something is missing, write
`board/requests/01-from-<you>-<slug>.md`.

## Commands

| I want to | Command |
|---|---|
| build my asset, all three qualities | `python tools/build.py PRP_star` (`--quality mid`, `--mine 05`, `--list`, `--force`) |
| see an asset, lit, four sides | `python tools/still.py --asset PRP_star` (`--views front,34,side,back,34back,top,low,face`, `--quality hero`) |
| see all face shapes, or a pose | `python tools/still.py --asset CHR_pip --faces`, `... --pose my_pose.py` (a file with `pose(rig, frame)`) |
| see the cast side by side | `python tools/still.py --lineup CHR_pip,CHR_hoot` |
| see a frame of a shot | `python tools/still.py SH030 --frame 641 --size half` (`--frames 625-816:24` also makes a sheet) |
| try a control without editing | `python tools/still.py SH100 --frame 1900 --size half --set PRP_star.glow=8` |
| judge motion | `python tools/playblast.py SH030 --look solid` (no lights, 5 times faster), then `python tools/playblast.py SH030 --bg` |
| judge only my part | add `--modules camera,hero`: everything else comes from the plain defaults |
| see many frames at once | `python tools/sheet.py SH030 --every 8`, or an .mp4, a folder, picture files |
| find what is broken | `python tools/validate.py --mine 05` before you say you are done (`--shot SH030`, `--asset PRP_star`) |
| run my own script in Blender | `python tools/bl.py my_test.py -- args`; anything that renders needs `--gpu`; `--blend build/shots/SH030.blend` opens a file first |
| see who is running and waiting | `python tools/bl.py --status`; stop your own job: `python tools/bl.py --cancel <number>`; once: `--iam 07` to be shown with your number |
| see how full the disk is | `python tools/disk.py` (`--big 20`), tidy up old previews: `python tools/disk.py --clean --older 6 --match PRP_star --yes` |
| see all shots at a glance | `python tools/state.py --bg`: three pictures per shot and C1 to C4 on sheets, with the numbers of `look_check` |
| check the look of a picture | `python tools/look_check.py picture.png` (`--strip` for a playblast) |
| build a shot file | `python tools/assemble.py SH030` (still and playblast do it by themselves when something changed) |

01 also has `animatic.py` (the whole film from playblasts), `render_film.py`, `wait_render.py`, `encode.py` (final render), `selftest.py`, `usertest.py`, `queue_test.py`, `guard_test.py`, `lock_test.py`, and `gate_b3.py` (SH010 and SH020 with sound: `check` half size, `final` full size; both only on 00's word).

**The graphics card belongs to several projects (since 23 Dec, order of the manager).** All of them take turns through `{{GPU_QUEUE}}`. Our tools do that by themselves, you call `still.py`, `playblast.py` and `bl.py --gpu` as before:
- A render waits in our queue until our turn comes; that can take 10 minutes and more, at night hours (`python tools/turn_keeper.py --status`). So use `--bg`, and ask for several frames in one call.
- A turn lasts 9 minutes. What is still running after 14 is stopped, waits and starts again by itself; so nothing of yours may take longer than about 12 minutes in one piece.
- **ffmpeg encodes and long audio analysis need a turn too:** `python tools/turn.py -- python tools/encode.py ...` or `python tools/turn.py -- ffmpeg ...`; with `--seconds 300` when it takes longer than 2 minutes.
- Never start Blender, ffmpeg on long material or anything else on the card around these tools, and change nothing in `{{GPU_QUEUE}}`.
- **Never open the ticket files in `{{GPU_QUEUE}}/queue`, not even to read them** (no `cat`, no `Read`, no Python `open`): Windows then refuses the other project's `turn.mjs` its next write, and its turn can crash. To look: `python tools/turn_keeper.py --status`.
- **A small picture on the processor** (`cycles.device = 'CPU'`): `python tools/bl.py --threads 8 ...`. It gets 8 threads and runs alone among the builds, those that came later wait; so keep it to a few minutes. The short encodes inside `playblast.py` and `animatic.py` need no turn, they use 4 threads.
- Builds need no turn. Four run at a time with 2 threads each, and 12 GB must stay free to promise (6 inside our turn).

**Your shell has a time limit, the queue does not care.** Without the shared queue: 6 build jobs and 4 GPU jobs run at a time (the third and fourth only above 12 GB of free RAM), none start while less than 8 GB of RAM or less than 12 GB of the drive is free; they wait and say so.
**Often only two renders run at once, that is on purpose:** when Windows has promised nearly all its memory it makes the page file on C: up to 16 GB larger, and the drive is full for some seconds. So a job starts only if 6 GB stay after its share (12 when the drive has less than 100 GB free or the page file has grown; read anew every time), which is the highest known value of its label or its shot and a tenth more. The less your job needs, the sooner it starts. **Renders and builds take turns** while fewer than two renders run and there is not enough memory for both: one build in between, then a render again. A job that would not fit even with no build running holds up nobody. **When the job at the head of the line does not fit, short ones pass it** for 3 minutes: those that have run before under this name and took less than 90 s. After that its place is kept free. So give a job that you run often the same `--label` every time; a new name counts as unknown.
**What a picture costs** (measured, SH120): 1000 strands of fur 1.7 MB, 1000 polygons on a rig 0.5 MB, 1000 other polygons about 0.25 MB, one villager 17 MB, a 4K texture 0.4 GB in 16 bit and a third of that in 8 bit, an instance nothing. Limit for one process 17 GB reserved and 12 GB real, warning from 11.5. A script of your own that renders a whole shot calls `render.no_viewport_copies()` after `render.setup()`: 1.7 GB less, same picture. Largest pieces of a shot: `python review/bench/owners_table.py SH120`.
 **Turns are shared between agents, not between jobs:** whoever has the fewest jobs running and used the least in the last 15 minutes goes first, and an agent with nothing running
is next after 8 minutes at the latest. Queue as many jobs as you like, you block nobody, and your own quick still goes before your own `--bg` jobs. Long playblasts let others in after 40 s. For anything over about a minute add `--bg` (build, assemble, still, playblast, validate, bl): it prints a job id at once.

    python tools/playblast.py SH030 --bg            ->  [bg] started job 142530-playblast-SH030
    python tools/wait.py 142530                    waits at most 110 s (the start of the id is enough); exit code 75 = still running, call it again
    python tools/wait.py <job> --timeout 0          no limit: start this one as a background shell command and you are told when it ends

**INCOMPLETE.** A shot with a broken module is still assembled, with the plain default in its place, but the file is marked: every picture, movie and file name carries `INCOMPLETE-<module>`, the graphics card refuses it unless you add `--allow-incomplete`, the
final render always refuses it, and its sound cues stay as they were. Nothing made from it is to be judged. The assembly also warns when a shot has more than 20 % fewer objects, lamps, cues or moving things than at its last complete assembly, and prints `FAULT in the light` when a light collection
includes and excludes at once (then the lamp reaches only the included objects; `tools/_linking.py`, the check is 08's).
**The heavy ones, one at a time.** Of renders that need more than 15.5 GB of promise (SH010, SH120) one runs at a time while lighter jobs wait (nobody waits longer than 15 minutes for that), and room for two small builds is always kept. A render that goes on for hours beside the others (`render_film.py --breaks`) stops after every portion (about 20 minutes, 48 pictures at most): then the others have the card for up to 5 minutes, up to four renders at once. Order in a break: jobs known to take over 3 minutes last (unless they have waited an hour), then whoever has had fewest turns, then the shortest. **A render known to take over 5 minutes does not start in a break:** split it into smaller ones. The next portion waits until the running ones have finished, and comes early when nobody waits. While a portion runs, builds go on, three at a time.
**The same picture twice costs nothing:** `still.py` copies a finished picture of the same frame, shot file and settings instead of rendering it again, and says so; `--fresh` renders it all the same.
**Faint glow is no lamp:** a material that glows at 0.5 or less, or is painted by "Is Camera Ray", lights nothing around it in any render. Whatever is meant to light its surroundings needs more than 0.5 or a lamp of its own. No job dies because the queue itself is busy; it says so and waits.

If your shell is killed while a job runs in the foreground, its Blender is stopped within a second and the slot is free again: start it again
with `--bg`. Exit codes: 0 ok, 1 failed (or validator errors), 2 wrong arguments, 3 assembled but a module is broken, 75 still running, 124 ran too
long, 125 no turn in time, 130 cancelled, 131 the calling shell ended. Logs: `build/logs/`.

**What happens behind your back.** Contact sheets show only frames that were rendered, under their true number; in a movie made with `--step`, a held frame says `f0562 (0559)`. In the solid look, puffs and glass are drawn see-through, halos, star glints and bokeh not at all (they are flat cards across the picture); for the others `material.diffuse_color[3]` below 1 overrules that. **`build/shots/SH010.blend` is always the shot itself.** With `--quality proxy` you get `SH010_q-proxy.blend`, with `--modules hero` `SH010_only-hero.blend`, and pictures and
movies carry the quality in their name (or your `--tag`). Every file says inside how it was made, and every tool refuses to render one that is not what was asked for. The loaded assets of every shot are kept in `build/sets/`: after a change to a shot module only, a crowd shot is assembled in 3 s instead of 10 to 20; after a new asset build it loads
everything again. The first proxy of an asset that has just appeared is built by whoever assembles a shot with it; if that fails, the stand-in is used and nobody
tries again until one of its files changes. After that only the owner rebuilds: `build.py`. A shot uses the quality it wants (`core/shots.py`) whenever that was built, even if you have
just built a newer proxy to look at: rebuild the wished one when you want to see the change in a shot. A module or asset that imports a file which does not exist yet inside `try` is out of date as soon as that file appears.
Every 15 minutes the queue removes leftovers of dead jobs, logs and background jobs older than two days, and private shot files six hours after their last use. `build/shots` and `build/sets` stay under 20 GB together: after every job the private file unused
for the longest time goes first, then the kept sets; never a file that a job uses, and a shot itself only if it is out of date and nobody has used it for 20 minutes. When a shot is assembled again while a playblast of it waits for a turn, the playblast takes the new file, but only before its first frame; after that it stays with its version to the end and says at the end when a newer one exists. `validate.py --mine NN` looks only at shots that are up to date and names the others, so that a change of the grade does not have seventeen shots assembled; `--shot SH030` always checks. Your pictures stay until you
or `disk.py --clean` delete them.

## Adding an asset

`assets/<nn>/<asset_id>.py` with `build(quality)`, quality `proxy`, `mid` or `hero` (04's villagers also `light`, for people who stay 10 m or more away: `assets/10/near.json` decides who, shot by shot; nobody else ever gets it). **Copy `assets/01/PRP_example.py` or `assets/01/CHR_example.py`**; they work.

- It runs in an empty scene and must end with a collection named exactly like the asset. Names inside start with the asset id (or `CTRL_`, `LGT_`, `ATT_`).
- One root object (an empty named like the asset, or the armature). Props: origin where they are held or stand, front to -Y. `ENV_` assets are built in place, in world
  coordinates, root at the origin; `PRP_greattree` too. Characters: feet on Z = 0, facing -Y.
- Controls are properties on an empty `CTRL_<asset_id>` inside the collection. Names and ranges: `CONTROLS` in `core/registry.py`. Two are new since the contract:
  `dark` 0-1 on `PRP_greattree`, `ENV_village`, `ENV_forest` and `dist` (metres along the rail) on `PRP_train`. **A light is on where `lit_at < wave` and `lit_at > dark`**
  (`lit_at` = 0 at the star or tree, 1 at the far end): `wave` brings light outwards, `dark` takes it away outwards. One control cannot do both.
- Drive materials from a control with `meshkit.drive_value(owner, path, control, prop)`, or `anim.drive_product(...)` for `wave * (1 - dark)`.
- One file for a family: `CRD.py`, `PRP_present.py`, `CHR_penguin.py` with `build(quality, asset_id)`. `CRD_07.py` wins over `CRD.py`. The sky may be `lib/sky.py` with `build`.
- `PRP_lamp` is built once at its origin; 22 instances stand in the street: `CTRL_PRP_lamp_01`-`11` on the west side from south to north, `12`-`22` on the east side. SH030 taps 07 to 10.
  Its material reads `on` with an Attribute node, type Instancer.
- Files your module reads: `DEPS = ["assets/05/src/x.png"]`, so that a change rebuilds it. Shared materials: give each one a custom property `film_key` with a unique text,
  and copies are joined when a shot is assembled.
- Smoke, snow, rays, glass: set `ob["film_soft"] = True` if the camera may fly through it; otherwise the validator reports it.
- 06 replaces the default ground, perches, nest, candy cane, snowdrift and garland by writing `assets/06/ground.npz`, `perches.json` and `garland.json` (formats: top of `core/world.py`).

Bipeds: `rig = rig_core.build_biped(ASSET_ID, 1.20, "cat")`, and `rig_core.layout(1.20, "cat")` tells where every joint is. **One rule for all rotations: +X swings the tip of a bone
forward**, left and right alike; elbows bend with +X, knees with -X, fingers curl with +X, feet and tail lift, the jaw opens. All shape keys of `rig_core.FACE_KEYS` must exist and do
something. A quick proxy: `standin_cast.build_biped(ASSET_ID, registry.get(ASSET_ID), col)` gives you the stand-in to start from.

## Writing a shot module

`shots/SH030/hero.py` with `apply(shot, scene, objs)`. Frames are global. Order: camera, light, hero, ensemble, fx, then `lib/grade.py`. A missing module is replaced by the
default from `core/defaults.py`, a broken one too: it is reported by file and line, and everybody else's work still renders. Your module replaces the default completely.
`shot` has `.id .first .last`; `objs["CHR_pip"]` is the root object or armature; `objs["CTRL_ENV_sky"]`, `LGT_` and `ATT_` objects are there too. SH150 is two files: `shots/SH150/` for f2977-3072 in the
full-size village, `shots/SH150B/` for f3073-3216 on the windowsill (globe at (0, 0, 0.21), window to -Y, the village cut off at the inside of the glass).

**Copy the file from `core/examples/`**; all five run, and the self-test proves it.

| Module | Owner | Does | Example shows |
|---|---|---|---|
| `camera.py` | 08 | the camera, focus, lens; sets `scene.camera` | `anim.camera`, keys, depth of field, `allow.add` |
| `light.py` | 08 | lights, `CTRL_ENV_sky` | a moon, `anim.ctrl` |
| `hero.py` | 09 | Marmalade and what is in the paws | walk, pose, hold, look, face, blink, cues |
| `ensemble.py` | 10 | all others | place on the ground, idle, look |
| `fx.py` | 07 | every other control, particles, stardust | flame, lamp, star, `dark`, cues |

```python
from core import anim, basic_motion, cues, world

def apply(shot, scene, objs):
    m = objs["CHR_marmalade"]
    basic_motion.walk(m, 1, 48, basic_motion.line((0, -14), (0, -16)))
    anim.hold(objs["PRP_handlantern"], m, "hand.R", 1, upright=True)
    anim.look(m, 1, objs["CHR_pip"], head=0.6)
    anim.face(m, 24, smile=1, brow_up=0.7)
    cues.add(12, "footstep_snow", pos=(0, -14.5, 0), strength=0.4)
```

- `core/anim.py` hides the layered actions: `keys, ctrl, pose, at_world, move_world, plant, ik, look, face, blink, place, hold, show, bake, noise, shift, ease, blend`. Its first lines show each in use.
- Feet are on IK (`ik` = 1), hands on FK (0). Move `hips` and the feet stay planted. `anim.plant(rig, "L", frame, pos, yaw, heel_up)` rolls over the ball. Reach with `anim.ik(rig, "hand.R", f, 1)` and
  `anim.at_world(rig, "ik_hand.R", f, pos)`. Ground height: `world.ground_z(x, y)`.
- `anim.look()` follows its target, also when both move and when the other one is placed later by another module. It glides from one look to the next, so to hold a look, repeat it: `look(m, 1, a)`, `look(m, 30, a)`, `look(m, 34, b)`.
- `upright=True` in `anim.hold` lets a lantern hang from the bone and keep its own rotation, which you animate to swing it.
- Positions, perches, rail, garland, beats: `core/world.py`. `world.beat(3, 2)` is the frame of bar 3, beat 2.
- The validator reports what the audience can see: feet only when the error is over half a pixel on the screen, stillness and overlap only for characters more than 20 pixels tall.
- Something the validator reports is meant that way: `from core import allow; allow.add("camera_near", 210, 222, "steam wipes the lens")`.
- Shot table, subjects that must stay in frame, asset lists: `core/shots.py` (ask 01).
- For 11: `build/cues.json` holds all cues; `build/shotdata/SH###.json` (written by the validator) holds camera and character positions per frame. The tools use the first sound they find of
  `audio/final/mix.wav`, `audio/mix.wav`, `audio/scratch/scratch.wav`, `audio/scratch.wav`; frame 1 = 0 s.
- `lib/grade.py` (02) has `apply(scene, shot)` and sets the look and `scene.compositing_node_group`. Render settings live in `core/render.py`; modules do not touch them. One exception: a camera module may shorten the exposure time over some frames, `render.key_shutter(scene, [(230, 0.5), (244, 0.25), (366, 0.25), (378, 0.5)])` (eased; 0.5 without keys); `render.shutter_at(scene, f)` reads it.
- `SET_lookdev` is scaled to the subject and its lights by the square of that, so a 5 cm flake and a 3 m lamp are lit alike.

## Blender 5.1 facts, verified there and still true on 5.2.1 (more in contract section 9)

- Curves: `action.fcurve_ensure_for_datablock(ob, "location", index=0)` makes layer, strip and slot. Many keys at once: `keyframe_points.add(n)`, then `foreach_set("co", ...)` and
  `foreach_set("interpolation", ...)` with 0 constant, 1 linear, 2 bezier. `anim.bake` does it.
- **New in 5.2: inputs of a geometry nodes modifier.** `mod["Socket_2"] = x` now fails with "id properties not supported for this type". Write
  `getattr(mod.properties.inputs, ident).value = x`, where `ident = group.interface.items_tree["Amount"].identifier`. Key it with `....keyframe_insert("value", frame=f)`; the path for a driver
  or a curve is `modifiers["G"].properties.inputs.Socket_1.value`. Tested, including the animation.
- Simple driver expressions (`v*2+1`, `4*b*(1-b)`, `smoothstep`, `floor`) do run in background files. Real Python expressions do not.
- An Attribute node of type Instancer reads an animated custom property of the empty that instances a collection, and the object's own property when it is not instanced. It does not
  look through a second level of instancing.
- `Material.use_nodes` and `World.use_nodes` are deprecated, nodes are always on. Looks are called `AgX - Medium High Contrast` and so on.
- `BLENDER_WORKBENCH` renders in background. `render.render(animation=True)` is about 25 % faster per frame than one call per frame.
- `EditBone.align_roll` flips a bone once a chain curls past vertical: give it a Z vector computed from the bone's own direction.
- Bone constraints depend on single bones, not on whole armatures: two characters may look at each other without a cycle as long as each target bone is not below the head.
- Geometry nodes with Object Info, Delete Geometry (instances and faces) and Set Position work headless. `libraries.load(path, link=False)` appends, `libraries.write` saves one collection.
- Time on this PC (Cycles, RTX 5090, stand-ins): draft 960 x 402 0.8 s a frame; `final` full size 5.2 s; Workbench 0.1 s. The self-test takes 51 s.
- ffmpeg: convert colours with `zscale`, not `scale` (error 0.01 against 0.17 of 255).
