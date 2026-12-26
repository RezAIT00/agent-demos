# Raindrop Worlds: the scripts

These are the agents' working files. **For the finished worlds, [download the Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/raindrop-worlds-scene) instead.** The scripts are here to show how it was made, and to change or rebuild parts. A full rebuild from this folder has not been tested.

| Folder | What is in it |
|---|---|
| `shared/` | `beats.json` (frames, joins, camera handovers), `look.py` (render settings), `portal.py` (the drop that shows the next world), `run.py` and `r.mjs` (the one render command everybody used) |
| `worlds/<world>/` | One folder per world. `build.py` builds the whole scene without opening Blender's window. The files next to it are its parts and the agent's own checks |
| `director/` | Review sheets, checks for joins, flicker and dead seconds, packing, final render and film |
| `audio/` | Sound build, checks, cue list and the sound designer's notes |

The parts of each world:

| World | Main parts |
|---|---|
| `window/` | `common.py` (glass, drops, light), `atlas.py` (sheet of small pictures for the drops), `ph_town.py`, `pano.py` |
| `insideout/` | `io_town.py`, `io_market.py`, `io_koi.py`, `io_airboat.py`, `io_water.py`, `io_drops.py`, `io_cam.py` |
| `seawall/` | `swlib.py`, `mats.py`, `cam.py`, and `parts/` with the whale, splash, foam and city |
| `dewstring/` | `ds_beads.py` (web and drops), one `ds_p_*.py` per planet, `ds_out.py` (lake and forest), `ds_path.py` (camera) |
| `frozenrain/` | `fr_city.py`, `fr_street.py`, `fr_water.py`, `fr_cars.py`, `fr_neon.py`, `fr_light.py`, `fr_motion.py` |
| `kaleido/` | `kl_houses.py`, `kl_land.py`, `kl_lotus.py`, `kl_pieces.py`, `kl_real.py`, `kl_time.py` |
| `eye/` | `ey_anat.py`, `ey_iris.py`, `ey_skin.py`, `ey_city.py`, `ey_maps.py`, `ey_time.py` |

## Set up

You need Blender 5.2, Python 3.12 with `numpy scipy pillow soundfile requests`, Node.js, ffmpeg, Git Bash and an NVIDIA card. The agents worked on Windows.

Replace the placeholders in all files:

| Placeholder | What to put there |
|---|---|
| `{{FOLDER}}` | the project folder that holds `shared/`, `worlds/`, `director/` and `audio/` |
| `{{BLENDER}}`, `{{BLENDER_DIR}}` | the Blender 5.2 program and its folder |
| `{{FFMPEG}}`, `{{FFPROBE}}`, `{{FFMPEG_DIR}}` | the ffmpeg programs and their folder |
| `{{GPU_QUEUE}}`, `{{GPU_QUEUE_DIR}}` | a script that runs one graphics job at a time. It is not included. Any script that takes `--name <name> -- <command>` and runs the command will do |
| `{{EARLIER_FILM_1}}`, `{{EARLIER_FILM_2}}`, `{{FILMS}}` | folders of two earlier films. Some houses, trees and one sound came from there. They are not included |

The free models, textures and sounds are listed in the [credits](../CREDITS.md). `worlds/frozenrain/tools/fetch_ph.py` and `audio/fetch.py` download the ones for the city and the sound.

## Build order

| Step | Script | Makes |
|---|---|---|
| 1 | `worlds/<world>/build.py` in Blender | the scene, `worlds/<world>/<world>.blend` |
| 2 | `node shared/r.mjs <world> --plates` | the 45 pictures that the world before it shows in its exit drop |
| 3 | `node shared/r.mjs <world> --frames 1,60,120` | test pictures |
| 4 | `director/release.sh <world> <frames>` | a packed scene in `final/`, with a check |
| 5 | `node director/final_render.mjs --lane rain-a` | all final frames. It can be stopped and started again |
| 6 | `python audio/build.py`, then `audio/verify.py` | the sound mix |
| 7 | `python director/finish.py check`, then its next steps | the film |

Good to know:
- **The joins go in a circle.** Every world needs the pictures of the next one, and the last world needs those of the first. The agents used rough pictures first and swapped them for finished ones later.
- **Every frame stands alone.** All motion is computed from the frame number, so frames can be rendered in any order.
- Some scripts read data that is too big for this repo, such as tree meshes, whale scans and iris maps. The Blender scenes have all of it inside.
