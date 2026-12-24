# One Strike: the scripts

These are the agents' working files. **For the finished shots, [download the Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/one-strike-scene) instead.** The scripts are here to show how it was made, and to change or rebuild parts. A full rebuild from this folder has not been tested.

| Folder | What is in it |
|---|---|
| `core/` | Shared code: shot assembly and rendering (`shot.py`), fighters (`samurai.py`), light (`look.py`), rain, wet surfaces, sparks, splashes, and the shot list with cameras (`shots.json`, `cams/`) |
| `shots/` | One script per shot |
| `work/<AGENT>/` | Each agent's build scripts, tests and checks. Files called `patch*`, `ed*` or `p1`, `p2` are edits that were already applied |
| `tools/` | Render queue (`q.py`), mailbox (`msg.py`), Poly Haven download (`ph.py`) |
| `render/` | Render farm and the final render settings (`final.json`) |
| `post/` | Colour grade, haze, edit and final film |
| `sound/` | Sound build, checks and cue list |
| `board/status/` | The agents' own status notes |

## Set up

You need Blender 5.2, Python 3.12 with `numpy scipy pillow opencv-python numba soundfile openexr`, ffmpeg on the PATH, Git Bash and an NVIDIA card. The agents worked on Windows.

```
python tools/fill_placeholders.py <empty work folder> --blender <blender.exe>
```

Put a Python environment in `<work folder>/venv` and work from that folder. Then add the free files:
- the [Human Base Meshes](https://www.blender.org/download/demo-files/#assets) bundle 1.4.1, unpacked into `assets/human/`
- the seven Poly Haven files from the [credits](../CREDITS.md), with `tools/ph.py get <id> 2k`

## Build order

Blender scripts run through the queue: `venv/Scripts/python.exe tools/q.py cpu -- --python <script>`.

| Step | Script | Makes |
|---|---|---|
| 1 | `work/DIRECTOR/body.py` | body and skeleton |
| 2 | `build.py` in `work/KABUTO`, `MASK`, `HAIR`, `CUIRASS`, `HANDS` and `KATANA`; `work/SLEEVES/pub.py`; `work/LEGS/publish.py` | armour, masks, hair, hands, swords |
| 3 | `core/samurai.py -- build` | the two fighters in three poses |
| 4 | `work/CLOTH/all.sh`, then step 3 again | cloth simulated on each pose |
| 5 | `work/COURT/build.py`, `work/BACKDROP/tex.py`, `work/BACKDROP/build.py` | courtyard, forest and sky |
| 6 | `work/SPLASH/sheet.py`, `s10.py`, `clash_build.py` | the splashes |
| 7 | `work/SPLIT/sim.py`, `seq.py`, `polish.py`, `halves.py`, `pano.py`, `prep.py` | the cut raindrop |
| 8 | `work/LEGS/half_export.py`, `fall_bake.py` | the falling half mask |
| 9 | `core/shot.py -- S06 --save`, for each shot | scenes in `render/scenes/` |
| 10 | `render/farm.py run`, then `post/grade.py` | finished frames |
| 11 | `sound/build_v3.py` | sound mix |
| 12 | `post/final.sh` | the film |

Good to know:
- **Shot 1 needs two passes.** `S01P` renders the background first, then `S01` adds the drop.
- **Shot 9** was finished by editing the saved scene with `work/BACKDROP/tailfix.py`, so `shots/S09.py` alone gives the older sash.
- **Shot 8** has repairs on finished frames in `work/LOOK/patch_s08.py`. They only fit the original frames.
- **`render/farm.py`** renders only shots listed in `render/APPROVED.json`. Its first lines explain the format.
- Some scripts read helper data from earlier test runs that is too big for this repo, so expect to run a script's neighbours first.
