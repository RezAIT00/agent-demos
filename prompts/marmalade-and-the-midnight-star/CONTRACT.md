# CONTRACT: "Marmalade and the Midnight Star"

A 140-second animated Christmas short made in Blender. Every agent reads this whole file before doing anything.
If your brief and this file disagree, this file wins. Only the ORCHESTRATOR edits this file.

ROOT = `{{FOLDER}}`
All paths below are relative to ROOT.

---

## 1. What we are making

A Christmas wonderland in cartoon form, at the level of a feature-animation studio short: appealing rounded
shapes, rich materials, warm light against cold night, real acting, a real score. The main character is an
anthropomorphic cat. No dialogue: story is told with staging, faces, music and sound.

Three things decide whether this succeeds:

1. **The first 20 seconds must stun.** Frame 1 is already a finished, full-brightness, gorgeous image. No fade
   in from black, no logo, no slow start.
2. **Marmalade is loveable.** Viewers read his thoughts from his eyes, ears and tail.
3. **Nothing is broken.** No popping, clipping, foot sliding, flicker, floating objects, missing textures,
   half-lit shots or audio drift.

The bar is the *quality* of the best studio features. Do not copy any existing film's characters, logos,
designs, titles or music. Everything recognisable is ours.

## 2. Format

| Item | Value |
|---|---|
| Frame rate | 24 fps, animated on ones |
| Resolution | 1920 x 804 (2.39:1), 100 % |
| Length | 3360 frames = 140.000 s. Frame 1 = 0.000 s. Time of frame f = (f - 1) / 24 |
| Music grid | 90 BPM waltz, 3/4. **1 beat = 16 frames. 1 bar = 48 frames = 2 s.** Bar n starts at frame 48(n-1)+1 |
| Engine | **Cycles on the GPU (OptiX), OpenImageDenoise on the GPU**, for previews and final alike. EEVEE is not used (section 9) |
| Motion blur | On, 180 degree shutter (0.5) |
| View transform | AgX, look chosen by 02-LOOKDEV, same for the whole film |
| Final frames | 16-bit PNG, grade baked in, `renders/final/f_####.png`, global frame numbers |
| Final audio | 48 kHz stereo, -14 LUFS integrated (+/- 0.5), true peak <= -1 dBTP |

Every shot file uses **global frame numbers**. Shot SH040 really is keyed from 817 to 1008.

## 3. Story and shot list

Marmalade is the lamplighter of Whiskerwick, a snowy village of animals. On Christmas Eve the Midnight Star on
top of the Great Tree goes dark and takes every light in the village with it. All that is left is the small
flame in Marmalade's lantern. He climbs the tree and gives his flame away, and the star comes back brighter than
it ever was.

| Shot | Bars | Frames | Time | Title | What the audience sees |
|---|---|---|---|---|---|
| SH010 | 1-10 | 1-480 | 0:00-0:20 | The Snowflake | One unbroken take, macro snowflake to cat's nose (section 4) |
| SH020 | 11-13 | 481-624 | 0:20-0:26 | Meet Marmalade | Medium close-up. Flake on nose, cross-eyed, huge wind-up, sneeze on f561, the snow on his hat drops over his face on f577, he shakes it off, grins |
| SH030 | 14-17 | 625-816 | 0:26-0:34 | Lamplighter | Tracking shot. He skips north up Main Street, tapping lamps alight on f641, f689, f737, f785. Hazel hands out gingerbread, Bramble totters past under a tower of presents with Pip on top |
| SH040 | 18-21 | 817-1008 | 0:34-0:42 | The Frozen Lake | Penguins skate figures over the aurora's reflection, Fergus spins, Marmalade steps on, windmills, is scooped into the penguins' conga line |
| SH050 | 22-24 | 1009-1152 | 0:42-0:48 | The Great Tree | Low crane up the tree as the crowd gathers. Hoot raises his baton. The star gives one bad flicker on f1137 |
| SH060 | 25-27 | 1153-1296 | 0:48-0:54 | The Star Goes Out | Star sputters, dies on f1201. Darkness runs down the tree and out through the village, f1201-1264. Blue moonlight. Music stops |
| SH070 | 28-30 | 1297-1440 | 0:54-1:00 | The Last Flame | Close on Marmalade, eyes reflecting the dark tree. Pip, one tear. He looks at the lantern in his paw, up at the star. Ears rise: idea on f1409 |
| SH080 | 31-35 | 1441-1680 | 1:00-1:10 | The Climb | Camera spirals up with him, branch to branch, past ornaments bigger than he is. Slip on f1585, one-paw catch on a candy cane on f1601, swing, up |
| SH090 | 36-38 | 1681-1824 | 1:10-1:16 | The Top | Tiny against a huge moon. He opens the lantern and offers the flame. It enters the star on f1777. Nothing. Near-silence |
| SH100 | 39-42 | 1825-2016 | 1:16-1:24 | Ignition | f1825: the star ignites. A golden wave spirals down the tree, across the village, into the forest. The aurora erupts. The biggest image in the film |
| SH110 | 43-46 | 2017-2208 | 1:24-1:32 | The Slide | He rides the garland down round the tree, whooping, flies off the end on f2129, lands in a snowdrift on f2161, pops up, crowd piles on |
| SH120 | 47-52 | 2209-2496 | 1:32-1:44 | The Great Waltz | Everyone dances round the tree. Camera orbits at dance height through the dancers. Bramble on tuba, Fergus on violin, Hoot conducting |
| SH130 | 53-56 | 2497-2688 | 1:44-1:52 | The Sleigh | Juniper pulls Marmalade and Pip over the rooftops, alongside the train, fireworks bursting on f2545, f2593, f2641 |
| SH140 | 57-62 | 2689-2976 | 1:52-2:04 | The Rooftop | Quiet. Marmalade and Pip on the bakery ridge, sharing his scarf, watching the star. Pip leans in and falls asleep. Slow blink |
| SH150 | 63-67 | 2977-3216 | 2:04-2:14 | The Globe | Camera pulls up and away through the snow until curved glass appears: the valley is in a snow globe on a windowsill. Marmalade's face looms in behind it, one enormous eye through the glass. He winks on f3169 |
| SH160 | 68-70 | 3217-3360 | 2:14-2:20 | Merry Christmas | Gold stardust writes "Merry Christmas" over soft bokeh. Holds f3265-3336, fades to black f3337-3360 |

All cuts are hard cuts on a downbeat, except the hidden match inside SH150 on f3073.

**Timing frozen at Gate A, 2026-12-22:** shot lengths, cuts, the beats of sections 3 and 4, cue times and music. A beat moves by more than one frame only with the orchestrator's word (`board/requests/00-GATE-A-notes.md`).

## 4. SH010, frame by frame

This shot earns the whole film. Its owner is 08-DP, and every agent treats requests for it as top priority.

| Frames | Beat |
|---|---|
| 1-48 | Frame 1: a six-armed crystal snowflake about 62 % of frame height, left of centre, backlit, glassy, with thin-film colour running along its arms. Behind it teal and violet aurora and 200+ warm out-of-focus bokeh discs. Macro look (100 mm, very shallow focus). It turns slowly; smaller flakes drift past close to lens |
| 49-96 | Focus racks *through* the flake: the glowing village shows tiny and upside down in its central plate. We begin to fall with it. Cloud rushes up, lit amber from below |
| 97-192 | f97, on the music's first big downbeat, we burst out of the cloud base. The entire valley: frozen lake, viaduct with the train crossing, Main Street running up to the 24 m tree, village glowing, mountain ring, aurora over everything. Lens opens from 100 mm to 34 mm (24 mm comes with the dive). Glide steadily for the full two bars so the eye can take it in |
| 193-288 | Dive. Beside the locomotive on the viaduct (within 4 m), steam wipes the lens, a penguin waves from a carriage. Drop to 0.6 m above the ice, aurora mirrored below, skaters part around us |
| 289-384 | Through the village gate, up Main Street under the lantern strings. Shopfronts, waving animals, strong parallax. Hazel tosses a gingerbread star; it tumbles past the lens |
| 385-432 | The hero flake drops back in, close to lens. We slow down. Focus returns to the flake; the square melts into bokeh |
| 433-480 | It lands on Marmalade's nose on **f449**. The camera settles into a medium close-up. By f465 his pupils have crossed |

## 5. World layout (metres, Z up, 1 Blender unit = 1 m)

Characters are built at the origin **facing -Y**, feet on Z = 0.

| Thing | Position |
|---|---|
| Great Tree | base (0, 0, 0), 24 m tall, 8 m radius at the bottom boughs |
| Midnight Star | centre (0, 0, 25.5), 1.6 m across |
| Village square | disc, radius 22, centre (0, 0, 0), flat at Z = 0 |
| Main Street | x from -4 to 4, y from -94 to -22, flat at Z = 0, shops both sides |
| Street lamps | x = -3.2 and x = +3.2, every 6 m from y = -88 to y = -28, 3.0 m tall |
| Bakery | origin (-12, -27, 0), ridge at Z = 7.5. Roof seat for SH140: (-12, -27, 7.5) |
| Clock tower | (0, 34, 0), 18 m tall |
| Village gate arch | (0, -95, 0), 6 m tall opening |
| Lake | centre (0, -135), radius 34, ice at Z = -0.6 |
| Railway | ellipse, centre (0, -60), semi-axes 125 (x) and 120 (y). Rail top Z = 6 on the viaduct (south side, abs(x) < 60), Z = 1 elsewhere, smooth grades |
| Forest | fills between and beyond the railway, out to about 300 m |
| Mountains | ring 350-600 m, peaks 120-220 m |
| Cloud deck (SH010 only) | Z = 52-96 along the flight path. Path, aim and lens of SH010: `lib/flight010.py` is the truth |
| Marmalade's opening mark | (0, -14.5, 0), facing -Y |

The opening flight runs almost straight north along x = 0: clouds, viaduct, lake, gate, street, square, cat.

**Every ground surface a character touches is exposed as `ground_z(x, y)` in `core/world.py`.** Animate against
that function, never by eye.

### Snow globe scale (SH150)
f2977-3072 is shot in the full-size village. f3073-3216 is shot in the cottage windowsill set at natural scale,
with the village instanced inside a 0.155 m radius globe at 1:1000 (globe centre = village point (0, -60, 30)).
The switch on f3073 is hidden by a swirl of snow and glass glare, with camera speed matched in globe radii.
In files this shot is two parts: `shots/SH150/` for f2977-3072 and `shots/SH150B/` for f3073-3216.

## 6. Light state (continuity)

| Frames | Windows, strings, tree | Main Street lamps | Star | Sky |
|---|---|---|---|---|
| 1-624 | on | **off** | bright | aurora medium |
| 625-1152 | on | lit one by one in SH030, all on from f817 | bright, one flicker f1137 | aurora medium |
| 1153-1200 | on | on | sputtering | aurora fading |
| 1201-1264 | going out from the tree outward | going out | dead | aurora gone by f1264 |
| 1265-1824 | **off** | **off** | dead | moon and stars only |
| 1825-2016 | coming on in the wave | coming on in the wave | blazing | aurora erupts |
| 2017-3216 | on, 20 % brighter than act one | on | blazing | aurora strong |

From f1265 to f1824 the only warm light in the film is Marmalade's lantern.

## 7. Colour script

| Act | Shots | Key | Shadows | Accents |
|---|---|---|---|---|
| Wonder | 010-050 | warm window gold `#FFB45A` | indigo `#1B2350` | aurora teal `#38E0C0`, violet `#8A5BFF`, berry red `#D8343A` |
| Trouble | 060-070 | moon blue `#8FB4FF`, low | near-black navy `#0B1026` | single flame orange `#FF8A2A` |
| Climb | 080-090 | moon rim plus flame | deep pine `#0E2A2A` | glints on ornaments |
| Joy | 100-130 | star gold `#FFD36B` | plum `#3A1E4F` | everything, saturated |
| Peace | 140-160 | soft gold | blue violet `#2A2C5E` | aurora rose `#FF8FB8` |

Snow is never grey and never pure white: it takes blue in shade, peach near lamps, and sparkles.

**Colour rule (colour round, 22 Dec).** Outside the dark act (f1201-1824) every frame shows **at least four clear colour families, and brown is never the main one**. The key colours above are accents
of light, not a wash over the picture. Standard: `review/gates/A_reveal_f150.jpg` and SH010 f30.

- **Houses:** raspberry, teal, mustard, mint, powder blue, plum, coral, pistachio. One clean colour per facade, neighbours contrast, beams are painted trim (cream, white, deep colour). Upper storeys are lit.
- **Snow:** blue-violet in shade, peach by windows, coloured pools under the strings. Never sand or grey-brown.
- **Bulbs colour what is near them:** walls, snow, faces. **Aurora is visible wherever there is sky** (section 6 says how strong).
- **Behind Marmalade's face** stand cool colours; his hat is the strongest red of the frame.
- **Dark act:** still dark, but deep blue, teal and violet instead of black, with stars, ice glints and coloured glass in the flame's light. At f1825 the colour feels twice as strong as before.
- **Detail:** the eye finds something new wherever it lands. No bare wall or bare ground larger than a character within 40 m of the lens. One clear subject per frame; detail gets softer and calmer behind faces.
- `python tools/look_check.py <picture>` gives warning numbers (brown under 15 %, bright over 30 %). The eye decides, not the number.

## 8. Cast

| ID | Who | Height | Design |
|---|---|---|---|
| `CHR_marmalade` | Cat, lamplighter, hero | 1.20 (plus ears) | Orange tabby, cream muzzle and belly, big green eyes, oversized head, chunky knitted red scarf with two loose ends, dark green duffel coat with wooden toggles, slouchy red knit hat with one ear poking through a hole, long expressive tail |
| `CHR_pip` | Mouse child | 0.45 | Grey, huge round ears, pink nose, mustard mittens, oversized blue bobble hat |
| `CHR_bramble` | Bear, tuba | 2.20 | Chocolate brown, barrel body, tiny ears, plaid waistcoat, gentle giant |
| `CHR_hazel` | Rabbit, baker | 1.15 (plus ears) | Cream and tan, floury apron, one ear flopped, always moving |
| `CHR_fergus` | Fox, violin | 1.35 | Slim, russet, white tail tip, long navy scarf, showman |
| `CHR_penguin` A/B/C | Skating trio | 0.70 | Round, one body with red, green and gold bow ties, and three attitudes |
| `CHR_hoot` | Owl, conductor | 0.90 | Tawny, half-moon spectacles, tailcoat, dignified then not |
| `CHR_juniper` | Reindeer | 1.60 at shoulder | Quadruped, soft brown, bell harness, fairy lights in the antlers |
| `CRD_*` | Crowd | varies | Recoloured, re-dressed lighter versions of the above: 24 individuals |

Shape language: Marmalade is a soft triangle on a circle, Bramble a rounded square, Fergus a sharp S-curve,
penguins eggs. Each must be recognisable as a black silhouette at 80 pixels tall.

## 9. Technical ground truth (measured on this machine, 2026-12-22)

The production moved from a laptop to a workstation. Anything you find that still talks about EEVEE, an integrated GPU, 6 GB or 3 GB limits is out of date.

- Blender 5.2.1 LTS: `{{BLENDER}}`. The self-test passes on it.
- Intel Core Ultra 9 285K (24 cores), 64 GB RAM with about 46 GB free, **NVIDIA RTX 5090 with 32 GB VRAM**. The PC is in use for other work at the same time.
- **Cycles, 1920x804, motion blur, depth of field, denoised, seconds per frame:**

| Scene | 64 samples | 128 | 256 | 512 |
|---|---|---|---|---|
| Fur close-up: 150k strands, glass eyes, 300 bulbs, 2,500 flakes | 3.0 | 5.6 | 10.7 | 21 |
| Whole valley from SH010, stand-ins | 1.7 | 3.0 | 5.9 | 11.5 |

  Preset `final` (192 samples, noise 0.01) on SH010 stand-ins: 5.2 s. Preset `draft` (half size, 16 samples): 0.8 s. The first frame of a process adds about 1-4 s.
- **Why Cycles.** Same fur in both engines: EEVEE lost the glowing rim of backlit strands and the refraction in the eyes; Cycles gave both without tricks.
  At 128 samples the fur is already close to 2048. Pictures: `review/bench/cmp_fur.jpg`, `cmp_crop.jpg`, `cmp_wide.jpg`.
- In Cycles light is real: emissive bulbs light the snow, glass refracts, ice reflects what is off screen. **Do not build EEVEE-era fakes**, and replace the ones you
  inherit. Thousands of tiny emitters cost noise: switch off their sampling (`material.cycles.emission_sampling = "NONE"`) and add a few soft lights that do the work.
- Two renders at once finish about 10 % sooner than one after the other; three gain nothing more.
- ffmpeg 9.0.1 and ffprobe are on PATH; `drawtext` works here.
- System Python 3.14 has numpy, scipy, soundfile, Pillow. It has **no librosa and no numba**. Sound scripts run with
  `{{PYTHON}}` (Python 3.12 with numba, librosa, scipy, soundfile), with `PYTHONDONTWRITEBYTECODE=1`. That environment belongs
  to another project: **run it, never install into it or change it**. Do not install packages or programs anywhere on this PC. If you truly cannot work without one,
  tell the orchestrator.

**Blender 5.1 and 5.2 API facts, all verified on 5.2.1 too (`review/bench/facts.py`). Older tutorials are wrong on these:**

- `action.fcurves` is gone. Use `action.layers[0].strips[0].channelbag(action.slots[0]).fcurves`.
- `scene.node_tree` is gone. The compositor is a node group: create a `CompositorNodeTree` group, give it an output
  socket `Image` through `interface.new_socket`, end in `NodeGroupOutput`, assign it to
  `scene.compositing_node_group`. `CompositorNodeComposite` no longer exists.
- The Glare node is configured through input sockets: `inputs["Type"].default_value = "Bloom"`, also `Threshold`,
  `Strength`, `Size`, `Smoothness`, `Saturation`. Bloom comes from here.
- Works headless: voxel remesh, shape keys with keyframes, `parent_set(type='ARMATURE_AUTO')`, particle hair placed
  after the Armature modifier (it follows the deformation), geometry nodes including repeat, simulation and SDF grids.
- Drive shaders with keyframed custom properties read by an Attribute node (type Object, Instancer or View Layer), or with simple
  drivers. Full Python driver expressions worked in a background test on 5.2.1, but keep to simple ones: they are faster and safe in saved files.
- Fur: hair curves (`bpy.data.hair_curves`, `add_curves`, `position` and `radius` per point) with the Principled Hair BSDF. It needs thin tapered strands,
  a root-to-tip colour ramp (Hair Info > Intercept), per-strand variation, clumping, and a skin in the fur's own colour. Working example: `review/bench/bench.py`.
- Blender starts with factory settings, so the GPU must be switched on in every process. `core/render.py` `setup()` does it.

If a behaviour is not listed here, test it in a ten-line script or check the official Blender 5.2 docs. Do not guess.

## 10. Architecture: code builds everything

**`core/README.md` is the manual for all tools and helpers: commands, how to add an asset, how to write a shot module, more verified 5.1 facts.
Read it right after this contract.** `core/registry.py` holds every asset ID, `core/shots.py` the shot table.

The film is generated by scripts, so work is parallel, mergeable and repeatable. **Never hand-edit a .blend.
Never use the Blender MCP server**: it is one shared GUI session, and twelve agents would overwrite each other.
Headless only.

```
core/      01  shared helpers: world.py, rig_core.py, anim.py, assets.py, shots.py, standins.py, cues.py
tools/     01  bl.py, build.py, still.py, playblast.py, sheet.py, validate.py, render_film.py, encode.py
lib/       02 mat_lib.py, sky.py, grade.py    09 motion.py    07 fx_lib.py
assets/<owner number>/<asset_id>.py           each defines build() -> collection named <asset_id>
shots/SH###/   camera.py (08)  light.py (08; SH060, 070, 080, 090, 100: 02)  hero.py (09)  ensemble.py (10)  fx.py (07)
audio/     11
build/     generated .blend files: build/assets/, build/shots/
renders/   stills/, playblast/, final/
review/    contact sheets, turnarounds, review notes
board/     status and requests
deliver/   finished files
```

**Interfaces**

- An asset module exposes `ASSET_ID`, `build(quality)` with quality `proxy`, `mid` or `hero`, and creates one
  collection with that name. Everything inside is prefixed with the asset ID.
- A shot module exposes `apply(shot, scene, objs)`. `objs` maps asset IDs to their root object or armature. It touches
  only what it owns: camera.py never moves a character, hero.py never moves the camera.
- `core/shots.py` holds the shot table: frame range and asset list per shot. 08-DP proposes changes; 01-PIPELINE applies them.
- If an asset does not exist yet, `core/standins.py` supplies a correctly sized, correctly named, correctly rigged
  stand-in. **Nobody waits for anybody.**
- **Controls** are custom properties on an empty called `CTRL_<asset_id>`, keyframed by the shot modules:

| Control | Properties | Keyed by |
|---|---|---|
| `CTRL_PRP_greattree` | `wave` 0-1 (lit fraction, travels star to base), `dark` 0-1, `glow` 0-2 | 07 in fx.py |
| `CTRL_ENV_village` | `wave` 0-1 (lit fraction by distance from the tree), `dark` 0-1, `glow` 0-2 | 07 in fx.py |
| `CTRL_ENV_forest` | `wave` 0-1 (lit fraction by distance from the tree), `dark` 0-1 | 07 in fx.py |
| `CTRL_PRP_train` | `dist`, metres travelled along the rail (drives position, wheels and rods) | 10 in ensemble.py |
| `CTRL_PRP_lamp_##` | `on` 0-1 | 07 in fx.py |
| `CTRL_PRP_star` | `glow` 0-10, `flicker` 0-1, `crack` 0-1 | 07 in fx.py |
| `CTRL_PRP_handlantern` | `flame` 0-1, `door` 0-1 | 07 in fx.py, timed to 09's acting |
| `CTRL_ENV_sky` | `aurora` 0-2, `aurora_hue` 0-1, `moon` 0-1, `stars` 0-1 | 08 in light.py |

`wave` brings light outwards, `dark` takes it away outwards. With `lit_at` = 0 at the star or tree and 1 at the far end, a light
is on where `lit_at < wave` **and** `lit_at > dark`. SH060 animates `dark` from 0 to 1; SH100 animates `wave` from 0 to 1 with `dark` at 0.

**Biped skeleton** (built by `core/rig_core.py`, used by every biped, so any motion works on any character):

`root, hips, spine_01, spine_02, chest, neck, head, jaw, eye.L/R, ear_01.L/R, ear_02.L/R, shoulder.L/R,
upper_arm.L/R, forearm.L/R, hand.L/R, thumb_01.L/R, thumb_02.L/R, finger_a_01.L/R, finger_a_02.L/R, finger_b_01.L/R,
finger_b_02.L/R, finger_c_01.L/R, finger_c_02.L/R, thigh.L/R, shin.L/R, foot.L/R, toe.L/R, tail_01 to tail_06,
scarf_a_01 to scarf_a_04, scarf_b_01 to scarf_b_04, hat_01 to hat_03`

Controls: `ik_hand.L/R, ik_foot.L/R, pole_elbow.L/R, pole_knee.L/R, look_target`. Each IK has an `ik` property, 0-1.
Bones a character does not need still exist, unweighted.

**Face shape keys** (every biped, 0-1, each usable alone, all combinable with blinks):

`blink.L/R, wide.L/R, squint.L/R, brow_up.L/R, brow_down.L/R, brow_sad.L/R, smile.L/R, frown.L/R, mouth_open,
mouth_o, grin, cheek_puff, nose_scrunch, pupil_big, pupil_small, tongue_out`

**Cues.** Anything that makes a noise is registered by whoever animates it, with
`core.cues.add(frame, "name", pos=(x, y, z), strength=0-1)`. 11-SOUND builds the effects track from `build/cues.json`.
That is how sound stays in sync when timing changes.

## 11. Budgets

These are ceilings for shots that need them, not targets. Spend them where the audience looks.

| Limit | Value |
|---|---|
| Final render | **quality comes before render time** (22 Dec, 18:00). Measured before the colour and detail round: 14.4 s/frame, 13.4 hours. Ceiling for the whole film 20 hours = 21 s/frame on average; if the measured film goes past it, 01 tells 00 with the reasons and nobody cuts quality on their own. No single frame above 60 s except the cloud f62-96 |
| Memory | one Blender process <= 12 GB RAM (real use; most so far 9.3 GB) and <= 14 GB VRAM. Reserved memory is what makes the page file grow: <= 17 GB per process. Detail comes first from instances and procedural materials; big textures and meshes are allowed as far as these memory limits hold (disk is no longer the reason) |
| Hair, rendered strands | Marmalade 400k close-up, 80k wide. Supporting 210k close-up, 46k wide. Crowd 36k near camera, 12k mid-distance (loose wool of the clothes included), fuzz shading beyond |
| Geometry | instance everything that repeats. <= 12M unique triangles per shot |
| Textures | <= 4K, 8K only for a surface that fills the frame. Prefer procedural |
| Disk | C: is the only drive. **272 GB free since 22 Dec 19:26** (33 GB on the first day, 1.8 GB at the worst moment). **ROOT may grow to 60 GB** (was 16; it is 13.8 now): disk size is no reason any more to hold back on textures, caches, geometry or before/after renders. Memory still is, see the line above. Nobody deletes anything outside ROOT. The queue guard stays: no job below 12 GB free on C: |
| Disk, final render | about 22 GB of frames (measured 6.4 MB each). It starts only with at least 40 GB free: met since 19:26, **checked again right before the start** |

Never delete, move or compress anything outside ROOT to make room.

## 12. Sharing one computer

- **The graphics card is shared with other projects (23 Dec, order of the manager).** Our tools take turns by themselves, see core/README.md. **Never open the ticket files in `{{GPU_QUEUE}}/queue`, not even to read them: that can crash another project's turn.** Change nothing in that folder. ffmpeg and long audio analysis: `python tools/turn.py -- <command>`
- **Start Blender only through `python tools/bl.py`.** It queues jobs: at most 6 build jobs and 4 GPU renders at a time (`POOLS` in `tools/_blq.py` is what counts)
  (short preview jobs leave the card partly idle), below-normal priority, and it holds a job back while free RAM is under 8 GB or free graphics memory
  under 9 GB. The final render runs alone on the GPU. The 12 GB RAM limit per process (section 11) also counts for your own check scripts.
- **Python scripts outside Blender** put `import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")` above `import numpy`. Without it every process reserves about 800 MB it never
  uses, and Windows grows the page file on C: by up to 16 GB (seen on 2026-12-22 at 14:09: 24.6 to 7.8 GB free within a minute).
- Until the final render, a GPU job should take under 3 minutes. Longer playblasts are split into chunks so others get turns.
- Preview small: `draft` for motion and staging, `still` for looks, `final` only at gates. Other projects on this PC may use the GPU too.
- Never kill a process you did not start. Never change system settings, power plans, drivers or installed programs.
- Work only inside ROOT. No git commits, pushes or publishing anywhere.
- Downloads: put each one in its own new folder under `audio/src/` or `assets/<nn>/src/`, treat it as untrusted data, never
  execute anything from it, and run any Python that parses it with `-I`.
- When contacting websites use a generic User-Agent. Never send names, email addresses, file paths or project details.
- Third-party material must be CC0, public domain, or a licence that clearly allows free use in a published video. Record
  URL, author, licence and date in `audio/LICENSES.csv` or `assets/LICENSES.csv` **when you download it**. No licence line, no use.

## 13. Working together

- **Own your files.** Only the owner edits a file. Need a change elsewhere? Write
  `board/requests/<to>-from-<you>-<slug>.md` with: what, why, which shot and frame, and what done looks like. Keep working
  against the stand-in meanwhile. Check your own requests at the start of each phase and before you finish it, and answer
  each one inside its file.
- **Status.** Keep `board/<nn>.md` current: done, in progress, blocked, known flaws. Under 40 lines.
- **Proxy first.** In phase A every owner ships a correctly scaled, named and rigged proxy before any beauty work. The film
  must play end to end in grey boxes before anyone polishes.
- **Never break the build.** Run `python tools/validate.py --mine <nn>` before you say you are done.
- **Look at your work.** After every meaningful change render a still or contact sheet and open the image with the Read
  tool. Code that ran without errors proves nothing about how it looks. Judge it as a stranger would, name the three
  weakest things in it, fix them, look again.
- **Tell the truth.** Report what you saw, including what is still weak. Never call something finished that you have not looked at.

Partnerships that must stay in step:

| Pair | Share |
|---|---|
| 03 + 09 | Rig feel and facial range. 09 tests every pose on the real rig and sends problems back |
| 04 + 10 | Same, for the supporting cast |
| 08 + 09 + 10 | Marks, eyelines, who is in frame when |
| 02 + 08 | Materials are judged under shot lighting, lighting on final materials |
| 05 + 06 | Ground height, snow lines, where buildings meet terrain |
| 06 + 07 | Tree, star, garland path for SH110, branch perches for SH080 |
| 07 + 11 | Every effect has a sound, every big sound has an effect |
| 01 + everyone | Tools. A tooling bug is fixed before anything else |

## 14. Quality checklist for a finished shot

**Picture**: one clear subject readable in half a second; foreground, midground and background; warm against cool; a
bright rim separating characters from background; at least three depths of falling snow; no empty, flat or undressed area;
nothing that looks like a default primitive or default grey.

**Character**: eyes alive (catchlights, focus, blinks every 2-4 s and on head turns); anticipation, overshoot and settle on
every major move; no twinned arms; weight in the hips; ears, tail, scarf and hat drag and follow through; nobody freezes,
every background character breathes.

**Technical**: feet stick to the ground within 1 cm while planted; no visible interpenetration; hands really hold what they
hold; no popping, z-fighting, fireflies, shadow crawl, light leaks or flicker; camera has no jerks and never enters
geometry; continuity with the shots before and after matches section 6.
