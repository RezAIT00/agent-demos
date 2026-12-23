# REFUGE: the scripts

These are the agents' working files, one folder per seat. **For the finished scene, [download the Blender file](https://github.com/RezAIT00/agent-demos/releases/tag/refuge-scene) instead.** The scripts are here to show how it was made, and to change or rebuild parts. The full rebuild has not been tested on another PC.

## Set up

You need Blender 5.2.3, Python 3.11 with `numpy scipy pillow opencv-python requests soundfile pyloudnorm`, ffmpeg, Node, and Git Bash for the `.sh` files. The agents worked on Windows with an NVIDIA card. The lettering uses the Windows fonts Bahnschrift and Arial.

Copy the scripts into an empty work folder and fill in the paths:

```
python tools/fill_placeholders.py <work folder> --blender <blender.exe> --ffmpeg <ffmpeg.exe>
```

`tools/turn.mjs` is a simple stand-in for the private render queue the agents used. It runs one job at a time.

## Build order

Run Blender scripts with `blender -b --factory-startup -noaudio --enable-autoexec -P <script>`. Each writes its result to `seatNN/out/`. Create the `out/`, `tests/`, `master/` and `frames/` folders first.

| Step | Script | Makes |
|---|---|---|
| 1 | `seat07/build_materials.py` | robot materials |
| 2 | `seat02/s2_maps.py` (plain Python), then `seat02/build.py` | chest cavity, hoses |
| 3 | `seat06/build_robot.py` | robot |
| 4 | `seat08/prep_maps.py`, then `seat08/build_world.py` | ground, hills, sky |
| 5 | `seat04/build.py` | moss, birches |
| 6 | `seat01/camera.py` | camera |
| 7 | `seat05/drop.py`, `seat05/light.py` | drop, light |
| 8 | `seat07/feather.py`, `seat09/build_nest.py`, `seat09/build_birds.py`, `seat03/build.py` | first birds and nest, animated |
| 9 | `seat01/assemble.py` | master scene |
| 10 | `seat07/feather2.py`, `seat09/build_birds2.py`, `seat03/build2.py`, `seat04/nf/gen.py` | round 2 birds, fine nest straw |
| 11 | `seat01/buildD.sh` with `DARK=--dark-eyes` | final master scene |
| 12 | `seat10/launch.py` | rendered frames, finished and wireframe |
| 13 | `seat10/fetch_audio.py`, then `seat10/sound.py` | sound mix |
| 14 | `seat10/make_film.py` | wipes, captions and the MP4 |

Good to know:
- **Step 4** needs two free Poly Haven textures, `forest_ground_04` and `aerial_rocks_02`, as 2K files in `_shared/ph/textures/<name>/textures/` next to your work folder. Then run `prep_maps.py -- forest_ground_04:diff forest_ground_04:disp aerial_rocks_02:diff`.
- **Step 10:** `build_birds2.py` starts from a copy of `seat09/out/bird.blend` saved as `seat09/tests/bird2_base.blend`. Run `build2.py -- lock` once first. `gen.py` reads the master scene from step 9, saved as `master_C2.blend`.
- **The ending light** is `seat05/out/light_end.py`. `build_end.py` expects it as `seat05/wip/light.py`.
- **Checksums:** several render and publish scripts, such as `film2.py`, `drops.py` and `deliver2.py`, only accept the exact files of that afternoon. A rebuild will not match them, so use `launch.py` and `make_film.py`.
- **MINE 17:** a rust chip covered the 1 in the scene. For the film it was fixed in frames 159–269 with `seat06/mine_*.py`. The downloadable scene has the fix built in; a master scene rebuilt from these scripts does not.

The `.md` files in each folder are the agents' own status notes, reviews and measurements. `master/` has the release notes for each locked scene.
